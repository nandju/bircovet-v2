"use client";

import AppModal from "@/components/common/AppModal";
import { NumberField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { receivablePaid } from "@/lib/calc";
import { cn } from "@/utils";
import { addDays, daysBetween, formatDate, formatXOF } from "@/lib/format";
import { fixVisitDates, visitVaccines } from "@/lib/services/legacyService";
import type { Consultation } from "@/lib/types";
import { useState } from "react";

/** v132 : la vraie date d'une visite faite avant Cliva. Le reste suit (carnet, rappels, poids, ordonnances). */
export default function VisitDateModal({ consultation: c, onClose }: { consultation: Consultation; onClose: () => void }) {
  const { db, run, today } = useDemo();
  const day = c.date.slice(0, 10);
  const known = c.realDate ? day : c.legacy?.date && c.legacy.date !== day ? c.legacy.date : "";
  const [date, setDate] = useState(known);
  const [amount, setAmount] = useState(c.legacy ? (c.legacy.amount ?? NaN) : c.acts.reduce((s, a) => s + a.qty * a.unitPrice, 0) || NaN);
  const fixedInvoice = !!c.legacy?.invoiceId;
  const [due, setDue] = useState<Record<string, string>>({});
  const owed = db.openingReceivables.find((r) => r.id === c.legacy?.receivableId);
  const [partial, setPartial] = useState(!!owed);
  const [rest, setRest] = useState(owed?.amount ?? NaN);
  const others = db.openingReceivables.filter((r) => r.clientId === c.clientId && r.id !== owed?.id).reduce((s, r) => s + Math.max(0, r.amount - receivablePaid(db, r.id)), 0);
  const total = fixedInvoice ? (c.legacy?.amount ?? 0) : Number.isFinite(amount) ? amount : 0;
  const restOk = !partial || (rest > 0 && rest <= total);
  const vaccines = visitVaccines(db, c);
  const ok = /^\d{4}-\d{2}-\d{2}$/.test(date) && date < today;
  const nextOf = (id: string, next?: string) => due[id] ?? (next && ok ? addDays(next, daysBetween(day, date)) : next ?? "");
  const drawn = (c.vaccines ?? []).some((v) => v.draws?.length) || (c.administered ?? []).length > 0;
  return (
    <AppModal isOpen onClose={onClose} title="Visite faite avant Cliva" description={`${c.code} · saisie avec la date du ${formatDate(c.realDate?.from ?? c.date)}`}
      footer={<><Button size="sm" variant="outline" onClick={onClose}>Annuler</Button><Button size="sm" disabled={!ok || !restOk} onClick={() => { if (run(fixVisitDates, { items: [{ id: c.id, date, amount: fixedInvoice ? undefined : Number.isFinite(amount) ? amount : 0, rest: partial ? rest : 0, due }] }).ok) onClose(); }}>Enregistrer la vraie date</Button></>}>
      <div className="space-y-4" data-testid="visit-date">
        <TextField label="Vraie date de la visite" type="date" required value={date} onChange={setDate} hint={date && !ok ? "La date doit être avant aujourd'hui." : undefined} />
        {!fixedInvoice && <NumberField label={partial ? "Montant facturé" : "Montant facturé (facultatif)"} suffix="FCFA" value={amount} min={0} onChange={setAmount} />}
        <div role="group" aria-label="Paiement" className="grid grid-cols-2 gap-2">
          {[[false, "Déjà tout encaissé"], [true, "Il reste un reliquat"]].map(([v, label]) => <button key={String(v)} type="button" aria-pressed={partial === v} onClick={() => setPartial(v as boolean)} className={cn("min-h-12 rounded-xl border px-3 text-sm font-medium", partial === v ? "border-brand-500 bg-brand-500 text-white" : "border-gray-300 text-gray-700 dark:border-gray-700 dark:text-gray-300")}>{label}</button>)}
        </div>
        {partial && (
          <div className="space-y-2">
            <NumberField label="Reste à payer par le client" suffix="FCFA" value={rest} min={0} onChange={setRest} hint={Number.isFinite(rest) && !restOk ? "Le reliquat doit être entre 1 F et le montant facturé." : total > 0 && rest > 0 ? `Déjà encaissé avant Cliva : ${formatXOF(total - rest)}` : undefined} />
            {others > 0 && <p className="rounded-xl bg-warning-50 px-3 py-2 text-sm text-warning-800 dark:bg-warning-500/10 dark:text-warning-300">Ce client a déjà {formatXOF(others)} d&apos;ancienne dette dans Cliva. Vérifiez que ce n&apos;est pas la même.</p>}
          </div>
        )}
        {vaccines.length > 0 && (
          <div className="space-y-2 rounded-2xl border border-gray-200 p-3 dark:border-gray-800">
            <p className="text-sm font-medium text-gray-800 dark:text-white/90">Vaccins et rappels de cette visite</p>
            <p className="text-theme-xs text-gray-600 dark:text-gray-400">Les rappels sont décalés avec la date. Si le carnet dit autre chose, corrigez ici.</p>
            {vaccines.map((v) => <TextField key={v.id} label={`Prochain rappel : ${v.name}`} type="date" value={nextOf(v.id, v.nextDue)} onChange={(x) => setDue({ ...due, [v.id]: x })} />)}
          </div>
        )}
        <p className="text-theme-xs text-gray-600 dark:text-gray-400">La visite reste dans le dossier de l&apos;animal, à sa vraie date, hors chiffre d&apos;affaires et hors caisse.{partial ? " Le reliquat va dans les dettes du client ; son paiement entrera dans la caisse le jour où il paie." : ""}{drawn ? " Les produits que Cliva a sortis du stock pour cette visite ne sont pas remis : vérifiez le stock." : ""}</p>
      </div>
    </AppModal>
  );
}
