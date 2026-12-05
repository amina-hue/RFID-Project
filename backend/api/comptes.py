"""Gestion des comptes de connexion par l'administrateur.

L'administrateur crée le compte d'un enseignant : le serveur génère un mot de passe
TEMPORAIRE, envoyé par e-mail. L'enseignant doit le changer dès sa première connexion.
Toutes ces routes sont réservées au rôle admin (voir main.py).
"""
import sqlite3

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from database.sqlite_db import get_connection
from services.auth_service import (
    ROLES_VALIDES,
    compte_courant,
    generer_mot_de_passe_temporaire,
    hacher_mot_de_passe,
)
from services.email_service import envoyer_identifiants, envoyer_mot_de_passe_temporaire

router = APIRouter(prefix="/comptes", tags=["Comptes de connexion"])

SELECT_COMPTE = """
SELECT c.id, c.email, c.prenom, c.nom, c.roles, c.actif, c.doit_changer_mdp,
       c.utilisateur_id, u.matricule
FROM comptes c LEFT JOIN utilisateurs u ON u.id = c.utilisateur_id
"""


class CompteIn(BaseModel):
    utilisateur_id: int              # l'enseignant (ou l'admin) à qui on crée un compte
    email: str
    roles: list[str] | None = None   # par défaut : déduit du rôle de l'utilisateur


def en_dict(ligne) -> dict:
    d = dict(ligne)
    d["roles"] = [r for r in d["roles"].split(",") if r in ROLES_VALIDES]
    d["actif"] = bool(d["actif"])
    d["doit_changer_mdp"] = bool(d["doit_changer_mdp"])
    return d


def lire_compte(con, compte_id: int) -> dict:
    ligne = con.execute(SELECT_COMPTE + " WHERE c.id = ?", (compte_id,)).fetchone()
    if ligne is None:
        raise HTTPException(status_code=404, detail="Compte introuvable")
    return en_dict(ligne)


def verifier_email(email: str) -> str:
    email = email.strip().lower()
    if " " in email or email.count("@") != 1 or "." not in email.split("@")[1] or len(email) < 6:
        raise HTTPException(status_code=422, detail="Adresse email invalide")
    return email


@router.get("")
def lister():
    """Tous les comptes de connexion (jamais les mots de passe)."""
    con = get_connection()
    try:
        return [en_dict(l) for l in con.execute(SELECT_COMPTE + " ORDER BY c.nom, c.prenom").fetchall()]
    finally:
        con.close()


@router.post("", status_code=201)
def creer(c: CompteIn, moi: dict = Depends(compte_courant)):
    """Crée le compte d'un utilisateur existant et envoie le mot de passe temporaire par e-mail."""
    email = verifier_email(c.email)
    con = get_connection()
    try:
        u = con.execute(
            "SELECT id, nom, prenom, role FROM utilisateurs WHERE id = ?", (c.utilisateur_id,)
        ).fetchone()
        if u is None:
            raise HTTPException(status_code=404, detail="Utilisateur introuvable")

        if c.roles is None:
            if u["role"] not in ROLES_VALIDES:
                raise HTTPException(
                    status_code=422,
                    detail="Seuls les enseignants et les administrateurs peuvent avoir un compte de connexion.",
                )
            roles = [u["role"]]
        else:
            roles = list(dict.fromkeys(c.roles))   # sans doublons, ordre conservé
            if not roles or not set(roles) <= ROLES_VALIDES:
                raise HTTPException(status_code=422,
                                    detail=f"Rôles possibles : {sorted(ROLES_VALIDES)}")

        if con.execute("SELECT 1 FROM comptes WHERE utilisateur_id = ?", (u["id"],)).fetchone():
            raise HTTPException(status_code=409, detail="Cet utilisateur a déjà un compte de connexion")

        temporaire = generer_mot_de_passe_temporaire()
        try:
            cur = con.execute(
                "INSERT INTO comptes (email, mot_de_passe, prenom, nom, roles, utilisateur_id, doit_changer_mdp) "
                "VALUES (?,?,?,?,?,?,1)",
                (email, hacher_mot_de_passe(temporaire), u["prenom"], u["nom"], ",".join(roles), u["id"]),
            )
        except sqlite3.IntegrityError:
            raise HTTPException(status_code=409, detail="Cette adresse email est déjà utilisée")
        con.commit()

        compte = lire_compte(con, cur.lastrowid)
        try:
            envoyer_identifiants(
    email, u["prenom"], temporaire,
    par=f"{moi['prenom']} {moi['nom']}", reponse_a=moi["email"],
)
            
            compte["email_envoye"] = True
            compte["mot_de_passe_temporaire"] = temporaire   # affiché aussi à l'admin
        except Exception as e:
            print("Envoi e-mail impossible :", e)
            compte["email_envoye"] = False
            compte["mot_de_passe_temporaire"] = temporaire   # secours : l'admin le transmet à la main
        return compte
    finally:
        con.close()


@router.post("/{compte_id}/reinitialiser")
def reinitialiser(compte_id: int, moi: dict = Depends(compte_courant)):
    """Nouveau mot de passe temporaire (mot de passe oublié), envoyé par e-mail."""
    if compte_id == moi["id"]:
        raise HTTPException(status_code=400,
                            detail="Pour votre propre compte, utilisez « changer mon mot de passe ».")
    con = get_connection()
    try:
        lire_compte(con, compte_id)
        temporaire = generer_mot_de_passe_temporaire()
        con.execute(
            "UPDATE comptes SET mot_de_passe = ?, doit_changer_mdp = 1 WHERE id = ?",
            (hacher_mot_de_passe(temporaire), compte_id),
        )
        con.commit()

        compte = lire_compte(con, compte_id)
        try:
            envoyer_mot_de_passe_temporaire(
                compte["email"], compte["prenom"], temporaire,
                par=f"{moi['prenom']} {moi['nom']}", reponse_a=moi["email"],
            )
            compte["email_envoye"] = True
        except Exception as e:
            print("Envoi e-mail impossible :", e)
            compte["email_envoye"] = False
            compte["mot_de_passe_temporaire"] = temporaire
        return compte
    finally:
        con.close()


def changer_etat(compte_id: int, actif: int, moi: dict) -> dict:
    con = get_connection()
    try:
        cible = lire_compte(con, compte_id)
        if not actif:
            if compte_id == moi["id"]:
                raise HTTPException(status_code=400, detail="Vous ne pouvez pas désactiver votre propre compte.")
            if "admin" in cible["roles"]:
                autres = con.execute(
                    "SELECT COUNT(*) FROM comptes WHERE actif = 1 AND id != ? AND (',' || roles || ',') LIKE '%,admin,%'",
                    (compte_id,),
                ).fetchone()[0]
                if autres == 0:
                    raise HTTPException(status_code=400,
                                        detail="Impossible : il doit rester au moins un administrateur actif.")
        con.execute("UPDATE comptes SET actif = ? WHERE id = ?", (actif, compte_id))
        con.commit()
        return lire_compte(con, compte_id)
    finally:
        con.close()


@router.patch("/{compte_id}/desactiver")
def desactiver(compte_id: int, moi: dict = Depends(compte_courant)):
    """Empêche la connexion (et coupe les sessions en cours) sans supprimer le compte."""
    return changer_etat(compte_id, 0, moi)


@router.patch("/{compte_id}/activer")
def activer(compte_id: int, moi: dict = Depends(compte_courant)):
    """Réactive un compte désactivé."""
    return changer_etat(compte_id, 1, moi)