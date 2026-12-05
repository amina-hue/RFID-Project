import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import AuthLayout from "./AuthLayout";
import { changerMotDePasse } from "../../api";
import { getSession, motDePasseChange } from "../../auth/session";

const MIN = 8;

// Affiché à la première connexion (mot de passe temporaire donné par l'administrateur)
export default function ChangerMotDePasse() {
  const navigate = useNavigate();
  const session = getSession();
  const [ancien, setAncien] = useState("");
  const [nouveau, setNouveau] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [erreur, setErreur] = useState("");
  const [occupe, setOccupe] = useState(false);

  if (!session) return <Navigate to="/connexion" replace />;

  async function envoyer(e) {
    e.preventDefault();
    if (occupe) return;
    if (!ancien || !nouveau) return setErreur("Remplissez tous les champs.");
    if (nouveau.length < MIN) return setErreur(`Le nouveau mot de passe doit faire au moins ${MIN} caractères.`);
    if (nouveau !== confirmation) return setErreur("Les deux mots de passe sont différents.");
    setErreur("");
    setOccupe(true);
    try {
      await changerMotDePasse(ancien, nouveau);
      motDePasseChange();
      navigate(session.roleActif ? "/connexion/bienvenue" : "/connexion/role", { replace: true });
    } catch (err) {
      setErreur(err.message);
      setOccupe(false);
    }
  }

  return (
    <AuthLayout>
      <h1 className="auth__title">Choisissez votre mot de passe</h1>
      <p className="auth__lead">
        Bonjour {session.prenom}, le mot de passe reçu de l’administrateur est temporaire. Choisissez-en un
        nouveau pour continuer.
      </p>

      <form className="auth__form" onSubmit={envoyer} noValidate>
        <div className="auth__field">
          <label htmlFor="mdp-ancien">Mot de passe temporaire</label>
          <input id="mdp-ancien" type="password" autoComplete="current-password" value={ancien}
            onChange={(e) => setAncien(e.target.value)} />
        </div>
        <div className="auth__field">
          <label htmlFor="mdp-nouveau">Nouveau mot de passe ({MIN} caractères minimum)</label>
          <input id="mdp-nouveau" type="password" autoComplete="new-password" value={nouveau}
            onChange={(e) => setNouveau(e.target.value)} />
        </div>
        <div className="auth__field">
          <label htmlFor="mdp-confirmation">Confirmer le nouveau mot de passe</label>
          <input id="mdp-confirmation" type="password" autoComplete="new-password" value={confirmation}
            onChange={(e) => setConfirmation(e.target.value)} />
        </div>

        {erreur && <p className="auth__error" role="alert">{erreur}</p>}

        <button type="submit" className="auth__submit" disabled={occupe}>
          <span>{occupe ? "Enregistrement…" : "Enregistrer et continuer"}</span>
          <ArrowRight size={20} />
        </button>
      </form>
    </AuthLayout>
  );
}
