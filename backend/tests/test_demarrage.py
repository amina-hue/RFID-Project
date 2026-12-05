"""Démarrage de l'API et base de données SQLite."""
import sqlite3

import pytest

from database import sqlite_db
from services import mqtt_service
from tests.conftest import (
    ajouter_autorisation,
    ajouter_badge,
    ajouter_salle,
    ajouter_utilisateur,
    creer_compte,
)

TABLES = {"utilisateurs", "badges", "salles", "autorisations", "comptes"}


def noms_tables():
    con = sqlite_db.get_connection()
    try:
        lignes = con.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()
        return {ligne["name"] for ligne in lignes}
    finally:
        con.close()


# ---------- Base de données ----------
def test_init_schema_cree_les_cinq_tables():
    assert TABLES <= noms_tables()


def test_init_schema_peut_etre_relance_sans_erreur():
    ajouter_utilisateur()
    sqlite_db.init_schema()
    sqlite_db.init_schema()
    con = sqlite_db.get_connection()
    try:
        assert con.execute("SELECT COUNT(*) FROM utilisateurs").fetchone()[0] == 1
    finally:
        con.close()


def test_les_cles_etrangeres_sont_activees():
    con = sqlite_db.get_connection()
    try:
        assert con.execute("PRAGMA foreign_keys").fetchone()[0] == 1
    finally:
        con.close()


def test_les_lignes_se_lisent_comme_des_dictionnaires():
    ajouter_utilisateur(nom="Kaci", prenom="Nadia")
    con = sqlite_db.get_connection()
    try:
        ligne = con.execute("SELECT * FROM utilisateurs").fetchone()
        assert ligne["nom"] == "Kaci"
    finally:
        con.close()


def test_ancienne_base_est_completee_avec_doit_changer_mdp(tmp_path, monkeypatch):
    """Une base créée avant l'ajout de la colonne doit être migrée automatiquement."""
    ancienne = tmp_path / "ancienne.db"
    con = sqlite3.connect(ancienne)
    con.execute(
        "CREATE TABLE comptes (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL UNIQUE, "
        "mot_de_passe TEXT NOT NULL, prenom TEXT NOT NULL, nom TEXT NOT NULL, roles TEXT NOT NULL, "
        "utilisateur_id INTEGER, actif INTEGER NOT NULL DEFAULT 1)"
    )
    con.commit()
    con.close()

    monkeypatch.setattr(sqlite_db, "DB_FILE", str(ancienne))
    sqlite_db.init_schema()

    con = sqlite_db.get_connection()
    try:
        colonnes = [ligne[1] for ligne in con.execute("PRAGMA table_info(comptes)")]
        assert "doit_changer_mdp" in colonnes
    finally:
        con.close()


@pytest.mark.parametrize(
    "requete, params",
    [
        ("INSERT INTO utilisateurs (nom, prenom, matricule, role) VALUES (?,?,?,?)", ("A", "B", "M1", "etudiant")),
    ],
)
def test_matricule_unique(requete, params):
    con = sqlite_db.get_connection()
    try:
        con.execute(requete, params)
        with pytest.raises(sqlite3.IntegrityError):
            con.execute(requete, params)
    finally:
        con.close()


def test_uid_de_badge_unique():
    user = ajouter_utilisateur()
    ajouter_badge("A1B2C3D4", user)
    with pytest.raises(sqlite3.IntegrityError):
        ajouter_badge("A1B2C3D4", user)


def test_nom_de_salle_unique():
    ajouter_salle("salle1")
    with pytest.raises(sqlite3.IntegrityError):
        ajouter_salle("salle1")


def test_badge_pour_utilisateur_inexistant_refuse():
    with pytest.raises(sqlite3.IntegrityError):
        ajouter_badge("A1B2C3D4", 9999)


def test_supprimer_un_utilisateur_supprime_ses_badges_et_autorisations():
    user = ajouter_utilisateur()
    salle = ajouter_salle()
    ajouter_badge("A1B2C3D4", user)
    ajouter_autorisation(user, salle)

    con = sqlite_db.get_connection()
    try:
        con.execute("DELETE FROM utilisateurs WHERE id = ?", (user,))
        con.commit()
        assert con.execute("SELECT COUNT(*) FROM badges").fetchone()[0] == 0
        assert con.execute("SELECT COUNT(*) FROM autorisations").fetchone()[0] == 0
    finally:
        con.close()


def test_supprimer_une_salle_supprime_ses_autorisations():
    user = ajouter_utilisateur()
    salle = ajouter_salle()
    ajouter_autorisation(user, salle)

    con = sqlite_db.get_connection()
    try:
        con.execute("DELETE FROM salles WHERE id = ?", (salle,))
        con.commit()
        assert con.execute("SELECT COUNT(*) FROM autorisations").fetchone()[0] == 0
    finally:
        con.close()


# ---------- Démarrage de l'API ----------
def test_racine_repond(client):
    r = client.get("/")
    assert r.status_code == 200
    assert r.json() == {"message": "API RFID en ligne", "documentation": "/docs"}


def test_documentation_swagger_accessible(client):
    assert client.get("/docs").status_code == 200
    assert client.get("/openapi.json").status_code == 200


def test_api_demarre_meme_si_mqtt_est_indisponible(monkeypatch):
    from fastapi.testclient import TestClient

    def mqtt_en_panne(bloquant=False):
        raise OSError("connexion refusée")

    monkeypatch.setattr(mqtt_service, "lancer", mqtt_en_panne)
    from main import app

    with TestClient(app) as c:
        assert c.get("/").status_code == 200


def test_le_demarrage_cree_les_tables(tmp_path, monkeypatch):
    """Le lifespan appelle init_schema : une base vide est préparée toute seule."""
    from fastapi.testclient import TestClient

    monkeypatch.setattr(sqlite_db, "DB_FILE", str(tmp_path / "neuve.db"))
    monkeypatch.setattr(mqtt_service, "lancer", lambda bloquant=False: None)
    from main import app

    with TestClient(app):
        pass
    assert TABLES <= noms_tables()


# ---------- Protection des routes ----------
@pytest.mark.parametrize(
    "chemin", ["/utilisateurs", "/salles", "/badges", "/autorisations", "/comptes", "/statistiques/derniers-acces"]
)
def test_routes_protegees_sans_jeton(client, chemin):
    assert client.get(chemin).status_code == 401


def test_jeton_invalide_refuse(client):
    r = client.get("/salles", headers={"Authorization": "Bearer nimporte.quoi"})
    assert r.status_code == 401


def test_compte_desactive_refuse(client):
    jeton = creer_compte("off@test.dz", "admin", actif=0)
    r = client.get("/salles", headers={"Authorization": f"Bearer {jeton}"})
    assert r.status_code == 401


def test_mot_de_passe_temporaire_bloque_les_routes(client):
    jeton = creer_compte("temp@test.dz", "admin", doit_changer_mdp=1)
    r = client.get("/salles", headers={"Authorization": f"Bearer {jeton}"})
    assert r.status_code == 403