"""Sécurité et authentification : mots de passe, jetons, rôles, protection des routes.

Ces tests utilisent la base temporaire de conftest.py : la vraie base rfid.db n'est jamais touchée.
"""
import base64
import hashlib
import hmac
import json
import time
from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from services import auth_service
from services.auth_service import (
    ALPHABET_TEMPORAIRE,
    MESSAGE_CHANGER_MDP,
    chercher_compte_par_email,
    compte_courant,
    compte_en_dict,
    creer_jeton,
    exiger_role,
    generer_mot_de_passe_temporaire,
    hacher_mot_de_passe,
    lecture_enseignant_ecriture_admin,
    lire_jeton,
    verifier_mot_de_passe,
)
from tests.conftest import creer_compte


# ---------- Mots de passe ----------
def test_le_mot_de_passe_n_est_jamais_stocke_en_clair():
    stocke = hacher_mot_de_passe("MotDePasse123")
    assert "MotDePasse123" not in stocke
    assert stocke.startswith("pbkdf2_sha256$")


def test_bon_mot_de_passe_accepte():
    assert verifier_mot_de_passe("MotDePasse123", hacher_mot_de_passe("MotDePasse123"))


def test_mauvais_mot_de_passe_refuse():
    assert not verifier_mot_de_passe("autre-chose", hacher_mot_de_passe("MotDePasse123"))


def test_deux_empreintes_du_meme_mot_de_passe_sont_differentes():
    """Le sel aléatoire empêche de repérer deux comptes qui ont le même mot de passe."""
    assert hacher_mot_de_passe("MotDePasse123") != hacher_mot_de_passe("MotDePasse123")


@pytest.mark.parametrize("stocke", ["", "n-importe-quoi", "pbkdf2_sha256$200000$zz$aa", "a$b$c"])
def test_empreinte_invalide_refusee_sans_planter(stocke):
    assert verifier_mot_de_passe("MotDePasse123", stocke) is False


def test_mot_de_passe_temporaire_longueur_par_defaut():
    assert len(generer_mot_de_passe_temporaire()) == 10


def test_mot_de_passe_temporaire_longueur_personnalisee():
    assert len(generer_mot_de_passe_temporaire(16)) == 16


def test_mot_de_passe_temporaire_sans_caracteres_ambigus():
    for _ in range(50):
        mdp = generer_mot_de_passe_temporaire()
        assert set(mdp) <= set(ALPHABET_TEMPORAIRE)
        assert not set(mdp) & set("0O1lI")


def test_mots_de_passe_temporaires_differents():
    assert len({generer_mot_de_passe_temporaire() for _ in range(20)}) > 1


# ---------- Jeton de connexion ----------
def test_jeton_valide_redonne_l_identifiant():
    assert lire_jeton(creer_jeton(42)) == 42


def test_jeton_expire_refuse():
    assert lire_jeton(creer_jeton(1, duree_s=-10)) is None


def test_jeton_avec_signature_modifiee_refuse():
    corps, signature = creer_jeton(1).split(".")
    fausse = signature[:-1] + ("0" if signature[-1] != "0" else "1")
    assert lire_jeton(f"{corps}.{fausse}") is None


def test_jeton_avec_contenu_modifie_refuse():
    corps, signature = creer_jeton(1).split(".")
    faux_corps = corps[:-1] + ("A" if corps[-1] != "A" else "B")
    assert lire_jeton(f"{faux_corps}.{signature}") is None


def test_jeton_signe_avec_un_autre_secret_refuse():
    charge = {"sub": 1, "exp": int(time.time()) + 3600}
    corps = base64.urlsafe_b64encode(json.dumps(charge).encode()).decode().rstrip("=")
    signature = hmac.new(b"autre-secret", corps.encode(), hashlib.sha256).hexdigest()
    assert lire_jeton(f"{corps}.{signature}") is None


@pytest.mark.parametrize("jeton", ["", "abc", "a.b", "a.b.c", "....", "pas.un.jeton"])
def test_jeton_n_importe_quoi_refuse_sans_planter(jeton):
    assert lire_jeton(jeton) is None


# ---------- Comptes ----------
def test_roles_inconnus_sont_ignores():
    ligne = {
        "id": 1, "email": "a@test.dz", "prenom": "A", "nom": "B",
        "roles": "admin,pirate,enseignant", "utilisateur_id": None, "doit_changer_mdp": 0,
    }
    assert compte_en_dict(ligne)["roles"] == ["admin", "enseignant"]


def test_doit_changer_mdp_est_un_booleen():
    ligne = {
        "id": 1, "email": "a@test.dz", "prenom": "A", "nom": "B",
        "roles": "admin", "utilisateur_id": None, "doit_changer_mdp": 1,
    }
    assert compte_en_dict(ligne)["doit_changer_mdp"] is True


