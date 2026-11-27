// Occupation moyenne, une valeur par heure de 06 h à 00 h (19 valeurs)
export const FREQUENTATION = [8, 5, 7, 14, 30, 50, 62, 48, 30, 42, 55, 65, 70, 58, 52, 63, 48, 25, 12];

export const ALERTES = [
  { id: 1, titre: "5 refus consécutifs en TP3", detail: "Badge inconnu · Il y a 12 min",        icone: "alerte", ton: "red" },
  { id: 2, titre: "Lecteur TP6 hors ligne",     detail: "Connexion perdue · Il y a 47 min",     icone: "wifi",   ton: "orange" },
  { id: 3, titre: "Porte TP4 ouverte",          detail: "Depuis plus de 3 min · maintenant",    icone: "porte",  ton: "blue" },
];

// Taux d'occupation en % : un tableau par jour, une valeur par tranche de 2 h (08 h à 22 h)
export const OCCUPATION = [
  { jour: "Lun", valeurs: [10, 30, 60, 80, 75, 55, 25, 10] },
  { jour: "Mar", valeurs: [15, 45, 80, 95, 90, 65, 30, 12] },
  { jour: "Mer", valeurs: [15, 50, 85, 100, 95, 70, 35, 15] },
  { jour: "Jeu", valeurs: [12, 45, 80, 90, 88, 60, 28, 10] },
  { jour: "Ven", valeurs: [14, 40, 70, 92, 75, 45, 20, 8] },
  { jour: "Sam", valeurs: [8, 20, 35, 40, 30, 15, 8, 5] },
  { jour: "Dim", valeurs: [5, 10, 15, 20, 15, 10, 5, 3] },
];

export const REFUS_PAR_SALLE = [
  { salle: "TP1", valeur: 7 },
  { salle: "TP2", valeur: 12 },
  { salle: "TP3", valeur: 21 },
  { salle: "TP4", valeur: 9 },
  { salle: "TP5", valeur: 5 },
  { salle: "TP6", valeur: 16 },
];

// Nombre d'accès autorisés par rôle (le total, 284, et les % seront calculés)
export const ROLES = [
  { role: "Étudiants",   acces: 193, ton: "blue" },
  { role: "Enseignants", acces: 62,  ton: "purple" },
  { role: "Techniciens", acces: 29,  ton: "green" },
];