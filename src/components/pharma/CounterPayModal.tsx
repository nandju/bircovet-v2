"use client";

import AppModal from "@/components/common/AppModal";
import MobileOperatorPicker from "@/components/finances/MobileOperatorPicker";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { productStock } from "@/lib/calc";
import { counterBill, type CounterDue } from "@/lib/counterDue";
import { formatXOF, uid } from "@/lib/format";
import { counterPay } from "@/lib/services/counterDueService";
import type { MobileOperator, PaymentMethod } from "@/lib/types";
import { cn } from "@/utils";
import { useState } from "react";

const METHODS: { value: PaymentMethod; label: string }[] = [
  { value: "especes", label: "Espèces" },
  { value: "mobile_money", label: "Mobile Money" },
  { value: "carte", label: "Carte" },
];
const num = (s: string) => Number(s.replace(/\D/g, "")) || 0;
const digits = (s: string) => s.replace(/[^\d\s]/g, "");

/** v130 : payer actes et médicaments d'une consultation dans une seule petite fenêtre. */
export default function CounterPayModal({ due, onClose, onFullSale }: { due: CounterDue; onClose: () => void; onFullSale?: () => void }) {
  const { db, run, today, establishment } = useDemo();
  /** État du départ : la liste change dès que le paiement est enregistré. */
  const [x] = useState(due);
  const [opKey] = useState(() => uid("cp"));
  const [skipped, setSkipped] = useState<string[]>([]);
  const [method, setMethod] = useState<PaymentMethod>("especes");
  const [operator, setOperator] = useState<MobileOperator | undefined>();
  const [received, setReceived] = useState("");
  const [second, setSecond] = useState<{ method: PaymentMethod; amount: string; operator?: MobileOperator } | null>(null);
  const [done, setDone] = useState<{ paid: number; change: number; rest: number; invoiceIds: string[] } | null>(null);
  const client = db.clients.find((c) => c.id === x.clientId);
  const bill = counterBill(db, x, skipped);
  const total = bill.total;
  const other = second ? Math.min(num(second.amount), total) : 0;
  const mine = total - other;
  const got = received.trim() ? num(received) : mine;
  const paid = Math.min(got, mine) + other;
  const change = Math.max(0, got - mine);
  const rest = total - paid;
  const accountOf = (m: PaymentMethod) => db.accounts.find((a) => (m === "especes" ? a.type === "caisse" && a.establishmentId === establishment?.id : m === "mobile_money" ? a.type === "mobile_money" : a.type === "banque"));
  const missing = [method, ...(second ? [second.method] : [])].filter((m) => !accountOf(m));
  const problem = missing.length ? "Aucun compte pour ce moyen de paiement dans l'établissement."
    : (method === "mobile_money" && paid - other > 0 && !operator) || (second?.method === "mobile_money" && other > 0 && !second.operator) ? "Choisissez l'opérateur Mobile Money."
      : client?.isWalkIn && rest > 0 ? "Un client de passage règle la totalité." : "";
  const save = () => {
    const parts = [
      { method, operator: method === "mobile_money" ? operator : undefined, accountId: accountOf(method)?.id ?? "", amount: paid - other },
      ...(second && other > 0 ? [{ method: second.method, operator: second.method === "mobile_money" ? second.operator : undefined, accountId: accountOf(second.method)?.id ?? "", amount: other }] : []),
    ];
    const r = run(counterPay, { consultationIds: x.consultations.map((c) => c.id), parts, skippedRxIds: skipped, opKey });
    if (r.ok && r.data) setDone({ paid, change, rest, invoiceIds: r.data.invoiceIds });
  };
  const choice = (value: PaymentMethod, set: (m: PaymentMethod) => void, except?: PaymentMethod) => (
    <div role="group" aria-label="Moyen de paiement" className="grid grid-cols-3 gap-2">
      {METHODS.filter((m) => m.value !== except).map((m) => <button key={m.value} type="button" aria-pressed={value === m.value} onClick={() => set(m.value)} className={cn("min-h-12 rounded-xl border px-2 text-sm font-medium", value === m.value ? "border-brand-500 bg-brand-500 text-white" : "border-gray-300 text-gray-700 dark:border-gray-700 dark:text-gray-300")}>{m.label}</button>)}
    </div>
  );
  const money = "h-12 w-full rounded-xl border border-gray-300 bg-white px-3 text-lg tabular-nums dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";
  if (done) return (
    <AppModal isOpen onClose={onClose} title={done.paid > 0 ? "Paiement enregistré" : "Laissé à crédit"} footer={<Button size="sm" onClick={onClose}>Client suivant</Button>}>
      <div className="space-y-3 text-sm" data-testid="counter-paid">
        <p className="flex items-baseline justify-between"><span className="text-gray-600 dark:text-gray-400">Payé par {client?.name}</span><strong className="text-xl tabular-nums text-gray-900 dark:text-white">{formatXOF(done.paid)}</strong></p>
        {done.change > 0 && <p className="flex items-baseline justify-between rounded-xl bg-success-50 px-3 py-2.5 text-success-800 dark:bg-success-500/10 dark:text-success-300"><span>Monnaie à rendre</span><strong className="text-xl tabular-nums">{formatXOF(done.change)}</strong></p>}
        {done.rest > 0 && <p className="rounded-xl bg-warning-50 px-3 py-2.5 text-warning-800 dark:bg-warning-500/10 dark:text-warning-300">Reste dû : <strong>{formatXOF(done.rest)}</strong>, dans les créances du client.</p>}
        <p className="flex flex-wrap gap-x-4 gap-y-2 text-gray-600 dark:text-gray-400">Voir ou imprimer : {done.invoiceIds.map((id) => <Link key={id} href={`/facturation/factures/${id}`} className="font-medium text-brand-600 hover:underline">{db.invoices.find((i) => i.id === id)?.code}</Link>)}</p>
      </div>
    </AppModal>
  );
  return (
    <AppModal isOpen onClose={onClose} title={`Encaisser ${client?.name ?? ""}`} description={x.consultations.map((c) => db.patients.find((p) => p.id === c.patientId)?.name).filter(Boolean).join(", ")}
      footer={<><Button size="sm" variant="outline" onClick={onClose}>Annuler</Button><Button size="sm" onClick={save} disabled={!!problem || total <= 0}>{paid <= 0 ? `Laisser ${formatXOF(rest)} à crédit` : rest > 0 ? `Valider ${formatXOF(paid)}, reste ${formatXOF(rest)}` : `Valider ${formatXOF(total)}`}</Button></>}>
      <div className="space-y-4" data-testid="counter-pay">
        <ul className="divide-y divide-gray-100 text-sm dark:divide-gray-800">
          {bill.lines.map((l) => <li key={l.id} className="flex justify-between gap-3 py-2"><span className="min-w-0">{l.label}</span><span className="shrink-0 tabular-nums">{formatXOF(l.amount)}</span></li>)}
          {x.meds.map((m) => {
            const p = db.products.find((y) => y.id === m.rx.productId), off = skipped.includes(m.rx.id), stock = establishment ? productStock(db, m.rx.productId, establishment.id, today) : 0;
            return (
              <li key={m.rx.id} className="py-1">
                <label className="flex min-h-10 items-center justify-between gap-3">
                  <span className="flex min-w-0 items-center gap-2.5"><input type="checkbox" className="size-5 shrink-0 accent-brand-500" checked={!off} onChange={() => setSkipped(off ? skipped.filter((i) => i !== m.rx.id) : [...skipped, m.rx.id])} /><span className={off ? "text-gray-400 line-through" : ""}>{p?.brandName ?? p?.name} × {m.qty}</span></span>
                  <span className={cn("shrink-0 tabular-nums", off && "text-gray-400 line-through")}>{formatXOF(m.qty * m.price)}</span>
                </label>
                {off ? <p className="ps-7.5 text-theme-xs text-gray-500">Le client ne le prend pas : il sera rappelé.</p> : stock < m.qty ? <p className="ps-7.5 text-theme-xs text-error-600">Il en reste {stock} en stock. Décochez-le ou changez la quantité.</p> : null}
              </li>
            );
          })}
          {bill.tax > 0 && <li className="flex justify-between py-2 text-gray-600 dark:text-gray-400"><span>Taxes</span><span className="tabular-nums">{formatXOF(bill.tax)}</span></li>}
        </ul>
        {onFullSale && <button type="button" onClick={onFullSale} className="text-sm font-medium text-brand-600 underline">Changer une quantité ou faire une remise</button>}
        <p className="flex items-baseline justify-between rounded-2xl bg-gray-50 px-4 py-3 dark:bg-white/5"><span className="text-sm text-gray-600 dark:text-gray-400">À payer</span><strong className="text-3xl tabular-nums text-gray-900 dark:text-white">{formatXOF(total)}</strong></p>
        {choice(method, (m) => { setMethod(m); if (second?.method === m) setSecond(null); })}
        {method === "mobile_money" && <MobileOperatorPicker value={operator} onChange={setOperator} />}
        <label className="block text-sm text-gray-700 dark:text-gray-300">Montant reçu
          <input inputMode="numeric" className={money} value={received} onChange={(e) => setReceived(digits(e.target.value))} placeholder={mine.toLocaleString("fr-FR")} />
          <span className="mt-1 block text-theme-xs text-gray-500">Laissez vide si le compte est juste. Écrivez 0 si le client paiera plus tard.</span>
        </label>
        {second ? (
          <div className="space-y-3 rounded-2xl border border-gray-200 p-3 dark:border-gray-700">
            <p className="flex justify-between text-sm font-medium text-gray-700 dark:text-gray-300">Autre moyen<button type="button" className="text-theme-xs font-normal text-gray-500 underline" onClick={() => setSecond(null)}>Retirer</button></p>
            {choice(second.method, (m) => setSecond({ ...second, method: m }), method)}
            {second.method === "mobile_money" && <MobileOperatorPicker value={second.operator} onChange={(o) => setSecond({ ...second, operator: o })} />}
            <input inputMode="numeric" aria-label="Montant de l'autre moyen" className={money} value={second.amount} onChange={(e) => setSecond({ ...second, amount: digits(e.target.value) })} placeholder="Montant" />
          </div>
        ) : <button type="button" className="text-sm font-medium text-brand-600 underline" onClick={() => setSecond({ method: method === "especes" ? "mobile_money" : "especes", amount: "" })}>+ Payer une partie avec un autre moyen</button>}
        {change > 0 && <p className="flex items-baseline justify-between rounded-xl bg-success-50 px-3 py-2.5 text-sm text-success-800 dark:bg-success-500/10 dark:text-success-300"><span>Monnaie à rendre</span><strong className="text-xl tabular-nums">{formatXOF(change)}</strong></p>}
        {rest > 0 && !client?.isWalkIn && <p className="rounded-xl bg-warning-50 px-3 py-2.5 text-sm text-warning-800 dark:bg-warning-500/10 dark:text-warning-300">Reste dû : <strong>{formatXOF(rest)}</strong>. Il ira dans les créances du client.</p>}
        {problem && <p className="text-sm text-error-600">{problem}</p>}
      </div>
    </AppModal>
  );
}
