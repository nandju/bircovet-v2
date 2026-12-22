"use client";

import { FOOD_CATEGORIES } from "@/lib/labels";
import DoseFormatGuide from "@/components/pharma/DoseFormatGuide";
import AppModal from "@/components/common/AppModal";
import DemoNotice from "@/components/common/DemoNotice";
import { CheckField, FormGrid, NumberField, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useFigures } from "@/components/common/Figures";
import { useDemo } from "@/context/DemoStoreContext";
import { useOptions } from "@/hooks/useOptions";
import { productName } from "@/lib/calc";
import { formatXOF, formatExpiry } from "@/lib/format";
import { optionsOf } from "@/lib/labels";
import { createProduct, proposeCorrection, setLotStatus, updateProduct, type ProductInput } from "@/lib/services/inventoryService";
import { directStockEntry, ENTRY_REASON_LABEL, ENTRY_ROLES, type EntryReason } from "@/lib/services/stockEntryService";
import { ImageSpecHint } from "@/components/common/ImageSpecs";
import PhotoInput from "@/components/common/PhotoInput";
import { PillIcon } from "@/icons";
import { uid } from "@/lib/format";
import NutritionEditor from "./NutritionEditor";
import ClinicUseEditor from "./ClinicUseEditor";
import LotLinesEditor, { newLine, toEntry, type DraftLine } from "./LotLinesEditor";
import { ShelfPicker, shelvesOf, shelvesPatch, SpeciesDosesEditor } from "./ProductDoseEditors";
import { legacyDoses } from "@/lib/pharma/productPosology";
import type { LotStatus, Product, StockCorrection, StockLot } from "@/lib/types";
import { useEffect, useState } from "react";
import { baseRole } from "@/lib/permissions";
import DecimalInput from "@/components/form/input/DecimalInput";

const EMPTY: ProductInput = { name: "", category: "medicament", description: "", purchaseUnit: "Boîte", stockUnit: "Unité", saleUnit: "Unité", conversion: 1, alertThreshold: 5, purchasePrice: 0, salePrice: 0, supplierId: "", status: "actif", form: "" };

