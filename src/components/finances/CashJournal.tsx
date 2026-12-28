"use client";

import ComponentCard from "@/components/common/ComponentCard";
import PrintSheet from "@/components/print/PrintSheet";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { DownloadIcon, PrinterIcon } from "@/icons";
import { accountName } from "@/lib/calc";
import { accountJournal, journalPeriod, type JournalRow } from "@/lib/cashJournal";
import { addDays, formatDate, formatXOF } from "@/lib/format";
import { cn } from "@/utils";
import { exportCsv } from "@/utils/export";
import { useMemo, useState } from "react";

type Preset = "jour" | "semaine" | "mois" | "mois_dernier" | "tout" | "dates";
const PRESETS: [Preset, string][] = [["jour", "Aujourd'hui"], ["semaine", "7 derniers jours"], ["mois", "Ce mois"], ["mois_dernier", "Mois dernier"], ["tout", "Tout"], ["dates", "Dates au choix"]];
const STEP = 100;

function rangeOf(p: Preset, today: string): [string, string] {
  if (p === "jour") return [today, today];
  if (p === "semaine") return [addDays(today, -6), today];
  if (p === "mois_dernier") {
    const end = addDays(`${today.slice(0, 7)}-01`, -1);
    return [`${end.slice(0, 7)}-01`, end];
  }
  if (p === "tout") return ["0000-01-01", "9999-12-31"];
  return [`${today.slice(0, 7)}-01`, today];
}

