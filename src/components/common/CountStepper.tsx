"use client";

/** Petit compteur − n + (1 à 50), utilisable au doigt. */
export default function CountStepper({ value, onChange, label, disabled, max = 50 }: { value: number; onChange: (n: number) => void; label: string; disabled?: boolean; max?: number }) {
  const b = "flex size-9 items-center justify-center text-lg leading-none text-gray-700 disabled:opacity-30 dark:text-gray-300";
  return (
    <span role="group" aria-label={label} className="inline-flex h-9 items-center rounded-lg border border-gray-300 dark:border-gray-700">
      <button type="button" aria-label={`${label} : moins`} disabled={disabled || value <= 1} onClick={() => onChange(value - 1)} className={b}>−</button>
      <span className="min-w-6 text-center text-sm font-medium tabular-nums" aria-live="polite">{value}</span>
      <button type="button" aria-label={`${label} : plus`} disabled={disabled || value >= max} onClick={() => onChange(value + 1)} className={b}>+</button>
    </span>
  );
}
