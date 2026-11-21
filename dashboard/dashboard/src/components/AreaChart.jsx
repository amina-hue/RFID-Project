const W = 600;
const H = 200;
const PAD = 10;

export default function AreaChart({ valeurs, heureDebut = 6 }) {
  const max = Math.max(...valeurs);

  const x = (i) => PAD + (i * (W - 2 * PAD)) / (valeurs.length - 1);
  const y = (v) => H - PAD - (v / max) * (H - 2 * PAD);

  const points = valeurs.map((v, i) => `${x(i)},${y(v)}`).join(" ");
  const aire = `${x(0)},${H} ${points} ${x(valeurs.length - 1)},${H}`;

  const etiquettes = valeurs
    .map((_, i) => i)
    .filter((i) => i % 3 === 0)
    .map((i) => String((heureDebut + i) % 24).padStart(2, "0") + " h");

  return (
    <div className="area">
      <svg viewBox={`0 0 ${W} ${H}`} className="area__svg">
        {[1, 2, 3].map((k) => (
          <line key={k} className="area__grid" x1="0" x2={W} y1={(H * k) / 4} y2={(H * k) / 4} />
        ))}
        <polygon className="area__fill" points={aire} />
        <polyline className="area__line" points={points} />
        {valeurs.map((v, i) => (
          <circle key={i} className="area__dot" cx={x(i)} cy={y(v)} r="3.5" />
        ))}
      </svg>

      <div className="area__labels">
        {etiquettes.map((l) => <span key={l}>{l}</span>)}
      </div>
    </div>
  );
}