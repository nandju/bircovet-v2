"use client";

import MobileOperatorPicker from "./MobileOperatorPicker";
import type { MobileOperator } from "@/lib/types";
import AppModal from "@/components/common/AppModal";
import { apiMode } from "@/lib/api";
import DemoNotice from "@/components/common/DemoNotice";
import { FormGrid, NumberField, SelectField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useOptions } from "@/hooks/useOptions";
import { invoiceBalance, isActiveInvoice, receivablePaid } from "@/lib/calc";
import { formatXOF, uid } from "@/lib/format";
import { optionsOf } from "@/lib/labels";
import { recordPayment, recordSplitPayment } from "@/lib/services/paymentsService";
import type { Payment, PaymentMethod } from "@/lib/types";
import { useEffect, useMemo, useState } from "react";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  clientId?: string;
  invoiceId?: string;
  defaultAmount?: number;
  defaultKind?: Payment["kind"];
  title?: string;
  onDone?: (paymentId: string) => void;
}

/** Encaissement simulé (espèces, Mobile Money, carte, virement, chèque) — aucun mouvement d'argent réel. */
export default function PaymentModal({ isOpen, onClose, clientId, invoiceId, defaultAmount, defaultKind = "reglement", title = "Enregistrer un encaissement", onDone }: Props) {
  const { db, run, establishment, can } = useDemo();
  const opts = useOptions();
  const [client, setClient] = useState("");
  const [amount, setAmount] = useState(NaN);
  const [method, setMethod] = useState<PaymentMethod>("especes");
  const [account, setAccount] = useState("");
  const [kind, setKind] = useState<Payment["kind"]>("reglement");
  const [target, setTarget] = useState("");
  const [reference, setReference] = useState("");
  const [operator, setOperator] = useState<MobileOperator | undefined>();
  const [opKey, setOpKey] = useState("");
  /** v102 : une autre partie payée par un autre moyen. */
  const [split, setSplit] = useState<{ method: PaymentMethod; account: string; amount: number; operator?: MobileOperator; reference: string } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const inv = invoiceId ? db.invoices.find((i) => i.id === invoiceId) : undefined;
    setClient(clientId ?? inv?.clientId ?? "");
    setAmount(defaultAmount ?? (inv ? invoiceBalance(db, inv) : NaN));
    setMethod("especes");
    setKind(defaultKind);
    setTarget(invoiceId ? `inv:${invoiceId}` : "");
    setReference("");
    setSplit(null);
    setOpKey(uid("pay-op")); // clé d'idempotence : un double clic n'enregistre qu'un seul paiement
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const accounts = useMemo(() => db.accounts.filter((a) => (method === "especes" ? a.type === "caisse" : method === "mobile_money" ? a.type === "mobile_money" : a.type === "banque")), [db.accounts, method]);
  useEffect(() => {
    setAccount(accounts.find((a) => a.establishmentId === establishment?.id)?.id ?? accounts[0]?.id ?? "");
  }, [accounts, establishment]);

  const targets = useMemo(() => {
    if (!client) return [];
    if (invoiceId) return db.invoices.filter(i => i.id === invoiceId).map(i => ({value: `inv:${i.id}`, label: `${i.code} — solde ${formatXOF(invoiceBalance(db, i))}`}));
    const invs = db.invoices.filter((i) => i.clientId === client && i.kind === "facture" && isActiveInvoice(i) && invoiceBalance(db, i) > 0).map((i) => ({ value: `inv:${i.id}`, label: `${i.code} — solde ${formatXOF(invoiceBalance(db, i))}` }));
    const recs = db.openingReceivables.filter((r) => r.clientId === client && r.amount - receivablePaid(db, r.id) > 0).map((r) => ({ value: `rec:${r.id}`, label: `${r.code} (créance antérieure) — reste ${formatXOF(r.amount - receivablePaid(db, r.id))}` }));
    return [...invs, ...recs];
  }, [db, client, invoiceId]);

  const targetBalance = (() => {
    if (target.startsWith("inv:")) {
      const i = db.invoices.find((x) => x.id === target.slice(4));
      return i ? invoiceBalance(db, i) : 0;
    }
    if (target.startsWith("rec:")) {
      const r = db.openingReceivables.find((x) => x.id === target.slice(4));
      return r ? r.amount - receivablePaid(db, r.id) : 0;
    }
    return 0;
  })();
  const accountsFor = (m: PaymentMethod) => db.accounts.filter((a) => (m === "especes" ? a.type === "caisse" : m === "mobile_money" ? a.type === "mobile_money" : a.type === "banque"));
  const defaultAccount = (m: PaymentMethod) => { const l = accountsFor(m); return l.find((a) => a.establishmentId === establishment?.id)?.id ?? l[0]?.id ?? ""; };
  const sum = (amount || 0) + (split?.amount || 0);
  const allocated = target ? Math.min(sum, targetBalance) : 0;
  const over = sum - allocated;

  const save = () => {
    if (split) {
      const r = run(recordSplitPayment, {
        clientId: client,
        parts: [
          { amount, method, operator: method === "mobile_money" ? operator : undefined, accountId: account, reference },
          { amount: split.amount, method: split.method, operator: split.method === "mobile_money" ? split.operator : undefined, accountId: split.account, reference: split.reference },
        ],
        invoiceId: target.startsWith("inv:") ? target.slice(4) : undefined,
        receivableId: target.startsWith("rec:") ? target.slice(4) : undefined,
        kind,
        opKey,
      });
      if (r.ok) {
        onClose();
        if (r.data?.[0]) onDone?.(r.data[0]);
      }
      return;
    }
    const allocations = !target || allocated <= 0 ? [] : target.startsWith("inv:") ? [{ invoiceId: target.slice(4), amount: allocated }] : [{ receivableId: target.slice(4), amount: allocated }];
    const r = run(recordPayment, {
      clientId: client,
      amount,
      method,
      operator: method === "mobile_money" ? operator : undefined,
      accountId: account,
      kind: target.startsWith("rec:") ? "ancienne_creance" : target ? kind : "acompte",
      allocations,
      reference,
      note: "",
      opKey,
    });
    if (r.ok) {
      onClose();
      if (r.data) onDone?.(r.data);
    }
  };

  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button size="sm" variant="outline" onClick={onClose}>
            Annuler
          </Button>
          <Button size="sm" onClick={save} disabled={!can("encaissement", "create") || (!can("finances", "figures") && !!invoiceId && over > 0) || !client || !(amount > 0) || !account || (method === "mobile_money" && !operator) || (!!split && (!(split.amount > 0) || !split.account || (split.method === "mobile_money" && !split.operator)))}>
            {apiMode ? "Encaisser" : "Encaisser (simulation)"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <DemoNotice>Paiement enregistré localement à titre de démonstration. Aucun débit Mobile Money, carte ou virement n&apos;est effectué.</DemoNotice>
        <FormGrid>
          <SelectField label="Client" required value={client} onChange={(x) => { setClient(x); setTarget(""); }} options={invoiceId ? opts.clients.filter(o => o.value === client) : opts.clients} disabled={!!clientId || !!invoiceId} />
          <NumberField label="Montant" required suffix="FCFA" value={amount} onChange={setAmount} min={0} step={100} />
          <SelectField label="Moyen de paiement" value={method} onChange={(x) => setMethod(x as PaymentMethod)} options={optionsOf("paymentMethod")} />
          {method === "mobile_money" && <MobileOperatorPicker value={operator} onChange={setOperator} />}
          <SelectField label="Compte d'encaissement" required value={account} onChange={setAccount} options={accounts.map((a) => ({ value: a.id, label: a.name }))} />
          <SelectField label="Affectation" value={target} onChange={setTarget} options={targets} allowEmpty placeholder="Aucune (acompte / avance)" disabled={!!invoiceId} />
          {target.startsWith("inv:") && <SelectField label="Nature" value={kind} onChange={(x) => setKind(x as Payment["kind"])} options={[{ value: "reglement", label: "Règlement" }, { value: "acompte", label: "Acompte" }]} />}
          {method !== "especes" && <TextField label={apiMode ? "Référence de transaction" : "Référence de transaction (fictive)"} value={reference} onChange={setReference} />}
        </FormGrid>
        {!split ? (
          <button type="button" data-testid="pay-split-add" className="text-sm font-medium text-brand-600 hover:underline" onClick={() => { const m: PaymentMethod = method === "especes" ? "mobile_money" : "especes"; const restDue = targetBalance > 0 ? Math.max(0, targetBalance - (amount || 0)) : NaN; setSplit({ method: m, account: defaultAccount(m), amount: restDue > 0 ? restDue : NaN, reference: "" }); }}>
            + Payer une partie avec un autre moyen (ex. espèces et Mobile Money)
          </button>
        ) : (
          <div data-testid="pay-split" className="space-y-3 rounded-2xl border border-gray-200 p-3 dark:border-gray-700">
            <div className="flex items-center justify-between"><span className="text-sm font-medium text-gray-700 dark:text-gray-300">Deuxième moyen de paiement</span><button type="button" className="text-theme-xs text-gray-500 hover:text-error-600" onClick={() => setSplit(null)}>Retirer</button></div>
            <FormGrid>
              <NumberField label="Montant" required suffix="FCFA" value={split.amount} onChange={(x) => setSplit({ ...split, amount: x })} min={0} step={100} />
              <SelectField label="Moyen de paiement" value={split.method} onChange={(x) => setSplit({ ...split, method: x as PaymentMethod, account: defaultAccount(x as PaymentMethod) })} options={optionsOf("paymentMethod")} />
              {split.method === "mobile_money" && <MobileOperatorPicker value={split.operator} onChange={(o) => setSplit({ ...split, operator: o })} />}
              <SelectField label="Compte d'encaissement" required value={split.account} onChange={(x) => setSplit({ ...split, account: x })} options={accountsFor(split.method).map((a) => ({ value: a.id, label: a.name }))} />
              {split.method !== "especes" && <TextField label="Référence de transaction (fictive)" value={split.reference} onChange={(x) => setSplit({ ...split, reference: x })} />}
            </FormGrid>
            <p data-testid="pay-split-total" className="text-sm text-gray-700 dark:text-gray-300">Total réglé : <strong>{formatXOF(sum)}</strong>{targetBalance > 0 && sum < targetBalance ? ` · reste dû ${formatXOF(targetBalance - sum)}` : ""}</p>
          </div>
        )}
        {amount > 0 && (
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Affecté : <strong>{formatXOF(allocated)}</strong>
            {over > 0 && (
              <>
                {" "}
                · non affecté (acompte / trop-perçu au crédit du client) : <strong>{formatXOF(over)}</strong>
              </>
            )}
            {target.startsWith("rec:") && " · Créance antérieure : la date réelle du paiement (aujourd'hui) est conservée."}
          </p>
        )}
      </div>
    </AppModal>
  );
}
