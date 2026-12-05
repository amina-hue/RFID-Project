"""API salles : /salles (lecture : admin ou enseignant, écriture : admin)."""


def creer(client, admin, nom="salle1", localisation="Bloc A"):
    r = client.post("/salles", json={"nom": nom, "localisation": localisation}, headers=admin)
    assert r.status_code == 201
    return r.json()


def test_liste_vide(client, admin):
    r = client.get("/salles", headers=admin)
    assert r.status_code == 200
    assert r.json() == []


def test_creer_une_salle(client, admin):
    r = client.post("/salles", json={"nom": "salle1", "localisation": "Bloc A"}, headers=admin)
    assert r.status_code == 201
    corps = r.json()
    assert corps["nom"] == "salle1"
    assert corps["localisation"] == "Bloc A"
    assert isinstance(corps["id"], int)


def test_creer_une_salle_sans_localisation(client, admin):
    r = client.post("/salles", json={"nom": "salle1"}, headers=admin)
    assert r.status_code == 201
    assert r.json()["localisation"] is None


def test_creer_sans_nom_donne_422(client, admin):
    assert client.post("/salles", json={"localisation": "Bloc A"}, headers=admin).status_code == 422


def test_nom_en_double_donne_409(client, admin):
    creer(client, admin, "salle1")
    r = client.post("/salles", json={"nom": "salle1"}, headers=admin)
    assert r.status_code == 409
    assert "existe déjà" in r.json()["detail"]


def test_liste_triee_par_nom(client, admin):
    creer(client, admin, "salle3")
    creer(client, admin, "salle1")
    creer(client, admin, "salle2")
    noms = [s["nom"] for s in client.get("/salles", headers=admin).json()]
    assert noms == ["salle1", "salle2", "salle3"]


def test_lire_une_salle(client, admin):
    salle = creer(client, admin)
    r = client.get(f"/salles/{salle['id']}", headers=admin)
    assert r.status_code == 200
    assert r.json()["nom"] == "salle1"


def test_lire_une_salle_inexistante(client, admin):
    r = client.get("/salles/999", headers=admin)
    assert r.status_code == 404
    assert r.json()["detail"] == "Salle introuvable"


def test_id_non_numerique_donne_422(client, admin):
    assert client.get("/salles/abc", headers=admin).status_code == 422


def test_modifier_une_salle(client, admin):
    salle = creer(client, admin)
    r = client.put(f"/salles/{salle['id']}", json={"nom": "salle1bis", "localisation": "Bloc B"}, headers=admin)
    assert r.status_code == 200
    assert client.get(f"/salles/{salle['id']}", headers=admin).json()["nom"] == "salle1bis"


def test_modifier_une_salle_inexistante(client, admin):
    r = client.put("/salles/999", json={"nom": "x"}, headers=admin)
    assert r.status_code == 404


def test_modifier_avec_un_nom_deja_pris_donne_409(client, admin):
    creer(client, admin, "salle1")
    salle2 = creer(client, admin, "salle2")
    r = client.put(f"/salles/{salle2['id']}", json={"nom": "salle1"}, headers=admin)
    assert r.status_code == 409


def test_supprimer_une_salle(client, admin):
    salle = creer(client, admin)
    r = client.delete(f"/salles/{salle['id']}", headers=admin)
    assert r.status_code == 200
    assert client.get(f"/salles/{salle['id']}", headers=admin).status_code == 404


def test_supprimer_une_salle_inexistante(client, admin):
    assert client.delete("/salles/999", headers=admin).status_code == 404


def test_supprimer_une_salle_supprime_ses_autorisations(client, admin):
    user = client.post(
        "/utilisateurs",
        json={"nom": "Benali", "prenom": "Amel", "matricule": "M001", "role": "etudiant"},
        headers=admin,
    ).json()
    salle = creer(client, admin)
    client.post("/autorisations", json={"utilisateur_id": user["id"], "salle_id": salle["id"]}, headers=admin)
    client.delete(f"/salles/{salle['id']}", headers=admin)
    assert client.get("/autorisations", headers=admin).json() == []


# ---------- Droits ----------
def test_sans_connexion_refuse(client):
    assert client.get("/salles").status_code == 401


def test_enseignant_peut_lire(client, admin, enseignant):
    creer(client, admin)
    assert client.get("/salles", headers=enseignant).status_code == 200


def test_enseignant_ne_peut_pas_ecrire(client, admin, enseignant):
    salle = creer(client, admin)
    assert client.post("/salles", json={"nom": "x"}, headers=enseignant).status_code == 403
    assert client.put(f"/salles/{salle['id']}", json={"nom": "x"}, headers=enseignant).status_code == 403
    assert client.delete(f"/salles/{salle['id']}", headers=enseignant).status_code == 403