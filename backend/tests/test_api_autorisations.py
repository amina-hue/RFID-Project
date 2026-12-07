"""API autorisations : /autorisations (admin seulement)."""
from datetime import date, datetime, timedelta

from services.periode import fin_semestre, libelle


def nouvel_utilisateur(client, admin, matricule="M001", nom="Benali", prenom="Amel"):
    r = client.post(
        "/utilisateurs",
        json={"nom": nom, "prenom": prenom, "matricule": matricule, "role": "etudiant"},
        headers=admin,
    )
    assert r.status_code == 201
    return r.json()


def nouvelle_salle(client, admin, nom="salle1"):
    r = client.post("/salles", json={"nom": nom}, headers=admin)
    assert r.status_code == 201
    return r.json()


def nouvelle_autorisation(client, admin, **extra):
    user = extra.pop("user", None) or nouvel_utilisateur(client, admin)
    salle = extra.pop("salle", None) or nouvelle_salle(client, admin)
    corps = {"utilisateur_id": user["id"], "salle_id": salle["id"], **extra}
    r = client.post("/autorisations", json=corps, headers=admin)
    assert r.status_code == 201, r.text
    return r.json()


# ---------- Création ----------
def test_creer_sans_dates_couvre_jusqu_a_la_fin_du_semestre(client, admin):
    a = nouvelle_autorisation(client, admin)
    assert a["statut"] == "active"
    assert a["date_debut"].startswith(date.today().isoformat())
    assert a["date_debut"].endswith("00:00:00")
    assert a["date_fin"] == fin_semestre().strftime("%Y-%m-%d %H:%M:%S")


def test_creer_renvoie_les_noms_de_l_utilisateur_et_de_la_salle(client, admin):
    a = nouvelle_autorisation(client, admin)
    assert a["utilisateur"] == "Amel Benali"
    assert a["salle"] == "salle1"


def test_creer_avec_des_dates_precises(client, admin):
    a = nouvelle_autorisation(
        client, admin, date_debut="2026-10-01T08:00:00", date_fin="2026-10-31T16:00:00"
    )
    assert a["date_debut"] == "2026-10-01 08:00:00"
    assert a["date_fin"] == "2026-10-31 16:00:00"


def test_utilisateur_inexistant_donne_404(client, admin):
    salle = nouvelle_salle(client, admin)
    r = client.post("/autorisations", json={"utilisateur_id": 999, "salle_id": salle["id"]}, headers=admin)
    assert r.status_code == 404
    assert r.json()["detail"] == "Utilisateur introuvable"


def test_salle_inexistante_donne_404(client, admin):
    user = nouvel_utilisateur(client, admin)
    r = client.post("/autorisations", json={"utilisateur_id": user["id"], "salle_id": 999}, headers=admin)
    assert r.status_code == 404
    assert r.json()["detail"] == "Salle introuvable"


def test_statut_invalide_donne_422(client, admin):
    user, salle = nouvel_utilisateur(client, admin), nouvelle_salle(client, admin)
    r = client.post(
        "/autorisations",
        json={"utilisateur_id": user["id"], "salle_id": salle["id"], "statut": "bizarre"},
        headers=admin,
    )
    assert r.status_code == 422


def test_date_fin_avant_date_debut_donne_422(client, admin):
    user, salle = nouvel_utilisateur(client, admin), nouvelle_salle(client, admin)
    r = client.post(
        "/autorisations",
        json={
            "utilisateur_id": user["id"],
            "salle_id": salle["id"],
            "date_debut": "2026-10-31T00:00:00",
            "date_fin": "2026-10-01T00:00:00",
        },
        headers=admin,
    )
    assert r.status_code == 422


def test_date_fin_egale_date_debut_donne_422(client, admin):
    user, salle = nouvel_utilisateur(client, admin), nouvelle_salle(client, admin)
    r = client.post(
        "/autorisations",
        json={
            "utilisateur_id": user["id"],
            "salle_id": salle["id"],
            "date_debut": "2026-10-01T08:00:00",
            "date_fin": "2026-10-01T08:00:00",
        },
        headers=admin,
    )
    assert r.status_code == 422


def test_champs_obligatoires_manquants_donnent_422(client, admin):
    assert client.post("/autorisations", json={}, headers=admin).status_code == 422


def test_date_illisible_donne_422(client, admin):
    user, salle = nouvel_utilisateur(client, admin), nouvelle_salle(client, admin)
    r = client.post(
        "/autorisations",
        json={"utilisateur_id": user["id"], "salle_id": salle["id"], "date_debut": "pas-une-date"},
        headers=admin,
    )
    assert r.status_code == 422


# ---------- Lecture ----------
def test_liste_vide(client, admin):
    assert client.get("/autorisations", headers=admin).json() == []


def test_lire_une_autorisation(client, admin):
    a = nouvelle_autorisation(client, admin)
    r = client.get(f"/autorisations/{a['id']}", headers=admin)
    assert r.status_code == 200
    assert r.json() == a


def test_lire_une_autorisation_inexistante(client, admin):
    r = client.get("/autorisations/999", headers=admin)
    assert r.status_code == 404
    assert r.json()["detail"] == "Autorisation introuvable"


