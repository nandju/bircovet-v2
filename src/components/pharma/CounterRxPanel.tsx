"use client";

/**
 * Comptoir : les ordonnances à servir. Après la consultation, l'assistant retrouve l'ordonnance, les médicaments
 * prescrits avec leur prix, la facture de la consultation, et charge le tout dans le panier.
 * Il décoche ce que le client ne prend pas : ces lignes sont gardées pour le rappel.
 */
import {ruralLabel} from "@/lib/ruralOrder";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { docTotal, invoiceBalance, invoiceTotal } from "@/lib/calc";
import { formatDate, formatXOF } from "@/lib/format";
import { createGroupedInvoice, validateInvoice } from "@/lib/services/invoicesService";
import { validatePrescriptionOrder } from "@/lib/services/prescriptionsService";
import type { DemoDB, Prescription } from "@/lib/types";
import { cn } from "@/utils";
import { useMemo, useState } from "react";

export interface RxServe {
  clientId: string;
  lines: { productId: string; qty: number; unitPrice: number; discountPct: number; rxId: string }[];
  settleInvoiceIds: string[];
  orderCode: string;
}

const OPEN: Prescription["status"][] = ["brouillon", "a_valider", "validee", "partiellement_delivree"];
const rest = (r: Prescription) => (r.external ? 0 : r.quantity - r.deliveries.reduce((s, x) => s + x.qty, 0));

/** Ordonnances encore à servir (lignes non remises), les plus récentes d'abord. */
export function ordersToServe(db: DemoDB, clientId?: string, days = 45) {
  const since = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);
  const m = new Map<string, Prescription[]>();
  for (const r of db.prescriptions) {
    if (!OPEN.includes(r.status) || rest(r) <= 0 || r.billedInvoiceId || r.skipClosedAt || r.date.slice(0, 10) < since || (clientId && r.clientId !== clientId)) continue;
    const k = r.orderId ?? r.id;
    m.set(k, [...(m.get(k) ?? []), r]);
  }
  return [...m.values()].map((ls) => ls.sort((a, b) => (a.lineNo ?? 0) - (b.lineNo ?? 0))).sort((a, b) => b[0].date.localeCompare(a[0].date));
}

