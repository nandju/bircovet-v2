"use client";

import { FOOD_CATEGORIES } from "@/lib/labels";
import AppModal from "@/components/common/AppModal";
import ComponentCard from "@/components/common/ComponentCard";
import { FormGrid, NumberField, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { PlusIcon } from "@/icons";
import { formatXOF, normalize } from "@/lib/format";
import { analyzeFood, energyWarning, FOOD_NUTRIENTS, FOOD_STAGES } from "@/lib/petNutrition";
import { loadPetFoodExamples, savePetFood, setPetFoodActive, type PetFoodInput } from "@/lib/services/nutritionService";
import type { PetFood, PetFoodNutrient, PetFoodStage, Product } from "@/lib/types";
import { cn } from "@/utils";
import { useMemo, useState } from "react";
import { FoodDetailModal } from "./FoodDetail";

const f1 = (x?: number, d = 1) => (x === undefined || !Number.isFinite(x) ? "—" : x.toLocaleString("fr-FR", { maximumFractionDigits: d }));
const FORM_LABEL: Record<PetFood["form"], string> = { sec: "Sec (croquettes)", humide: "Humide (pâtée)", menager: "Ration ménagère" };

const EMPTY: PetFoodInput = { name: "", brand: "", species: "chien", form: "sec", stages: ["adulte"], values: {} };

/** Base des aliments : compositions relevées sur les emballages, énergie calculée (NRC 2006), coût par jour. */
export default function FoodLibrary({ onUse }: { onUse?: (foodId: string) => void }) {
  const { db, run, can } = useDemo();
  const editable = can("consultations", "create") || can("consultations", "update") || can("stock", "update");
  const [q, setQ] = useState("");
  const [sp, setSp] = useState<"" | "chien" | "chat">("");
  const [archived, setArchived] = useState(false);
  const [edit, setEdit] = useState<PetFoodInput | null>(null);
  const [view, setView] = useState<PetFood | null>(null);
  const foods = useMemo(() => db.petFoods ?? [], [db.petFoods]);
  const rows = useMemo(() => {
    const t = normalize(q);
    return foods
      .filter((f) => f.active !== archived && (!sp || f.species === sp) && (!t || normalize(`${f.brand} ${f.name} ${f.sizes ?? ""}`).includes(t)))
      .map((f) => ({ f, a: analyzeFood(f) }))
      .sort((x, y) => x.f.species.localeCompare(y.f.species) || `${x.f.brand}${x.f.name}`.localeCompare(`${y.f.brand}${y.f.name}`));
  }, [foods, q, sp, archived]);
  const open = (f?: PetFood) => setEdit(f ? { ...f } : { ...EMPTY, values: {} });
  return (
    <ComponentCard
      title="Base des aliments"
      desc="Recopiez les constituants analytiques de l'emballage (en %) : Cliva calcule l'énergie (kcal/kg, NRC 2006) et les apports en g par Mcal. Cliquez sur un aliment pour voir toute sa composition."
      actions={
        editable && (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => run(loadPetFoodExamples, undefined)}>Charger les exemples</Button>
            <Button size="sm" startIcon={<PlusIcon />} onClick={() => open()}>Nouvel aliment</Button>
          </div>
        )
      }
    >
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <input aria-label="Rechercher un aliment" className="h-10 w-60 rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700" placeholder="Marque, nom, gabarit…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select aria-label="Espèce" className="h-10 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700" value={sp} onChange={(e) => setSp(e.target.value as typeof sp)}>
          <option value="">Chiens et chats</option>
          <option value="chien">Chiens</option>
          <option value="chat">Chats</option>
        </select>
        <label className="flex items-center gap-1.5 text-theme-sm"><input type="checkbox" checked={archived} onChange={(e) => setArchived(e.target.checked)} /> Archivés</label>
        <span className="ms-auto text-theme-xs text-gray-500">{rows.length} aliment(s)</span>
      </div>
      <div className="custom-scrollbar relative overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100 text-theme-xs text-gray-500 dark:border-gray-800">
              <th className="py-2 pe-3 text-start font-medium">Aliment</th>
              <th className="py-2 pe-3 text-start font-medium">Gamme</th>
              <th className="py-2 pe-3 text-end font-medium">Énergie</th>
              <th className="py-2 pe-3 text-end font-medium">Protéines</th>
              <th className="py-2 pe-3 text-end font-medium">Mat. grasses</th>
              <th className="py-2 pe-3 text-end font-medium">Ca/P</th>
              <th className="py-2 pe-3 text-end font-medium">Prix</th>
              <th className="py-2 text-end font-medium"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
            {rows.map(({ f, a }) => (
              <tr key={f.id}>
                <td className="py-2.5 pe-3">
                  <button type="button" onClick={() => setView(f)} className="block text-start font-medium text-gray-900 hover:text-brand-600 hover:underline dark:text-white" title="Voir la composition complète">{f.brand} {f.name}</button>
                  <span className="block text-theme-xs text-gray-500">
                    {f.species === "chien" ? "Chien" : "Chat"} · {FORM_LABEL[f.form]}{f.sizes ? ` · ${f.sizes}` : ""}
                    {f.example && <span className="ms-1 text-warning-700 dark:text-warning-300">· exemple, à vérifier sur le sac</span>}
                    {energyWarning(a) && <span className="ms-1 text-warning-700 dark:text-warning-300">· {a.missing.join(" et ")} à compléter</span>}
                    {f.productId && <span className="ms-1 text-success-700 dark:text-success-300">· en pharmacie</span>}
                  </span>
                </td>
                <td className="py-2.5 pe-3 text-theme-xs">{f.stages.map((s) => FOOD_STAGES.find((x) => x.key === s)?.label.split(" (")[0]).join(", ")}</td>
                <td className="py-2.5 pe-3 text-end tabular-nums">
                  <strong>{f1(a.kcalPer100g, 0)}</strong> kcal/100 g
                  <span className="block text-theme-xs text-gray-500">{f1(a.me / 1000, 2)} Mcal/kg · {a.meSource}</span>
                </td>
                <td className="py-2.5 pe-3 text-end tabular-nums">{f1(f.values.proteines)} %<span className="block text-theme-xs text-gray-500">{f1(a.perMcal.proteines, 0)} g/Mcal</span></td>
                <td className="py-2.5 pe-3 text-end tabular-nums">{f1(f.values.matieres_grasses)} %<span className="block text-theme-xs text-gray-500">{f1(a.perMcal.matieres_grasses, 0)} g/Mcal</span></td>
                <td className="py-2.5 pe-3 text-end tabular-nums">{f1(a.caP, 2)}</td>
                <td className="py-2.5 pe-3 text-end tabular-nums text-theme-xs">{f.packKg && f.packPrice ? <>{formatXOF(Math.round(f.packPrice / f.packKg))}/kg<span className="block text-gray-500">{formatXOF(f.packPrice)} les {f1(f.packKg)} kg</span></> : "—"}</td>
                <td className="py-2.5 text-end whitespace-nowrap">
                  {editable && (
                    <>
                      <Button size="xs" variant="outline" onClick={() => open(f)}>Modifier</Button>
                      <Button size="xs" variant="ghost" onClick={() => run(setPetFoodActive, { id: f.id, active: !f.active })}>{f.active ? "Archiver" : "Rétablir"}</Button>
                    </>
                  )}
                </td>
              </tr>
            ))}
            {!rows.length && (
              <tr><td colSpan={8} className="py-6 text-sm text-gray-500">{foods.length ? "Aucun aliment ne correspond." : "La base est vide : ajoutez les aliments que vous conseillez ou que vos clients apportent, ou chargez les exemples."}</td></tr>
            )}
          </tbody>
        </table>
      </div>
      {edit && <FoodModal value={edit} onClose={() => setEdit(null)} />}
      <FoodDetailModal food={view} onClose={() => setView(null)} onEdit={editable ? (f) => { setView(null); open(f); } : undefined} onUse={onUse ? (f) => { setView(null); onUse(f.id); } : undefined} />
    </ComponentCard>
  );
}

