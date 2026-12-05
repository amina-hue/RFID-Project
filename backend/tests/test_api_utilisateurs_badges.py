"""API utilisateurs (/utilisateurs) et badges (/badges)."""
import pytest

from services import mqtt_service

UTILISATEUR = {"nom": "Benali", "prenom": "Amel", "matricule": "M001", "role": "etudiant"}


def creer_utilisateur(client, admin, **extra):
    r = client.post("/utilisateurs", json={**UTILISATEUR, **extra}, headers=admin)
    assert r.status_code == 201, r.text
    return r.json()


def creer_badge(client, admin, uid="A1B2C3D4", utilisateur_id=None, **extra):
    if utilisateur_id is None:
        utilisateur_id = creer_utilisateur(client, admin)["id"]
    r = client.post("/badges", json={"uid": uid, "utilisateur_id": utilisateur_id, **extra}, headers=admin)
    assert r.status_code == 201, r.text
    return r.json()


# =====================================================================
# Utilisateurs
# =====================================================================
def test_utilisateurs_liste_vide(client, admin):
    assert client.get("/utilisateurs", headers=admin).json() == []


def test_creer_un_utilisateur(client, admin):
    corps = creer_utilisateur(client, admin)
    assert corps["nom"] == "Benali"
    assert corps["matricule"] == "M001"
    assert isinstance(corps["id"], int)


@pytest.mark.parametrize("role", ["etudiant", "enseignant", "technicien", "admin"])
def test_les_quatre_roles_sont_acceptes(client, admin, role):
    assert creer_utilisateur(client, admin, role=role)["role"] == role


def test_role_invalide_donne_422(client, admin):
    r = client.post("/utilisateurs", json={**UTILISATEUR, "role": "directeur"}, headers=admin)
    assert r.status_code == 422
    assert "Rôle invalide" in r.json()["detail"]


def test_champ_manquant_donne_422(client, admin):
    r = client.post("/utilisateurs", json={"nom": "Benali"}, headers=admin)
    assert r.status_code == 422


def test_matricule_en_double_donne_409(client, admin):
    creer_utilisateur(client, admin)
    r = client.post("/utilisateurs", json={**UTILISATEUR, "nom": "Autre"}, headers=admin)
    assert r.status_code == 409
    assert "matricule" in r.json()["detail"]


def test_utilisateurs_tries_par_nom_puis_prenom(client, admin):
    creer_utilisateur(client, admin, nom="Zerrouki", prenom="Ali", matricule="M3")
    creer_utilisateur(client, admin, nom="Aouf", prenom="Sara", matricule="M2")
    creer_utilisateur(client, admin, nom="Aouf", prenom="Karim", matricule="M1")
    ordre = [(u["nom"], u["prenom"]) for u in client.get("/utilisateurs", headers=admin).json()]
    assert ordre == [("Aouf", "Karim"), ("Aouf", "Sara"), ("Zerrouki", "Ali")]


def test_lire_un_utilisateur(client, admin):
    u = creer_utilisateur(client, admin)
    r = client.get(f"/utilisateurs/{u['id']}", headers=admin)
    assert r.status_code == 200
    assert r.json()["matricule"] == "M001"


def test_lire_un_utilisateur_inexistant(client, admin):
    r = client.get("/utilisateurs/999", headers=admin)
    assert r.status_code == 404
    assert r.json()["detail"] == "Utilisateur introuvable"


def test_modifier_un_utilisateur(client, admin):
    u = creer_utilisateur(client, admin)
    r = client.put(f"/utilisateurs/{u['id']}", json={**UTILISATEUR, "nom": "Nouveau", "role": "enseignant"}, headers=admin)
    assert r.status_code == 200
    relu = client.get(f"/utilisateurs/{u['id']}", headers=admin).json()
    assert relu["nom"] == "Nouveau"
    assert relu["role"] == "enseignant"


