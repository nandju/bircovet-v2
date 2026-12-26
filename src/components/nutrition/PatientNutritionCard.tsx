"use client";

import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useRouter } from "@/i18n/navigation";
import { userName } from "@/lib/calc";
import { formatDate } from "@/lib/format";
import { roundGrams, STAGES } from "@/lib/petNutrition";
import { removeNutritionPlan } from "@/lib/services/nutritionService";
import type { Patient } from "@/lib/types";
import { PATIENT_KEY } from "./patientProfile";
import { durationText, repurchaseItems } from "@/lib/repurchase";

/** Rations enregistrées pour l'animal et accès au calcul de ration. */
export default function PatientNutritionCard({ patient }: { patient: Patient }) {
  const { db, run, can, today } = useDemo();
  const router = useRouter();
  const plans = (db.nutritionPlans ?? []).filter((p) => p.patientId === patient.id);
  const open = () => {
    try {
      sessionStorage.setItem(PATIENT_KEY, patient.id);
    } catch {}
    router.push("/alimentation");
  };
  const last = plans[0];
  const openHome = () => router.push(`/alimentation?onglet=menagere&patient=${patient.id}`);
  const bag = repurchaseItems(db, today).find((r) => r.patient.id === patient.id);
  return (
    <ComponentCard title="Alimentation" desc="Besoin énergétique, aliment et quantité conseillés" actions={can("consultations", "read") && <><Button size="sm" variant="ghost" onClick={openHome}>Ration ménagère</Button><Button size="sm" variant="outline" onClick={open}>{last ? "Recalculer la ration" : "Calculer sa ration"}</Button></>}>
      {last ? (
        <div className="space-y-3">
          <div className="rounded-2xl bg-brand-25 p-3 dark:bg-brand-500/5">
            <p className="text-theme-xs text-gray-500">Ration du {formatDate(last.date.slice(0, 10))} · {userName(db, last.byId)}</p>
            <p className="text-lg font-semibold text-gray-900 dark:text-white">{last.energy} kcal par jour</p>
            {last.foods.map((f) => (
              <p key={f.name} className="text-sm text-gray-700 dark:text-gray-300">
                {f.name} : <strong>{roundGrams(f.grams)} g/jour</strong>{last.meals > 1 ? ` (${last.meals} repas de ${roundGrams(f.grams / last.meals)} g)` : ""}{f.me > 0 ? ` · ${Math.round(f.me / 10)} kcal/100 g` : ""}
              </p>
            ))}
            {bag && (
              <p className={bag.daysLeft <= 3 ? "mt-1 text-sm font-medium text-warning-700 dark:text-warning-300" : "mt-1 text-sm text-gray-700 dark:text-gray-300"}>
                Sac de {bag.packKg.toLocaleString("fr-FR")} kg ({durationText(bag.days)}) : {bag.daysLeft < 0 ? `vide depuis le ${formatDate(bag.emptyOn)}` : `vide vers le ${formatDate(bag.emptyOn)}, dans ${bag.daysLeft} jour${bag.daysLeft > 1 ? "s" : ""}`}{bag.source === "achat" ? ` · acheté le ${formatDate(bag.start)}` : ""}
              </p>
            )}
            <p className="mt-1 text-theme-xs text-gray-500">
              {STAGES.find((s) => s.key === last.profile.stage)?.label} · {last.profile.weight} kg{last.profile.targetWeight && Math.abs(last.profile.targetWeight - last.profile.weight) > 0.05 * last.profile.weight ? ` → visé ${last.profile.targetWeight.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} kg` : ""} · NEC {last.profile.bcs}/9{last.note ? ` · ${last.note}` : ""}
            </p>
          </div>
          {plans.length > 1 && (
            <ul className="space-y-1 text-theme-xs text-gray-600 dark:text-gray-400">
              {plans.slice(1, 6).map((p) => (
                <li key={p.id} className="flex justify-between gap-2">
                  <span>{formatDate(p.date.slice(0, 10))} · {p.energy} kcal/j · {p.foods.map((f) => `${f.name} ${roundGrams(f.grams)} g`).join(" + ")}</span>
                  {can("patients", "update") && <button type="button" className="text-gray-400 hover:text-error-600" onClick={() => run(removeNutritionPlan, { id: p.id })}>retirer</button>}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <p className="text-sm text-gray-500">Aucune ration enregistrée. Le calcul reprend le poids, la note d&apos;état corporel et l&apos;âge de l&apos;animal.</p>
      )}
    </ComponentCard>
  );
}
