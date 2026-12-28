"use client";

import AppModal from "@/components/common/AppModal";
import { CheckField, FormGrid, NumberField, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { formatXOF, normalize } from "@/lib/format";
import { analyzeFood, compositionLine, energyNeed, energyWarning, FOOD_NUTRIENTS, FOOD_STAGES, foodAdviceText, gramsFor, roundGrams } from "@/lib/petNutrition";
import type { PetFood, Product } from "@/lib/types";
import { cn } from "@/utils";
import { useEffect, useMemo, useState } from "react";
import { isDogOrCat, profileFromPatient, speciesOf } from "./patientProfile";

const f1 = (x?: number, d = 1) => (x === undefined || !Number.isFinite(x) ? "—" : x.toLocaleString("fr-FR", { maximumFractionDigits: d }));
export const FOOD_FORM_LABEL: Record<PetFood["form"], string> = { sec: "Sec (croquettes)", humide: "Humide (pâtée)", menager: "Ration ménagère" };

/** Résumé de la composition en petites étiquettes (choix rapide d'un aliment). */
export function FoodSummary({ food, className }: { food: PetFood; className?: string }) {
  const a = analyzeFood(food);
  const v = food.values;
  const chip = (l: string, x?: number, unit = "%") => (x === undefined ? null : <span key={l} className="rounded-md bg-gray-100 px-1.5 py-0.5 dark:bg-white/10">{l} <strong className="tabular-nums">{f1(x, 2)}</strong>{unit && ` ${unit}`}</span>);
  return (
    <p className={cn("flex flex-wrap gap-1 text-[11px] text-gray-600 dark:text-gray-400", className)}>
      <span className="rounded-md bg-brand-50 px-1.5 py-0.5 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300"><strong className="tabular-nums">{f1(a.kcalPer100g, 0)}</strong> kcal/100 g</span>
      {chip("Prot.", v.proteines)}
      {chip("MG", v.matieres_grasses)}
      {chip("Cell.", v.cellulose)}
      {chip("Cendres", v.cendres)}
      {chip("Hum.", v.humidite)}
      {chip("Ca", v.calcium)}
      {chip("P", v.phosphore)}
      {a.caP !== undefined && <span className="rounded-md bg-gray-100 px-1.5 py-0.5 dark:bg-white/10">Ca/P <strong className="tabular-nums">{f1(a.caP, 2)}</strong></span>}
    </p>
  );
}

/** Fiche complète d'un aliment : composition brute, sur matière sèche, par Mcal, énergie et prix. */
export function FoodDetailModal({ food, onClose, onEdit, onUse }: { food: PetFood | null; onClose: () => void; onEdit?: (f: PetFood) => void; onUse?: (f: PetFood) => void }) {
  const { db } = useDemo();
  if (!food) return null;
  const a = analyzeFood(food);
  const product: Product | undefined = food.productId ? db.products.find((p) => p.id === food.productId) : undefined;
  const stock = product ? db.lots.filter((l) => l.productId === product.id && l.status !== "perime").reduce((t, l) => t + l.qtyAvailable, 0) : undefined;
  return (
    <AppModal
      isOpen
      onClose={onClose}
      size="lg"
      title={`${food.brand} ${food.name}`.trim()}
      description={`${food.species === "chien" ? "Chien" : "Chat"} · ${FOOD_FORM_LABEL[food.form]}${food.sizes ? ` · ${food.sizes}` : ""} · ${food.stages.map((s) => FOOD_STAGES.find((x) => x.key === s)?.label).join(", ")}`}
      footer={
        <>
          <Button size="sm" variant="outline" onClick={onClose}>Fermer</Button>
          {onEdit && <Button size="sm" variant="outline" onClick={() => onEdit(food)}>Modifier</Button>}
          {onUse && <Button size="sm" onClick={() => onUse(food)}>Calculer une ration avec cet aliment</Button>}
        </>
      }
    >
      <div className="space-y-4">
        {food.example && <p className="rounded-xl bg-warning-50 p-2.5 text-theme-xs text-warning-800 dark:bg-warning-500/10 dark:text-warning-300">Exemple fourni avec Cliva : vérifiez les valeurs sur l&apos;emballage avant de conseiller cet aliment.</p>}
        {energyWarning(a) && <p role="alert" className="rounded-xl bg-warning-50 p-2.5 text-theme-xs text-warning-800 dark:bg-warning-500/10 dark:text-warning-300">{energyWarning(a)}</p>}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Box l="Énergie" v={`${f1(a.kcalPer100g, 0)} kcal/100 g`} sub={`${f1(a.me / 1000, 2)} Mcal/kg · ${a.meSource}`} strong />
          <Box l="Calcul NRC 2006" v={`${f1(a.meNrc, 0)} kcal/kg`} sub={food.knownMe ? `fabricant : ${f1(food.knownMe, 0)} kcal/kg` : "énergie non annoncée"} />
          <Box l="Glucides (ENA)" v={`${f1(a.ena, 1)} %`} sub={`${f1(a.dm.ena, 1)} % de la MS`} />
          <Box l="Prix" v={food.packKg && food.packPrice ? `${formatXOF(Math.round(food.packPrice / food.packKg))}/kg` : "—"} sub={food.packKg && food.packPrice ? `${formatXOF(food.packPrice)} les ${f1(food.packKg)} kg` : "non renseigné"} />
        </div>
        <div className="custom-scrollbar overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-theme-xs text-gray-500 dark:border-gray-800">
                <th className="py-1.5 pe-3 text-start font-medium">Constituant</th>
                <th className="py-1.5 pe-3 text-end font-medium">Étiquette (% brut)</th>
                <th className="py-1.5 pe-3 text-end font-medium">% matière sèche</th>
                <th className="py-1.5 text-end font-medium">g par Mcal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {FOOD_NUTRIENTS.filter((n) => food.values[n.key] !== undefined || n.key === "humidite").map((n) => (
                <tr key={n.key}>
                  <td className="py-1.5 pe-3">{n.label}</td>
                  <td className="py-1.5 pe-3 text-end tabular-nums">{n.key === "humidite" && a.moistureEstimated ? <span className="text-gray-500">{f1(a.moisture)} (estimée)</span> : f1(food.values[n.key], 2)}</td>
                  <td className="py-1.5 pe-3 text-end tabular-nums">{n.key === "humidite" ? "" : f1(a.dm[n.key], 2)}</td>
                  <td className="py-1.5 text-end tabular-nums">{n.key === "humidite" ? "" : f1(a.perMcal[n.key], n.key === "proteines" || n.key === "matieres_grasses" ? 0 : 2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-1 text-theme-xs text-gray-500">Ca/P {f1(a.caP, 2)} · oméga 6/oméga 3 {f1(a.w6w3, 1)} · protéines/phosphore {f1(a.rpp, 0)}</p>
        </div>
        {product && (
          <p className="text-theme-sm text-gray-700 dark:text-gray-300">
            En pharmacie : <strong>{product.name}</strong>{stock !== undefined && ` · ${f1(stock, 0)} ${product.stockUnit ?? ""} en stock`}
          </p>
        )}
        {food.note && <p className="whitespace-pre-line text-theme-sm text-gray-700 dark:text-gray-300">{food.note}</p>}
        {food.source && <p className="text-theme-xs text-gray-500">Source des valeurs : {food.source}</p>}
      </div>
    </AppModal>
  );
}

const Box = ({ l, v, sub, strong }: { l: string; v: string; sub?: string; strong?: boolean }) => (
  <div className={cn("rounded-2xl p-3", strong ? "bg-brand-500 text-white" : "bg-gray-50 dark:bg-white/3")}>
    <p className={cn("text-theme-xs", strong ? "text-white/80" : "text-gray-500")}>{l}</p>
    <p className={cn("text-base font-semibold whitespace-nowrap tabular-nums", !strong && "text-gray-900 dark:text-white")}>{v}</p>
    {sub && <p className={cn("text-[11px]", strong ? "text-white/80" : "text-gray-500")}>{sub}</p>}
  </div>
);

export interface FoodPick {
  food: PetFood;
  grams: number;
  meals: number;
  duration: string;
  /** Conseil d'usage complet (titre et texte). */
  advice: { title: string; body: string };
  /** Nombre de sacs ou de boîtes pour la durée, si elle est en jours, semaines ou mois. */
  packs?: number;
}

/** Durée en jours lue dans un texte libre (« 30 jours », « 2 semaines », « 1 mois »). */
export function durationDays(t: string): number | undefined {
  const m = normalize(t).match(/(\d+(?:[.,]\d+)?)\s*(j|jour|sem|mois)/);
  if (!m) return undefined;
  const n = Number(m[1].replace(",", "."));
  return m[2].startsWith("j") ? n : m[2].startsWith("sem") ? n * 7 : n * 30;
}

/**
 * Choisir un aliment de la base (composition résumée sous chaque nom), fixer la quantité et les conseils d'usage.
 * La quantité part de la dernière ration enregistrée pour l'animal, sinon du besoin calculé d'après sa fiche.
 */
export function FoodPickerModal({ isOpen, onClose, patientId, onPick, actionLabel = "Ajouter" }: { isOpen: boolean; onClose: () => void; patientId?: string; onPick: (p: FoodPick) => void; actionLabel?: string }) {
  const { db, today } = useDemo();
  const pt = db.patients.find((x) => x.id === patientId);
  const species = pt && isDogOrCat(pt) ? speciesOf(pt) : undefined;
  const [q, setQ] = useState("");
  const [id, setId] = useState("");
  const [grams, setGrams] = useState(NaN);
  const [meals, setMeals] = useState(2);
  const [duration, setDuration] = useState("1 mois");
  const [transition, setTransition] = useState(true);
  const [extra, setExtra] = useState("");
  const foods = useMemo(() => {
    const t = normalize(q);
    return (db.petFoods ?? []).filter((f) => f.active && (!species || f.species === species) && (!t || normalize(`${f.brand} ${f.name} ${f.sizes ?? ""}`).includes(t)));
  }, [db.petFoods, q, species]);
  const food = foods.find((f) => f.id === id) ?? (db.petFoods ?? []).find((f) => f.id === id);
  const plan = pt ? (db.nutritionPlans ?? []).find((n) => n.patientId === pt.id) : undefined;
  useEffect(() => {
    if (!isOpen) return;
    setQ("");
    setExtra("");
    setTransition(true);
    setDuration("1 mois");
    const first = plan?.foods[0]?.foodId;
    setId(first && (db.petFoods ?? []).some((f) => f.id === first && f.active) ? first : "");
    setMeals(plan?.meals ?? 2);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);
  // Quantité proposée quand l'aliment change
  useEffect(() => {
    if (!food) return;
    const fromPlan = plan?.foods.find((x) => x.foodId === food.id);
    if (fromPlan) return setGrams(roundGrams(fromPlan.grams));
    if (plan) return setGrams(roundGrams(gramsFor(plan.energy, analyzeFood(food).me)));
    if (pt && species) {
      const prof = profileFromPatient(pt, today);
      if (prof.weight > 0) return setGrams(roundGrams(gramsFor(energyNeed(prof).energy, analyzeFood(food).me)));
    }
    setGrams(NaN);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [food?.id]);
  const days = durationDays(duration);
  const packs = food && grams > 0 && days && food.packKg ? Math.ceil((grams * days) / 1000 / food.packKg) : undefined;
  const pick = () => {
    if (!food || !(grams > 0)) return;
    onPick({ food, grams, meals, duration, packs, advice: foodAdviceText({ food, grams, meals, duration, transition, extra, animal: pt?.name, from: today }) });
    onClose();
  };
  if (!isOpen) return null;
  return (
    <AppModal
      isOpen
      onClose={onClose}
      size="xl"
      title="Ajouter un aliment"
      description={pt ? `Pour ${pt.name}${plan ? ` · dernière ration : ${plan.energy} kcal par jour` : ""}` : "Choisissez l'aliment, puis la quantité et les conseils d'usage."}
      footer={
        <>
          <Button size="sm" variant="outline" onClick={onClose}>Annuler</Button>
          <Button size="sm" onClick={pick} disabled={!food || !(grams > 0)}>{actionLabel}</Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <input aria-label="Rechercher un aliment" className="mb-2 h-10 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700" placeholder="Marque, nom, gabarit…" value={q} onChange={(e) => setQ(e.target.value)} />
          {foods.length ? (
            <ul className="max-h-[50vh] space-y-2 overflow-y-auto pe-1">
              {foods.map((f) => (
                <li key={f.id}>
                  <button type="button" onClick={() => setId(f.id)} className={cn("w-full rounded-xl border p-2.5 text-start", f.id === id ? "border-brand-500 bg-brand-25 dark:bg-brand-500/10" : "border-gray-200 hover:border-gray-300 dark:border-gray-700")}>
                    <span className="block text-sm font-medium text-gray-900 dark:text-white">{f.brand} {f.name}{f.productId && <span className="ms-2 rounded-full bg-success-50 px-2 py-0.5 text-[11px] font-normal text-success-700 dark:bg-success-500/15 dark:text-success-300">en pharmacie</span>}</span>
                    <span className="mb-1 block text-theme-xs text-gray-500">{f.species === "chien" ? "Chien" : "Chat"} · {FOOD_FORM_LABEL[f.form]} · {f.stages.map((s) => FOOD_STAGES.find((x) => x.key === s)?.label.split(" (")[0]).join(", ")}</span>
                    <FoodSummary food={f} />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-gray-500">Aucun aliment {species ? `pour ${species}` : ""} dans la base. Ajoutez-en dans Alimentation chien et chat → Base des aliments.</p>
          )}
        </div>
        <div className="space-y-3 lg:col-span-2">
          {food ? (
            <>
              <p className="text-sm font-semibold text-gray-900 dark:text-white">{food.brand} {food.name}</p>
              <p className="text-theme-xs text-gray-600 dark:text-gray-400">{compositionLine(food)}</p>
              <FormGrid>
                <NumberField label="Quantité par jour" suffix="g" required value={grams} onChange={setGrams} min={1} step={5} hint={grams > 0 ? `≈ ${Math.round((grams * analyzeFood(food).me) / 1000)} kcal par jour${food.packKg ? ` · un sac de ${f1(food.packKg)} kg dure ${Math.round((food.packKg * 1000) / grams)} jours` : ""}` : "Calculez la ration ou saisissez la quantité"} />
                <SelectField label="Repas par jour" value={String(meals)} onChange={(x) => setMeals(Number(x))} options={[1, 2, 3, 4].map((n) => ({ value: String(n), label: String(n) }))} />
                <TextField label="Durée" value={duration} onChange={setDuration} placeholder="Ex. 1 mois, 30 jours, à vie" hint={packs ? `${packs} ${food.form === "humide" ? "boîte(s)" : "sac(s)"} de ${f1(food.packKg)} kg pour cette durée` : undefined} className="sm:col-span-2" />
              </FormGrid>
              <CheckField label="Ajouter la transition alimentaire sur 7 jours" checked={transition} onChange={setTransition} />
              <TextAreaField label="Conseils en plus (facultatif)" value={extra} onChange={setExtra} rows={2} placeholder="Ex. friandises à retirer de la ration, gamelle surélevée…" />
            </>
          ) : (
            <p className="text-sm text-gray-500">Choisissez un aliment dans la liste : sa composition s&apos;affiche sous son nom.</p>
          )}
        </div>
      </div>
    </AppModal>
  );
}
