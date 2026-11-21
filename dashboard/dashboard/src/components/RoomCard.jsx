import { DoorOpen, Users, Clock } from "lucide-react";

const STATUTS = {
  libre:     { label: "Libre",         icone: "green",  etiquette: "ok" },
  occupee:   { label: "Occupée",       icone: "orange", etiquette: "ko" },
  ouverte:   { label: "Porte ouverte", icone: "blue",   etiquette: "ko" },
  horsligne: { label: "Hors ligne",    icone: "grey",   etiquette: "off" },
};

function dernierAcces(min) {
  return min === 0 ? "À l'instant" : `Il y a ${min} min`;
}

export default function RoomCard({ id, presents, capacite, statut, dernierAccesMin }) {
  const { label, icone, etiquette } = STATUTS[statut];
  const pct = Math.round((presents / capacite) * 100);

  return (
    <div className={"room" + (statut === "horsligne" ? " room--off" : "")}>
      <div className="room__top">
        <span className={"room__icon room__icon--" + icone}>
          <DoorOpen size={18} />
        </span>
        <span className={"room__tag room__tag--" + etiquette}>{label}</span>
      </div>

      <h3 className="room__name">{id}</h3>

      <div className="room__people">
        <span><Users size={14} /> {presents} / {capacite} personnes</span>
        <span>{pct} %</span>
      </div>

      <div className="room__bar">
        <div className="room__fill" style={{ width: pct + "%" }} />
      </div>

      <div className="room__last">
        <Clock size={13} /> Dernier accès : {dernierAcces(dernierAccesMin)}
      </div>
    </div>
  );
}