def test_modifier_un_utilisateur_inexistant(client, admin):
    assert client.put("/utilisateurs/999", json=UTILISATEUR, headers=admin).status_code == 404


def test_modifier_avec_role_invalide(client, admin):
    u = creer_utilisateur(client, admin)
    r = client.put(f"/utilisateurs/{u['id']}", json={**UTILISATEUR, "role": "x"}, headers=admin)
    assert r.status_code == 422


def test_modifier_avec_matricule_deja_pris(client, admin):
    creer_utilisateur(client, admin, matricule="M001")
    u2 = creer_utilisateur(client, admin, matricule="M002", nom="Kaci")
    r = client.put(f"/utilisateurs/{u2['id']}", json={**UTILISATEUR, "matricule": "M001"}, headers=admin)
    assert r.status_code == 409


def test_supprimer_un_utilisateur(client, admin):
    u = creer_utilisateur(client, admin)
    assert client.delete(f"/utilisateurs/{u['id']}", headers=admin).status_code == 200
    assert client.get(f"/utilisateurs/{u['id']}", headers=admin).status_code == 404


def test_supprimer_un_utilisateur_inexistant(client, admin):
    assert client.delete("/utilisateurs/999", headers=admin).status_code == 404


def test_supprimer_un_utilisateur_supprime_ses_badges(client, admin):
    badge = creer_badge(client, admin)
    client.delete(f"/utilisateurs/{badge['utilisateur_id']}", headers=admin)
    assert client.get("/badges", headers=admin).json() == []


def test_utilisateurs_enseignant_lit_mais_n_ecrit_pas(client, admin, enseignant):
    creer_utilisateur(client, admin)
    assert client.get("/utilisateurs", headers=enseignant).status_code == 200
    assert client.post("/utilisateurs", json=UTILISATEUR, headers=enseignant).status_code == 403
    assert client.delete("/utilisateurs/1", headers=enseignant).status_code == 403


def test_utilisateurs_sans_connexion(client):
    assert client.get("/utilisateurs").status_code == 401


# =====================================================================
# Badges (admin seulement)
# =====================================================================
def test_badges_liste_vide(client, admin):
    assert client.get("/badges", headers=admin).json() == []


def test_creer_un_badge(client, admin):
    b = creer_badge(client, admin)
    assert b["uid"] == "A1B2C3D4"
    assert b["statut"] == "actif"
    assert b["utilisateur"] == "Amel Benali"
    assert b["matricule"] == "M001"


def test_uid_est_normalise_en_majuscules_sans_espaces(client, admin):
    assert creer_badge(client, admin, uid="  a1b2c3d4  ")["uid"] == "A1B2C3D4"


def test_uid_vide_donne_422(client, admin):
    u = creer_utilisateur(client, admin)
    r = client.post("/badges", json={"uid": "   ", "utilisateur_id": u["id"]}, headers=admin)
    assert r.status_code == 422


def test_badge_pour_utilisateur_inexistant_donne_404(client, admin):
    r = client.post("/badges", json={"uid": "A1B2C3D4", "utilisateur_id": 999}, headers=admin)
    assert r.status_code == 404


def test_badge_statut_invalide_donne_422(client, admin):
    u = creer_utilisateur(client, admin)
    r = client.post("/badges", json={"uid": "A1B2C3D4", "utilisateur_id": u["id"], "statut": "perdu"}, headers=admin)
    assert r.status_code == 422


def test_uid_en_double_donne_409_meme_avec_une_casse_differente(client, admin):
    b = creer_badge(client, admin, uid="A1B2C3D4")
    r = client.post("/badges", json={"uid": "a1b2c3d4", "utilisateur_id": b["utilisateur_id"]}, headers=admin)
    assert r.status_code == 409
    assert "existe déjà" in r.json()["detail"]


