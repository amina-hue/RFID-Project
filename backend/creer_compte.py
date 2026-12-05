"""Crée un compte de connexion, ou change son mot de passe s'il existe déjà.

Usage (depuis backend/, venv activé) :
  python creer_compte.py email prenom nom roles

Exemples :
  python creer_compte.py amina.albane@univ-lumiere.dz Amina Albane admin
  python creer_compte.py nadia.kaci@univ-lumiere.dz Nadia Kaci enseignant
  python creer_compte.py amel.benali@univ-lumiere.dz Amel Benali enseignant,admin

Le mot de passe est demandé au clavier (il ne s'affiche pas).
"""
import getpass
import sys

from database.sqlite_db import get_connection, init_schema
from services.auth_service import ROLES_VALIDES, hacher_mot_de_passe

if len(sys.argv) != 5:
    print(__doc__)
    sys.exit(1)

email, prenom, nom, roles_texte = sys.argv[1].strip().lower(), sys.argv[2], sys.argv[3], sys.argv[4]
roles = [r.strip() for r in roles_texte.split(",") if r.strip()]
if not roles or not set(roles) <= ROLES_VALIDES:
    print(f"Rôles invalides. Valeurs possibles : {sorted(ROLES_VALIDES)} (séparés par une virgule)")
    sys.exit(1)

mot_de_passe = getpass.getpass("Mot de passe (8 caractères minimum) : ")
if len(mot_de_passe) < 8:
    print("Mot de passe trop court.")
    sys.exit(1)
if mot_de_passe != getpass.getpass("Confirmez le mot de passe : "):
    print("Les deux mots de passe sont différents.")
    sys.exit(1)

init_schema()
con = get_connection()
try:
    con.execute(
        "INSERT INTO comptes (email, mot_de_passe, prenom, nom, roles) VALUES (?,?,?,?,?) "
        "ON CONFLICT(email) DO UPDATE SET mot_de_passe = excluded.mot_de_passe, "
        "prenom = excluded.prenom, nom = excluded.nom, roles = excluded.roles, actif = 1",
        (email, hacher_mot_de_passe(mot_de_passe), prenom, nom, ",".join(roles)),
    )
    con.commit()
    print(f"Compte {email} enregistré ({', '.join(roles)}).")
finally:
    con.close()
