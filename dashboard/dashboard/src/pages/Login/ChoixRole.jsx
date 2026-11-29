import { Navigate, useNavigate } from "react-router-dom";
import { ArrowRight, Columns2, LayoutGrid } from "lucide-react";
import AuthLayout from "./AuthLayout";
import { choisirRole, getSession, ROLES } from "../../auth/session";

const ICONES = { enseignant: Columns2, admin: LayoutGrid };

export default function ChoixRole() {
  const navigate = useNavigate();
  const session = getSession();

  if (!session) return <Navigate to="/connexion" replace />;
  if (session.roles.length < 2) return <Navigate to="/connexion/bienvenue" replace />;

  const initiales = session.prenom.slice(0, 2).toUpperCase();

  function choisir(role) {
    choisirRole(role);
    navigate("/connexion/bienvenue", { replace: true });
  }

  return (
    <AuthLayout>
      <div className="auth__who">
        <span className="auth__avatar" aria-hidden="true">{initiales}</span>
        <div>
          <h1 className="auth__hello">Bonjour, {session.prenom}</h1>
          <p className="auth__who-sub">Continuer en tant que</p>
        </div>
      </div>

      <ul className="auth__roles">
        {session.roles.map((role) => {
          const Icone = ICONES[role];
          return (
            <li key={role}>
              <button type="button" className="auth__role" onClick={() => choisir(role)}>
                <span className="auth__role-icon"><Icone size={18} /></span>
                <span className="auth__role-text">
                  <strong>{ROLES[role].nom}</strong>
                  <span>{ROLES[role].sousTitre}</span>
                </span>
                <ArrowRight size={18} className="auth__role-arrow" />
              </button>
            </li>
          );
        })}
      </ul>
    </AuthLayout>
  );
}
