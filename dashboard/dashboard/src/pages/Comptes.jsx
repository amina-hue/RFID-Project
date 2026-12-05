import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Search, KeyRound, Ban, RotateCcw, Copy, Check } from "lucide-react";
import { getComptes, getUtilisateurs, creerCompte, reinitialiserCompte, changerEtatCompte } from "../api";
import { getSession } from "../auth/session";
import { Avatar, Modal, ROLES } from "./outils";
import "../styles/gestion.css";
import "../styles/comptes.css";

const ROLES_COMPTE = ["enseignant", "admin"];

export default function Comptes() {
  const [comptes, setComptes] = useState([]);
  const [users, setUsers] = useState([]);
  const [q, setQ] = useState("");
  const [erreur, setErreur] = useState("");
  const [creation, setCreation] = useState(false);
  const [secret, setSecret] = useState(null); // { titre, email, motDePasse, emailEnvoye }
  const moi = getSession()?.email;

  const charger = useCallback(async () => {
    try {
      const [c, u] = await Promise.all([getComptes(), getUtilisateurs()]);
      setComptes(c);
      setUsers(u);
      setErreur("");
    } catch (e) {
      setErreur(e.message);
    }
  }, []);
  useEffect(() => { charger(); }, [charger]);

  // Enseignants et administrateurs qui n'ont pas encore de compte
  const sansCompte = useMemo(
    () => users.filter((u) => ROLES_COMPTE.includes(u.role) && !comptes.some((c) => c.utilisateur_id === u.id)),
    [users, comptes]
  );

  const filtres = comptes.filter((c) =>
    `${c.prenom} ${c.nom} ${c.email}`.toLowerCase().includes(q.toLowerCase())
  );

  async function reinitialiser(c) {
    if (!window.confirm(`Générer un nouveau mot de passe temporaire pour ${c.prenom} ${c.nom} ?\nL'ancien ne fonctionnera plus.`)) return;
    try {
      const r = await reinitialiserCompte(c.id);
      setSecret({
        titre: "Mot de passe réinitialisé",
        email: r.email,
        motDePasse: r.mot_de_passe_temporaire,
        emailEnvoye: r.email_envoye,
      });
      charger();
    } catch (e) { setErreur(e.message); }
  }

  async function basculer(c) {
    try {
      await changerEtatCompte(c.id, !c.actif);
      charger();
    } catch (e) { setErreur(e.message); }
  }

  return (
    <div className="g-page">
      <div className="g-barre">
        <label className="g-recherche"><Search size={15} />
          <input placeholder="Rechercher un compte" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <button className="g-primaire" onClick={() => setCreation(true)}>Créer un compte</button>
      </div>

      {erreur && <div className="g-erreur">{erreur}</div>}

      <section className="g-carte">
        <table className="g-table">
          <thead><tr><th>Utilisateur</th><th>Rôles</th><th>État</th><th>Actions</th></tr></thead>
          <tbody>
            {filtres.map((c) => (
              <tr key={c.id}>
                <td><span className="g-nom"><Avatar prenom={c.prenom} nom={c.nom} />
                  <span>{c.prenom} {c.nom}<small>{c.email}</small></span></span></td>
                <td><span className="g-roles">
                  {c.roles.map((r) => <span key={r} className="g-puce">{ROLES[r]}</span>)}
                </span></td>
                <td>
                  {c.actif
                    ? <span className="g-etat ok">● Actif</span>
                    : <span className="g-etat ko">● Désactivé</span>}
                  {c.actif && c.doit_changer_mdp && <small className="g-doux"> · n’a pas encore choisi son mot de passe</small>}
                </td>
                <td>
                  {c.email === moi
                    ? <span className="g-doux">Vous</span>
                    : (
                      <span className="g-actions">
                        <button className="g-icone" title="Nouveau mot de passe temporaire" aria-label="Réinitialiser le mot de passe"
                          onClick={() => reinitialiser(c)}><KeyRound size={14} /></button>
                        <button className="g-icone" title={c.actif ? "Désactiver le compte" : "Réactiver le compte"}
                          aria-label={c.actif ? "Désactiver" : "Réactiver"} onClick={() => basculer(c)}>
                          {c.actif ? <Ban size={14} /> : <RotateCcw size={14} />}
                        </button>
                      </span>
                    )}
                </td>
              </tr>
            ))}
            {filtres.length === 0 && <tr><td colSpan={4} className="g-vide">Aucun compte.</td></tr>}
          </tbody>
        </table>
        <div className="g-pied">{filtres.length} compte(s)</div>
      </section>

      {creation && (
        <NouveauCompte
          candidats={sansCompte}
          onClose={() => setCreation(false)}
          onDone={(r) => {
            setCreation(false);
            setSecret({
              titre: "Compte créé",
              email: r.email,
              motDePasse: r.mot_de_passe_temporaire,
              emailEnvoye: r.email_envoye,
            });
            charger();
          }}
        />
      )}
      {secret && <MotDePasseTemporaire {...secret} onClose={() => setSecret(null)} />}
    </div>
  );
}

