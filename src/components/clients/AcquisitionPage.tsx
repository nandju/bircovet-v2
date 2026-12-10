"use client";

/**
 * Origine des clients : comment ils nous ont connus (réseaux, bouche-à-oreille, passage, campagne…),
 * combien de nouveaux clients chaque source apporte, ce qu'ils rapportent et s'ils reviennent.
 * Pour une campagne : comment les propriétaires en ont entendu parler. De quoi choisir où communiquer.
 */
import { BarChart, DonutChart } from "@/components/charts/AppCharts";
import ComponentCard from "@/components/common/ComponentCard";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { SelectField } from "@/components/form/Field";
import { useDemo } from "@/context/DemoStoreContext";
import { acquisitionStats, campaignHeardStats, GROUP_LABELS } from "@/lib/acquisition";
import { addDays, formatXOF } from "@/lib/format";
import { useMemo, useState } from "react";

const PERIODS = [
  { value: "90", label: "3 derniers mois" },
  { value: "180", label: "6 derniers mois" },
  { value: "365", label: "12 derniers mois" },
  { value: "3650", label: "Depuis le début" },
];
const MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

export default function AcquisitionPage() {
  const { db, today, can } = useDemo();
  const [days, setDays] = useState("365");
  const from = addDays(today, -Number(days));
  const st = useMemo(() => acquisitionStats(db, from, today), [db, from, today]);
  const camp = useMemo(() => campaignHeardStats(db).filter((c) => c.entries > 0), [db]);
  const figures = can("clients", "figures");
  const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)} %` : "—");
  const best = st.rows.filter((r) => r.group !== "inconnu" && r.newClients > 0)[0];

  return (
    <div className="space-y-4 md:space-y-6">
      <PageBreadcrumb pageTitle="Origine des clients" subtitle="Comment ils nous ont connus : pour savoir où communiquer" trail={[{ label: "Clients", href: "/clients" }]} />
      <div className="flex flex-wrap items-end gap-3">
        <SelectField label="Période" value={days} onChange={setDays} options={PERIODS} className="min-w-52" />
        <p className="pb-2 text-theme-xs text-gray-500">L&apos;origine se demande à l&apos;enregistrement du client (fiche, comptoir, ordonnance rapide, campagne).</p>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="Nouveaux clients" value={String(st.newInPeriod)} />
        <Kpi label="Origine connue" value={pct(st.known, st.total)} hint={`${st.known} sur ${st.total} clients`} />
        <Kpi label="Source n° 1 de la période" value={best?.source ?? "—"} hint={best ? `${best.newClients} nouveaux` : undefined} />
        <Kpi label="Recommandations nommées" value={String(st.topReferrers.reduce((s, r) => s + r.n, 0))} hint="clients venus de la part de quelqu'un" />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 xl:gap-6">
        <ComponentCard title="Nouveaux clients par grande source">
          {st.groups.some((g) => g.newClients) ? (
            <DonutChart labels={st.groups.filter((g) => g.newClients).map((g) => g.label)} values={st.groups.filter((g) => g.newClients).map((g) => g.newClients)} height={260} />
          ) : <p className="text-sm text-gray-500">Aucun nouveau client sur la période.</p>}
        </ComponentCard>
        <ComponentCard title="Nouveaux clients par mois">
          <BarChart
            stacked
            labels={st.months.map((m) => MONTHS[Number(m.month.slice(5)) - 1])}
            series={(Object.keys(GROUP_LABELS) as (keyof typeof GROUP_LABELS)[]).filter((g) => st.months.some((m) => m.byGroup[g])).map((g) => ({ name: GROUP_LABELS[g], data: st.months.map((m) => m.byGroup[g] ?? 0) }))}
            height={260}
          />
        </ComponentCard>
      </div>

      <ComponentCard title="Détail par source" desc={figures ? "Chiffre d'affaires facturé sur la période par les clients de chaque source ; « fidèles » : venus au moins deux fois." : "Les montants sont réservés aux profils qui voient les chiffres."}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[36rem] text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-start text-theme-xs text-gray-500 dark:border-gray-800">
                <th className="py-2 text-start font-medium">Source</th>
                <th className="py-2 text-end font-medium">Clients</th>
                <th className="py-2 text-end font-medium">Nouveaux</th>
                <th className="py-2 text-end font-medium">Fidèles</th>
                {figures && <th className="py-2 text-end font-medium">CA de la période</th>}
                {figures && <th className="py-2 text-end font-medium">CA moyen / client</th>}
              </tr>
            </thead>
            <tbody>
              {st.rows.map((r) => (
                <tr key={r.source} className="border-b border-gray-50 dark:border-gray-800/60">
                  <td className="py-2"><span className="font-medium text-gray-800 dark:text-white/90">{r.source}</span><span className="block text-[11px] text-gray-500">{GROUP_LABELS[r.group]}</span></td>
                  <td className="py-2 text-end tabular-nums">{r.clients}</td>
                  <td className="py-2 text-end tabular-nums">{r.newClients}</td>
                  <td className="py-2 text-end tabular-nums">{pct(r.loyal, r.clients)}</td>
                  {figures && <td className="py-2 text-end tabular-nums">{formatXOF(r.revenue)}</td>}
                  {figures && <td className="py-2 text-end tabular-nums">{r.clients ? formatXOF(Math.round(r.revenue / r.clients)) : "—"}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ComponentCard>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 xl:gap-6">
        <ComponentCard title="Campagnes : comment les gens en ont entendu parler">
          {camp.length === 0 ? (
            <p className="text-sm text-gray-500">Aucune saisie de campagne pour l&apos;instant. La question est posée à chaque saisie rapide d&apos;une campagne.</p>
          ) : (
            <div className="space-y-4">
              {camp.map((c) => (
                <div key={c.id}>
                  <p className="text-sm font-medium text-gray-800 dark:text-white/90">{c.name} <span className="text-theme-xs font-normal text-gray-500">({c.entries} animaux)</span></p>
                  <ul className="mt-1 space-y-1">
                    {c.sources.map((s) => (
                      <li key={s.source} className="flex items-center gap-2 text-theme-sm">
                        <span className="w-48 shrink-0 truncate text-gray-600 dark:text-gray-400">{s.source}</span>
                        <span className="h-2 rounded-full bg-brand-500" style={{ width: `${Math.max(4, (s.n / c.entries) * 100)}%` }} />
                        <span className="tabular-nums text-gray-700 dark:text-gray-300">{s.n}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </ComponentCard>
        <ComponentCard title="Ils nous envoient des clients" desc="Clients recommandés, par nom du recommandant : à remercier.">
          {st.topReferrers.length === 0 ? <p className="text-sm text-gray-500">Aucun recommandant noté.</p> : (
            <ul className="space-y-1 text-sm">
              {st.topReferrers.map((r) => <li key={r.name} className="flex justify-between"><span className="text-gray-700 dark:text-gray-300">{r.name}</span><span className="tabular-nums text-gray-500">{r.n} client{r.n > 1 ? "s" : ""}</span></li>)}
            </ul>
          )}
        </ComponentCard>
      </div>
    </div>
  );
}

function Kpi({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-3 dark:border-gray-800 dark:bg-white/3">
      <p className="text-theme-xs text-gray-500">{label}</p>
      <p className="truncate text-xl font-semibold text-gray-900 dark:text-white">{value}</p>
      {hint && <p className="text-[11px] text-gray-400">{hint}</p>}
    </div>
  );
}
