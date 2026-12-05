"""Logique d'accès : un badge a-t-il le droit d'entrer dans une salle ?

Lancer : pytest tests/test_acces.py -v
"""
from datetime import date, datetime, timedelta

import pytest

from services import access_service
from services.access_service import decider
from services.periode import (
    annee_universitaire,
    fin_semestre,
    heure_autorisee,
    libelle,
    periode_autorisation,
)
from tests.conftest import (
    ajouter_autorisation,
    ajouter_badge,
    ajouter_salle,
    ajouter_utilisateur,
)


@pytest.fixture(autouse=True)
def dans_les_horaires(monkeypatch):
    """Par défaut, on simule une heure autorisée (8h-16h10) pour ne pas dépendre de l'heure réelle."""
    monkeypatch.setattr(access_service, "heure_autorisee", lambda: True)


@pytest.fixture
def scene():
    """Un utilisateur avec un badge actif, une salle et une autorisation valide."""
    user = ajouter_utilisateur(nom="Benali", prenom="Amel", matricule="M001", role="enseignant")
    ajouter_badge("A1B2C3D4", user)
    salle = ajouter_salle("salle1")
    ajouter_autorisation(user, salle)
    return {"user": user, "salle": salle}


# ---------- decider() : les issues possibles ----------
def test_acces_autorise(scene):
    autorise, raison, nom, role = decider("A1B2C3D4", "salle1")
    assert autorise is True
    assert raison == "ok"
    assert nom == "Amel Benali"
    assert role == "enseignant"


def test_badge_inconnu():
    autorise, raison, nom, role = decider("FFFFFFFF", "salle1")
    assert (autorise, raison, nom, role) == (False, "badge_inconnu", None, "inconnu")


def test_badge_revoque(scene):
    ajouter_badge("DEADBEEF", scene["user"], statut="revoque")
    autorise, raison, nom, role = decider("DEADBEEF", "salle1")
    assert autorise is False
    assert raison == "badge_revoque"
    assert nom == "Amel Benali"


def test_salle_inconnue(scene):
    autorise, raison, _, _ = decider("A1B2C3D4", "salle99")
    assert autorise is False
    assert raison == "salle_inconnue"


def test_salle_non_autorisee(scene):
    ajouter_salle("salle2")
    autorise, raison, _, _ = decider("A1B2C3D4", "salle2")
    assert autorise is False
    assert raison == "salle_non_autorisee"


def test_autorisation_expiree_donne_hors_periode(scene):
    salle2 = ajouter_salle("salle2")
    ajouter_autorisation(
        scene["user"],
        salle2,
        debut=datetime.now() - timedelta(days=60),
        fin=datetime.now() - timedelta(days=30),
    )
    autorise, raison, _, _ = decider("A1B2C3D4", "salle2")
    assert autorise is False
    assert raison == "hors_periode"


def test_autorisation_future_donne_hors_periode(scene):
    salle2 = ajouter_salle("salle2")
    ajouter_autorisation(
        scene["user"],
        salle2,
        debut=datetime.now() + timedelta(days=5),
        fin=datetime.now() + timedelta(days=30),
    )
    autorise, raison, _, _ = decider("A1B2C3D4", "salle2")
    assert autorise is False
    assert raison == "hors_periode"


def test_autorisation_suspendue_refusee(scene):
    salle2 = ajouter_salle("salle2")
    ajouter_autorisation(scene["user"], salle2, statut="suspendue")
    autorise, raison, _, _ = decider("A1B2C3D4", "salle2")
    assert autorise is False
    assert raison == "salle_non_autorisee"


def test_hors_horaires_meme_avec_autorisation_valide(scene, monkeypatch):
    monkeypatch.setattr(access_service, "heure_autorisee", lambda: False)
    autorise, raison, nom, _ = decider("A1B2C3D4", "salle1")
    assert autorise is False
    assert raison == "hors_horaires"
    assert nom == "Amel Benali"


def test_badge_revoque_prioritaire_sur_tout(scene):
    """Un badge révoqué est refusé même si l'autorisation est valide."""
    ajouter_badge("DEADBEEF", scene["user"], statut="revoque")
    assert decider("DEADBEEF", "salle1")[1] == "badge_revoque"


def test_autorisation_d_un_autre_utilisateur_ne_compte_pas(scene):
    autre = ajouter_utilisateur(nom="Kaci", prenom="Nadia", matricule="M002")
    ajouter_badge("11223344", autre)
    autorise, raison, _, _ = decider("11223344", "salle1")
    assert autorise is False
    assert raison == "salle_non_autorisee"


def test_uid_sensible_a_la_casse(scene):
    """decider() attend un UID déjà en majuscules (c'est le service MQTT qui le fait)."""
    assert decider("a1b2c3d4", "salle1")[1] == "badge_inconnu"


# ---------- periode.heure_autorisee ----------
@pytest.mark.parametrize(
    "heure, attendu",
    [
        ((7, 59, 59), False),
        ((8, 0, 0), True),
        ((12, 0, 0), True),
        ((16, 10, 0), True),
        ((16, 10, 1), False),
        ((23, 0, 0), False),
        ((0, 0, 0), False),
    ],
)
def test_heure_autorisee(heure, attendu):
    maintenant = datetime(2026, 12, 5, *heure)
    assert heure_autorisee(maintenant) is attendu


# ---------- periode.fin_semestre / libelle ----------
@pytest.mark.parametrize(
    "jour, fin",
    [
        (date(2026, 9, 1), datetime(2027, 1, 31, 23, 59, 59)),
        (date(2026, 12, 5), datetime(2027, 1, 31, 23, 59, 59)),
        (date(2027, 1, 15), datetime(2027, 1, 31, 23, 59, 59)),
        (date(2027, 2, 1), datetime(2027, 6, 30, 23, 59, 59)),
        (date(2027, 6, 30), datetime(2027, 6, 30, 23, 59, 59)),
        (date(2027, 7, 15), datetime(2028, 1, 31, 23, 59, 59)),
        (date(2027, 8, 31), datetime(2028, 1, 31, 23, 59, 59)),
    ],
)
def test_fin_semestre(jour, fin):
    assert fin_semestre(jour) == fin


@pytest.mark.parametrize(
    "jour, texte",
    [
        (date(2026, 9, 10), "S1 2026-2027"),
        (date(2026, 12, 5), "S1 2026-2027"),
        (date(2027, 1, 10), "S1 2026-2027"),
        (date(2027, 3, 1), "S2 2026-2027"),
        (date(2027, 7, 20), "S1 2027-2028"),
    ],
)
def test_libelle(jour, texte):
    assert libelle(jour) == texte


def test_periode_autorisation_commence_a_minuit_et_finit_avec_le_semestre():
    debut, fin = periode_autorisation(date(2026, 12, 5))
    assert debut == datetime(2026, 12, 5, 0, 0, 0)
    assert fin == datetime(2027, 1, 31, 23, 59, 59)


def test_annee_universitaire_est_un_alias_de_periode_autorisation():
    assert annee_universitaire(date(2027, 3, 1)) == periode_autorisation(date(2027, 3, 1))