export function ProductFormModal({ isOpen, onClose, product, onCreated }: { isOpen: boolean; onClose: () => void; product?: Product; onCreated?: (id: string) => void }) {
  const { run, db, user } = useDemo();
  const fig = useFigures("stock");
  const opts = useOptions();
  const [v, setV] = useState<ProductInput>(EMPTY);
  const [withStock, setWithStock] = useState(true);
  const [lines, setLines] = useState<DraftLine[]>([]);
  const canEnter = !!user && (ENTRY_ROLES as readonly string[]).includes(baseRole(user.roleId));
  useEffect(() => {
    if (isOpen) {
      setV(product ? { ...product, speciesDoses: product.speciesDoses ?? (legacyDoses(product).length ? legacyDoses(product) : undefined) } : EMPTY);
      setLines([newLine()]);
      setWithStock(true);
    }
  }, [isOpen, product]);
  const set = <K extends keyof ProductInput>(k: K, x: ProductInput[K]) => setV((s) => ({ ...s, [k]: x }));
  const badDose = (v.speciesDoses ?? []).some((d) => (d.species.startsWith("x:") && !d.species.slice(2).trim()) || !(d.min > 0) || (d.max !== undefined && d.max < d.min));
  const save = () => {
    if (product) return run(updateProduct, { id: product.id, patch: v }).ok && onClose();
    const stock = !product && canEnter && withStock ? lines.filter((l) => l.qty > 0) : [];
    const r = run(createProduct, v);
    if (r.ok) {
      // Le stock déjà présent entre aussitôt, sans commande ni réception.
      if (r.data && stock.length) run(directStockEntry, { lines: stock.map((l) => toEntry({ ...l, productId: r.data!, unitCost: l.unitCost === "" ? v.purchasePrice : l.unitCost })), reason: "reprise", opKey: uid("se") });
      onClose();
      if (r.data) onCreated?.(r.data);
    }
  };
  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title={product ? `Modifier ${product.code}` : "Nouvel article"}
      footer={
        <>
          <Button size="sm" variant="outline" onClick={onClose}>
            Annuler
          </Button>
          {badDose && <span className="me-auto text-theme-xs text-error-600">Posologie : précisez l’espèce, une dose positive (et un maximum au moins égal) pour chaque espèce.</span>}
          <Button size="sm" onClick={save} disabled={!v.name.trim() || !v.supplierId || badDose}>
            Enregistrer
          </Button>
        </>
      }
    >
      <div className="mb-4">
        <PhotoInput label="Photo du produit" value={v.photo} onChange={(x) => set("photo", x)} alt={v.name || "Produit"} fallback={<PillIcon className="size-7" />} />
        <ImageSpecHint spec="produit" />
      </div>
      <FormGrid cols={3}>
        <TextField label="Nom" required value={v.name} onChange={(x) => set("name", x)} className="sm:col-span-2" />
        <SelectField label="Catégorie" value={v.category} onChange={(x) => setV((s) => ({ ...s, category: x as ProductInput["category"], subCategory: undefined }))} options={optionsOf("category")} />
        <TextField label="Famille des rapports" placeholder="Automatique · ex. Antibiotiques" value={v.reportFamily||""} onChange={x=>set("reportFamily",x)}/>
        {(db.settings.categoryDetails?.[v.category]?.length ?? 0) > 0 && <SelectField label="Précision" value={v.subCategory ?? ""} onChange={(x) => set("subCategory", x || undefined)} options={(db.settings.categoryDetails?.[v.category] ?? []).map((d) => ({ value: d, label: d }))} allowEmpty placeholder="—" />}
        <TextField label="Forme" value={v.form} onChange={(x) => set("form", x)} />
        <SelectField label="Fournisseur" required value={v.supplierId} onChange={(x) => set("supplierId", x)} options={opts.suppliers} />
        <SelectField label="Statut" value={v.status} onChange={(x) => set("status", x as ProductInput["status"])} options={optionsOf("product")} />
        <TextField label="Unité d'achat" value={v.purchaseUnit} onChange={(x) => set("purchaseUnit", x)} hint="Ce que livre le fournisseur : carton, boîte, sac…" />
        <TextField label="Unité de stock et de vente" value={v.stockUnit} onChange={(x) => setV((s) => ({ ...s, stockUnit: x, saleUnit: x }))} hint="Ce que vous comptez en rayon et vendez : flacon, plaquette, sac…" />
        <NumberField label="Quantité par unité d'achat" value={v.conversion} onChange={(x) => set("conversion", x)} min={1} hint={`1 ${(v.purchaseUnit || "unité d'achat").toLowerCase()} = ${v.conversion} × ${(v.stockUnit || "unité").toLowerCase()}${v.conversion === 1 ? " (vous vendez ce que vous achetez)" : ""}`} />
        {(fig || !product) && <NumberField label={`Coût d'achat par ${(v.stockUnit || "unité").toLowerCase()}`} suffix="FCFA" value={v.purchasePrice} onChange={(x) => set("purchasePrice", x)} min={0} step={50} hint={v.conversion > 1 && v.purchasePrice > 0 ? `soit ${formatXOF(v.purchasePrice * v.conversion)} par ${v.purchaseUnit.toLowerCase()}` : "Prix fournisseur ÷ nombre d'unités"} />}
        <NumberField label={`Prix de vente par ${(v.stockUnit || "unité").toLowerCase()}`} suffix="FCFA" value={v.salePrice} onChange={(x) => set("salePrice", x)} min={0} step={50} />
        <NumberField label="Seuil d'alerte" suffix={v.stockUnit || undefined} value={v.alertThreshold} onChange={(x) => set("alertThreshold", x)} min={0} />
        <div className="space-y-1.5 sm:col-span-3">
          <p className="text-sm font-medium text-gray-700 dark:text-gray-400">Prix forfaitaires (facultatif)</p>
          {(v.packPrices ?? []).map((pk, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2 text-sm">
              <DecimalInput aria-label="Quantité du forfait" min={2} value={pk.qty} onChange={(e) => set("packPrices", (v.packPrices ?? []).map((x, j) => (j === i ? { ...x, qty: Number(e.target.value) } : x)))} className="h-9 w-20 rounded-lg border border-gray-300 bg-transparent px-2 dark:border-gray-700" />
              <span>{(v.stockUnit || "unité").toLowerCase()}(s) pour</span>
              <DecimalInput aria-label="Prix du forfait" min={0} step={50} value={pk.price} onChange={(e) => set("packPrices", (v.packPrices ?? []).map((x, j) => (j === i ? { ...x, price: Number(e.target.value) } : x)))} className="h-9 w-28 rounded-lg border border-gray-300 bg-transparent px-2 dark:border-gray-700" />
              <span>F CFA</span>
              <span className="text-theme-xs text-gray-500">{pk.qty > 0 && v.salePrice > 0 ? `au lieu de ${formatXOF(pk.qty * v.salePrice)}` : ""}</span>
              <button type="button" className="text-theme-xs text-error-600" onClick={() => set("packPrices", (v.packPrices ?? []).filter((_, j) => j !== i))}>Retirer</button>
            </div>
          ))}
          <button type="button" className="text-theme-xs font-medium text-brand-600 hover:underline" onClick={() => set("packPrices", [...(v.packPrices ?? []), { qty: 3, price: Math.round(v.salePrice * 3 * 0.8 / 50) * 50 }])}>+ Forfait (ex. traitement de 3 jours)</button>
          <p className="text-theme-xs text-gray-500">Au comptoir, choisir cette quantité applique le prix du forfait.</p>
        </div>
        <TextAreaField label="Description" value={v.description} onChange={(x) => set("description", x)} rows={2} className="sm:col-span-3" />
      </FormGrid>
      {!product && canEnter && (
        <section className="mt-5 rounded-2xl bg-brand-50/50 p-3 dark:bg-brand-500/5">
          <CheckField label="Ce produit est déjà en pharmacie : le faire entrer en stock maintenant" checked={withStock} onChange={setWithStock} />
          {withStock && (
            <div className="mt-3">
              <p className="mb-2 text-theme-xs text-gray-600 dark:text-gray-400">Un lot par numéro et date de péremption figurant sur la boîte. Sans commande ni réception : l&apos;entrée est tracée « Entrée directe ».</p>
              <LotLinesEditor lines={lines} onChange={setLines} category={v.category} unit={v.stockUnit} product={{ ...EMPTY, ...v, id: "", code: "" } as Product} />
            </div>
          )}
        </section>
      )}
      <ClinicUseEditor key={`cu-${isOpen}-${product?.id ?? "new"}`} value={v.clinicUse} onChange={(x) => set("clinicUse", x)} stockUnit={v.stockUnit || "Flacon"} />
      <NutritionEditor key={`${isOpen}-${product?.id ?? "new"}`} value={v.nutrition} onChange={(x) => set("nutrition", x)} defaultOpen={FOOD_CATEGORIES.includes(v.category)} />
      <p className="mt-4 mb-2 text-sm font-semibold text-gray-700 dark:text-gray-300">Notice et informations de sécurité</p>
      <FormGrid cols={3}>
        <TextAreaField label="Utilités et indications" value={v.indications??""} onChange={x=>set("indications",x)} rows={2} className="sm:col-span-3" />
        <TextField label="Principe actif / DCI" value={v.activeIngredient ?? ""} onChange={(x) => set("activeIngredient", x)} />
        <TextField label="Espèces ciblées" value={v.targetSpecies ?? ""} onChange={(x) => set("targetSpecies", x)} placeholder="Chien, chat, bovins…" hint="Plusieurs espèces possibles, séparées par des virgules" />
        <TextField label="Conservation" value={v.conservation ?? ""} onChange={(x) => set("conservation", x)} placeholder="Ex. 2–8 °C" />
        <TextAreaField label="Posologie documentée (notice)" value={v.posologie ?? ""} onChange={(x) => set("posologie", x)} rows={2} className="sm:col-span-2" placeholder={["complement", "cmv"].includes(v.category) ? "Ex. : 2 g/kg d'aliment, 1 fois par jour (SID), pendant 3 semaines" : "Ex. : 10 mg/kg par la bouche (PO), 2 fois par jour (BID), pendant 7 jours"} />
        <TextAreaField label="Contre-indications" value={v.contraIndications ?? ""} onChange={(x) => set("contraIndications", x)} rows={2} />
        <div className="flex items-end sm:col-span-3">
          <CheckField label="Produit à usage humain — aucune posologie humaine extrapolable aux animaux" checked={v.humanUse ?? false} onChange={(x) => set("humanUse", x)} />
        </div>
      </FormGrid>
      <p className="mt-4 mb-2 text-sm font-semibold text-gray-700 dark:text-gray-300">Posologies par espèce <span className="font-normal text-theme-xs text-gray-400">(notice : utilisées par le calculateur de dose, qui retrouve le produit par son nom)</span></p>
      <SpeciesDosesEditor value={v.speciesDoses ?? []} onChange={(x) => set("speciesDoses", x.length ? x : undefined)} />
      <p className="mt-4 mb-2 text-sm font-semibold text-gray-700 dark:text-gray-300">Rayons <span className="font-normal text-theme-xs text-gray-400">(vue générale de la pharmacie)</span></p>
      <ShelfPicker value={shelvesOf(v)} onChange={(x) => setV((s) => ({ ...s, ...shelvesPatch(x) }))} />
      <DoseFormatGuide className="mt-3" />
    </AppModal>
  );
}

