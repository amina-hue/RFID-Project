import { Navigate, Outlet } from "react-router-dom";
import { getSession, ROLES } from "./session";

// Protège un groupe de routes : <Route element={<RequireAuth roles={["admin"]} />}>
export default function RequireAuth({ roles }) {
  const session = getSession();
  if (!session) return <Navigate to="/connexion" replace />;
  if (session.doitChanger) return <Navigate to="/connexion/mot-de-passe" replace />;
  if (!session.roleActif) return <Navigate to="/connexion/role" replace />;
  if (!roles.includes(session.roleActif))
    return <Navigate to={ROLES[session.roleActif].destination} replace />;
  return <Outlet />;
}
