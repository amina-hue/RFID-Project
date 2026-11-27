import { DoorOpen, ShieldAlert, Users, Smartphone } from "lucide-react";

const ICONES = {
  porte: DoorOpen,
  bouclier: ShieldAlert,
  groupe: Users,
  mobile: Smartphone,
};

export default function StatCard({ label, valeur, note, noteOk, icone, ton }) {
  const Icon = ICONES[icone];

  return (
    <div className="stat">
      <span className={"stat__icon stat__icon--" + ton}>
        <Icon size={20} />
      </span>

      <div>
        <div className="stat__label">{label}</div>
        <div className="stat__row">
          <span className="stat__value">{valeur}</span>
          <span className={"stat__note" + (noteOk ? " stat__note--ok" : "")}>
            {note}
          </span>
        </div>
      </div>
    </div>
  );
}