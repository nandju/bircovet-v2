"use client";

/**
 * Catalogue des graphiques : chacun peut être épinglé sur l'accueil depuis le module Graphiques.
 * Les graphiques réutilisent les calculs des rapports ; aucun n'est propre à un seul écran.
 */
import { BarChart, DonutChart } from "@/components/charts/AppCharts";
import ComponentCard from "@/components/common/ComponentCard";
import { ConsultationsChartCard, EstablishmentActivityCard, ExpensesChartCard, RevenueChartCard, SalesMixChartCard, SpeciesChartCard } from "@/components/dashboard/DashboardCharts";
import { useDemo } from "@/context/DemoStoreContext";
import { addDays } from "@/lib/format";
import { labelOf } from "@/lib/labels";
import type { ModuleId } from "@/lib/permissions";
import { useMemo } from "react";

export interface ChartDef {
  key: string;
  title: string;
  desc: string;
  module: ModuleId;
  /** Graphique de chiffres : il faut le droit « Chiffres » du module. */
  figures?: boolean;
  render: (est?: string) => React.ReactNode;
}

function StockValueChart({ est }: { est?: string }) {
  const { db, establishment } = useDemo();
  const e = est ?? establishment?.id;
  const s = useMemo(() => {
    const cats = Array.from(new Set(db.products.map((p) => p.category)));
    const values = cats.map((c) => db.lots.filter((l) => (!e || l.establishmentId === e) && l.status !== "perime" && db.products.find((p) => p.id === l.productId)?.category === c).reduce((t, l) => t + l.qtyAvailable * l.unitCost, 0));
    const keep = cats.map((c, i) => ({ c, v: values[i]! })).filter((x) => x.v > 0);
    return { labels: keep.map((x) => labelOf("category", x.c)), values: keep.map((x) => x.v) };
  }, [db, e]);
  return (
    <ComponentCard title="Valeur du stock par catégorie" desc="Au coût d'achat, lots non périmés">
      <DonutChart labels={s.labels} values={s.values} currency />
    </ComponentCard>
  );
}

function NewClientsChart() {
  const { db, today } = useDemo();
  const s = useMemo(() => {
    const months: string[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(`${today.slice(0, 7)}-01T12:00:00`);
      d.setMonth(d.getMonth() - i);
      months.push(d.toISOString().slice(0, 7));
    }
    const first = (id: string) => [...db.invoices.filter((i) => i.clientId === id).map((i) => i.date), ...db.consultations.filter((c) => c.clientId === id).map((c) => c.date)].sort()[0];
    const firsts = db.clients.map((c) => (c.createdAt ?? first(c.id) ?? "").slice(0, 7));
    return { labels: months.map((m) => new Date(`${m}-15T12:00:00`).toLocaleDateString("fr-FR", { month: "short" })), values: months.map((m) => firsts.filter((f) => f === m).length) };
  }, [db, today]);
  return (
    <ComponentCard title="Nouveaux clients par mois" desc="6 derniers mois">
      <BarChart labels={s.labels} series={[{ name: "Nouveaux clients", data: s.values }]} height={260} />
    </ComponentCard>
  );
}

function CounterSalesChart({ est }: { est?: string }) {
  const { db, today } = useDemo();
  const s = useMemo(() => {
    const days = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13));
    const sum = (d: string) => db.invoices.filter((i) => i.channel === "comptoir" && i.kind === "facture" && i.status !== "annulee" && i.status !== "brouillon" && i.date.slice(0, 10) === d && (!est || i.establishmentId === est)).reduce((t, i) => t + i.lines.reduce((u, l) => u + l.qty * l.unitPrice * (1 - l.discountPct / 100), 0), 0);
    return { labels: days.map((d) => d.slice(8, 10) + "/" + d.slice(5, 7)), values: days.map(sum) };
  }, [db, today, est]);
  return (
    <ComponentCard title="Ventes au comptoir" desc="14 derniers jours">
      <BarChart labels={s.labels} currency series={[{ name: "Ventes", data: s.values }]} height={260} />
    </ComponentCard>
  );
}

export const CHARTS: ChartDef[] = [
  { key: "revenue", figures: true, title: "Évolution des recettes", desc: "Facturé et encaissé, 3 à 12 mois", module: "facturation", render: (est) => <RevenueChartCard est={est} /> },
  { key: "consultations", title: "Consultations par période", desc: "Jour, semaine ou mois", module: "consultations", render: (est) => <ConsultationsChartCard est={est} /> },
  { key: "species", title: "Répartition des espèces suivies", desc: "Patients et lots d'élevage", module: "patients", render: () => <SpeciesChartCard /> },
  { key: "expenses", figures: true, title: "Répartition des dépenses", desc: "30 jours à 6 mois", module: "finances", render: (est) => <ExpensesChartCard est={est} /> },
  { key: "salesMix", figures: true, title: "Ventes de produits et services", desc: "6 derniers mois", module: "facturation", render: () => <SalesMixChartCard /> },
  { key: "establishments", title: "Activité par établissement", desc: "90 derniers jours", module: "dashboard", render: () => <EstablishmentActivityCard /> },
  { key: "stockValue", figures: true, title: "Valeur du stock par catégorie", desc: "Au coût d'achat", module: "stock", render: (est) => <StockValueChart est={est} /> },
  { key: "counterSales", figures: true, title: "Ventes au comptoir", desc: "14 derniers jours", module: "facturation", render: (est) => <CounterSalesChart est={est} /> },
  { key: "newClients", title: "Nouveaux clients par mois", desc: "6 derniers mois", module: "clients", render: () => <NewClientsChart /> },
];

export const chartDef = (key: string) => CHARTS.find((c) => c.key === key);

/** Graphique visible pour ce rôle : lecture du module, et les chiffres s'il en montre. */
export const chartAllowed = (c: ChartDef, can: (m: ModuleId, a?: "read" | "figures") => boolean) => can(c.module) && (!c.figures || (can(c.module, "figures") && can("dashboard", "figures")));
