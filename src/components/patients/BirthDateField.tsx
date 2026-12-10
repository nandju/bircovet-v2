"use client";

import { NumberField, TextField } from "@/components/form/Field";
import { useDemo } from "@/context/DemoStoreContext";
import { BIRTH_PRECISIONS, birthDateOf, birthValueOf, type BirthValue } from "@/lib/birthInput";
import { ageFrom } from "@/lib/format";
import type { BirthPrecision } from "@/lib/types";
import { cn } from "@/utils";
import { useEffect, useState } from "react";

/**
 * Date de naissance souple : date exacte, mois et année, année seule ou âge donné par le propriétaire.
 * Renvoie la date enregistrée, sa précision et « estimée » quand le jour n'est pas connu.
 */
export default function BirthDateField({
  birthDate,
  precision,
  onChange,
  error,
  className,
}: {
  birthDate: string;
  precision?: BirthPrecision;
  onChange: (birthDate: string, precision: BirthPrecision, estimated: boolean) => void;
  error?: string;
  className?: string;
}) {
  const { today } = useDemo();
  const [v, setV] = useState<BirthValue>(() => birthValueOf(birthDate, precision, today));
  // Nouvelle fiche ouverte : reprendre la valeur enregistrée.
  useEffect(() => {
    setV(birthValueOf(birthDate, precision, today));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [precision]);
  const push = (next: BirthValue) => {
    setV(next);
    onChange(birthDateOf(next, today), next.precision, next.precision !== "jour");
  };
  const date = birthDateOf(v, today);
  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium text-gray-700 dark:text-gray-400">Naissance <span className="text-error-500">*</span></span>
        <div role="radiogroup" aria-label="Ce qui est connu de la naissance" className="flex flex-wrap gap-1">
          {BIRTH_PRECISIONS.map((p) => (
            <button
              key={p.key}
              type="button"
              role="radio"
              aria-checked={v.precision === p.key}
              onClick={() => push({ ...v, precision: p.key, value: p.key === v.precision ? v.value : "" })}
              className={cn("rounded-full border px-2.5 py-1 text-theme-xs font-medium transition", v.precision === p.key ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300" : "border-gray-200 text-gray-600 hover:border-gray-300 dark:border-gray-700 dark:text-gray-400")}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:max-w-md">
        {v.precision === "jour" && <TextField label="Date de naissance" type="date" max={today} value={v.value} onChange={(x) => push({ ...v, value: x })} error={error} className="col-span-2" />}
        {v.precision === "mois" && <TextField label="Mois et année" type="month" max={today.slice(0, 7)} value={v.value} onChange={(x) => push({ ...v, value: x })} error={error} className="col-span-2" />}
        {v.precision === "annee" && <TextField label="Année" type="number" min={1990} max={Number(today.slice(0, 4))} value={v.value} onChange={(x) => push({ ...v, value: x })} error={error} placeholder={today.slice(0, 4)} className="col-span-2" />}
        {v.precision === "age" && (
          <>
            <NumberField label="Âge : années" value={v.years ?? NaN} onChange={(x) => push({ ...v, years: Number.isFinite(x) ? x : 0 })} min={0} max={40} suffix="an(s)" error={error} />
            <NumberField label="et mois" value={v.months ?? NaN} onChange={(x) => push({ ...v, months: Number.isFinite(x) ? x : 0 })} min={0} max={11} suffix="mois" />
          </>
        )}
      </div>
      {date && (
        <p className="text-theme-xs text-gray-500">
          {v.precision === "jour" ? `Âge : ${ageFrom(date, today)}.` : `Enregistré comme environ ${ageFrom(date, today)} (date estimée ${date.split("-").reverse().join("/")}). L'anniversaire n'apparaît pas dans l'agenda tant que le jour n'est pas connu.`}
        </p>
      )}
    </div>
  );
}
