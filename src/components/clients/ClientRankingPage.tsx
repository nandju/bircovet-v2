"use client";

import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import Panel from "@/components/common/Panel";
import SearchInput from "@/components/common/SearchInput";
import DataTable from "@/components/tables/DataTable";
import Tabs from "@/components/ui/tabs/Tabs";
import { useDemo } from "@/context/DemoStoreContext";
import { useRouter } from "@/i18n/navigation";
import { rankClients, rankPatients, rankFarmers, SEGMENT_HINT, TAG_LABEL, type ValueSegment } from "@/lib/clientValue";
import { formatDate, formatXOF } from "@/lib/format";
import { cn } from "@/utils";
import { exportCsv } from "@/utils/export";
import { useMemo, useState } from "react";
import { ClientIcon } from "./ClientIcon";
import { ClientStars } from "./ClientStars";
import { PeriodSwitch, SegmentBadge } from "./ValueCard";

const pct = (x: number) => `${(Math.round(x * 1000) / 10).toString().replace(".", ",")} %`;

/** Classement des clients et des animaux par chiffre d'affaires (A / B / C), panier moyen et régularité. */
export default function ClientRankingPage() {
  const { db, today } = useDemo();
  const router = useRouter();
  const [tab, setTab] = useState("clients");
  const [months, setMonths] = useState<number | null>(12);
  const [seg, setSeg] = useState<ValueSegment | "">("");
  const [q, setQ] = useState("");
  const clients = useMemo(() => rankClients(db, today, months), [db, today, months]);
  const patients = useMemo(() => rankPatients(db, today, months), [db, today, months]);
  const farmers = useMemo(() => rankFarmers(db, today, months), [db, today, months]);
  const [species, setSpecies] = useState("");
  const allSpecies = [...new Set(farmers.flatMap((r) => r.species))].sort();
  const t = q.trim().toLowerCase();
  const cRows = clients.filter((r) => (!seg || r.segment === seg) && (!t || `${r.client.name} ${r.client.code} ${r.client.phone}`.toLowerCase().includes(t)));
  const pRows = patients.filter((r) => (!seg || r.segment === seg) && (!t || `${r.patient.name} ${r.patient.code} ${r.patient.species}`.toLowerCase().includes(t)));
  const fRows = farmers.filter((r) => (!seg || r.segment === seg) && (!species || r.species.includes(species)) && (!t || `${r.client.name} ${r.client.code} ${r.client.phone}`.toLowerCase().includes(t)));
  const rows: { segment: ValueSegment; value: { revenue: number; invoices: number } }[] = tab === "clients" ? clients : tab === "eleveurs" ? farmers : patients;
  const total = rows.reduce((s, r) => s + r.value.revenue, 0);
  const inv = rows.reduce((s, r) => s + r.value.invoices, 0);
  const bySeg = (s: ValueSegment) => rows.filter((r) => r.segment === s);

  return (
    <div className="space-y-4">
      <PageBreadcrumb pageTitle="Classement des clients" subtitle="Qui fait vivre la clinique : chiffre d'affaires, nombre de factures, panier moyen et régularité, par client et par animal" trail={[{ label: "Clients", href: "/clients" }]} actions={<PeriodSwitch months={months} onChange={setMonths} />} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {(["A", "B", "C"] as const).map((s) => {
          const list = bySeg(s);
          const rev = list.reduce((x, r) => x + r.value.revenue, 0);
          return (
            <button key={s} onClick={() => setSeg(seg === s ? "" : s)} aria-pressed={seg === s} className={cn("flex items-start gap-3 rounded-3xl border bg-white p-4 text-start shadow-cliva transition dark:bg-white/3", seg === s ? "border-brand-400" : "border-gray-200/70 dark:border-gray-800")}>
              <SegmentBadge segment={s} />
              <span>
                <span className="block text-lg font-semibold tabular-nums text-gray-900 dark:text-white">{list.length} {tab === "clients" ? "client(s)" : tab === "eleveurs" ? "éleveur(s)" : "animal(aux)"}</span>
                <span className="block text-theme-xs text-gray-500">{formatXOF(rev)} · {total ? pct(rev / total) : "—"} du CA</span>
                <span className="block text-[11px] text-gray-400">{SEGMENT_HINT[s]}</span>
              </span>
            </button>
          );
        })}
        <div className="rounded-3xl border border-gray-200/70 bg-white p-4 shadow-cliva dark:border-gray-800 dark:bg-white/3">
          <p className="text-theme-xs text-gray-500">Panier moyen</p>
          <p className="text-lg font-semibold tabular-nums text-gray-900 dark:text-white">{formatXOF(inv ? Math.round(total / inv) : 0)}</p>
          <p className="text-[11px] text-gray-500">{inv} facture(s) · {formatXOF(total)}</p>
        </div>
      </div>

      <Panel>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 px-4">
          <Tabs active={tab} onChange={setTab} tabs={[{ key: "clients", label: "Clients", count: clients.length }, { key: "eleveurs", label: "Éleveurs", count: farmers.length }, { key: "animaux", label: "Animaux", count: patients.length }]} />
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput value={q} onChange={setQ} placeholder={tab === "clients" ? "Nom, code, téléphone" : "Nom, espèce, code"} />
            <button
              className="rounded-lg border border-gray-200 px-3 py-2 text-theme-sm text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
              onClick={() =>
                tab === "eleveurs"
                  ? exportCsv(`cliva-classement-eleveurs`, ["Rang", "Segment", "Éleveur", "Code", "Espèces", "Chiffre d'affaires", "Factures", "Panier moyen", "Exploitations", "Cheptel", "CA par animal", "Prises en charge", "Visites", "Dernière facture"], fRows.map((r) => [r.rank, r.segment, r.client.name, r.client.code, r.species.join(" "), r.value.revenue, r.value.invoices, r.value.avgBasket, r.farms, r.head, Math.round(r.perHead), r.cases, r.visits, r.value.lastDate ? formatDate(r.value.lastDate) : ""]))
                  : tab === "clients"
                  ? exportCsv(`cliva-classement-clients`, ["Rang", "Segment", "Client", "Code", "Chiffre d'affaires", "Factures", "Panier moyen", "Part du CA", "Dernière facture", "Animaux", "Étiquettes"], cRows.map((r) => [r.rank, r.segment, r.client.name, r.client.code, r.value.revenue, r.value.invoices, r.value.avgBasket, pct(r.share), r.value.lastDate ? formatDate(r.value.lastDate) : "", r.patients, r.tags.map((x) => TAG_LABEL[x]).join(" ")]))
                  : exportCsv(`cliva-classement-animaux`, ["Rang", "Segment", "Animal", "Espèce", "Propriétaire", "Chiffre d'affaires", "Factures", "Panier moyen", "Dernière facture"], pRows.map((r) => [r.rank, r.segment, r.patient.name, r.patient.species, db.clients.find((c) => c.id === r.patient.ownerId)?.name ?? "", r.value.revenue, r.value.invoices, r.value.avgBasket, r.value.lastDate ? formatDate(r.value.lastDate) : ""]))
              }
            >
              Export CSV
            </button>
          </div>
        </div>
        {tab === "eleveurs" && allSpecies.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5 px-4 pb-3">
            <span className="text-theme-xs text-gray-500">Espèce :</span>
            {["", ...allSpecies].map((sp) => (
              <button key={sp || "all"} type="button" onClick={() => setSpecies(sp)} className={`rounded-full border px-2.5 py-0.5 text-theme-xs ${species === sp ? "border-brand-500 bg-brand-50 text-brand-700" : "border-gray-200 text-gray-600 dark:border-gray-700 dark:text-gray-400"}`}>{sp || "Toutes"}</button>
            ))}
          </div>
        )}
        {tab === "eleveurs" ? (
          <DataTable
            rows={fRows}
            rowKey={(r) => r.client.id}
            onRowClick={(r) => router.push(`/clients/${r.client.id}`)}
            initialSort={{ key: "ca", dir: "desc" }}
            columns={[
              { key: "r", header: "Rang", sortValue: (r) => r.rank, render: (r) => <span className="flex items-center gap-2"><SegmentBadge segment={r.segment} /><span className="tabular-nums text-gray-500">{r.rank}</span></span> },
              { key: "n", header: "Éleveur", primary: true, sortValue: (r) => r.client.name, render: (r) => <span className="font-medium"><ClientIcon client={r.client} className="me-1.5" />{r.client.name} <ClientStars client={r.client} /><span className="block text-[11px] font-normal text-gray-500">{r.species.join(", ") || "—"}{r.tags.length ? ` · ${r.tags.map((x) => TAG_LABEL[x]).join(", ")}` : ""}</span></span> },
              { key: "ca", header: "Chiffre d'affaires", align: "end", sortValue: (r) => r.value.revenue, render: (r) => <span className="tabular-nums">{formatXOF(r.value.revenue)}<span className="block text-[11px] text-gray-500">{pct(r.share)}</span></span> },
              { key: "f", header: "Factures", align: "end", sortValue: (r) => r.value.invoices, render: (r) => r.value.invoices },
              { key: "pm", header: "Panier moyen", align: "end", hideOnMobile: true, sortValue: (r) => r.value.avgBasket, render: (r) => formatXOF(r.value.avgBasket) },
              { key: "x", header: "Exploitations", align: "end", hideOnMobile: true, sortValue: (r) => r.farms, render: (r) => r.farms },
              { key: "h", header: "Cheptel", align: "end", hideOnMobile: true, sortValue: (r) => r.head, render: (r) => r.head.toLocaleString("fr-FR") },
              { key: "ph", header: "CA par animal", align: "end", hideOnMobile: true, sortValue: (r) => r.perHead, render: (r) => (r.head ? formatXOF(Math.round(r.perHead)) : "—") },
              { key: "i", header: "Interventions", align: "end", hideOnMobile: true, sortValue: (r) => r.cases + r.visits, render: (r) => <span title={`${r.cases} prise(s) en charge, ${r.visits} visite(s)`}>{r.cases + r.visits}</span> },
              { key: "d", header: "Dernière facture", hideOnMobile: true, sortValue: (r) => r.value.lastDate ?? "", render: (r) => (r.value.lastDate ? formatDate(r.value.lastDate) : "—") },
            ]}
          />
        ) : tab === "clients" ? (
          <DataTable
            rows={cRows}
            rowKey={(r) => r.client.id}
            onRowClick={(r) => router.push(`/clients/${r.client.id}`)}
            columns={[
              { key: "r", header: "Rang", sortValue: (r) => r.rank, render: (r) => <span className="flex items-center gap-2"><SegmentBadge segment={r.segment} /><span className="tabular-nums text-gray-500">{r.rank}</span></span> },
              { key: "n", header: "Client", primary: true, sortValue: (r) => r.client.name, render: (r) => <span className="font-medium"><ClientIcon client={r.client} className="me-1.5" />{r.client.name} <ClientStars client={r.client} /><span className="block text-[11px] font-normal text-gray-500">{r.client.code}{r.tags.length ? ` · ${r.tags.map((x) => TAG_LABEL[x]).join(", ")}` : ""}</span></span> },
              { key: "ca", header: "Chiffre d'affaires", align: "end", sortValue: (r) => r.value.revenue, render: (r) => <span className="tabular-nums">{formatXOF(r.value.revenue)}<span className="block text-[11px] text-gray-500">{pct(r.share)}</span></span> },
              { key: "f", header: "Factures", align: "end", sortValue: (r) => r.value.invoices, render: (r) => r.value.invoices },
              { key: "pm", header: "Panier moyen", align: "end", sortValue: (r) => r.value.avgBasket, render: (r) => formatXOF(r.value.avgBasket) },
              { key: "d", header: "Dernière facture", hideOnMobile: true, sortValue: (r) => r.value.lastDate ?? "", render: (r) => (r.value.lastDate ? formatDate(r.value.lastDate) : "—") },
              { key: "a", header: "Animaux", align: "end", hideOnMobile: true, sortValue: (r) => r.patients, render: (r) => r.patients },
            ]}
          />
        ) : (
          <DataTable
            rows={pRows}
            rowKey={(r) => r.patient.id}
            onRowClick={(r) => router.push(`/patients/${r.patient.id}`)}
            columns={[
              { key: "r", header: "Rang", sortValue: (r) => r.rank, render: (r) => <span className="flex items-center gap-2"><SegmentBadge segment={r.segment} /><span className="tabular-nums text-gray-500">{r.rank}</span></span> },
              { key: "n", header: "Animal", primary: true, sortValue: (r) => r.patient.name, render: (r) => <span className="font-medium">{r.patient.name}<span className="block text-[11px] font-normal text-gray-500">{r.patient.species} · {db.clients.find((c) => c.id === r.patient.ownerId)?.name}</span></span> },
              { key: "ca", header: "Chiffre d'affaires", align: "end", sortValue: (r) => r.value.revenue, render: (r) => <span className="tabular-nums">{formatXOF(r.value.revenue)}<span className="block text-[11px] text-gray-500">{pct(r.share)}</span></span> },
              { key: "f", header: "Factures", align: "end", sortValue: (r) => r.value.invoices, render: (r) => r.value.invoices },
              { key: "pm", header: "Panier moyen", align: "end", sortValue: (r) => r.value.avgBasket, render: (r) => formatXOF(r.value.avgBasket) },
              { key: "d", header: "Dernière facture", hideOnMobile: true, sortValue: (r) => r.value.lastDate ?? "", render: (r) => (r.value.lastDate ? formatDate(r.value.lastDate) : "—") },
            ]}
          />
        )}
        <p className="mt-3 px-4 text-theme-xs text-gray-500">Chiffre d&apos;affaires : factures validées moins les avoirs, sur la période choisie. Pour un animal : lignes de ses consultations et hospitalisations. Étiquettes : « Nouveau » (première facture il y a moins de 3 mois), « Fidèle » (4 factures ou plus sur la période), « À relancer » (rien depuis 6 mois), « Endormi » (rien depuis 1 an).</p>
      </Panel>
    </div>
  );
}
