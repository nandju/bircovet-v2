"use client";

import { BarChart } from "@/components/charts/AppCharts";
import ComponentCard from "@/components/common/ComponentCard";
import { useFigures } from "@/components/common/Figures";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import StatCard from "@/components/common/StatCard";
import DataTable from "@/components/tables/DataTable";
import { useDemo } from "@/context/DemoStoreContext";
import { Link, useRouter } from "@/i18n/navigation";
import { AlertTriangleIcon, DownloadIcon, LockIcon, WalletIcon } from "@/icons";
import Button from "@/components/ui/button/Button";
import { exportCsv } from "@/utils/export";
import { productName, supplierName } from "@/lib/calc";
import { expiryCost } from "@/lib/expiryCost";
import { addDays, formatDate, formatXOF } from "@/lib/format";
import type { StockLot } from "@/lib/types";
import { cn } from "@/utils";
import { useMemo, useState } from "react";
import { CorrectionModal } from "./StockModals";

const PERIODS = [
  { value: "annee", label: "Cette année" },
  { value: "12m", label: "12 derniers mois" },
  { value: "mois", label: "Ce mois-ci" },
  { value: "30j", label: "30 derniers jours" },
  { value: "tout", label: "Depuis le début" },
];
const HORIZONS = [30, 60, 90, 180];

const sel = "h-10 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

