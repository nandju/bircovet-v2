"use client";
import {clFamilyText} from "@/lib/dailyOps";
import { ClStaff } from "@/components/common/DailyTools";

import { waText } from "@/lib/humanText";
import ComponentCard from "@/components/common/ComponentCard";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { TextField } from "@/components/form/Field";
import { PrintFrame, PrintHeader } from "@/components/print/PrintSheet";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { BUCKET_META } from "@/lib/daily";
import { dailyReport, dailyReportText, type DailyReport } from "@/lib/dailyReport";
import { formatDate, formatXOF } from "@/lib/format";
import { pushDailyReport } from "@/lib/services/reportsService";
import { useQueryParam } from "@/hooks/useQueryFlag";
import { useMemo, useState } from "react";
import KpiBoard from "./KpiBoard";
import { periodKpis, type PeriodKind } from "@/lib/periodKpis";
import { cn } from "@/utils";

/** Rapport du jour : imprimable sur une page, à partager dans un groupe ou à envoyer au DG. */
export default function DailyReportPage() {
  const { db, today, establishment, run, user } = useDemo();
  const [day, setDay] = useState(useQueryParam("jour") || today);
  const [print, setPrint] = useState(false);
  const [kind, setKind] = useState<PeriodKind>("jour");
  const r = useMemo(() => dailyReport(db, day, establishment?.id), [db, day, establishment?.id]);
  const pk = useMemo(() => periodKpis(db, kind, day, establishment?.id), [db, kind, day, establishment?.id]);
  const clinic = db.settings.clinicName || "Cabinet";
  const periodTitle = kind === "jour" ? `Rapport du ${formatDate(day)}` : `Rapport ${kind === "semaine" ? "de la semaine" : "du mois"}, du ${formatDate(pk.range.from)} au ${formatDate(pk.range.to)}`;
  const kpiText = pk.kpis.map((k) => `${k.label} : ${k.money ? formatXOF(k.value) : Math.round(k.value).toLocaleString("fr-FR")}${k.value === k.prev ? " (=)" : ` (${k.value > k.prev ? "▲" : "▼"} ${k.pct == null ? "nouveau" : `${k.pct > 0 ? "+" : ""}${String(k.pct).replace(".", ",")} %`})`}`).join("\n");
  const text = kind === "jour" ? `${dailyReportText(r, clinic)}\n\nIndicateurs (par rapport ${pk.range.vs}) :\n${kpiText}` : `${clinic} · ${periodTitle}\n\nIndicateurs (par rapport ${pk.range.vs}) :\n${kpiText}`;
  return (
    <div className="space-y-4">
      <PageBreadcrumb pageTitle="Rapport du jour, de la semaine, du mois" subtitle="Indicateurs comparés à la période précédente (hausse en vert, baisse en rouge), puis le détail du jour, en une page" trail={[{ label: "Rapports", href: "/rapports" }]} />
      <div role="tablist" aria-label="Période" className="inline-grid grid-cols-3 gap-1 rounded-2xl border border-gray-200 bg-gray-50 p-1 dark:border-gray-800 dark:bg-gray-900">
        {(["jour", "semaine", "mois"] as const).map((k) => <button key={k} role="tab" aria-selected={kind === k} onClick={() => setKind(k)} className={cn("rounded-xl px-4 py-1.5 text-sm font-medium", kind === k ? "bg-white text-gray-900 shadow-theme-xs dark:bg-gray-800 dark:text-white" : "text-gray-600")}>{k === "jour" ? "Jour" : k === "semaine" ? "Semaine" : "Mois"}</button>)}
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <TextField label="Jour" type="date" value={day} max={today} onChange={(x) => x && setDay(x)} />
        <Button size="sm" variant="outline" onClick={() => setPrint(true)}>Imprimer / PDF</Button>
        <a href={`https://wa.me/?text=${waText(text)}`} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center rounded-lg bg-success-600 px-3 text-sm font-medium text-white hover:bg-success-700">Partager sur WhatsApp</a>
        <Button size="sm" variant="ghost" onClick={() => void navigator.clipboard?.writeText(text)}>Copier le texte (Google Chat, e-mail…)</Button>
        {user?.roleId !== "dg" && <Button size="sm" onClick={() => run(pushDailyReport, { day, text })}>Envoyer au DG dans l&apos;application</Button>}
      </div>
      {kind==="jour"&&<ClStaff day={day}/>}
      <ComponentCard title={periodTitle} desc={`Comparé ${pk.range.vs}`}>
        <KpiBoard kpis={pk.kpis} prevLabel={pk.range.label} vs={pk.range.vs} />
      </ComponentCard>
      {kind === "jour" && (
        <ComponentCard title={`Détail du ${formatDate(day)}`}>
          <ReportBody r={r} />
        </ComponentCard>
      )}
      <PrintFrame open={print} onClose={() => setPrint(false)} title={periodTitle}>
        <article className="mx-auto w-[190mm] bg-white p-[8mm] text-[10.5px] leading-snug text-gray-900">
          <PrintHeader title={kind === "jour" ? "Rapport du jour" : kind === "semaine" ? "Rapport de la semaine" : "Rapport du mois"} sub={kind === "jour" ? formatDate(day) : `${formatDate(pk.range.from)} au ${formatDate(pk.range.to)}`} />
          <div className="mt-2"><KpiBoard kpis={pk.kpis} prevLabel={pk.range.label} vs={pk.range.vs} print /></div>
          {kind === "jour" && <div className="mt-2"><ReportBody r={r} print /></div>}
        </article>
      </PrintFrame>
    </div>
  );
}

