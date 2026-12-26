"use client";
import {clFamily} from "@/lib/dailyOps";
import { ClProducts } from "@/components/common/DailyTools";

import { AreaChart, BarChart, DonutChart } from "@/components/charts/AppCharts";
import ComponentCard from "@/components/common/ComponentCard";
import DemoNotice from "@/components/common/DemoNotice";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import StatCard from "@/components/common/StatCard";
import { TextField } from "@/components/form/Field";
import Select from "@/components/form/Select";
import DataTable from "@/components/tables/DataTable";
import Button from "@/components/ui/button/Button";
import Tabs from "@/components/ui/tabs/Tabs";
import { useDemo } from "@/context/DemoStoreContext";
import { useOptions } from "@/hooks/useOptions";
import { ActivityIcon, BedIcon, CalenderIcon, DownloadIcon, PawIcon, PrinterIcon, ReceiptIcon, StethoscopeIcon, TruckIcon, WalletIcon } from "@/icons";
import { productName } from "@/lib/calc";
import { addDays, daysBetween, formatDate, formatXOF, formatExpiry } from "@/lib/format";
import { baseRole, roleLabel } from "@/lib/permissions";
import { activityByEstablishment, expensesByCategory, periodSummary, stockAlerts, userActivity, type Period } from "@/lib/services/reportsService";
import { PageFoot, PageLetterhead } from "@/components/print/PageLetterhead";
import { exportCsv, printPage } from "@/utils/export";
import { useMemo, useState } from "react";
import { saveDashboardPrefs } from "@/lib/services/dashboardService";
import { campaignEconomics } from "@/lib/campaignEconomics";
import { expiryCost } from "@/lib/expiryCost";
import { labelOf } from "@/lib/labels";

const PRESETS = [
  { value: "30", label: "30 derniers jours" },
  { value: "90", label: "90 derniers jours" },
  { value: "180", label: "6 derniers mois" },
  { value: "365", label: "12 derniers mois" },
  { value: "custom", label: "Personnalisée" },
];

/** Blocs des rapports, à afficher ou masquer (rapports à la carte). Les blocs « en plus » sont masqués par défaut. */
const REPORT_BLOCKS: { key: string; cat: string; label: string; extra?: boolean }[] = [
  { key: "cli-kpis", cat: "clinique", label: "Chiffres clés de l'activité" },
  { key: "cli-weekly", cat: "clinique", label: "Consultations par semaine" },
  { key: "cli-rdv", cat: "clinique", label: "Rendez-vous" },
  { key: "cli-missions", cat: "clinique", label: "Missions terrain" },
  { key: "cli-species", cat: "clinique", label: "Consultations par espèce", extra: true },
  { key: "cli-reasons", cat: "clinique", label: "Motifs de consultation les plus fréquents", extra: true },
  { key: "fin-kpis", cat: "finances", label: "Chiffres clés financiers" },
  { key: "fin-weekly", cat: "finances", label: "Encaissements par semaine" },
  { key: "fin-expenses", cat: "finances", label: "Dépenses par catégorie" },
  { key: "fin-methods", cat: "finances", label: "Encaissements par moyen de paiement", extra: true },
  { key: "fin-campaigns", cat: "finances", label: "Campagnes et actions : bilan", extra: true },
  { key: "stk-low", cat: "stock", label: "Produits en stock faible" },
  { key: "stk-expiring", cat: "stock", label: "Lots proches de la péremption" },
  { key: "stk-expired", cat: "stock", label: "Périmés et pertes (coût)", extra: true },
];

