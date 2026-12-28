"use client";

import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { userName } from "@/lib/calc";
import { counterQueue, forgottenVisits, type CounterDue } from "@/lib/counterDue";
import { formatDate, formatXOF } from "@/lib/format";
import { counterCheckout, counterCredit, recallFromCounter, sendToCounter } from "@/lib/services/counterDueService";
import { useState } from "react";
import CounterPayModal from "./CounterPayModal";
import type { RxServe } from "./CounterRxPanel";

const hour = (iso: string) => iso.slice(11, 16).replace(":", " h ");

/** Comptoir : les consultations envoyées par le vétérinaire, à encaisser en une fois. */
export default function CounterDuePanel({ onServe }: { onServe: (s: RxServe) => void }) {
  const { db, run, can, today, establishment } = useDemo();
  const [pay, setPay] = useState<CounterDue | null>(null);
  const [older, setOlder] = useState(false);
  const queue = counterQueue(db, establishment?.id);
  const forgotten = forgottenVisits(db, today, establishment?.id);
  if (!queue.length && !forgotten.length && !pay) return null;
  const canPay = can("encaissement", "create");
  const pet = (id: string) => db.patients.find((p) => p.id === id)?.name ?? "Animal";
  const med = (id?: string) => { const p = db.products.find((x) => x.id === id); return p?.brandName ?? p?.name ?? "Produit"; };
  const ids = (x: CounterDue) => x.consultations.map((c) => c.id);
  /** Grande page de vente : quantités, remises. */
  const collect = (x: CounterDue) => {
    const r = run(counterCheckout, { consultationIds: ids(x) }, { silent: true });
    if (!r.ok || !r.data) return run(counterCheckout, { consultationIds: ids(x) }); // affiche le motif du refus
    setPay(null);
    onServe({ clientId: x.clientId, orderCode: [...new Set(x.meds.map((m) => m.rx.orderCode ?? m.rx.code))].join(", "), settleInvoiceIds: r.data.invoiceIds, lines: x.meds.map((m) => ({ productId: m.rx.productId, qty: m.qty, unitPrice: m.price, discountPct: 0, rxId: m.rx.id })) });
  };
  return (
    <section aria-label="Consultations à régler" id="a-regler" data-testid="counter-due" className="scroll-mt-24 space-y-3 rounded-3xl border border-brand-200 bg-white p-4 shadow-cliva sm:p-5 dark:border-brand-900 dark:bg-white/3">
      <h2 className="text-base font-semibold text-gray-900 dark:text-white">À régler ({queue.length})</h2>
      {queue.length === 0 && <p className="text-sm text-gray-500">Aucune consultation en attente de règlement.</p>}
      {!canPay && queue.length > 0 && <p className="rounded-xl bg-warning-50 p-2.5 text-sm text-warning-800 dark:bg-warning-500/10 dark:text-warning-300">Votre profil ne peut pas encaisser. Le directeur peut donner ce droit : « Encaisser une facture ».</p>}
      <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {queue.map((x) => {
          const client = db.clients.find((c) => c.id === x.clientId);
          const first = x.consultations[0]!.counter!;
          const paidPart = x.invoices.some((i) => i.inv.status !== "brouillon" && i.inv.status !== "a_valider");
          return (
            <li key={x.clientId} className="flex flex-col gap-2 rounded-2xl border border-gray-200 p-3 dark:border-gray-800">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-gray-900 dark:text-white">{client?.name ?? "Client"}</p>
                  <p className="text-theme-xs text-gray-500">{x.consultations.map((c) => pet(c.patientId)).join(", ")} · envoyé {first.sentAt.slice(0, 10) === today ? `à ${hour(first.sentAt)}` : `le ${formatDate(first.sentAt)}`} par {userName(db, first.byId)}</p>
                </div>
                <strong className="shrink-0 text-lg tabular-nums text-gray-900 dark:text-white">{formatXOF(x.total)}</strong>
              </div>
              {x.consultations.map((c) => c.counter?.note).filter(Boolean).map((n, i) => <p key={i} className="rounded-lg bg-warning-50 px-2.5 py-1.5 text-theme-xs text-warning-800 dark:bg-warning-500/10 dark:text-warning-300">{n}</p>)}
              <ul className="space-y-0.5 text-theme-sm text-gray-700 dark:text-gray-300">
                {x.acts > 0 && x.consultations.filter((c) => !c.invoiceId).flatMap((c) => c.acts.filter((a) => a.unitPrice > 0).map((a) => <li key={`${c.id}-${a.id}`} className="flex justify-between gap-3"><span className="min-w-0">{a.label}{a.qty > 1 ? ` × ${a.qty}` : ""}{x.consultations.length > 1 ? <span className="text-gray-500"> · {pet(c.patientId)}</span> : null}</span><span className="shrink-0 tabular-nums">{formatXOF(a.qty * a.unitPrice)}</span></li>))}
                {x.invoices.map(({ inv, due }) => <li key={inv.id} className="flex justify-between gap-3"><Link href={`/facturation/factures/${inv.id}`} className="min-w-0 text-brand-600 hover:underline">Facture {inv.code}{inv.status === "brouillon" || inv.status === "a_valider" ? "" : " · reste à payer"}</Link><span className="shrink-0 tabular-nums">{formatXOF(due)}</span></li>)}
                {x.meds.map((m) => <li key={m.rx.id} className="flex justify-between gap-3"><span className="min-w-0">{med(m.rx.productId)} × {m.qty} <span className="text-gray-500">(médicament)</span></span><span className="shrink-0 tabular-nums">{m.price ? formatXOF(m.qty * m.price) : "prix ?"}</span></li>)}
              </ul>
              {x.toHandOver.length > 0 && <p className="text-theme-xs text-warning-800 dark:text-warning-300">Déjà sur la facture, à remettre au client : {x.toHandOver.map((r) => med(r.productId)).join(", ")}. <Link href={`/consultations/${x.toHandOver[0]!.consultationId}`} className="font-medium underline">Délivrer</Link></p>}
              <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
                {canPay && <Button size="sm" onClick={() => setPay(x)}>{x.meds.length ? "Encaisser et servir" : "Encaisser"}</Button>}
                {canPay && !x.meds.length && !client?.isWalkIn && <Button size="sm" variant="outline" onClick={() => run(counterCredit, { consultationIds: ids(x) })}>{paidPart ? "Laisser le reste à crédit" : "À crédit"}</Button>}
                <Link href={`/consultations/${x.consultations[0]!.id}`} className="text-theme-sm font-medium text-brand-600 hover:underline">Voir la fiche</Link>
                <button type="button" className="ms-auto text-theme-xs text-gray-500 hover:underline" onClick={() => run(recallFromCounter, { consultationIds: ids(x) })}>Retirer de la liste</button>
              </div>
            </li>
          );
        })}
      </ul>
      {forgotten.length > 0 && (
        <div className="border-t border-gray-100 pt-2 dark:border-gray-800">
          <button type="button" aria-expanded={older} onClick={() => setOlder(!older)} className="min-h-10 text-sm font-medium text-warning-800 dark:text-warning-300">{forgotten.length} client(s) avec des actes non facturés ces 7 derniers jours {older ? "▴" : "▾"}</button>
          {older && <ul className="divide-y divide-gray-100 dark:divide-gray-800">{forgotten.map((x) => (
            <li key={x.clientId} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"><span className="min-w-0"><strong>{db.clients.find((c) => c.id === x.clientId)?.name}</strong> · {x.consultations.map((c) => `${pet(c.patientId)} (${formatDate(c.date)})`).join(", ")}</span><span className="flex items-center gap-3"><span className="tabular-nums">{formatXOF(x.total)}</span><Button size="xs" variant="outline" onClick={() => run(sendToCounter, { consultationIds: ids(x) })}>Mettre à régler</Button></span></li>
          ))}</ul>}
        </div>
      )}
      {pay && <CounterPayModal key={ids(pay).join()} due={pay} onClose={() => setPay(null)} onFullSale={pay.meds.length ? () => collect(pay) : undefined} />}
    </section>
  );
}
