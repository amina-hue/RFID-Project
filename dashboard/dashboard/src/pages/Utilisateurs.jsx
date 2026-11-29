import { useCallback, useEffect, useMemo, useState } from "react";
// import { Search, Pencil, Ban, RotateCcw } from "lucide-react";
import { Search, Pencil, Ban, RotateCcw, CreditCard, Check } from "lucide-react";
// import { getUtilisateurs, getBadges, getAutorisations, getSalles, getAcces, send } from "../api";

import { getUtilisateurs, getBadges, getAutorisations, getSalles, getAcces, getDernierScan, send } from "../api";
import { Avatar, Modal, ROLES, lireDate, quand } from "./outils";
import "../styles/gestion.css";

export default function Utilisateurs() {
  const [d, setD] = useState({ users: [], badges: [], autos: [], salles: [], acces: [] });
  const [q, setQ] = useState("");
  const [modal, setModal] = useState(null); // null | {} (ajout) | utilisateur (modification)
  const [erreur, setErreur] = useState("");

  const charger = useCallback(async () => {
    try {
      const [users, badges, autos, salles] = await Promise.all([
        getUtilisateurs(), getBadges(), getAutorisations(), getSalles(),
      ]);
      const acces = await getAcces().catch(() => []); // InfluxDB peut être arrêté
      setD({ users, badges, autos, salles, acces });
      setErreur("");
    } catch (e) {
      setErreur(e.message);
    }
  }, []);
  useEffect(() => { charger(); }, [charger]);

  const lignes = useMemo(() => {
    const dernier = {};
    d.acces.forEach((e) => {
      const t = lireDate(e.heure);
      if (e.nom && (!dernier[e.nom] || t > dernier[e.nom])) dernier[e.nom] = t;
    });
    return d.users
      .map((u) => {
        const badge = d.badges.find((b) => b.utilisateur_id === u.id);
        const salles = [...new Set(d.autos.filter((a) => a.utilisateur_id === u.id && a.statut === "active").map((a) => a.salle))];
        return { u, badge, salles, dernier: dernier[`${u.prenom} ${u.nom}`] };
      })
      .filter(({ u, badge }) =>
        `${u.prenom} ${u.nom} ${u.matricule} ${badge?.uid || ""}`.toLowerCase().includes(q.toLowerCase())
      );
  }, [d, q]);

  const basculer = async (badge) => {
    const revoquer = badge.statut === "actif";
    if (revoquer && !window.confirm(`Révoquer le badge ${badge.uid} de ${badge.utilisateur} ?`)) return;
    try {
      await send("PATCH", `/badges/${badge.id}/${revoquer ? "revoquer" : "activer"}`);
      charger();
    } catch (e) { setErreur(e.message); }
  };

  return (
    <div className="g-page">
      <div className="g-barre">
        <label className="g-recherche">
          <Search size={15} />
          <input placeholder="Rechercher un utilisateur ou un badge" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <button className="g-primaire" onClick={() => setModal({})}>Ajouter un utilisateur</button>
      </div>

      {erreur && <div className="g-erreur">{erreur}</div>}

      <div className="g-carte">
        <table className="g-table">
          <thead>
            <tr><th>Utilisateur</th><th>Badge (UID)</th><th>Rôle</th><th>Salles autorisées</th><th>Statut</th><th>Dernier accès</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {lignes.length === 0 && <tr><td colSpan={7} className="g-vide">Aucun utilisateur.</td></tr>}
            {lignes.map(({ u, badge, salles, dernier }) => (
              <tr key={u.id}>
                <td><span className="g-nom"><Avatar prenom={u.prenom} nom={u.nom} />{u.prenom} {u.nom}</span></td>
                <td className="g-mono">{badge?.uid || "—"}</td>
                <td>{ROLES[u.role] || u.role}</td>
                <td>
                  {salles.length === 0 ? <span className="g-doux">Aucune</span>
                    : salles.length === d.salles.length ? <span className="g-puce g-puce--large">Toutes les salles</span>
                    : salles.map((s) => <span key={s} className="g-puce">{s}</span>)}
                </td>
                <td>
                  {!badge ? <span className="g-doux">Sans badge</span>
                    : <span className={"g-etat " + (badge.statut === "actif" ? "ok" : "ko")}>● {badge.statut === "actif" ? "Actif" : "Révoqué"}</span>}
                </td>
                <td className="g-doux">{quand(dernier)}</td>
                <td>
                  <span className="g-actions">
                    <button className="g-icone" aria-label="Modifier" onClick={() => setModal(u)}><Pencil size={14} /></button>
                    <button className="g-icone" aria-label={badge?.statut === "revoque" ? "Réactiver le badge" : "Révoquer le badge"}
                      disabled={!badge} onClick={() => basculer(badge)}>
                      {badge?.statut === "revoque" ? <RotateCcw size={14} /> : <Ban size={14} />}
                    </button>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="g-pied">{lignes.length} utilisateur{lignes.length > 1 ? "s" : ""}</div>
      </div>

      {modal && (
        <Formulaire
          user={modal.id ? modal : null}
          badge={modal.id ? d.badges.find((b) => b.utilisateur_id === modal.id) : null}
          onClose={() => setModal(null)}
          onDone={() => { setModal(null); charger(); }}
        />
      )}
    </div>
  );
}

function Formulaire({ user, badge, onClose, onDone }) {
  const [nom, setNom] = useState(user ? `${user.prenom} ${user.nom}` : "");
  const [role, setRole] = useState(user?.role || "etudiant");
  const [uid, setUid] = useState(badge?.uid || "");
  const [erreur, setErreur] = useState("");
  const [envoi, setEnvoi] = useState(false);

    const [attente, setAttente] = useState(false); // true = on attend un scan
  const [base, setBase] = useState(null);        // le dernier scan avant qu'on clique

    const [manuel, setManuel] = useState(false); // true = saisie de l'UID à la main

  const lancerScan = async () => {
    setErreur("");
    try {
      const actuel = await getDernierScan();
      setBase(actuel.heure);
      setAttente(true);
    } catch (e) {
      setErreur(e.message);
    }
  };

  useEffect(() => {
    if (!attente) return;
    const id = setInterval(async () => {
      try {
        const s = await getDernierScan();
        if (s.heure && s.heure !== base) {
          setUid(s.uid);
          setAttente(false);
        }
      } catch {
        // le serveur ne répond pas : on réessaiera dans 1 seconde
      }
    }, 1000);
    return () => clearInterval(id);
  }, [attente, base]);

  const valider = async () => {
    const [prenom, ...reste] = nom.trim().split(/\s+/);
    if (!prenom || reste.length === 0) return setErreur("Saisis le prénom et le nom.");
    const code = uid.trim().toUpperCase();
    setEnvoi(true);
    setErreur("");
    let creeId = null;
    try {
      if (user) {
        await send("PUT", `/utilisateurs/${user.id}`, { prenom, nom: reste.join(" "), matricule: user.matricule, role });
        if (code && badge && code !== badge.uid)
          await send("PUT", `/badges/${badge.id}`, { uid: code, utilisateur_id: user.id, statut: badge.statut });
        else if (code && !badge) await send("POST", "/badges", { uid: code, utilisateur_id: user.id });
      } else {
        // L'API exige un matricule : on le déduit de l'UID du badge
        const matricule = code ? code.replace(/[^A-Z0-9]/g, "") : "U" + Date.now();
        creeId = (await send("POST", "/utilisateurs", { prenom, nom: reste.join(" "), matricule, role })).id;
        if (code) await send("POST", "/badges", { uid: code, utilisateur_id: creeId });
      }
      onDone();
    } catch (e) {
      if (creeId) await send("DELETE", `/utilisateurs/${creeId}`).catch(() => {}); // pas d'utilisateur à moitié créé
      setErreur(e.message);
      setEnvoi(false);
    }
  };

  return (
    <Modal titre={user ? "Modifier l’utilisateur" : "Nouvel utilisateur"} onClose={onClose}>
      <label>Nom complet
        <input value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Prénom Nom" />
      </label>
      <div className="g-deux">
        {/* <label>Rôle
          <select value={role} onChange={(e) => setRole(e.target.value)}>
            {Object.entries(ROLES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label>UID du badge
          <input value={uid} onChange={(e) => setUid(e.target.value)} placeholder="A1B2C3D4" />
        </label> 
                <label>UID du badge
          <input value={uid} onChange={(e) => setUid(e.target.value)} placeholder="A1B2C3D4" />
          <button
            type="button"
            className="g-secondaire"
            onClick={attente ? () => setAttente(false) : lancerScan}
          >
            {attente ? "En attente du badge… (annuler)" : "Scanner le badge"}
          </button>
        </label> */}
              <label>Rôle
        <select value={role} onChange={(e) => setRole(e.target.value)}>
          {Object.entries(ROLES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>

      <div className="g-scan-bloc">
        <span className="g-scan-titre">Badge</span>

        {manuel ? (
          <>
            <input value={uid} onChange={(e) => setUid(e.target.value)} placeholder="A1B2C3D4" />
            <button type="button" className="g-lien" onClick={() => setManuel(false)}>Revenir au scan</button>
          </>
        ) : attente ? (
          <div className="g-scan g-scan--attente">
            <CreditCard size={22} />
            <b>Approchez le badge du lecteur…</b>
            <button type="button" className="g-lien" onClick={() => setAttente(false)}>Annuler</button>
          </div>
        ) : uid ? (
          <div className="g-scan g-scan--ok">
            <Check size={22} />
            <b className="g-scan__uid">{uid}</b>
            <button type="button" className="g-lien" onClick={lancerScan}>Rescanner</button>
          </div>
        ) : (
          <>
            <button type="button" className="g-scan" onClick={lancerScan}>
              <CreditCard size={22} />
              <b>Scanner un badge</b>
              <small>Cliquez, puis approchez le badge du lecteur</small>
            </button>
            <button type="button" className="g-lien" onClick={() => setManuel(true)}>Saisir l’UID à la main</button>
          </>
        )}
      </div>
      </div>
      {erreur && <div className="g-erreur">{erreur}</div>}
      <div className="g-modal__actions">
        <button className="g-secondaire" onClick={onClose}>Annuler</button>
        <button className="g-primaire" disabled={envoi || !nom.trim()} onClick={valider}>{user ? "Enregistrer" : "Ajouter"}</button>
      </div>
    </Modal>
  );
}
