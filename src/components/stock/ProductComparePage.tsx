"use client";

import EmptyState from "@/components/common/EmptyState";
import FilterBar from "@/components/common/FilterBar";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import Panel from "@/components/common/Panel";
import StatusBadge from "@/components/common/StatusBadge";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useRouter } from "@/i18n/navigation";
import { DownloadIcon } from "@/icons";
import { formatXOF } from "@/lib/format";
import { optionsOf } from "@/lib/labels";
import { norm, type Molecule } from "@/lib/pharma/model";
import { groupByMolecule, pricePerGram, searchProducts, type CompareFilters, type MoleculeGroup, type ProductRow } from "@/lib/productCompare";
import { exportCsv } from "@/utils/export";
import { cn } from "@/utils";
import { useEffect, useMemo, useState } from "react";

const pct = (x: number | null) => (x == null ? "—" : `${Math.round(x * 100)} %`);
const coefTxt = (x: number | null) => (x == null ? "—" : `× ${x.toFixed(2).replace(".", ",")}`);
const conc = (r: ProductRow) => {
  const c = r.p.concentration;
  return c ? `${String(c.value).replace(".", ",")} ${c.unit}` : "";
};
const SORTS = [
  { value: "marginPct", label: "Trier par marge (%)" },
  { value: "margin", label: "Trier par marge (FCFA)" },
  { value: "sale", label: "Trier par prix de vente" },
  { value: "purchase", label: "Trier par prix d'achat" },
  { value: "stock", label: "Trier par stock" },
];

function sortRows(rows: ProductRow[], key: string): ProductRow[] {
  const v = (r: ProductRow): number => {
    if (key === "margin") return -(r.eco.margin ?? -Infinity);
    if (key === "marginPct") return -(r.eco.marginPct ?? -Infinity);
    if (key === "sale") return r.eco.sale || Infinity;
    if (key === "purchase") return r.eco.purchase || Infinity;
    return -r.stock;
  };
  return [...rows].sort((a, b) => v(a) - v(b) || a.p.name.localeCompare(b.p.name, "fr"));
}

/** Indications : celles de la fiche article, sinon celles de l'Index des molécules. */
function indicationOf(r: ProductRow): { text: string; fromIndex: boolean } {
  if (r.p.indications) return { text: r.p.indications, fromIndex: false };
  const t = r.molecules.flatMap((m) => m.fiches.map((f) => f.indications)).find((x) => x && x.trim());
  return { text: t ?? "", fromIndex: !!t };
}

function Tag({ tone, children }: { tone: "green" | "blue" | "orange"; children: React.ReactNode }) {
  const c = { green: "bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-400", blue: "bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300", orange: "bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-400" }[tone];
  return <span className={cn("inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium", c)}>{children}</span>;
}

function ProductCell({ r }: { r: ProductRow }) {
  const sub = [r.p.brandName && r.p.brandName !== r.p.name ? r.p.brandName : "", r.p.laboratory, r.p.form, conc(r)].filter(Boolean).join(" · ");
  return (
    <span className="flex flex-col">
      <span className="font-medium text-gray-800 dark:text-white/90">{r.p.name}</span>
      <span className="text-theme-xs text-gray-500">{sub}</span>
      {(r.p.routes?.length || r.p.humanUse) && (
        <span className="mt-1 flex flex-wrap gap-1">
          {r.p.humanUse && <Tag tone="orange">Usage humain</Tag>}
          {(r.p.routes ?? []).map((x) => <span key={x} className="rounded border border-gray-200 px-1.5 text-[11px] text-gray-600 dark:border-gray-700 dark:text-gray-400">{x}</span>)}
        </span>
      )}
    </span>
  );
}

function StockCell({ r }: { r: ProductRow }) {
  if (r.stock <= 0) return <span className="font-medium text-error-600">Rupture</span>;
  return <span className={cn("tabular-nums", r.stock <= r.p.alertThreshold && "font-medium text-warning-600")}>{r.stock} {r.p.stockUnit.toLowerCase()}{r.stock > 1 && !/s$/i.test(r.p.stockUnit) ? "s" : ""}</span>;
}

const th = "px-3 py-2.5 text-start text-theme-xs font-medium text-gray-500";
const td = "px-3 py-2.5 align-top";

