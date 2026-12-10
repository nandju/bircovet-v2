"use client";

import ComponentCard from "@/components/common/ComponentCard";
import { useMoney } from "@/components/common/Figures";
import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { productStock } from "@/lib/calc";
import { formatXOF } from "@/lib/format";
import { allMolecules } from "@/lib/pharma/state";
import { alternativesOf, economics } from "@/lib/productCompare";
import type { Product } from "@/lib/types";
import { cn } from "@/utils";

/** Produits qui contiennent la même molécule, avec prix, marge et stock, pour choisir ou substituer. */
export default function ProductAlternatives({ product }: { product: Product }) {
  const { db, today } = useDemo();
  const money = useMoney("stock");
  const alts = alternativesOf(db, product);
  const mols = allMolecules(db);
  const names = (product.composition ?? []).map((c) => mols.find((m) => m.id === c.moleculeId)?.name).filter(Boolean) as string[];
  if (!names.length) return null;
  const me = economics(product);
  const rows = [product, ...alts].map((p) => ({ p, eco: economics(p), stock: productStock(db, p.id, undefined, today) }));
  return (
    <ComponentCard
      title={`Même molécule : ${names.join(", ")}`}
      className="lg:col-span-3"
      actions={<Link href={`/stock/comparateur?q=${encodeURIComponent(names[0])}`} className="text-theme-xs font-medium text-brand-600 hover:underline dark:text-brand-400">Ouvrir le comparateur</Link>}
    >
      {!alts.length ? (
        <p className="text-theme-sm text-gray-500">Aucun autre produit du catalogue ne contient cette molécule.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-160 text-theme-sm">
            <thead>
              <tr className="text-theme-xs text-gray-500">
                <th className="py-2 pe-3 text-start font-medium">Produit</th>
                <th className="py-2 pe-3 text-end font-medium">Stock</th>
                <th className="py-2 pe-3 text-end font-medium">Achat</th>
                <th className="py-2 pe-3 text-end font-medium">Vente</th>
                <th className="py-2 text-end font-medium">Marge</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {rows.map(({ p, eco, stock }) => {
                const self = p.id === product.id;
                const better = !self && eco.margin != null && me.margin != null && eco.margin > me.margin;
                return (
                  <tr key={p.id} className={cn(self && "bg-gray-50 dark:bg-white/3")}>
                    <td className="py-2 pe-3">
                      {self ? <span className="font-medium">{p.name} <span className="text-theme-xs font-normal text-gray-500">(cet article)</span></span> : <Link href={`/stock/articles/${p.id}`} className="font-medium text-gray-800 hover:underline dark:text-white/90">{p.name}</Link>}
                      <span className="block text-theme-xs text-gray-500">{[p.laboratory, p.form].filter(Boolean).join(" · ")}</span>
                    </td>
                    <td className={cn("py-2 pe-3 text-end tabular-nums", stock <= 0 && "text-error-600")}>{stock <= 0 ? "Rupture" : stock}</td>
                    <td className="py-2 pe-3 text-end tabular-nums">{money(eco.purchase)}</td>
                    <td className="py-2 pe-3 text-end tabular-nums">{eco.sale ? formatXOF(eco.sale) : "—"}</td>
                    <td className="py-2 text-end tabular-nums">
                      {eco.margin == null ? "—" : <span className={cn(better && "font-medium text-success-600")}>{money(eco.margin)} <span className="text-theme-xs text-gray-500">({Math.round((eco.marginPct ?? 0) * 100)} %)</span></span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </ComponentCard>
  );
}
