"use client";

import { PURPOSES, purposeLabel } from "@/lib/pharma/purpose";
import type { DosePurpose } from "@/lib/types";
import { cn } from "@/utils";

const TONE: Record<DosePurpose, string> = {
  traitement: "border-orange-200 bg-orange-50 text-orange-800 dark:border-orange-500/30 dark:bg-orange-500/15 dark:text-orange-300",
  prevention: "border-success-200 bg-success-50 text-success-800 dark:border-success-500/30 dark:bg-success-500/15 dark:text-success-300",
  les_deux: "border-blue-light-200 bg-blue-light-50 text-blue-light-800 dark:border-blue-light-500/30 dark:bg-blue-light-500/15 dark:text-blue-light-300",
};

/** v131 : étiquette Préventif / Curatif d'une posologie. Rien si l'usage n'est pas précisé. */
export default function PurposeChip({ purpose, sure = true, className }: { purpose?: DosePurpose; sure?: boolean; className?: string }) {
  if (!purpose) return null;
  return <span className={cn("inline-flex shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold", TONE[purpose], !sure && "border-dashed", className)}>{purposeLabel(purpose)}{sure ? "" : " · à valider"}</span>;
}

/** Choix de l'usage. Un second clic retire l'étiquette. */
export function PurposePicker({ value, onChange, label = "Usage", withBoth = false }: { value?: DosePurpose; onChange: (p?: DosePurpose) => void; label?: string; withBoth?: boolean }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-1.5">
      <span className="text-theme-xs font-medium text-gray-600 dark:text-gray-400">{label}</span>
      {PURPOSES.filter((x) => withBoth || x.value !== "les_deux").map((x) => (
        <button key={x.value} type="button" aria-pressed={value === x.value} onClick={() => onChange(value === x.value ? undefined : x.value)} className={cn("min-h-8 rounded-full border px-3 text-theme-xs font-medium", value === x.value ? TONE[x.value] : "border-gray-200 text-gray-600 dark:border-gray-700 dark:text-gray-400")}>{x.label}</button>
      ))}
    </div>
  );
}
