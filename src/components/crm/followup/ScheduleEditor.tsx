"use client";

/**
 * Choisir le calendrier des relances d'un suivi : partir du modèle (J0, J3, J7…) puis enlever ou ajouter des jours
 * selon le cas (ex. J0, J7, J60). « Autre jour » ajoute n'importe quelle échéance.
 */
import AppModal from "@/components/common/AppModal";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { planDays, settingsOf } from "@/lib/followup";
import { editFollowUpSchedule } from "@/lib/services/followUpService";
import type { FollowUpPlan } from "@/lib/types";
import { cn } from "@/utils";
import { useEffect, useState } from "react";

const COMMON = [0, 1, 3, 5, 7, 10, 14, 21, 30, 45, 60, 90, 120, 180, 365];
const PERIODIC = [{ v: 0, l: "Aucune" }, { v: 90, l: "Tous les 3 mois" }, { v: 120, l: "Tous les 4 mois" }, { v: 150, l: "Tous les 5 mois" }, { v: 180, l: "Tous les 6 mois" }, { v: 365, l: "Chaque année" }];

export function ScheduleEditor({ days, onDays, recurring, onRecurring, done = [] }: { days: number[]; onDays: (d: number[]) => void; recurring: number; onRecurring: (n: number) => void; done?: number[] }) {
  const [other, setOther] = useState("");
  const all = [...new Set([...COMMON, ...days])].sort((a, b) => a - b);
  const toggle = (d: number) => (done.includes(d) ? undefined : onDays(days.includes(d) ? days.filter((x) => x !== d) : [...days, d].sort((a, b) => a - b)));
  const addOther = () => {
    const n = Number(other.replace(/\D/g, ""));
    if (Number.isFinite(n) && n >= 0 && n <= 730 && other.trim()) onDays([...new Set([...days, n])].sort((a, b) => a - b));
    setOther("");
  };
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Relances (jours après le départ)</p>
      <div className="flex flex-wrap gap-1.5">
        {all.map((d) => (
          <button key={d} type="button" aria-pressed={days.includes(d)} disabled={done.includes(d)} onClick={() => toggle(d)} title={done.includes(d) ? "Déjà faite" : undefined} className={cn("rounded-full border px-2.5 py-1 text-theme-xs font-medium", done.includes(d) ? "border-success-300 bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-300" : days.includes(d) ? "border-brand-500 bg-brand-500 text-white" : "border-gray-200 text-gray-600 dark:border-gray-700 dark:text-gray-400")}>
            J{d}{done.includes(d) ? " ✓" : ""}
          </button>
        ))}
        <span className="inline-flex items-center gap-1">
          <input value={other} onChange={(e) => setOther(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addOther())} inputMode="numeric" placeholder="Autre jour" aria-label="Autre jour de relance" className="h-7 w-24 rounded-full border border-gray-300 bg-transparent px-2.5 text-theme-xs dark:border-gray-700" />
          <button type="button" onClick={addOther} className="text-theme-xs font-medium text-brand-600">Ajouter</button>
        </span>
      </div>
      <label className="block text-sm text-gray-700 dark:text-gray-300">
        Ensuite, prises de nouvelles
        <select value={recurring} onChange={(e) => onRecurring(Number(e.target.value))} className="ms-2 h-9 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700">
          {[...PERIODIC, ...(PERIODIC.some((p) => p.v === recurring) ? [] : [{ v: recurring, l: `Tous les ${recurring} jours` }])].map((p) => <option key={p.v} value={p.v}>{p.l}</option>)}
        </select>
      </label>
      <p className="text-theme-xs text-gray-500">{days.length ? `Prévu : ${days.map((d) => `J${d}`).join(", ")}` : "Choisissez au moins une relance."}</p>
    </div>
  );
}

/** Modifier le calendrier d'un suivi en cours. */
export function EditScheduleModal({ plan, onClose }: { plan: FollowUpPlan | null; onClose: () => void }) {
  const { db, run } = useDemo();
  const [days, setDays] = useState<number[]>([]);
  const [rec, setRec] = useState(150);
  useEffect(() => {
    if (plan) {
      setDays(planDays(plan));
      setRec(plan.recurringDays ?? settingsOf(db).recurringDays);
    }
  }, [plan, db]);
  if (!plan) return null;
  const done = plan.touches.filter((t) => t.status === "fait" && t.stage !== "periodique").map((t) => t.day);
  return (
    <AppModal isOpen onClose={onClose} title="Adapter le calendrier du suivi" description={plan.label} footer={<><Button size="sm" variant="outline" onClick={onClose}>Annuler</Button><Button size="sm" disabled={!days.length} onClick={() => { if (run(editFollowUpSchedule, { planId: plan.id, days, recurringDays: rec }).ok) onClose(); }}>Enregistrer</Button></>}>
      <ScheduleEditor days={days} onDays={setDays} recurring={rec} onRecurring={setRec} done={done} />
    </AppModal>
  );
}
