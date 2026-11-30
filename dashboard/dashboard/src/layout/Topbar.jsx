import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Sun, Moon, PanelLeft, LogOut } from "lucide-react";
import { seDeconnecter } from "../auth/session";

function useClock() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export default function Topbar({
  title,
  subtitle,
  online = true,
  readers = null,
  theme = "dark",
  onToggleTheme,
  navReduite = false,
  onToggleNav,
}) {
  const now = useClock();
  const navigate = useNavigate();
  const deconnexion = () => {
    seDeconnecter();
    navigate("/connexion", { replace: true });
  };
  const time = now.toLocaleTimeString("fr-FR");
  const date = now.toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  return (
    <header className="topbar">
      <div className="topbar__left">
        <button
          className="topbar__nav"
          onClick={onToggleNav}
          aria-label={navReduite ? "Agrandir le menu" : "Réduire le menu"}
          aria-expanded={!navReduite}
        >
          <PanelLeft size={16} />
        </button>
        <div className="topbar__titles">
          <h1>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
        </div>
      </div>

      <div className="topbar__right">
        <div className="topbar__status">
          <span className={"topbar__dot" + (online ? "" : " is-off")} />
          <div>
            <div className="topbar__status-main">
              {online ? "Système en ligne" : "Système hors ligne"}
            </div>
            <div className="topbar__status-sub">
              {!online ? "API injoignable" : readers != null ? `${readers} lecteurs connectés` : "API connectée"}
            </div>
          </div>
        </div>

        <div className="topbar__clock">
          <div className="topbar__time">{time}</div>
          <div className="topbar__date">{date}</div>
        </div>

        <button
          className="topbar__theme"
          onClick={onToggleTheme}
          aria-label="Changer de thème"
        >
          {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
        </button>

        <button
          className="topbar__theme topbar__logout"
          onClick={deconnexion}
          aria-label="Se déconnecter"
          title="Se déconnecter"
        >
          <LogOut size={16} />
        </button>
      </div>
    </header>
  );
}