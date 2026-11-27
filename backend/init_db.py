"""Remplit la base SQLite (rfid.db) avec des données de test.

Usage (depuis le dossier backend/, avec le venv activé) :
  python init_db.py            # remplit la base si elle est vide
  python init_db.py --reset    # efface tout et recrée les données de test
"""
import sys

from database.sqlite_db import get_connection, init_schema

DEBUT = "2026-01-01 00:00:00"
FIN = "2027-12-31 23:59:59"

utilisateurs = [
    # (nom, prenom, matricule, role)
    ("Albane", "Amina", "ADM001", "admin"),
    ("Belarbi", "Tinhinane", "ETU001", "etudiant"),
    ("Benazzouz", "Sonia", "ETU002", "etudiant"),
    ("Melissa", "Azil", "ETU003", "etudiant"),
    ("Periode", "Test", "ETU004", "etudiant"),
]

# Seulement les VRAIS badges. statut : 'actif' ou 'revoque' (du texte, pas 1 ou 0)
badges = [
    # (uid, matricule, statut)
    ("D7F3DF3A", "ETU002", "actif"),     # vrai badge 1 : accepté
    ("4C31C733", "ETU003", "revoque"),   # vrai badge 2 : révoqué, donc refusé
]

salles = [
    ("salle1", "Salle TP 1"),
    ("salle2", "Salle TP 2"),
]

autorisations = [
    # (matricule, salle, date_debut, date_fin)
    ("ADM001", "salle1", DEBUT, FIN),
    ("ADM001", "salle2", DEBUT, FIN),
    ("ETU001", "salle1", DEBUT, FIN),
    ("ETU002", "salle1", DEBUT, FIN),
    ("ETU002", "salle2", DEBUT, FIN),
    ("ETU003", "salle1", DEBUT, FIN),
    ("ETU004", "salle1", "2025-01-01 00:00:00", "2025-12-31 23:59:59"),  # expirée
]


def vider(con):
    """Efface toutes les données (dans l'ordre, à cause des liens entre tables)."""
    for table in ("autorisations", "badges", "salles", "utilisateurs"):
        con.execute(f"DELETE FROM {table}")
    con.execute("DELETE FROM sqlite_sequence")   # remet les numéros d'id à 1
    con.commit()


init_schema()
con = get_connection()
try:
    if "--reset" in sys.argv:
        vider(con)
        print("Anciennes données effacées.")

    deja = con.execute("SELECT COUNT(*) FROM utilisateurs").fetchone()[0]
    if deja:
        print("La base contient déjà des données : rien à ajouter.")
        print("Pour tout recréer : python init_db.py --reset")
    else:
        con.executemany(
            "INSERT INTO utilisateurs (nom, prenom, matricule, role) VALUES (?,?,?,?)",
            utilisateurs,
        )
        con.executemany("INSERT INTO salles (nom, localisation) VALUES (?,?)", salles)
        for uid, matricule, statut in badges:
            con.execute(
                "INSERT INTO badges (uid, utilisateur_id, statut) "
                "VALUES (?, (SELECT id FROM utilisateurs WHERE matricule = ?), ?)",
                (uid, matricule, statut),
            )
        for matricule, salle, debut, fin in autorisations:
            con.execute(
                "INSERT INTO autorisations (utilisateur_id, salle_id, date_debut, date_fin) "
                "VALUES ((SELECT id FROM utilisateurs WHERE matricule = ?), "
                "(SELECT id FROM salles WHERE nom = ?), ?, ?)",
                (matricule, salle, debut, fin),
            )
        con.commit()
        print("Base rfid.db prête.")
finally:
    con.close()