function FoodModal({ value, onClose }: { value: PetFoodInput; onClose: () => void }) {
  const { db, run } = useDemo();
  const [v, setV] = useState<PetFoodInput>(value);
  const stockFoods = useMemo(() => db.products.filter((p) => p.status === "actif" && FOOD_CATEGORIES.includes(p.category)), [db.products]);
  const a = useMemo(() => (v.values.proteines !== undefined && v.values.matieres_grasses !== undefined ? analyzeFood(v) : undefined), [v]);
  const setVal = (k: PetFoodNutrient, x: number) => setV({ ...v, values: { ...v.values, [k]: Number.isFinite(x) ? x : undefined } });
  const toggleStage = (s: PetFoodStage) => setV({ ...v, stages: v.stages.includes(s) ? v.stages.filter((x) => x !== s) : [...v.stages, s] });
  const fromProduct = (p?: Product) => {
    if (!p) return setV({ ...v, productId: undefined });
    const n = p.nutrition?.values ?? {};
    const t = `${p.name} ${p.targetSpecies ?? ""}`.toLowerCase();
    setV({
      ...v,
      productId: p.id,
      name: v.name || p.name,
      species: t.includes("chat") ? "chat" : t.includes("chien") ? "chien" : v.species,
      stages: t.includes("chiot") || t.includes("chaton") ? ["croissance"] : v.stages,
      values: { ...v.values, proteines: n.proteines, matieres_grasses: n.matieres_grasses, cellulose: n.cellulose, cendres: n.cendres, humidite: n.humidite, calcium: n.calcium, phosphore: n.phosphore, sodium: n.sodium },
      knownMe: n.energie ?? v.knownMe,
      packKg: p.nutrition?.packSize ?? v.packKg,
      packPrice: p.salePrice || v.packPrice,
    });
  };
  const save = () => run(savePetFood, v).ok && onClose();
  return (
    <AppModal
      isOpen
      onClose={onClose}
      size="xl"
      title={v.id ? `Modifier ${v.brand} ${v.name}` : "Nouvel aliment"}
      description="Recopiez les « constituants analytiques » de l'emballage, en % du produit tel quel."
      footer={
        <>
          <Button size="sm" variant="outline" onClick={onClose}>Annuler</Button>
          <Button size="sm" onClick={save} disabled={!v.name.trim() || v.values.proteines === undefined || v.values.matieres_grasses === undefined}>Enregistrer</Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <FormGrid>
            <SelectField label="Article de la pharmacie (facultatif)" value={v.productId ?? ""} onChange={(x) => fromProduct(stockFoods.find((p) => p.id === x))} options={stockFoods.map((p) => ({ value: p.id, label: p.name }))} allowEmpty placeholder="Aucun : aliment hors stock" hint="Reprend la composition, le prix et le sac de la fiche produit" className="sm:col-span-2" />
            <TextField label="Marque" value={v.brand} onChange={(x) => setV({ ...v, brand: x })} placeholder="Ex. : Royal Canin" />
            <TextField label="Nom de l'aliment" required value={v.name} onChange={(x) => setV({ ...v, name: x })} placeholder="Ex. : Medium Adult" />
            <SelectField label="Espèce" value={v.species} onChange={(x) => setV({ ...v, species: x as PetFood["species"] })} options={[{ value: "chien", label: "Chien" }, { value: "chat", label: "Chat" }]} />
            <SelectField label="Type" value={v.form} onChange={(x) => setV({ ...v, form: x as PetFood["form"] })} options={(Object.keys(FORM_LABEL) as PetFood["form"][]).map((k) => ({ value: k, label: FORM_LABEL[k] }))} />
            <TextField label="Gabarit" value={v.sizes ?? ""} onChange={(x) => setV({ ...v, sizes: x })} placeholder="Ex. : mini, moins de 10 kg" />
          </FormGrid>
          <div>
            <p className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-300">Gamme</p>
            <div className="flex flex-wrap gap-1.5">
              {FOOD_STAGES.map((s) => (
                <button key={s.key} type="button" onClick={() => toggleStage(s.key)} className={cn("rounded-full border px-2.5 py-1 text-theme-xs", v.stages.includes(s.key) ? "border-brand-500 bg-brand-500 text-white" : "border-gray-300 text-gray-700 dark:border-gray-700 dark:text-gray-300")}>{s.label}</button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-300">Constituants analytiques (% du produit)</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {FOOD_NUTRIENTS.map((n) => (
                <NumberField key={n.key} label={n.label} suffix="%" value={v.values[n.key] ?? NaN} onChange={(x) => setVal(n.key, x)} min={0} max={100} step={0.01} required={n.key === "proteines" || n.key === "matieres_grasses"} />
              ))}
            </div>
            <p className="mt-1 text-theme-xs text-gray-500">L&apos;extractif non azoté (glucides) se déduit : 100 − protéines − matières grasses − cellulose − cendres − humidité. Sans humidité sur l&apos;étiquette, Cliva compte 9 % pour un aliment sec et 78 % pour une pâtée.</p>
          </div>
          <FormGrid cols={3}>
            <NumberField label="Énergie annoncée (facultatif)" suffix="kcal/kg" value={v.knownMe ?? NaN} onChange={(x) => setV({ ...v, knownMe: Number.isFinite(x) ? x : undefined })} min={0} step={10} hint="Énergie métabolisable du fabricant ; sinon calcul NRC 2006" />
            <NumberField label="Contenance du sac" suffix="kg" value={v.packKg ?? NaN} onChange={(x) => setV({ ...v, packKg: Number.isFinite(x) ? x : undefined })} min={0} step={0.1} />
            <NumberField label="Prix du sac" suffix="FCFA" value={v.packPrice ?? NaN} onChange={(x) => setV({ ...v, packPrice: Number.isFinite(x) ? x : undefined })} min={0} step={100} />
            <TextField label="Source des valeurs" value={v.source ?? ""} onChange={(x) => setV({ ...v, source: x })} placeholder="Ex. : étiquette du sac, lot de mars 2026" className="sm:col-span-3" />
            <TextAreaField label="Note" value={v.note ?? ""} onChange={(x) => setV({ ...v, note: x })} rows={2} className="sm:col-span-3" />
          </FormGrid>
        </div>
        <aside className="h-fit rounded-2xl bg-gray-50 p-4 text-sm dark:bg-white/3">
          <p className="mb-2 font-semibold text-gray-900 dark:text-white">Calcul en direct</p>
          {a ? (
            <>
            {energyWarning(a) && <p role="alert" className="mb-2 rounded-xl bg-warning-50 p-2.5 text-theme-xs text-warning-800 dark:bg-warning-500/10 dark:text-warning-300">{energyWarning(a)}</p>}
            <dl className="space-y-1.5">
              <Row l="Énergie NRC 2006" v={`${f1(a.meNrc, 0)} kcal/kg`} />
              <Row l="Énergie retenue" v={`${f1(a.me, 0)} kcal/kg (${a.meSource})`} strong />
              <Row l="Pour 100 g" v={`${f1(a.kcalPer100g, 0)} kcal`} strong />
              <Row l="Humidité" v={`${f1(a.moisture)} %${a.moistureEstimated ? " (estimée)" : ""}`} />
              <Row l="Extractif non azoté" v={`${f1(a.ena)} %`} />
              <hr className="my-2 border-gray-200 dark:border-gray-700" />
              {FOOD_NUTRIENTS.filter((n) => a.perMcal[n.key] !== undefined).map((n) => (
                <Row key={n.key} l={n.label} v={`${f1(a.perMcal[n.key], n.key === "proteines" || n.key === "matieres_grasses" ? 0 : 2)} g/Mcal · ${f1(a.dm[n.key])} % MS`} />
              ))}
              <hr className="my-2 border-gray-200 dark:border-gray-700" />
              <Row l="Ca/P" v={f1(a.caP, 2)} />
              <Row l="Oméga 6 / oméga 3" v={f1(a.w6w3, 1)} />
              <Row l="Protéines / phosphore (RPP)" v={f1(a.rpp, 0)} />
              {v.knownMe && Math.abs(v.knownMe - a.meNrc) / a.meNrc > 0.1 && <p className="mt-2 text-theme-xs text-warning-700 dark:text-warning-300">L&apos;énergie annoncée s&apos;écarte de plus de 10 % du calcul NRC : vérifiez l&apos;humidité et les valeurs saisies.</p>}
            </dl>
            </>
          ) : (
            <p className="text-theme-xs text-gray-500">Saisissez au moins les protéines et les matières grasses.</p>
          )}
        </aside>
      </div>
    </AppModal>
  );
}

const Row = ({ l, v, strong }: { l: string; v: string; strong?: boolean }) => (
  <div className="flex justify-between gap-2">
    <dt className="text-gray-500">{l}</dt>
    <dd className={cn("text-end tabular-nums", strong && "font-semibold text-gray-900 dark:text-white")}>{v}</dd>
  </div>
);
