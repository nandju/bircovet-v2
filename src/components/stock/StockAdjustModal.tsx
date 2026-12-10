"use client";

import AppModal from "@/components/common/AppModal";
import { NumberField, SelectField, TextAreaField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { ADJUST_REASONS, adjustProductStock } from "@/lib/services/trashService";
import type { Product } from "@/lib/types";
import { useState } from "react";

/** Ajuster le stock d'un article : quantité réellement présente + motif. Appliqué tout de suite ou proposé au DG. */
export default function StockAdjustModal({ product, onClose }: { product: Product | null; onClose: () => void }) {
  const { db, run, can, establishment } = useDemo();
  const [counted, setCounted] = useState(NaN);
  const [reason, setReason] = useState<string>(ADJUST_REASONS[0]);
  const [note, setNote] = useState("");
  if (!product) return null;
  const current = db.lots.filter((l) => l.productId === product.id && l.establishmentId === establishment?.id && l.status !== "perime").reduce((t, l) => t + l.qtyAvailable, 0);
  const direct = can("stock", "validate");
  const close = () => {
    setCounted(NaN);
    setNote("");
    setReason(ADJUST_REASONS[0]);
    onClose();
  };
  const delta = Number.isFinite(counted) ? counted - current : NaN;
  return (
    <AppModal
      isOpen
      onClose={close}
      title={`Ajuster le stock : ${product.name}`}
      description={`${establishment?.name ?? ""} · stock affiché : ${current} ${product.stockUnit.toLowerCase()}(s)`}
      footer={
        <>
          <Button size="sm" variant="outline" onClick={close}>Annuler</Button>
          <Button size="sm" disabled={!Number.isFinite(counted) || counted < 0 || delta === 0 || (reason === "Autre" && !note.trim())} onClick={() => run(adjustProductStock, { productId: product.id, counted, reason, note }).ok && close()}>
            {direct ? "Ajuster maintenant" : "Proposer au DG"}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <NumberField label="Quantité réellement présente" suffix={product.stockUnit} required value={counted} onChange={setCounted} min={0} hint={Number.isFinite(delta) && delta ? `${delta > 0 ? "+" : ""}${delta} par rapport au stock affiché` : "Mettez 0 pour vider le stock"} />
          <SelectField label="Motif" value={reason} onChange={setReason} options={ADJUST_REASONS.map((r) => ({ value: r, label: r }))} />
        </div>
        <TextAreaField label={reason === "Autre" ? "Précisez le motif" : "Précision (facultatif)"} value={note} onChange={setNote} rows={2} placeholder="Ex. : inventaire du 30/11, 3 flacons cassés…" />
        <p className="text-theme-xs text-gray-500">
          {direct ? "Le mouvement est appliqué tout de suite et tracé avec votre nom, votre fonction et le motif." : "Votre fonction ne permet pas d'ajuster directement : la correction est proposée au DG, qui la valide dans Stock → Corrections."} Une baisse sort d&apos;abord des lots qui périment en premier.
        </p>
      </div>
    </AppModal>
  );
}
