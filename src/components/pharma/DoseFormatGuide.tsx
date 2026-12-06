"use client";

import { cn } from "@/utils";
import { useState } from "react";

/** Unités normalisées pour un dosage structuré (dose rapportée au poids, à l'aliment ou à l'eau). */
export const DOSE_UNITS = [
  { value: "mg/kg", label: "mg/kg de poids vif" },
  { value: "µg/kg", label: "µg/kg de poids vif" },
  { value: "mL/kg", label: "mL/kg de poids vif" },
  { value: "UI/kg", label: "UI/kg de poids vif" },
  { value: "g/kg", label: "g/kg de poids vif" },
  { value: "cp/kg", label: "comprimé(s)/kg de poids vif" },
  { value: "goutte/kg", label: "goutte(s)/kg de poids vif" },
  { value: "g/kg aliment", label: "g/kg d'aliment (complément, CMV, prémix)" },
  { value: "g/L eau", label: "g/L d'eau de boisson" },
  { value: "mL/L eau", label: "mL/L d'eau de boisson" },
];

const ROWS: [string, string, string][] = [
  ["Dose au poids", "valeur + unité + « /kg »", "10 mg/kg · 0,2 mL/kg · 1 cp/10 kg"],
  ["Dose par animal", "valeur + unité + « par animal »", "1 pipette par animal · 2 gélules par chat"],
  ["Complément, CMV, prémix", "dose rapportée à l'aliment ou au poids", "2 g/kg d'aliment · 1 mesure (5 g) par 10 kg/jour"],
  ["Eau de boisson", "dose par litre d'eau, durée", "1 g/L d'eau pendant 5 jours · 0,5 mL/L"],
  ["Fréquence", "en toutes lettres (abréviation entre parenthèses)", "1 fois par jour (SID) · 2 fois par jour (BID) · toutes les 8 h (TID) · toutes les 12 h"],
  ["Durée", "nombre + jours ou semaines", "pendant 5 jours · 3 semaines · à vie"],
  ["Voie", "en clair", "par la bouche (PO) · sous la peau (SC) · dans le muscle (IM) · dans la veine (IV) · en pipette (spot-on)"],
  ["Fourchette", "mini – maxi, même unité", "10–20 mg/kg (pas « 10 à 20 mg/kg/j » sans fréquence)"],
];

/**
 * Formats conseillés pour écrire une dose ou une posologie : virgule décimale, unité toujours écrite,
 * « /kg » quand la dose dépend du poids, fréquence et durée en toutes lettres.
 */
export default function DoseFormatGuide({ className, defaultOpen = false }: { className?: string; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={cn("rounded-xl border border-gray-200 bg-gray-50/60 dark:border-gray-800 dark:bg-white/3", className)}>
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center justify-between px-3 py-2 text-left text-theme-sm font-medium text-gray-700 dark:text-gray-300" aria-expanded={open}>
        Comment écrire une dose ou une posologie ?
        <span className="text-theme-xs text-brand-600">{open ? "Masquer" : "Voir les formats"}</span>
      </button>
      {open && (
        <div className="px-3 pb-3">
          <table className="w-full text-theme-xs">
            <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
              {ROWS.map(([what, how, ex]) => (
                <tr key={what}>
                  <td className="py-1.5 pe-2 align-top font-medium text-gray-700 dark:text-gray-300">{what}</td>
                  <td className="py-1.5 pe-2 align-top text-gray-500">{how}</td>
                  <td className="py-1.5 align-top text-gray-800 dark:text-white/90">{ex}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-theme-xs text-gray-500">Toujours : la virgule pour les décimales (0,5 et non .5), l&apos;unité écrite à chaque fois, un zéro devant la virgule, jamais de zéro inutile derrière (5 mg et non 5,0 mg).</p>
        </div>
      )}
    </div>
  );
}
