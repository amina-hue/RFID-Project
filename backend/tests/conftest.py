"""Outils communs aux tests : base SQLite temporaire, client HTTP, comptes de test.

Chaque test travaille sur une base vide dans un dossier temporaire :
la vraie base rfid.db n'est jamais touchée, et Docker (Mosquitto / InfluxDB)
n'a pas besoin d'être lancé.
"""
import sys
from datetime import datetime, timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

# Permet « from database... » même si pytest est lancé depuis un autre dossier
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from database import sqlite_db  # noqa: E402
from services import mqtt_service  # noqa: E402
from services.auth_service import creer_jeton  # noqa: E402

FORMAT_DATE = "%Y-%m-%d %H:%M:%S"


@pytest.fixture(autouse=True)
def base_temporaire(tmp_path, monkeypatch):
    """Redirige SQLite vers un fichier temporaire propre pour chaque test."""
    monkeypatch.setattr(sqlite_db, "DB_FILE", str(tmp_path / "test.db"))
    sqlite_db.init_schema()
    yield


@pytest.fixture
def client(monkeypatch):
    """Client HTTP de l'API, sans broker MQTT."""
    monkeypatch.setattr(mqtt_service, "lancer", lambda bloquant=False: None)
    from main import app

    with TestClient(app) as c:
        yield c


def creer_compte(email, roles="admin", doit_changer_mdp=0, actif=1):
    """Insère un compte directement en base et renvoie son jeton de connexion."""
    con = sqlite_db.get_connection()
    try:
        cur = con.execute(
            "INSERT INTO comptes (email, mot_de_passe, prenom, nom, roles, actif, doit_changer_mdp) "
            "VALUES (?,?,?,?,?,?,?)",
            (email, "pas-un-vrai-hash", "Test", "Compte", roles, actif, doit_changer_mdp),
        )
        con.commit()
        return creer_jeton(cur.lastrowid)
    finally:
        con.close()


@pytest.fixture
def admin(client):
    """En-têtes HTTP d'un administrateur connecté."""
    return {"Authorization": f"Bearer {creer_compte('admin@test.dz', 'admin')}"}


@pytest.fixture
def enseignant(client):
    """En-têtes HTTP d'un enseignant connecté."""
    return {"Authorization": f"Bearer {creer_compte('prof@test.dz', 'enseignant')}"}


# ---------- Données directes en base (pour tester la logique sans passer par l'API) ----------
def ajouter_utilisateur(nom="Benali", prenom="Amel", matricule="M001", role="etudiant"):
    con = sqlite_db.get_connection()
    try:
        cur = con.execute(
            "INSERT INTO utilisateurs (nom, prenom, matricule, role) VALUES (?,?,?,?)",
            (nom, prenom, matricule, role),
        )
        con.commit()
        return cur.lastrowid
    finally:
        con.close()


def ajouter_badge(uid, utilisateur_id, statut="actif"):
    con = sqlite_db.get_connection()
    try:
        cur = con.execute(
            "INSERT INTO badges (uid, utilisateur_id, statut) VALUES (?,?,?)",
            (uid, utilisateur_id, statut),
        )
        con.commit()
        return cur.lastrowid
    finally:
        con.close()


def ajouter_salle(nom="salle1", localisation="Bloc A"):
    con = sqlite_db.get_connection()
    try:
        cur = con.execute(
            "INSERT INTO salles (nom, localisation) VALUES (?,?)", (nom, localisation)
        )
        con.commit()
        return cur.lastrowid
    finally:
        con.close()


def ajouter_autorisation(utilisateur_id, salle_id, debut=None, fin=None, statut="active"):
    """Par défaut : valable depuis hier jusqu'à demain."""
    debut = debut or datetime.now() - timedelta(days=1)
    fin = fin or datetime.now() + timedelta(days=1)
    con = sqlite_db.get_connection()
    try:
        cur = con.execute(
            "INSERT INTO autorisations (utilisateur_id, salle_id, date_debut, date_fin, statut) "
            "VALUES (?,?,?,?,?)",
            (utilisateur_id, salle_id, debut.strftime(FORMAT_DATE), fin.strftime(FORMAT_DATE), statut),
        )
        con.commit()
        return cur.lastrowid
    finally:
        con.close()