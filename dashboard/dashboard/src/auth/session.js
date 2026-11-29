// Session de connexion — SIMULÉE pour l'instant.
// Le backend n'a pas encore de route d'authentification : quand elle existera
// (ex. POST /auth/login), il suffira de remplacer le corps de seConnecter().

const CLE = "uniaccess-session";

// Libellés et destination de chaque rôle (utilisés par les 3 écrans de connexion)
export const ROLES = {
  enseignant: {
    nom: "Enseignant",
    sousTitre: "Journal de mes salles",
    ouverture: "Ouverture du journal de vos salles...",
    destination: "/prof",
  },
  admin: {
    nom: "Administrateur",
    sousTitre: "Tableau de bord",
    ouverture: "Ouverture du tableau de bord...",
    destination: "/",
  },
};

// Comptes de démonstration (mot de passe : demo1234)
const COMPTES_DEMO = [
  { email: "amel.benali@univ-lumiere.dz", motDePasse: "demo1234", prenom: "Amel", nom: "Benali", roles: ["enseignant", "admin"] },
  { email: "karim.haddad@univ-lumiere.dz", motDePasse: "demo1234", prenom: "Karim", nom: "Haddad", roles: ["admin"] },
  { email: "nadia.kaci@univ-lumiere.dz", motDePasse: "demo1234", prenom: "Nadia", nom: "Kaci", roles: ["enseignant"] },
];

export function getSession() {
  try {
    const texte = sessionStorage.getItem(CLE);
    return texte ? JSON.parse(texte) : null;
  } catch {
    return null;
  }
}

function ecrire(session) {
  try {
    sessionStorage.setItem(CLE, JSON.stringify(session));
  } catch { /* stockage indisponible */ }
}

export async function seConnecter(email, motDePasse) {
  await new Promise((r) => setTimeout(r, 400)); // simule le temps réseau
  const mail = email.trim().toLowerCase();
  const compte = COMPTES_DEMO.find((c) => c.email === mail && c.motDePasse === motDePasse);
  if (!compte) throw new Error("Email ou mot de passe incorrect.");
  const session = {
    email: compte.email,
    prenom: compte.prenom,
    nom: compte.nom,
    roles: compte.roles,
    // un seul rôle : choisi d'office ; deux rôles : l'utilisateur choisit ensuite
    roleActif: compte.roles.length === 1 ? compte.roles[0] : null,
  };
  ecrire(session);
  return session;
}

export function choisirRole(role) {
  const session = getSession();
  if (!session || !session.roles.includes(role)) return null;
  const suite = { ...session, roleActif: role };
  ecrire(suite);
  return suite;
}

export function seDeconnecter() {
  try {
    sessionStorage.removeItem(CLE);
  } catch { /* stockage indisponible */ }
}