/** Périmés et pertes : ce qui est bloqué, ce qui va périmer, ce qui a été jeté — chiffré au prix d'achat. */
export default function ExpiredCostPage() {
  const { db, today, establishment, can } = useDemo();
  const router = useRouter();
  const fig = useFigures("stock");
  const [period, setPeriod] = useState("annee");
  const [horizon, setHorizon] = useState(90);
  const [out, setOut] = useState<{ lot: StockLot; kind: "perte" | "retour_fournisseur" } | null>(null);
  const from = period === "annee" ? `${today.slice(0, 4)}-01-01` : period === "mois" ? `${today.slice(0, 7)}-01` : period === "12m" ? addDays(today, -365) : period === "30j" ? addDays(today, -30) : "0000-01-01";
  const r = useMemo(() => expiryCost(db, { today, est: establishment?.id, from, to: today, horizonDays: horizon }), [db, today, establishment, from, horizon]);
  const money = (v: number) => (fig ? formatXOF(v) : "—");
  const canAct = can("stock", "update");
  const top = r.byProduct.slice(0, 8);
  const periodLabel = PERIODS.find((p) => p.value === period)?.label.toLowerCase();

  return (
    <div className="space-y-6">
      <PageBreadcrumb pageTitle="Périmés et pertes" />
      <p className="max-w-3xl text-sm text-gray-600 dark:text-gray-400">
        Ce que les périmés et les pertes vous coûtent, au <strong>prix d&apos;achat</strong> de chaque lot, pour {establishment?.name ?? "l'établissement actif"}. Un lot périmé reste bloqué (aucune délivrance) jusqu&apos;à ce qu&apos;on le sorte du stock : destruction (perte) ou retour au fournisseur, validé par le DG.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <label className="text-sm text-gray-600 dark:text-gray-400">
          Pertes sur{" "}
          <select aria-label="Période des pertes" value={period} onChange={(e) => setPeriod(e.target.value)} className={sel}>
            {PERIODS.map((p) => (
              <option key={p.value} value={p.value}>{p.label}</option>
            ))}
          </select>
        </label>
        <label className="text-sm text-gray-600 dark:text-gray-400">
          Péremption dans les{" "}
          <select aria-label="Horizon de péremption" value={horizon} onChange={(e) => setHorizon(Number(e.target.value))} className={sel}>
            {HORIZONS.map((h) => (
              <option key={h} value={h}>{h} jours</option>
            ))}
          </select>
        </label>
        <Button
          size="sm"
          variant="outline"
          className="ms-auto"
          startIcon={<DownloadIcon />}
          onClick={() =>
            exportCsv(
              "cliva-perimes-et-pertes",
              ["Type", "Date", "Article", "Lot", "Péremption", "Quantité", "Coût unitaire", "Valeur", "Motif"],
              [
                ...r.expired.map((x) => ["Périmé en stock", today, productName(db, x.lot.productId), x.lot.ref, x.lot.expiryDate, x.qty, fig ? x.lot.unitCost : "", fig ? x.value : "", ""]),
                ...r.losses.map((x) => [x.expired ? "Perte (périmé)" : "Perte", x.mv.date.slice(0, 10), productName(db, x.mv.productId), db.lots.find((l) => l.id === x.mv.lotId)?.ref ?? "", db.lots.find((l) => l.id === x.mv.lotId)?.expiryDate ?? "", x.qty, fig ? x.unitCost : "", fig ? x.value : "", x.mv.note ?? ""]),
                ...r.atRisk.map((x) => [`Péremption sous ${horizon} j`, today, productName(db, x.lot.productId), x.lot.ref, x.lot.expiryDate, x.qty, fig ? x.lot.unitCost : "", fig ? x.value : "", ""]),
              ],
            )
          }
        >
          Export CSV
        </Button>
      </div>
      {!fig && <p className="rounded-lg bg-gray-50 px-3 py-2 text-sm text-gray-600 dark:bg-white/5 dark:text-gray-400">Les montants sont réservés aux profils qui voient les chiffres du stock. Les quantités restent visibles.</p>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" data-testid="expiry-kpis">
        <StatCard label="Périmés encore en stock" value={money(r.totals.blocked)} icon={<LockIcon />} tone="error" hint={`${r.expired.length} lot${r.expired.length > 1 ? "s" : ""} bloqué${r.expired.length > 1 ? "s" : ""}, à sortir du stock`} />
        <StatCard label={`Pertes sorties (${periodLabel})`} value={money(r.totals.lost)} icon={<WalletIcon />} tone="warning" hint={`${r.losses.length} sortie${r.losses.length > 1 ? "s" : ""} « perte »`} />
        <StatCard label="Dont périmés" value={money(r.totals.lostExpired)} icon={<WalletIcon />} tone="warning" hint="Motif « périmé » ou date dépassée" />
        <StatCard label={`Péremption sous ${horizon} jours`} value={money(r.totals.atRisk)} icon={<AlertTriangleIcon />} tone="tertiary" hint={`${r.atRisk.length} lot${r.atRisk.length > 1 ? "s" : ""} à écouler en priorité`} />
      </div>

      <ComponentCard title={`Lots périmés encore en stock (${r.expired.length})`} desc="Bloqués pour toute délivrance. Sortez-les du stock : destruction (perte) ou retour au fournisseur.">
        <DataTable
          rows={r.expired}
          rowKey={(x) => x.lot.id}
          onRowClick={(x) => router.push(`/stock/articles/${x.lot.productId}`)}
          emptyTitle="Aucun lot périmé en stock"
          columns={[
            { key: "p", header: "Article", primary: true, render: (x) => <span className="font-medium">{productName(db, x.lot.productId)}</span> },
            { key: "l", header: "Lot", render: (x) => x.lot.ref },
            { key: "e", header: "Périmé le", sortValue: (x) => x.lot.expiryDate, render: (x) => <span className="font-medium text-error-600">{formatDate(x.lot.expiryDate)}</span> },
            { key: "q", header: "Qté", align: "end", render: (x) => x.qty },
            { key: "c", header: "Coût unitaire", align: "end", render: (x) => money(x.lot.unitCost) },
            { key: "v", header: "Valeur perdue", align: "end", sortValue: (x) => x.value, render: (x) => <span className="font-semibold text-error-600">{money(x.value)}</span> },
            { key: "f", header: "Fournisseur", render: (x) => supplierName(db, x.lot.supplierId) },
            ...(canAct
              ? [
                  {
                    key: "a",
                    header: "",
                    render: (x: (typeof r.expired)[number]) => (
                      <span className="flex justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                        <button type="button" onClick={() => setOut({ lot: x.lot, kind: "perte" })} className="whitespace-nowrap text-theme-xs font-medium text-error-600 hover:underline">
                          Détruire
                        </button>
                        <button type="button" onClick={() => setOut({ lot: x.lot, kind: "retour_fournisseur" })} className="whitespace-nowrap text-theme-xs font-medium text-brand-600 hover:underline">
                          Retour fournisseur
                        </button>
                      </span>
                    ),
                  },
                ]
              : []),
          ]}
        />
      </ComponentCard>

      <div className="grid gap-6 xl:grid-cols-2">
        <ComponentCard title={`Pertes sorties du stock — ${periodLabel}`} desc="Sorties « perte / casse » validées. Le badge « Périmé » vient du motif ou de la date du lot.">
          <DataTable
            rows={r.losses}
            rowKey={(x) => x.mv.id}
            emptyTitle="Aucune perte sur la période"
            pageSize={10}
            columns={[
              { key: "d", header: "Date", sortValue: (x) => x.mv.date, render: (x) => formatDate(x.mv.date.slice(0, 10)) },
              {
                key: "p",
                header: "Article",
                primary: true,
                render: (x) => (
                  <span>
                    <span className="font-medium">{productName(db, x.mv.productId)}</span>
                    {x.expired && <span className="ms-1.5 rounded-full bg-error-50 px-1.5 py-0.5 text-[11px] font-medium text-error-700 dark:bg-error-500/10 dark:text-error-400">Périmé</span>}
                    {x.mv.note && <span className="block text-theme-xs text-gray-500">{x.mv.note}</span>}
                  </span>
                ),
              },
              { key: "q", header: "Qté", align: "end", render: (x) => x.qty },
              { key: "v", header: "Coût", align: "end", sortValue: (x) => x.value, render: (x) => <span className="font-medium">{money(x.value)}</span> },
            ]}
          />
        </ComponentCard>
        <ComponentCard title={`Ce qui coûte le plus`} desc={`Pertes (${periodLabel}) et périmés encore en stock, par article`}>
          {fig && top.length > 0 ? (
            <BarChart
              labels={top.map((t) => productName(db, t.productId))}
              series={[
                { name: "Pertes sorties", data: top.map((t) => t.lost) },
                { name: "Périmés en stock", data: top.map((t) => t.blocked) },
              ]}
              currency
              stacked
              horizontal
              height={Math.max(220, top.length * 42)}
            />
          ) : (
            <p className="py-8 text-center text-sm text-gray-500">{top.length ? "Montants réservés aux profils qui voient les chiffres." : "Rien à signaler sur la période."}</p>
          )}
        </ComponentCard>
      </div>

      <ComponentCard title={`À écouler en priorité : péremption sous ${horizon} jours (${r.atRisk.length})`} desc="Proposez-les en premier (la délivrance prend déjà le lot qui périme le plus tôt), faites une promotion ou demandez un échange au fournisseur.">
        <DataTable
          rows={r.atRisk}
          rowKey={(x) => x.lot.id}
          onRowClick={(x) => router.push(`/stock/articles/${x.lot.productId}`)}
          emptyTitle="Aucun lot ne périme dans ce délai"
          columns={[
            { key: "p", header: "Article", primary: true, render: (x) => <span className="font-medium">{productName(db, x.lot.productId)}</span> },
            { key: "l", header: "Lot", render: (x) => x.lot.ref },
            { key: "e", header: "Péremption", sortValue: (x) => x.lot.expiryDate, render: (x) => <span className={cn("font-medium", x.days <= 30 ? "text-error-600" : x.days <= 60 ? "text-warning-600" : "")}>{formatDate(x.lot.expiryDate)} · {x.days} j</span> },
            { key: "q", header: "Qté", align: "end", render: (x) => x.qty },
            { key: "v", header: "Valeur à risque", align: "end", sortValue: (x) => x.value, render: (x) => money(x.value) },
          ]}
        />
      </ComponentCard>
      <p className="text-theme-xs text-gray-500">
        Pour enregistrer une perte sur n&apos;importe quel lot : <Link href="/stock/lots" className="text-brand-600 hover:underline">Lots</Link> › Correction. Les propositions attendent la validation du DG dans{" "}
        <Link href="/stock/corrections" className="text-brand-600 hover:underline">Corrections de stock</Link>.
      </p>
      <CorrectionModal lot={out?.lot ?? null} onClose={() => setOut(null)} defaultKind={out?.kind ?? "perte"} defaultQty={out?.lot.qtyAvailable} defaultReason={out ? `Lot périmé le ${formatDate(out.lot.expiryDate)}${out.kind === "perte" ? " : destruction" : " : retour au fournisseur"}` : undefined} />
    </div>
  );
}
