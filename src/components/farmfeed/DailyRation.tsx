"use client";

import ComponentCard from "@/components/common/ComponentCard";
import { FormGrid, NumberField, SelectField } from "@/components/form/Field";
import { WATER_GUIDE, WATER_SOURCE } from "@/lib/feedTables";
import { useState } from "react";
import { n1, RationActions } from "./common";

const SPLITS: Record<string, { names: string[]; pct: number[] }> = {
  "1": { names: ["Matin"], pct: [100] },
  "2": { names: ["Matin", "Soir"], pct: [50, 50] },
  "2b": { names: ["Matin", "Soir"], pct: [40, 60] },
  "3": { names: ["Matin", "Midi", "Soir"], pct: [35, 25, 40] },
};

/** Ration du jour pour un lot : quantité par repas (matin, soir…) et eau recommandée pour l'effectif. */
export default function DailyRation() {
  const [cat, setCat] = useState(0);
  const [count, setCount] = useState(100);
  const [perHead, setPerHead] = useState(NaN);
  const [feedName, setFeedName] = useState("Aliment");
  const [split, setSplit] = useState("2");
  const g = WATER_GUIDE[cat];
  const per1000 = !!g.per;
  const wMin = per1000 ? (g.min * count) / 1000 : g.min * count;
  const wMax = per1000 ? (g.max * count) / 1000 : g.max * count;
  const total = Number.isFinite(perHead) ? perHead * count : NaN;
  const s = SPLITS[split];
  const text = [
    `Ration du jour : ${g.species.toLowerCase()}, ${g.category.toLowerCase()} · ${count} tête(s)`,
    ...(Number.isFinite(total) ? s.names.map((nm, i) => `• ${nm} : ${n1((total * s.pct[i]) / 100, 1)} kg de ${feedName.toLowerCase()}`) : []),
    `Eau propre : prévoir ${n1(wMin, 0)} à ${n1(wMax, 0)} litres par jour pour le lot, davantage par forte chaleur.`,
    "Notez chaque jour l'aliment et l'eau consommés : une baisse brutale est souvent le premier signe d'un problème.",
  ].join("\n");
  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
      <ComponentCard collapsible="open" foldKey="daily-ration" title="Lot à nourrir" desc="La quantité par tête vient de la formule, de l'étiquette ou du plan d'élevage : Cliva la répartit dans la journée et calcule l'eau." className="xl:col-span-2">
        <FormGrid>
          <SelectField label="Espèce et catégorie" value={String(cat)} onChange={(x) => setCat(Number(x))} options={WATER_GUIDE.map((x, i) => ({ value: String(i), label: `${x.species} · ${x.category}` }))} className="sm:col-span-2" />
          <NumberField label="Effectif" suffix="têtes" value={count} onChange={setCount} min={1} />
          <NumberField label="Aliment par tête et par jour" suffix="kg" value={perHead} onChange={setPerHead} min={0} step={0.01} />
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">Nom de l&apos;aliment</span>
            <input className="h-11 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700" value={feedName} onChange={(e) => setFeedName(e.target.value)} />
          </label>
          <SelectField label="Répartition" value={split} onChange={setSplit} options={[{ value: "1", label: "1 repas" }, { value: "2", label: "2 repas égaux" }, { value: "2b", label: "2 repas, plus le soir (chaleur)" }, { value: "3", label: "3 repas" }]} />
        </FormGrid>
      </ComponentCard>
      <div className="space-y-4 xl:col-span-3">
        <ComponentCard collapsible="open" foldKey="daily-plan" title="Plan de la journée">
          <div data-testid="daily-plan" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {s.names.map((nm, i) => (
              <div key={nm} className="rounded-xl bg-gray-50 p-3 dark:bg-white/3">
                <p className="text-theme-xs text-gray-500">{nm} · {s.pct[i]} %</p>
                <p className="text-xl font-semibold text-gray-900 tabular-nums dark:text-white">{Number.isFinite(total) ? `${n1((total * s.pct[i]) / 100, 1)} kg` : "—"}</p>
              </div>
            ))}
          </div>
          <div className="mt-3 rounded-xl bg-blue-light-50 p-3 dark:bg-blue-light-500/10">
            <p className="text-theme-xs text-blue-light-700 dark:text-blue-light-300">Eau recommandée pour le lot</p>
            <p data-testid="daily-water" className="text-2xl font-semibold text-blue-light-800 tabular-nums dark:text-blue-light-200">{n1(wMin, 0)} à {n1(wMax, 0)} L/jour</p>
            <p className="text-theme-xs text-blue-light-700 dark:text-blue-light-300">Repère : {g.min === g.max ? n1(g.min) : `${n1(g.min)} à ${n1(g.max)}`} L par jour {g.per ?? "par animal"}.</p>
          </div>
          <p className="mt-2 text-[11px] text-gray-500">Eau : <a className="text-brand-600 hover:underline" href={WATER_SOURCE.url} target="_blank" rel="noopener noreferrer">{WATER_SOURCE.label} ↗</a>. Climat chaud : les besoins augmentent. Répartition des repas : proposition de Cliva, à adapter. À valider.</p>
        </ComponentCard>
        <RationActions text={text} build={() => ({ kind: "journaliere", target: `${g.species}, ${g.category}, ${count} têtes`, unit: "kg/j", items: Number.isFinite(total) ? [{ name: feedName, qty: total }] : [], summary: text })} />
      </div>
    </div>
  );
}
