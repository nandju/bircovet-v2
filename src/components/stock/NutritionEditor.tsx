"use client";

import { fmtNum, NUTRIENTS, unitOf } from "@/lib/nutrition";
import type { NutrientKey, ProductNutrition } from "@/lib/types";
import { cn } from "@/utils";
import { useState } from "react";
import DecimalInput from "@/components/form/input/DecimalInput";

const ctl = "h-10 w-full rounded-lg border border-gray-300 bg-transparent px-2.5 text-sm text-gray-800 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

/** Saisie de la composition analytique telle qu'imprimée sur l'étiquette. */
export default function NutritionEditor({ value, onChange, defaultOpen }: { value?: ProductNutrition; onChange: (v?: ProductNutrition) => void; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(!!value || !!defaultOpen);
  const [more, setMore] = useState(() => NUTRIENTS.some((n) => !n.main && value?.values[n.key] !== undefined));
  const v: ProductNutrition = value ?? { per: "kg", values: {} };
  const setVal = (k: NutrientKey, raw: string) => {
    const values = { ...v.values };
    const n = Number(raw.replace(",", "."));
    if (raw.trim() === "" || !Number.isFinite(n)) delete values[k];
    else values[k] = n;
    const next = { ...v, values };
    onChange(Object.keys(values).length || next.packSize ? next : undefined);
  };
  const shown = NUTRIENTS.filter((n) => n.main || more);
  const count = Object.keys(v.values).length;
  return (
    <section className="mt-5 rounded-2xl border border-gray-200 p-3 dark:border-gray-700">
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center justify-between text-start" aria-expanded={open}>
        <span>
          <span className="block text-sm font-semibold text-gray-700 dark:text-gray-300">Composition analytique</span>
          <span className="text-theme-xs text-gray-500">Aliments, prémix, vitamines, minéraux : recopiez l&apos;étiquette pour retrouver le produit par sa composition{count ? ` · ${count} valeur(s)` : ""}</span>
        </span>
        <span className="text-gray-400">{open ? "▲" : "▼"}</span>
      </button>
      {open && (
        <div className="mt-3 space-y-3">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <label className="text-[11px] font-medium text-gray-500">
              Valeurs données pour
              <select className={cn(ctl, "mt-1")} value={v.per} onChange={(e) => onChange({ ...v, per: e.target.value as "kg" | "L" })}>
                <option value="kg">1 kg de produit</option>
                <option value="L">1 litre de produit</option>
              </select>
            </label>
            <label className="text-[11px] font-medium text-gray-500">
              Contenu d&apos;une unité vendue ({v.per})
              <DecimalInput className={cn(ctl, "mt-1")} min={0} step="any" inputMode="decimal" placeholder={v.per === "kg" ? "Ex. 15 pour un sac de 15 kg" : "Ex. 1"} value={v.packSize ?? ""} onChange={(e) => onChange({ ...v, packSize: e.target.value === "" ? undefined : Number(e.target.value) })} />
            </label>
          </div>
          {[...new Set(shown.map((n) => n.group))].map((g) => (
            <div key={g}>
              <p className="mb-1 text-theme-xs font-semibold text-gray-600 dark:text-gray-400">{g === "Oligo-éléments" ? "Oligo-éléments (additifs nutritionnels)" : g}</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {shown.filter((n) => n.group === g).map((n) => (
                  <label key={n.key} className="text-[11px] font-medium text-gray-500">
                    {n.label} <span className="font-normal">({unitOf(n.key, v.per)})</span>
                    <DecimalInput className={cn(ctl, "mt-1")} min={0} step="any" inputMode="decimal" value={v.values[n.key] ?? ""} onChange={(e) => setVal(n.key, e.target.value)} />
                  </label>
                ))}
              </div>
            </div>
          ))}
          <button type="button" className="text-theme-xs font-medium text-brand-600 underline" onClick={() => setMore(!more)}>
            {more ? "Moins de nutriments" : "Plus de nutriments (humidité, magnésium, potassium, oméga 3 et 6, fer, zinc, cuivre, manganèse, iode, sélénium, cobalt, vitamines B, K3, C, taurine…)"}
          </button>
          <p className="text-[11px] text-gray-500">Vitamines et oligo-éléments en UI ou mg par {v.per} de produit, comme dans les « additifs nutritionnels » de l&apos;étiquette. Les pourcentages sont exprimés sur le produit brut.</p>
        </div>
      )}
    </section>
  );
}

/** Tableau de composition (fiche article). */
export function NutritionTable({ n }: { n: ProductNutrition }) {
  const rows = NUTRIENTS.filter((d) => n.values[d.key] !== undefined);
  if (!rows.length) return null;
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-theme-sm sm:grid-cols-3">
      {rows.map((d) => (
        <div key={d.key} className="flex items-baseline justify-between gap-2 border-b border-gray-100 py-1 dark:border-gray-800">
          <dt className="text-gray-500">{d.label}</dt>
          <dd className="tabular-nums font-medium text-gray-800 dark:text-white/90">{fmtNum(n.values[d.key]!)} {unitOf(d.key, n.per)}</dd>
        </div>
      ))}
    </dl>
  );
}
