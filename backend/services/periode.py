"""Période de validité d'une autorisation : du jour de l'autorisation à la fin du semestre.

Deux semestres par an :
  S1 : 1er septembre → 31 janvier
  S2 : 1er février   → 30 juin
Accès autorisé uniquement de 8h00 à 16h10.
"""
from datetime import date, datetime, time

FIN_S1 = (1, 31)     # 31 janvier
FIN_S2 = (6, 30)     # 30 juin
HEURE_DEBUT = time(8, 0)
HEURE_FIN = time(16, 10)


def fin_semestre(jour: date | None = None) -> datetime:
    """Dernière seconde du semestre qui contient `jour`."""
    jour = jour or date.today()
    m = jour.month
    if m >= 9:            # sept → déc : S1, fini en janvier de l'année suivante
        mois, j, annee = FIN_S1[0], FIN_S1[1], jour.year + 1
    elif m == 1:          # janvier : fin du S1
        mois, j, annee = FIN_S1[0], FIN_S1[1], jour.year
    elif m <= 6:          # fév → juin : S2
        mois, j, annee = FIN_S2[0], FIN_S2[1], jour.year
    else:                 # juillet-août : vacances, on vise le prochain S1
        mois, j, annee = FIN_S1[0], FIN_S1[1], jour.year + 1
    return datetime(annee, mois, j, 23, 59, 59)


def periode_autorisation(jour: date | None = None) -> tuple[datetime, datetime]:
    """Début = aujourd'hui à 00:00, fin = fin du semestre en cours."""
    jour = jour or date.today()
    debut = datetime(jour.year, jour.month, jour.day, 0, 0, 0)
    return debut, fin_semestre(jour)


def heure_autorisee(maintenant: datetime | None = None) -> bool:
    """Vrai si l'heure est entre 8h00 et 16h10 (inclus)."""
    maintenant = maintenant or datetime.now()
    return HEURE_DEBUT <= maintenant.time() <= HEURE_FIN

def annee_universitaire(jour: date | None = None) -> tuple[datetime, datetime]:
    """Compatibilité : renvoie maintenant la période de l'autorisation
    (du jour même jusqu'à la fin du semestre en cours)."""
    return periode_autorisation(jour)


def libelle(jour: date | None = None) -> str:
    """Par exemple « S1 2026-2027 » ou « S2 2026-2027 »."""
    jour = jour or date.today()
    if jour.month >= 9:
        return f"S1 {jour.year}-{jour.year + 1}"
    if jour.month == 1:
        return f"S1 {jour.year - 1}-{jour.year}"
    if jour.month <= 6:
        return f"S2 {jour.year - 1}-{jour.year}"
    return f"S1 {jour.year}-{jour.year + 1}"   # juillet-août : prochain S1