export default function CounterRxPanel({ clientId, hide, onServe, open, onToggle }: { clientId?: string; /** Consultations déjà dans « À régler ». */ hide?: Set<string>; onServe: (s: RxServe) => void; open: boolean; onToggle: (open: boolean) => void }) {
  const { db, run, can } = useDemo();
  const [all, setAll] = useState(false);
  const orders = useMemo(() => ordersToServe(db, clientId).filter((ls) => !hide?.has(ls[0]!.consultationId ?? "")), [db, clientId, hide]);
  const shown = all ? orders : orders.slice(0, 4);
  if (!orders.length) return null;
  return (
    <section aria-label="Ordonnances à servir" className="rounded-3xl border border-brand-200 bg-brand-25 px-4 py-2 sm:px-5 dark:border-brand-900 dark:bg-brand-500/5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="min-w-0 flex-1">
          <button type="button" aria-expanded={open} onClick={() => onToggle(!open)} className="flex min-h-11 w-full items-center gap-2 text-start text-base font-semibold text-gray-800 dark:text-white/90">
            <span>Ordonnances à servir ({orders.length}){clientId ? " pour ce client" : ""}</span>
            <span aria-hidden className={cn("text-brand-600 transition-transform", open && "rotate-180")}>▾</span>
          </button>
        </h2>
        {open && orders.length > 4 && <button type="button" onClick={() => setAll(!all)} className="text-theme-xs font-medium text-brand-600">{all ? "Moins" : `Voir les ${orders.length}`}</button>}
      </div>
      {open && <ul className="mt-1 mb-2 grid grid-cols-1 gap-3 lg:grid-cols-2">
        {shown.map((ls) => {
          const first = ls[0];
          const p = db.patients.find((x) => x.id === first.patientId);
          const c = db.clients.find((x) => x.id === first.clientId);
          const vet = db.users.find((u) => u.id === first.vetId);
          const validated = ls.every((r) => r.status === "validee" || r.status === "partiellement_delivree");
          const cons = first.consultationId ? db.consultations.find((x) => x.id === first.consultationId) : undefined;
          const inv = cons?.invoiceId ? db.invoices.find((i) => i.id === cons.invoiceId) : undefined;
          const invDue = inv && inv.status === "validee" ? Math.max(0, invoiceBalance(db, inv)) : 0;
          const actsTotal = cons && !cons.invoiceId ? cons.acts.reduce((s, a) => s + a.qty * a.unitPrice, 0) : 0;
          const meds = ls.map((r) => ({ r, prod: db.products.find((x) => x.id === r.productId), q: rest(r) }));
          const medsTotal = meds.reduce((s, m) => s + m.q * (m.r.unitPrice ?? m.prod?.salePrice ?? 0), 0);
          const skipped = ls.some((r) => r.counterSkippedAt);
          return (
            <li key={first.orderId ?? first.id} className="rounded-2xl border border-gray-200 bg-white p-3 dark:border-gray-800 dark:bg-gray-900">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-gray-900 dark:text-white">{ruralLabel(first.rural)??p?.name ?? "Animal"} · {c?.name ?? ""}</p>
                  <p className="text-theme-xs text-gray-500">{first.orderCode ?? first.code} · {formatDate(first.date)} · {vet?.name ?? ""}{skipped ? " · déjà en partie non pris" : ""}</p>
                </div>
                <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", validated ? "bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-300" : "bg-warning-50 text-warning-800 dark:bg-warning-500/15 dark:text-warning-300")}>{validated ? "Validée" : "À valider"}</span>
              </div>
              <ul className="mt-2 space-y-0.5 text-theme-sm">
                {meds.map(({ r, prod, q }) => (
                  <li key={r.id} className="flex justify-between gap-2">
                    <span className="min-w-0 truncate text-gray-700 dark:text-gray-300">{prod?.brandName ?? prod?.name ?? "Produit"} × {q}<span className="text-theme-xs text-gray-500"> · {r.dose}{r.duration ? `, ${r.duration}` : ""}</span></span>
                    <span className="shrink-0 tabular-nums text-gray-600 dark:text-gray-400">{prod?.salePrice ? formatXOF(q * prod.salePrice) : "prix ?"}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-2 space-y-0.5 border-t border-gray-100 pt-2 text-theme-xs dark:border-gray-800">
                <p className="flex justify-between"><span className="text-gray-500">Médicaments</span><span className="tabular-nums">{formatXOF(medsTotal)}</span></p>
                {inv && <p className="flex justify-between"><span className="text-gray-500">Consultation {inv.code}{inv.status !== "validee" ? " (brouillon, à valider à l'accueil)" : invDue ? " · reste dû" : " · réglée"}</span><span className="tabular-nums">{formatXOF(inv.status === "validee" ? invDue : invoiceTotal(inv))}</span></p>}
                {cons && !cons.invoiceId && actsTotal > 0 && (
                  <p className="flex flex-wrap items-center justify-between gap-1">
                    <span className="text-warning-700 dark:text-warning-400">Actes de la consultation non facturés ({formatXOF(actsTotal)})</span>
                    {cons.fromQuickRx&&cons.context==="clinique"&&can("facturation","create")?<strong>Inclus au panier</strong>:can("facturation", "create") && (
                      <button type="button" onClick={() => { const r = run(createGroupedInvoice, { clientId: cons.clientId, consultationIds: [cons.id], actsOnly: true, split: false }); if (r.ok && r.data && can("facturation", "validate")) run(validateInvoice, { id: r.data }); }} className="font-medium text-brand-600 hover:underline">Facturer les actes</button>
                    )}
                  </p>
                )}
                <p className="flex justify-between text-sm font-semibold text-gray-900 dark:text-white"><span>Total prévu</span><span className="tabular-nums">{formatXOF(medsTotal + invDue+(cons?.fromQuickRx&&cons.context==="clinique"&&can("facturation","create")?actsTotal:0))}</span></p>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Button size="sm" onClick={() => onServe({ clientId: first.clientId, orderCode: first.orderCode ?? first.code, settleInvoiceIds: inv && invDue > 0 ? [inv.id] : [], lines: meds.filter((m) => m.prod && m.q > 0).map((m) => ({ productId: m.r.productId, qty: m.q, unitPrice: m.r.unitPrice ?? m.prod!.salePrice, discountPct: 0, rxId: m.r.id })) })}>{validated ? "Servir : charger dans le panier" : "Servir quand même"}</Button>
                {!validated && can("prescriptions", "validate") && first.orderId && (
                  <Button size="sm" variant="soft" onClick={() => run(validatePrescriptionOrder, { orderId: first.orderId! })}>Valider l&apos;ordonnance</Button>
                )}
                {!validated && <span className="text-theme-xs text-warning-700 dark:text-warning-400">Pas encore validée : servez-la, {vet?.name ?? "le vétérinaire"} et le DG seront prévenus pour vérifier.</span>}
                {cons && <Link href={`/consultations/${cons.id}`} className="text-theme-xs font-medium text-brand-600 hover:underline">Voir la consultation</Link>}
              </div>
            </li>
          );
        })}
      </ul>}
    </section>
  );
}
