import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";
import { ping } from "../api";
import "./layout.css";

const TITRES = {
  "/": ["Vue d'ensemble", "Supervision en temps réel des salles de travaux pratiques"],
  "/journal": ["Journal des accès", "Entrées dans les salles de TP, refus inclus"],
  "/statistiques": ["Statistiques", "Fréquentation des salles"],
  "/utilisateurs": ["Utilisateurs et badges", "Gestion des comptes et des badges"],
  "/salles": ["Salles et autorisations", "Qui peut entrer dans quelle salle"],
  "/comptes": ["Comptes de connexion", "Accès au tableau de bord : enseignants et administrateurs"],
  "/prof": ["Journal", "Historique des accès à mes salles"],
};

export default function AppLayout() {
  const [theme, setTheme] = useState("dark");
  const [online, setOnline] = useState(false);
    const [reduite, setReduite] = useState(() => {
    try { return localStorage.getItem("nav-reduite") === "1"; } catch { return false; }
  });
  const basculerNav = () => {
    const v = !reduite;
    setReduite(v);
    try { localStorage.setItem("nav-reduite", v ? "1" : "0"); } catch { /* stockage indisponible */ }
  };
  const { pathname } = useLocation();

  useEffect(() => {
    const test = () => ping().then(() => setOnline(true)).catch(() => setOnline(false));
    test();
    const id = setInterval(test, 10000);
    return () => clearInterval(id);
  }, []);

  const [title, subtitle] = TITRES[pathname] || ["UniAccess", ""];

  return (
    <div className={"app" + (reduite ? " app--reduite" : "")} data-theme={theme}>      <Sidebar />
      <div className="app__main">
        <Topbar
          title={title}
          subtitle={subtitle}
          online={online}
                    navReduite={reduite}
          onToggleNav={basculerNav}
          theme={theme}
          onToggleTheme={() => setTheme(theme === "dark" ? "light" : "dark")}
        />
        <main className="app__content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