export function CorrectionModal({ lot, onClose, defaultKind = "correction", defaultQty, defaultReason }: { lot: StockLot | null; onClose: () => void; defaultKind?: StockCorrection["kind"]; defaultQty?: number; defaultReason?: string }) {
  const { run } = useDemo();
  const [kind, setKind] = useState<StockCorrection["kind"]>(defaultKind);
  const [qty, setQty] = useState(NaN);
  const [reason, setReason] = useState("");
  useEffect(() => {
    if (lot) {
      setKind(defaultKind);
      setQty(defaultQty ?? NaN);
      setReason(defaultReason ?? "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lot, defaultKind]);
  if (!lot) return null;
  const delta = kind === "correction" ? qty : -Math.abs(qty);
  return (
    <AppModal
      isOpen={!!lot}
      onClose={onClose}
      title="Proposer une correction / perte / retour"
      description={`${lot.ref} · disponible ${lot.qtyAvailable}`}
      footer={
        <>
          <Button size="sm" variant="outline" onClick={onClose}>
            Annuler
          </Button>
          <Button size="sm" disabled={!Number.isFinite(qty) || qty === 0 || !reason.trim()} onClick={() => run(proposeCorrection, { lotId: lot.id, qtyDelta: delta, reason, kind }).ok && onClose()}>
            Proposer
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <DemoNotice>La proposition n&apos;affecte pas le stock : elle doit être validée par le profil DG. Un stock négatif est toujours refusé.</DemoNotice>
        <FormGrid>
          <SelectField label="Nature" value={kind} onChange={(x) => setKind(x as StockCorrection["kind"])} options={[{ value: "correction", label: "Correction (+/−)" }, { value: "perte", label: "Perte / casse" }, { value: "retour_fournisseur", label: "Retour fournisseur" }]} />
          <NumberField label={kind === "correction" ? "Écart (+ ou −)" : "Quantité sortie"} value={qty} onChange={setQty} />
        </FormGrid>
        <TextAreaField label="Motif" required value={reason} onChange={setReason} rows={2} />
      </div>
    </AppModal>
  );
}

export function LotStatusModal({ lot, onClose }: { lot: StockLot | null; onClose: () => void }) {
  const { run, db } = useDemo();
  const [status, setStatus] = useState<LotStatus>("disponible");
  const [reason, setReason] = useState("");
  useEffect(() => {
    if (lot) {
      setStatus(lot.status === "quarantaine" ? "disponible" : "quarantaine");
      setReason("");
    }
  }, [lot]);
  if (!lot) return null;
  return (
    <AppModal
      isOpen={!!lot}
      onClose={onClose}
      title="Changer le statut du lot"
      description={`${lot.ref} — ${productName(db, lot.productId)} · péremption ${formatExpiry(lot.expiryDate)}`}
      size="sm"
      footer={
        <>
          <Button size="sm" variant="outline" onClick={onClose}>
            Annuler
          </Button>
          <Button size="sm" disabled={!reason.trim()} onClick={() => run(setLotStatus, { lotId: lot.id, status, reason }).ok && onClose()}>
            Appliquer
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <SelectField label="Nouveau statut" value={status} onChange={(x) => setStatus(x as LotStatus)} options={optionsOf("lot")} />
        <TextAreaField label="Motif" required value={reason} onChange={setReason} rows={2} />
      </div>
    </AppModal>
  );
}

/** Faire entrer du stock déjà présent (ou reçu hors commande) pour un article du catalogue. */
export function StockEntryModal({ product, onClose }: { product: Product | null; onClose: () => void }) {
  const { run } = useDemo();
  const [seen, setSeen] = useState<Product | null>(null);
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [reason, setReason] = useState<EntryReason>("reprise");
  const [note, setNote] = useState("");
  if (product !== seen) {
    setSeen(product);
    if (product) {
      setLines([newLine(product)]);
      setReason("reprise");
      setNote("");
    }
  }
  if (!product) return null;
  const save = () => {
    if (run(directStockEntry, { lines: lines.map(toEntry), reason, note, opKey: uid("se") }).ok) onClose();
  };
  return (
    <AppModal
      isOpen
      onClose={onClose}
      size="xl"
      title={`Entrer du stock — ${product.name}`}
      description="Stock déjà présent, don ou échantillon : sans commande ni réception fournisseur."
      footer={
        <>
          <Button size="sm" variant="outline" onClick={onClose}>Annuler</Button>
          <Button size="sm" onClick={save} disabled={!lines.length}>Faire entrer en stock</Button>
        </>
      }
    >
      <LotLinesEditor lines={lines} onChange={setLines} product={product} />
      <FormGrid>
        <SelectField label="Motif" value={reason} onChange={(x) => setReason(x as EntryReason)} options={(Object.keys(ENTRY_REASON_LABEL) as EntryReason[]).map((k) => ({ value: k, label: ENTRY_REASON_LABEL[k] }))} />
        <TextField label="Précision (facultatif)" value={note} onChange={setNote} placeholder="Ex. inventaire de départ" />
      </FormGrid>
    </AppModal>
  );
}