function ReportBody({ r, print }: { r: DailyReport; print?: boolean }) {
  const h = print ? "mt-2 text-[11.5px] font-bold" : "mt-4 text-sm font-semibold text-gray-800 first:mt-0 dark:text-white/90";
  const muted = print ? "" : "text-gray-600 dark:text-gray-400";
  const td = "py-0.5 pe-2";
  return (
    <div className={print ? "" : "text-sm text-gray-700 dark:text-gray-300"}>
      <h3 className={h}>Chiffre d&apos;affaires</h3>
      <p>Encaissé : <strong>{formatXOF(r.receipts.total)}</strong> ({r.receipts.count} encaissement(s)) · facturé : {formatXOF(r.invoiced)}</p>
      <p className={muted}>{Object.entries(r.receipts.buckets).filter(([, v]) => v > 0).map(([k, v]) => `${BUCKET_META[k as keyof typeof BUCKET_META]?.label ?? k} ${formatXOF(v)}`).join(" · ") || "Aucun encaissement."}</p>

      <h3 className={h}>Consultations ({r.consults.length})</h3>
      {r.consults.length ? (
        <table className="w-full"><tbody>{r.consults.map((c) => <tr key={c.code} className="border-b border-gray-100 dark:border-gray-800"><td className={td}>{c.code}</td><td className={td}>{c.patient}</td><td className={td}>{c.reason}</td><td className={`${td} text-end tabular-nums`}>{formatXOF(c.amount)}</td></tr>)}</tbody></table>
      ) : <p className={muted}>Aucune.</p>}

      <h3 className={h}>Produits sortis</h3>
      {r.families.length?<p style={{whiteSpace:"pre-line"}}>{clFamilyText(r.families)}</p>:<p className={muted}>Aucune sortie.</p>}

      {r.missions.length > 0 && (
        <>
          <h3 className={h}>Missions ({r.missions.length})</h3>
          {r.missions.map((m) => <p key={m.code}><strong>{m.code}</strong> {m.objective}{m.summary ? ` — ${m.summary}` : ""}</p>)}
        </>
      )}

      <h3 className={h}>Stocks urgents</h3>
      {r.urgentStock.length ? <p>{r.urgentStock.map((s) => `${s.name} : ${s.qty} (seuil ${s.threshold})`).join(" · ")}</p> : <p className={muted}>Aucun produit sous le seuil.</p>}
      {r.expiring.length > 0 && <p className={muted}>Péremption sous 30 jours : {r.expiring.slice(0, 8).map((s) => `${s.name} lot ${s.lot} (${formatDate(s.date)})`).join(" · ")}</p>}

      <h3 className={h}>Crédits clients : {formatXOF(r.creditTotal)}</h3>
      {r.credits.length ? <p>{r.credits.slice(0, 10).map((c) => `${c.client} ${formatXOF(c.due)}${c.late ? " (retard)" : ""}`).join(" · ")}{r.credits.length > 10 ? ` … et ${r.credits.length - 10} autre(s)` : ""}</p> : <p className={muted}>Aucun crédit en cours.</p>}
    </div>
  );
}
