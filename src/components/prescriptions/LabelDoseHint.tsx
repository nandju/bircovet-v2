"use client";

import PurposeChip from "@/components/pharma/PurposeChip";
import { useDemo } from "@/context/DemoStoreContext";
import { labelDoseRule, labelDosesFor } from "@/lib/pharma/labelDose";
import { speciesFromPatient } from "@/lib/pharma/model";
import type { DosePurpose } from "@/lib/types";

const fr = (x: number) => String(x).replace(".", ",");

/** Doses de la fiche du produit pour cet animal, préventives ou curatives, à reporter d'un clic. */
export default function LabelDoseHint({ productId, patientId, onApply }: { productId?: string; patientId?: string; onApply: (dose: string, frequency?: string, duration?: string, purpose?: DosePurpose) => void }) {
  const { db } = useDemo();
  const p = db.products.find((x) => x.id === productId);
  const pt = db.patients.find((x) => x.id === patientId);
  const code = speciesFromPatient(pt?.species);
  // Posologies par kilo de la fiche : pour lire, le calcul se fait dans le calculateur.
  const perKg = (p?.speciesDoses ?? []).filter((d) => !pt || d.species === code || d.species === `x:${pt.species.trim()}`);
  if (!p || (!p.labelDoses?.length && !perKg.length)) return null;
  const kg = pt ? [...pt.vitals].sort((a, b) => b.date.localeCompare(a.date)).find((v) => v.weightKg)?.weightKg : undefined;
  const list = kg ? labelDosesFor(p, kg, pt?.species) : [];
  const many = new Set([...list.map((r) => r.dose.purpose), ...perKg.map((d) => d.purpose)]).size > 1;
  return (
    <div data-testid="label-doses" className="space-y-1.5 rounded-xl bg-brand-25 px-3 py-2 text-theme-xs text-brand-800 sm:col-span-2 dark:bg-brand-500/10 dark:text-brand-300">
      {many && <p className="font-medium">Ce produit a plusieurs doses selon l&apos;usage : choisissez la bonne.</p>}
      {list.map((r, i) => (
        <div key={i} className="flex flex-wrap items-center gap-2">
          <PurposeChip purpose={r.dose.purpose} />
          <span>Notice : {fr(r.dose.qty)} {r.dose.unit} pour {fr(r.dose.perKg)} kg → <strong>{r.text}</strong> pour {fr(kg!)} kg{r.dose.frequency ? `, ${r.dose.frequency}` : ""}.</span>
          {r.warning && <span className="text-warning-700">{r.warning}</span>}
          {r.value > 0 && <button type="button" onClick={() => onApply(r.text, r.dose.frequency, r.dose.duration, r.dose.purpose)} className="min-h-8 rounded-lg border border-brand-300 px-2.5 font-medium hover:bg-brand-50">Reporter</button>}
        </div>
      ))}
      {!!p.labelDoses?.length && !list.length && (kg
        ? <p className="text-warning-800 dark:text-warning-300">La notice enregistrée ne donne pas de dose pour cette espèce ({pt?.species.toLowerCase()}) : {p.labelDoses.map(labelDoseRule).join(" ; ")}.</p>
        : <p>Notice : {p.labelDoses.map(labelDoseRule).join(" ; ")}. Pesez l&apos;animal pour obtenir la dose.</p>)}
      {perKg.map((d, i) => (
        <p key={`k${i}`} className="flex flex-wrap items-center gap-2"><PurposeChip purpose={d.purpose} /><span>Fiche du produit : {fr(d.min)}{d.max && d.max > d.min ? ` à ${fr(d.max)}` : ""} {d.unit}{d.route ? ` ${d.route}` : ""}{d.frequency ? `, ${d.frequency}` : ""}{d.note ? ` (${d.note})` : ""}</span></p>
      ))}
    </div>
  );
}
