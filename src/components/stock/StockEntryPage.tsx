"use client";

import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import Panel from "@/components/common/Panel";
import Thumb from "@/components/common/Thumb";
import { SelectField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import Tabs from "@/components/ui/tabs/Tabs";
import { useMoney } from "@/components/common/Figures";
import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { PillIcon } from "@/icons";
import { productName, userName } from "@/lib/calc";
import { formatDateTime, uid, formatExpiry } from "@/lib/format";
import { directStockEntry, ENTRY_REASON_LABEL, ENTRY_ROLES, importStockSheet, parseStockSheet, SHEET_HEADERS, type EntryReason, type SheetRow } from "@/lib/services/stockEntryService";
import { exportCsv } from "@/utils/export";
import { cn } from "@/utils";
import { useMemo, useState } from "react";
import LotLinesEditor, { newLine, toEntry, type DraftLine } from "./LotLinesEditor";
import { ProductFormModal } from "./StockModals";
import { baseRole } from "@/lib/permissions";

const REASONS = (Object.keys(ENTRY_REASON_LABEL) as EntryReason[]).map((k) => ({ value: k, label: ENTRY_REASON_LABEL[k] }));

/** Reprise du stock déjà présent : saisie rapide ou import d'un tableau, sans commande ni réception. */
export default function StockEntryPage() {
  const { db, run, user, today, establishment } = useDemo();
  const money = useMoney("stock");
  const [tab, setTab] = useState("saisie");
  const [lines, setLines] = useState<DraftLine[]>(() => [newLine(), newLine(), newLine()]);
  const [reason, setReason] = useState<EntryReason>("reprise");
  const [note, setNote] = useState("");
  const [creating, setCreating] = useState(false);
  const [text, setText] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [round, setRound] = useState(0);
  const allowed = !!user && (ENTRY_ROLES as readonly string[]).includes(baseRole(user.roleId));
  const rows: SheetRow[] = useMemo(() => (text.trim() ? parseStockSheet(db, text, today) : []), [db, text, today]);
  const good = rows.filter((r) => !r.error);
  const toCreate = new Set(good.filter((r) => r.create).map((r) => r.create!.name.toLowerCase())).size;
  const recent = db.movements.filter((m) => m.type === "stock_initial" && m.establishmentId === establishment?.id).slice(0, 30);

  const submit = () => {
    const filled = lines.filter((l) => l.productId);
    if (run(directStockEntry, { lines: filled.map(toEntry), reason, note, opKey: uid("se") }).ok) {
      setLines([newLine(), newLine(), newLine()]);
      setRound((x) => x + 1);
    }
  };
  const template = () =>
    exportCsv("modele-reprise-stock", [...SHEET_HEADERS], [
      ["", "Amoxicilline 500 mg (boîte de 10)", "medicament", "AMX2391", "31/08/2027", 12, 2500, 3500, "Boîte", "Pharmacie"],
      [db.products[0]?.code ?? "MED-001", "", "", "L45-889", "03/2027", 4, "", "", "", "Réserve"],
      ["", "Seringues 5 ml", "consommable", "", "", 200, 50, 100, "Unité", ""],
    ]);
  const importNow = () => {
    if (run(importStockSheet, { rows, supplierId, reason, opKey: uid("imp") }).ok) setText("");
  };

  if (!allowed) return <p className="text-sm text-gray-500">La reprise du stock est réservée à la direction, à l&apos;accueil et aux assistants.</p>;

  return (
    <div className="space-y-4 md:space-y-6">
      <PageBreadcrumb pageTitle="Reprise du stock" subtitle={`Faire entrer les produits déjà présents à ${establishment?.name ?? "la clinique"}, sans commande ni réception`} trail={[{ label: "Pharmacie et stock", href: "/stock" }]} actions={<Button size="sm" variant="outline" onClick={() => setCreating(true)}>Nouvel article</Button>} />
      <p className="rounded-2xl bg-blue-light-50 px-4 py-3 text-theme-sm text-blue-light-700 dark:bg-blue-light-500/10 dark:text-blue-light-300">
        Une ligne par lot : numéro et date de péremption tels qu&apos;écrits sur la boîte. Un article absent du catalogue ? « Nouvel article » (avec sa photo et son stock), ou laissez l&apos;import du tableau le créer. Chaque entrée est tracée « Entrée directe » et signalée à la direction.
      </p>
      <Tabs tabs={[{ key: "saisie", label: "Saisie rapide" }, { key: "import", label: "Importer un tableau" }, { key: "historique", label: "Entrées directes", count: recent.length }]} active={tab} onChange={setTab} />

      {tab === "saisie" && (
        <Panel title="Lots à faire entrer">
          <div className="space-y-4 px-4">
            <LotLinesEditor key={round} lines={lines} onChange={setLines} />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[16rem_1fr_auto] sm:items-end">
              <SelectField label="Motif" value={reason} onChange={(x) => setReason(x as EntryReason)} options={REASONS} />
              <TextField label="Précision (facultatif)" value={note} onChange={setNote} placeholder="Ex. inventaire de départ, étagère A" />
              <Button onClick={submit} disabled={!lines.some((l) => l.productId)}>Faire entrer en stock</Button>
            </div>
          </div>
        </Panel>
      )}

      {tab === "import" && (
        <Panel title="Importer depuis un tableur (Excel, Google Sheets, CSV)">
          <div className="space-y-4 px-4">
            <ol className="list-decimal space-y-1 ps-5 text-theme-sm text-gray-700 dark:text-gray-300">
              <li><button type="button" onClick={template} className="font-medium text-brand-600 underline">Téléchargez le modèle</button> et remplissez une ligne par lot (code <em>ou</em> nom de l&apos;article, lot, péremption, quantité, prix).</li>
              <li>Péremption au format 31/12/2027, ou 12/2027 (fin du mois). Pas de péremption pour le matériel et les consommables.</li>
              <li>Un article introuvable est créé s&apos;il a un nom et un prix de vente.</li>
              <li>Enregistrez en CSV, puis choisissez le fichier ou collez le contenu ci-dessous.</li>
            </ol>
            <div className="flex flex-wrap items-center gap-3">
              <input type="file" accept=".csv,text/csv,text/plain" aria-label="Fichier CSV" className="text-theme-xs file:me-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-brand-700" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setText(await f.text()); e.target.value = ""; }} />
              {text && <Button size="xs" variant="ghost" onClick={() => setText("")}>Effacer</Button>}
            </div>
            <textarea aria-label="Contenu du tableau" value={text} onChange={(e) => setText(e.target.value)} placeholder={`${SHEET_HEADERS.join(";")}\n;Amoxicilline 500 mg;medicament;AMX2391;31/08/2027;12;2500;3500;Boîte;Pharmacie`} className="h-32 w-full rounded-lg border border-gray-300 bg-transparent p-2 font-mono text-[11px] dark:border-gray-700" />
            {rows.length > 0 && (
              <>
                <div className="custom-scrollbar overflow-x-auto">
                  <table className="w-full min-w-[640px] text-theme-sm">
                    <thead className="text-theme-xs text-gray-500">
                      <tr className="border-b border-gray-100 dark:border-gray-800">
                        <th className="py-2 text-start font-medium">Ligne</th>
                        <th className="py-2 text-start font-medium">Article</th>
                        <th className="py-2 text-start font-medium">Lot</th>
                        <th className="py-2 text-start font-medium">Péremption</th>
                        <th className="py-2 text-end font-medium">Qté</th>
                        <th className="py-2 text-start font-medium ps-3">État</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                      {rows.map((r) => (
                        <tr key={r.line} className={cn(r.error && "bg-error-50/50 dark:bg-error-500/5")}>
                          <td className="py-1.5 text-gray-500">{r.line}</td>
                          <td className="py-1.5">{r.name || "—"}</td>
                          <td className="py-1.5">{r.lotRef || "—"}</td>
                          <td className="py-1.5">{r.expiryDate ? formatExpiry(r.expiryDate) : "—"}</td>
                          <td className="py-1.5 text-end tabular-nums">{Number.isFinite(r.qty) ? r.qty : "—"}</td>
                          <td className={cn("py-1.5 ps-3 text-theme-xs", r.error ? "text-error-600" : r.create ? "text-warning-700 dark:text-warning-400" : "text-success-700 dark:text-success-400")}>{r.error ?? (r.create ? "Nouvel article créé" : "Prêt")}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-[16rem_16rem_1fr] sm:items-end">
                  <SelectField label="Motif" value={reason} onChange={(x) => setReason(x as EntryReason)} options={REASONS} />
                  {toCreate > 0 ? <SelectField label="Fournisseur des nouveaux articles" required value={supplierId} onChange={setSupplierId} options={db.suppliers.map((s) => ({ value: s.id, label: s.name }))} /> : <div />}
                  <div className="flex flex-wrap items-center justify-end gap-3">
                    <span className="text-theme-xs text-gray-500">{good.length} ligne(s) prête(s){rows.length - good.length ? ` · ${rows.length - good.length} ignorée(s)` : ""}{toCreate ? ` · ${toCreate} article(s) à créer` : ""}</span>
                    <Button onClick={importNow} disabled={!good.length || (toCreate > 0 && !supplierId)}>Importer {good.length} ligne(s)</Button>
                  </div>
                </div>
              </>
            )}
          </div>
        </Panel>
      )}

      {tab === "historique" && (
        <Panel title="Dernières entrées directes">
          <ul className="divide-y divide-gray-100 px-4 dark:divide-gray-800">
            {recent.map((m) => {
              const p = db.products.find((x) => x.id === m.productId);
              const lot = db.lots.find((l) => l.id === m.lotId);
              return (
                <li key={m.id} className="flex items-center gap-3 py-2">
                  <Thumb src={p?.photo} alt={p?.name ?? "?"} size="sm" fallback={<PillIcon className="size-4" />} />
                  <div className="min-w-0 flex-1">
                    <Link href={`/stock/articles/${m.productId}`} className="block truncate text-sm font-medium text-gray-800 hover:text-brand-600 dark:text-white/90">{productName(db, m.productId)}</Link>
                    <p className="text-theme-xs text-gray-500">Lot {lot?.ref ?? "?"}{lot && lot.expiryDate < "2099" ? ` · péremption ${formatExpiry(lot.expiryDate)}` : ""} · {m.note}</p>
                  </div>
                  <div className="text-end">
                    <p className="text-sm font-semibold tabular-nums text-success-700 dark:text-success-400">+{m.qty}</p>
                    <p className="text-[11px] text-gray-500">{formatDateTime(m.date)} · {userName(db, m.userId)}</p>
                  </div>
                </li>
              );
            })}
            {recent.length === 0 && <li className="py-6 text-center text-sm text-gray-500">Aucune entrée directe pour l&apos;instant.</li>}
          </ul>
          {recent.length > 0 && <p className="px-4 pt-2 text-theme-xs text-gray-500">Valeur totale entrée : {money(recent.reduce((s, m) => s + m.qty * (db.lots.find((l) => l.id === m.lotId)?.unitCost ?? 0), 0))}</p>}
        </Panel>
      )}

      <ProductFormModal isOpen={creating} onClose={() => setCreating(false)} />
    </div>
  );
}
