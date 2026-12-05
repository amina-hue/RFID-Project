"""Authentification : mots de passe, jeton de connexion, vérification des rôles.

- Mot de passe : jamais stocké en clair, seulement une empreinte (PBKDF2 + sel aléatoire).
- Jeton : texte signé (HMAC-SHA256) qui contient l'identifiant du compte et une date d'expiration.
  Le front l'envoie dans l'en-tête  Authorization: Bearer <jeton>.
- Rôles : relus dans la base à chaque requête, donc désactiver un compte agit tout de suite.
"""
import base64
import hashlib
import hmac
import json
import os
import secrets
import time

from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from database.sqlite_db import get_connection

SECRET_PAR_DEFAUT = "secret-de-dev-a-changer"
SECRET = os.getenv("AUTH_SECRET", SECRET_PAR_DEFAUT).encode()
DUREE_JETON_S = int(os.getenv("AUTH_DUREE_HEURES", "8")) * 3600
ITERATIONS = 200_000
ROLES_VALIDES = {"admin", "enseignant"}
LONGUEUR_MIN_MDP = 8
MESSAGE_CHANGER_MDP = "Changement de mot de passe obligatoire"

if SECRET == SECRET_PAR_DEFAUT.encode():
    print("ATTENTION : AUTH_SECRET n'est pas défini, secret de développement utilisé "
          "(à changer avant la démo : export AUTH_SECRET=une-longue-phrase-secrete).")


# ---------- Mots de passe ----------
def hacher_mot_de_passe(mot_de_passe: str) -> str:
    sel = secrets.token_bytes(16)
    h = hashlib.pbkdf2_hmac("sha256", mot_de_passe.encode(), sel, ITERATIONS)
    return f"pbkdf2_sha256${ITERATIONS}${sel.hex()}${h.hex()}"


def verifier_mot_de_passe(mot_de_passe: str, stocke: str) -> bool:
    try:
        _, iterations, sel, attendu = stocke.split("$")
        h = hashlib.pbkdf2_hmac("sha256", mot_de_passe.encode(), bytes.fromhex(sel), int(iterations))
    except (ValueError, TypeError):
        return False
    return hmac.compare_digest(h.hex(), attendu)


ALPHABET_TEMPORAIRE = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # sans 0/O, 1/l/I


def generer_mot_de_passe_temporaire(longueur: int = 10) -> str:
    """Mot de passe aléatoire à donner une seule fois à la personne (qui le changera)."""
    return "".join(secrets.choice(ALPHABET_TEMPORAIRE) for _ in range(longueur))


# ---------- Jeton ----------
def _b64(donnees: bytes) -> str:
    return base64.urlsafe_b64encode(donnees).decode().rstrip("=")


def creer_jeton(compte_id: int, duree_s: int | None = None) -> str:
    charge = {"sub": compte_id, "exp": int(time.time()) + (DUREE_JETON_S if duree_s is None else duree_s)}
    corps = _b64(json.dumps(charge, separators=(",", ":")).encode())
    signature = hmac.new(SECRET, corps.encode(), hashlib.sha256).hexdigest()
    return f"{corps}.{signature}"


def lire_jeton(jeton: str):
    """Retourne l'identifiant du compte, ou None si le jeton est faux ou expiré."""
    try:
        corps, signature = jeton.split(".")
        attendue = hmac.new(SECRET, corps.encode(), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(signature, attendue):
            return None
        charge = json.loads(base64.urlsafe_b64decode(corps + "=" * (-len(corps) % 4)))
        if charge["exp"] < time.time():
            return None
        return int(charge["sub"])
    except Exception:
        return None


# ---------- Comptes ----------
def compte_en_dict(ligne) -> dict:
    roles = [r for r in ligne["roles"].split(",") if r in ROLES_VALIDES]
    return {
        "id": ligne["id"],
        "email": ligne["email"],
        "prenom": ligne["prenom"],
        "nom": ligne["nom"],
        "roles": roles,
        "utilisateur_id": ligne["utilisateur_id"],
        "doit_changer_mdp": bool(ligne["doit_changer_mdp"]),
    }


def chercher_compte_par_email(email: str):
    con = get_connection()
    try:
        return con.execute(
            "SELECT * FROM comptes WHERE email = ? AND actif = 1", (email.strip().lower(),)
        ).fetchone()
    finally:
        con.close()


# ---------- Protection des routes ----------
bearer = HTTPBearer(auto_error=False)


def compte_courant_brut(identifiants: HTTPAuthorizationCredentials | None = Depends(bearer)) -> dict:
    """Le compte connecté, d'après le jeton. Sert seulement à /auth/moi et au changement de mot de passe."""
    if identifiants is None:
        raise HTTPException(status_code=401, detail="Connexion requise",
                            headers={"WWW-Authenticate": "Bearer"})
    compte_id = lire_jeton(identifiants.credentials)
    if compte_id is None:
        raise HTTPException(status_code=401, detail="Session expirée ou invalide",
                            headers={"WWW-Authenticate": "Bearer"})
    con = get_connection()
    try:
        ligne = con.execute(
            "SELECT * FROM comptes WHERE id = ? AND actif = 1", (compte_id,)
        ).fetchone()
    finally:
        con.close()
    if ligne is None:
        raise HTTPException(status_code=401, detail="Compte introuvable ou désactivé",
                            headers={"WWW-Authenticate": "Bearer"})
    return compte_en_dict(ligne)


def compte_courant(compte: dict = Depends(compte_courant_brut)) -> dict:
    """Comme compte_courant_brut, mais refuse tant que le mot de passe temporaire n'a pas été changé."""
    if compte["doit_changer_mdp"]:
        raise HTTPException(status_code=403, detail=MESSAGE_CHANGER_MDP)
    return compte


def exiger_role(*roles: str):
    """Dépendance : le compte doit avoir au moins un de ces rôles."""
    def verifier(compte: dict = Depends(compte_courant)) -> dict:
        if not set(roles) & set(compte["roles"]):
            raise HTTPException(status_code=403, detail="Droits insuffisants pour cette action")
        return compte
    return verifier


def lecture_enseignant_ecriture_admin(request: Request, compte: dict = Depends(compte_courant)) -> dict:
    """Lecture (GET) : admin ou enseignant. Création, modification, suppression : admin seulement."""
    autorises = {"admin", "enseignant"} if request.method in ("GET", "HEAD") else {"admin"}
    if not autorises & set(compte["roles"]):
        raise HTTPException(status_code=403, detail="Droits insuffisants pour cette action")
    return compte
