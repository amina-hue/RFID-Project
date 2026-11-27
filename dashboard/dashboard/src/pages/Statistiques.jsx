import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ChevronDown } from "lucide-react";
import Panel from "../components/Panel";
import AreaChart from "../components/AreaChart";
import { getAcces, getSalles } from "../api";
import { ilya } from "./outils";
import "../styles/statistiques.css";

const PERIODES = [["24 h", 1], ["7 jours", 7], ["30 jours", 30]];
const HEURES = ["08 h", "10 h", "12 h", "14 h", "16 h", "18 h", "20 h", "22 h"];
const JOURS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const ROLES = [
  ["etudiant", "Étudiants", "blue"],
  ["enseignant", "Enseignants", "purple"],
  ["technicien", "Techniciens", "green"],
  ["admin", "Administrateurs", "orange"],
];
const RAISONS = {
  badge_inconnu: "Badge inconnu", badge_revoque: "Badge révoqué", salle_non_autorisee: "Salle non autorisée",
  hors_periode: "Hors période", salle_inconnue: "Salle inconnue", erreur_interne: "Erreur interne",
};

export default function Statistiques() {
  const [acces, setAcces] = useState([]);
  const [salles, setSalles] = useState([]);
  const [salle, setSalle] = useState("");
  const [jours, setJours] = useState(7);
  const [erreur, setErreur] = useState("");

  useEffect(() => {
    getSalles().then(setSalles).catch(() => {});
    const charger = () =>
      getAcces(30, 500)
        .then((a) => { setAcces(a.map((e) => ({ ...e, d: new Date(e.heure) }))); setErreur(""); })
        .catch((e) => setErreur(e.message));
    charger();
    const id = setInterval(charger, 30000);
    return () => clearInterval(id);
  }, []);

  const s = useMemo(() => {
    const debut = Date.now() - jours * 86400000;
    const ev = acces.filter((e) => (!salle || e.salle === salle) && e.d.getTime() >= debut);
    const ok = (e) => e.resultat === "granted";
    const entrees = ev.filter(ok);

    // Entrées par heure (06 h à 00 h)
    const freq = Array(19).fill(0);
    entrees.forEach((e) => { const i = (e.d.getHours() - 6 + 24) % 24; if (i < 19) freq[i]++; });

    // Affluence : jour de la semaine x tranche de 2 h
    const grille = JOURS.map(() => Array(8).fill(0));
    entrees.forEach((e) => {
      const j = (e.d.getDay() + 6) % 7;
      grille[j][Math.min(7, Math.max(0, Math.floor((e.d.getHours() - 8) / 2)))]++;
    });
    const maxCase = Math.max(1, ...grille.flat());

    // Refus par salle
    const noms = salle ? [salle] : salles.map((x) => x.nom);
    const refus = noms.map((n) => ({ salle: n, valeur: ev.filter((e) => e.salle === n && !ok(e)).length }));

    // Accès autorisés par rôle
    const roles = ROLES.map(([k, label, ton]) => ({ role: label, ton, acces: entrees.filter((e) => e.role === k).length }));

    // Alertes : séries de refus (3 ou plus d'affilée dans une salle) et badges révoqués utilisés
    const alertes = [];
    new Set(ev.map((e) => e.salle)).forEach((n) => {
      let serie = 0;
      const deSalle = ev.filter((e) => e.salle === n); // du plus récent au plus ancien
      while (serie < deSalle.length && !ok(deSalle[serie])) serie++;
      if (serie >= 3)
        alertes.push({ id: "s" + n, titre: `${serie} refus consécutifs en ${n}`, ton: "red",
          detail: `${RAISONS[deSalle[0].raison] || deSalle[0].raison} · ${ilya(deSalle[0].d)}` });
    });
    ev.filter((e) => e.raison === "badge_revoque").slice(0, 3).forEach((e, i) =>
      alertes.push({ id: "r" + i, titre: `Badge révoqué utilisé en ${e.salle}`, ton: "orange",
        detail: `${e.nom || "Badge inconnu"} · ${ilya(e.d)}` }));

    return { freq, totalEntrees: entrees.length, grille, maxCase, refus, roles, alertes: alertes.slice(0, 5) };
  }, [acces, salle, jours, salles]);

  const maxRefus = Math.max(1, ...s.refus.map((r) => r.valeur));
  const total = s.roles.reduce((t, r) => t + r.acces, 0);
  const R = 40, C = 2 * Math.PI * R;
  let cumul = 0;
  const segments = s.roles.filter((r) => r.acces > 0).map((r) => {
    const part = r.acces / total;
    const seg = { ...r, pct: Math.round(part * 100), longueur: part * C, decalage: cumul };
    cumul += part * C;
    return seg;
  });

  return (
    <div className="stats">
      <div className="stats__filters">
        <label className="stats__field"><span>Salle</span>
          <div className="stats__select">
            <select value={salle} onChange={(e) => setSalle(e.target.value)}>
              <option value="">Toutes les salles</option>
              {salles.map((x) => <option key={x.id}>{x.nom}</option>)}
            </select>
            <ChevronDown size={14} />
          </div>
        </label>
        <label className="stats__field"><span>Période</span>
          <div className="stats__select">
            <select value={jours} onChange={(e) => setJours(Number(e.target.value))}>
              {PERIODES.map(([l, j]) => <option key={j} value={j}>{l}</option>)}
            </select>
            <ChevronDown size={14} />
          </div>
        </label>
      </div>

      {erreur && <p style={{ color: "var(--danger)" }}>Impossible de charger les données : {erreur}</p>}

      <Panel titre="Fréquentation par heure" sousTitre="Nombre d’entrées autorisées"
        droite={<span className="legend"><span className="legend__dot" /> Entrées</span>}>
        {s.totalEntrees > 0 ? <AreaChart valeurs={s.freq} />
          : <p style={{ color: "var(--muted)" }}>Aucune entrée sur cette période.</p>}
      </Panel>

      <Panel titre="Alertes récentes" sousTitre="Anomalies détectées"
        droite={<span className="stats__count">{s.alertes.length}</span>}>
        <ul className="alerts">
          {s.alertes.map((a) => (
            <li key={a.id} className="alerts__item">
              <span className={"alerts__icon alerts__icon--" + a.ton}><AlertTriangle size={18} /></span>
              <div><div className="alerts__title">{a.titre}</div><div className="alerts__detail">{a.detail}</div></div>
            </li>
          ))}
          {s.alertes.length === 0 && <li style={{ color: "var(--muted)" }}>Aucune alerte sur cette période.</li>}
        </ul>
      </Panel>

      <Panel titre="Affluence" sousTitre="Entrées par jour et par heure">
        <div className="heat">
          <div className="heat__row heat__row--head"><span />{HEURES.map((h) => <span key={h}>{h}</span>)}</div>
          {JOURS.map((jour, j) => (
            <div key={jour} className="heat__row">
              <span>{jour}</span>
              {s.grille[j].map((v, i) => (
                <span key={i} className="heat__cell" title={`${v} entrée${v > 1 ? "s" : ""}`}
                  style={{ opacity: 0.15 + (v / s.maxCase) * 0.85 }} />
              ))}
            </div>
          ))}
        </div>
      </Panel>

      <div className="stats__duo">
        <Panel titre="Refus par salle" sousTitre="Sur la période sélectionnée">
          <div className="bars">
            {s.refus.map((r) => (
              <div key={r.salle} className="bars__col">
                <div className="bars__track">
                  <span className="bars__value">{r.valeur}</span>
                  <div className="bars__bar" style={{ height: (r.valeur / maxRefus) * 85 + "%" }} />
                </div>
                <span className="bars__label">{r.salle}</span>
              </div>
            ))}
          </div>
        </Panel>

        <Panel titre="Répartition par rôle" sousTitre="Accès autorisés">
          {total === 0 ? <p style={{ color: "var(--muted)" }}>Aucun accès autorisé.</p> : (
            <div className="donut">
              <div className="donut__chart">
                <svg viewBox="0 0 100 100" className="donut__svg">
                  {segments.map((g) => (
                    <circle key={g.role} className={"donut__seg donut__seg--" + g.ton} cx="50" cy="50" r={R} fill="none"
                      strokeWidth="14" strokeDasharray={`${g.longueur} ${C - g.longueur}`} strokeDashoffset={-g.decalage} />
                  ))}
                </svg>
                <div className="donut__center"><b>{total}</b><span>accès</span></div>
              </div>
              <ul className="donut__legend">
                {segments.map((g) => (
                  <li key={g.role}><span className={"donut__dot donut__dot--" + g.ton} /><span>{g.role}</span><b>{g.pct} %</b></li>
                ))}
              </ul>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}