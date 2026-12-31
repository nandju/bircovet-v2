import type { WaitRow } from "@/lib/waiting";
import { foodAnimal } from "@/lib/waiting";
import { cn } from "@/utils";

/** Encadré « Délais d'attente », sur papier comme à l'écran. */
export default function WaitBlock({ rows, species, className }: { rows: WaitRow[]; species?: string; className?: string }) {
  if (!rows.length) return null;
  return (
    <div data-testid="wait-block" className={cn("break-inside-avoid rounded border border-gray-800 p-2 text-[11.5px] leading-snug text-gray-900 dark:border-gray-400 dark:text-white print:border-gray-800 print:text-gray-900", className)}>
      <p className="font-bold">Délais d&apos;attente à respecter</p>
      <ul>{rows.map((r) => <li key={r.key}><strong>{r.name}</strong> : {r.text}</li>)}</ul>
      <p className="mt-0.5">{foodAnimal(species) ? "Ne pas vendre ni consommer avant la fin du délai." : "Si l'animal est destiné à la consommation : ne pas vendre ni consommer avant la fin du délai."}</p>
    </div>
  );
}
