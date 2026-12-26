"use client";

import RecordNotFound from "@/components/common/RecordNotFound";
import ComponentCard from "@/components/common/ComponentCard";
import { apiMode } from "@/lib/api";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import InfoGrid from "@/components/common/InfoGrid";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import StatusBadge from "@/components/common/StatusBadge";
import DataTable from "@/components/tables/DataTable";
import Button from "@/components/ui/button/Button";
import { useMoney } from "@/components/common/Figures";
import { useDemo } from "@/context/DemoStoreContext";
import { useModal } from "@/hooks/useModal";
import { Link } from "@/i18n/navigation";
import { PrinterIcon } from "@/icons";
import { productName, supplierName, userName } from "@/lib/calc";
import { formatDate } from "@/lib/format";
import { decidePO, poAmount, receivedForLine, reorderElsewhere, setPOStatus, submitPOToDG } from "@/lib/services/suppliersService";
import { PrintFrame } from "@/components/print/PrintSheet";
import { SupplierOrderSheet, SupplierQuoteModal } from "./SupplierQuote";
import type { PurchaseOrder } from "@/lib/types";
import { PageFoot, PageLetterhead } from "@/components/print/PageLetterhead";
import { printPage } from "@/utils/export";
import { useState } from "react";
import { PurchaseOrderModal, ReceptionModal } from "./PurchaseModals";
import POBudgetBox from "@/components/budgets/POBudgetBox";

