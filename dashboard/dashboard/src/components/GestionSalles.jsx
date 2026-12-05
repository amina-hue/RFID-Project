import { useEffect, useState } from "react";
import { getSalles, send } from "../api";
import "../styles/gestion.css";

export default function GestionSalles({ onChange }) {
  const [salles, setSalles] = useState([]);
  const [nom, setNom] = useState("");
  const [localisation, setLocalisation] = useState("");
  const [editId, setEditId] = useState(null);
  const [erreur, setErreur] = useState("");

  const charger = async () => {
    try { setSalles(await getSalles()); }
    catch (e) { setErreur(e.message); }
  };
  useEffect(() => { charger(); }, []);

  const reinitialiser = () => { setNom(""); setLocalisation(""); setEditId(null); };

  const enregistrer = async (e) => {
    e.preventDefault();
    setErreur("");
    const corps = { nom: nom.trim(), localisation: localisation.trim() || null };
    try {
      if (editId) await send("PUT", `/salles/${editId}`, corps);
      else await send("POST", "/salles", corps);
      reinitialiser();
      await charger();
      onChange?.();          // rafraîchit la page Salles (menu déroulant, autorisations)
    } catch (err) { setErreur(err.message); }
  };

  const supprimer = async (s) => {
    if (!window.confirm(`Supprimer ${s.nom} et ses autorisations ?`)) return;
    try {
      await send("DELETE", `/salles/${s.id}`);
      await charger();
      onChange?.();
    } catch (err) { setErreur(err.message); }
  };

  const modifier = (s) => { setEditId(s.id); setNom(s.nom); setLocalisation(s.localisation || ""); };

  return (
    <section className="g-carte g-matrice">
      <div className="g-matrice__tete">
        <div>
          <div className="g-sur">ADMINISTRATION</div>
          <h2>{editId ? "Modifier la salle" : "Ajouter une salle"}</h2>
          <p className="g-doux">Le nom doit être identique au topic MQTT du lecteur (ex : salle1).</p>
        </div>
      </div>

      <form onSubmit={enregistrer} className="g-barre" style={{ flexWrap: "wrap", marginBottom: 16 }}>
        <label className="g-recherche">
          <input placeholder="Nom (ex : salle1)" value={nom} onChange={(e) => setNom(e.target.value)} required />
        </label>
        <label className="g-recherche">
          <input placeholder="Localisation (ex : Salle TP 1)" value={localisation} onChange={(e) => setLocalisation(e.target.value)} />
        </label>
        <button type="submit" className="g-primaire">{editId ? "Enregistrer" : "Ajouter"}</button>
        {editId && <button type="button" onClick={reinitialiser}>Annuler</button>}
      </form>

      {erreur && <div className="g-erreur">{erreur}</div>}

      <table className="g-table">
        <thead><tr><th>Nom</th><th>Localisation</th><th></th></tr></thead>
        <tbody>
          {salles.map((s) => (
            <tr key={s.id}>
              <td>{s.nom}</td>
              <td>{s.localisation || "—"}</td>
              <td style={{ textAlign: "right" }}>
                <button onClick={() => modifier(s)}>Modifier</button>{" "}
                <button onClick={() => supprimer(s)}>Supprimer</button>
              </td>
            </tr>
          ))}
          {salles.length === 0 && (
            <tr><td colSpan={3} className="g-doux">Aucune salle pour le moment.</td></tr>
          )}
        </tbody>
      </table>
    </section>
  );
}