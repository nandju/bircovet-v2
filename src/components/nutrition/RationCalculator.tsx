"use client";

import AddToAgendaButton from "@/components/agenda/AddToAgendaButton";
import AppModal from "@/components/common/AppModal";
import { PrintFrame, PrintHeader } from "@/components/print/PrintSheet";
import { groupOrders } from "@/components/prescriptions/OrdersView";
import { appendToOrder, rxDrugName } from "@/lib/services/prescriptionsService";
import { useQueryParam } from "@/hooks/useQueryFlag";
import { useRouter } from "@/i18n/navigation";
import { waText } from "@/lib/humanText";
import ComponentCard from "@/components/common/ComponentCard";
import { CheckField, FormGrid, NumberField, SelectField, TextAreaField } from "@/components/form/Field";
import { BCS_OPTIONS } from "@/components/patients/PatientModals";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useToast } from "@/context/ToastContext";
import { clientName } from "@/lib/calc";
import { addDays, formatDate, formatXOF, uid } from "@/lib/format";
import { waNumber } from "@/lib/followup";
import {
  analyzeFood,
  CAT_ACTIVITY,
  CAT_BREEDS,
  checkNeed,
  DOG_ACTIVITY,
  DOG_BREEDS,
  energyNeed,
  foodAdviceText,
  gramsFor,
  leanWeight,
  mixedRation,
  nutrientNeeds,
  rationText,
  recommendedMe,
  roundGrams,
  STAGES,
  suggestFoods,
} from "@/lib/petNutrition";
import { saveNutritionPlan } from "@/lib/services/nutritionService";
import { PrescriptionModal } from "@/components/prescriptions/PrescriptionModals";
import { FoodDetailModal, FoodSummary } from "./FoodDetail";
import { durationText, FRESH_DAYS, packOptions, recommendedPack, repurchaseSentence } from "@/lib/repurchase";
import type { NutritionProfile } from "@/lib/types";
import { cn } from "@/utils";
import { useEffect, useMemo, useState } from "react";

const f1 = (x?: number, d = 1) => (x === undefined || !Number.isFinite(x) ? "—" : x.toLocaleString("fr-FR", { maximumFractionDigits: d }));
const STATUS = {
  ok: { label: "Conforme", cls: "bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-300" },
  low: { label: "Insuffisant", cls: "bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-300" },
  high: { label: "Excès", cls: "bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-300" },
  unknown: { label: "Non indiqué", cls: "bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-400" },
};

export { ageMonths, isDogOrCat, PATIENT_KEY, profileFromPatient, speciesOf } from "./patientProfile";
import { isDogOrCat, PATIENT_KEY, profileFromPatient } from "./patientProfile";

