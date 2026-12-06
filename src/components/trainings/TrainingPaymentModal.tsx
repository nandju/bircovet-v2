"use client";

import AppModal from "@/components/common/AppModal";
import { FormGrid, NumberField, SelectField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { clientName } from "@/lib/calc";
import { formatDate, formatXOF, uid } from "@/lib/format";
import { optionsOf } from "@/lib/labels";
import { recordTrainingPayment } from "@/lib/services/paymentsService";
import { activeParticipants, participantBalance } from "@/lib/trainings";
import type { PaymentMethod } from "@/lib/types";
import { useEffect, useMemo, useState } from "react";

/**
 * Paiement d'une formation : on choisit la session puis la personne ; le montant proposé est son reste à payer.
 * Utilisable depuis la fiche de la session ou depuis « Encaissements ».
 */
export default function TrainingPaymentModal({ isOpen, onClose, sessionId, participantId }: { isOpen: boolean; onClose: () => void; sessionId?: string; participantId?: string }) {
  const { db, run, establishment, today } = useDemo();
  const [sid, setSid] = useState("");
  const [pid, setPid] = useState("");
  const [amount, setAmount] = useState(NaN);
  const [method, setMethod] = useState<PaymentMethod>("mobile_money");
  const [account, setAccount] = useState("");
  const [reference, setReference] = useState("");
  const [opKey, setOpKey] = useState("");
  const sessions = useMemo(() => db.sessions.filter((s) => s.status !== "annulee").sort((a, b) => b.startDate.localeCompare(a.startDate)), [db.sessions]);
  const s = db.sessions.find((x) => x.id === sid);
  const p = s?.participants.find((x) => x.id === pid);
  const bal = s && p ? participantBalance(db, s, p) : undefined;

  useEffect(() => {
    if (!isOpen) return;
    const ses = sessionId ?? sessions.find((x) => x.endDate >= today)?.id ?? "";
    setSid(ses);
    setPid(participantId ?? "");
    setMethod("mobile_money");
    setReference("");
    setOpKey(uid("pay-op"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);
  useEffect(() => {
    setAmount(bal ? bal.rest || NaN : NaN);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sid, pid]);
  const accounts = useMemo(() => db.accounts.filter((a) => (method === "especes" ? a.type === "caisse" : method === "mobile_money" ? a.type === "mobile_money" : a.type === "banque")), [db.accounts, method]);
  useEffect(() => {
    setAccount(accounts.find((a) => a.establishmentId === establishment?.id)?.id ?? accounts[0]?.id ?? "");
  }, [accounts, establishment]);

  const save = () => {
    if (run(recordTrainingPayment, { sessionId: sid, participantId: pid, amount, method, accountId: account, reference, opKey }).ok) onClose();
  };
  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      title="Paiement d'une formation"
      description="Le paiement est rattaché à la session et à la personne : vous voyez ensuite qui a soldé et ce que la formation a rapporté."
      footer={
        <>
          <Button size="sm" variant="outline" onClick={onClose}>Annuler</Button>
          <Button size="sm" onClick={save} disabled={!sid || !pid || !(amount > 0) || !account}>Encaisser</Button>
        </>
      }
    >
      <FormGrid>
        <SelectField label="Formation" required value={sid} onChange={(x) => { setSid(x); setPid(""); }} disabled={!!sessionId} options={sessions.map((x) => ({ value: x.id, label: `${x.title} · ${formatDate(x.startDate)}` }))} className="sm:col-span-2" />
        <SelectField
          label="Participant"
          required
          value={pid}
          onChange={setPid}
          disabled={!!participantId || !s}
          options={(s ? activeParticipants(s) : []).map((x) => {
            const b = participantBalance(db, s!, x);
            return { value: x.id, label: `${x.name}${x.phone ? ` · ${x.phone}` : ""} — ${b.rest > 0 ? `reste ${formatXOF(b.rest)}` : "soldé"}` };
          })}
          className="sm:col-span-2"
        />
        <NumberField label="Montant reçu" required suffix="FCFA" value={amount} onChange={setAmount} min={0} step={500} />
        <SelectField label="Moyen de paiement" value={method} onChange={(x) => setMethod(x as PaymentMethod)} options={optionsOf("paymentMethod")} />
        <SelectField label="Compte d'encaissement" required value={account} onChange={setAccount} options={accounts.map((a) => ({ value: a.id, label: a.name }))} />
        {method !== "especes" && <TextField label="Référence de la transaction" value={reference} onChange={setReference} placeholder="N° de transaction Mobile Money, virement…" />}
      </FormGrid>
      {bal && p && (
        <p className="mt-3 text-sm text-gray-600 dark:text-gray-400">
          Dû : <strong>{formatXOF(bal.due)}</strong> · déjà payé : <strong>{formatXOF(bal.paid)}</strong> · reste : <strong>{formatXOF(bal.rest)}</strong>
          <span className="block text-theme-xs">Payeur : {p.payerClientId ? clientName(db, p.payerClientId) : `${p.name} (sa fiche client sera créée ou retrouvée par son numéro)`}</span>
        </p>
      )}
    </AppModal>
  );
}
