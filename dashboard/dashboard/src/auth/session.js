// Session de connexion : l'email et le mot de passe sont vérifiés par l'API (POST /auth/login).
// L'API renvoie un jeton, gardé ici le temps de l'onglet (sessionStorage) et envoyé par api.js.

import { BASE } from "../config";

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
  let reponse;
  try {
    reponse = await fetch(BASE + "/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.trim(), mot_de_passe: motDePasse }),
    });
  } catch {
    throw new Error("Serveur injoignable. Vérifiez que l'API est lancée.");
  }
  const data = await reponse.json().catch(() => null);
  if (!reponse.ok) throw new Error(data?.detail || "Connexion impossible.");

  const roles = (data.roles || []).filter((r) => ROLES[r]);
  if (roles.length === 0) throw new Error("Ce compte n'a aucun rôle valide.");

  const session = {
    email: data.email,
    prenom: data.prenom,
    nom: data.nom,
    roles,
    token: data.token,
    doitChanger: !!data.doit_changer_mdp,   // mot de passe temporaire : à changer d'abord
    // un seul rôle : choisi d'office ; deux rôles : l'utilisateur choisit ensuite
    roleActif: roles.length === 1 ? roles[0] : null,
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

// Appelée quand l'API signale qu'un mot de passe temporaire doit être changé
export function exigerChangementMdp() {
  const session = getSession();
  if (session) ecrire({ ...session, doitChanger: true });
}

// Appelée une fois le mot de passe changé
export function motDePasseChange() {
  const session = getSession();
  if (session) ecrire({ ...session, doitChanger: false });
}

export function seDeconnecter() {
  try {
    sessionStorage.removeItem(CLE);
  } catch { /* stockage indisponible */ }
}