export default function PurchaseOrderDetail({ id }: { id: string }) {
  const { db, run, can, user } = useDemo();
  const money = useMoney("achats");
  const edit = useModal();
  const [receive, setReceive] = useState<PurchaseOrder | null>(null);
  const [statusAction, setStatusAction] = useState<"annulee" | "cloturee" | null>(null);
  const [supplierSheet, setSupplierSheet] = useState(false);
  const [quote, setQuote] = useState(false);
  const [refuse, setRefuse] = useState(false);
  const [other, setOther] = useState("");
  const isDG = user?.roleId === "dg";
  const po = db.purchaseOrders.find((p) => p.id === id);
  if (!po) return <RecordNotFound what="Commande" href="/achats" list="achats" />;
  const receptions = db.receptions.filter((r) => r.poId === po.id);
  const total = poAmount(po);
  const missing = po.lines.filter((l) => l.quote?.status === "indisponible");
  const manage = can("achats", "create");
  return (
    <div className="space-y-4 md:space-y-6">
      <PageLetterhead title={`Commande ${po.code}`} sub={<p>du {formatDate(po.date)}</p>} />
      <PageBreadcrumb
        pageTitle={`Commande ${po.code}`}
        subtitle={supplierName(db, po.supplierId)}
        trail={[{ label: "Commandes", href: "/achats" }]}
        actions={
          <>
            <Button size="sm" variant="outline" startIcon={<PrinterIcon />} onClick={() => setSupplierSheet(true)}>
              Bon pour le fournisseur
            </Button>
            <Button size="sm" variant="ghost" onClick={printPage}>
              Imprimer (avec prix)
            </Button>
            {manage && po.status === "brouillon" && (
              <>
                <Button size="sm" variant="outline" onClick={edit.openModal}>
                  Modifier
                </Button>
                {!isDG && !po.approval && !po.submittedAt && <Button size="sm" onClick={() => run(submitPOToDG, { id: po.id })}>Présenter au DG</Button>}
                {isDG && !po.approval && <Button size="sm" onClick={() => run(decidePO, { id: po.id, approve: true })}>Valider la commande</Button>}
                {isDG && po.submittedAt && !po.approval && <Button size="sm" variant="ghost" onClick={() => setRefuse(true)}>Refuser</Button>}
                <Button size="sm" variant="secondary" onClick={() => run(setPOStatus, { id: po.id, status: "envoyee" })}>
                  Marquer envoyée
                </Button>
              </>
            )}
            {manage && (po.status === "brouillon" || po.status === "envoyee") && po.lines.length > 0 && (
              <Button size="sm" variant="outline" onClick={() => setQuote(true)}>Devis du fournisseur reçu</Button>
            )}
            {(po.status === "envoyee" || po.status === "partiellement_recue") && can("stock", "create") && (
              <Button size="sm" onClick={() => setReceive(po)}>
                Réceptionner
              </Button>
            )}
            {manage && (po.status === "brouillon" || po.status === "envoyee") && (
              <Button size="sm" variant="ghost" className="text-error-600" onClick={() => setStatusAction("annulee")}>
                Annuler
              </Button>
            )}
            {manage && (po.status === "partiellement_recue" || po.status === "recue") && (
              <Button size="sm" variant="outline" onClick={() => setStatusAction("cloturee")}>
                Clôturer
              </Button>
            )}
          </>
        }
      />
      <POBudgetBox po={po} />
      {missing.length > 0 && manage && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-warning-300 bg-warning-25 p-3 text-sm dark:border-warning-500/30 dark:bg-warning-500/10">
          <span>{missing.length} produit(s) indisponible(s) chez ce fournisseur. Les demander à :</span>
          <select aria-label="Autre fournisseur" value={other} onChange={(e) => setOther(e.target.value)} className="h-9 rounded-lg border border-gray-300 bg-white px-2 dark:border-gray-700 dark:bg-gray-900">
            <option value="">Choisir…</option>
            {db.suppliers.filter((x) => x.status === "actif" && x.id !== po.supplierId && (x.kind ?? "fournisseur") === "fournisseur").map((x) => <option key={x.id} value={x.id}>{x.name}{missing.some((l) => db.products.find((p) => p.id === l.productId)?.supplierId === x.id) ? " (fournisseur habituel)" : ""}</option>)}
          </select>
          <Button size="xs" disabled={!other} onClick={() => run(reorderElsewhere, { id: po.id, supplierId: other, lineIds: missing.map((l) => l.id) })}>Créer la commande</Button>
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-6">
        <ComponentCard title="Informations" className="lg:col-span-1">
          <InfoGrid
            cols={2}
            items={[
              { label: "Statut", value: <StatusBadge kind="po" value={po.status} /> },
              { label: "Date", value: formatDate(po.date) },
              { label: "Livraison attendue", value: formatDate(po.expectedDate) },
              { label: "Auteur", value: userName(db, po.authorId) },
              { label: "Montant", value: money(total) },
              { label: "Validation DG", value: po.approval ? `Validée le ${formatDate(po.approval.at)} par ${userName(db, po.approval.byId)} (${money(po.approval.amount)})` : po.submittedAt ? "Présentée, en attente" : "Non présentée" },
              ...(po.supplierQuote ? [{ label: "Devis fournisseur", value: `${po.supplierQuote.ref || "sans référence"} · reçu le ${formatDate(po.supplierQuote.at)}` }] : []),
              { label: "Notes", value: po.notes, wide: true },
            ]}
          />
        </ComponentCard>
        <ComponentCard title="Lignes : commandé / reçu / écart" className="lg:col-span-2">
          <DataTable
            rows={po.lines}
            rowKey={(l) => l.id}
            columns={[
              { key: "p", header: "Article", primary: true, render: (l) => <span>{l.productId ? productName(db, l.productId) : <em>{l.label} (à coter)</em>}{l.quote && <span className={`ms-2 rounded-full px-2 py-0.5 text-[11px] ${l.quote.status === "indisponible" ? "bg-error-50 text-error-700" : l.quote.status === "nouveau_prix" ? "bg-warning-50 text-warning-700" : "bg-success-50 text-success-700"}`}>{l.quote.status === "indisponible" ? "indisponible" : l.quote.status === "nouveau_prix" ? `nouveau prix (avant ${money(l.quote.previousPrice)})` : "même prix"}</span>}</span> },
              { key: "o", header: "Commandé", align: "end", render: (l) => l.qtyOrdered },
              { key: "r", header: "Reçu (validé)", align: "end", render: (l) => receivedForLine(db, l.id) },
              { key: "g", header: "Écart", align: "end", render: (l) => { const g = receivedForLine(db, l.id) - l.qtyOrdered; return <span className={g < 0 ? "font-medium text-warning-600" : g > 0 ? "font-medium text-tertiary-600" : "text-success-600"}>{g === 0 ? "0" : g > 0 ? `+${g}` : g}</span>; } },
              { key: "u", header: "Prix unit.", align: "end", render: (l) => money(l.unitPrice) },
              { key: "t", header: "Total", align: "end", render: (l) => money(l.qtyOrdered * l.unitPrice) },
            ]}
          />
        </ComponentCard>
      </div>
      <ComponentCard title="Réceptions liées" actions={<Link href="/achats/receptions" className="text-sm font-medium text-brand-600">Toutes les réceptions</Link>}>
        <DataTable
          rows={receptions}
          rowKey={(r) => r.id}
          emptyTitle="Aucune réception"
          columns={[
            { key: "c", header: "Réception", primary: true, render: (r) => r.code },
            { key: "d", header: "Date", render: (r) => formatDate(r.date) },
            { key: "b", header: "BL", render: (r) => r.deliveryNoteRef },
            { key: "q", header: "Reçu / attendu", render: (r) => `${r.lines.reduce((s, l) => s + l.qtyReceived, 0)} / ${r.lines.reduce((s, l) => s + l.qtyOrdered, 0)}` },
            { key: "s", header: "Statut", render: (r) => <StatusBadge kind="reception" value={r.status} /> },
          ]}
        />
      </ComponentCard>
      <p className="hidden text-theme-xs text-gray-500 print:block">{apiMode ? "Bon de commande interne — transmission au fournisseur à la main." : "Bon de commande de démonstration — envoi au fournisseur simulé."}</p>
      <PageFoot />
      <PurchaseOrderModal isOpen={edit.isOpen} onClose={edit.closeModal} po={po} />
      <PrintFrame open={supplierSheet} onClose={() => setSupplierSheet(false)} title={`Bon de commande ${po.code}`}>
        <SupplierOrderSheet po={po} />
      </PrintFrame>
      <SupplierQuoteModal po={quote ? po : null} onClose={() => setQuote(false)} />
      <ConfirmDialog isOpen={refuse} onClose={() => setRefuse(false)} title="Refuser la commande" message="L'auteur sera prévenu avec votre motif." reasonLabel="Motif" tone="danger" onConfirm={(note) => run(decidePO, { id: po.id, approve: false, note }).ok} />
      <ReceptionModal po={receive} onClose={() => setReceive(null)} />
      <ConfirmDialog isOpen={!!statusAction} onClose={() => setStatusAction(null)} title={statusAction === "annulee" ? "Annuler la commande" : "Clôturer la commande"} message={statusAction === "cloturee" ? "Les reliquats non reçus ne seront plus attendus ; l'écart reste visible." : "La commande sera annulée."} reasonLabel="Motif" tone={statusAction === "annulee" ? "danger" : "primary"} onConfirm={(reason) => (statusAction ? run(setPOStatus, { id: po.id, status: statusAction, reason }).ok : false)} />
    </div>
  );
}
