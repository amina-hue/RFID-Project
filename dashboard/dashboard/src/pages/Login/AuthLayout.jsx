import { ShieldCheck } from "lucide-react";
import "./login.css";

// Cadre commun aux 4 écrans : colonne de gauche (contenu) + panneau bleu à droite
export default function AuthLayout({ children }) {
  return (
    <div className="auth">
      <section className="auth__left">
        <header className="auth__brand">
          <span className="auth__logo" aria-hidden="true">
            <ShieldCheck size={22} strokeWidth={2} />
          </span>
          <span>
            <span className="auth__brand-name">UniAccess</span>
            <span className="auth__brand-sub">Contrôle RFID</span>
          </span>
        </header>

        <main className="auth__main">{children}</main>

        <footer className="auth__footer">
          Université Abderrahmane Mira · Faculté d’informatique · Version 2.4.0
        </footer>
      </section>

      <aside className="auth__panel" aria-hidden="true">
        <svg className="auth__arcs" viewBox="0 0 512 620" preserveAspectRatio="xMaxYMin slice">
          <g fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1.2">
            <circle cx="480" cy="31" r="150" />
            <circle cx="480" cy="31" r="240" />
            <circle cx="480" cy="31" r="331" />
          </g>
        </svg>
        <div className="auth__tagline">
          <p className="auth__tagline-title">
            Votre badge,
            <br />
            votre accès.
          </p>
          <p className="auth__tagline-sub">
            Entrées et autorisations des salles de TP, en temps réel.
          </p>
        </div>
      </aside>
    </div>
  );
}