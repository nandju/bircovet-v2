"use client";

import DecimalInput from "@/components/form/input/DecimalInput";
import type { InstantDose } from "@/lib/pharma/instantDose";
import { waterApplied, waterGuide, waterPlan, waterQty, type WaterDose } from "@/lib/pharma/waterDose";
import { WATER_SOURCE } from "@/lib/feedTables";
import { daysFromDuration } from "@/lib/treatments";
import type { Product } from "@/lib/types";
import { useState } from "react";
import PurposeChip from "./PurposeChip";

const box = "h-10 w-24 rounded-lg border border-gray-300 bg-white px-2 text-gray-900 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";
const fr = (x: number) => x.toLocaleString("fr-FR", { maximumFractionDigits: 1 });

/** Produit à mettre dans l'eau : l'eau bue par jour, la durée, et la quantité de produit à verser. */
export default function WaterQuick({ product, doses, species, heads, onApply, action = "Prendre" }: { product?: Product; doses: WaterDose[]; species?: string; heads?: number; onApply?: (d: InstantDose) => void; action?: string }) {
  const [litres, setLitres] = useState<number>(NaN);
  const [typed, setDays] = useState<number>();
  const [own, setOwn] = useState<number>(NaN);
  const n = heads && heads > 0 ? heads : own, guide = waterGuide(species, n > 0 ? n : 0);
  if (!doses.length) return null;
  const val = (x?: number) => (x !== undefined && Number.isFinite(x) ? x : ""), read = (s: string) => (s === "" ? NaN : Number(s));
  return (
    <div data-testid="water-quick" className="space-y-2 rounded-xl bg-blue-light-50 p-3 text-theme-sm text-gray-900 sm:col-span-2 dark:bg-blue-light-500/10 dark:text-white/90">
      <p className="font-medium">Dans l&apos;eau de boisson</p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <label className="flex items-center gap-2">Eau à traiter par jour<DecimalInput aria-label="Eau à traiter par jour, en litres" min={0} step="any" inputMode="decimal" value={val(litres)} onChange={(e) => setLitres(read(e.target.value))} className={box} />L</label>
        <label className="flex items-center gap-2">Pendant<DecimalInput aria-label="Nombre de jours dans l'eau" min={1} step="1" inputMode="numeric" value={val(typed ?? daysFromDuration(doses[0]!.duration) ?? undefined)} onChange={(e) => setDays(Math.round(read(e.target.value)))} className={box} />jours</label>
      </div>
      {guide.length > 0 && (
        <details>
          <summary className="flex min-h-9 cursor-pointer items-center text-theme-xs font-medium text-brand-700 dark:text-brand-300">Je ne connais pas la quantité d&apos;eau</summary>
          <div className="space-y-2 pt-1">
            {!(heads && heads > 0) && <label className="flex items-center gap-2">Nombre d&apos;animaux<DecimalInput aria-label="Nombre d'animaux qui boivent" min={1} step="1" inputMode="numeric" value={val(own)} onChange={(e) => setOwn(read(e.target.value))} className={box} /></label>}
            {n > 0 && <div className="flex flex-wrap gap-2">{guide.map((g) => <button key={g.label} type="button" onClick={() => setLitres(Math.round((g.min + g.max) / 2))} className="min-h-10 rounded-lg border border-gray-300 bg-white px-3 text-start text-theme-xs hover:border-brand-500 dark:border-gray-700 dark:bg-transparent">{g.label} : {g.min === g.max ? fr(g.min) : `${fr(g.min)} à ${fr(g.max)}`} L</button>)}</div>}
            <p className="text-theme-xs text-gray-600 dark:text-gray-400">Repères par jour, à augmenter quand il fait chaud. Le relevé des abreuvoirs est plus sûr. <a href={WATER_SOURCE.url} target="_blank" rel="noreferrer" className="underline">Source</a></p>
          </div>
        </details>
      )}
      {doses.map((d, i) => {
        const days = typed ?? daysFromDuration(d.duration) ?? NaN, plan = waterPlan(product, d, litres, days);
        return (
          <div key={i} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-gray-200 pt-2 dark:border-gray-700">
            <div className="min-w-0 flex-1 basis-52">
              <p><PurposeChip purpose={d.purpose} sure={d.sure} /> <strong>{d.rule}</strong>{d.frequency ? `, ${d.frequency}` : ""}</p>
              {plan && <p data-testid="water-plan"><strong>{waterQty(plan.perDay, d.unit)}</strong> par jour{days > 1 ? <>, soit <strong>{waterQty(plan.total, d.unit)}</strong> pour {days} jours</> : ""}{plan.packs ? ` : ${plan.packs} ${plan.box}${plan.packs > 1 && !/s$/.test(plan.box) ? "s" : ""}` : ""}</p>}
              <p className="text-theme-xs opacity-80">{d.detail}</p>
              {d.warnings.map((w) => <p key={w} className="text-theme-xs text-warning-800 dark:text-warning-300">{w}</p>)}
            </div>
            {onApply && <button type="button" onClick={() => onApply(waterApplied(d, plan, litres, days))} className="min-h-10 rounded-lg border border-brand-300 bg-white px-3 font-medium text-brand-800 hover:bg-brand-50 dark:bg-transparent dark:text-brand-300">{action}</button>}
          </div>
        );
      })}
      <p className="text-theme-xs text-gray-600 dark:text-gray-400">Comptez seulement l&apos;eau où le produit est versé, et ne laissez pas d&apos;autre eau aux animaux.</p>
    </div>
  );
}
