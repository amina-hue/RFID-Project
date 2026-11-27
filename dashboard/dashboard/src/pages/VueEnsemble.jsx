import { useCallback, useEffect, useState } from "react";
import StatCard from "../components/StatCard";
import RoomCard from "../components/RoomCard";
import { getAcces, getSalles } from "../api";
import "../styles/vueEnsemble.css";

// Une salle est « occupée » si quelqu'un y est entré (accès autorisé) depuis moins de ce délai.
// Sans lecteur de sortie, c'est la seule façon d'estimer l'occupation.
const DUREE_SEANCE_MIN = 120;

const COULEURS = ["blue", "purple", "green", "red"];
const RAISONS = {
  badge_inconnu: "Badge inconnu",
  badge_revoque: "Badge révoqué",
  salle_non_autorisee: "Salle non autorisée",
  hors_periode: "Hors période",
  salle_inconnue: "Salle inconnue",
  erreur_interne: "Erreur interne",
};

const meme = (a, b) => a.toDateString() === b.toDateString();
const hhmm = (d) => d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

function ilya(d) {
  if (!d) return "aucun";
  const min = Math.floor((Date.now() - d.getTime()) / 60000);
  if (min < 1) return "à l’instant";
  if (min < 60) return `il y a ${min} min`;
  if (min < 1440) return `il y a ${Math.floor(min / 60)} h`;
  return d.toLocaleDateString("fr-FR");
}

export default function VueEnsemble() {
  const [acces, setAcces] = useState([]);
  const [salles, setSalles] = useState([]);
  const [erreur, setErreur] = useState("");

  const charger = useCallback(() => {
    Promise.all([getAcces(), getSalles()])
      .then(([a, s]) => { setAcces(a.map((e) => ({ ...e, d: new Date(e.heure) }))); setSalles(s); setErreur(""); })
      .catch((e) => setErreur(e.message));
  }, []);

  useEffect(() => {
    charger();
    const id = setInterval(charger, 10000);
    return () => clearInterval(id);
  }, [charger]);

  const auj = new Date();
  const hier = new Date(Date.now() - 86400000);
  const ok = (e) => e.resultat === "granted";
  const duJour = acces.filter((e) => meme(e.d, auj));
  const entreesAuj = duJour.filter(ok).length;
  const entreesHier = acces.filter((e) => meme(e.d, hier) && ok(e)).length;
  const refusAuj = duJour.length - entreesAuj;
  const personnes = new Set(duJour.filter(ok).map((e) => e.nom || e.uid_hash)).size;
  const evol = entreesHier ? Math.round(((entreesAuj - entreesHier) / entreesHier) * 100) : null;

  const stats = [
    { id: "acces", label: "Accès aujourd’hui", valeur: String(entreesAuj), icone: "porte", ton: "blue",
      note: evol === null ? "pas de donnée hier" : `${evol >= 0 ? "+" : ""}${evol} % vs hier`, noteOk: evol !== null && evol >= 0 },
    { id: "refus", label: "Refus aujourd’hui", valeur: String(refusAuj), icone: "bouclier", ton: "red",
      note: duJour.length ? `${Math.round((refusAuj / duJour.length) * 100)} % des tentatives` : "aucune tentative", noteOk: false },
    { id: "personnes", label: "Personnes entrées", valeur: String(personnes), icone: "groupe", ton: "green",
      note: "aujourd’hui", noteOk: false },
    { id: "salles", label: "Salles", valeur: String(salles.length), icone: "mobile", ton: "orange",
      note: "enregistrées", noteOk: false },
  ];

  const cartes = salles.map((s) => {
    const dernier = acces.find((e) => e.salle === s.nom)?.d; // liste triée du plus récent au plus ancien
    const derniereEntree = acces.find((e) => e.salle === s.nom && ok(e))?.d;
    const occupee = derniereEntree && Date.now() - derniereEntree.getTime() < DUREE_SEANCE_MIN * 60000;
    return { id: s.nom, statut: occupee ? "occupee" : "libre", dernierAcces: ilya(dernier) };
  });

  return (
    <div className="overview">
      {erreur && <p style={{ color: "var(--danger)" }}>Impossible de charger les données : {erreur}</p>}

      <div className="overview__stats">
        {stats.map((s) => <StatCard key={s.id} {...s} />)}
      </div>

      <div className="overview__head">
        <div><h2>État des salles</h2><p>Mise à jour toutes les 10 secondes</p></div>
      </div>
      <div className="overview__rooms">
        {cartes.map((c) => <RoomCard key={c.id} {...c} />)}
        {cartes.length === 0 && !erreur && <p style={{ color: "var(--muted)" }}>Aucune salle enregistrée.</p>}
      </div>

      <section className="recent">
        <div className="recent__head">
          <div><h2>Derniers accès</h2><p>Activité récente</p></div>
          <span className="recent__dot" />
        </div>
        <ul className="recent__list">
          {acces.slice(0, 5).map((e, i) => {
            const refuse = !ok(e);
            const nom = e.nom || `Badge ${(e.uid_hash || "").slice(0, 6)}`;
            const code = (nom.charCodeAt(0) + nom.length) % COULEURS.length;
            return (
              <li key={e.heure + i} className="recent__item">
                <span className={"recent__avatar recent__avatar--" + (refuse && !e.nom ? "red" : COULEURS[code])}>
                  {e.nom ? e.nom.split(" ").map((m) => m[0]).slice(0, 2).join("").toUpperCase() : "?"}
                </span>
                <div className="recent__who">
                  <div className="recent__name">{nom}</div>
                  <div className="recent__sub">{e.salle}{refuse && e.raison ? ` · ${RAISONS[e.raison] || e.raison}` : ""}</div>
                </div>
                <div className="recent__right">
                  <span className={"recent__result recent__result--" + (refuse ? "refuse" : "autorise")}>
                    {refuse ? "Refusé" : "Autorisé"}
                  </span>
                  <span className="recent__time">{hhmm(e.d)}</span>
                </div>
              </li>
            );
          })}
          {acces.length === 0 && !erreur && <li className="recent__item" style={{ color: "var(--muted)" }}>Aucun accès enregistré.</li>}
        </ul>
      </section>
    </div>
  );
}