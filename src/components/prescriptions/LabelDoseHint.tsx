"use client";

import DoseQuick from "@/components/pharma/DoseQuick";
import type { DosePurpose } from "@/lib/types";

/** Dose du produit pour cet animal, à reporter d'un toucher dans l'ordonnance (dose, voie, fréquence, durée). */
export default function LabelDoseHint({ productId, patientId, onApply }: { productId?: string; patientId?: string; onApply: (dose: string, frequency?: string, duration?: string, purpose?: DosePurpose, route?: string) => void }) {
  return <DoseQuick productId={productId} patientId={patientId} action="Reporter" onApply={(d) => onApply(d.text, d.frequency, d.duration, d.purpose, d.route)} />;
}
