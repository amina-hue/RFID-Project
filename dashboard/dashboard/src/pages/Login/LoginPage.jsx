import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import AuthLayout from "./AuthLayout";
import { seConnecter } from "../../auth/session";

export default function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [erreur, setErreur] = useState("");
  const [occupe, setOccupe] = useState(false);

  async function envoyer(e) {
    e.preventDefault();
    if (occupe) return;
    if (!email.trim() || !motDePasse) {
      setErreur("Saisissez votre email et votre mot de passe.");
      return;
    }
    setErreur("");
    setOccupe(true);
    try {
      const session = await seConnecter(email, motDePasse);
      if (session.doitChanger) navigate("/connexion/mot-de-passe", { replace: true });
      else navigate(session.roleActif ? "/connexion/bienvenue" : "/connexion/role", { replace: true });
    } catch (err) {
      setErreur(err.message);
      setOccupe(false);
    }
  }

  return (
    <AuthLayout>
      <h1 className="auth__title">Connexion</h1>
      <p className="auth__lead">Accédez à votre espace UniAccess.</p>

      <form className="auth__form" onSubmit={envoyer} noValidate>
        <div className="auth__field">
          <label htmlFor="login-email">Email</label>
          <input
            id="login-email"
            type="email"
            autoComplete="username"
            placeholder="prenom.nom@univ-lumiere.dz"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div className="auth__field">
          <label htmlFor="login-mdp">Mot de passe</label>
          <input
            id="login-mdp"
            type="password"
            autoComplete="current-password"
            placeholder="••••••••"
            value={motDePasse}
            onChange={(e) => setMotDePasse(e.target.value)}
          />
        </div>

        {erreur && (
          <p className="auth__error" role="alert">
            {erreur}
          </p>
        )}

        <button type="submit" className="auth__submit" disabled={occupe}>
          <span>{occupe ? "Connexion…" : "Se connecter"}</span>
          <ArrowRight size={20} />
        </button>
      </form>
    </AuthLayout>
  );
}
