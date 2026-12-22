"use client";
import {RemovalGate} from "@/components/approvals/RemovalTools";
import { Spotlight } from "@/components/common/WorkTools";

import RecordNotFound from "@/components/common/RecordNotFound";
import Can from "@/components/common/Can";
import ComponentCard from "@/components/common/ComponentCard";
import InfoGrid from "@/components/common/InfoGrid";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import StatusBadge from "@/components/common/StatusBadge";
import Button from "@/components/ui/button/Button";
import { useMoney } from "@/components/common/Figures";
import { useDemo } from "@/context/DemoStoreContext";
import { useModal } from "@/hooks/useModal";
import { PencilIcon } from "@/icons";
import { isLowStock, productStock, supplierName } from "@/lib/calc";
import { formatXOF } from "@/lib/format";
import ProductPharmaCard from "@/components/pharma/ProductPharmaCard";
import { economics } from "@/lib/productCompare";
import LotsTable from "./LotsTable";
import ProductAlternatives from "./ProductAlternatives";
import MovementsTable from "./MovementsTable";
import { ProductFormModal, StockEntryModal } from "./StockModals";
import Thumb from "@/components/common/Thumb";
import { NutritionTable } from "./NutritionEditor";
import { PillIcon } from "@/icons";
import { ENTRY_ROLES } from "@/lib/services/stockEntryService";
import { useState } from "react";
import DeleteWithReason from "@/components/common/DeleteWithReason";
import TraceCard from "@/components/common/TraceCard";
import StockAdjustModal from "./StockAdjustModal";
import { deleteProduct, productUsage } from "@/lib/services/trashService";
import { useRouter } from "@/i18n/navigation";
import { userName } from "@/lib/calc";
import { speciesNames } from "@/lib/pharma/productPosology";
import { formatDateTime } from "@/lib/format";
import { baseRole } from "@/lib/permissions";

