"use client";

/**
 * v103 : le poids par les mensurations, dans les constantes. Une seule saisie : les mesures prises ici donnent le poids
 * de la consultation (bouton « Utiliser »), sans le noter deux fois. NAC : poids en grammes et longueurs selon l'espèce ;
 * gros animaux (cheval, âne, bovins, porcs, petits ruminants) : tour de poitrine et longueur.
 */
import { estimateWeight, hasBarymetry } from "@/lib/barymetry";
import RuminantWeight from "@/components/common/RuminantWeight";
import { ruminantGroup, stateOfCondition, type WeightBasis } from "@/lib/breedWeight";
import type { Condition } from "@/lib/condition";
import { nacKind, TORTOISE_CI_SOURCE, tortoiseCondition } from "@/lib/nacGuide";
import type { Patient } from "@/lib/types";

const inp = "h-9 w-24 rounded-lg border border-gray-300 bg-transparent px-2 text-sm tabular-nums dark:border-gray-700";

export default function WeightByMeasures({ patient, measures, weightKg, weightMethod, basis, condition, onChange }: { basis?: WeightBasis; condition?: Condition; patient?: Patient; measures?: Record<string, number>; weightKg?: number; weightMethod?: string; onChange: (p: { measures?: Record<string, number>; weightKg?: number; weightMethod?: string; weightBasis?: WeightBasis }) => void }) {
  if (!patient) return null;
  const kind = nacKind(patient.nacKind);
  const sp = `${patient.species} ${patient.breed ?? ""}`;
  const big = hasBarymetry(sp);
  if (!kind?.measures && !big) return null;
  const m = measures ?? {};
  const setM = (key: string, raw: string) => {
    const n = Number(raw.replace(",", "."));
    const next = { ...m };
    if (raw.trim() === "" || !Number.isFinite(n)) delete next[key];
    else next[key] = n;
    onChange({ measures: Object.keys(next).length ? next : undefined });
  };
  const field = (key: string, label: string, unit: string) => (
    <label key={key} className="text-theme-xs text-gray-600 dark:text-gray-400">
      {label}
      <span className="mt-1 flex items-center gap-1">
        <input inputMode="decimal" aria-label={label} defaultValue={m[key] ?? ""} onBlur={(e) => setM(key, e.target.value)} onKeyDown={(e) => e.key === "Enter" && setM(key, (e.target as HTMLInputElement).value)} className={inp} />
        <span>{unit}</span>
      </span>
    </label>
  );
  const use = (kg: number, method: string) => onChange({ weightKg: Math.round(kg * 1000) / 1000, weightMethod: method });
  const ruminant = !!ruminantGroup(patient.species);
  const estimates = big && !ruminant ? estimateWeight(sp, { chestCm: m.chest, lengthCm: m.length }) : [];
  const grams = kind?.measures && m.weight;
  const ci = kind?.key.startsWith("tortue") ? tortoiseCondition({ weight: m.weight, length: m.length, width: m.width, height: m.height }) : undefined;
  return (
    <div data-testid="weight-measures" className="mt-3 rounded-2xl border border-dashed border-gray-300 p-3 dark:border-gray-700">
      <p className="text-sm font-semibold text-gray-800 dark:text-white/90">{big ? "Poids par les mensurations" : `Mensurations · ${kind!.label.split(" (")[0]}`}</p>
      <p className="text-theme-xs text-gray-500">{big ? "Pas de bascule ? Prenez le tour de poitrine (juste derrière les épaules) et la longueur (pointe de l'épaule à la pointe de la fesse ; du coude à la pointe de la fesse pour l'âne)." : kind!.weighing}</p>
      <div className="mt-2 flex flex-wrap gap-3">
        {big ? [field("chest", "Tour de poitrine", "cm"), field("length", "Longueur du corps", "cm")] : kind!.measures!.map((x) => field(x.key, x.label, x.unit))}
      </div>
      {ruminant && <RuminantWeight species={patient.species} breed={patient.breed} sex={patient.sex} chestCm={m.chest} lengthCm={m.length} basis={basis} autoState={stateOfCondition(condition)} usedKg={weightMethod ? weightKg : undefined} onBasis={(weightBasis) => onChange({ weightBasis })} onUse={use} />}
      {big && estimates.length > 0 && (
        <ul className="mt-2 space-y-1">
          {estimates.map((e) => (
            <li key={e.method} className="flex flex-wrap items-center gap-2 text-sm">
              <span><strong className="tabular-nums">{e.kg.toLocaleString("fr-FR")} kg</strong> · {e.method}</span>
              <button type="button" className="rounded-full bg-brand-500 px-3 py-1 text-theme-xs font-medium text-white" onClick={() => use(e.kg, e.method)}>{weightKg === e.kg ? "Poids retenu" : "Utiliser ce poids"}</button>
              <span className="w-full text-[11px] text-gray-500">{e.source}. Estimation indicative, à valider : une bascule reste la référence.</span>
            </li>
          ))}
        </ul>
      )}
      {!big && grams ? (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          <span>Poids : <strong className="tabular-nums">{(m.weight! / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 3 })} kg</strong></span>
          <button type="button" className="rounded-full bg-brand-500 px-3 py-1 text-theme-xs font-medium text-white" onClick={() => use(m.weight! / 1000, "Pesé en grammes")}>{weightKg === Math.round(m.weight!) / 1000 ? "Poids retenu" : "Mettre dans le poids"}</button>
        </div>
      ) : null}
      {ci !== undefined && <p data-testid="tortoise-ci" className="mt-2 text-sm text-gray-800 dark:text-white/90">Indice de condition : <strong>{ci.toLocaleString("fr-FR")} g/cm³</strong> <span className="text-theme-xs text-gray-500">(poids ÷ longueur × largeur × hauteur ; à suivre d&apos;une visite à l&apos;autre, sans seuil universel). <a className="text-brand-600 hover:underline" href={TORTOISE_CI_SOURCE.url} target="_blank" rel="noopener noreferrer">{TORTOISE_CI_SOURCE.label} ↗</a></span></p>}
      {weightMethod && weightKg !== undefined && <p className="mt-1 text-theme-xs text-success-700 dark:text-success-400">Poids de la consultation : {weightKg.toLocaleString("fr-FR")} kg · {weightMethod}</p>}
    </div>
  );
}
