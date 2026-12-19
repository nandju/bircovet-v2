"use client";
import { productMatches } from "@/components/common/WorkTools";

import Thumb from "@/components/common/Thumb";
import { PillIcon } from "@/icons";
import Can from "@/components/common/Can";
import FilterBar from "@/components/common/FilterBar";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import Panel from "@/components/common/Panel";
import StatusBadge from "@/components/common/StatusBadge";
import DataTable from "@/components/tables/DataTable";
import Button from "@/components/ui/button/Button";
import { useFigures, useMoney } from "@/components/common/Figures";
import { useDemo } from "@/context/DemoStoreContext";
import { useModal } from "@/hooks/useModal";
import { useOptions } from "@/hooks/useOptions";
import { useRouter } from "@/i18n/navigation";
import { DownloadIcon, PlusIcon } from "@/icons";
import { productStock, supplierName } from "@/lib/calc";
import { formatXOF, normalize } from "@/lib/format";
import type { Product } from "@/lib/types";
import { allMolecules } from "@/lib/pharma/state";
import { economics } from "@/lib/productCompare";
import { labelOf, optionsOf } from "@/lib/labels";
import { exportCsv } from "@/utils/export";
import { useMemo, useState } from "react";
import { ProductFormModal } from "./StockModals";
import { clinicStock, fmtQty, type ClinicStock } from "@/lib/clinicUse";

