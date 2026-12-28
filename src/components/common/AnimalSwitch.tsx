"use client";

import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { canOpenPath } from "@/layout/navigation";
import { cn } from "@/utils";

const PAIRS = { intoxications: ["/intoxications", "/exploitations/intoxications"], alimentation: ["/alimentation", "/exploitations/alimentation"] } as const;

/** Passe d'une page « compagnie » à la même page « rente » (rubrique « Toutes espèces »). Masqué si une seule est ouverte. */
export default function AnimalSwitch({ page, farm }: { page: keyof typeof PAIRS; farm: boolean }) {
  const { can } = useDemo();
  if (!PAIRS[page].every((p) => canOpenPath(can, p))) return null;
  return (
    <nav aria-label="Animaux concernés" className="inline-flex max-w-full gap-1 rounded-xl bg-gray-100 p-1 dark:bg-white/5" data-testid="animal-switch">
      {(["Animaux de compagnie", "Animaux de rente"] as const).map((l, i) => {
        const on = farm === !!i;
        return <Link key={l} href={PAIRS[page][i]!} aria-current={on ? "page" : undefined} className={cn("flex min-h-10 items-center rounded-lg px-3 text-theme-sm", on ? "bg-white font-medium text-gray-900 shadow-sm dark:bg-gray-800 dark:text-white" : "text-gray-600 dark:text-gray-400")}>{l}</Link>;
      })}
    </nav>
  );
}
