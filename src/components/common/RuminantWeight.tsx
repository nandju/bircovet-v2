"use client";

import { SelectField } from "@/components/form/Field";
import WeightRulesModal from "@/components/common/WeightRulesModal";
import { useDemo } from "@/context/DemoStoreContext";
import { BODY_STATES, type BodyState, correctKg, formulaOfBreed, formulasOf, pctText, ruminantEstimates, ruminantGroup, stateLabel, statePct, type WeightBasis } from "@/lib/breedWeight";
import { useState } from "react";

const kgText = (x: number) => `${x.toLocaleString("fr-FR")} kg`;

/** v133 : poids d'un ruminant par les mensurations. Race et état corporel sont facultatifs ; la correction d'état est toujours montrée à part. */
export default function RuminantWeight({ species, breed, sex, chestCm, lengthCm, basis, autoState, onBasis, onUse, useLabel = "Utiliser ce poids", usedKg }: {
  species: string; breed?: string; sex?: string; chestCm?: number; lengthCm?: number; basis?: WeightBasis; autoState?: BodyState;
  onBasis: (b: WeightBasis) => void; onUse: (kg: number, method: string) => void; useLabel?: string; usedKg?: number;
}) {
  const { db } = useDemo();
  const [rules, setRules] = useState(false);
  if (!ruminantGroup(species)) return null;
  const own = formulaOfBreed(species, breed), all = formulasOf(species);
  const state = basis?.state ?? autoState;
  const pct = statePct(db.settings, state);
  const list = ruminantEstimates({ species, breed, sex, formula: basis?.formula, chestCm, lengthCm });
  const button = (kg: number, method: string) => (
    <button type="button" aria-pressed={usedKg === kg} className={`min-h-9 rounded-full border px-3 text-theme-xs font-medium ${usedKg === kg ? "border-brand-500 bg-brand-500 text-white" : "border-gray-300 text-gray-800 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-white/5"}`} onClick={() => onUse(kg, method)}>{usedKg === kg ? "Poids retenu" : useLabel}</button>
  );
  return (
    <div data-testid="ruminant-weight" className="mt-3 space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField
          label="Formule de la race (facultatif)"
          value={basis?.formula ?? ""}
          onChange={(x) => onBasis({ ...basis, formula: x || undefined })}
          options={[...all.map((f) => ({ value: f.id, label: f.label })), { value: "generale", label: "Formule générale seulement" }]}
          allowEmpty
          placeholder={own ? `Selon le dossier : ${own.label}` : "Formule générale"}
          hint={!basis?.formula && !own ? (breed ? `Pas de formule publiée trouvée pour « ${breed} ». Vous pouvez essayer celle d'une race proche.` : "Race non précisée : formule générale.") : undefined}
        />
        <SelectField
          label="État corporel (facultatif)"
          value={basis?.state ?? ""}
          onChange={(x) => onBasis({ ...basis, state: (x || undefined) as BodyState | undefined })}
          options={BODY_STATES}
          allowEmpty
          placeholder={autoState ? `Selon la note : ${stateLabel(autoState)}` : "Non précisé"}
        />
      </div>
      {list.length > 0 && (
        <ul className="divide-y divide-gray-100 dark:divide-gray-800" data-testid="weight-estimate">
          {list.map((e) => (
            <li key={e.key} className="space-y-1.5 py-2.5 text-sm">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span><strong className="tabular-nums">{kgText(e.kg)}</strong> · {e.method}{e.margin ? ` · ${e.margin}` : ""}</span>
                {button(e.kg, e.method)}
              </div>
              {pct !== undefined && state && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1" data-testid="weight-corrected">
                  <span><strong className="tabular-nums">{kgText(correctKg(e.kg, pct))}</strong> · corrigé, {stateLabel(state).toLowerCase()} ({pctText(pct)})</span>
                  {button(correctKg(e.kg, pct), `${e.method}, ${stateLabel(state).toLowerCase()} ${pctText(pct)}`)}
                </div>
              )}
              {e.out && <p className="text-theme-xs font-medium text-warning-700 dark:text-warning-400">Tour de poitrine en dehors des animaux de cette étude : préférez une autre formule.</p>}
              <p className="text-theme-xs text-gray-500">{e.limit ? `${e.limit} ` : ""}{e.url ? <a href={e.url} target="_blank" rel="noopener noreferrer" className="text-brand-600 hover:underline">{e.source}</a> : e.source}</p>
            </li>
          ))}
        </ul>
      )}
      {!list.length && (chestCm || lengthCm) ? <p className="text-theme-sm text-gray-600 dark:text-gray-400">{chestCm ? "Ajoutez la longueur du corps, ou choisissez une formule de race." : "Ajoutez le tour de poitrine."}</p> : null}
      {state && state !== "normal" && pct === undefined && <p className="text-theme-sm text-gray-600 dark:text-gray-400">Aucune correction réglée pour « {stateLabel(state).toLowerCase()} » : le poids n&apos;est pas modifié.</p>}
      <p className="text-theme-xs text-gray-500">Estimation à valider : la bascule reste la référence. <button type="button" className="font-medium text-brand-600 underline" onClick={() => setRules(true)}>Corrections et vérification par vos pesées</button></p>
      {rules && <WeightRulesModal onClose={() => setRules(false)} />}
    </div>
  );
}
