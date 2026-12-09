import { NavLink, useLocation } from "react-router-dom";
import {
  LayoutGrid,
  FileText,
  BarChart3,
  UserSquare2,
  DoorOpen,
  ShieldCheck,
  KeyRound,
} from "lucide-react";

const NAV_ITEMS = [
  { to: "/", label: "Vue d’ensemble", icon: LayoutGrid, end: true },
  { to: "/journal", label: "Journal", icon: FileText },
  { to: "/statistiques", label: "Statistiques", icon: BarChart3 },
  { to: "/utilisateurs", label: "Utilisateurs et badges", icon: UserSquare2 },
  { to: "/salles", label: "Salles et autorisations", icon: DoorOpen },
  { to: "/comptes", label: "Comptes de connexion", icon: KeyRound },
];
const NAV_PROF = [
  { to: "/prof", label: "Journal", icon: FileText },
];
export default function Sidebar() {
  const { pathname } = useLocation();
  const items = pathname.startsWith("/prof") ? NAV_PROF : NAV_ITEMS;
  return (
    <aside className="sidebar">
      <div className="sidebar__brand">
        <div className="sidebar__logo">
          <ShieldCheck size={20} />
        </div>
        <div>
          <div className="sidebar__name">UniAccess</div>
          <div className="sidebar__tag">CONTRÔLE RFID</div>
        </div>
      </div>

      <nav className="sidebar__nav">
        {items.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            title={label}
            className={({ isActive }) =>
              "sidebar__link" + (isActive ? " is-active" : "")
            }
          >
            <Icon size={16} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="sidebar__footer">
        <div className="sidebar__campus">
          <div className="sidebar__campus-logo">UAM</div>
          <div>
            <div className="sidebar__campus-name">Université Abderrahmane Mira</div>
            <div className="sidebar__campus-sub">Faculté d’informatique</div>
          </div>
        </div>
        <div className="sidebar__version">Version 2.4.0</div>
      </div>
    </aside>
  );
}