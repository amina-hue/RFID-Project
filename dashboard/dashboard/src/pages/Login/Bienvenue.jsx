import { useEffect } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import AuthLayout from "./AuthLayout";
import { getSession, ROLES } from "../../auth/session";

const DUREE_MS = 1800; // doit rester égal à la durée de l'animation .auth__bar-fill

// Écran « Profil reconnu » : affiche le rôle puis ouvre la bonne page
export default function Bienvenue() {
  const navigate = useNavigate();
  const session = getSession();
  const role = session?.roleActif;

  useEffect(() => {
    if (!role) return;
    const id = setTimeout(() => navigate(ROLES[role].destination, { replace: true }), DUREE_MS);
    return () => clearTimeout(id);
  }, [role, navigate]);

  if (!session) return <Navigate to="/connexion" replace />;
  if (!role) return <Navigate to="/connexion/role" replace />;

  return (
    <AuthLayout>
      <span className="auth__recognized">
        <span className="auth__dot" aria-hidden="true" />
        Profil reconnu
      </span>
      <h1 className="auth__hello auth__hello--big">Bonjour, {session.prenom}</h1>
      <span className="auth__role-pill">{ROLES[role].nom}</span>

      <div className="auth__bar" role="progressbar" aria-label="Ouverture en cours">
        <div className="auth__bar-fill" style={{ animationDuration: `${DUREE_MS}ms` }} />
      </div>
      <p className="auth__opening" aria-live="polite">{ROLES[role].ouverture}</p>
    </AuthLayout>
  );
}
