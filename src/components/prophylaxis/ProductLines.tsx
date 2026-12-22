"use client";
import {bdShots} from "@/lib/bandDose";
import {BdEdit,BdText} from "./BandTools";

import { useDemo } from "@/context/DemoStoreContext";
import { PlusIcon } from "@/icons";
import { formatXOF, uid } from "@/lib/format";
import { BASIS_LABEL, lineUnits, linePrice, stockOf } from "@/lib/prophylaxisCost";
import type { ProphyProduct } from "@/lib/types";
import { cn } from "@/utils";
import { useMemo } from "react";
import DecimalInput from "@/components/form/input/DecimalInput";

const cell = "h-9 w-full rounded-lg border border-gray-300 bg-white px-2 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";
const OTHER = "__autre__";

/**
 * Produits d'une action : un ou plusieurs principaux (montrés au propriétaire, comptés dans le coût)
 * et des équivalents (remplacement en cas de rupture, jamais imprimés pour le propriétaire).
 */
export default function ProductLines({ lines, onChange, count, frozen = false,plan }: { plan?:import("@/lib/types").ProphylaxisPlan; lines: ProphyProduct[]; onChange: (l: ProphyProduct[]) => void; count: number; frozen?: boolean }) {
  const { db, establishment, today } = useDemo();
  const products = useMemo(() => db.products.filter((p) => p.status === "actif").sort((a, b) => a.name.localeCompare(b.name)), [db.products]);
  const set = (i: number, patch: Partial<ProphyProduct>) => onChange(lines.map((l, k) => (k === i ? { ...l, ...patch } : l)));
  const add = (role: ProphyProduct["role"]) => onChange([...lines, { id: uid("ppr"), role, name: "", basis: "par_sujet", qty: 1 }]);
  const sorted = lines.map((l, i) => ({ l, i })).sort((a, b) => (a.l.role === b.l.role ? 0 : a.l.role === "principal" ? -1 : 1));
  return (
    <div className="space-y-2">
      {sorted.map(({ l, i }) => {
        const prod = l.productId ? db.products.find((x) => x.id === l.productId) : undefined;
        const price = l.measure?.shot??linePrice(db, l, frozen);
        const units = l.measure?.shot!=null?bdShots(l.measure,count):lineUnits(l, count);
        const stock = stockOf(db, l, establishment?.id, today);
        const free = !l.productId;
        return (
          <div key={l.id} className={cn("grid grid-cols-2 gap-2 rounded-xl border p-2 sm:grid-cols-12", l.role === "principal" ? "border-gray-200 bg-white dark:border-gray-700 dark:bg-white/3" : "border-dashed border-warning-300 bg-warning-25 dark:border-warning-700 dark:bg-warning-500/5")}>
            <select aria-label="Rôle du produit" className={cn(cell, "sm:col-span-2")} value={l.role} onChange={(e) => set(i, { role: e.target.value as ProphyProduct["role"],measure:undefined })}>
              <option value="principal">Principal</option>
              <option value="equivalent">Équivalent (rupture)</option>
            </select>
            <select
              aria-label="Produit de la pharmacie"
              className={cn(cell, "sm:col-span-4")}
              value={l.productId ?? (l.name || free ? OTHER : "")}
              onChange={(e) => {
                const v = e.target.value;
                if (v === OTHER) set(i, { measure:undefined,productId: undefined, name: l.productId ? "" : l.name });
                else {
                  const p = products.find((x) => x.id === v);
                  set(i, { measure:undefined,productId: v || undefined, name: p?.name ?? "", unit: p?.saleUnit, unitPrice: undefined });
                }
              }}
            >
              <option value="">Choisir un produit de la pharmacie…</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.name} · {formatXOF(p.salePrice)} / {p.saleUnit}</option>
              ))}
              <option value={OTHER}>Produit hors catalogue (saisie libre)</option>
            </select>
            {free && (
              <>
                <input aria-label="Nom du produit" className={cn(cell, "sm:col-span-3")} placeholder="Nom du produit" value={l.name} onChange={(e) => set(i, { name: e.target.value })} />
                <DecimalInput aria-label="Prix de vente unitaire" min={0} className={cn(cell, "sm:col-span-2")} placeholder="Prix FCFA" value={l.unitPrice ?? ""} onChange={(e) => set(i, { unitPrice: e.target.value === "" ? undefined : Number(e.target.value) })} />
                <input aria-label="Unité" className={cn(cell, "sm:col-span-1")} placeholder="unité" value={l.unit ?? ""} onChange={(e) => set(i, { unit: e.target.value })} />
              </>
            )}
            <BdEdit line={l} count={count} plan={plan} set={patch=>set(i,patch)}/>
            {!l.measure&&<><div className={cn("flex items-center gap-1", free ? "sm:col-span-2" : "sm:col-span-2")}>
              <DecimalInput aria-label="Quantité" min={0} step="any" className={cell} value={Number.isFinite(l.qty) ? l.qty : ""} onChange={(e) => set(i, { qty: e.target.value === "" ? NaN : Number(e.target.value) })} />
              <span className="shrink-0 text-theme-xs text-gray-500">{prod?.saleUnit ?? l.unit ?? "u."}</span>
            </div>
            <select aria-label="Calcul de la quantité" className={cn(cell, "sm:col-span-2")} value={l.basis} onChange={(e) => set(i, { basis: e.target.value as ProphyProduct["basis"], per: e.target.value === "pour_n" ? l.per || 1000 : undefined })}>
              {(Object.keys(BASIS_LABEL) as ProphyProduct["basis"][]).map((b) => <option key={b} value={b}>{BASIS_LABEL[b]}</option>)}
            </select>
            {l.basis === "pour_n" && (
              <div className="flex items-center gap-1 sm:col-span-2">
                <span className="shrink-0 text-theme-xs text-gray-500">pour</span>
                <DecimalInput aria-label="Nombre d'animaux couverts" min={1} className={cell} value={l.per ?? ""} onChange={(e) => set(i, { per: e.target.value === "" ? undefined : Number(e.target.value) })} />
                <span className="shrink-0 text-theme-xs text-gray-500">animaux</span>
              </div>
            )}
            </>}
            <div className="col-span-2 flex flex-wrap items-center justify-between gap-2 sm:col-span-12">
              <span className="text-theme-xs text-gray-600 dark:text-gray-400">
                {l.role === "principal" ? (
                  <>
                    {count} {count > 1 ? "animaux" : "animal"} → <strong>{Number.isFinite(units) ? Number(units.toFixed(6)) : "—"} {l.measure?.shot!=null?"injection(s)":prod?.saleUnit ?? l.unit ?? "unité(s)"}</strong>
                    {price !== undefined ? <> × {formatXOF(price)} = <strong>{formatXOF(Math.round(price * units))}</strong></> : <span className="text-warning-700"> · prix inconnu</span>}
                  </>
                ) : (
                  <>Proposé seulement si le produit principal manque · {price !== undefined ? `${formatXOF(price)} / ${prod?.saleUnit ?? l.unit ?? "unité"}` : "prix inconnu"}</>
                )}
                {stock !== undefined && <span className={cn("ms-2 rounded-full px-1.5 py-0.5 text-[10px] font-medium", stock > 0 ? "bg-success-50 text-success-700 dark:bg-success-500/10 dark:text-success-300" : "bg-error-50 text-error-700 dark:bg-error-500/10 dark:text-error-300")}>{stock > 0 ? `en stock : ${stock}` : "rupture"}</span>}
              </span>
              <span className="flex items-center gap-2">
                <BdText label="Remarque sur le produit" value={l.note??""} set={note=>set(i,{note})}/>
                <button type="button" aria-label="Retirer le produit" className="h-8 rounded-lg px-2 text-gray-400 hover:bg-error-50 hover:text-error-600" onClick={() => onChange(lines.filter((_, k) => k !== i))}>✕</button>
              </span>
            </div>
          </div>
        );
      })}
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => add("principal")} className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1.5 text-theme-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"><PlusIcon className="size-3.5" /> Produit principal</button>
        <button type="button" onClick={() => add("equivalent")} className="inline-flex items-center gap-1 rounded-lg border border-dashed border-warning-300 px-2.5 py-1.5 text-theme-xs font-medium text-warning-700 hover:bg-warning-25 dark:border-warning-700 dark:text-warning-300"><PlusIcon className="size-3.5" /> Équivalent en cas de rupture</button>
      </div>
    </div>
  );
}

/** Petit résumé du coût d'une action (principaux seulement). */
export function stepCostText(db: ReturnType<typeof useDemo>["db"], lines: ProphyProduct[] | undefined, count: number, frozen = false) {
  const p = (lines ?? []).filter((l) => l.role === "principal");
  if (!p.length) return "";
  const total = p.reduce((s, l) => s + Math.round((linePrice(db, l, frozen) ?? 0) * lineUnits(l, count)), 0);
  return formatXOF(total);
}