def test_recherche_par_email_ignore_majuscules_et_espaces():
    creer_compte("admin@test.dz", "admin")
    assert chercher_compte_par_email("  ADMIN@Test.dz ") is not None


def test_recherche_par_email_inconnu():
    assert chercher_compte_par_email("personne@test.dz") is None


def test_recherche_par_email_ignore_les_comptes_desactives():
    creer_compte("off@test.dz", "admin", actif=0)
    assert chercher_compte_par_email("off@test.dz") is None


# ---------- Rôles (fonctions de contrôle) ----------
def test_exiger_role_accepte_le_bon_role():
    compte = {"roles": ["admin"]}
    assert exiger_role("admin")(compte=compte) is compte


def test_exiger_role_accepte_si_un_seul_role_correspond():
    assert exiger_role("admin", "enseignant")(compte={"roles": ["enseignant"]})


def test_exiger_role_refuse_un_autre_role():
    with pytest.raises(HTTPException) as e:
        exiger_role("admin")(compte={"roles": ["enseignant"]})
    assert e.value.status_code == 403


def test_exiger_role_refuse_un_compte_sans_role():
    with pytest.raises(HTTPException) as e:
        exiger_role("admin")(compte={"roles": []})
    assert e.value.status_code == 403


@pytest.mark.parametrize(
    "methode, roles, autorise",
    [
        ("GET", ["enseignant"], True),
        ("HEAD", ["enseignant"], True),
        ("GET", ["admin"], True),
        ("POST", ["admin"], True),
        ("POST", ["enseignant"], False),
        ("PUT", ["enseignant"], False),
        ("DELETE", ["enseignant"], False),
        ("DELETE", ["admin"], True),
    ],
)
def test_lecture_enseignant_ecriture_admin(methode, roles, autorise):
    requete = SimpleNamespace(method=methode)
    compte = {"roles": roles}
    if autorise:
        assert lecture_enseignant_ecriture_admin(requete, compte) is compte
    else:
        with pytest.raises(HTTPException) as e:
            lecture_enseignant_ecriture_admin(requete, compte)
        assert e.value.status_code == 403


def test_mot_de_passe_temporaire_bloque_le_compte():
    with pytest.raises(HTTPException) as e:
        compte_courant(compte={"doit_changer_mdp": True})
    assert e.value.status_code == 403
    assert e.value.detail == MESSAGE_CHANGER_MDP


def test_compte_sans_mot_de_passe_temporaire_passe():
    compte = {"doit_changer_mdp": False}
    assert compte_courant(compte=compte) is compte


# ---------- Protection des routes (HTTP) ----------
def test_jeton_expire_refuse_par_l_api(client):
    jeton = creer_compte("exp@test.dz", "admin")
    expire = creer_jeton(lire_jeton(jeton), duree_s=-10)
    r = client.get("/salles", headers={"Authorization": f"Bearer {expire}"})
    assert r.status_code == 401


def test_jeton_falsifie_refuse_par_l_api(client):
    jeton = creer_compte("faux@test.dz", "admin")
    corps, signature = jeton.split(".")
    fausse = signature[:-1] + ("0" if signature[-1] != "0" else "1")
    r = client.get("/salles", headers={"Authorization": f"Bearer {corps}.{fausse}"})
    assert r.status_code == 401


def test_jeton_d_un_compte_supprime_refuse(client):
    jeton = creer_compte("parti@test.dz", "admin")
    from database import sqlite_db

    con = sqlite_db.get_connection()
    try:
        con.execute("DELETE FROM comptes WHERE email = ?", ("parti@test.dz",))
        con.commit()
    finally:
        con.close()
    r = client.get("/salles", headers={"Authorization": f"Bearer {jeton}"})
    assert r.status_code == 401


def test_schema_d_autorisation_autre_que_bearer_refuse(client):
    r = client.get("/salles", headers={"Authorization": "Basic YWRtaW46YWRtaW4="})
    assert r.status_code == 401


def test_reponse_401_indique_le_schema_bearer(client):
    r = client.get("/salles")
    assert r.status_code == 401
    assert r.headers.get("WWW-Authenticate") == "Bearer"


def test_message_d_erreur_du_mot_de_passe_temporaire(client):
    jeton = creer_compte("temp@test.dz", "admin", doit_changer_mdp=1)
    r = client.get("/salles", headers={"Authorization": f"Bearer {jeton}"})
    assert r.status_code == 403
    assert r.json()["detail"] == MESSAGE_CHANGER_MDP


# ---------- Configuration ----------
def test_secret_de_developpement_signale():
    """Rappel : en production, AUTH_SECRET doit être défini (sinon le secret par défaut est public)."""
    assert auth_service.SECRET_PAR_DEFAUT == "secret-de-dev-a-changer"
    assert auth_service.ITERATIONS >= 100_000
    assert auth_service.LONGUEUR_MIN_MDP >= 8
