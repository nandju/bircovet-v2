"use client";

import ComponentCard from "@/components/common/ComponentCard";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { TextAreaField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { userName } from "@/lib/calc";
import { formatDate, formatXOF } from "@/lib/format";
import { CLOSING_CHECKS, closingWarnings, monthEnd, monthLabel, monthSnapshot, prevMonth } from "@/lib/monthClosing";
import { closeMonth, reopenMonth } from "@/lib/services/closingService";
import type { MonthClosing } from "@/lib/types";
import { exportCsv } from "@/utils/export";
import { useMemo, useState } from "react";

/** Clôture du mois : contrôles, chiffres de fin de mois, verrouillage, dossier pour le comptable. */
export default function MonthClosingPage() {
  const { db, run, today, user } = useDemo();
  const closings = db.monthClosings ?? [];
  const active = closings.filter((m) => !m.reopenedAt);
  const suggested = prevMonth(today.slice(0, 7));
  const [month, setMonth] = useState(active.some((m) => m.month === suggested) ? "" : suggested);
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const [note, setNote] = useState("");
  const [reopen, setReopen] = useState<string | null>(null);
  const snap = useMemo(() => (month ? monthSnapshot(db, month, today) : null), [db, month, today]);
  const warnings = month ? closingWarnings(db, month) : [];
  const isDG = user?.roleId === "dg";
  const lock = db.settings.lockedUntil;
  return (
    <div className="space-y-4 md:space-y-6">
      <PageBreadcrumb pageTitle="Clôture du mois" subtitle={lock ? `Période verrouillée jusqu'au ${formatDate(lock)} (seul le DG peut y intervenir)` : "Aucune période verrouillée"} trail={[{ label: "Finances", href: "/finances" }]} />
      <p className="rounded-2xl border border-gray-200 bg-white px-4 py-3 text-theme-sm text-gray-600 dark:border-gray-800 dark:bg-white/3 dark:text-gray-400">
        Rien n&apos;est à reporter d&apos;un mois à l&apos;autre : les soldes, le stock, les créances et les dettes continuent tout seuls. La clôture sert à <strong>contrôler</strong>, à <strong>figer les chiffres</strong> remis au comptable et à <strong>verrouiller</strong> le mois. Pour le bilan de fin d&apos;année, voyez votre comptable.
      </p>
      <ComponentCard title="Clôturer un mois">
        <label className="flex flex-wrap items-center gap-2 text-sm">
          Mois
          <input type="month" value={month} max={prevMonth(today.slice(0, 7))} onChange={(e) => { setMonth(e.target.value); setChecks({}); }} aria-label="Mois à clôturer" className="h-10 rounded-lg border border-gray-300 bg-transparent px-3 dark:border-gray-700 dark:text-white/90" />
        </label>
        {month && active.some((m) => m.month === month) && <p className="text-sm text-success-700">Ce mois est déjà clôturé.</p>}
        {month && snap && !active.some((m) => m.month === month) && (
          <>
            {warnings.length > 0 && (
              <ul className="list-disc space-y-0.5 rounded-xl border border-warning-300 bg-warning-25 py-2 ps-8 pe-3 text-theme-sm text-warning-800 dark:border-warning-500/30 dark:bg-warning-500/10 dark:text-warning-300">
                {warnings.map((w) => <li key={w}>{w}</li>)}
              </ul>
            )}
            <div className="space-y-1.5">
              {CLOSING_CHECKS.map((c) => (
                <label key={c.key} className="flex items-start gap-2 text-sm">
                  <input type="checkbox" className="mt-1" checked={!!checks[c.key]} onChange={(e) => setChecks({ ...checks, [c.key]: e.target.checked })} />
                  <span><span className="font-medium text-gray-800 dark:text-white/90">{c.label}</span> <Link href={c.href} className="text-theme-xs text-brand-600">ouvrir</Link><span className="block text-theme-xs text-gray-500">{c.hint}</span></span>
                </label>
              ))}
            </div>
            <SnapshotView s={snap} month={month} />
            <TextAreaField label="Note pour le comptable (facultatif ; obligatoire si un contrôle n'est pas coché)" rows={2} value={note} onChange={setNote} />
            <div className="flex justify-end">
              <Button onClick={() => run(closeMonth, { month, checks: Object.fromEntries(CLOSING_CHECKS.map((c) => [c.key, !!checks[c.key]])), note }).ok && setMonth("")}>Clôturer {monthLabel(month)}</Button>
            </div>
          </>
        )}
      </ComponentCard>
      <ComponentCard title="Mois clôturés">
        {closings.length === 0 ? <p className="text-sm text-gray-500">Aucun mois clôturé.</p> : (
          <div className="divide-y divide-gray-100 dark:divide-gray-800">
            {closings.map((m) => (
              <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <p className="text-sm font-medium capitalize text-gray-800 dark:text-white/90">{monthLabel(m.month)}{m.reopenedAt && <span className="ms-2 rounded-full bg-warning-50 px-2 py-0.5 text-[11px] normal-case text-warning-700">rouvert le {formatDate(m.reopenedAt)} : {m.reopenReason}</span>}</p>
                  <p className="text-theme-xs text-gray-500">Clôturé le {formatDate(m.closedAt)} par {userName(db, m.byId)} · ventes HT {formatXOF(m.snapshot.revenueHT)} · dépenses {formatXOF(m.snapshot.expenses)}</p>
                </div>
                <div className="flex gap-2">
                  <Button size="xs" variant="outline" onClick={() => exportClosing(m)}>Dossier comptable (CSV)</Button>
                  {isDG && !m.reopenedAt && <Button size="xs" variant="ghost" onClick={() => setReopen(m.month)}>Rouvrir</Button>}
                </div>
              </div>
            ))}
          </div>
        )}
      </ComponentCard>
      <ConfirmDialog isOpen={!!reopen} onClose={() => setReopen(null)} title="Rouvrir le mois" message="Les opérations datées de ce mois redeviendront modifiables. Le comptable doit être prévenu si les chiffres lui ont déjà été remis." reasonLabel="Motif" tone="danger" onConfirm={(reason) => run(reopenMonth, { month: reopen!, reason }).ok} />
    </div>
  );
}

function SnapshotView({ s, month }: { s: MonthClosing["snapshot"]; month: string }) {
  const rows: [string, number][] = [
    ["Ventes HT du mois (avoirs déduits)", s.revenueHT],
    ["Taxes facturées", s.taxes],
    ["Encaissements du mois", s.collected],
    ["Dépenses validées du mois", s.expenses],
    ["Valeur du stock (coût d'achat, au moment de la clôture)", s.stockValue],
    ["Créances clients (au moment de la clôture)", s.receivables],
    ["Dettes fournisseurs (au moment de la clôture)", s.payables],
  ];
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      <div className="rounded-xl border border-gray-200 p-3 dark:border-gray-700">
        <p className="mb-1 text-sm font-semibold text-gray-800 dark:text-white/90">Soldes au {formatDate(monthEnd(month))}</p>
        {s.accounts.map((a) => <p key={a.id} className="flex justify-between text-sm"><span>{a.name}</span><span className="font-medium">{formatXOF(a.balance)}</span></p>)}
      </div>
      <div className="rounded-xl border border-gray-200 p-3 dark:border-gray-700">
        <p className="mb-1 text-sm font-semibold text-gray-800 dark:text-white/90">Chiffres du mois · {s.invoices} facture(s)</p>
        {rows.map(([k, v]) => <p key={k} className="flex justify-between gap-3 text-sm"><span>{k}</span><span className="font-medium">{formatXOF(v)}</span></p>)}
      </div>
    </div>
  );
}

function exportClosing(m: MonthClosing) {
  const s = m.snapshot;
  exportCsv(`cloture-${m.month}.csv`, ["Rubrique", "Montant (FCFA)"], [
    ...s.accounts.map((a) => [`Solde fin de mois — ${a.name}`, a.balance]),
    ["Ventes HT du mois (avoirs déduits)", s.revenueHT],
    ["Taxes facturées", s.taxes],
    ["Encaissements du mois", s.collected],
    ["Dépenses validées du mois", s.expenses],
    ["Valeur du stock au coût d'achat (à la clôture)", s.stockValue],
    ["Créances clients (à la clôture)", s.receivables],
    ["Dettes fournisseurs (à la clôture)", s.payables],
    ["Nombre de factures", s.invoices],
    ["Note", m.note ?? ""],
  ]);
}
