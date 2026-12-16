"use client";

import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useRouter } from "@/i18n/navigation";
import { docTotal, invoiceTotal } from "@/lib/calc";
import { formatXOF, uid } from "@/lib/format";
import { invoiceCareCase } from "@/lib/services/careService";
import type { CareCase, InvoiceLine } from "@/lib/types";
import { useState } from "react";
import DecimalInput from "@/components/form/input/DecimalInput";

const inp = "h-9 w-full rounded-lg border border-gray-300 bg-transparent px-2 text-sm text-gray-800 dark:border-gray-700 dark:text-white/90";

/**
 * Facturer depuis la prise en charge : actes (visite, consultation d'élevage…) et produits utilisés, pré-remplis,
 * modifiables, puis une facture brouillon pour le client de l'exploitation.
 */
export default function CareInvoicePanel({ c }: { c: CareCase }) {
  const { db, run, can } = useDemo();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [lines, setLines] = useState<InvoiceLine[]>([]);
  const inv = c.invoiceId ? db.invoices.find((i) => i.id === c.invoiceId && i.status !== "annulee") : undefined;
  if (!can("facturation", "create")) return null;

  const start = () => {
    const tariffs = (db.tariffs ?? []).filter((t) => t.status === "actif");
    const visit = tariffs.find((t) => /visite|déplacement|consultation.*(élevage|ferme)|élevage/i.test(t.name));
    const acts: InvoiceLine[] = visit
      ? [{ id: uid("il"), label: visit.name, kind: "service", qty: 1, unitPrice: visit.price, discountPct: 0, tariffId: visit.id, floorUnit: visit.floorPrice }]
      : [{ id: uid("il"), label: `Prise en charge en élevage ${c.code}`, kind: "service", qty: 1, unitPrice: 0, discountPct: 0 }];
    const products: InvoiceLine[] = c.treatments.map((t) => {
      const p = t.productId ? db.products.find((x) => x.id === t.productId) : undefined;
      return { id: uid("il"), label: p?.brandName ?? p?.name ?? t.product, kind: p ? "produit" : "service", productId: p?.id, qty: 1, unitPrice: p?.salePrice ?? 0, discountPct: 0 };
    });
    setLines([...acts, ...products]);
    setOpen(true);
  };
  const set = (id: string, patch: Partial<InvoiceLine>) => setLines((ls) => ls.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  const create = () => {
    const r = run(invoiceCareCase, { caseId: c.id, lines });
    if (r.ok && r.data) router.push(`/facturation/factures/${r.data}`);
  };

  if (inv)
    return (
      <p className="rounded-xl bg-gray-50 px-3 py-2 text-theme-sm text-gray-700 dark:bg-white/5 dark:text-gray-300">
        Facturée : <button type="button" className="font-medium text-brand-600 hover:underline" onClick={() => router.push(`/facturation/factures/${inv.id}`)}>{inv.code}</button> · {formatXOF(invoiceTotal(inv))}
      </p>
    );
  if (!open)
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" onClick={start}>Facturer cette prise en charge</Button>
        <span className="text-theme-xs text-gray-500">Actes et produits utilisés, modifiables avant la facture.</span>
      </div>
    );
  return (
    <section className="space-y-2 rounded-2xl border border-brand-200 p-3 dark:border-brand-500/30">
      <h4 className="text-sm font-semibold text-gray-800 dark:text-white/90">Facture de la prise en charge</h4>
      <div className="space-y-1.5">
        {lines.map((l) => (
          <div key={l.id} className="grid grid-cols-[1fr_4.5rem_7rem_2rem] items-center gap-1.5">
            <input className={inp} value={l.label} onChange={(e) => set(l.id, { label: e.target.value })} aria-label="Libellé" />
            <DecimalInput className={inp} min={0} step={0.5} value={l.qty} onChange={(e) => set(l.id, { qty: Number(e.target.value) })} aria-label={`Quantité ${l.label}`} />
            <DecimalInput className={inp} min={0} step={500} value={l.unitPrice} onChange={(e) => set(l.id, { unitPrice: Number(e.target.value) })} aria-label={`Prix unitaire ${l.label}`} />
            <button type="button" onClick={() => setLines((ls) => ls.filter((x) => x.id !== l.id))} className="text-error-600" aria-label={`Retirer ${l.label}`}>×</button>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="xs" variant="ghost" onClick={() => setLines((ls) => [...ls, { id: uid("il"), label: "", kind: "service", qty: 1, unitPrice: 0, discountPct: 0 }])}>+ Ligne</Button>
        <span className="ms-auto text-sm font-semibold">{formatXOF(docTotal(lines))}</span>
        <Button size="sm" variant="outline" onClick={() => setOpen(false)}>Annuler</Button>
        <Button size="sm" onClick={create} disabled={!lines.some((l) => l.qty > 0 && l.label.trim())}>Créer la facture</Button>
      </div>
      <p className="text-theme-xs text-gray-500">Les quantités de produits sont celles vendues ou utilisées : vérifiez-les. La facture suit ensuite le circuit habituel (validation, FNE, paiement).</p>
    </section>
  );
}
