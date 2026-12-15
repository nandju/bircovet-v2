"use client";

import EmptyState from "@/components/common/EmptyState";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import Panel from "@/components/common/Panel";
import Thumb from "@/components/common/Thumb";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { PillIcon } from "@/icons";
import { productStock } from "@/lib/calc";
import { formatXOF } from "@/lib/format";
import { fmtNum, NUTRIENTS, nutrientDef, searchByNutrition, unitOf, type Criterion, type CriterionMode } from "@/lib/nutrition";
import type { NutrientKey } from "@/lib/types";
import { cn } from "@/utils";
import { useMemo, useState } from "react";
import DecimalInput from "@/components/form/input/DecimalInput";

const ctl = "h-10 rounded-lg border border-gray-300 bg-transparent px-2.5 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";
const MODES: { value: CriterionMode; label: string }[] = [
  { value: "environ", label: "environ" },
  { value: "min", label: "au moins" },
  { value: "max", label: "au plus" },
];
const PRESETS: { label: string; criteria: Criterion[]; species?: string }[] = [
  { label: "Poulet de chair, démarrage (≈ 22 % PB)", criteria: [{ key: "proteines", mode: "environ", value: 22 }], species: "" },
  { label: "Pondeuse (≈ 16 % PB, Ca ≥ 3,5 %)", criteria: [{ key: "proteines", mode: "environ", value: 16.5 }, { key: "calcium", mode: "min", value: 3.5 }] },
  { label: "Riche en vitamine A (≥ 10 000 UI/kg)", criteria: [{ key: "vit_a", mode: "min", value: 10000 }] },
  { label: "Vitamine D3 (≥ 1 000 UI/kg)", criteria: [{ key: "vit_d3", mode: "min", value: 1000 }] },
  { label: "Chien adulte (≈ 25 % PB, MG ≤ 16 %)", criteria: [{ key: "proteines", mode: "environ", value: 25 }, { key: "matieres_grasses", mode: "max", value: 16 }] },
];

