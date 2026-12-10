"use client";

import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { useDemo } from "@/context/DemoStoreContext";
import { formatXOF } from "@/lib/format";
import { margins, stockPotential } from "@/lib/margins";
import { labelOf } from "@/lib/labels";
import { useMemo, useState } from "react";
import { cn } from "@/utils";
import { MarginsCard, rateTone, usePeriod } from "./MarginsParts";

export default function MarginsPage() {
  const { db, today, can } = useDemo();
  const [cat, setCat] = useState("");
  const pot = useMemo(() => stockPotential(db, today), [db, today]);
  const potRows = cat ? pot.rows.filter((r) => r.category === cat) : pot.rows;
  const potCats = [...new Set(pot.rows.map((r) => r.category))];
  const { period, label, picker } = usePeriod("mois");
  const m = margins(db, period);
  return (
    <div className="space-y-4 md:space-y-6">
      <PageBreadcrumb pageTitle="Marges" subtitle="Ce que rapportent réellement vos ventes et vos prestations, après coût d'achat des produits" trail={[{ label: "Rapports", href: "/rapports" }]} />
      <div className="grid grid-cols-1 gap-4 2xl:grid-cols-2">
        <MarginsCard link={false} />
        <section className="rounded-3xl border border-gray-200/70 bg-white p-5 shadow-cliva dark:border-gray-800 dark:bg-white/3">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">Marge par article vendu · {label}</h3>
            {picker}
          </div>
          <div className="custom-scrollbar max-h-[34rem] overflow-auto">
            <table className="min-w-full text-sm [&_td+td]:ps-3 [&_th+th]:ps-3 [&_td]:whitespace-nowrap">
              <thead className="sticky top-0 bg-white dark:bg-gray-900"><tr className="text-theme-xs text-gray-500">{["Article", "Qté", "CA", "Coût", "Marge", "Taux"].map((h, i) => <th key={h} className={cn("py-2 font-medium", i ? "text-end" : "text-start")}>{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {m.products.map((p) => (
                  <tr key={p.id}>
                    <td className="py-1.5 pe-3 !whitespace-normal text-gray-800 dark:text-white/90">{p.name}</td>
                    <td className="py-1.5 text-end tabular-nums">{p.qty}</td>
                    <td className="py-1.5 text-end tabular-nums">{formatXOF(p.revenue)}</td>
                    <td className="py-1.5 text-end text-theme-xs tabular-nums text-gray-500">{formatXOF(p.cost)}</td>
                    <td className={cn("py-1.5 text-end font-medium tabular-nums", rateTone(p.rate))}>{formatXOF(p.margin)}</td>
                    <td className={cn("py-1.5 text-end tabular-nums", rateTone(p.rate))}>{p.rate ?? 0} %</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!m.products.length && <p className="py-8 text-center text-sm text-gray-500">Aucune vente sur la période.</p>}
          </div>
          {m.products.some((p) => (p.rate ?? 0) < 15) && <p className="mt-3 rounded-xl bg-warning-25 p-3 text-theme-xs text-warning-800 dark:bg-warning-500/10 dark:text-warning-300">Articles à faible marge (moins de 15 %) : revoyez leur prix de vente ou négociez le prix d&apos;achat.</p>}
        </section>
      </div>
      {can("stock", "figures") && (
        <section className="rounded-3xl border border-gray-200/70 bg-white p-5 shadow-cliva dark:border-gray-800 dark:bg-white/3">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">Si tout le stock était vendu</h3>
              <p className="text-theme-xs text-gray-500">Stock utilisable × prix de vente affiché, moins le coût d&apos;achat. Un repère : les remises, la casse et les périmés le réduisent.</p>
            </div>
            <label className="text-theme-xs text-gray-500">
              <span className="sr-only">Catégorie</span>
              <select value={cat} onChange={(e) => setCat(e.target.value)} className="h-9 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700">
                <option value="">Toutes catégories</option>
                {potCats.map((c) => <option key={c} value={c}>{labelOf("category", c)}</option>)}
              </select>
            </label>
          </div>
          <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[
              ["Valeur d'achat du stock", potRows.reduce((s, r) => s + r.costValue, 0)],
              ["Valeur au prix de vente", potRows.reduce((s, r) => s + r.saleValue, 0)],
              ["Gain potentiel", potRows.reduce((s, r) => s + r.gain, 0)],
            ].map(([l, v], i) => (
              <div key={l as string} className={cn("rounded-2xl p-3", i === 2 ? "bg-success-50 dark:bg-success-500/10" : "bg-gray-50 dark:bg-white/5")}>
                <p className="text-theme-xs text-gray-500">{l}</p>
                <p className={cn("text-xl font-semibold tabular-nums", i === 2 ? "text-success-700 dark:text-success-300" : "text-gray-900 dark:text-white")}>{formatXOF(v as number)}</p>
              </div>
            ))}
          </div>
          <div className="custom-scrollbar max-h-[30rem] overflow-auto">
            <table className="min-w-full text-sm [&_td+td]:ps-3 [&_th+th]:ps-3 [&_td]:whitespace-nowrap">
              <thead className="sticky top-0 bg-white dark:bg-gray-900"><tr className="text-theme-xs text-gray-500">{["Article", "Stock", "Marge unitaire", "Taux", "Valeur d'achat", "Valeur de vente", "Gain potentiel"].map((h, i) => <th key={h} className={cn("py-2 font-medium", i ? "text-end" : "text-start")}>{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {potRows.map((r) => (
                  <tr key={r.id}>
                    <td className="py-1.5 pe-3 !whitespace-normal text-gray-800 dark:text-white/90">{r.name}<span className="block text-[11px] text-gray-500">{labelOf("category", r.category)}</span></td>
                    <td className="py-1.5 text-end tabular-nums">{r.stock}</td>
                    <td className={cn("py-1.5 text-end tabular-nums", rateTone(r.rate))}>{formatXOF(r.unitMargin)}</td>
                    <td className={cn("py-1.5 text-end tabular-nums", rateTone(r.rate))}>{r.rate ?? 0} %</td>
                    <td className="py-1.5 text-end text-theme-xs tabular-nums text-gray-500">{formatXOF(r.costValue)}</td>
                    <td className="py-1.5 text-end tabular-nums">{formatXOF(r.saleValue)}</td>
                    <td className={cn("py-1.5 text-end font-medium tabular-nums", r.gain < 0 ? "text-error-600" : "text-success-700 dark:text-success-400")}>{formatXOF(r.gain)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!potRows.length && <p className="py-8 text-center text-sm text-gray-500">Aucun article en stock avec un prix de vente.</p>}
          </div>
          {potRows.some((r) => r.gain < 0) && <p className="mt-3 rounded-xl bg-error-50 p-3 text-theme-xs text-error-700 dark:bg-error-500/10 dark:text-error-300">Certains articles se vendent sous leur prix d&apos;achat : revoyez leur prix.</p>}
        </section>
      )}
    </div>
  );
}
