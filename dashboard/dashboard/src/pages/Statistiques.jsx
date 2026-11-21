import { AlertTriangle, Wifi, DoorOpen, ChevronDown } from "lucide-react";
import Panel from "../components/Panel";
import AreaChart from "../components/AreaChart";
// import { FREQUENTATION, ALERTES, OCCUPATION } from "../data/statsData";
import { FREQUENTATION, ALERTES, OCCUPATION, REFUS_PAR_SALLE, ROLES } from "../data/statsData";
import "../styles/statistiques.css";

const ICONES_ALERTE = { alerte: AlertTriangle, wifi: Wifi, porte: DoorOpen };
const HEURES = ["08 h", "10 h", "12 h", "14 h", "16 h", "18 h", "20 h", "22 h"];

export default function Statistiques() {
      // Barres : on compare chaque valeur à la plus grande
  const maxRefus = Math.max(...REFUS_PAR_SALLE.map((r) => r.valeur));

  // Anneau : total, pourcentages et position de chaque morceau
  const total = ROLES.reduce((somme, r) => somme + r.acces, 0);
  const R = 40;
  const C = 2 * Math.PI * R;
  let cumul = 0;
  const segments = ROLES.map((r) => {
    const part = r.acces / total;
    const seg = { ...r, pct: Math.round(part * 100), longueur: part * C, decalage: cumul };
    cumul += part * C;
    return seg;
  });

  return (
    <div className="stats">
      <div className="stats__filters">
        <label className="stats__field">
          <span>Salle</span>
          <div className="stats__select">
            <select><option>Toutes les salles</option></select>
            <ChevronDown size={14} />
          </div>
        </label>
        <label className="stats__field">
          <span>Période</span>
          <div className="stats__select">
            <select><option>24 h</option></select>
            <ChevronDown size={14} />
          </div>
        </label>
      </div>

      <Panel
        titre="Fréquentation par heure"
        sousTitre="Nombre moyen de personnes présentes"
        droite={<span className="legend"><span className="legend__dot" /> Occupation</span>}
      >
        <AreaChart valeurs={FREQUENTATION} />
      </Panel>

      <Panel
        titre="Alertes récentes"
        sousTitre="Anomalies détectées"
        droite={<span className="stats__count">{ALERTES.length}</span>}
      >
        <ul className="alerts">
          {ALERTES.map((a) => {
            const Icon = ICONES_ALERTE[a.icone];
            return (
              <li key={a.id} className="alerts__item">
                <span className={"alerts__icon alerts__icon--" + a.ton}>
                  <Icon size={18} />
                </span>
                <div>
                  <div className="alerts__title">{a.titre}</div>
                  <div className="alerts__detail">{a.detail}</div>
                </div>
              </li>
            );
          })}
        </ul>
      </Panel>

      <Panel titre="Taux d'occupation" sousTitre="Répartition par jour et par heure">
        <div className="heat">
          <div className="heat__row heat__row--head">
            <span />
            {HEURES.map((h) => <span key={h}>{h}</span>)}
          </div>
          {OCCUPATION.map((ligne) => (
            <div key={ligne.jour} className="heat__row">
              <span>{ligne.jour}</span>
              {ligne.valeurs.map((v, i) => (
                <span
                  key={i}
                  className="heat__cell"
                  style={{ opacity: 0.15 + (v / 100) * 0.85 }}
                />
              ))}
            </div>
          ))}
        </div>
      </Panel>

      {/* Étape 5 : « Refus par salle » et « Répartition par rôle » viendront ici */}
            <div className="stats__duo">
        <Panel titre="Refus par salle" sousTitre="Sur la période sélectionnée">
          <div className="bars">
            {REFUS_PAR_SALLE.map((r) => (
              <div key={r.salle} className="bars__col">
                <div className="bars__track">
                  <span className="bars__value">{r.valeur}</span>
                  <div
                    className="bars__bar"
                    style={{ height: (r.valeur / maxRefus) * 85 + "%" }}
                  />
                </div>
                <span className="bars__label">{r.salle}</span>
              </div>
            ))}
          </div>
        </Panel>

        <Panel titre="Répartition par rôle" sousTitre="Accès autorisés">
          <div className="donut">
            <div className="donut__chart">
              <svg viewBox="0 0 100 100" className="donut__svg">
                {segments.map((s) => (
                  <circle
                    key={s.role}
                    className={"donut__seg donut__seg--" + s.ton}
                    cx="50"
                    cy="50"
                    r={R}
                    fill="none"
                    strokeWidth="14"
                    strokeDasharray={`${s.longueur} ${C - s.longueur}`}
                    strokeDashoffset={-s.decalage}
                  />
                ))}
              </svg>
              <div className="donut__center">
                <b>{total}</b>
                <span>accès</span>
              </div>
            </div>

            <ul className="donut__legend">
              {segments.map((s) => (
                <li key={s.role}>
                  <span className={"donut__dot donut__dot--" + s.ton} />
                  <span>{s.role}</span>
                  <b>{s.pct} %</b>
                </li>
              ))}
            </ul>
          </div>
        </Panel>
      </div>
      
    </div>
  );
}