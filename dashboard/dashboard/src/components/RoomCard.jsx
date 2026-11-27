import { DoorOpen, Clock } from "lucide-react";

const STATUTS = {
  libre:   { label: "Libre",   icone: "green",  etiquette: "ok" },
  occupee: { label: "Occupée", icone: "orange", etiquette: "ko" },
};

export default function RoomCard({ id, statut, dernierAcces }) {
  const { label, icone, etiquette } = STATUTS[statut];
  return (
    <div className="room">
      <div className="room__top">
        <span className={"room__icon room__icon--" + icone}>
          <DoorOpen size={18} />
        </span>
        <span className={"room__tag room__tag--" + etiquette}>{label}</span>
      </div>
      <h3 className="room__name">{id}</h3>
      <div className="room__last">
        <Clock size={13} /> Dernier accès : {dernierAcces}
      </div>
    </div>
  );
}