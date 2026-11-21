export const STATS = [
  { id: "acces",    label: "Accès aujourd'hui",  valeur: "284", note: "+12 % vs hier",      noteOk: true,  icone: "porte",  ton: "blue" },
  { id: "refus",    label: "Refus aujourd'hui",  valeur: "17",  note: "6 % des tentatives", noteOk: false, icone: "bouclier", ton: "red" },
  { id: "presents", label: "Personnes présentes", valeur: "37",  note: "sur 128 places",     noteOk: false, icone: "groupe", ton: "green" },
  { id: "appareils", label: "Appareils en ligne", valeur: "5/6", note: "TP6 déconnectée",    noteOk: false, icone: "mobile", ton: "orange" },
];

export const SALLES = [
  { id: "TP1", presents: 0,  capacite: 24, statut: "libre",     dernierAccesMin: 4 },
  { id: "TP2", presents: 18, capacite: 24, statut: "occupee",   dernierAccesMin: 1 },
  { id: "TP3", presents: 12, capacite: 20, statut: "occupee",   dernierAccesMin: 2 },
  { id: "TP4", presents: 8,  capacite: 24, statut: "ouverte",   dernierAccesMin: 3 },
  { id: "TP5", presents: 3,  capacite: 18, statut: "libre",     dernierAccesMin: 0 },
  { id: "TP6", presents: 0,  capacite: 22, statut: "horsligne", dernierAccesMin: 47 },
];