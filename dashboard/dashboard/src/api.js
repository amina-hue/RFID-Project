import { BASE } from "./config";
import { exigerChangementMdp, getSession, seDeconnecter } from "./auth/session";

// Chaque appel envoie le jeton de connexion. Si l'API répond 401 (session
// expirée ou compte désactivé), on déconnecte et on renvoie vers la connexion.
async function req(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  const jeton = getSession()?.token;
  if (jeton) headers.Authorization = `Bearer ${jeton}`;

  const r = await fetch(BASE + path, { ...options, headers });
  const data = await r.json().catch(() => null);
  if (r.status === 401) {
    seDeconnecter();
    window.location.assign("/connexion");
    throw new Error("Session expirée : reconnectez-vous.");
  }
  // Mot de passe temporaire pas encore changé (par exemple réinitialisé par l'admin pendant la session)
  if (r.status === 403 && data?.detail === "Changement de mot de passe obligatoire") {
    exigerChangementMdp();
    window.location.assign("/connexion/mot-de-passe");
    throw new Error(data.detail);
  }
  if (!r.ok) throw new Error(data?.detail || `Erreur ${r.status}`);
  return data;
}

export const ping = () => req("/");
export const getAcces = (jours = 30, limite = 500) =>
  req(`/statistiques/derniers-acces?limite=${limite}&jours=${jours}`);
export const getSalles = () => req("/salles");
export const getUtilisateurs = () => req("/utilisateurs");
export const autoriserManuellement = (body) =>
  req("/acces/manuel", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

// ---- Gestion : utilisateurs, badges, salles, autorisations ----
export const send = (method, path, body) =>
  req(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
export const getBadges = () => req("/badges");
export const getAutorisations = () => req("/autorisations");
export const getDernierScan = () => req("/badges/dernier-scan");

// ---- Comptes de connexion (admin) et mot de passe ----
export const getComptes = () => req("/comptes");
export const creerCompte = (body) => send("POST", "/comptes", body);
export const reinitialiserCompte = (id) => send("POST", `/comptes/${id}/reinitialiser`);
export const changerEtatCompte = (id, actif) =>
  send("PATCH", `/comptes/${id}/${actif ? "activer" : "desactiver"}`);
export const changerMotDePasse = (ancien, nouveau) =>
  send("POST", "/auth/changer-mot-de-passe", { ancien, nouveau });