/** v127 : journal d'une caisse ou d'un compte : entrées, sorties et solde après chaque opération. */
export default function CashJournal({ accountId }: { accountId: string }) {
  const { db, user, today } = useDemo();
  const [preset, setPreset] = useState<Preset>("mois");
  const [custom, setCustom] = useState<[string, string]>(() => rangeOf("mois", today));
  const [only, setOnly] = useState<"" | "in" | "out">("");
  const [shown, setShown] = useState(STEP);
  const [print, setPrint] = useState(false);
  const all = useMemo(() => accountJournal(db, accountId, user?.roleId === "dg"), [db, accountId, user?.roleId]);
  const [from, to] = preset === "dates" ? custom : rangeOf(preset, today);
  const j = useMemo(() => journalPeriod(all, from, to), [all, from, to]);
  const rows = only ? j.rows.filter((r) => (only === "in" ? r.amount > 0 : r.amount < 0)) : j.rows;
  const name = accountName(db, accountId);
  const period = preset === "tout" ? "depuis l'ouverture" : from === to ? `le ${formatDate(from)}` : `du ${formatDate(from)} au ${formatDate(to)}`;
  // De l'argent en main ne descend jamais sous zéro : un solde négatif signale une entrée oubliée ou un montant faux.
  const isCash = db.accounts.find((a) => a.id === accountId)?.type !== "banque";
  const under = isCash ? j.rows.find((r) => r.balance < 0) : undefined;
  const wrong = preset === "dates" && (!from || !to || from > to);
  const pick = (p: Preset) => { if (p === "dates" && preset !== "tout") setCustom([from, to]); setPreset(p); setShown(STEP); };
  const csv = () => exportCsv(`journal-${name.normalize("NFD").replace(/[^a-zA-Z0-9]+/g, "-").toLowerCase()}-${preset === "tout" ? today : `${from}-au-${to}`}`, ["Date", "Type", "Libellé", "Entrée", "Sortie", "Solde"], [
    ["", "", "Solde de départ", "", "", j.start],
    ...rows.map((r) => [formatDate(r.date), r.kind, r.label, r.amount > 0 ? r.amount : "", r.amount < 0 ? -r.amount : "", r.balance]),
    ["", "", "Total de la période", j.in, j.out, j.end],
  ]);
  const totals = (className?: string) => (
    <dl className={cn("grid grid-cols-2 gap-2 sm:grid-cols-4", className)} data-testid="journal-totals">
      {([["Solde de départ", j.start, ""], ["Entrées", j.in, "text-success-600"], ["Sorties", j.out, "text-error-600"], ["Solde de fin", j.end, ""]] as const).map(([l, v, c]) => (
        <div key={l} className="rounded-xl bg-gray-50 px-3 py-2 dark:bg-white/5"><dt className="text-theme-xs text-gray-500">{l}</dt><dd className={cn("font-semibold tabular-nums", c)}>{formatXOF(v)}</dd></div>
      ))}
    </dl>
  );
  const chip = (on: boolean) => cn("min-h-9 rounded-full px-3 text-theme-sm", on ? "bg-brand-500 font-medium text-white" : "bg-gray-100 text-gray-700 dark:bg-white/5 dark:text-gray-300");
  const field = "h-10 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700";
  return (
    <ComponentCard
      title={`Journal : ${name}`}
      desc="Toutes les entrées et sorties, avec le solde après chacune."
      actions={
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" startIcon={<DownloadIcon />} disabled={wrong} onClick={csv}>Excel (CSV)</Button>
          <Button size="sm" variant="outline" startIcon={<PrinterIcon />} disabled={wrong} onClick={() => setPrint(true)}>Imprimer</Button>
        </div>
      }
    >
      <div className="space-y-3" data-testid="cash-journal">
        <div className="flex flex-wrap items-center gap-1.5">{PRESETS.map(([k, l]) => <button key={k} type="button" aria-pressed={preset === k} onClick={() => pick(k)} className={chip(preset === k)}>{l}</button>)}</div>
        {preset === "dates" && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <label className="flex items-center gap-2">Du <input type="date" className={field} value={custom[0]} onChange={(e) => setCustom([e.target.value, custom[1]])} /></label>
            <label className="flex items-center gap-2">au <input type="date" className={field} value={custom[1]} onChange={(e) => setCustom([custom[0], e.target.value])} /></label>
            {wrong && <span role="alert" className="text-error-600">La première date doit être avant la seconde.</span>}
          </div>
        )}
        {!wrong && (
          <>
            {totals()}
            {under && <p role="alert" className="rounded-xl bg-warning-50 p-3 text-sm text-warning-800 dark:bg-warning-500/10 dark:text-warning-300">Le solde passe sous zéro le {formatDate(under.date)} ({under.label}). C&apos;est normalement impossible : une entrée a sans doute été oubliée, ou le solde d&apos;ouverture est à corriger.</p>}
            <div className="flex flex-wrap items-center gap-1.5 text-theme-sm">{([["", "Tout voir"], ["in", "Entrées seulement"], ["out", "Sorties seulement"]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={only === k} onClick={() => setOnly(k)} className={cn("min-h-9 rounded-lg px-2.5", only === k ? "font-semibold text-brand-600 underline" : "text-gray-600 dark:text-gray-400")}>{l}</button>)}<span className="ms-auto text-theme-xs text-gray-500">{rows.length} opération(s) {period}</span></div>
            {rows.length === 0 ? <p className="rounded-xl bg-gray-50 p-4 text-center text-sm text-gray-500 dark:bg-white/5">Aucune opération {period}. Le solde reste à {formatXOF(j.start)}.</p> : (
              <>
                <div className="custom-scrollbar relative hidden overflow-x-auto md:block">
                  <table className="min-w-full text-sm">
                    <thead><tr className="border-b border-gray-200 text-theme-xs text-gray-500 dark:border-gray-800"><th className="py-2 pe-3 text-start font-medium">Date</th><th className="py-2 pe-3 text-start font-medium">Type</th><th className="py-2 pe-3 text-start font-medium">Libellé</th><th className="py-2 pe-3 text-end font-medium">Entrée</th><th className="py-2 pe-3 text-end font-medium">Sortie</th><th className="py-2 text-end font-medium">Solde</th></tr></thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                      {rows.slice(0, shown).map((r) => (
                        <tr key={r.id}><td className="whitespace-nowrap py-2 pe-3">{formatDate(r.date)}</td><td className="whitespace-nowrap py-2 pe-3 text-gray-500">{r.kind}</td><td className="py-2 pe-3">{r.label}</td><td className="whitespace-nowrap py-2 pe-3 text-end tabular-nums text-success-600">{r.amount > 0 ? formatXOF(r.amount) : ""}</td><td className="whitespace-nowrap py-2 pe-3 text-end tabular-nums text-error-600">{r.amount < 0 ? formatXOF(-r.amount) : ""}</td><td className={cn("whitespace-nowrap py-2 text-end font-medium tabular-nums", r.balance < 0 && "text-error-600")}>{formatXOF(r.balance)}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <ul className="divide-y divide-gray-100 md:hidden dark:divide-gray-800">
                  {rows.slice(0, shown).map((r) => (
                    <li key={r.id} className="flex items-start justify-between gap-3 py-2.5 text-sm"><span className="min-w-0"><span className="block break-words">{r.label}</span><span className="block text-theme-xs text-gray-500">{formatDate(r.date)} · {r.kind}</span></span><span className="shrink-0 text-end tabular-nums"><span className={cn("block font-medium", r.amount >= 0 ? "text-success-600" : "text-error-600")}>{r.amount >= 0 ? "+ " : "− "}{formatXOF(Math.abs(r.amount))}</span><span className="block text-theme-xs text-gray-500">solde {formatXOF(r.balance)}</span></span></li>
                  ))}
                </ul>
                {rows.length > shown && <Button size="sm" variant="outline" onClick={() => setShown(shown + STEP)}>Voir la suite ({rows.length - shown})</Button>}
              </>
            )}
          </>
        )}
      </div>
      <PrintSheet<JournalRow>
        open={print}
        onClose={() => setPrint(false)}
        title="Journal de caisse"
        filters={[name, period, ...(only ? [only === "in" ? "entrées seulement" : "sorties seulement"] : [])]}
        summary={totals("grid-cols-4")}
        rows={rows}
        rowKey={(r) => r.id}
        emptyText="Aucune opération sur la période."
        columns={[
          { header: "Date", render: (r) => formatDate(r.date) },
          { header: "Type", render: (r) => r.kind },
          { header: "Libellé", render: (r) => r.label },
          { header: "Entrée", align: "end", render: (r) => (r.amount > 0 ? formatXOF(r.amount) : "") },
          { header: "Sortie", align: "end", render: (r) => (r.amount < 0 ? formatXOF(-r.amount) : "") },
          { header: "Solde", align: "end", render: (r) => formatXOF(r.balance) },
        ]}
      />
    </ComponentCard>
  );
}
