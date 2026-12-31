"use client";

import { waterDoses, waterRule } from "@/lib/pharma/waterDose";
import WaterQuick from "./WaterQuick";
import DecimalInput from "@/components/form/input/DecimalInput";
import { useDemo } from "@/context/DemoStoreContext";
import { instantDoses, type InstantDose } from "@/lib/pharma/instantDose";
import type { DemoDB } from "@/lib/types";
import { useState } from "react";
import PurposeChip from "./PurposeChip";

const box = "h-10 w-24 rounded-lg border border-gray-300 bg-white px-2 text-gray-900 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

export const lastWeight = (db: DemoDB, patientId?: string) => {
  const pt = db.patients.find((x) => x.id === patientId);
  return pt ? [...pt.vitals].sort((a, b) => b.date.localeCompare(a.date)).find((v) => v.weightKg)?.weightKg : undefined;
};

/** Dose calculée sur place, sous le produit choisi : le poids, puis un toucher pour la reporter. */
export default function DoseQuick({ productId, patientId, species, kg, onKg, onApply, heads, action = "Prendre" }: { productId?: string; patientId?: string; species?: string; /** Poids tenu par l'écran (partagé entre plusieurs produits). */ kg?: number; onKg?: (kg: number) => void; /** Effectif, pour estimer l'eau bue. */ heads?: number; onApply: (d: InstantDose) => void; action?: string }) {
  const { db } = useDemo();
  const [own, setOwn] = useState<number>();
  const [hand, setHand] = useState(false);
  const [rate, setRate] = useState({ qty: NaN, unit: "mL", litres: 1 });
  const p = db.products.find((x) => x.id === productId);
  if (!p || (p.nutrition && !p.composition?.length && !p.labelDoses?.length)) return null;
  const pt = db.patients.find((x) => x.id === patientId);
  const weight = (onKg ? kg : own) ?? lastWeight(db, patientId);
  const r = instantDoses(db, p, species ?? pt?.species, weight);
  const water = r.blocked ? [] : waterDoses(db, p, species ?? pt?.species);
  // À la ferme, sans dose d'eau sur la fiche : le vétérinaire l'écrit lui-même.
  const byHand = !r.blocked && !water.length && heads !== undefined && (
    <div className="sm:col-span-2">
      <label className="flex min-h-10 w-fit items-center gap-2 text-sm"><input type="checkbox" className="size-5 accent-brand-500" checked={hand} onChange={(e) => setHand(e.target.checked)} />À mettre dans l&apos;eau de boisson</label>
      {hand && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <DecimalInput aria-label="Quantité de produit" min={0} step="any" inputMode="decimal" value={Number.isFinite(rate.qty) ? rate.qty : ""} onChange={(e) => setRate({ ...rate, qty: e.target.value === "" ? NaN : Number(e.target.value) })} className={box} />
            <select aria-label="Unité du produit" value={rate.unit} onChange={(e) => setRate({ ...rate, unit: e.target.value })} className={box}>{["mL", "g", "sachet"].map((u) => <option key={u}>{u}</option>)}</select>
            <span>pour</span>
            <DecimalInput aria-label="Litres d'eau pour cette quantité" min={0} step="any" inputMode="decimal" value={Number.isFinite(rate.litres) ? rate.litres : ""} onChange={(e) => setRate({ ...rate, litres: e.target.value === "" ? NaN : Number(e.target.value) })} className={box} />
            <span>L d&apos;eau</span>
          </div>
          {rate.qty > 0 && rate.litres > 0 && <WaterQuick product={p} doses={[{ perL: rate.qty / rate.litres, unit: rate.unit, real: true, rule: waterRule(rate.qty, rate.unit, rate.litres), detail: "Dose écrite par vous, d'après la notice", warnings: p.routes?.length && !p.routes.some((x) => /\bPO\b|eau|orale/i.test(x)) ? [`Voie écrite sur la fiche : ${p.routes.join(", ")}. Vérifiez que ce produit va dans l'eau.`] : [], sure: true }]} species={species ?? pt?.species} heads={heads} onApply={onApply} action={action} />}
        </div>
      )}
    </div>
  );
  // Produit dosé seulement par litre d'eau : le poids ne sert à rien.
  if (water.length && !p.labelDoses?.some((d) => d.perKg > 0 && !d.perWater) && !r.list.length) return <WaterQuick product={p} doses={water} species={species ?? pt?.species} heads={heads} onApply={onApply} action={action} />;
  return (<>
    {water.length > 0 && <WaterQuick product={p} doses={water} species={species ?? pt?.species} heads={heads} onApply={onApply} action={action} />}
    <div data-testid="dose-quick" className="space-y-2 rounded-xl bg-brand-25 p-3 text-theme-sm text-brand-800 sm:col-span-2 dark:bg-brand-500/10 dark:text-brand-300">
      {r.blocked ? <p role="alert" className="font-medium text-error-700 dark:text-error-300">{r.blocked}</p> : (
        <label className="flex items-center gap-2">
          <span className="font-medium">Dose pour</span>
          <DecimalInput aria-label="Poids en kg" min={0} step="any" inputMode="decimal" value={weight !== undefined && Number.isFinite(weight) ? weight : ""} onChange={(e) => (onKg ?? setOwn)(e.target.value === "" ? NaN : Number(e.target.value))} className="h-10 w-20 rounded-lg border border-gray-300 bg-white px-2 text-sm text-gray-900 dark:border-gray-700 dark:bg-gray-900 dark:text-white" />
          <span>kg</span>
        </label>
      )}
      {r.list.map((d, i) => (
        <div key={i} className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <div className="min-w-0 flex-1 basis-52">
            <p><PurposeChip purpose={d.purpose} sure={d.sure} /> <strong>{d.text}</strong>{d.route ? `, ${d.route}` : ""}{d.frequency ? `, ${d.frequency}` : ""}{d.duration ? `, ${d.duration}` : ""}</p>
            <p className="text-theme-xs opacity-80">{d.detail}</p>
            {d.warnings.map((w) => <p key={w} className="text-theme-xs text-warning-800 dark:text-warning-300">{w}</p>)}
          </div>
          <button type="button" onClick={() => onApply(d)} className="min-h-10 rounded-lg border border-brand-300 bg-white px-3 font-medium text-brand-800 hover:bg-brand-50 dark:bg-transparent dark:text-brand-300">{action} {d.text}</button>
        </div>
      ))}
      {r.why && <p className="text-theme-xs">{r.why}</p>}
    </div>
    {byHand}
  </>
  );
}