/** Calcul de ration : besoin énergétique, besoins nutritionnels, quantité d'aliment, aliments conseillés. */
export default function RationCalculator({ initialFoodId }: { initialFoodId?: string }) {
  const { db, run, today, can } = useDemo();
  const toast = useToast();
  const animals = useMemo(() => db.patients.filter((p) => !p.archived && p.vitalStatus === "vivant" && isDogOrCat(p)).sort((a, b) => a.name.localeCompare(b.name)), [db.patients]);
  const [pid, setPid] = useState("");
  const [p, setP] = useState<NutritionProfile>({ species: "chien", stage: "adulte", sterilised: false, breed: "autre", activity: "normal", bcs: 5, weight: 15 });
  const [foodId, setFoodId] = useState("");
  const [mix, setMix] = useState(false);
  const [food2, setFood2] = useState("");
  const [grams2, setGrams2] = useState(NaN);
  const [meals, setMeals] = useState(2);
  const [note, setNote] = useState("");
  const [view, setView] = useState<string | null>(null);
  const [rx, setRx] = useState(false);
  const [packKg, setPackKg] = useState(NaN);
  const [customKg, setCustomKg] = useState(NaN);
  const [remind, setRemind] = useState(true);
  const [appendOpen, setAppendOpen] = useState(false);
  const [appendTo, setAppendTo] = useState("");
  const [printRec, setPrintRec] = useState(false);

  const choose = (id: string) => {
    setPid(id);
    const pt = db.patients.find((x) => x.id === id);
    if (pt) {
      const prof = profileFromPatient(pt, today);
      const last = (db.nutritionPlans ?? []).find((n) => n.patientId === id);
      setP(last ? { ...prof, ...last.profile, weight: prof.weight, bcs: prof.bcs, ageMonths: prof.ageMonths } : prof);
      if (last?.foods[0]?.foodId) setFoodId(last.foods[0].foodId);
      if (last) setMeals(last.meals);
    }
  };
  const patientParam = useQueryParam("patient");
  const back = useQueryParam("retour") === "1";
  const router = useRouter();
  useEffect(() => {
    if (patientParam) choose(patientParam);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patientParam]);
  useEffect(() => {
    try {
      const id = sessionStorage.getItem(PATIENT_KEY);
      if (id) {
        sessionStorage.removeItem(PATIENT_KEY);
        choose(id);
      }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    setPackKg(NaN);
  }, [foodId]);
  useEffect(() => {
    const f = initialFoodId ? (db.petFoods ?? []).find((x) => x.id === initialFoodId) : undefined;
    if (!f) return;
    setP((s) => (s.species === f.species ? s : { ...s, species: f.species, breed: "autre", activity: f.species === "chat" ? "interieur" : "normal" }));
    setFoodId(f.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFoodId]);
  const set = <K extends keyof NutritionProfile>(k: K, v: NutritionProfile[K]) => setP((s) => ({ ...s, [k]: v }));
  const dog = p.species === "chien";
  const pt = db.patients.find((x) => x.id === pid);
  const ready = p.weight > 0 && (p.stage !== "croissance" || true);
  const e = useMemo(() => (ready ? energyNeed(p) : undefined), [p, ready]);
  const needs = useMemo(() => (e ? nutrientNeeds(p, e) : undefined), [p, e]);
  const foods = useMemo(() => (db.petFoods ?? []).filter((f) => f.active && f.species === p.species), [db.petFoods, p.species]);
  const sugg = useMemo(() => (e ? suggestFoods(p, e, db.petFoods ?? []).slice(0, 6) : []), [p, e, db.petFoods]);
  const food = foods.find((f) => f.id === foodId);
  const a = food ? analyzeFood(food) : undefined;
  const fb = mix ? foods.find((f) => f.id === food2) : undefined;
  const ab = fb ? analyzeFood(fb) : undefined;
  const g2 = mix && ab && grams2 > 0 ? grams2 : 0;
  const mixRes = e && a && ab && g2 ? mixedRation(e.energy, a.me, ab.me, g2) : undefined;
  const grams1 = e && a ? (mixRes ? mixRes.grams1 : gramsFor(e.energy, a.me)) : 0;
  const lean = leanWeight(p.weight, p.bcs);
  const target = e?.weightUsed ?? p.weight;
  const cost = (f: typeof food, g: number) => (f?.packKg && f.packPrice ? (f.packPrice / f.packKg) * (g / 1000) : undefined);
  const dayCost = (cost(food, grams1) ?? 0) + (fb ? cost(fb, g2) ?? 0 : 0);
  const rec = food ? recommendedMe(p, food.form) : undefined;
  const text = e && a && food ? rationText({ animal: pt?.name ?? `votre ${dog ? "chien" : "chat"}`, species: p.species, weight: p.weight, target, energy: e.energy, meals, foods: [{ name: `${food.brand} ${food.name}`.trim(), grams: grams1, kcalPer100g: a.kcalPer100g }, ...(fb && ab && g2 ? [{ name: `${fb.brand} ${fb.name}`.trim(), grams: g2, kcalPer100g: ab.kcalPer100g }] : [])], clinic: db.settings.clinicName }) : "";
  const packs = food && grams1 > 0 ? packOptions(grams1, food.species, food, Number.isFinite(customKg) ? [customKg] : []) : [];
  const recPack = recommendedPack(packs);
  const chosenKg = Number.isFinite(packKg) && packs.some((o) => o.kg === packKg) ? packKg : (food?.packKg ?? recPack?.kg);
  const chosen = packs.find((o) => o.kg === chosenKg);
  const fullText = text && chosen ? `${text}\n${repurchaseSentence(grams1, chosen.kg, today)}` : text;
  const recentOrders = pt ? groupOrders(db.prescriptions.filter((r) => r.patientId === pt.id && r.status !== "annulee" && r.date.slice(0, 10) >= addDays(today, -90))) : [];
  const rationLines = () =>
    food
      ? [food, ...(fb && g2 ? [fb] : [])].filter((f) => f.productId).map((f) => {
          const g = f.id === food.id ? grams1 : g2;
          return { productId: f.productId!, form: "", route: "Voie orale", quantity: f.packKg ? Math.max(1, Math.ceil((g * 30) / 1000 / f.packKg)) : 1, dose: `${roundGrams(g)} g par jour`, frequency: meals > 1 ? `en ${meals} repas` : "en un repas", duration: "1 mois", instructions: "Voir le conseil d'alimentation joint." };
        })
      : [];
  const rationAdvice = () => (food && pt ? [{ id: uid("adn"), title: `Alimentation : ${food.brand} ${food.name}`.trim(), body: fullText }] : []);
  const owner = pt ? db.clients.find((c) => c.id === pt.ownerId) : undefined;
  const wa = owner ? waNumber(owner.phoneCode, owner.phone) : "";
  const save = () => {
    if (!pt || !e || !food || !a) return;
    run(saveNutritionPlan, { patientId: pt.id, profile: { ...p, targetWeight: target }, energy: e.energy, method: e.method, meals, note, foods: [{ foodId: food.id, name: `${food.brand} ${food.name}`.trim(), me: a.me, grams: grams1 }, ...(fb && ab && g2 ? [{ foodId: fb.id, name: `${fb.brand} ${fb.name}`.trim(), me: ab.me, grams: g2 }] : [])], pack: chosen ? { kg: chosen.kg, productId: chosen.current ? food.productId : undefined } : undefined, remind: remind && !!chosen });
  };

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
      {back && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-accent-300 bg-accent-50 px-4 py-2.5 text-theme-sm text-brand-800 xl:col-span-5">
          Vous venez de la consultation : votre saisie y est gardée.
          <button type="button" onClick={() => router.back()} className="rounded-full bg-accent-400 px-3 py-1 font-medium hover:bg-accent-300">Revenir à la consultation</button>
        </div>
      )}
      <ComponentCard title="Profil de l'animal" desc="Choisissez l'animal en consultation : espèce, poids, note d'état corporel et âge sont repris de sa fiche." className="xl:col-span-2" collapsible="open" foldKey="ration-profil" summary={`${pt ? `${pt.name} · ` : ""}${dog ? "Chien" : "Chat"} · ${f1(p.weight)} kg · ${p.stage}`}>
        <FormGrid>
          <SelectField label="Animal (facultatif)" value={pid} onChange={choose} options={animals.map((x) => ({ value: x.id, label: `${x.name} · ${x.species} · ${clientName(db, x.ownerId)}` }))} allowEmpty placeholder="Calcul libre, sans dossier" className="sm:col-span-2" />
          <SelectField label="Espèce" value={p.species} onChange={(x) => setP({ ...p, species: x as NutritionProfile["species"], breed: "autre", activity: x === "chat" ? "interieur" : "normal" })} options={[{ value: "chien", label: "Chien" }, { value: "chat", label: "Chat" }]} />
          <SelectField label="Stade" value={p.stage} onChange={(x) => set("stage", x as NutritionProfile["stage"])} options={STAGES.map((s) => ({ value: s.key, label: s.label }))} />
          <NumberField label="Poids actuel" required suffix="kg" value={p.weight} onChange={(x) => set("weight", x)} min={0} step={0.1} />
          <SelectField label="Note d'état corporel" value={String(p.bcs)} onChange={(x) => set("bcs", Number(x))} options={BCS_OPTIONS} />
          {(p.stage === "adulte" || p.stage === "senior") && (
            <NumberField label="Poids optimal visé" suffix="kg" value={p.targetWeight ?? NaN} onChange={(x) => set("targetWeight", Number.isFinite(x) ? x : undefined)} min={0} step={0.1} hint={`Poids maigre estimé : ${f1(lean)} kg (laisser vide pour l'utiliser)`} />
          )}
          {p.stage === "croissance" && (
            <>
              <NumberField label="Âge" suffix="mois" value={p.ageMonths ?? NaN} onChange={(x) => set("ageMonths", Number.isFinite(x) ? x : undefined)} min={0} step={0.5} />
              <NumberField label="Poids adulte attendu" suffix="kg" value={p.adultWeight ?? NaN} onChange={(x) => set("adultWeight", Number.isFinite(x) ? x : undefined)} min={0} step={0.5} hint={pt && p.adultWeight ? "Estimé sur la courbe de croissance : corrigez si vous connaissez la race ou les parents" : "Race, parents ou courbe de croissance"} />
            </>
          )}
          {(p.stage === "gestation" || p.stage === "lactation") && (
            <>
              <NumberField label={p.stage === "gestation" ? "Semaine de gestation" : "Semaine de lactation"} value={p.week ?? NaN} onChange={(x) => set("week", Number.isFinite(x) ? x : undefined)} min={1} max={9} />
              {p.stage === "lactation" && <NumberField label={dog ? "Nombre de chiots" : "Nombre de chatons"} value={p.litter ?? NaN} onChange={(x) => set("litter", Number.isFinite(x) ? x : undefined)} min={1} max={14} />}
            </>
          )}
          <SelectField label="Race" value={p.breed} onChange={(x) => set("breed", x)} options={(dog ? DOG_BREEDS : CAT_BREEDS).map((b) => ({ value: b.key, label: `${b.label}${b.k !== 1 ? ` (k ${f1(b.k, 1)})` : ""}` }))} />
          {(p.stage === "adulte" || p.stage === "senior") && <SelectField label="Activité" value={p.activity} onChange={(x) => set("activity", x)} options={(dog ? DOG_ACTIVITY : CAT_ACTIVITY).map((b) => ({ value: b.key, label: b.label }))} />}
          <div className="space-y-2 sm:col-span-2">
            <CheckField label="Stérilisé(e) ou castré(e)" checked={p.sterilised} onChange={(x) => set("sterilised", x)} />
            {(p.stage === "adulte" || p.stage === "senior") && <CheckField label="Programme d'amaigrissement (k = 0,8, calcul sur le poids visé)" checked={!!p.weightLoss} onChange={(x) => set("weightLoss", x)} />}
            <CheckField label="Prédisposé au surpoids (aliment moins dense conseillé)" checked={!!p.overweightRisk} onChange={(x) => set("overweightRisk", x)} />
          </div>
        </FormGrid>
      </ComponentCard>

      <div className="space-y-4 xl:col-span-3">
        {e && (
          <ComponentCard title="Besoin énergétique" collapsible="open" foldKey="ration-besoin" summary={`${f1(e.energy, 0)} kcal EM par jour`}>
            <div className="flex flex-wrap items-end gap-6">
              <div>
                <p className="text-theme-xs text-gray-500">Besoin par jour</p>
                <p className="text-3xl font-semibold tabular-nums text-gray-900 dark:text-white">{f1(e.energy, 0)} <span className="text-base font-normal text-gray-500">kcal EM/j</span></p>
                <p className="text-theme-xs text-gray-500">soit {f1(e.energy / 1000, 2)} Mcal · calculé sur {f1(e.weightUsed)} kg</p>
              </div>
              <div className="min-w-0 flex-1 text-theme-sm">
                <p className="text-gray-700 dark:text-gray-300">{e.method}</p>
                {e.factors.length > 0 && (
                  <p className="mt-1 flex flex-wrap gap-1">
                    {e.factors.map((f) => <span key={f.label} className="rounded-full bg-gray-100 px-2 py-0.5 text-theme-xs dark:bg-white/10">{f.label} × {f1(f.k, 2)}</span>)}
                    <span className="rounded-full bg-brand-50 px-2 py-0.5 text-theme-xs text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">k total {f1(e.factors.reduce((t, f) => t * f.k, 1), 2)}</span>
                  </p>
                )}
                {e.alternative && <p className="mt-1 text-theme-xs text-gray-500">{e.alternative.label} : {f1(e.alternative.energy, 0)} kcal/j</p>}
                {e.notes.map((n) => <p key={n} className="mt-1 text-theme-xs text-warning-700 dark:text-warning-300">{n}</p>)}
              </div>
            </div>
          </ComponentCard>
        )}

        {e && (
          <ComponentCard title="Aliments conseillés pour ce profil" collapsible="open" foldKey="ration-conseilles" summary={sugg.length ? `${sugg.length} aliment(s) proposé(s)${food ? ` · choisi : ${food.brand} ${food.name}` : ""}` : "Aucun aliment adapté dans la base"} desc="Classés selon la gamme, la densité énergétique conseillée et la couverture des besoins (FEDIAF). Une aide au choix, pas une prescription automatique.">
            {sugg.length ? (
              <ul className="space-y-2">
                {sugg.map((s) => (
                  <li key={s.food.id} className={cn("rounded-xl border p-3", s.food.id === foodId ? "border-brand-400 bg-brand-25 dark:border-brand-700 dark:bg-brand-500/5" : "border-gray-100 dark:border-gray-800")}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-medium text-gray-900 dark:text-white">{s.food.brand} {s.food.name}{s.food.productId && <span className="ms-2 rounded-full bg-success-50 px-2 py-0.5 text-[11px] text-success-700 dark:bg-success-500/15 dark:text-success-300">en pharmacie</span>}</p>
                        <p className="text-theme-xs text-gray-500">{roundGrams(s.grams)} g par jour{s.costPerDay ? ` · ${formatXOF(Math.round(s.costPerDay))} par jour` : ""} · <button type="button" className="text-brand-600 hover:underline dark:text-brand-400" onClick={() => setView(s.food.id)}>fiche</button></p>
                        <FoodSummary food={s.food} className="mt-1" />
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="w-28">
                          <div className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-white/10"><div className={cn("h-full rounded-full", s.score >= 75 ? "bg-success-500" : s.score >= 50 ? "bg-warning-500" : "bg-error-500")} style={{ width: `${s.score}%` }} /></div>
                          <p className="mt-0.5 text-end text-[11px] text-gray-500">adéquation {s.score} %</p>
                        </div>
                        <Button size="xs" variant={s.food.id === foodId ? "primary" : "outline"} onClick={() => setFoodId(s.food.id)}>{s.food.id === foodId ? "Choisi" : "Choisir"}</Button>
                      </div>
                    </div>
                    {(s.pros.length > 0 || s.cons.length > 0) && (
                      <p className="mt-1 text-theme-xs">
                        {s.pros.map((x) => <span key={x} className="me-2 text-success-700 dark:text-success-300">✓ {x}</span>)}
                        {s.cons.map((x) => <span key={x} className="me-2 text-warning-700 dark:text-warning-300">! {x}</span>)}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-gray-500">Aucun aliment pour {dog ? "chien" : "chat"} dans la base.</p>
            )}
          </ComponentCard>
        )}

        <ComponentCard title="Aliment, quantité et rachat" collapsible="open" foldKey="ration-quantite" summary={food ? `${food.brand} ${food.name} · ${roundGrams(grams1)} g par jour en ${meals} repas` : "Aucun aliment choisi"} desc={foods.length ? "Choisissez un aliment de la base, ou prenez un aliment conseillé ci-dessus." : "Ajoutez d'abord des aliments dans l'onglet « Base des aliments »."}>
          <FormGrid cols={3}>
            <SelectField label="Aliment" value={foodId} onChange={setFoodId} options={foods.map((f) => ({ value: f.id, label: `${f.brand} ${f.name} — ${f1(analyzeFood(f).kcalPer100g, 0)} kcal/100 g` }))} allowEmpty placeholder="Choisir…" className="sm:col-span-2" />
            <SelectField label="Repas par jour" value={String(meals)} onChange={(x) => setMeals(Number(x))} options={[1, 2, 3, 4].map((n) => ({ value: String(n), label: String(n) }))} />
          </FormGrid>
          {food && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <FoodSummary food={food} />
              <button type="button" className="text-theme-xs font-medium text-brand-600 hover:underline dark:text-brand-400" onClick={() => setView(food.id)}>Voir la fiche</button>
            </div>
          )}
          <div className="mt-3">
            <CheckField label="Ration mixte : un second aliment en quantité fixe (pâtée, ration ménagère…)" checked={mix} onChange={setMix} />
            {mix && (
              <FormGrid cols={3} className="mt-2">
                <SelectField label="Second aliment" value={food2} onChange={setFood2} options={foods.filter((f) => f.id !== foodId).map((f) => ({ value: f.id, label: `${f.brand} ${f.name} — ${f1(analyzeFood(f).kcalPer100g, 0)} kcal/100 g` }))} allowEmpty placeholder="Choisir…" className="sm:col-span-2" />
                <NumberField label="Quantité par jour" suffix="g" value={grams2} onChange={setGrams2} min={0} step={10} />
              </FormGrid>
            )}
            {mix && fb && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <FoodSummary food={fb} />
                <button type="button" className="text-theme-xs font-medium text-brand-600 hover:underline dark:text-brand-400" onClick={() => setView(fb.id)}>Voir la fiche</button>
              </div>
            )}
          </div>
          {e && a && food && (
            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Kpi l="À donner par jour" v={`${roundGrams(grams1)} g`} sub={`calcul : ${f1(grams1, 0)} g`} strong />
                <Kpi l={`Par repas (${meals})`} v={`${roundGrams(grams1 / meals)} g`} />
                <Kpi l="Énergie de l'aliment" v={`${f1(a.kcalPer100g, 0)} kcal/100 g`} sub={`${f1(a.me / 1000, 2)} Mcal/kg · ${a.meSource}`} />
                <Kpi l="Coût par jour" v={dayCost ? formatXOF(Math.round(dayCost)) : "—"} sub={dayCost ? `${formatXOF(Math.round(dayCost * 30))} par mois` : "prix du sac non renseigné"} />
              </div>
              <EnergyBar need={e.energy} parts={[{ label: `${food.brand} ${food.name}`, kcal: (grams1 * a.me) / 1000 }, ...(mixRes ? [{ label: `${fb!.brand} ${fb!.name}`, kcal: mixRes.kcal2 }] : [])]} />
              {rec && (
                <p className={cn("text-theme-xs", (rec.min === undefined || a.me >= rec.min) && (rec.max === undefined || a.me <= rec.max) ? "text-success-700 dark:text-success-300" : "text-warning-700 dark:text-warning-300")}>
                  Densité énergétique conseillée pour ce profil : {rec.label}. Cet aliment : {f1(a.me, 0)} kcal/kg.
                </p>
              )}
              {needs && (
                <div className="custom-scrollbar overflow-x-auto">
                  <p className="mb-1 text-theme-xs text-gray-500">Besoins : {needs.basis}</p>
                  <table className="min-w-full text-sm">
                    <thead>
                      <tr className="border-b border-gray-100 text-theme-xs text-gray-500 dark:border-gray-800">
                        <th className="py-1.5 pe-3 text-start font-medium">Nutriment</th>
                        <th className="py-1.5 pe-3 text-end font-medium">Aliment</th>
                        <th className="py-1.5 pe-3 text-end font-medium">Besoin</th>
                        <th className="py-1.5 pe-3 text-end font-medium">Apport du jour</th>
                        <th className="py-1.5 text-end font-medium">Avis</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                      {needs.rows.map((r) => {
                        const c = checkNeed(r, a);
                        const pct = r.key !== "caP" ? food.values[r.key as keyof typeof food.values] : undefined;
                        return (
                          <tr key={r.key}>
                            <td className="py-1.5 pe-3">{r.label}</td>
                            <td className="py-1.5 pe-3 text-end tabular-nums">{r.key === "caP" || c.value === undefined ? f1(c.value, 2) : `${f1(c.value, r.key === "proteines" || r.key === "matieres_grasses" ? 0 : 2)} ${r.unit}`}{pct !== undefined && <span className="block text-theme-xs text-gray-500">{f1(pct, 2)} % brut</span>}</td>
                            <td className="py-1.5 pe-3 text-end tabular-nums text-theme-xs">{r.min !== undefined ? `≥ ${f1(r.min, 2)}` : ""}{r.min !== undefined && r.max !== undefined ? " · " : ""}{r.max !== undefined ? `≤ ${f1(r.max, 2)}` : ""} {r.unit}</td>
                            <td className="py-1.5 pe-3 text-end tabular-nums text-theme-xs">{r.key !== "caP" && pct !== undefined ? `${f1((pct / 100) * grams1, 1)} g` : "—"}{r.key !== "caP" && r.min !== undefined && <span className="block text-gray-500">besoin {f1((r.min * e.energy) / 1000, 1)} g</span>}</td>
                            <td className="py-1.5 text-end"><span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", STATUS[c.status].cls)}>{STATUS[c.status].label}</span></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  <p className="mt-1 text-theme-xs text-gray-500">Ca/P {f1(a.caP, 2)} · oméga 6/oméga 3 {f1(a.w6w3, 1)} · protéines/phosphore {f1(a.rpp, 0)}{a.rpp ? " (aliment adulte : moins de 25 évoque des sous-produits riches en os, au-delà de 35 c'est rassurant)" : ""}{a.moistureEstimated ? " · humidité estimée" : ""}</p>
                </div>
              )}
              {packs.length > 0 && (
                <div className="rounded-2xl border border-gray-200 p-3 dark:border-gray-800">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-sm font-semibold text-gray-900 dark:text-white">Durée du sac et rachat</p>
                    <p className="text-theme-xs text-gray-500">à {roundGrams(grams1)} g par jour · un sac ouvert se garde de préférence 6 semaines au plus · prix des autres sacs estimés au prix du kilo de la fiche</p>
                  </div>
                  <div className="custom-scrollbar mt-2 overflow-x-auto">
                    <table className="min-w-full text-sm">
                      <thead>
                        <tr className="border-b border-gray-100 text-theme-xs text-gray-500 dark:border-gray-800">
                          <th className="py-1.5 pe-3 text-start font-medium">Sac</th>
                          <th className="py-1.5 pe-3 text-end font-medium">Dure</th>
                          <th className="py-1.5 pe-3 text-end font-medium">Rachat</th>
                          <th className="py-1.5 pe-3 text-end font-medium">Sacs par an</th>
                          <th className="py-1.5 pe-3 text-end font-medium">Prix du sac</th>
                          <th className="py-1.5 text-end font-medium"><span className="sr-only">Choix</span></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                        {packs.map((o) => (
                          <tr key={o.kg} className={cn(o.kg === chosenKg && "bg-brand-25 dark:bg-brand-500/5")}>
                            <td className="py-1.5 pe-3 whitespace-nowrap">
                              <strong>{f1(o.kg, 1)} kg</strong>
                              {o.current && <span className="ms-1 text-theme-xs text-gray-500">(fiche)</span>}
                              {o.kg === recPack?.kg && <span className="ms-1.5 rounded-full bg-success-50 px-1.5 py-0.5 text-[11px] text-success-700 dark:bg-success-500/15 dark:text-success-300">conseillé</span>}
                            </td>
                            <td className={cn("py-1.5 pe-3 text-end tabular-nums", o.tooLong && "text-warning-700 dark:text-warning-300")}>{f1(o.days, 0)} j{o.tooLong ? " !" : ""}</td>
                            <td className="py-1.5 pe-3 text-end text-theme-xs">{o.days < 10 ? "chaque semaine ou plus" : `tous les ${o.days >= 60 ? `${f1(o.days / 30, 1)} mois` : `${f1(o.days / 7, 1)} semaines`}`}</td>
                            <td className="py-1.5 pe-3 text-end tabular-nums">{f1(o.perYear, 1)}</td>
                            <td className="py-1.5 pe-3 text-end tabular-nums text-theme-xs">{o.packPrice ? `${o.current ? "" : "≈ "}${formatXOF(o.packPrice)}` : "—"}</td>
                            <td className="py-1.5 text-end"><Button size="xs" variant={o.kg === chosenKg ? "primary" : "outline"} onClick={() => setPackKg(o.kg)}>{o.kg === chosenKg ? "Choisi" : "Choisir"}</Button></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="mt-2 flex flex-wrap items-end gap-3">
                    <div className="w-40"><NumberField label="Autre sac" suffix="kg" value={customKg} onChange={(x) => { setCustomKg(x); if (Number.isFinite(x) && x > 0) setPackKg(x); }} min={0.1} step={0.5} /></div>
                    {chosen && (
                      <p className="min-w-0 flex-1 text-theme-sm text-gray-700 dark:text-gray-300">
                        Un sac de <strong>{f1(chosen.kg, 1)} kg</strong> dure <strong>{durationText(chosen.days)}</strong> : rachat vers le <strong>{new Date(addDays(today, Math.max(0, Math.floor(chosen.days) - 3))).toLocaleDateString("fr-FR")}</strong>, soit {f1(chosen.perMonth, 1)} sac(s) par mois{chosen.costPerMonth ? ` · ${formatXOF(Math.round(chosen.costPerMonth))} par mois` : ""}.
                        {pt && <AddToAgendaButton className="ms-2" date={addDays(today, Math.max(0, Math.floor(chosen.days) - 3))} title={`Rachat d'aliment : ${pt.name}`} notes={`Sac de ${f1(chosen.kg, 1)} kg de ${food ? `${food.brand} ${food.name}`.trim() : "l'aliment"}`} patientId={pt.id} clientId={pt.ownerId} />}
                        {chosen.days > FRESH_DAYS && <span className="block text-theme-xs text-warning-700 dark:text-warning-300">Ce sac reste ouvert plus de 6 semaines : conseillez une boîte hermétique ou un sac plus petit.</span>}
                      </p>
                    )}
                  </div>
                  {pt && chosen && <div className="mt-2"><CheckField label="À l'enregistrement, créer un rappel de rachat dans la relation client (3 jours avant la fin du sac)" checked={remind} onChange={setRemind} /></div>}
                </div>
              )}
              <TextAreaField label="Note pour le dossier (facultatif)" value={note} onChange={setNote} rows={2} placeholder="Ex. : contrôle de poids dans 4 semaines, objectif −1 kg par mois" />
              <div className="flex flex-wrap gap-2">
                {pt && can("patients", "update") && <Button size="sm" onClick={save}>Enregistrer dans le dossier de {pt.name}</Button>}
                <Button size="sm" variant="outline" onClick={() => { void navigator.clipboard?.writeText(fullText); toast.show("success", "Conseil copié : collez-le dans un message ou un document."); }}>Copier le conseil</Button>
                {pt && can("prescriptions", "create") && <Button size="sm" variant="outline" onClick={() => setRx(true)}>Nouvelle ordonnance</Button>}
                {pt && can("prescriptions", "create") && recentOrders.length > 0 && <Button size="sm" variant="outline" onClick={() => setAppendOpen(true)}>Ajouter à une ordonnance existante</Button>}
                <Button size="sm" variant="outline" onClick={() => setPrintRec(true)}>Imprimer les recommandations (PDF)</Button>
                {wa && <a className="inline-flex h-9 items-center rounded-lg border border-success-300 px-3 text-sm font-medium text-success-700 hover:bg-success-50 dark:text-success-300" href={`https://wa.me/${wa}?text=${waText(fullText)}`} target="_blank" rel="noreferrer">Envoyer par WhatsApp</a>}
              </div>
              <details className="rounded-xl bg-gray-50 p-3 text-theme-xs dark:bg-white/3">
                <summary className="cursor-pointer font-medium text-gray-700 dark:text-gray-300">Aperçu du conseil remis au propriétaire</summary>
                <pre className="mt-2 font-sans whitespace-pre-wrap text-gray-700 dark:text-gray-300">{fullText}</pre>
              </details>
            </div>
          )}
        </ComponentCard>
      </div>
      <FoodDetailModal food={(db.petFoods ?? []).find((f) => f.id === view) ?? null} onClose={() => setView(null)} onUse={(f) => { setFoodId(f.id); setView(null); }} />
      {pt && appendOpen && (
        <AppModal isOpen onClose={() => setAppendOpen(false)} title="Ajouter la ration à une ordonnance" description={`${pt.name} : ordonnances des 90 derniers jours`}
          footer={<><Button size="sm" variant="outline" onClick={() => setAppendOpen(false)}>Annuler</Button><Button size="sm" disabled={!appendTo} onClick={() => { if (run(appendToOrder, { orderId: appendTo, lines: rationLines(), advice: rationAdvice() }).ok) setAppendOpen(false); }}>Ajouter</Button></>}>
          <ul className="space-y-2">
            {recentOrders.map((g) => (
              <li key={g.key}>
                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 p-3 has-[:checked]:border-brand-500 dark:border-gray-700">
                  <input type="radio" name="order" checked={appendTo === g.key} onChange={() => setAppendTo(g.key)} className="mt-1" />
                  <span className="text-theme-sm">
                    <strong>{g.code}</strong> du {formatDate(g.date.slice(0, 10))}
                    <span className="block text-theme-xs text-gray-500">{g.lines.map((l) => rxDrugName(db, l)).join(" · ")}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-theme-xs text-gray-500">{rationLines().length ? `L'aliment (${rationLines().length} ligne) et le conseil d'alimentation sont ajoutés.` : "L'aliment n'est pas un article du stock : seul le conseil d'alimentation est ajouté."}</p>
        </AppModal>
      )}
      <PrintFrame open={printRec} onClose={() => setPrintRec(false)} title={`Recommandations nutritionnelles${pt ? ` : ${pt.name}` : ""}`}>
        <div className="text-[12px] leading-snug">
          <PrintHeader forClient title="Recommandations nutritionnelles" />
          {pt && (
            <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1">
              <p><strong>Animal :</strong> {pt.name} · {pt.species}{pt.breed ? ` ${pt.breed}` : ""} · {f1(p.weight)} kg</p>
              <p><strong>Propriétaire :</strong> {db.clients.find((c) => c.id === pt.ownerId)?.name ?? ""}</p>
            </div>
          )}
          {food && grams1 > 0 && (
            <table className="mt-4 w-full border-collapse">
              <thead><tr className="border-b border-gray-400 text-start"><th className="py-1 text-start">Aliment</th><th className="text-end">Par jour</th><th className="text-end">Par repas</th></tr></thead>
              <tbody>
                <tr className="border-b border-gray-200"><td className="py-1">{`${food.brand} ${food.name}`.trim()}</td><td className="text-end">{roundGrams(grams1)} g</td><td className="text-end">{roundGrams(grams1 / Math.max(1, meals))} g × {meals}</td></tr>
                {fb && g2 > 0 && <tr className="border-b border-gray-200"><td className="py-1">{`${fb.brand} ${fb.name}`.trim()}</td><td className="text-end">{roundGrams(g2)} g</td><td className="text-end">{roundGrams(g2 / Math.max(1, meals))} g × {meals}</td></tr>}
              </tbody>
            </table>
          )}
          <div className="mt-4 whitespace-pre-line">{fullText}</div>
          {note && <p className="mt-3"><strong>Note du vétérinaire :</strong> {note}</p>}
          <div className="mt-10 flex justify-end"><div className="w-64 border-t border-gray-500 pt-1 text-center text-[10.5px]">Signature et cachet du vétérinaire</div></div>
        </div>
      </PrintFrame>
      {pt && food && rx && (
        <PrescriptionModal
          isOpen
          onClose={() => setRx(false)}
          patientId={pt.id}
          presetLines={[food, ...(fb && g2 ? [fb] : [])].filter((f) => f.productId).map((f) => {
            const g = f.id === food.id ? grams1 : g2;
            return { productId: f.productId!, route: "Voie orale", quantity: f.packKg ? Math.max(1, Math.ceil((g * 30) / 1000 / f.packKg)) : 1, dose: `${roundGrams(g)} g par jour`, frequency: meals > 1 ? `en ${meals} repas` : "en un repas", duration: "1 mois", instructions: "Voir le conseil d'alimentation joint." };
          })}
          presetAdvice={[{ id: uid("adn"), title: `Alimentation : ${food.brand} ${food.name}`.trim(), body: fb && g2 ? fullText : foodAdviceText({ food, grams: grams1, meals, duration: "1 mois", animal: pt.name, packKg: chosen?.kg, from: today }).body }]}
          onCreated={() => setRx(false)}
        />
      )}
    </div>
  );
}

const Kpi = ({ l, v, sub, strong }: { l: string; v: string; sub?: string; strong?: boolean }) => (
  <div className={cn("rounded-2xl p-3", strong ? "bg-brand-500 text-white" : "bg-gray-50 dark:bg-white/3")}>
    <p className={cn("text-theme-xs", strong ? "text-white/80" : "text-gray-500")}>{l}</p>
    <p className={cn("text-base font-semibold whitespace-nowrap tabular-nums", !strong && "text-gray-900 dark:text-white")}>{v}</p>
    {sub && <p className={cn("text-[11px]", strong ? "text-white/80" : "text-gray-500")}>{sub}</p>}
  </div>
);

/** Barre : calories apportées par chaque aliment face au besoin du jour. */
function EnergyBar({ need, parts }: { need: number; parts: { label: string; kcal: number }[] }) {
  const total = parts.reduce((t, p) => t + p.kcal, 0);
  const max = Math.max(need, total) * 1.05;
  const colors = ["bg-brand-500", "bg-warning-400"];
  return (
    <div>
      <div className="relative h-5 overflow-hidden rounded-full bg-gray-100 dark:bg-white/10">
        <div className="flex h-full">
          {parts.map((p, i) => <div key={p.label} className={cn("h-full", colors[i % 2])} style={{ width: `${(p.kcal / max) * 100}%` }} title={`${p.label} : ${Math.round(p.kcal)} kcal`} />)}
        </div>
        <div className="absolute inset-y-0 w-0.5 bg-gray-900 dark:bg-white" style={{ left: `${(need / max) * 100}%` }} title={`Besoin : ${Math.round(need)} kcal`} />
      </div>
      <p className="mt-1 flex flex-wrap gap-x-4 text-theme-xs text-gray-600 dark:text-gray-400">
        {parts.map((p, i) => <span key={p.label}><span className={cn("me-1 inline-block size-2 rounded-full", colors[i % 2])} />{p.label} : {Math.round(p.kcal)} kcal</span>)}
        <span>Besoin : {Math.round(need)} kcal · apport {Math.round((total / need) * 100)} %</span>
      </p>
    </div>
  );
}
