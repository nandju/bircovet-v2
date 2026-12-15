"use client";

import Thumb from "@/components/common/Thumb";
import Button from "@/components/ui/button/Button";
import { useMoney } from "@/components/common/Figures";
import { useDemo } from "@/context/DemoStoreContext";
import { PillIcon } from "@/icons";
import { normalize } from "@/lib/format";
import { EXPIRY_REQUIRED, type EntryLine } from "@/lib/services/stockEntryService";
import type { Product } from "@/lib/types";
import { cn } from "@/utils";
import { useId } from "react";
import DecimalInput from "@/components/form/input/DecimalInput";

export type DraftLine = Omit<EntryLine, "unitCost"> & { key: string; unitCost: number | "" };

let seq = 0;
export const newLine = (p?: Pick<Product, "id" | "purchasePrice">): DraftLine => ({ key: `l${++seq}`, productId: p?.id ?? "", lotRef: "", expiryDate: "", qty: 1, unitCost: p ? p.purchasePrice : "", location: "" });

export const toEntry = (l: DraftLine): EntryLine => ({ productId: l.productId, lotRef: l.lotRef, expiryDate: l.expiryDate, qty: l.qty, unitCost: l.unitCost === "" ? undefined : l.unitCost, location: l.location });

const ctl = "h-10 w-full rounded-lg border border-gray-300 bg-transparent px-2.5 text-sm text-gray-800 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";
const lbl = "mb-1 block text-[11px] font-medium text-gray-500";

/** Cherche un article par code ou par nom (« MED-004 — Amoxicilline… » tel que proposé dans la liste). */
export function findProduct(products: Product[], text: string): Product | undefined {
  const t = text.trim();
  if (!t) return undefined;
  const code = t.split(" — ")[0].toLowerCase();
  return products.find((p) => p.code.toLowerCase() === code) ?? products.find((p) => normalize(p.name) === normalize(t));
}

/**
 * Lignes de stock à faire entrer : lot, péremption, quantité, coût, emplacement.
 * `product` fixé : toutes les lignes concernent cet article (création, fiche article).
 * Sinon chaque ligne choisit son article (page de reprise du stock).
 */
export default function LotLinesEditor({ lines, onChange, product, category, unit }: { lines: DraftLine[]; onChange: (l: DraftLine[]) => void; product?: Product; category?: Product["category"]; unit?: string }) {
  const { db, establishment } = useDemo();
  const money = useMoney("stock");
  const listId = useId();
  const locId = useId();
  const products = db.products.filter((p) => p.status === "actif");
  const set = (k: string, patch: Partial<DraftLine>) => onChange(lines.map((l) => (l.key === k ? { ...l, ...patch } : l)));
  const counted = lines.filter((l) => product || l.productId);
  const total = counted.reduce((s, l) => s + (l.qty > 0 ? l.qty : 0) * (typeof l.unitCost === "number" ? l.unitCost : (db.products.find((p) => p.id === l.productId)?.purchasePrice ?? 0)), 0);

  return (
    <div>
      {!product && (
        <datalist id={listId}>
          {products.map((p) => <option key={p.id} value={`${p.code} — ${p.name}`} />)}
        </datalist>
      )}
      <datalist id={locId}>{(establishment?.locations ?? []).map((l) => <option key={l} value={l} />)}</datalist>
      <ul className="space-y-2">
        {lines.map((l, i) => {
          const p = product ?? db.products.find((x) => x.id === l.productId);
          const cat = p?.category ?? category;
          const needExp = !cat || EXPIRY_REQUIRED.includes(cat);
          return (
            <li key={l.key} className="rounded-2xl border border-gray-200 p-3 dark:border-gray-700">
              <div className={cn("grid grid-cols-2 gap-2", product ? "sm:grid-cols-[1fr_1fr_6rem_8rem_1fr_auto]" : "sm:grid-cols-[2fr_1fr_1fr_6rem_8rem_auto]")}>
                {!product && (
                  <div className="col-span-2 sm:col-span-1">
                    <label className={lbl} htmlFor={`${l.key}-p`}>Article</label>
                    <div className="flex items-center gap-2">
                      <Thumb src={p?.photo} alt={p?.name ?? "?"} size="sm" fallback={<PillIcon className="size-4" />} />
                      <input
                        id={`${l.key}-p`}
                        list={listId}
                        className={ctl}
                        placeholder="Code ou nom de l'article"
                        defaultValue={p ? `${p.code} — ${p.name}` : ""}
                        onChange={(e) => {
                          const f = findProduct(products, e.target.value);
                          if (f && f.id !== l.productId) set(l.key, { productId: f.id, unitCost: f.purchasePrice });
                          else if (!f && l.productId) set(l.key, { productId: "" });
                        }}
                      />
                    </div>
                  </div>
                )}
                <div>
                  <label className={lbl} htmlFor={`${l.key}-lot`}>N° de lot</label>
                  <input id={`${l.key}-lot`} className={ctl} value={l.lotRef} placeholder="Facultatif" onChange={(e) => set(l.key, { lotRef: e.target.value })} />
                </div>
                <div>
                  <label className={lbl} htmlFor={`${l.key}-exp`}>Péremption{needExp ? " (conseillée)" : " (facultatif)"}</label>
                  <input id={`${l.key}-exp`} type="date" className={ctl} value={l.expiryDate} onChange={(e) => set(l.key, { expiryDate: e.target.value })} />
                </div>
                <div>
                  <label className={lbl} htmlFor={`${l.key}-q`}>Quantité{p ? ` (${p.stockUnit.toLowerCase()})` : unit ? ` (${unit.toLowerCase()})` : ""}</label>
                  <DecimalInput id={`${l.key}-q`} min={1} inputMode="numeric" className={ctl} value={Number.isFinite(l.qty) ? l.qty : ""} onChange={(e) => set(l.key, { qty: Number(e.target.value) })} />
                </div>
                <div>
                  <label className={lbl} htmlFor={`${l.key}-c`}>Coût unitaire</label>
                  <DecimalInput id={`${l.key}-c`} min={0} step={50} inputMode="numeric" className={ctl} value={l.unitCost} placeholder={p ? String(p.purchasePrice) : "Prix d'achat"} onChange={(e) => set(l.key, { unitCost: e.target.value === "" ? "" : Number(e.target.value) })} />
                </div>
                {product && (
                  <div>
                    <label className={lbl} htmlFor={`${l.key}-loc`}>Emplacement</label>
                    <input id={`${l.key}-loc`} list={locId} className={ctl} value={l.location ?? ""} placeholder={establishment?.locations[0] ?? "Pharmacie"} onChange={(e) => set(l.key, { location: e.target.value })} />
                  </div>
                )}
                <div className="col-span-2 flex items-end justify-end sm:col-span-1">
                  <Button size="sm" variant="ghost" aria-label={`Retirer la ligne ${i + 1}`} disabled={lines.length === 1 && !!product} onClick={() => onChange(lines.filter((x) => x.key !== l.key))}>
                    Retirer
                  </Button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <Button size="sm" variant="outline" onClick={() => onChange([...lines, newLine(product)])}>
          {product ? "Ajouter un autre lot" : "Ajouter une ligne"}
        </Button>
        <span className="text-theme-xs text-gray-500">
          {counted.reduce((s, l) => s + (l.qty > 0 ? l.qty : 0), 0)} unité(s) · valeur {money(total)}
        </span>
      </div>
    </div>
  );
}
