import { ChevronRight } from "lucide-react";
import StatCard from "../components/StatCard";
import RoomCard from "../components/RoomCard";
import { STATS, SALLES } from "../data/overviewData";
import { JOURNAL } from "../data/journalData";
import "../styles/vueEnsemble.css";

function initiales(e) {
  if (!e.prenom || !e.nom) return "?";
  return (e.prenom[0] + e.nom[0]).toUpperCase();
}

function nomAffiche(e) {
  if (!e.prenom || !e.nom) return `Badge ${e.badge}`;
  return `${e.prenom} ${e.nom}`;
}

const DIRECTIONS = { entree: "Entrée", sortie: "Sortie" };
const RESULTATS = { autorise: "Autorisé", refuse: "Refusé" };

export default function VueEnsemble() {
  const derniers = JOURNAL.slice(0, 5);

  return (
    <div className="overview">
      <div className="overview__stats">
        {STATS.map((s) => <StatCard key={s.id} {...s} />)}
      </div>

      <div className="overview__head">
        <div>
          <h2>État des salles</h2>
          <p>Mise à jour en temps réel</p>
        </div>
        <button className="overview__link">
          Voir le plan <ChevronRight size={14} />
        </button>
      </div>

      <div className="overview__rooms">
        {SALLES.map((s) => <RoomCard key={s.id} {...s} />)}
      </div>

      <section className="recent">
        <div className="recent__head">
          <div>
            <h2>Derniers accès</h2>
            <p>Activité récente</p>
          </div>
          <span className="recent__dot" />
        </div>

        <ul className="recent__list">
          {derniers.map((e) => (
            <li key={e.id} className="recent__item">
              <span className={"recent__avatar recent__avatar--" + e.couleur}>
                {initiales(e)}
              </span>
              <div className="recent__who">
                <div className="recent__name">{nomAffiche(e)}</div>
                <div className="recent__sub">{e.salle} · {DIRECTIONS[e.direction]}</div>
              </div>
              <div className="recent__right">
                <span className={"recent__result recent__result--" + e.resultat}>
                  {RESULTATS[e.resultat]}
                </span>
                <span className="recent__time">{e.heure.slice(0, 5)}</span>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}