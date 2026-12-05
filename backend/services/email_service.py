"""Envoi d'e-mails via SMTP (configuré par variables d'environnement)."""
import os
import smtplib
from email.message import EmailMessage

SMTP_HOTE = os.getenv("SMTP_HOTE", "smtp.gmail.com")
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
SMTP_USER = os.getenv("SMTP_USER")
SMTP_MOT_DE_PASSE = os.getenv("SMTP_MOT_DE_PASSE")


def _envoyer(destinataire: str, sujet: str, texte: str, reponse_a: str | None = None):
    if not (SMTP_USER and SMTP_MOT_DE_PASSE):
        raise RuntimeError("SMTP_USER et SMTP_MOT_DE_PASSE ne sont pas définis")
    msg = EmailMessage()
    msg["Subject"] = sujet
    msg["From"] = SMTP_USER
    msg["To"] = destinataire
    if reponse_a:
        msg["Reply-To"] = reponse_a
    msg.set_content(texte)
    with smtplib.SMTP(SMTP_HOTE, SMTP_PORT, timeout=15) as s:
        s.starttls()
        s.login(SMTP_USER, SMTP_MOT_DE_PASSE)
        s.send_message(msg)


def envoyer_mot_de_passe_temporaire(destinataire, prenom, mot_de_passe, par=None, reponse_a=None):
    qui = f"{par}, administrateur," if par else "Un administrateur"
    _envoyer(
        destinataire,
        "Votre mot de passe temporaire",
        f"Bonjour {prenom},\n\n"
        f"{qui} a réinitialisé votre mot de passe.\n"
        f"Mot de passe temporaire : {mot_de_passe}\n\n"
        f"Connectez-vous avec votre e-mail, puis changez-le immédiatement.\n",
        reponse_a,
    )


def envoyer_identifiants(destinataire, prenom, mot_de_passe, par=None, reponse_a=None):
    qui = f"{par}, administrateur," if par else "Un administrateur"
    _envoyer(
        destinataire,
        "Votre compte de connexion",
        f"Bonjour {prenom},\n\n"
        f"{qui} a créé un compte pour vous.\n"
        f"Identifiant : {destinataire}\n"
        f"Mot de passe temporaire : {mot_de_passe}\n\n"
        f"Vous devrez le changer dès votre première connexion.\n",
        reponse_a,
    )