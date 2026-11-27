const COULEURS = ["#3b82f6", "#a855f7", "#f43f5e", "#22c55e", "#f59e0b"];

export const ROLES = {
  etudiant: "Étudiant",
  enseignant: "Enseignant",
  technicien: "Technicien",
  admin: "Administrateur",
};

export function Avatar({ prenom, nom }) {
  const code = (prenom + nom).split("").reduce((s, c) => s + c.charCodeAt(0), 0);
  const c = COULEURS[code % COULEURS.length];
  return (
    <span className="g-avatar" style={{ color: c, background: c + "26" }}>
      {(prenom[0] || "") + (nom[0] || "")}
    </span>
  );
}

// "2026-11-19 14:30:00" (SQLite) ou ISO (InfluxDB) -> Date
export const lireDate = (s) => new Date(String(s).replace(" ", "T"));
export const jourFr = (d) => d.toLocaleDateString("fr-FR");
export const hhmm = (d) => d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
const memeJour = (a, b) => a.toDateString() === b.toDateString();

export function quand(d) {
  if (!d) return "—";
  if (memeJour(d, new Date())) return `Aujourd’hui, ${hhmm(d)}`;
  return `${d.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}, ${hhmm(d)}`;
}

export function ilya(d) {
  if (!d) return "Aucun accès";
  const min = Math.floor((Date.now() - d.getTime()) / 60000);
  if (min < 1) return "À l’instant";
  if (min < 60) return `Il y a ${min} min`;
  if (min < 1440) return `Il y a ${Math.floor(min / 60)} h`;
  return quand(d);
}

export function Modal({ titre, onClose, children }) {
  return (
    <div className="g-voile" onClick={onClose}>
      <div className="g-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="g-modal__tete">
          <div>
            <div className="g-sur">GESTION DES ACCÈS</div>
            <h2>{titre}</h2>
          </div>
          <button className="g-icone" onClick={onClose} aria-label="Fermer">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}
