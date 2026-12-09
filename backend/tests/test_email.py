"""Envoi d'e-mails : le serveur SMTP est remplacé par un faux, rien n'est réellement envoyé."""
import smtplib

import pytest

from services import email_service


class FauxSMTP:
    instances = []

    def __init__(self, hote, port, timeout=None):
        self.hote, self.port, self.timeout = hote, port, timeout
        self.tls = False
        self.identifiants = None
        self.messages = []
        FauxSMTP.instances.append(self)

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def starttls(self):
        self.tls = True

    def login(self, utilisateur, mot_de_passe):
        self.identifiants = (utilisateur, mot_de_passe)

    def send_message(self, message):
        self.messages.append(message)


@pytest.fixture
def smtp(monkeypatch):
    """SMTP configuré, avec un faux serveur qui garde une trace de ce qui est envoyé."""
    FauxSMTP.instances = []
    monkeypatch.setattr(email_service, "SMTP_USER", "uniaccess@test.dz")
    monkeypatch.setattr(email_service, "SMTP_MOT_DE_PASSE", "abcd efgh ijkl")
    monkeypatch.setattr(email_service.smtplib, "SMTP", FauxSMTP)
    return FauxSMTP


def dernier_message(smtp):
    return smtp.instances[-1].messages[0]


def test_refuse_d_envoyer_sans_configuration(monkeypatch):
    monkeypatch.setattr(email_service, "SMTP_USER", None)
    monkeypatch.setattr(email_service, "SMTP_MOT_DE_PASSE", None)
    with pytest.raises(RuntimeError):
        email_service.envoyer_identifiants("a@test.dz", "Amina", "Abc123xyz9")


def test_refuse_d_envoyer_si_le_mot_de_passe_smtp_manque(monkeypatch):
    monkeypatch.setattr(email_service, "SMTP_USER", "uniaccess@test.dz")
    monkeypatch.setattr(email_service, "SMTP_MOT_DE_PASSE", None)
    with pytest.raises(RuntimeError):
        email_service.envoyer_identifiants("a@test.dz", "Amina", "Abc123xyz9")


def test_connexion_securisee_et_authentifiee(smtp):
    email_service.envoyer_identifiants("a@test.dz", "Amina", "Abc123xyz9")
    s = smtp.instances[-1]
    assert s.tls is True
    assert s.identifiants[0] == "uniaccess@test.dz"


def test_espaces_retires_du_mot_de_passe_smtp(smtp):
    """Les mots de passe d'application Gmail sont souvent copiés avec des espaces."""
    email_service.envoyer_identifiants("a@test.dz", "Amina", "Abc123xyz9")
    assert smtp.instances[-1].identifiants[1] == "abcdefghijkl"


def test_timeout_defini_sur_la_connexion(smtp):
    email_service.envoyer_identifiants("a@test.dz", "Amina", "Abc123xyz9")
    assert smtp.instances[-1].timeout == 15


def test_un_seul_message_envoye(smtp):
    email_service.envoyer_identifiants("a@test.dz", "Amina", "Abc123xyz9")
    assert len(smtp.instances[-1].messages) == 1


def test_identifiants_destinataire_et_expediteur(smtp):
    email_service.envoyer_identifiants("amina@test.dz", "Amina", "Abc123xyz9")
    msg = dernier_message(smtp)
    assert msg["To"] == "amina@test.dz"
    assert msg["From"] == "UniAccess <uniaccess@test.dz>"
    assert msg["Subject"] == "UniAccess : votre compte de connexion"


def test_identifiants_contenu_du_message(smtp):
    email_service.envoyer_identifiants("amina@test.dz", "Amina", "Abc123xyz9")
    texte = dernier_message(smtp).get_content()
    assert "Bonjour Amina" in texte
    assert "Identifiant : amina@test.dz" in texte
    assert "Abc123xyz9" in texte
    assert email_service.DASHBOARD_URL in texte


def test_identifiants_mentionnent_l_administrateur(smtp):
    email_service.envoyer_identifiants("a@test.dz", "Amina", "Abc123xyz9", par="Sonia Benazzouz")
    assert "Sonia Benazzouz, administrateur," in dernier_message(smtp).get_content()


def test_identifiants_sans_nom_d_administrateur(smtp):
    email_service.envoyer_identifiants("a@test.dz", "Amina", "Abc123xyz9")
    assert "Un administrateur" in dernier_message(smtp).get_content()


def test_reinitialisation_sujet_et_contenu(smtp):
    email_service.envoyer_mot_de_passe_temporaire("a@test.dz", "Amina", "Xyz789abcd")
    msg = dernier_message(smtp)
    assert msg["Subject"] == "UniAccess : votre mot de passe temporaire"
    assert "Xyz789abcd" in msg.get_content()
    assert "réinitialisé" in msg.get_content()


def test_reponse_a_ajoutee_si_fournie(smtp):
    email_service.envoyer_identifiants("a@test.dz", "Amina", "Abc123xyz9", reponse_a="admin@test.dz")
    assert dernier_message(smtp)["Reply-To"] == "admin@test.dz"


def test_pas_de_reponse_a_par_defaut(smtp):
    email_service.envoyer_identifiants("a@test.dz", "Amina", "Abc123xyz9")
    assert dernier_message(smtp)["Reply-To"] is None


def test_echec_smtp_remonte_l_erreur(monkeypatch, smtp):
    """Le code qui appelle (la route) doit pouvoir l'attraper pour renvoyer email_envoye = false."""
    def login_refuse(self, utilisateur, mot_de_passe):
        raise smtplib.SMTPAuthenticationError(535, b"identifiants refuses")

    monkeypatch.setattr(FauxSMTP, "login", login_refuse)
    with pytest.raises(smtplib.SMTPException):
        email_service.envoyer_identifiants("a@test.dz", "Amina", "Abc123xyz9")
