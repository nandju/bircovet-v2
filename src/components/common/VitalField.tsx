"use client";

/**
 * Saisie d'une constante (température, fréquence cardiaque, respiratoire) avec la lecture immédiate
 * par rapport à la norme de l'espèce : normal, hypothermie, hyperthermie, bradycardie, tachycardie, bradypnée, tachypnée.
 */
import { NumberField } from "@/components/form/Field";
import { useDemo } from "@/context/DemoStoreContext";
import { normText, vitalFlags, vitalNorm, type VitalNorm } from "@/lib/vitals";
import { cn } from "@/utils";

type Field = "temperature" | "heartRate" | "respRate";

const LABELS: Record<Field, { label: string; suffix: string; step?: number }> = {
  temperature: { label: "Température", suffix: "°C", step: 0.1 },
  heartRate: { label: "Fréq. cardiaque", suffix: "bpm" },
  respRate: { label: "Fréq. respiratoire", suffix: "mvt/min" },
};

const range = (n: VitalNorm, f: Field) => (f === "temperature" ? `${n.tMin}–${n.tMax} °C` : f === "heartRate" ? `${n.hrMin}–${n.hrMax}` : `${n.rrMin}–${n.rrMax}`);

/** Norme de l'espèce de l'animal, avec les réglages de la clinique et l'âge. */
export function useVitalNorm(species?: string, birthDate?: string) {
  const { db, today } = useDemo();
  const ageMonths = birthDate ? (new Date(today).getTime() - new Date(birthDate).getTime()) / (30.44 * 864e5) : undefined;
  return vitalNorm(species, { overrides: db.settings.vitalNorms, ageMonths });
}

export default function VitalField({ field, value, onChange, norm, label }: { field: Field; value: number | undefined; onChange: (v: number | undefined) => void; norm: ReturnType<typeof vitalNorm>; label?: string }) {
  const L = LABELS[field];
  const v = value !== undefined && Number.isFinite(value) ? value : undefined;
  const flag = v !== undefined ? vitalFlags({ [field]: v }, norm).find((f) => f.field === field) : undefined;
  return (
    <div>
      <NumberField label={label ?? L.label} suffix={L.suffix} value={v ?? NaN} onChange={(x) => onChange(Number.isFinite(x) ? x : undefined)} step={L.step} min={0} />
      {norm && (
        <p className={cn("mt-1 text-[11px] font-medium", !v ? "text-gray-400" : flag ? (flag.severe ? "text-error-600 dark:text-error-400" : "text-warning-700 dark:text-warning-400") : "text-success-700 dark:text-success-400")} aria-live="polite">
          {v === undefined ? `Norme ${norm.species.toLowerCase()}${norm.young ? " (jeune)" : ""} : ${range(norm, field)}` : flag ? `${flag.severe ? "⚠ " : ""}${flag.label} — norme ${range(norm, field)}` : `Normal (${range(norm, field)})`}
        </p>
      )}
    </div>
  );
}

/** Résumé des écarts pour toutes les constantes saisies. */
export function VitalSummary({ values, norm }: { values: { temperature?: number; heartRate?: number; respRate?: number }; norm: ReturnType<typeof vitalNorm> }) {
  if (!norm) return <p className="text-[11px] text-gray-500">Pas de norme enregistrée pour cette espèce : ajoutez-la dans Normes des constantes.</p>;
  const flags = vitalFlags(values, norm);
  if (!flags.length) return null;
  return (
    <p className={cn("rounded-lg px-3 py-2 text-theme-xs font-medium", flags.some((f) => f.severe) ? "bg-error-50 text-error-700 dark:bg-error-500/10 dark:text-error-300" : "bg-warning-50 text-warning-800 dark:bg-warning-500/10 dark:text-warning-300")}>
      {flags.map((f) => f.label).join(" · ")} <span className="font-normal opacity-80">(norme {norm.species.toLowerCase()} : {normText(norm)})</span>
    </p>
  );
}