/** Trouver un aliment, un prémix ou une vitamine par sa composition, avec une tolérance. */
export default function NutritionSearchPage() {
  const { db, today } = useDemo();
  const [criteria, setCriteria] = useState<Criterion[]>([{ key: "proteines", mode: "environ", value: 22 }]);
  const [tol, setTol] = useState(15);
  const [species, setSpecies] = useState("");
  const [stock, setStock] = useState(false);
  const withData = db.products.filter((p) => p.nutrition && Object.keys(p.nutrition.values).length).length;
  const hits = useMemo(() => searchByNutrition(db, criteria, { tolerance: tol / 100, species, inStockOnly: stock ? (p) => productStock(db, p.id, undefined, today) > 0 : undefined }), [db, criteria, tol, species, stock, today]);
  const set = (i: number, patch: Partial<Criterion>) => setCriteria(criteria.map((c, j) => (j === i ? { ...c, ...patch } : c)));

  return (
    <div className="space-y-4 md:space-y-6">
      <PageBreadcrumb pageTitle="Recherche par composition" subtitle="Aliments, prémix et vitamines : protéines, énergie, minéraux, vitamines A, D3, E…" trail={[{ label: "Pharmacie et stock", href: "/stock" }]} />
      <Panel title="Ce que je cherche">
        <div className="space-y-3 px-4">
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((p) => (
              <button key={p.label} type="button" onClick={() => { setCriteria(p.criteria.map((c) => ({ ...c }))); if (p.species !== undefined) setSpecies(p.species); }} className="rounded-full border border-gray-200 px-3 py-1 text-theme-xs text-gray-600 hover:border-brand-300 dark:border-gray-700 dark:text-gray-300">
                {p.label}
              </button>
            ))}
          </div>
          <ul className="space-y-2">
            {criteria.map((c, i) => (
              <li key={i} className="flex flex-wrap items-center gap-2">
                <select aria-label={`Critère ${i + 1} : nutriment`} className={cn(ctl, "min-w-48 flex-1 sm:flex-none")} value={c.key} onChange={(e) => set(i, { key: e.target.value as NutrientKey })}>
                  {NUTRIENTS.map((n) => <option key={n.key} value={n.key}>{n.label}</option>)}
                </select>
                <select aria-label={`Critère ${i + 1} : condition`} className={ctl} value={c.mode} onChange={(e) => set(i, { mode: e.target.value as CriterionMode })}>
                  {MODES.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                </select>
                <DecimalInput aria-label={`Critère ${i + 1} : valeur`} min={0} step="any" inputMode="decimal" className={cn(ctl, "w-32")} value={Number.isFinite(c.value) ? c.value : ""} onChange={(e) => set(i, { value: Number(e.target.value) })} />
                <span className="text-theme-sm text-gray-500">{nutrientDef(c.key).unit === "%" ? "%" : `${nutrientDef(c.key).unit} par kg ou L`}</span>
                <Button size="xs" variant="ghost" onClick={() => setCriteria(criteria.filter((_, j) => j !== i))} disabled={criteria.length === 1}>Retirer</Button>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Button size="sm" variant="outline" onClick={() => setCriteria([...criteria, { key: "vit_a", mode: "min", value: 0 }])}>Ajouter un critère</Button>
            <label className="flex items-center gap-2 text-theme-sm text-gray-700 dark:text-gray-300">
              Tolérance ±
              <input type="range" min={0} max={40} step={5} value={tol} onChange={(e) => setTol(Number(e.target.value))} aria-label="Tolérance" />
              <strong className="w-10 tabular-nums">{tol} %</strong>
            </label>
            <input aria-label="Espèce" className={cn(ctl, "w-44")} placeholder="Espèce (chien, volaille…)" value={species} onChange={(e) => setSpecies(e.target.value)} />
            <label className="flex items-center gap-2 text-theme-sm text-gray-700 dark:text-gray-300">
              <input type="checkbox" checked={stock} onChange={(e) => setStock(e.target.checked)} /> En stock seulement
            </label>
          </div>
          <p className="text-[11px] text-gray-500">« Environ » accepte un écart de ± {tol} % ; « au moins / au plus » montre aussi les produits qui s&apos;en approchent à {tol} % près. {withData} produit(s) ont une composition renseignée (fiche article → Modifier → Composition analytique).</p>
        </div>
      </Panel>

      <Panel title={`${hits.length} produit(s) trouvé(s)`}>
        <div className="px-4">
          {hits.length === 0 ? (
            <EmptyState title="Aucun produit ne correspond" description="Élargissez la tolérance, retirez un critère, ou renseignez la composition de vos aliments dans leur fiche article." />
          ) : (
            <ul className="divide-y divide-gray-100 dark:divide-gray-800">
              {hits.map((h) => {
                const st = productStock(db, h.p.id, undefined, today);
                return (
                  <li key={h.p.id} className="flex flex-wrap items-center gap-3 py-3">
                    <Thumb src={h.p.photo} alt={h.p.name} size="md" fallback={<PillIcon className="size-5" />} />
                    <div className="min-w-0 flex-1 basis-56">
                      <Link href={`/stock/articles/${h.p.id}`} className="font-medium text-gray-900 hover:text-brand-600 dark:text-white">{h.p.name}</Link>
                      <p className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-theme-xs text-gray-600 dark:text-gray-400">
                        {h.details.map((d) => (
                          <span key={d.c.key} className={cn(d.gap > 0.02 && "text-warning-700 dark:text-warning-400")}>
                            {nutrientDef(d.c.key).label} : <strong>{fmtNum(d.v)} {unitOf(d.c.key, h.p.nutrition!.per)}</strong>
                            {d.gap > 0.02 ? ` (écart ${Math.round(d.gap * 100)} %)` : ""}
                          </span>
                        ))}
                      </p>
                    </div>
                    <span className={cn("rounded-full px-2.5 py-0.5 text-theme-xs font-medium", h.match === "exact" ? "bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-300" : "bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-300")}>{h.match === "exact" ? "Correspond" : "Proche"}</span>
                    <div className="w-40 text-end text-theme-xs text-gray-600 dark:text-gray-400">
                      <p className="text-sm font-semibold text-gray-900 dark:text-white">{formatXOF(h.p.salePrice)} <span className="font-normal text-gray-500">/ {h.p.saleUnit.toLowerCase()}</span></p>
                      {h.pricePerKg !== undefined && <p>{formatXOF(h.pricePerKg)} / {h.p.nutrition!.per}</p>}
                      {h.proteinCost !== undefined && <p>{formatXOF(h.proteinCost)} / kg de protéines</p>}
                      <p className={st > 0 ? "" : "text-error-600"}>{st > 0 ? `${st} en stock` : "Rupture"}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </Panel>
    </div>
  );
}