def test_filtre_par_utilisateur_et_par_salle(client, admin):
    u1 = nouvel_utilisateur(client, admin, "M001", "Benali", "Amel")
    u2 = nouvel_utilisateur(client, admin, "M002", "Kaci", "Nadia")
    s1 = nouvelle_salle(client, admin, "salle1")
    s2 = nouvelle_salle(client, admin, "salle2")
    nouvelle_autorisation(client, admin, user=u1, salle=s1)
    nouvelle_autorisation(client, admin, user=u1, salle=s2)
    nouvelle_autorisation(client, admin, user=u2, salle=s1)

    assert len(client.get("/autorisations", headers=admin).json()) == 3
    assert len(client.get(f"/autorisations?utilisateur_id={u1['id']}", headers=admin).json()) == 2
    assert len(client.get(f"/autorisations?salle_id={s1['id']}", headers=admin).json()) == 2
    both = client.get(f"/autorisations?utilisateur_id={u1['id']}&salle_id={s1['id']}", headers=admin).json()
    assert len(both) == 1


def test_periode_par_defaut_n_est_pas_prise_pour_un_id(client, admin):
    r = client.get("/autorisations/periode-par-defaut", headers=admin)
    assert r.status_code == 200
    corps = r.json()
    assert corps["libelle"] == libelle()
    assert corps["date_fin"].startswith(fin_semestre().strftime("%Y-%m-%d"))


# ---------- Modification ----------
def test_modifier_une_autorisation(client, admin):
    a = nouvelle_autorisation(client, admin)
    r = client.put(
        f"/autorisations/{a['id']}",
        json={
            "utilisateur_id": a["utilisateur_id"],
            "salle_id": a["salle_id"],
            "date_debut": "2026-11-01T00:00:00",
            "date_fin": "2026-11-30T23:59:59",
            "statut": "suspendue",
        },
        headers=admin,
    )
    assert r.status_code == 200
    assert r.json()["date_fin"] == "2026-11-30 23:59:59"
    assert r.json()["statut"] == "suspendue"


def test_modifier_une_autorisation_inexistante(client, admin):
    user, salle = nouvel_utilisateur(client, admin), nouvelle_salle(client, admin)
    r = client.put(
        "/autorisations/999",
        json={"utilisateur_id": user["id"], "salle_id": salle["id"]},
        headers=admin,
    )
    assert r.status_code == 404


def test_modifier_avec_une_salle_inexistante(client, admin):
    a = nouvelle_autorisation(client, admin)
    r = client.put(
        f"/autorisations/{a['id']}",
        json={"utilisateur_id": a["utilisateur_id"], "salle_id": 999},
        headers=admin,
    )
    assert r.status_code == 404


# ---------- Suspendre / activer ----------
def test_suspendre(client, admin):
    a = nouvelle_autorisation(client, admin)
    r = client.patch(f"/autorisations/{a['id']}/suspendre", headers=admin)
    assert r.status_code == 200
    assert r.json()["statut"] == "suspendue"


def test_suspendre_une_autorisation_inexistante(client, admin):
    assert client.patch("/autorisations/999/suspendre", headers=admin).status_code == 404


def test_activer_remet_la_periode_du_jour_a_la_fin_du_semestre(client, admin):
    a = nouvelle_autorisation(
        client, admin, date_debut="2020-01-01T00:00:00", date_fin="2020-06-30T00:00:00", statut="suspendue"
    )
    r = client.patch(f"/autorisations/{a['id']}/activer", headers=admin)
    assert r.status_code == 200
    corps = r.json()
    assert corps["statut"] == "active"
    assert corps["date_debut"].startswith(date.today().isoformat())
    assert corps["date_fin"] == fin_semestre().strftime("%Y-%m-%d %H:%M:%S")


def test_activer_une_autorisation_inexistante(client, admin):
    assert client.patch("/autorisations/999/activer", headers=admin).status_code == 404


# ---------- Suppression ----------
def test_supprimer(client, admin):
    a = nouvelle_autorisation(client, admin)
    assert client.delete(f"/autorisations/{a['id']}", headers=admin).status_code == 200
    assert client.get(f"/autorisations/{a['id']}", headers=admin).status_code == 404


def test_supprimer_une_autorisation_inexistante(client, admin):
    assert client.delete("/autorisations/999", headers=admin).status_code == 404


def test_supprimer_un_utilisateur_supprime_ses_autorisations(client, admin):
    a = nouvelle_autorisation(client, admin)
    client.delete(f"/utilisateurs/{a['utilisateur_id']}", headers=admin)
    assert client.get("/autorisations", headers=admin).json() == []


# ---------- Droits ----------
def test_sans_connexion_refuse(client):
    assert client.get("/autorisations").status_code == 401


def test_enseignant_n_a_aucun_acces(client, enseignant):
    assert client.get("/autorisations", headers=enseignant).status_code == 403
    assert client.post("/autorisations", json={"utilisateur_id": 1, "salle_id": 1}, headers=enseignant).status_code == 403