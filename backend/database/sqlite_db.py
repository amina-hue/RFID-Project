"""Connexion à SQLite et création des tables."""
import os
import sqlite3

# Fichier rfid.db dans le dossier backend (quel que soit le dossier de lancement)
DB_FILE = os.getenv(
    "SQLITE_FILE",
    os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "rfid.db"),
)

SCHEMA = """
CREATE TABLE IF NOT EXISTS utilisateurs (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    nom       TEXT NOT NULL,
    prenom    TEXT NOT NULL,
    matricule TEXT NOT NULL UNIQUE,
    role      TEXT NOT NULL            -- etudiant, enseignant, technicien, admin
);

CREATE TABLE IF NOT EXISTS badges (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    uid            TEXT NOT NULL UNIQUE,   -- numéro du badge, ex: A1B2C3D4
    utilisateur_id INTEGER NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
    statut         TEXT NOT NULL DEFAULT 'actif'   -- actif, revoque
);

CREATE TABLE IF NOT EXISTS salles (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    nom          TEXT NOT NULL UNIQUE,   -- identique au nom MQTT : salle1, salle2...
    localisation TEXT
);

CREATE TABLE IF NOT EXISTS autorisations (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    utilisateur_id INTEGER NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
    salle_id       INTEGER NOT NULL REFERENCES salles(id) ON DELETE CASCADE,
    date_debut     TEXT NOT NULL,          -- 'AAAA-MM-JJ HH:MM:SS'
    date_fin       TEXT NOT NULL,
    statut         TEXT NOT NULL DEFAULT 'active'  -- active, suspendue
);

CREATE TABLE IF NOT EXISTS comptes (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    email          TEXT NOT NULL UNIQUE,
    mot_de_passe   TEXT NOT NULL,          -- empreinte du mot de passe, jamais le mot de passe lui-même
    prenom         TEXT NOT NULL,
    nom            TEXT NOT NULL,
    roles          TEXT NOT NULL,          -- 'admin', 'enseignant' ou 'enseignant,admin'
    utilisateur_id INTEGER REFERENCES utilisateurs(id) ON DELETE SET NULL,
    actif          INTEGER NOT NULL DEFAULT 1,  -- 1 = peut se connecter, 0 = désactivé
    doit_changer_mdp INTEGER NOT NULL DEFAULT 0 -- 1 = mot de passe temporaire : à changer à la prochaine connexion
);
"""


def get_connection():
    """Ouvre une connexion SQLite (les lignes se lisent comme des dictionnaires)."""
    con = sqlite3.connect(DB_FILE)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA foreign_keys = ON")
    return con


def init_schema():
    """Crée les tables si elles n'existent pas."""
    con = get_connection()
    try:
        con.executescript(SCHEMA)
        # Base créée avant l'ajout de la colonne doit_changer_mdp : on la complète
        colonnes = [ligne[1] for ligne in con.execute("PRAGMA table_info(comptes)")]
        if "doit_changer_mdp" not in colonnes:
            con.execute("ALTER TABLE comptes ADD COLUMN doit_changer_mdp INTEGER NOT NULL DEFAULT 0")
        con.commit()
    finally:
        con.close()