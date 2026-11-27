import { useEffect, useState } from "react";
import { getAcces } from "../api";
import "../styles/journalLive.css";

const ROLES = { etudiant: "Étudiant", enseignant: "Enseignant", technicien: "Technicien", admin: "Administrateur" };
const RAISONS = {
  badge_inconnu: "Badge inconnu", badge_revoque: "Badge révoqué", salle_non_autorisee: "Salle non autorisée",
  hors_periode: "Hors période", salle_inconnue: "Salle inconnue", erreur_interne: "Erreur interne",
  autorisation_manuelle: "Autorisation manuelle",
};
const COULEURS = ["blue", "purple", "green"];

export default function JournalLive() {
  const [acces, setAcces] = useState([]);
  const [erreur, setErreur] = useState("");

  useEffect(() => {
    const charger = () =>
      getAcces(1, 100)
        .then((a) => { setAcces(a); setErreur(""); })
        .catch((e) => setErreur(e.message));
    charger();
    const id = setInterval(charger, 5000);
    return () => clearInterval(id);
  }, []);

  return (
    <section className="journal">
      {erreur && <p style={{ color: "var(--danger)" }}>Impossible de charger le journal : {erreur}</p>}
      <table className="journal__table">
        <thead>
          <tr><th>Heure</th><th>Salle</th><th>Nom</th><th>Rôle</th><th>Résultat</th></tr>
        </thead>
        <tbody>
          {acces.map((e, i) => {
            const refuse = e.resultat !== "granted";
            const nom = e.nom || `Badge ${(e.uid_hash || "").slice(0, 6)}`;
            const couleur = !e.nom ? "red" : COULEURS[(nom.charCodeAt(0) + nom.length) % COULEURS.length];
            return (
              <tr key={e.heure + i}>
                <td className="journal__time">{new Date(e.heure).toLocaleTimeString("fr-FR")}</td>
                <td><span className="journal__room">{e.salle}</span></td>
                <td>
                  <div className="journal__person">
                    <span className={"journal__avatar journal__avatar--" + couleur}>
                      {e.nom ? e.nom.split(" ").map((m) => m[0]).slice(0, 2).join("").toUpperCase() : "?"}
                    </span>
                    <span className="journal__name">{nom}</span>
                  </div>
                </td>
                <td>{e.nom ? ROLES[e.role] || e.role : "Inconnu"}</td>
                <td>
                  <span className={"journal__result journal__result--" + (refuse ? "refuse" : "autorise")}>
                    {refuse ? "Refusé" : "Autorisé"}
                  </span>
                  {(refuse || e.raison === "autorisation_manuelle") && e.raison && (
                    <div className="journal__reason">{RAISONS[e.raison] || e.raison}</div>
                  )}
                </td>
              </tr>
            );
          })}
          {acces.length === 0 && !erreur && (
            <tr><td colSpan={5} style={{ textAlign: "center", color: "var(--muted)", padding: 32 }}>Aucun accès dans les dernières 24 h.</td></tr>
          )}
        </tbody>
      </table>
    </section>
  );
}