export default function Catalog() {
  const { db, today, user, establishment } = useDemo();
  const money = useMoney("stock");
  const fig = useFigures("stock");
  const opts = useOptions();
  const router = useRouter();
  const create = useModal();
  const [q, setQ] = useState("");
  const [f, setF] = useState<Record<string, string>>({});
  /** État « usage en clinique » de chaque produit concerné, pour l'établissement courant. */
  const clinic = useMemo(() => {
    const m = new Map<string, ClinicStock>();
    if (establishment) for (const p of db.products) if (p.clinicUse && !p.deleted) m.set(p.id, clinicStock(db, p, establishment.id, today));
    return m;
  }, [db, establishment, today]);
  const clinicCount = clinic.size;
  const openCount = [...clinic.values()].filter((c) => c.open.length > 0).length;
  const lowCount = [...clinic.values()].filter((c) => c.status === "rupture" || c.status === "critique").length;
  const usageOk = (p: Product) =>
    !f.usage || (f.usage === "clinique" ? !!p.clinicUse : f.usage === "entame" ? (clinic.get(p.id)?.open.length ?? 0) > 0 : f.usage === "commander" ? ["rupture", "critique"].includes(clinic.get(p.id)?.status ?? "") : !p.clinicUse);
  const rows = useMemo(() => {
    const t = normalize(q);
    const mols = allMolecules(db);
    const molText = (p: (typeof db.products)[number]) => (p.composition ?? []).map((c) => mols.find((m) => m.id === c.moleculeId)?.name ?? "").join(" ");
    return db.products.filter((p) => !p.deleted && (!f.category || p.category === f.category) && (!f.supplier || p.supplierId === f.supplier) && (!f.status || p.status === f.status) && usageOk(p) && (!t || productMatches(p,q,molText(p)) || normalize(`${p.name} ${p.code} ${p.description} ${p.brandName ?? ""} ${p.laboratory ?? ""} ${p.activeIngredient ?? ""} ${p.indications ?? ""} ${molText(p)}`).includes(t)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, q, f, clinic]);
  return (
    <div>
      <PageBreadcrumb
        pageTitle="Catalogue des articles"
        trail={[{ label: "Stock", href: "/stock" }]}
        actions={
          <>
            <Button size="sm" variant="outline" startIcon={<DownloadIcon />} onClick={() => exportCsv("cliva-catalogue-demo", ["Code", "Nom", "Catégorie", "Unité achat", "Unité stock", "Unité vente", "Conversion", "Seuil", "Prix achat", "Prix vente", "Fournisseur", "Stock total", "Statut", "Usage en clinique"], rows.map((p) => [p.code, p.name, labelOf("category", p.category), p.purchaseUnit, p.stockUnit, p.saleUnit, p.conversion, p.alertThreshold, p.purchasePrice, p.salePrice, supplierName(db, p.supplierId), productStock(db, p.id, undefined, today), labelOf("product", p.status), p.clinicUse ? "oui" : ""]))}>
              Export CSV
            </Button>
            <Button size="sm" variant="outline" onClick={() => router.push(q ? `/stock/comparateur?q=${encodeURIComponent(q)}` : "/stock/comparateur")}>Comparer par molécule</Button>
            {user?.roleId === "dg" && <Button size="sm" variant="outline" onClick={() => router.push("/administration/categories")}>Gérer les catégories</Button>}
            <Can module="stock" action="create">
              <Button size="sm" variant="outline" onClick={() => router.push("/stock/reprise")}>Reprise du stock</Button>
              <Button size="sm" startIcon={<PlusIcon />} onClick={create.openModal}>
                Nouvel article
              </Button>
            </Can>
          </>
        }
      />
      <Panel>
        <FilterBar
          search={q}
          onSearch={setQ}
          searchPlaceholder="Nom, molécule, utilité, laboratoire…"
          values={f}
          onChange={(k, v) => setF((s) => ({ ...s, [k]: v }))}
          filters={[
            { key: "category", label: "Toutes catégories", options: optionsOf("category") },
            { key: "supplier", label: "Tous fournisseurs", options: opts.suppliers },
            { key: "status", label: "Tous statuts", options: optionsOf("product") },
            { key: "usage", label: "Tous usages", options: [{ value: "clinique", label: "Utilisés en clinique" }, { value: "entame", label: "Flacon entamé en clinique" }, { value: "commander", label: "Clinique : à commander" }, { value: "vente", label: "Vente seulement" }] },
          ]}
        />
        {clinicCount > 0 && (
          <div data-testid="catalog-clinic-banner" className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-brand-100 bg-brand-25 px-3 py-2 text-sm text-gray-700 dark:border-brand-500/20 dark:bg-brand-500/5 dark:text-gray-300">
            <ClinicIcon />
            <button type="button" onClick={() => setF((s) => ({ ...s, usage: s.usage === "clinique" ? "" : "clinique" }))} className="font-medium hover:underline">
              {clinicCount} produit{clinicCount > 1 ? "s" : ""} utilisé{clinicCount > 1 ? "s" : ""} en clinique
            </button>
            {openCount > 0 && (
              <button type="button" onClick={() => setF((s) => ({ ...s, usage: "entame" }))} className="text-gray-600 hover:underline dark:text-gray-400">
                · {openCount} flacon{openCount > 1 ? "s" : ""} entamé{openCount > 1 ? "s" : ""}
              </button>
            )}
            {lowCount > 0 && (
              <button type="button" onClick={() => setF((s) => ({ ...s, usage: "commander" }))} className="font-medium text-error-600 hover:underline">
                · {lowCount} à commander pour la clinique
              </button>
            )}
            <button type="button" onClick={() => router.push("/stock/usage-clinique")} className="ms-auto text-theme-xs font-medium text-brand-600 hover:underline dark:text-brand-400">
              Voir l&apos;usage en clinique →
            </button>
          </div>
        )}
        <DataTable
          rows={rows}
          rowKey={(p) => p.id}
          onRowClick={(p) => router.push(`/stock/articles/${p.id}`)}
          initialSort={{ key: "n", dir: "asc" }}
          columns={[
            { key: "n", header: "Article", primary: true, sortValue: (p) => p.name, render: (p) => <span className="flex items-center gap-2.5"><Thumb src={p.photo} alt={p.name} size="md" fallback={<PillIcon className="size-5" />} /><span className="flex min-w-0 flex-col"><span className="font-medium">{p.name}</span><span className="text-theme-xs text-gray-500">{p.code}{p.form ? ` · ${p.form}` : ""}</span><ClinicTag c={clinic.get(p.id)} /></span></span> },
            { key: "c", header: "Catégorie", render: (p) => <span className="flex flex-col items-start gap-0.5"><StatusBadge kind="category" value={p.category} />{p.subCategory && <span className="text-[11px] text-gray-500">{p.subCategory}</span>}</span> },
            { key: "u", header: "Unités (achat → stock)", hideOnMobile: true, render: (p) => `${p.purchaseUnit} → ${p.conversion} ${p.stockUnit}` },
            ...(fig ? [{ key: "pa", header: "Prix achat", align: "end" as const, render: (p: Product) => money(p.purchasePrice) }] : []),
            { key: "pv", header: "Prix vente", align: "end", render: (p) => (p.salePrice ? formatXOF(p.salePrice) : "Non vendu") },
            ...(fig ? [{ key: "m", header: "Marge", align: "end" as const, hideOnMobile: true, sortValue: (p: Product) => economics(p).marginPct ?? -1, render: (p: Product) => { const e = economics(p); return e.margin == null ? "—" : <span className="flex flex-col items-end"><span>{formatXOF(e.margin)}</span><span className="text-theme-xs text-gray-500">{Math.round((e.marginPct ?? 0) * 100)} %</span></span>; } }] : []),
            ...(fig ? [{ key: "g", header: "Gain si tout vendu", align: "end" as const, hideOnMobile: true, sortValue: (p: Product) => productStock(db, p.id, undefined, today) * ((p.salePrice || 0) - (p.purchasePrice || 0)), render: (p: Product) => { if (!p.salePrice) return "—"; const g = Math.round(productStock(db, p.id, undefined, today) * (p.salePrice - (p.purchasePrice || 0))); return <span className={g < 0 ? "text-error-600" : ""}>{formatXOF(g)}</span>; } }] : []),
            { key: "s", header: "Stock utilisable", align: "end", sortValue: (p) => productStock(db, p.id, undefined, today), render: (p) => { const s = productStock(db, p.id, undefined, today); return <span className={s <= p.alertThreshold ? "font-medium text-warning-600" : ""}>{s}</span>; } },
            { key: "f", header: "Fournisseur", hideOnMobile: true, render: (p) => supplierName(db, p.supplierId) },
            { key: "st", header: "Statut", render: (p) => <StatusBadge kind="product" value={p.status} /> },
          ]}
        />
      </Panel>
      <ProductFormModal isOpen={create.isOpen} onClose={create.closeModal} onCreated={(id) => router.push(`/stock/articles/${id}`)} />
    </div>
  );
}

function ClinicIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden className="size-4 shrink-0 text-brand-600 dark:text-brand-400">
      <path d="M13.5 3.5l3 3M15 5l-7.5 7.5M5 15l2.5-2.5M10.5 6.5l3 3M4 16l1-1M9.5 4.5l6 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

/** Pastille sous le nom de l'article : utilisé en clinique, flacon entamé, à commander. */
function ClinicTag({ c }: { c?: ClinicStock }) {
  if (!c) return null;
  const unit = c.cu.unit || "ml";
  const sealed = c.open.length > 0 && c.open.every((o) => o.sealed);
  const alert = c.status === "rupture" || c.status === "critique";
  const price = c.cu.pricing === "injection" ? `${c.cu.defaultPrice.toLocaleString("fr-FR")} F l'injection` : `${c.cu.defaultPrice.toLocaleString("fr-FR")} F le ${unit}`;
  const title = [
    `Utilisé en clinique (au cabinet), facturé ${price}`,
    c.cu.speciesPrices.length ? `Tarifs par espèce : ${c.cu.speciesPrices.map((r) => `${r.species} ${r.price.toLocaleString("fr-FR")} F`).join(", ")}` : "",
    c.open.length ? `Flacon${c.open.length > 1 ? "s" : ""} en clinique : reste ${fmtQty(c.inOpen)} ${unit}` : "Aucun flacon entamé",
    Number.isFinite(c.daysLeft) ? `Environ ${Math.round(c.daysLeft)} jours au rythme actuel` : "",
  ].filter(Boolean).join("\n");
  return (
    <span className="mt-1 flex flex-wrap gap-1" title={title} data-testid="clinic-tag">
      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-[#DEDF69]/60 px-2 py-0.5 text-[11px] font-semibold text-[#0E1822] ring-1 ring-[#c9ca4f] dark:bg-[#DEDF69]/15 dark:text-[#DEDF69] dark:ring-[#DEDF69]/30">
        <span className="size-1.5 rounded-full bg-[#0E1822] dark:bg-[#DEDF69]" />
        Utilisé en clinique
      </span>
      {c.open.length > 0 && (
        <span className="inline-flex items-center whitespace-nowrap rounded-full bg-gray-100 px-2 py-0.5 text-[11px] text-gray-700 dark:bg-white/5 dark:text-gray-300">
          {sealed ? "Flacon en clinique, non entamé" : `Entamé · reste ${fmtQty(c.inOpen)} ${unit}`}
        </span>
      )}
      {alert && (
        <span className="inline-flex items-center whitespace-nowrap rounded-full bg-error-50 px-2 py-0.5 text-[11px] font-medium text-error-700 dark:bg-error-500/10 dark:text-error-400">
          {c.status === "rupture" ? "Clinique : rupture" : "Clinique : à commander"}
        </span>
      )}
    </span>
  );
}
