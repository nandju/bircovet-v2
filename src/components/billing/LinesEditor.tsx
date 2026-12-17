"use client";

import { NumberField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { PlusIcon, TrashBinIcon } from "@/icons";
import { docTotal, lineTotal } from "@/lib/calc";
import { formatXOF, uid } from "@/lib/format";
import { effectiveUnit, tariffLine, type AnimalProfile } from "@/lib/tariffs";
import type { InvoiceLine } from "@/lib/types";
import { useMemo } from "react";
import ItemPicker, { netFromPct, pctFromNet, type PickItem } from "./ItemPicker";

/** Éditeur de lignes (produits et services, quantités, prix, remises). */
export default function LinesEditor({ lines, onChange, disabled, profile }: { lines: InvoiceLine[]; onChange: (l: InvoiceLine[]) => void; disabled?: boolean; profile?: AnimalProfile }) {
  const { db, user } = useDemo();
  const tariffs = useMemo(() => (db.tariffs ?? []).filter((t) => t.status === "actif"), [db.tariffs]);
  const isDg = user?.roleId === "dg";
  const set = (i: number, patch: Partial<InvoiceLine>) => onChange(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const delegation = db.settings.discountDelegationPct;
  const items = useMemo<PickItem[]>(() => [
    ...tariffs.map((t) => ({ kind: "tarif" as const, id: t.id, label: t.name, price: t.price })),
    ...db.products.filter((p) => p.status === "actif" && p.salePrice > 0).map((p) => ({ kind: "produit" as const, id: p.id, label: p.name, price: p.salePrice, hint: p.category })),
  ], [tariffs, db.products]);
  return (
    <div className="space-y-2">
      {lines.map((l, i) => (
        <div key={l.id} className="grid grid-cols-2 items-end gap-2 rounded-xl border border-gray-100 p-3 sm:grid-cols-[minmax(0,1fr)_4.5rem_7rem_5.5rem_7rem_7rem_auto] dark:border-gray-800">
          <div className="col-span-2 sm:col-span-1">
            <ItemPicker
              value={l.label}
              items={items}
              disabled={disabled}
              onPick={(it) => {
                if (it.kind === "tarif") {
                  const t = tariffs.find((y) => y.id === it.id);
                  if (t) set(i, { ...tariffLine(t, profile ?? {}, l.qty, l.phase), id: l.id, discountPct: l.discountPct });
                } else {
                  const p = db.products.find((y) => y.id === it.id);
                  set(i, { kind: "produit", productId: it.id, tariffId: undefined, floorUnit: undefined, label: p?.name ?? it.label, unitPrice: p?.salePrice ?? 0 });
                }
              }}
              onText={(text) => { if (text !== l.label) set(i, { label: text, kind: "service", productId: undefined, tariffId: undefined, floorUnit: undefined }); }}
            />
          </div>
          <NumberField label="Qté" value={l.qty} onChange={(x) => set(i, { qty: x })} min={1} disabled={disabled} />
          <NumberField label="Prix unit." value={l.unitPrice} onChange={(x) => set(i, { unitPrice: x })} min={0} step={500} disabled={disabled} />
          <NumberField
            label="Remise %"
            value={l.discountPct}
            onChange={(x) => set(i, { discountPct: Number.isFinite(x) ? x : 0 })}
            min={0}
            max={100}
            disabled={disabled}
            error={l.floorUnit !== undefined ? (effectiveUnit(l) < l.floorUnit - 0.5 ? (isDg ? "Sous le plancher" : "Sous le plancher : DG") : undefined) : l.discountPct > delegation ? "Hors délégation" : undefined}
          />
          <NumberField label="Prix accordé" value={netFromPct(l.unitPrice, l.discountPct)} onChange={(x) => set(i, { discountPct: pctFromNet(l.unitPrice, x) })} min={0} step={500} disabled={disabled || !(l.unitPrice > 0)} />
          <div className="pb-3 text-end text-sm font-medium text-gray-800 dark:text-white/90">{formatXOF(lineTotal(l))}</div>
          {!disabled && (
            <Button size="sm" variant="ghost" onClick={() => onChange(lines.filter((_, j) => j !== i))} title="Retirer" className="mb-1">
              <TrashBinIcon className="size-4" />
            </Button>
          )}
          {l.discountPct > 0 && l.unitPrice > 0 && <p className="col-span-full text-[11px] text-gray-500">Remise : {formatXOF(l.unitPrice * l.qty - lineTotal(l))} ({String(Math.round(l.discountPct * 100) / 100).replace(".", ",")} %) · {formatXOF(l.unitPrice)} → {formatXOF(netFromPct(l.unitPrice, l.discountPct))} l&apos;unité</p>}
          {l.source && <p className="col-span-full text-[11px] text-gray-500">Origine : {l.source.label} ({l.source.kind})</p>}
          {l.floorUnit !== undefined && l.tariffId && (
            <p className="col-span-full text-[11px] text-gray-500">
              {l.label} · prix plancher {formatXOF(l.floorUnit)} par unité{l.unitPrice > 0 ? ` (remise possible jusqu'à ${Math.max(0, Math.floor(((l.unitPrice - l.floorUnit) / l.unitPrice) * 1000) / 10)} % sans le DG)` : ""}
            </p>
          )}
        </div>
      ))}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {!disabled && (
          <Button size="xs" variant="outline" startIcon={<PlusIcon />} onClick={() => onChange([...lines, { id: uid("il"), label: "", kind: "service", qty: 1, unitPrice: 0, discountPct: 0, }])}>
            Ajouter une ligne
          </Button>
        )}
        <p className="ms-auto text-sm font-semibold text-gray-800 dark:text-white/90">Total : {formatXOF(docTotal(lines))}</p>
      </div>
      <p className="text-theme-xs text-gray-500">Tapez 2 ou 3 lettres pour retrouver un acte ou un produit, ou écrivez un libellé libre et son prix. « Prix accordé » calcule la remise en % pour vous. Actes du tarif : remise libre jusqu&apos;au prix plancher, en dessous validation DG. Autres lignes : remise au-delà de {delegation} %, validation DG.</p>
    </div>
  );
}