function NouveauCompte({ candidats, onClose, onDone }) {
  const [uid, setUid] = useState(candidats[0]?.id ?? "");
  const [email, setEmail] = useState("");
  const [roles, setRoles] = useState(candidats[0] ? [candidats[0].role] : []);
  const [erreur, setErreur] = useState("");
  const [envoi, setEnvoi] = useState(false);

  function choisir(id) {
    setUid(id);
    const u = candidats.find((x) => x.id === Number(id));
    if (u) setRoles([u.role]);
  }
  const basculerRole = (r) => setRoles((l) => (l.includes(r) ? l.filter((x) => x !== r) : [...l, r]));

  async function valider() {
    setEnvoi(true);
    try {
      onDone(await creerCompte({ utilisateur_id: Number(uid), email: email.trim(), roles }));
    } catch (e) {
      setErreur(e.message);
      setEnvoi(false);
    }
  }

  return (
    <Modal titre="Nouveau compte de connexion" onClose={onClose}>
      {candidats.length === 0 ? (
        <>
          <p className="g-aide">
            Tous les enseignants et administrateurs ont déjà un compte. Pour un nouvel enseignant, ajoutez-le
            d’abord dans <Link to="/utilisateurs">Utilisateurs et badges</Link> avec le rôle « Enseignant », puis
            revenez ici.
          </p>
          <div className="g-modal__actions"><button className="g-secondaire" onClick={onClose}>Fermer</button></div>
        </>
      ) : (
        <>
          <label>Utilisateur
            <select value={uid} onChange={(e) => choisir(e.target.value)}>
              {candidats.map((u) => <option key={u.id} value={u.id}>{u.prenom} {u.nom} ({ROLES[u.role]})</option>)}
            </select>
          </label>
          <label>Adresse email (identifiant de connexion)
            <input type="email" value={email} placeholder="prenom.nom@univ-lumiere.dz" onChange={(e) => setEmail(e.target.value)} />
          </label>
          <div className="g-cases" role="group" aria-label="Rôles du compte">
            {ROLES_COMPTE.map((r) => (
              <label key={r}><input type="checkbox" checked={roles.includes(r)} onChange={() => basculerRole(r)} />{ROLES[r]}</label>
            ))}
          </div>
          <p className="g-doux">Un mot de passe temporaire sera généré et envoyé par e-mail. La personne devra le changer à sa première connexion.</p>
          {erreur && <div className="g-erreur">{erreur}</div>}
          <div className="g-modal__actions">
            <button className="g-secondaire" onClick={onClose}>Annuler</button>
            <button className="g-primaire" disabled={envoi || !email.trim() || roles.length === 0} onClick={valider}>Créer le compte</button>
          </div>
        </>
      )}
    </Modal>
  );
}

function MotDePasseTemporaire({ titre, email, motDePasse, emailEnvoye, onClose }) {
  const [copie, setCopie] = useState(false);
  async function copier() {
    try {
      await navigator.clipboard.writeText(motDePasse);
      setCopie(true);
    } catch { /* presse-papiers indisponible : le mot de passe reste affiché */ }
  }
  return (
    <Modal titre={titre} onClose={onClose}>
      <div className="g-secret">
        <small>Identifiant</small>
        <b>{email}</b>
        {motDePasse && (
          <>
            <small>Mot de passe temporaire</small>
            <code>{motDePasse}</code>
            <button className="g-secondaire" onClick={copier}>
              {copie ? <><Check size={14} /> Copié</> : <><Copy size={14} /> Copier le mot de passe</>}
            </button>
          </>
        )}
      </div>

            {emailEnvoye ? (
        <p className="g-doux">
          Un e-mail contenant le mot de passe temporaire a été envoyé à <b>{email}</b>.
          Si la personne ne le voit pas, demandez-lui de regarder dans ses courriers indésirables.
        </p>
      ) : (
        <p className="g-alerte">
          L’envoi de l’e-mail a échoué. ...
        </p>
      )}
      <div className="g-modal__actions"><button className="g-primaire" onClick={onClose}>Fermer</button></div>
    </Modal>
  );
}