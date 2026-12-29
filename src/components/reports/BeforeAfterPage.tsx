"use client";

import ComponentCard from "@/components/common/ComponentCard";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import Select from "@/components/form/Select";
import DataTable from "@/components/tables/DataTable";
import Button from "@/components/ui/button/Button";
import Tabs from "@/components/ui/tabs/Tabs";
import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { workRows, workTotals, type When, type WorkRow } from "@/lib/beforeAfter";
import { formatDate, formatXOF } from "@/lib/format";
import { visitsToDate } from "@/lib/services/legacyService";
import { exportCsv } from "@/utils/export";
import { useMemo, useState } from "react";

const KIND: Record<WorkRow["kind"], string> = { consultation: "Consultation", facture: "Facturé", encaissement: "Encaissé", depense: "Dépense", reste: "Reste dû" };
const WHEN: Record<When, string> = { avant: "Avant Cliva", avec: "Avec Cliva" };

/** v132 : vue d'ensemble de l'activité, avant et avec Cliva. Les deux parties restent séparées. */
export default function BeforeAfterPage() {
  const { db, user } = useDemo();
  const [when, setWhen] = useState<"tout" | When>("tout");
  const [year, setYear] = useState("");
  const [kind, setKind] = useState("");
  const all = useMemo(() => workRows(db, user?.roleId === "dg"), [db, user]);
  const wrong = useMemo(() => visitsToDate(db).length, [db]);
  const years = [...new Set(all.map((r) => r.date.slice(0, 4)))].sort().reverse();
  const rows = all.filter((r) => (when === "tout" || r.when === when) && (!year || r.date.startsWith(year)));
  const cols: When[] = when === "tout" ? ["avant", "avec"] : [when];
  const by = (w: When, y = "") => workTotals(rows.filter((r) => r.when === w && r.date.startsWith(y)));
  const LINES = [["Consultations", "consultations"], ["Animaux vus", "animals"], ["Facturé", "billed"], ["Encaissé", "collected"], ["Reste dû aujourd'hui", "owed"], ["Dépenses", "expenses"]] as const;
  const show = (w: When, k: (typeof LINES)[number][1]) => { const t = by(w); return k === "consultations" || k === "animals" ? t[k].toLocaleString("fr-FR") : formatXOF(t[k]); };
  const list = rows.filter((r) => !kind || r.kind === kind);
  const shownYears = years.filter((y) => rows.some((r) => r.date.startsWith(y)));
  return (
    <div className="space-y-4 md:space-y-6">
      <PageBreadcrumb pageTitle="Avant et avec Cliva" subtitle="Toute l'activité de la clinique, avec ce qui vient de l'ancien cahier" trail={[{ label: "Rapports", href: "/rapports" }]}
        actions={<Button size="sm" variant="outline" onClick={() => exportCsv("cliva-avant-avec", ["Période", "Type", "Date", "Libellé", "Détail", "Montant"], list.map((r) => [WHEN[r.when], KIND[r.kind], r.date, r.title, r.sub, r.amount ?? ""]))}>Export CSV</Button>} />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs tabs={[{ key: "tout", label: "Tout" }, { key: "avant", label: "Avant Cliva" }, { key: "avec", label: "Avec Cliva" }]} active={when} onChange={(k) => setWhen(k as typeof when)} />
        <div className="sm:w-52"><Select value={year} onChange={setYear} options={years.map((y) => ({ value: y, label: y }))} placeholder="Toutes les années" allowEmpty /></div>
      </div>
      {wrong > 0 && <p className="rounded-2xl border border-warning-200 bg-warning-50 px-4 py-3 text-sm text-warning-800 dark:border-warning-500/30 dark:bg-warning-500/10 dark:text-warning-300">{wrong} visite(s) d&apos;avant Cliva ont peut-être une mauvaise date : les années ci-dessous peuvent être fausses. <Link href="/clients/reprise-dossiers?onglet=dates" className="font-medium underline">Corriger les dates</Link></p>}
      <ComponentCard title="En résumé" desc="Avant Cliva : montants notés dans le cahier, pour repère, jamais dans la comptabilité de Cliva. « Reste dû » compte aussi les anciennes dettes saisies au démarrage.">
        <table className="w-full text-sm" data-testid="before-after">
          <thead><tr className="border-b border-gray-200 text-gray-500 dark:border-gray-800"><th className="py-2 text-start font-medium"><span className="sr-only">Mesure</span></th>{cols.map((w) => <th key={w} className="py-2 ps-3 text-end font-medium">{WHEN[w]}</th>)}</tr></thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
            {LINES.map(([label, k]) => <tr key={k}><td className="py-2.5 text-gray-600 dark:text-gray-400">{label}</td>{cols.map((w) => <td key={w} className="py-2.5 ps-3 text-end font-semibold tabular-nums text-gray-900 dark:text-white">{show(w, k)}</td>)}</tr>)}
          </tbody>
        </table>
      </ComponentCard>
      <ComponentCard title="Par année">
        <ul className="divide-y divide-gray-100 dark:divide-gray-800">
          {shownYears.map((y) => (
            <li key={y} className="flex flex-col gap-1 py-3 text-sm sm:flex-row sm:gap-6">
              <strong className="w-16 text-gray-900 dark:text-white">{y}</strong>
              <div className="grid flex-1 gap-1 sm:grid-cols-2 sm:gap-6">
                {cols.map((w) => { const t = by(w, y); return <p key={w} className="text-gray-700 dark:text-gray-300"><span className="block text-theme-xs text-gray-500">{WHEN[w]}</span>{t.consultations || t.billed || t.expenses ? <>{t.consultations.toLocaleString("fr-FR")} consultation(s), <strong>{formatXOF(t.billed)}</strong> facturés, {formatXOF(t.expenses)} dépensés</> : "Rien"}</p>; })}
              </div>
            </li>
          ))}
          {!shownYears.length && <li className="py-3 text-sm text-gray-500">Rien sur cette période.</li>}
        </ul>
      </ComponentCard>
      <ComponentCard title="Le détail" actions={<div className="w-52"><Select value={kind} onChange={setKind} options={Object.entries(KIND).map(([value, label]) => ({ value, label }))} placeholder="Tout voir" allowEmpty /></div>}>
        <DataTable rows={list} rowKey={(r) => r.kind + r.id} initialSort={{ key: "d", dir: "desc" }} columns={[
          { key: "t", header: "Quoi", primary: true, render: (r) => <span className="flex flex-col">{r.href ? <Link href={r.href} className="font-medium hover:underline">{r.title}</Link> : <span className="font-medium">{r.title}</span>}<span className="text-theme-xs text-gray-500">{r.sub}</span></span> },
          { key: "k", header: "Type", sortValue: (r) => r.kind, render: (r) => KIND[r.kind] },
          { key: "w", header: "Période", sortValue: (r) => r.when, render: (r) => WHEN[r.when] },
          { key: "d", header: "Date", sortValue: (r) => r.date, render: (r) => formatDate(r.date) },
          { key: "a", header: "Montant", align: "end", sortValue: (r) => r.amount ?? 0, render: (r) => (r.amount === undefined ? "—" : formatXOF(r.amount)) },
        ]} emptyTitle="Rien sur cette période" />
      </ComponentCard>
    </div>
  );
}
