"use client";

import { useDemo } from "@/context/DemoStoreContext";
import { labelDoseFor } from "@/lib/pharma/labelDose";

/** Dose selon la notice du fabricant et le dernier poids de l'animal, à reporter d'un clic. */
export default function LabelDoseHint({ productId, patientId, onApply }: { productId?: string; patientId?: string; onApply: (dose: string, frequency?: string, duration?: string) => void }) {
  const { db } = useDemo();
  const p = db.products.find((x) => x.id === productId);
  const pt = db.patients.find((x) => x.id === patientId);
  if (!p?.labelDoses?.length) return null;
  const kg = pt ? [...pt.vitals].sort((a, b) => b.date.localeCompare(a.date)).find((v) => v.weightKg)?.weightKg : undefined;
  const r = kg ? labelDoseFor(p, kg, pt?.species) : null;
  return (
    <div className="sm:col-span-2 flex flex-wrap items-center gap-2 rounded-xl bg-brand-25 px-3 py-2 text-theme-xs text-brand-800 dark:bg-brand-500/10 dark:text-brand-300">
      {r ? (
        <>
          <span>Notice : {r.dose.qty} {r.dose.unit} pour {r.dose.perKg} kg → <strong>{r.text}</strong> pour {kg} kg{r.dose.frequency ? `, ${r.dose.frequency}` : ""}.</span>
          {r.warning && <span className="text-warning-700">{r.warning}</span>}
          <button type="button" onClick={() => onApply(r.text, r.dose.frequency, r.dose.duration)} className="rounded-lg border border-brand-300 px-2 py-0.5 font-medium hover:bg-brand-50">Reporter</button>
        </>
      ) : (
        <span>Notice : {p.labelDoses[0]!.qty} {p.labelDoses[0]!.unit} pour {p.labelDoses[0]!.perKg} kg. Pesez l&apos;animal pour obtenir la dose.</span>
      )}
    </div>
  );
}
