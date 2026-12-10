"use client";

import ComponentCard from "@/components/common/ComponentCard";
import { useDemo } from "@/context/DemoStoreContext";
import { docTotal, invoiceTotal, taxAmounts, taxLabel } from "@/lib/calc";
import { formatXOF } from "@/lib/format";
import { setInvoiceTaxes } from "@/lib/services/invoicesService";
import type { Invoice } from "@/lib/types";

/** Appliquer ou non la TVA (ou une autre taxe) à cette vente, tant que la facture est en brouillon. */
export default function InvoiceTaxCard({ inv }: { inv: Invoice }) {
  const { db, run } = useDemo();
  const catalogue = [...new Map([...(db.settings.tax?.taxes ?? []), ...(inv.taxes ?? [])].map((t) => [t.id, t])).values()];
  if (!catalogue.length) return null;
  const on = new Set((inv.taxes ?? []).map((t) => t.id));
  const toggle = (id: string) => run(setInvoiceTaxes, { id: inv.id, taxIds: on.has(id) ? [...on].filter((x) => x !== id) : [...on, id] });
  return (
    <ComponentCard title="Taxes de cette vente" desc={db.settings.tax?.regime ? `Régime : ${db.settings.tax.regime}` : undefined}>
      <div className="space-y-1.5">
        {catalogue.map((t) => {
          const amt = taxAmounts({ lines: inv.lines, taxes: [t] })[0]?.amount ?? 0;
          return (
            <label key={t.id} className="flex items-center justify-between gap-2 text-sm">
              <span className="flex items-center gap-2">
                <input type="checkbox" checked={on.has(t.id)} onChange={() => toggle(t.id)} />
                {taxLabel(t)}
              </span>
              <span className="tabular-nums text-gray-500">{formatXOF(amt)}</span>
            </label>
          );
        })}
      </div>
      <div className="mt-2 space-y-0.5 border-t border-gray-100 pt-2 text-sm dark:border-gray-800">
        <p className="flex justify-between"><span className="text-gray-500">Hors taxes</span><span className="tabular-nums">{formatXOF(docTotal(inv.lines))}</span></p>
        <p className="flex justify-between font-semibold"><span>À payer</span><span className="tabular-nums">{formatXOF(invoiceTotal(inv))}</span></p>
      </div>
      <p className="mt-2 text-theme-xs text-gray-500">Selon le client et la vente (exonération, régime du client), décochez ce qui ne s&apos;applique pas. Les règles fiscales sont à confirmer avec votre comptable.</p>
    </ComponentCard>
  );
}