function GroupTable({ g, rows, onOpen }: { g: MoleculeGroup; rows: ProductRow[]; onOpen: (id: string) => void }) {
  const gram = rows.some((r) => pricePerGram(r.p, g.molecule.id).sale != null || pricePerGram(r.p, g.molecule.id).purchase != null);
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-200 border-collapse text-theme-sm">
        <thead className="bg-gray-50 dark:bg-gray-900">
          <tr>
            <th className={th}>Produit</th>
            <th className={cn(th, "text-end")}>Stock</th>
            <th className={cn(th, "text-end")}>Achat</th>
            <th className={cn(th, "text-end")}>Vente</th>
            <th className={cn(th, "text-end")}>Marge</th>
            <th className={cn(th, "text-end")}>Coef.</th>
            {gram && <th className={cn(th, "text-end")}>Prix au gramme de principe actif</th>}
            <th className={th}>Indications et espèces</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
          {rows.map((r) => {
            const ppg = pricePerGram(r.p, g.molecule.id);
            const ind = indicationOf(r);
            return (
              <tr key={r.p.id} className="cursor-pointer hover:bg-gray-50 dark:hover:bg-white/3" onClick={() => onOpen(r.p.id)}>
                <td className={td}><ProductCell r={r} /></td>
                <td className={cn(td, "text-end")}><StockCell r={r} /></td>
                <td className={cn(td, "text-end tabular-nums")}>
                  <span className="flex flex-col items-end gap-1">{formatXOF(r.eco.purchase)}{g.cheapestPurchase === r.p.id && <Tag tone="blue">Le moins cher à l&apos;achat</Tag>}</span>
                </td>
                <td className={cn(td, "text-end tabular-nums")}>
                  <span className="flex flex-col items-end gap-1">{r.eco.sale ? formatXOF(r.eco.sale) : <span className="text-gray-400">Non vendu</span>}{g.cheapestSale === r.p.id && <Tag tone="blue">Le moins cher pour le client</Tag>}</span>
                </td>
                <td className={cn(td, "text-end tabular-nums")}>
                  {r.eco.margin == null ? (
                    <span className="text-gray-400">—</span>
                  ) : (
                    <span className="flex flex-col items-end gap-1">
                      <span className={cn("font-medium", r.eco.margin < 0 ? "text-error-600" : "text-gray-800 dark:text-white/90")}>{formatXOF(r.eco.margin)}</span>
                      <span className="text-theme-xs text-gray-500">{pct(r.eco.marginPct)}</span>
                      {g.bestMargin === r.p.id && <Tag tone="green">Meilleure marge</Tag>}
                      {g.bestMarginPct === r.p.id && g.bestMargin !== r.p.id && <Tag tone="green">Meilleur taux</Tag>}
                    </span>
                  )}
                </td>
                <td className={cn(td, "whitespace-nowrap text-end tabular-nums")}>{coefTxt(r.eco.coef)}</td>
                {gram && (
                  <td className={cn(td, "text-end tabular-nums")}>
                    {ppg.purchase == null && ppg.sale == null ? <span className="text-gray-400">—</span> : (
                      <span className="flex flex-col items-end text-theme-xs">
                        {ppg.purchase != null && <span>achat {formatXOF(ppg.purchase)}</span>}
                        {ppg.sale != null && <span className="text-gray-500">vente {formatXOF(ppg.sale)}</span>}
                      </span>
                    )}
                  </td>
                )}
                <td className={cn(td, "max-w-80 text-theme-xs text-gray-600 dark:text-gray-400")}>
                  {ind.text ? <p className="line-clamp-3">{ind.fromIndex && <span className="font-medium text-gray-500">Index : </span>}{ind.text}</p> : <span className="text-gray-400">Pas d&apos;indication saisie</span>}
                  {r.p.targetSpecies && <p className="mt-1 text-gray-500">{r.p.targetSpecies}</p>}
                  {(r.p.withdrawalMeatDays != null || r.p.withdrawalMilkDays != null) && <p className="mt-1 text-gray-500">Attente : {r.p.withdrawalMeatDays != null ? `viande ${r.p.withdrawalMeatDays} j` : ""}{r.p.withdrawalMeatDays != null && r.p.withdrawalMilkDays != null ? ", " : ""}{r.p.withdrawalMilkDays != null ? `lait ${r.p.withdrawalMilkDays} j` : ""}</p>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Vue téléphone : une carte par produit, chiffres en grille. */
function MobileCards({ rows, g, onOpen }: { rows: ProductRow[]; g?: MoleculeGroup; onOpen: (id: string) => void }) {
  return (
    <ul className="divide-y divide-gray-100 md:hidden dark:divide-gray-800">
      {rows.map((r) => {
        const ppg = g ? pricePerGram(r.p, g.molecule.id) : { purchase: null, sale: null };
        const ind = indicationOf(r);
        const tags = g ? [g.cheapestPurchase === r.p.id && "Le moins cher à l'achat", g.cheapestSale === r.p.id && "Le moins cher pour le client", g.bestMargin === r.p.id && "Meilleure marge", g.bestMarginPct === r.p.id && g.bestMargin !== r.p.id && "Meilleur taux"].filter(Boolean) as string[] : [];
        const cell = (k: string, v: React.ReactNode) => <div><dt className="text-[11px] text-gray-500">{k}</dt><dd className="tabular-nums text-gray-800 dark:text-white/90">{v}</dd></div>;
        return (
          <li key={r.p.id}>
            <button type="button" onClick={() => onOpen(r.p.id)} className="w-full px-4 py-3 text-start">
              <ProductCell r={r} />
              {tags.length > 0 && <span className="mt-2 flex flex-wrap gap-1">{tags.map((t) => <Tag key={t} tone={/marge|taux/.test(t) ? "green" : "blue"}>{t}</Tag>)}</span>}
              <dl className="mt-2 grid grid-cols-3 gap-x-3 gap-y-2 text-theme-sm">
                {cell("Stock", <StockCell r={r} />)}
                {cell("Achat", formatXOF(r.eco.purchase))}
                {cell("Vente", r.eco.sale ? formatXOF(r.eco.sale) : "Non vendu")}
                {cell("Marge", r.eco.margin == null ? "—" : `${formatXOF(r.eco.margin)} · ${pct(r.eco.marginPct)}`)}
                {cell("Coef.", coefTxt(r.eco.coef))}
                {(ppg.purchase != null || ppg.sale != null) && cell("Au gramme", `${ppg.purchase != null ? formatXOF(ppg.purchase) : "—"} / ${ppg.sale != null ? formatXOF(ppg.sale) : "—"}`)}
              </dl>
              {ind.text && <p className="mt-2 line-clamp-2 text-theme-xs text-gray-600 dark:text-gray-400">{ind.fromIndex && <span className="font-medium text-gray-500">Index : </span>}{ind.text}</p>}
              {r.p.targetSpecies && <p className="mt-0.5 text-theme-xs text-gray-500">{r.p.targetSpecies}</p>}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function GroupCard({ g, sort, onOpen, onMolecule }: { g: MoleculeGroup; sort: string; onOpen: (id: string) => void; onMolecule: (m: Molecule) => void }) {
  const rows = sortRows(g.rows, sort);
  const inStock = rows.filter((r) => r.stock > 0).length;
  const margins = rows.map((r) => r.eco.margin).filter((x): x is number => x != null);
  return (
    <Panel className="pt-0">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4">
        <div>
          <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">{g.molecule.name}</h3>
          <p className="text-theme-xs text-gray-500">
            {rows.length} produit{rows.length > 1 ? "s" : ""} · {inStock} en stock
            {g.saleSpread > 0 && <> · écart de prix de vente {formatXOF(g.saleSpread)}</>}
            {margins.length > 1 && <> · marge de {formatXOF(Math.min(...margins))} à {formatXOF(Math.max(...margins))}</>}
            {rows.length > 1 && <> · prix comparés {g.basis === "gramme" ? "au gramme de principe actif" : "à l'unité vendue"}</>}
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => onMolecule(g.molecule)}>Fiche molécule</Button>
      </div>
      <div className="hidden md:block"><GroupTable g={g} rows={rows} onOpen={onOpen} /></div>
      <MobileCards rows={rows} g={g} onOpen={onOpen} />
    </Panel>
  );
}

function FlatTable({ rows, onOpen }: { rows: ProductRow[]; onOpen: (id: string) => void }) {
  return (
    <>
    <MobileCards rows={rows} onOpen={onOpen} />
    <div className="hidden overflow-x-auto md:block">
      <table className="w-full min-w-200 border-collapse text-theme-sm">
        <thead className="bg-gray-50 dark:bg-gray-900">
          <tr>
            <th className={th}>Produit</th>
            <th className={th}>Molécules</th>
            <th className={th}>Catégorie</th>
            <th className={cn(th, "text-end")}>Stock</th>
            <th className={cn(th, "text-end")}>Achat</th>
            <th className={cn(th, "text-end")}>Vente</th>
            <th className={cn(th, "text-end")}>Marge</th>
            <th className={cn(th, "text-end")}>Coef.</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
          {rows.map((r) => (
            <tr key={r.p.id} className="cursor-pointer hover:bg-gray-50 dark:hover:bg-white/3" onClick={() => onOpen(r.p.id)}>
              <td className={td}><ProductCell r={r} /></td>
              <td className={cn(td, "text-theme-xs")}>{r.molecules.map((m) => m.name).join(", ") || <span className="text-gray-400">{r.p.activeIngredient ?? "Non liée"}</span>}</td>
              <td className={td}><StatusBadge kind="category" value={r.p.category} /></td>
              <td className={cn(td, "text-end")}><StockCell r={r} /></td>
              <td className={cn(td, "text-end tabular-nums")}>{formatXOF(r.eco.purchase)}</td>
              <td className={cn(td, "text-end tabular-nums")}>{r.eco.sale ? formatXOF(r.eco.sale) : <span className="text-gray-400">Non vendu</span>}</td>
              <td className={cn(td, "text-end tabular-nums")}>{r.eco.margin == null ? "—" : <span className="flex flex-col items-end"><span className="font-medium">{formatXOF(r.eco.margin)}</span><span className="text-theme-xs text-gray-500">{pct(r.eco.marginPct)}</span></span>}</td>
              <td className={cn(td, "whitespace-nowrap text-end tabular-nums")}>{coefTxt(r.eco.coef)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    </>
  );
}

/** Recherche de produits par molécule, indication ou nom, et comparaison des prix et des marges. */
export default function ProductComparePage() {
  const { db, today } = useDemo();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [f, setF] = useState<Record<string, string>>({});
  const [sort, setSort] = useState("marginPct");
  const [view, setView] = useState<"molecule" | "list">("molecule");
  useEffect(() => {
    const p = new URLSearchParams(window.location.search).get("q");
    if (p) setQ(p);
  }, []);

  const all = useMemo(() => searchProducts(db, "", {}, today), [db, today]);
  const speciesOpts = useMemo(() => {
    const s = new Set<string>();
    for (const r of all) for (const x of (r.p.targetSpecies ?? "").split(/[,;/]+/)) if (x.trim()) s.add(x.trim().replace(/^./, (c) => c.toUpperCase()));
    return [...s].sort((a, b) => a.localeCompare(b, "fr")).map((x) => ({ value: x, label: x }));
  }, [all]);
  const formOpts = useMemo(() => [...new Set(all.map((r) => r.p.form).filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr")).map((x) => ({ value: x, label: x })), [all]);
  const routeOpts = useMemo(() => [...new Set(all.flatMap((r) => r.p.routes ?? []))].sort().map((x) => ({ value: x, label: `Voie ${x}` })), [all]);
  /** Molécules présentes dans au moins deux produits : raccourcis de comparaison. */
  const shortcuts = useMemo(() => groupByMolecule(all).groups.filter((g) => g.rows.length > 1), [all]);

  const filters: CompareFilters = { category: f.category, species: f.species, form: f.form, route: f.route, availability: (f.availability as CompareFilters["availability"]) ?? "", use: (f.use as CompareFilters["use"]) ?? "", status: f.status };
  const rows = useMemo(() => searchProducts(db, q, filters, today), [db, q, today, f]); // eslint-disable-line react-hooks/exhaustive-deps
  const { groups, others } = useMemo(() => groupByMolecule(rows), [rows]);
  const open = (id: string) => router.push(`/stock/articles/${id}`);
  const openMol = (m: Molecule) => router.push(`/stock/molecules/${m.id}`);
  const searching = q.trim().length > 0 || Object.values(f).some(Boolean);

  const exportRows = () =>
    exportCsv(
      "cliva-comparateur-produits",
      ["Molécule", "Produit", "Laboratoire", "Forme", "Concentration", "Stock", "Prix achat", "Prix vente", "Marge FCFA", "Marge %", "Coefficient", "Prix 1 g achat", "Prix 1 g vente", "Indications", "Espèces"],
      [...groups.flatMap((g) => sortRows(g.rows, sort).map((r) => ({ r, m: g.molecule.name, id: g.molecule.id }))), ...others.map((r) => ({ r, m: r.p.activeIngredient ?? "", id: "" }))].map(({ r, m, id }) => {
        const ppg = id ? pricePerGram(r.p, id) : { purchase: null, sale: null };
        return [m, r.p.name, r.p.laboratory ?? "", r.p.form, conc(r), r.stock, r.eco.purchase, r.eco.sale || "", r.eco.margin ?? "", r.eco.marginPct == null ? "" : Math.round(r.eco.marginPct * 100), r.eco.coef == null ? "" : r.eco.coef.toFixed(2), ppg.purchase == null ? "" : Math.round(ppg.purchase), ppg.sale == null ? "" : Math.round(ppg.sale), indicationOf(r).text, r.p.targetSpecies ?? ""];
      }),
    );

  const inStock = rows.filter((r) => r.stock > 0).length;
  const sel = "h-10 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

  return (
    <div className="space-y-5">
      <PageBreadcrumb
        pageTitle="Comparateur de produits"
        trail={[{ label: "Stock", href: "/stock" }]}
        actions={<Button size="sm" variant="outline" startIcon={<DownloadIcon />} onClick={exportRows} disabled={!rows.length}>Export CSV</Button>}
      />
      <Panel>
        <FilterBar
          search={q}
          onSearch={setQ}
          searchPlaceholder="Molécule, produit, indication, laboratoire…"
          values={f}
          onChange={(k, v) => setF((s) => ({ ...s, [k]: v }))}
          filters={[
            { key: "category", label: "Toutes catégories", options: optionsOf("category") },
            { key: "species", label: "Toutes espèces", options: speciesOpts },
            { key: "form", label: "Toutes formes", options: formOpts },
            { key: "route", label: "Toutes voies", options: routeOpts },
            { key: "availability", label: "En stock ou non", options: [{ value: "stock", label: "En stock" }, { value: "rupture", label: "En rupture" }] },
            { key: "use", label: "Vétérinaire et humain", options: [{ value: "veto", label: "Usage vétérinaire" }, { value: "humain", label: "Spécialité humaine" }] },
          ]}
        >
          <select aria-label="Tri" className={cn(sel, "sm:w-56")} value={sort} onChange={(e) => setSort(e.target.value)}>
            {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
          <div className="flex rounded-lg border border-gray-300 p-0.5 dark:border-gray-700" role="group" aria-label="Affichage">
            {([["molecule", "Par molécule"], ["list", "Liste"]] as const).map(([k, l]) => (
              <button key={k} type="button" onClick={() => setView(k)} className={cn("rounded-md px-3 py-1.5 text-sm font-medium", view === k ? "bg-brand-500 text-white" : "text-gray-600 dark:text-gray-300")}>{l}</button>
            ))}
          </div>
          {searching && <button type="button" className="text-theme-sm font-medium text-brand-600 hover:underline dark:text-brand-400" onClick={() => { setQ(""); setF({}); }}>Effacer</button>}
        </FilterBar>
        {shortcuts.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 px-4">
            <span className="text-theme-xs text-gray-500">Comparer :</span>
            {shortcuts.map((g) => (
              <button key={g.molecule.id} type="button" onClick={() => setQ(g.molecule.name)} className={cn("rounded-full border px-3 py-1 text-theme-xs font-medium", norm(q) === norm(g.molecule.name) ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300" : "border-gray-200 text-gray-600 hover:border-brand-300 dark:border-gray-700 dark:text-gray-300")}>
                {g.molecule.name} ({g.rows.length})
              </button>
            ))}
          </div>
        )}
        <p className="mt-4 px-4 text-theme-sm text-gray-600 dark:text-gray-400">
          <span className="font-medium text-gray-800 dark:text-white/90">{rows.length} produit{rows.length > 1 ? "s" : ""}</span> · {inStock} en stock · {groups.length} molécule{groups.length > 1 ? "s" : ""}
        </p>
      </Panel>

      {!rows.length ? (
        <Panel><EmptyState title="Aucun produit trouvé" description="Cherchez une molécule (amoxicilline), un nom commercial, une indication (piétin, diarrhée) ou un laboratoire, ou retirez un filtre." /></Panel>
      ) : view === "list" ? (
        <Panel className="pt-0"><FlatTable rows={sortRows(rows, sort)} onOpen={open} /></Panel>
      ) : (
        <>
          {groups.map((g) => <GroupCard key={g.molecule.id} g={g} sort={sort} onOpen={open} onMolecule={openMol} />)}
          {others.length > 0 && (
            <Panel className="pt-0">
              <div className="px-4 py-4">
                <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">Produits non reliés à une molécule</h3>
                <p className="text-theme-xs text-gray-500">Reliez-les à l&apos;Index des molécules depuis leur fiche article (bloc « Pharmacie ») pour les comparer.</p>
              </div>
              <FlatTable rows={sortRows(others, sort)} onOpen={open} />
            </Panel>
          )}
        </>
      )}

      <p className="px-1 text-theme-xs text-gray-500">
        Prix d&apos;achat et de vente par unité vendue, tels qu&apos;ils figurent sur la fiche article. Marge = vente − achat ; le % est rapporté au prix de vente ; le coefficient = vente ÷ achat. Le prix au gramme de principe actif n&apos;apparaît que si le dosage et la contenance de l&apos;unité vendue sont connus ; quand tous les produits d&apos;une molécule l&apos;ont, c&apos;est lui qui désigne le moins cher, sinon le prix à l&apos;unité vendue.
      </p>
    </div>
  );
}

