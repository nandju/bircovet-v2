"use client";

/**
 * Charges fixes : l'échéancier des dépenses qui reviennent (loyer, salaires, électricité, internet, abonnements…).
 * Chaque échéance est rappelée à la direction quelques jours avant ; « Payer » crée la dépense (charge fixe)
 * avec le circuit de validation habituel. Le total mensuel donne la base du seuil de rentabilité.
 */
import ComponentCard from "@/components/common/ComponentCard";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import EmptyState from "@/components/common/EmptyState";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { CheckField, FormGrid, NumberField, SelectField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { Modal } from "@/components/ui/modal";
import { useDemo } from "@/context/DemoStoreContext";
import { useOptions } from "@/hooks/useOptions";
import { chargeDues, dueFixedCharges, FREQ_LABELS, monthlyFixed, nextDue, type DueItem } from "@/lib/fixedCharges";
import { formatDate, formatXOF } from "@/lib/format";
import { deleteFixedCharge, payFixedCharge, saveFixedCharge, type FixedChargeInput } from "@/lib/services/fixedChargesService";
import type { FixedCharge } from "@/lib/types";
import { cn } from "@/utils";
import { useState } from "react";

const STATE: Record<DueItem["state"], { label: string; cls: string }> = {
  en_retard: { label: "En retard", cls: "bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-300" },
  a_payer: { label: "À payer", cls: "bg-warning-50 text-warning-800 dark:bg-warning-500/15 dark:text-warning-300" },
  bientot: { label: "Bientôt", cls: "bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300" },
  plus_tard: { label: "Plus tard", cls: "bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-300" },
  payee: { label: "Payée", cls: "bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-300" },
};

const when = (d: DueItem) => (d.inDays === 0 ? "aujourd'hui" : d.inDays === 1 ? "demain" : d.inDays < 0 ? `depuis ${-d.inDays} j` : `dans ${d.inDays} j`);

export default function FixedChargesPage() {
  const { db, run, today, user } = useDemo();
  const opts = useOptions();
  const canEdit = !!user && ["dg", "comptable", "associe", "comptabilite", "assistant_comptable"].includes(user.roleId);
  const blank = (): FixedChargeInput => ({ label: "", category: db.settings.expenseCategories[0] ?? "Loyer", amount: NaN, frequency: "mensuel", dueDay: 5, startMonth: today.slice(0, 7), remindDays: 5, accountId: opts.accounts[0]?.value });
  const [edit, setEdit] = useState<FixedChargeInput | null>(null);
  const [del, setDel] = useState<FixedCharge | null>(null);
  const [pay, setPay] = useState<{ d: DueItem; amount: number; accountId: string; date: string } | null>(null);
  const charges = db.fixedCharges ?? [];
  const due = dueFixedCharges(db, today);
  const isDG = user?.roleId === "dg";

  return (
    <div className="space-y-4 md:space-y-6">
      <PageBreadcrumb pageTitle="Charges fixes" subtitle="Les dépenses qui reviennent : échéances et rappels à la direction" trail={[{ label: "Finances", href: "/finances" }, { label: "Dépenses", href: "/finances/depenses" }]} actions={canEdit && <Button size="sm" onClick={() => setEdit(blank())}>Ajouter une charge fixe</Button>} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="Charges fixes par mois (moyenne)" value={formatXOF(Math.round(monthlyFixed(db)))} />
        <Stat label="Échéances à traiter" value={String(due.length)} tone={due.some((d) => d.state === "en_retard") ? "error" : due.length ? "warning" : undefined} />
        <Stat label="Montant à prévoir" value={formatXOF(due.reduce((s, d) => s + d.charge.amount, 0))} />
      </div>

      {due.length > 0 && (
        <ComponentCard title="À payer bientôt" desc="Rappelé sur l'accueil de la direction pendant la période de rappel de chaque charge.">
          <ul className="divide-y divide-gray-100 dark:divide-gray-800">
            {due.map((d) => (
              <li key={`${d.charge.id}-${d.period}`} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <p className="font-medium text-gray-900 dark:text-white">{d.charge.label} <span className={cn("ms-1 rounded-full px-2 py-0.5 text-[11px] font-medium", STATE[d.state].cls)}>{STATE[d.state].label}</span></p>
                  <p className="text-theme-xs text-gray-500">Échéance du {formatDate(d.dueDate)} ({when(d)}) · {d.charge.category} · {formatXOF(d.charge.amount)}</p>
                </div>
                {canEdit && <Button size="sm" onClick={() => setPay({ d, amount: d.charge.amount, accountId: d.charge.accountId ?? opts.accounts[0]?.value ?? "", date: today })}>Payer</Button>}
              </li>
            ))}
          </ul>
        </ComponentCard>
      )}

      {charges.length === 0 ? (
        <EmptyState title="Aucune charge fixe enregistrée" description="Ajoutez le loyer, les salaires, l'électricité, internet, les abonnements… avec le jour d'échéance : la direction sera prévenue avant chaque date." />
      ) : (
        <ComponentCard title={`Échéancier (${charges.length})`}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[42rem] text-sm">
              <thead>
                <tr className="border-b border-gray-100 text-theme-xs text-gray-500 dark:border-gray-800">
                  <th className="py-2 text-start font-medium">Charge</th>
                  <th className="py-2 text-start font-medium">Rythme</th>
                  <th className="py-2 text-end font-medium">Montant</th>
                  <th className="py-2 text-start font-medium ps-3">Prochaine échéance</th>
                  <th className="py-2" />
                </tr>
              </thead>
              <tbody>
                {charges.map((c) => {
                  const n = nextDue(db, c, today);
                  const paidCount = chargeDues(db, c, today).filter((x) => x.paid).length;
                  if (c.category === "Salaires" && !isDG) return null;
                  return (
                    <tr key={c.id} className={cn("border-b border-gray-50 dark:border-gray-800/60", !c.active && "opacity-60")}>
                      <td className="py-2"><span className="font-medium text-gray-800 dark:text-white/90">{c.label}</span><span className="block text-[11px] text-gray-500">{c.category}{c.active ? "" : " · suspendue"}{paidCount ? ` · ${paidCount} échéance(s) payée(s)` : ""}</span></td>
                      <td className="py-2 text-theme-xs">{FREQ_LABELS[c.frequency]}, le {c.dueDay}<span className="block text-gray-500">rappel {c.remindDays} j avant</span></td>
                      <td className="py-2 text-end tabular-nums">{formatXOF(c.amount)}</td>
                      <td className="py-2 ps-3">{n ? <span className="inline-flex items-center gap-1.5">{formatDate(n.dueDate)}<span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", STATE[n.state].cls)}>{STATE[n.state].label}</span></span> : "—"}</td>
                      <td className="py-2 text-end">
                        {canEdit && <Button size="xs" variant="ghost" onClick={() => setEdit({ ...c })}>Modifier</Button>}
                        {canEdit && <Button size="xs" variant="ghost" onClick={() => setDel(c)}>Retirer</Button>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </ComponentCard>
      )}

      {edit && (
        <Modal isOpen onClose={() => setEdit(null)} className="max-w-lg p-6">
          <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">{edit.id ? "Modifier la charge fixe" : "Ajouter une charge fixe"}</h3>
          <div className="mt-4 space-y-3">
            <FormGrid>
              <TextField label="Libellé" required value={edit.label} onChange={(label) => setEdit({ ...edit, label })} placeholder="Ex. Loyer du cabinet" className="sm:col-span-2" />
              <SelectField label="Catégorie de dépense" value={edit.category} onChange={(category) => setEdit({ ...edit, category })} options={db.settings.expenseCategories.map((c) => ({ value: c, label: c }))} />
              <NumberField label="Montant habituel" suffix="F" value={edit.amount} onChange={(amount) => setEdit({ ...edit, amount })} min={0} step={1000} />
              <SelectField label="Rythme" value={edit.frequency} onChange={(x) => setEdit({ ...edit, frequency: x as FixedCharge["frequency"] })} options={Object.entries(FREQ_LABELS).map(([value, label]) => ({ value, label }))} />
              <NumberField label="Jour d'échéance" value={edit.dueDay} onChange={(dueDay) => setEdit({ ...edit, dueDay })} min={1} max={28} hint="Du 1 au 28" />
              <TextField label="À partir de" type="month" value={edit.startMonth} onChange={(startMonth) => setEdit({ ...edit, startMonth })} />
              <NumberField label="Prévenir" suffix="jours avant" value={edit.remindDays} onChange={(remindDays) => setEdit({ ...edit, remindDays })} min={0} max={30} />
              <SelectField label="Compte habituel" value={edit.accountId ?? ""} onChange={(accountId) => setEdit({ ...edit, accountId })} options={opts.accounts} allowEmpty placeholder="À choisir au paiement" className="sm:col-span-2" />
            </FormGrid>
            {edit.id && <CheckField label="Charge active (décocher pour la suspendre)" checked={edit.active !== false} onChange={(active) => setEdit({ ...edit, active })} />}
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <Button size="sm" variant="outline" onClick={() => setEdit(null)}>Annuler</Button>
            <Button size="sm" onClick={() => { if (run(saveFixedCharge, edit).ok) setEdit(null); }}>Enregistrer</Button>
          </div>
        </Modal>
      )}
      {pay && (
        <Modal isOpen onClose={() => setPay(null)} className="max-w-md p-6">
          <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">Payer : {pay.d.charge.label}</h3>
          <p className="mt-1 text-sm text-gray-500">Échéance du {formatDate(pay.d.dueDate)}. Une dépense « charge fixe » est créée, avec le circuit de validation habituel.</p>
          <div className="mt-4 space-y-3">
            <NumberField label="Montant" suffix="F" value={pay.amount} onChange={(amount) => setPay({ ...pay, amount })} min={0} step={500} />
            <SelectField label="Compte" value={pay.accountId} onChange={(accountId) => setPay({ ...pay, accountId })} options={opts.accounts} />
            <TextField label="Date" type="date" value={pay.date} onChange={(date) => setPay({ ...pay, date })} />
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <Button size="sm" variant="outline" onClick={() => setPay(null)}>Annuler</Button>
            <Button size="sm" disabled={!(pay.amount > 0) || !pay.accountId} onClick={() => { if (run(payFixedCharge, { id: pay.d.charge.id, period: pay.d.period, amount: pay.amount, accountId: pay.accountId, date: pay.date }).ok) setPay(null); }}>Enregistrer le paiement</Button>
          </div>
        </Modal>
      )}
      <ConfirmDialog isOpen={!!del} onClose={() => setDel(null)} tone="danger" title="Retirer cette charge ?" confirmLabel="Retirer" message={`« ${del?.label ?? ""} » sort de l'échéancier. Les dépenses déjà payées restent.`} onConfirm={() => (del ? run(deleteFixedCharge, { id: del.id }).ok : false)} />
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "error" | "warning" }) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-3 dark:border-gray-800 dark:bg-white/3">
      <p className="text-theme-xs text-gray-500">{label}</p>
      <p className={cn("text-xl font-semibold tabular-nums", tone === "error" ? "text-error-600" : tone === "warning" ? "text-warning-700" : "text-gray-900 dark:text-white")}>{value}</p>
    </div>
  );
}
