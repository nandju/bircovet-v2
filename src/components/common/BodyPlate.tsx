import { plateEye, plateShapes, type PlateSpecies } from "@/lib/bodyPlates";

/** Dessins originaux de Cliva : même trait et mêmes couleurs pour toutes les espèces (classes `nec-*`). */
export function BodyPlate({ species, level }: { species: PlateSpecies; level: number }) {
  const shapes = plateShapes(species, (level - 2) / 2);
  const eye = plateEye(species);
  return (
    <svg aria-hidden="true" className="nec-art" viewBox="8 -10 176 136">
      {shapes.filter((s) => s.kind === "far").map((s, i) => <path key={i} className="nec-far" d={s.d} />)}
      {/* Contour commun d'abord, remplissages ensuite : les membres se fondent dans le corps. */}
      {shapes.filter((s) => s.kind === "body").map((s, i) => <path key={i} className="nec-outline" d={s.d} />)}
      {shapes.filter((s) => s.kind !== "far").map((s, i) => <path key={i} className={`nec-${s.kind}`} d={s.d} />)}
      <circle className="nec-dark" cx={eye[0]} cy={eye[1]} r="1.7" />
    </svg>
  );
}

/** Vue de dessus : une moitié dessinée, l'autre en miroir. */
export function BodyTop({ species, level: i }: { species: PlateSpecies; level: number }) {
  const horse = species === "cheval", pig = species === "porc", rabbit = species === "lapin", cow = species === "bovin", cat = species === "chat", goat = species === "chevre";
  const w = [9, 13, 17, 23, 29][i] + (pig || cow ? 3 : 0), r = 15 + i * 2 + (pig ? 2 : 0), hip = 13 + i * 2 + (rabbit || horse ? 3 : 0);
  const y = horse ? 48 : 37;
  const flank = `M0 25 L7 25 Q7 ${y - 6} ${r - 3} ${y} C${r + 8} ${y + 16} ${w} 66 ${w} 73 Q${hip + 2} 78 ${hip} 89 Q${hip - 2} 102 0 100`;
  const ear = rabbit ? "M4 14Q19 -16 12 20Z" : cat || horse ? "M5 13L14 7 11 22Z" : pig ? "M8 15L19 13 12 26Z" : cow || goat ? "M9 17Q26 12 12 24Z" : "M8 15Q25 12 15 31L10 24Z";
  const head = horse || cow ? "M0 6L5 6Q14 21 7 26L0 28" : "M0 12Q12 11 11 22Q10 29 0 29";
  const tail = pig ? "M0 99q-7 10 1 9t-1-6" : cat ? "M0 99Q25 118 30 96" : horse ? "M0 98l-4 15 6-3 1-12" : "M0 98q1 8 4 12";
  return (
    <svg aria-hidden="true" className="nec-art nec-top" viewBox="-40 -4 80 122">
      {!rabbit && <path className="nec-tail" d={tail} />}
      {rabbit && <circle className="nec-far" cx="0" cy="103" r="5" />}
      {[1, -1].map((d) => (
        <g key={d} transform={`scale(${d} 1)`}>
          <path className="nec-ear" d={ear} />
          {goat && <path className="nec-tail" d="M4 13Q8 4 15 -1" />}
          <path className="nec-half" d={flank} />
          <path className="nec-half" d={head} />
          {pig && <path className="nec-line" d="M0 9Q9 9 6 14H0" />}
          {i < 2 && <g>{i === 0 && <path className="nec-bone" d="M3 82L10 79 12 86" />}{[0, 5, 10].map((a) => <path key={a} className="nec-bone" transform={`translate(0 ${y + 6 + a})`} d="M3 0Q9 1 12 5" />)}</g>}
          {i >= 3 && <path className="nec-fat" d={`M${w - 5} 63 q2 9 -2 14`} />}
        </g>
      ))}
      {i < 2 && <path className="nec-bone" d="M0 40V94" />}
    </svg>
  );
}
