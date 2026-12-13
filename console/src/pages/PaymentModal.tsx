import { useState } from "react";
import { useConsole } from "../ctx";
import { clinicDue, licencePaid, recordPayment, today } from "../store";
import type { Clinic, PayMethod } from "../types";
import { Btn, Field, fcfa, inputCls, Modal } from "../ui";

export const METHOD_LABEL: Record<PayMethod, string> = { especes: "Espèces", virement: "Virement", cheque: "Chèque", mobile_money: "Mobile Money", en_ligne: "Paiement en ligne" };

export default function PaymentModal({ clinic, onClose }: { clinic?: Clinic; onClose: () => void }) {
  const { db, me, act } = useConsole();
  const [clinicId, setClinicId] = useState(clinic?.id ?? db.clinics.find((c) => c.status === "actif")?.id ?? "");
  const c = db.clinics.find((x) => x.id === clinicId);
  const [kind, setKind] = useState<"abonnement" | "licence">("abonnement");
  const [periods, setPeriods] = useState(1);
  const [amount, setAmount] = useState(c ? clinicDue(db, c) : 0);
  const [method, setMethod] = useState<PayMethod>("mobile_money");
  const [reference, setReference] = useState("");
  const [date, setDate] = useState(today());
  const due = c ? Math.max(0, c.licencePrice - licencePaid(db, c.id)) : 0;
  const reprice = (k: typeof kind, n = periods, x = c) => setAmount(k === "licence" ? Math.max(0, (x?.licencePrice ?? 0) - (x ? licencePaid(db, x.id) : 0)) : (x ? clinicDue(db, x) : 0) * n);
  return (
    <Modal title="Enregistrer un paiement" onClose={onClose} footer={<><Btn kind="outline" onClick={onClose}>Annuler</Btn><Btn onClick={() => void act(() => recordPayment(db, me, { clinicId, kind, amount, method, reference, periods: kind === "abonnement" ? periods : 0, date })).then((ok) => ok && onClose())}>Enregistrer</Btn></>}>
      <Field label="Clinique"><select className={inputCls} value={clinicId} onChange={(e) => { const x = db.clinics.find((y) => y.id === e.target.value); setClinicId(e.target.value); reprice(kind, periods, x); }}>{db.clinics.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Objet"><select className={inputCls} value={kind} onChange={(e) => { const k = e.target.value as typeof kind; setKind(k); reprice(k); }}><option value="abonnement">Abonnement</option><option value="licence">Installation et formation (une fois)</option></select></Field>
        {kind === "abonnement" ? <Field label={`Nombre de ${c?.period === "annuel" ? "années" : "mois"}`}><input type="number" min={1} className={inputCls} value={periods} onChange={(e) => { const n = Math.max(1, Number(e.target.value)); setPeriods(n); reprice(kind, n); }} /></Field> : <Field label="Reste dû sur la licence"><p className="h-10 content-center text-sm">{fcfa(due)}</p></Field>}
        <Field label="Montant (F)"><input type="number" min={0} className={inputCls} value={amount} onChange={(e) => setAmount(Number(e.target.value))} /></Field>
        <Field label="Date"><input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Mode"><select className={inputCls} value={method} onChange={(e) => setMethod(e.target.value as PayMethod)}>{Object.entries(METHOD_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
        <Field label="Référence" hint="N° de transaction, de reçu ou de virement"><input className={inputCls} value={reference} onChange={(e) => setReference(e.target.value)} /></Field>
      </div>
      {kind === "abonnement" && c && <p className="text-xs text-gray-500">L&apos;abonnement sera prolongé de {periods} {c.period === "annuel" ? "an(s)" : "mois"}. Pensez ensuite à délivrer la nouvelle clé.</p>}
    </Modal>
  );
}
