"use client";

import DoseFormatGuide, { DOSE_UNITS } from "@/components/pharma/DoseFormatGuide";
import AppModal from "@/components/common/AppModal";
import DemoNotice from "@/components/common/DemoNotice";
import { CheckField, FormGrid, NumberField, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useOptions } from "@/hooks/useOptions";
import { productName } from "@/lib/calc";
import { formatDate, formatXOF } from "@/lib/format";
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
import type { LotStatus, Product, StockCorrection, StockLot } from "@/lib/types";
import { useEffect, useState } from "react";
import { baseRole } from "@/lib/permissions";

const EMPTY: ProductInput = { name: "", category: "medicament", description: "", purchaseUnit: "Boîte", stockUnit: "Unité", saleUnit: "Unité", conversion: 1, alertThreshold: 5, purchasePrice: 0, salePrice: 0, supplierId: "", status: "actif", form: "" };

export function ProductFormModal({ isOpen, onClose, product, onCreated }: { isOpen: boolean; onClose: () => void; product?: Product; onCreated?: (id: string) => void }) {
  const { run, db, user } = useDemo();
  const opts = useOptions();
  const [v, setV] = useState<ProductInput>(EMPTY);
  const [withStock, setWithStock] = useState(true);
  const [lines, setLines] = useState<DraftLine[]>([]);
  const canEnter = !!user && (ENTRY_ROLES as readonly string[]).includes(baseRole(user.roleId));
  useEffect(() => {
    if (isOpen) {
      setV(product ? { ...product } : EMPTY);
      setLines([newLine()]);
      setWithStock(true);
    }
  }, [isOpen, product]);
  const set = <K extends keyof ProductInput>(k: K, x: ProductInput[K]) => setV((s) => ({ ...s, [k]: x }));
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
          <Button size="sm" onClick={save} disabled={!v.name.trim() || !v.supplierId}>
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
        {(db.settings.categoryDetails?.[v.category]?.length ?? 0) > 0 && <SelectField label="Précision" value={v.subCategory ?? ""} onChange={(x) => set("subCategory", x || undefined)} options={(db.settings.categoryDetails?.[v.category] ?? []).map((d) => ({ value: d, label: d }))} allowEmpty placeholder="—" />}
        <TextField label="Forme" value={v.form} onChange={(x) => set("form", x)} />
        <SelectField label="Fournisseur" required value={v.supplierId} onChange={(x) => set("supplierId", x)} options={opts.suppliers} />
        <SelectField label="Statut" value={v.status} onChange={(x) => set("status", x as ProductInput["status"])} options={optionsOf("product")} />
        <TextField label="Unité d'achat" value={v.purchaseUnit} onChange={(x) => set("purchaseUnit", x)} hint="Ce que livre le fournisseur : carton, boîte, sac…" />
        <TextField label="Unité de stock et de vente" value={v.stockUnit} onChange={(x) => setV((s) => ({ ...s, stockUnit: x, saleUnit: x }))} hint="Ce que vous comptez en rayon et vendez : flacon, plaquette, sac…" />
        <NumberField label="Quantité par unité d'achat" value={v.conversion} onChange={(x) => set("conversion", x)} min={1} hint={`1 ${(v.purchaseUnit || "unité d'achat").toLowerCase()} = ${v.conversion} × ${(v.stockUnit || "unité").toLowerCase()}${v.conversion === 1 ? " (vous vendez ce que vous achetez)" : ""}`} />
        <NumberField label={`Coût d'achat par ${(v.stockUnit || "unité").toLowerCase()}`} suffix="FCFA" value={v.purchasePrice} onChange={(x) => set("purchasePrice", x)} min={0} step={50} hint={v.conversion > 1 && v.purchasePrice > 0 ? `soit ${formatXOF(v.purchasePrice * v.conversion)} par ${v.purchaseUnit.toLowerCase()}` : "Prix fournisseur ÷ nombre d'unités"} />
        <NumberField label={`Prix de vente par ${(v.stockUnit || "unité").toLowerCase()}`} suffix="FCFA" value={v.salePrice} onChange={(x) => set("salePrice", x)} min={0} step={50} />
        <NumberField label="Seuil d'alerte" suffix={v.stockUnit || undefined} value={v.alertThreshold} onChange={(x) => set("alertThreshold", x)} min={0} />
        <div />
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
      <NutritionEditor key={`${isOpen}-${product?.id ?? "new"}`} value={v.nutrition} onChange={(x) => set("nutrition", x)} defaultOpen={["aliment", "complement", "cmv"].includes(v.category)} />
      <p className="mt-4 mb-2 text-sm font-semibold text-gray-700 dark:text-gray-300">Notice et informations de sécurité</p>
      <FormGrid cols={3}>
        <TextField label="Principe actif / DCI" value={v.activeIngredient ?? ""} onChange={(x) => set("activeIngredient", x)} />
        <TextField label="Espèces ciblées" value={v.targetSpecies ?? ""} onChange={(x) => set("targetSpecies", x)} placeholder="Bovins, volailles…" />
        <TextField label="Conservation" value={v.conservation ?? ""} onChange={(x) => set("conservation", x)} placeholder="Ex. 2–8 °C" />
        <TextAreaField label="Posologie documentée (notice)" value={v.posologie ?? ""} onChange={(x) => set("posologie", x)} rows={2} className="sm:col-span-2" placeholder={["complement", "cmv"].includes(v.category) ? "Ex. : 2 g/kg d'aliment, 1 fois par jour (SID), pendant 3 semaines" : "Ex. : 10 mg/kg par la bouche (PO), 2 fois par jour (BID), pendant 7 jours"} />
        <TextAreaField label="Contre-indications" value={v.contraIndications ?? ""} onChange={(x) => set("contraIndications", x)} rows={2} />
        <div className="flex items-end sm:col-span-3">
          <CheckField label="Produit à usage humain — aucune posologie humaine extrapolable aux animaux" checked={v.humanUse ?? false} onChange={(x) => set("humanUse", x)} />
        </div>
      </FormGrid>
      <p className="mt-4 mb-2 text-sm font-semibold text-gray-700 dark:text-gray-300">Dosage structuré <span className="font-normal text-theme-xs text-gray-400">(validé, issu de la notice — utilisé par le calculateur de conseil)</span></p>
      <FormGrid cols={3}>
        <NumberField label="Dose par kg" value={v.dosage?.perKg ?? NaN} onChange={(x) => set("dosage", x > 0 ? { ...(v.dosage ?? { perKg: 0, unit: "ml/kg" }), perKg: x } : undefined)} min={0} step={0.1} />
        <SelectField label="Unité" value={v.dosage?.unit ?? ""} onChange={(x) => set("dosage", v.dosage ? { ...v.dosage, unit: x } : v.dosage)} options={[...DOSE_UNITS, ...(v.dosage?.unit && !DOSE_UNITS.some((u) => u.value === v.dosage!.unit) ? [{ value: v.dosage.unit, label: v.dosage.unit }] : [])]} disabled={!v.dosage} />
        <TextField label="Espèces (dosage)" value={v.dosage?.species ?? ""} onChange={(x) => set("dosage", v.dosage ? { ...v.dosage, species: x } : v.dosage)} placeholder="Volailles" disabled={!v.dosage} />
      </FormGrid>
      <DoseFormatGuide className="mt-3" />
      <p className="mt-2 text-theme-xs text-gray-400">Ne renseigner que des valeurs réellement documentées par la notice — le calculateur n&apos;invente aucune posologie.</p>
    </AppModal>
  );
}

export function CorrectionModal({ lot, onClose, defaultKind = "correction" }: { lot: StockLot | null; onClose: () => void; defaultKind?: StockCorrection["kind"] }) {
  const { run } = useDemo();
  const [kind, setKind] = useState<StockCorrection["kind"]>(defaultKind);
  const [qty, setQty] = useState(NaN);
  const [reason, setReason] = useState("");
  useEffect(() => {
    if (lot) {
      setKind(defaultKind);
      setQty(NaN);
      setReason("");
    }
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
      description={`${lot.ref} — ${productName(db, lot.productId)} · péremption ${formatDate(lot.expiryDate)}`}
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
