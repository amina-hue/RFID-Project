"""Connexion : un email et un mot de passe donnent un jeton, utilisé ensuite par le front."""
import time

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from database.sqlite_db import get_connection
from services.auth_service import (
    LONGUEUR_MIN_MDP,
    chercher_compte_par_email,
    compte_courant_brut,
    compte_en_dict,
    creer_jeton,
    hacher_mot_de_passe,
    verifier_mot_de_passe,
)

router = APIRouter(prefix="/auth", tags=["Authentification"])

# Anti « essais en boucle » : 5 échecs par email, puis blocage de 5 minutes
MAX_ECHECS = 5
BLOCAGE_S = 300
echecs: dict[str, list] = {}   # email -> [nombre d'échecs, heure du premier échec]

# Empreinte factice : on fait le même calcul même si l'email n'existe pas
# (pour qu'on ne puisse pas deviner quels emails existent d'après le temps de réponse)
EMPREINTE_FACTICE = "pbkdf2_sha256$200000$00000000000000000000000000000000$" + "0" * 64


class LoginIn(BaseModel):
    email: str
    mot_de_passe: str


def verifier_blocage(email: str):
    essai = echecs.get(email)
    if essai and time.time() - essai[1] > BLOCAGE_S:
        echecs.pop(email, None)
        return
    if essai and essai[0] >= MAX_ECHECS:
        raise HTTPException(status_code=429,
                            detail="Trop de tentatives. Réessayez dans quelques minutes.")


def noter_echec(email: str):
    essai = echecs.setdefault(email, [0, time.time()])
    essai[0] += 1


@router.post("/login")
def login(d: LoginIn):
    """Vérifie l'email et le mot de passe, puis renvoie le jeton et les rôles du compte."""
    email = d.email.strip().lower()
    verifier_blocage(email)

    ligne = chercher_compte_par_email(email)
    stocke = ligne["mot_de_passe"] if ligne else EMPREINTE_FACTICE
    mot_de_passe_ok = verifier_mot_de_passe(d.mot_de_passe, stocke)

    if ligne is None or not mot_de_passe_ok:
        noter_echec(email)
        raise HTTPException(status_code=401, detail="Email ou mot de passe incorrect.")

    compte = compte_en_dict(ligne)
    if not compte["roles"]:
        raise HTTPException(status_code=403, detail="Ce compte n'a aucun rôle.")

    echecs.pop(email, None)
    return {
        "token": creer_jeton(compte["id"]),
        "email": compte["email"],
        "prenom": compte["prenom"],
        "nom": compte["nom"],
        "roles": compte["roles"],
        "doit_changer_mdp": compte["doit_changer_mdp"],
    }


@router.get("/moi")
def moi(compte: dict = Depends(compte_courant_brut)):
    """Le compte actuellement connecté (utile pour vérifier qu'on est bien connecté)."""
    return compte


class ChangerMotDePasseIn(BaseModel):
    ancien: str
    nouveau: str


@router.post("/changer-mot-de-passe")
def changer_mot_de_passe(d: ChangerMotDePasseIn, compte: dict = Depends(compte_courant_brut)):
    """Change son propre mot de passe (obligatoire après un mot de passe temporaire)."""
    con = get_connection()
    try:
        ligne = con.execute("SELECT mot_de_passe FROM comptes WHERE id = ?", (compte["id"],)).fetchone()
        if ligne is None or not verifier_mot_de_passe(d.ancien, ligne["mot_de_passe"]):
            raise HTTPException(status_code=400, detail="L'ancien mot de passe est incorrect.")
        if len(d.nouveau) < LONGUEUR_MIN_MDP:
            raise HTTPException(status_code=422,
                                detail=f"Le nouveau mot de passe doit faire au moins {LONGUEUR_MIN_MDP} caractères.")
        if d.nouveau == d.ancien:
            raise HTTPException(status_code=422,
                                detail="Le nouveau mot de passe doit être différent de l'ancien.")
        con.execute(
            "UPDATE comptes SET mot_de_passe = ?, doit_changer_mdp = 0 WHERE id = ?",
            (hacher_mot_de_passe(d.nouveau), compte["id"]),
        )
        con.commit()
        return {"message": "Mot de passe modifié."}
    finally:
        con.close()
