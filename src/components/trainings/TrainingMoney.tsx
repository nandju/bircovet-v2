"use client";

import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { Link, useRouter } from "@/i18n/navigation";
import { clientName, invoiceBalance, isActiveInvoice } from "@/lib/calc";
import { formatDate, formatXOF, uid } from "@/lib/format";
import { labelOf } from "@/lib/labels";
import { allocateTrainingPayments } from "@/lib/services/paymentsService";
import { invoiceSessionPayer, saveSessionCosts } from "@/lib/services/trainingsService";
import { activeParticipants, participantDue, participantPayments, sessionTotals } from "@/lib/trainings";
import type { TrainingCost, TrainingSession } from "@/lib/types";
import { useState } from "react";
import TrainingPaymentModal from "./TrainingPaymentModal";
import DecimalInput from "@/components/form/input/DecimalInput";

/** Paiements reçus, factures (FNE) par payeur et affectation des avances. */
export function TrainingPayments({ s }: { s: TrainingSession }) {
  const { db, run, can } = useDemo();
  const router = useRouter();
  const [pay, setPay] = useState(false);
  const canPay = can("facturation", "create") || can("finances", "create");
  const pays = activeParticipants(s)
    .concat(s.participants.filter((p) => p.status === "desiste"))
    .flatMap((p) => participantPayments(db, p).map((x) => ({ x, p })))
    .sort((a, b) => b.x.date.localeCompare(a.x.date));
  // Facturation : un groupe par client payeur ; ceux qui paient eux-mêmes sans fiche forment chacun leur groupe.
  const unbilled = activeParticipants(s).filter((p) => !p.invoiceId && participantDue(s, p) > 0);
  const groups = new Map<string, { label: string; ids: string[]; payer?: string }>();
  for (const p of unbilled) {
    const k = p.payerClientId || `self:${p.id}`;
    const g = groups.get(k) ?? { label: p.payerClientId ? clientName(db, p.payerClientId) : `${p.name} (lui-même)`, ids: [], payer: p.payerClientId || undefined };
    g.ids.push(p.id);
    groups.set(k, g);
  }
  const invIds = [...new Set(s.participants.map((p) => p.invoiceId).filter(Boolean))] as string[];
  const pending = s.participants.some((p) => {
    const inv = p.invoiceId ? db.invoices.find((i) => i.id === p.invoiceId) : undefined;
    return inv && isActiveInvoice(inv) && inv.kind === "facture" && invoiceBalance(db, inv) > 0 && participantPayments(db, p).some((x) => x.amount > x.allocations.reduce((t, a) => t + a.amount, 0));
  });
  return (
    <div className="space-y-4">
      <ComponentCard
        title="Paiements reçus"
        desc="Chaque paiement est rattaché à une personne : appel, Mobile Money, espèces ou virement. Il peut aussi être saisi depuis Finances › Encaissements."
        actions={canPay && <Button size="sm" onClick={() => setPay(true)}>Enregistrer un paiement</Button>}
      >
        {pays.length ? (
          <ul className="divide-y divide-gray-100 text-sm dark:divide-gray-800">
            {pays.map(({ x, p }) => (
              <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  <strong>{p.name}</strong> · {formatDate(x.date)} · {labelOf("paymentMethod", x.method)}{x.reference ? ` · réf. ${x.reference}` : ""}
                  <span className="block text-theme-xs text-gray-500">{x.code} · {x.allocations.length ? "affecté à la facture" : "avance, en attente de facture validée"}</span>
                </span>
                <strong className="tabular-nums">{formatXOF(x.amount)}</strong>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-gray-500">Aucun paiement pour l&apos;instant.</p>
        )}
      </ComponentCard>
      <ComponentCard title="Factures (FNE)" desc="Chaque vente passe par une facture normalisée : facturez par payeur, validez la facture, puis affectez-y les avances déjà reçues.">
        <div className="space-y-2">
          {[...groups.entries()].map(([k, g]) => (
            <div key={k} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gray-100 p-3 text-sm dark:border-gray-800">
              <span><strong>{g.label}</strong> — {g.ids.length} participant(s) à facturer</span>
              {can("facturation", "create") && (
                <Button size="xs" onClick={() => { const r = run(invoiceSessionPayer, { sessionId: s.id, participantIds: g.ids }); if (r.ok && r.data) router.push(`/facturation/factures/${r.data}`); }}>Créer la facture</Button>
              )}
            </div>
          ))}
          {invIds.map((iid) => {
            const inv = db.invoices.find((i) => i.id === iid);
            if (!inv) return null;
            const names = s.participants.filter((p) => p.invoiceId === iid).map((p) => p.name).join(", ");
            return (
              <div key={iid} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-gray-50 p-3 text-sm dark:bg-white/3">
                <span><Link href={`/facturation/factures/${iid}`} className="font-medium text-brand-600 hover:underline">{inv.code}</Link> · {clientName(db, inv.clientId)} · {names}</span>
                <span className="text-theme-xs text-gray-600 dark:text-gray-400">{labelOf("invoice", inv.status)} · solde {formatXOF(invoiceBalance(db, inv))}</span>
              </div>
            );
          })}
          {!groups.size && !invIds.length && <p className="text-sm text-gray-500">Rien à facturer.</p>}
        </div>
        {pending && canPay && <Button size="sm" variant="outline" className="mt-3" onClick={() => run(allocateTrainingPayments, { sessionId: s.id })}>Affecter les avances aux factures validées</Button>}
      </ComponentCard>
      <TrainingPaymentModal isOpen={pay} onClose={() => setPay(false)} sessionId={s.id} />
    </div>
  );
}

/** Ce que la formation a rapporté : attendu, encaissé, reste, dépenses, résultat. */
export function TrainingBalance({ s }: { s: TrainingSession }) {
  const { db, run, can } = useDemo();
  const editable = can("formations", "update") || can("finances", "update");
  const t = sessionTotals(db, s);
  const [costs, setCosts] = useState<TrainingCost[]>(s.costs ?? []);
  const dirty = JSON.stringify(costs) !== JSON.stringify(s.costs ?? []);
  const cards: [string, string, string?][] = [
    ["Attendu", formatXOF(t.expected), `${t.count} inscrit(s)`],
    ["Encaissé", formatXOF(t.paid), `${t.settled} soldé(s) sur ${t.count}`],
    ["Reste à encaisser", formatXOF(t.rest)],
    ["Dépenses", formatXOF(t.costs)],
    ["Résultat à ce jour", formatXOF(t.result), "encaissé − dépenses"],
    ["Résultat si tout est payé", formatXOF(t.expectedResult)],
  ];
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {cards.map(([l, v, sub]) => (
          <div key={l} className="rounded-3xl border border-gray-200/70 bg-white p-4 shadow-cliva dark:border-gray-800 dark:bg-white/3">
            <p className="text-theme-xs text-gray-500">{l}</p>
            <p className="mt-1 text-lg font-semibold tabular-nums text-gray-800 dark:text-white/90">{v}</p>
            {sub && <p className="text-theme-xs text-gray-500">{sub}</p>}
          </div>
        ))}
      </div>
      {Object.keys(t.byMethod).length > 0 && (
        <ComponentCard title="Encaissé par moyen de paiement">
          <ul className="space-y-1 text-sm">
            {Object.entries(t.byMethod).map(([m, v]) => <li key={m} className="flex justify-between"><span>{labelOf("paymentMethod", m)}</span><strong className="tabular-nums">{formatXOF(v)}</strong></li>)}
          </ul>
        </ComponentCard>
      )}
      <ComponentCard title="Dépenses de la session" desc="Salle, pauses-café, formateurs, supports, transport… pour connaître le résultat de la formation. Les sorties d'argent réelles se saisissent toujours dans Finances › Dépenses.">
        <div className="space-y-2">
          {costs.map((c, i) => (
            <div key={c.id || i} className="flex gap-2">
              <input aria-label="Libellé" className="h-10 flex-1 rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700" value={c.label} disabled={!editable} onChange={(e) => setCosts(costs.map((x, k) => (k === i ? { ...x, label: e.target.value } : x)))} placeholder="Ex. : location de la salle" />
              <DecimalInput aria-label="Montant" min={0} className="h-10 w-36 rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700" value={Number.isFinite(c.amount) ? c.amount : ""} disabled={!editable} onChange={(e) => setCosts(costs.map((x, k) => (k === i ? { ...x, amount: e.target.value === "" ? NaN : Number(e.target.value) } : x)))} placeholder="FCFA" />
              {editable && <button type="button" aria-label="Retirer" className="px-2 text-gray-400 hover:text-error-600" onClick={() => setCosts(costs.filter((_, k) => k !== i))}>✕</button>}
            </div>
          ))}
          {editable && (
            <div className="flex gap-2">
              <Button size="xs" variant="outline" onClick={() => setCosts([...costs, { id: uid("cst"), label: "", amount: NaN }])}>Ajouter une dépense</Button>
              {dirty && <Button size="xs" onClick={() => run(saveSessionCosts, { sessionId: s.id, costs })}>Enregistrer</Button>}
            </div>
          )}
        </div>
      </ComponentCard>
    </div>
  );
}