export default function ProductDetail({ id }: { id: string }) {
  const { db, today, establishment, user, run } = useDemo();
  const money = useMoney("stock");
  const router = useRouter();
  const edit = useModal();
  const [entry, setEntry] = useState(false);
  const [adjust, setAdjust] = useState(false);
  const [del, setDel] = useState(false);
  const p = db.products.find((x) => x.id === id);
  if (!p) return <RecordNotFound what="Article" href="/stock" list="stock" />;
  const lots = db.lots.filter((l) => l.productId === p.id);
  const eco = economics(p);
  return (
    <div className="space-y-4 md:space-y-6">
      <Spotlight product={p}/>
      <PageBreadcrumb
        pageTitle={p.name}
        subtitle={`${p.code} · ${p.form}`}
        trail={[{ label: "Stock", href: "/stock" }, { label: "Catalogue", href: "/stock/catalogue" }]}
        actions={
          <>
            {user && (ENTRY_ROLES as readonly string[]).includes(baseRole(user.roleId)) && (
              <Button size="sm" onClick={() => setEntry(true)}>
                Entrer du stock
              </Button>
            )}
            {!p.deleted && (
              <Can module="stock" action="update">
                <Button size="sm" variant="outline" onClick={() => setAdjust(true)}>
                  Ajuster le stock
                </Button>
                <Button size="sm" variant="outline" startIcon={<PencilIcon />} onClick={edit.openModal}>
                  Modifier
                </Button>
              </Can>
            )}
            {!p.deleted && (
              <RemovalGate kind="produit" id={p.id}><Can module="stock" action="delete">
                <Button size="sm" variant="danger" onClick={() => setDel(true)}>
                  Supprimer
                </Button>
              </Can></RemovalGate>
            )}
          </>
        }
      />
      {p.deleted && (
        <p className="rounded-2xl border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-800 dark:border-error-800 dark:bg-error-500/10 dark:text-error-200">
          Article supprimé du catalogue le {formatDateTime(p.deleted.at)} par {userName(db, p.deleted.byId)} · motif : {p.deleted.reason}. Il n&apos;est plus proposé nulle part ; son historique reste lisible. Le DG peut le rétablir depuis Administration → Corbeille et suppressions.
        </p>
      )}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-6">
        <ComponentCard collapsible="open" foldKey="productdetail-fiche-article" title="Fiche article" className="lg:col-span-2">
          <div className="flex items-center gap-3">
            <Thumb src={p.photo} alt={p.name} size="xl" fallback={<PillIcon className="size-10" />} />
            {!p.photo && <p className="text-theme-xs text-gray-500">Pas encore de photo : « Modifier » pour en prendre une.</p>}
          </div>
          <InfoGrid
            cols={3}
            items={[
              { label: "Code", value: p.code },
              { label: "Catégorie", value: <StatusBadge kind="category" value={p.category} /> },
              { label: "Statut", value: <StatusBadge kind="product" value={p.status} /> },
              { label: "Unité d'achat", value: p.purchaseUnit },
              { label: "Unité de stock et de vente", value: p.stockUnit },
              { label: "Conversion", value: `1 ${p.purchaseUnit} = ${p.conversion} ${p.stockUnit}` },
              { label: `Coût d'achat (par ${p.stockUnit.toLowerCase()})`, value: `${money(p.purchasePrice)}${p.conversion > 1 ? ` · ${money(p.purchasePrice * p.conversion)} par ${p.purchaseUnit.toLowerCase()}` : ""}` },
              { label: "Prix de vente", value: p.salePrice ? formatXOF(p.salePrice) : "Non vendu" },
              { label: "Marge par unité vendue", value: eco.margin == null ? undefined : `${money(eco.margin)} (${Math.round((eco.marginPct ?? 0) * 100)} %, coef. ${eco.coef ? eco.coef.toFixed(2).replace(".", ",") : "—"})` },
              { label: "Laboratoire", value: p.laboratory },
              { label: "Indications", value: p.indications, wide: true },
              { label: "Seuil d'alerte", value: p.alertThreshold },
              { label: "Fournisseur", value: supplierName(db, p.supplierId) },
              { label: "Principe actif / DCI", value: p.activeIngredient },
              { label: "Espèces ciblées", value: p.targetSpecies },
              { label: "Forme / présentation", value: p.form },
              { label: "Usage humain", value: p.humanUse ? "Oui — posologie non extrapolable" : undefined },
              { label: "Posologie (notice)", value: p.posologie, wide: true },
              { label: "Posologies par espèce", wide: true, value: p.speciesDoses?.length ? p.speciesDoses.map((d) => `${speciesNames([d.species])} · ${d.purpose === "prevention" ? "Prévention" : d.purpose === "traitement" ? "Traitement" : "Usage non précisé"} : ${String(d.min).replace(".", ",")}${d.max && d.max > d.min ? ` à ${String(d.max).replace(".", ",")}` : ""} ${d.unit}${d.route ? ` ${d.route}` : ""}${d.frequency ? `, ${d.frequency}` : ""}${d.note ? ` (${d.note})` : ""}`).join(" · ") : undefined },
              { label: "Enregistré par", value: p.createdById ? `${userName(db, p.createdById)}${p.createdAt ? `, le ${formatDateTime(p.createdAt)}` : ""}` : undefined },
              { label: "Contre-indications", value: p.contraIndications, wide: true },
              { label: "Conservation", value: p.conservation },
              { label: "Description", value: p.description, wide: true },
            ]}
          />
          {p.humanUse && (
            <p className="mt-3 rounded-lg bg-warning-50 px-3 py-2 text-theme-xs text-warning-700 dark:bg-warning-500/10 dark:text-warning-400">
              Produit à usage humain : aucune posologie humaine ne peut être appliquée automatiquement à un animal — validation vétérinaire obligatoire.
            </p>
          )}
        </ComponentCard>
        {p.nutrition && Object.keys(p.nutrition.values).length > 0 && (
          <ComponentCard collapsible="open" foldKey="productdetail-composition-analytique" title="Composition analytique" desc={`Pour 1 ${p.nutrition.per === "L" ? "litre" : "kg"} de produit${p.nutrition.packSize ? ` · ${p.nutrition.packSize} ${p.nutrition.per} par ${p.saleUnit.toLowerCase()}` : ""}`} className="lg:col-span-2">
            <NutritionTable n={p.nutrition} />
          </ComponentCard>
        )}
        <ComponentCard collapsible="open" foldKey="productdetail-stock-utilisable-par-etablisse" title="Stock utilisable par établissement">
          {db.establishments.map((e) => (
            <div key={e.id} className="flex items-center justify-between text-sm">
              <span>{e.name.replace("Cliva ", "")}</span>
              <strong className={isLowStock(db, p.id, e.id, today) && e.id === establishment?.id ? "text-warning-600" : ""}>{productStock(db, p.id, e.id, today)} {p.stockUnit}(s)</strong>
            </div>
          ))}
          <p className="border-t border-gray-100 pt-2 text-theme-xs text-gray-500 dark:border-gray-800">Exclut les lots périmés, réservés ou en quarantaine.</p>
        </ComponentCard>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-6">
        <ProductPharmaCard product={p} />
        <ProductAlternatives product={p} />
      </div>
      <ComponentCard collapsible="open" foldKey="productdetail-lots" title="Lots">
        <LotsTable rows={lots} showProduct={false} />
      </ComponentCard>
      <ComponentCard collapsible="open" foldKey="productdetail-historique-des-mouvements" title="Historique des mouvements">
        <MovementsTable rows={db.movements.filter((m) => m.productId === p.id)} showProduct={false} pageSize={8} />
      </ComponentCard>
      <TraceCard code={p.code} createdById={p.createdById} createdAt={p.createdAt} updatedById={p.updatedById} updatedAt={p.updatedAt} />
      <ProductFormModal isOpen={edit.isOpen} onClose={edit.closeModal} product={p} />
      <StockAdjustModal product={adjust ? p : null} onClose={() => setAdjust(false)} />
      <DeleteWithReason
        isOpen={del}
        title={`Supprimer ${p.name}`}
        onClose={() => setDel(false)}
        onConfirm={(reason) => {
          const r = run(deleteProduct, { id: p.id, reason });
          if (r.ok && r.data === "efface") router.push("/stock/catalogue");
          return r.ok;
        }}
      >
        {(() => {
          const u = productUsage(db, p.id);
          const stock = db.lots.filter((l) => l.productId === p.id).reduce((t, l) => t + l.qtyAvailable, 0);
          return u.length ? (
            <p className="text-sm text-gray-700 dark:text-gray-300">
              Cet article a déjà servi ({u.join(", ")}) : il sera retiré du catalogue et ne sera plus proposé nulle part, mais son nom reste dans l&apos;historique.
              {stock > 0 && <strong> Le stock restant ({stock}) sera sorti avec ce motif.</strong>}
            </p>
          ) : (
            <p className="text-sm text-gray-700 dark:text-gray-300">Cet article n&apos;a jamais servi : il est retiré du catalogue et gardé dans la corbeille.</p>
          );
        })()}
      </DeleteWithReason>
      <StockEntryModal product={entry ? p : null} onClose={() => setEntry(false)} />
    </div>
  );
}