export default function ReportsPage() {
  const { db, today, user, can } = useDemo();
  const opts = useOptions();
  const isDG = user?.roleId === "dg";
  const showFinance = can("finances") || can("facturation");
  const showClinical = can("consultations") || isDG || baseRole(user?.roleId) === "vet";
  const [preset, setPreset] = useState("90");
  const [from, setFrom] = useState(addDays(today, -90));
  const [to, setTo] = useState(today);
  const [est, setEst] = useState("");
  const [cat, setCat] = useState(showClinical ? "clinique" : "finances");
  const { run } = useDemo();
  const [custom, setCustom] = useState(false);
  const saved = (db.dashboardPrefs ?? []).find((p) => p.userId === user?.id)?.reportHidden;
  const hidden = saved ?? REPORT_BLOCKS.filter((b) => b.extra).map((b) => b.key);
  const show = (k: string) => !hidden.includes(k);
  const toggleBlock = (k: string) => run(saveDashboardPrefs, { reportHidden: show(k) ? [...hidden, k] : hidden.filter((x) => x !== k) }, { silent: true });
  const period: Period = useMemo(() => (preset === "custom" ? { from, to, establishmentId: est || undefined } : { from: addDays(today, -Number(preset)), to: today, establishmentId: est || undefined }), [preset, from, to, est, today]);
  const s = useMemo(() => periodSummary(db, period, isDG), [db, period, isDG]);
  const byEst = useMemo(() => activityByEstablishment(db, period), [db, period]);
  const exp = useMemo(() => expensesByCategory(db, period, isDG), [db, period, isDG]);
  const alerts = useMemo(() => stockAlerts(db, today, est || undefined), [db, today, est]);
  const users = useMemo(() => userActivity(db, period), [db, period]);
  const weekly = useMemo(() => {
    const n = Math.min(26, Math.max(4, Math.ceil(daysBetween(period.from, period.to) / 7)));
    const labels: string[] = [];
    const cons: number[] = [];
    const rev: number[] = [];
    for (let i = n - 1; i >= 0; i--) {
      const end = addDays(period.to, -i * 7);
      const start = addDays(end, -6);
      labels.push(formatDate(start).slice(0, 5));
      cons.push(db.consultations.filter((c) => !c.legacy && c.date.slice(0, 10) >= start && c.date.slice(0, 10) <= end && (!est || c.establishmentId === est)).length);
      rev.push(db.payments.filter((p) => p.date >= start && p.date <= end).reduce((t, p) => t + p.amount, 0));
    }
    return { labels, cons, rev };
  }, [db, period, est]);

  const exportSummary = () =>
    exportCsv(`cliva-rapport-${period.from}-${period.to}`, ["Indicateur", "Valeur"], [
      ["Période", `${formatDate(period.from)} → ${formatDate(period.to)}`],
      ["Établissement", est ? opts.establishments.find((e) => e.value === est)?.label : "Tous"],
      ["Consultations", s.consultations],
      ["Consultations validées", s.consultationsValidated],
      ["Patients suivis", s.patientsSeen],
      ["Rendez-vous", s.appointments],
      ["Rendez-vous honorés", s.honored],
      ["Rendez-vous annulés", s.cancelled],
      ["Absences", s.absent],
      ["Hospitalisations", s.hospitalizations],
      ["Journées d'hospitalisation", s.hospDays],
      ["Missions terrain", s.missions],
      ...(showFinance ? [["Chiffre d'affaires net (XOF)", s.revenue], ["Encaissements (XOF)", s.collected], ["Impayés (XOF)", s.unpaid], ["Dépenses (XOF)" + (isDG ? "" : " hors salaires"), s.expenses]] : []),
      ...(isDG ? [["Résultat (XOF, confidentiel)", s.result]] : []),
      ["Produits en stock faible", alerts.low.length],
      ["Lots proches de la péremption", alerts.expiring.length],
      ["Source", "Données enregistrées dans Cliva"],
    ]);

  const extra = useMemo(() => {
    const inP = (d: string) => d.slice(0, 10) >= period.from && d.slice(0, 10) <= period.to;
    const cons = db.consultations.filter((c) => !c.legacy && inP(c.date) && (!est || c.establishmentId === est));
    const count = (xs: string[]) => [...xs.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map<string, number>())].sort((a, b) => b[1] - a[1]);
    const species = count(cons.map((c) => db.patients.find((p) => p.id === c.patientId)?.species || "Autre")).slice(0, 8);
    const reasons = count(cons.map((c) => (c.reason || "").trim()).filter(Boolean)).slice(0, 10);
    const pays = db.payments.filter((p) => inP(p.date));
    const methods = [...pays.reduce((m, p) => m.set(labelOf("paymentMethod", p.method) || p.method, (m.get(labelOf("paymentMethod", p.method) || p.method) ?? 0) + p.amount), new Map<string, number>())];
    const campaigns = (db.campaigns ?? []).filter((c) => (c.endDate ?? today) >= period.from && c.startDate <= period.to).map((c) => {
      const e = campaignEconomics(db, c.id, today);
      return { id: c.id, name: c.name, billed: e.billed, margin: e.margin, after90: e.windows[1]?.revenue ?? 0 };
    });
    const expiry = expiryCost(db, { today, est: est || undefined, from: period.from, to: period.to });
    return { species, reasons, methods, campaigns, expiry };
  }, [db, period, est, today]);
  const tabs = [
    ...(showClinical ? [{ key: "clinique", label: "Activité clinique" }] : []),
    ...(showFinance ? [{ key: "finances", label: "Finances" }] : []),
    { key: "stock", label: "Stock" },
    { key: "etablissements", label: "Établissements" },
    ...(isDG ? [{ key: "utilisateurs", label: "Utilisateurs" }] : []),
  ];

  return (
    <div className="space-y-4 md:space-y-6">
      <PageLetterhead title="Rapports et statistiques" sub={<p>{formatDate(period.from)} au {formatDate(period.to)}</p>} />
      <PageBreadcrumb
        pageTitle="Rapports et statistiques"
        subtitle={`${formatDate(period.from)} → ${formatDate(period.to)}`}
        actions={
          <>
            <Button size="sm" variant={custom ? "primary" : "outline"} onClick={() => setCustom(!custom)}>Personnaliser</Button>
            <Button size="sm" variant="outline" startIcon={<DownloadIcon />} onClick={exportSummary}>Export CSV</Button>
            <Button size="sm" variant="outline" startIcon={<PrinterIcon />} onClick={printPage}>Imprimer</Button>
          </>
        }
      />
      <div className="grid grid-cols-1 gap-2 rounded-3xl border border-gray-200/70 bg-white shadow-cliva p-4 sm:grid-cols-2 lg:grid-cols-5 dark:border-gray-800 dark:bg-white/3 print:hidden">
        <Select value={preset} onChange={setPreset} options={PRESETS} />
        {preset === "custom" && (
          <>
            <TextField label="" type="date" value={from} onChange={setFrom} />
            <TextField label="" type="date" value={to} onChange={setTo} />
          </>
        )}
        <Select value={est} onChange={setEst} options={opts.establishments} placeholder="Tous les établissements" allowEmpty />
      </div>
      <Tabs tabs={tabs} active={cat} onChange={setCat} className="print:hidden" />
      {custom && (
        <div className="rounded-2xl border border-brand-200 bg-brand-25 p-4 print:hidden dark:border-brand-500/30 dark:bg-brand-500/5" data-testid="report-custom">
          <p className="text-sm font-medium text-gray-800 dark:text-white/90">Ce que vous voulez voir dans « {tabs.find((t) => t.key === cat)?.label} »</p>
          <p className="mb-2 text-theme-xs text-gray-500">Cochez ou décochez : le choix est gardé pour vous seul, et l&apos;impression suit le même choix.</p>
          <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
            {REPORT_BLOCKS.filter((b) => b.cat === cat).map((b) => (
              <label key={b.key} className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                <input type="checkbox" checked={show(b.key)} onChange={() => toggleBlock(b.key)} />
                {b.label}
                {b.extra && <span className="rounded-full bg-white px-1.5 text-[10px] text-gray-500 dark:bg-white/10">en plus</span>}
              </label>
            ))}
            {!REPORT_BLOCKS.some((b) => b.cat === cat) && <p className="text-theme-xs text-gray-500">Cet onglet n&apos;a qu&apos;un bloc.</p>}
          </div>
          {saved && <button type="button" onClick={() => run(saveDashboardPrefs, { reportHidden: REPORT_BLOCKS.filter((b) => b.extra).map((b) => b.key) }, { silent: true })} className="mt-2 text-theme-xs font-medium text-brand-600 hover:underline">Revenir au choix d&apos;origine</button>}
        </div>
      )}

      {cat === "clinique" && (
        <>
          {show("cli-kpis") && <div className="grid grid-cols-1 gap-3 2xsm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Consultations" value={s.consultations} hint={`${s.consultationsValidated} validées`} icon={<StethoscopeIcon />} />
            <StatCard label="Patients suivis" value={s.patientsSeen} icon={<PawIcon />} tone="secondary" />
            <StatCard label="RDV honorés / annulés" value={`${s.honored} / ${s.cancelled}`} hint={`${s.appointments} RDV · ${s.absent} absence(s) · taux ${s.appointments ? Math.round((s.honored / s.appointments) * 100) : 0} %`} icon={<CalenderIcon />} tone="tertiary" />
            <StatCard label="Hospitalisations" value={s.hospitalizations} hint={`${s.hospDays} journée(s)`} icon={<BedIcon />} tone="warning" />
          </div>}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3 xl:gap-6">
            {show("cli-weekly") && <ComponentCard title="Consultations par semaine" className={show("cli-rdv") ? "xl:col-span-2" : "xl:col-span-3"}>
              <BarChart labels={weekly.labels} series={[{ name: "Consultations", data: weekly.cons }]} height={260} />
            </ComponentCard>}
            {show("cli-rdv") && <ComponentCard title="Rendez-vous">
              <DonutChart labels={["Honorés", "Annulés", "Absents", "Autres"]} values={[s.honored, s.cancelled, s.absent, Math.max(0, s.appointments - s.honored - s.cancelled - s.absent)]} />
            </ComponentCard>}
          </div>
          {show("cli-missions") && <ComponentCard title="Missions terrain">
            <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <div><p className="text-theme-xs text-gray-500">Missions</p><p className="text-lg font-semibold">{s.missions}</p></div>
              <div><p className="text-theme-xs text-gray-500">Terminées</p><p className="text-lg font-semibold">{s.missionsDone}</p></div>
              <div className="col-span-2 flex items-center gap-2 text-gray-500"><TruckIcon className="size-5" /> Interventions et consommations détaillées dans chaque mission.</div>
            </div>
          </ComponentCard>}
          {(show("cli-species") || show("cli-reasons")) && (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 xl:gap-6">
              {show("cli-species") && (
                <ComponentCard title="Consultations par espèce">
                  <DonutChart labels={extra.species.map((x) => x[0])} values={extra.species.map((x) => x[1])} />
                </ComponentCard>
              )}
              {show("cli-reasons") && (
                <ComponentCard title="Motifs les plus fréquents">
                  <ul className="space-y-1 text-sm">{extra.reasons.map(([r, n]) => <li key={r} className="flex justify-between gap-3"><span className="truncate">{r}</span><span className="tabular-nums text-gray-500">{n}</span></li>)}</ul>
                  {!extra.reasons.length && <p className="text-sm text-gray-500">Aucune consultation sur la période.</p>}
                </ComponentCard>
              )}
            </div>
          )}
        </>
      )}

      {cat === "finances" && showFinance && (
        <>
          {show("fin-kpis") && <div className="grid grid-cols-1 gap-3 2xsm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Chiffre d'affaires net" value={formatXOF(s.revenue)} icon={<ReceiptIcon />} />
            <StatCard label="Encaissements" value={formatXOF(s.collected)} icon={<WalletIcon />} tone="tertiary" />
            <StatCard label="Impayés (à date)" value={formatXOF(s.unpaid)} icon={<ReceiptIcon />} tone="error" />
            <StatCard label={isDG ? "Résultat (confidentiel)" : "Dépenses hors salaires"} value={formatXOF(isDG ? s.result : s.expenses)} icon={<ActivityIcon />} tone={isDG && s.result < 0 ? "error" : "warning"} />
          </div>}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3 xl:gap-6">
            {show("fin-weekly") && <ComponentCard title="Encaissements par semaine" className={show("fin-expenses") ? "xl:col-span-2" : "xl:col-span-3"}>
              <AreaChart labels={weekly.labels} series={[{ name: "Encaissé", data: weekly.rev }]} currency height={260} />
            </ComponentCard>}
            {show("fin-expenses") && <ComponentCard title="Dépenses par catégorie">
              <DonutChart labels={exp.labels} values={exp.values} currency />
            </ComponentCard>}
          </div>
          {(show("fin-methods") || show("fin-campaigns")) && (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 xl:gap-6">
              {show("fin-methods") && (
                <ComponentCard title="Encaissements par moyen de paiement">
                  <DonutChart labels={extra.methods.map((x) => x[0])} values={extra.methods.map((x) => x[1])} currency />
                </ComponentCard>
              )}
              {show("fin-campaigns") && (
                <ComponentCard title="Campagnes et actions : bilan">
                  <DataTable rows={extra.campaigns} rowKey={(x) => x.id} emptyTitle="Aucune campagne sur la période" columns={[{ key: "n", header: "Campagne", primary: true, render: (x) => x.name }, { key: "b", header: "Facturé", align: "end", render: (x) => formatXOF(x.billed) }, { key: "m", header: "Marge", align: "end", render: (x) => formatXOF(x.margin) }, { key: "a", header: "Induit 90 j", align: "end", render: (x) => formatXOF(x.after90) }]} />
                </ComponentCard>
              )}
            </div>
          )}
        </>
      )}

      {cat === "stock" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-6">
          <ClProducts period={period}/>
          {show("stk-low") && <ComponentCard title={`Produits en stock faible (${alerts.low.length})`}>
            <DataTable rows={[...alerts.low].sort((a,b)=>clFamily(a).localeCompare(clFamily(b),"fr"))} rowKey={(p) => p.id} pageSize={8} columns={[{ key: "n", header: "Article", primary: true, render: (p) => clFamily(p)+" · "+p.name }, { key: "t", header: "Seuil", align: "end", render: (p) => p.alertThreshold }]} emptyTitle="Aucun" />
          </ComponentCard>}
          {show("stk-expiring") && <ComponentCard title={`Lots proches de la péremption (${alerts.expiring.length})`}>
            <DataTable rows={alerts.expiring} rowKey={(l) => l.id} pageSize={8} columns={[{ key: "n", header: "Article / lot", primary: true, render: (l) => `${clFamily(db.products.find(p=>p.id===l.productId))} · ${productName(db, l.productId)} — ${l.ref}` }, { key: "e", header: "Péremption", render: (l) => formatExpiry(l.expiryDate) }, { key: "q", header: "Qté", align: "end", render: (l) => l.qtyAvailable }]} emptyTitle="Aucun" />
          </ComponentCard>}
          {show("stk-expired") && (
            <ComponentCard title="Périmés et pertes (coût au prix d'achat)" className="lg:col-span-2">
              <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                <div><p className="text-theme-xs text-gray-500">Périmés encore en stock</p><p className="text-lg font-semibold text-error-600">{formatXOF(extra.expiry.totals.blocked)}</p></div>
                <div><p className="text-theme-xs text-gray-500">Pertes sur la période</p><p className="text-lg font-semibold">{formatXOF(extra.expiry.totals.lost)}</p></div>
                <div><p className="text-theme-xs text-gray-500">Dont périmés</p><p className="text-lg font-semibold">{formatXOF(extra.expiry.totals.lostExpired)}</p></div>
                <div><p className="text-theme-xs text-gray-500">À écouler sous 90 jours</p><p className="text-lg font-semibold">{formatXOF(extra.expiry.totals.atRisk)}</p></div>
              </div>
            </ComponentCard>
          )}
        </div>
      )}

      {cat === "etablissements" && (
        <ComponentCard title="Performance par établissement">
          <BarChart labels={byEst.map((e) => e.name.replace("Cliva ", ""))} series={[{ name: "Consultations", data: byEst.map((e) => e.consultations) }, { name: "Rendez-vous", data: byEst.map((e) => e.appointments) }]} height={260} />
          <DataTable
            rows={byEst}
            rowKey={(e) => e.id}
            columns={[
              { key: "n", header: "Établissement", primary: true, render: (e) => e.name },
              { key: "c", header: "Consultations", align: "end", render: (e) => e.consultations },
              { key: "a", header: "RDV", align: "end", render: (e) => e.appointments },
              { key: "m", header: "Missions", align: "end", render: (e) => e.missions },
              ...(showFinance ? [{ key: "r", header: "CA net", align: "end" as const, render: (e: (typeof byEst)[number]) => formatXOF(e.revenue) }] : []),
            ]}
          />
        </ComponentCard>
      )}

      {cat === "utilisateurs" && isDG && (
        <ComponentCard title="Activité des utilisateurs" desc="Visible du seul profil DG">
          <DataTable
            rows={users}
            rowKey={(u) => u.user.id}
            columns={[
              { key: "n", header: "Utilisateur", primary: true, render: (u) => <span>{u.user.name} {!u.user.active && <span className="text-theme-xs text-gray-500">(désactivé)</span>}</span> },
              { key: "r", header: "Rôle", render: (u) => roleLabel(u.user.roleId) },
              { key: "a", header: "Actions journalisées", align: "end", render: (u) => u.actions },
              { key: "c", header: "Consultations (resp.)", align: "end", render: (u) => u.consultations },
              { key: "p", header: "Encaissements", align: "end", render: (u) => u.payments },
            ]}
          />
        </ComponentCard>
      )}
      <PageFoot />
    </div>
  );
}
