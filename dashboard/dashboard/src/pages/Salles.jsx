import { useCallback, useEffect, useMemo, useState } from "react";
import { Search, DoorOpen, ChevronRight } from "lucide-react";
import { getUtilisateurs, getAutorisations, getSalles, getAcces, send } from "../api";
import { Avatar, ROLES, lireDate, jourFr, ilya } from "./outils";
import "../styles/gestion.css";
import GestionSalles from "../components/GestionSalles";

function statutAuto(a) {
  if (!a) return ["—", ""];
  if (a.statut === "suspendue") return ["Suspendue", "ko"];
  const now = new Date();
  if (now < lireDate(a.date_debut)) return ["À venir", "man"];
  if (now > lireDate(a.date_fin)) return ["Expirée", "ko"];
  return ["Valide", "ok"];
}

export default function Salles() {
  const [d, setD] = useState({ users: [], autos: [], salles: [], acces: [] });
  const [onglet, setOnglet] = useState("etat");
  const [sel, setSel] = useState("");
  const [q, setQ] = useState("");
  const [erreur, setErreur] = useState("");

  const charger = useCallback(async () => {
    try {
      const [users, autos, salles] = await Promise.all([getUtilisateurs(), getAutorisations(), getSalles()]);
      const acces = await getAcces().catch(() => []);
      setD({ users, autos, salles, acces });
      setSel((s) => s || salles[0]?.nom || "");
      setErreur("");
    } catch (e) {
      setErreur(e.message);
    }
  }, []);
  useEffect(() => { charger(); }, [charger]);

  const salle = d.salles.find((s) => s.nom === sel);
  const userDe = (id) => d.users.find((u) => u.id === id);

  const infos = useMemo(() => {
    const out = {};
    const auj = new Date().toDateString();
    d.salles.forEach((s) => { out[s.nom] = { dernier: null, entrees: 0, refus: 0 }; });
    d.acces.forEach((e) => {
      const i = out[e.salle];
      if (!i) return;
      const t = lireDate(e.heure);
      if (!i.dernier || t > i.dernier) i.dernier = t;
      if (t.toDateString() === auj) e.resultat === "granted" ? i.entrees++ : i.refus++;
    });
    return out;
  }, [d]);

    const basculer = async (user, auto) => {
    try {
      if (auto) {
        // Valide : on suspend. Sinon (suspendue ou expirée) : on réactive, ce qui renouvelle la période
        const action = statutAuto(auto)[0] === "Valide" ? "suspendre" : "activer";
        await send("PATCH", `/autorisations/${auto.id}/${action}`);
      } else {
        // Nouvelle autorisation : sans dates, l'API applique du jour même à la fin du semestre
        await send("POST", "/autorisations", { utilisateur_id: user.id, salle_id: salle.id });
      }
      charger();
    } catch (e) { setErreur(e.message); }
  };

  const autosSalle = d.autos.filter((a) => a.salle === sel);
  const actives = autosSalle.filter((a) => statutAuto(a)[0] === "Valide");
  const info = infos[sel] || {};

  return (
    <div className="g-page">
            <div className="g-onglets" role="tablist">
        {[["etat", "État des salles"], ["autorisations", "Autorisations"], ["gestion", "Gérer les salles"]].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={onglet === k} className={onglet === k ? "is-on" : ""} onClick={() => setOnglet(k)}>{l}</button>
        ))}
      </div>

      {erreur && <div className="g-erreur">{erreur}</div>}
{!salle && !erreur && onglet !== "gestion" && <p className="g-doux">Aucune salle enregistrée. Créez-en une dans l'onglet « Gérer les salles ».</p>}
      {salle && onglet === "etat" && (
        <>
          <section className="g-carte g-fiche">
            <div className="g-fiche__tete">
              <span className="g-pastille"><DoorOpen size={20} /></span>
              <div><div className="g-sur">SALLE SÉLECTIONNÉE</div><h2>{salle.nom}</h2></div>
            </div>
            <div className="g-grille">
              <div><span>Localisation</span><b>{salle.localisation || "—"}</b></div>
              <div><span>Dernier accès</span><b>{ilya(info.dernier)}</b></div>
              <div><span>Entrées aujourd’hui</span><b>{info.entrees || 0}</b></div>
              <div><span>Refus aujourd’hui</span><b>{info.refus || 0}</b></div>
            </div>
            <div className="g-liste-tete">
              <div><h3>Autorisations actives</h3><p className="g-doux">Utilisateurs ayant accès à cette salle</p></div>
              <span className="g-gros">{actives.length}</span>
            </div>
            {actives.map((a) => {
              const u = userDe(a.utilisateur_id);
              return u && (
                <div key={a.id} className="g-ligne">
                  <span className="g-nom"><Avatar prenom={u.prenom} nom={u.nom} />
                    <span>{u.prenom} {u.nom}<small>{ROLES[u.role]}</small></span></span>
                  <span className="g-etat ok">● Valide</span>
                </div>
              );
            })}
            {actives.length === 0 && <p className="g-doux">Personne n’a accès à cette salle en ce moment.</p>}
            <button className="g-primaire g-large" onClick={() => setOnglet("autorisations")}>Gérer les autorisations</button>
          </section>

          <div className="g-salles">
            {d.salles.map((s) => (
              <button key={s.id} className={"g-salle" + (s.nom === sel ? " is-on" : "")} onClick={() => setSel(s.nom)}>
                <span className="g-pastille"><DoorOpen size={18} /></span>
                <span className="g-salle__txt"><b>{s.nom}</b><small>{s.localisation || "—"}</small></span>
                <span className="g-salle__dr">{ilya(infos[s.nom]?.dernier)}</span>
                <ChevronRight size={16} />
              </button>
            ))}
          </div>
        </>
      )}

      {salle && onglet === "autorisations" && (
        <section className="g-carte g-matrice">
          <div className="g-matrice__tete">
            <div>
              <div className="g-sur">MATRICE D’ACCÈS</div>
              <h2>Autorisations pour {salle.nom}</h2>
              <p className="g-doux">Définissez les accès et leur période de validité.</p>
            </div>
            <div className="g-barre">
              <label className="g-recherche"><Search size={15} />
                <input placeholder="Rechercher un utilisateur" value={q} onChange={(e) => setQ(e.target.value)} />
              </label>
              <select value={sel} onChange={(e) => setSel(e.target.value)} aria-label="Salle">
                {d.salles.map((s) => <option key={s.id}>{s.nom}</option>)}
              </select>
            </div>
          </div>
          <table className="g-table">
            <thead><tr><th>Utilisateur</th><th>Période de validité</th><th>Statut</th><th>Autorisation</th></tr></thead>
            <tbody>
              {d.users
                .filter((u) => `${u.prenom} ${u.nom} ${u.matricule}`.toLowerCase().includes(q.toLowerCase()))
                .map((u) => {
                  const a = autosSalle.find((x) => x.utilisateur_id === u.id);
                  const [lib, cl] = statutAuto(a);
                  return (
                    <tr key={u.id}>
                      <td><span className="g-nom"><Avatar prenom={u.prenom} nom={u.nom} />
                        <span>{u.prenom} {u.nom}<small>{ROLES[u.role]}</small></span></span></td>
                      <td>{a ? `${jourFr(lireDate(a.date_debut))} — ${jourFr(lireDate(a.date_fin))}` : <span className="g-doux">Aucune autorisation</span>}</td>
                      <td>{a ? <span className={"g-etat " + cl}>● {lib}</span> : <span className="g-doux">—</span>}</td>
                      <td>
                        <label className="g-bascule">
                          <input type="checkbox" checked={statutAuto(a)[0] === "Valide"} onChange={() => basculer(u, a)}
  aria-label={`Autorisation de ${u.prenom} ${u.nom}`} />
                          <span />
                        </label>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </section>
      )}
      {onglet === "gestion" && <GestionSalles onChange={charger} />}
    </div>
  );
}