def test_un_utilisateur_peut_avoir_plusieurs_badges(client, admin):
    u = creer_utilisateur(client, admin)
    creer_badge(client, admin, "AAAA0001", u["id"])
    creer_badge(client, admin, "AAAA0002", u["id"])
    assert len(client.get(f"/badges?utilisateur_id={u['id']}", headers=admin).json()) == 2


def test_filtre_badges_par_utilisateur(client, admin):
    u1 = creer_utilisateur(client, admin, matricule="M1")
    u2 = creer_utilisateur(client, admin, matricule="M2", nom="Kaci")
    creer_badge(client, admin, "AAAA0001", u1["id"])
    creer_badge(client, admin, "AAAA0002", u2["id"])
    liste = client.get(f"/badges?utilisateur_id={u2['id']}", headers=admin).json()
    assert [b["uid"] for b in liste] == ["AAAA0002"]
    assert len(client.get("/badges", headers=admin).json()) == 2


def test_lire_un_badge(client, admin):
    b = creer_badge(client, admin)
    assert client.get(f"/badges/{b['id']}", headers=admin).json() == b


def test_lire_un_badge_inexistant(client, admin):
    r = client.get("/badges/999", headers=admin)
    assert r.status_code == 404
    assert r.json()["detail"] == "Badge introuvable"


def test_modifier_un_badge(client, admin):
    b = creer_badge(client, admin)
    r = client.put(
        f"/badges/{b['id']}",
        json={"uid": "ffff0000", "utilisateur_id": b["utilisateur_id"], "statut": "revoque"},
        headers=admin,
    )
    assert r.status_code == 200
    assert r.json()["uid"] == "FFFF0000"
    assert r.json()["statut"] == "revoque"


def test_modifier_un_badge_inexistant(client, admin):
    u = creer_utilisateur(client, admin)
    r = client.put("/badges/999", json={"uid": "A", "utilisateur_id": u["id"]}, headers=admin)
    assert r.status_code == 404


def test_modifier_avec_un_uid_deja_pris(client, admin):
    b1 = creer_badge(client, admin, "AAAA0001")
    b2 = creer_badge(client, admin, "AAAA0002", b1["utilisateur_id"])
    r = client.put(
        f"/badges/{b2['id']}",
        json={"uid": "AAAA0001", "utilisateur_id": b2["utilisateur_id"]},
        headers=admin,
    )
    assert r.status_code == 409


def test_revoquer_puis_reactiver(client, admin):
    b = creer_badge(client, admin)
    r = client.patch(f"/badges/{b['id']}/revoquer", headers=admin)
    assert r.json()["statut"] == "revoque"
    r = client.patch(f"/badges/{b['id']}/activer", headers=admin)
    assert r.json()["statut"] == "actif"


def test_revoquer_un_badge_inexistant(client, admin):
    assert client.patch("/badges/999/revoquer", headers=admin).status_code == 404
    assert client.patch("/badges/999/activer", headers=admin).status_code == 404


def test_supprimer_un_badge(client, admin):
    b = creer_badge(client, admin)
    assert client.delete(f"/badges/{b['id']}", headers=admin).status_code == 200
    assert client.get(f"/badges/{b['id']}", headers=admin).status_code == 404


def test_supprimer_un_badge_inexistant(client, admin):
    assert client.delete("/badges/999", headers=admin).status_code == 404


def test_dernier_scan_n_est_pas_pris_pour_un_id(client, admin, monkeypatch):
    monkeypatch.setattr(mqtt_service, "dernier_scan", {"uid": "A1B2C3D4", "salle": "salle1", "heure": 123.0})
    r = client.get("/badges/dernier-scan", headers=admin)
    assert r.status_code == 200
    assert r.json() == {"uid": "A1B2C3D4", "salle": "salle1", "heure": 123.0}


def test_badges_sans_connexion(client):
    assert client.get("/badges").status_code == 401


def test_badges_interdits_a_l_enseignant(client, enseignant):
    assert client.get("/badges", headers=enseignant).status_code == 403