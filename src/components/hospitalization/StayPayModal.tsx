"use client";

import AppModal from "@/components/common/AppModal";
import MobileOperatorPicker from "@/components/finances/MobileOperatorPicker";
import { NumberField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { patientName } from "@/lib/calc";
import { addDays, formatXOF, uid } from "@/lib/format";
import { payStay } from "@/lib/services/stayService";
import { stayAccount } from "@/lib/stay";
import type { MobileOperator, PaymentMethod } from "@/lib/types";
import { cn } from "@/utils";
import { useState } from "react";

const PAY: { value: PaymentMethod; label: string }[] = [{ value: "especes", label: "Espèces" }, { value: "mobile_money", label: "Mobile Money" }, { value: "carte", label: "Carte" }];
const Row = ({ label, value, strong }: { label: string; value: number; strong?: boolean }) => <div className={cn("flex justify-between gap-3 py-1.5 text-sm", strong ? "font-semibold text-gray-900 dark:text-white" : "text-gray-800 dark:text-gray-200")}><span>{label}</span><span className="shrink-0 tabular-nums">{formatXOF(value)}</span></div>;

/** Encaisser un séjour : tout, une partie ou plus (le surplus reste en avance). */
export default function StayPayModal({ stayId, onClose, onPaid }: { stayId: string; onClose: () => void; onPaid?: (invoiceId?: string) => void }) {
  const { db, run, today, establishment } = useDemo();
  const [method, setMethod] = useState<PaymentMethod>("especes");
  const [operator, setOperator] = useState<MobileOperator>();
  const [amount, setAmount] = useState(NaN);
  const [promisedOn, setPromised] = useState("");
  const [opKey] = useState(() => uid("stay"));
  const h = db.hospitalizations.find((x) => x.id === stayId);
  if (!h) return null;
  const a = stayAccount(db, h, today);
  const paid = Number.isFinite(amount) ? amount : a.ask;
  const rest = Math.max(0, a.due - paid), extra = Math.max(0, paid - a.due);
  const accounts = db.accounts.filter((x) => (method === "especes" ? x.type === "caisse" : method === "mobile_money" ? x.type === "mobile_money" : x.type === "banque"));
  const account = accounts.find((x) => x.establishmentId === establishment?.id) ?? accounts[0];
  const idle = !a.fresh.length && !a.consultationTotal && !a.owed && !paid;
  const why = method === "mobile_money" && paid > 0 && !operator ? "Choisissez l'opérateur Mobile Money." : paid > 0 && !account ? "Aucun compte pour ce moyen de paiement." : idle ? "Rien à régler." : "";
  const save = () => {
    const r = run(payStay, { id: h.id, parts: paid > 0 ? [{ method, operator: method === "mobile_money" ? operator : undefined, accountId: account!.id, amount: paid }] : [], promisedOn: rest > 0 && promisedOn ? promisedOn : undefined, opKey });
    if (r.ok) { onClose(); onPaid?.(r.data?.invoiceId); }
  };
  return (
    <AppModal isOpen onClose={onClose} title={`Encaisser : ${patientName(db, h.patientId)}`} description={`${h.code} · jour ${a.days}`}
      footer={<><Button size="sm" variant="outline" onClick={onClose}>Annuler</Button><Button size="sm" disabled={!!why} onClick={save}>{paid > 0 ? `Encaisser ${formatXOF(paid)}` : "Tout laisser à payer"}</Button></>}>
      <div className="space-y-4" data-testid="stay-pay">
        <div className="divide-y divide-gray-100 dark:divide-gray-800">
          {a.consultationTotal > 0 && <Row label={`Consultation ${a.consultation!.code}`} value={a.consultationTotal} />}
          {a.fresh.map((l) => <Row key={l.id} label={`${l.label}${l.qty > 1 ? ` × ${l.qty}` : ""}`} value={l.qty * l.unitPrice} />)}
          {a.tax > 0 && <Row label={a.planned.length ? "Taxes (soins prévus compris)" : "Taxes"} value={a.tax} />}
          {a.invoices.filter((x) => x.due > 0).map((x) => <Row key={x.inv.id} label={`Reste de ${x.inv.code}`} value={x.due} />)}
          {a.advance > 0 && <Row label="Avance déjà versée" value={-a.advance} />}
          <Row label="À payer pour ce qui est fait" value={a.due} strong />
          {a.plannedTotal > 0 && <Row label={`Prévu aujourd'hui, pas encore fait (${a.planned.length})`} value={a.plannedTotal} />}
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Moyen de paiement">
          {PAY.map((m) => <button key={m.value} type="button" aria-pressed={method === m.value} onClick={() => setMethod(m.value)} className={cn("min-h-11 rounded-full border px-4 text-sm font-medium", method === m.value ? "border-brand-500 bg-brand-500 text-white" : "border-gray-300 text-gray-800 dark:border-gray-700 dark:text-gray-200")}>{m.label}</button>)}
        </div>
        {method === "mobile_money" && <MobileOperatorPicker value={operator} onChange={setOperator} />}
        <NumberField label="Montant reçu" suffix="FCFA" min={0} step={500} value={Number.isFinite(amount) ? amount : a.ask} onChange={setAmount} hint={rest > 0 ? `Reste à payer : ${formatXOF(rest)}` : extra > 0 ? `Gardé en avance pour la suite : ${formatXOF(extra)}` : "Tout est réglé"} />
        {rest > 0 && (
          <div className="flex flex-wrap items-end gap-2">
            <div className="w-48"><TextField label="Paiera le reste le (facultatif)" type="date" value={promisedOn} onChange={setPromised} /></div>
            <Button size="sm" variant="outline" onClick={() => setPromised(addDays(today, 1))}>Demain</Button>
          </div>
        )}
        {why && <p className="text-theme-sm text-gray-600 dark:text-gray-400">{why}</p>}
      </div>
    </AppModal>
  );
}
