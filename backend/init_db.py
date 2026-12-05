"""Prépare la base SQLite (rfid.db) : crée les tables et le premier compte admin.

Tout le reste (utilisateurs, badges, salles, autorisations) se crée depuis l'application.

Usage (depuis backend/, venv activé) :
  python init_db.py            # crée les tables, et le premier admin si aucun compte n'existe
  python init_db.py --reset    # efface TOUT puis recrée les tables
"""
import sys
from getpass import getpass

from database.sqlite_db import get_connection, init_schema
from services.auth_service import hacher_mot_de_passe


def vider(con):
    for table in ("comptes", "autorisations", "badges", "salles", "utilisateurs"):
        con.execute(f"DELETE FROM {table}")
    con.execute("DELETE FROM sqlite_sequence")
    con.commit()


def creer_premier_admin(con):
    print("Création du premier compte administrateur :")
    prenom = input("  Prénom : ").strip()
    nom = input("  Nom : ").strip()
    email = input("  Email : ").strip().lower()
    mot_de_passe = getpass("  Mot de passe : ")
    if not (prenom and nom and email and mot_de_passe):
        print("Tous les champs sont obligatoires, abandon.")
        return
    cur = con.execute(
        "INSERT INTO utilisateurs (nom, prenom, matricule, role) VALUES (?,?,?,?)",
        (nom, prenom, "ADM001", "admin"),
    )
    con.execute(
        "INSERT INTO comptes (email, mot_de_passe, prenom, nom, roles, utilisateur_id) "
        "VALUES (?,?,?,?,?,?)",
        (email, hacher_mot_de_passe(mot_de_passe), prenom, nom, "admin", cur.lastrowid),
    )
    con.commit()
    print("Compte admin créé. Connectez-vous avec cet email.")


init_schema()
con = get_connection()
try:
    if "--reset" in sys.argv:
        vider(con)
        print("Anciennes données effacées.")
    if con.execute("SELECT COUNT(*) FROM comptes").fetchone()[0] == 0:
        creer_premier_admin(con)
    else:
        print("Base prête (un compte existe déjà).")
finally:
    con.close()