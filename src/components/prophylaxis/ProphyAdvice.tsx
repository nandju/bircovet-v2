import { adviceLines } from "@/lib/prophyGuide";

/** Conseils imprimés en bas de la fiche : ceux du modèle, sinon ceux de l'espèce. */
export default function ProphyAdvice({ species, advice }: { species: string; advice?: string }) {
  const lines = adviceLines(species, advice);
  if (!lines.length) return null;
  return (
    <section className="break-inside-avoid rounded-xl border border-gray-300 px-3 py-2 text-[11px] text-gray-900" data-testid="prophy-advice">
      <p className="font-bold">Conseils</p>
      <ul className="mt-1 list-disc space-y-0.5 ps-4">{lines.map((x) => <li key={x}>{x}</li>)}</ul>
    </section>
  );
}
