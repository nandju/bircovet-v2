"use client";

import AppModal from "@/components/common/AppModal";
import { CheckField, FormGrid, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { addDays, daysBetween, formatDate } from "@/lib/format";
import { isAntiparasitic } from "@/lib/healthBook";
import { vaccineKey } from "@/lib/preventionStatus";
import { cancelProphyStep, editProphyStep, linkProphyStep, markProphyStepDone } from "@/lib/services/prophylaxisService";
import { settleVaccineReminder } from "@/lib/services/patientsService";
import type { Vaccination } from "@/lib/types";
import { cn } from "@/utils";
import { useState } from "react";
import { VaccinationModal } from "./PatientModals";

export interface ReminderRef { patientId?: string; vaccinationId?: string; planId?: string; stepId?: string }
type Mode = "fait" | "date" | "arret" | null;

function Choice({ mode, onChange, care }: { mode: Mode; onChange: (m: Mode) => void; care: boolean }) {
  return (
    <div role="radiogroup" aria-label="Que faire de ce rappel" className="grid grid-cols-1 gap-2 sm:grid-cols-3">
      {([["fait", care ? "Soin déjà fait" : "Vaccin déjà fait"], ["date", "Corriger la date"], ["arret", "Ne plus rappeler"]] as const).map(([k, label]) => (
        <button key={k} type="button" role="radio" aria-checked={mode === k} onClick={() => onChange(mode === k ? null : k)} className={cn("min-h-11 rounded-xl border px-3 py-2 text-sm font-medium", mode === k ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300" : "border-gray-300 text-gray-800 hover:bg-gray-50 dark:border-gray-700 dark:text-white/90 dark:hover:bg-white/5")}>{label}</button>
      ))}
    </div>
  );
}

/** Vaccins du carnet qui peuvent être celui du rappel (faits depuis la date donnée). */
function BookPick({ rows, onPick }: { rows: Vaccination[]; onPick: (v: Vaccination) => void }) {
  if (!rows.length) return null;
  return (
    <div className="space-y-1.5" data-testid="book-pick">
      <p className="text-sm font-medium text-gray-800 dark:text-white/90">Il est déjà dans le carnet ? Touchez-le :</p>
      {rows.map((v) => <button key={v.id} type="button" onClick={() => onPick(v)} className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border border-gray-300 px-3 py-2 text-start text-sm hover:border-brand-500 hover:bg-brand-50 dark:border-gray-700 dark:hover:bg-white/5"><span className="min-w-0 font-medium">{v.name}</span><span className="shrink-0 text-gray-500">{formatDate(v.date)}</span></button>)}
      <p className="pt-1 text-sm font-medium text-gray-800 dark:text-white/90">Sinon, notez-le ici :</p>
    </div>
  );
}

/** Rappel de vaccin (carnet d'un animal) : fait, date à corriger, ou à arrêter. */
function VaccineActions({ patientId, vaccinationId, onDone }: { patientId: string; vaccinationId: string; onDone: () => void }) {
  const { db, run, today } = useDemo();
  const p = db.patients.find((x) => x.id === patientId);
  const v = p?.vaccinations.find((x) => x.id === vaccinationId);
  const [mode, setMode] = useState<Mode>(null);
  const [stock, setStock] = useState(false);
  const gap = v?.nextDue ? daysBetween(v.date.slice(0, 10), v.nextDue.slice(0, 10)) : 0;
  const [f, setF] = useState({ date: today, nextDue: gap > 0 ? addDays(today, gap) : "", lotRef: "", due: v?.nextDue?.slice(0, 10) ?? "", reason: "" });
  if (!p || !v?.nextDue) return null;
  const care = !!v.careId || isAntiparasitic(v.name);
  const others = p.vaccinations.filter((x) => x.id !== v.id && x.date.slice(0, 10) > v.date.slice(0, 10) && vaccineKey(x.name) !== vaccineKey(v.name) && isAntiparasitic(x.name) === isAntiparasitic(v.name)).slice(0, 5);
  const go = (how: Parameters<typeof settleVaccineReminder>[2]) => { if (run(settleVaccineReminder, how).ok) onDone(); };
  const base = { patientId, vaccinationId };
  return (
    <div className="space-y-3" data-testid="reminder-actions">
      <Choice mode={mode} onChange={setMode} care={care} />
      {mode === "fait" && (
        <div className="space-y-3 rounded-xl border border-gray-200 p-3 dark:border-gray-800">
          <BookPick rows={others} onPick={(x) => go({ ...base, how: "lie", byId: x.id })} />
          <FormGrid>
            <TextField label="Fait le" type="date" value={f.date} max={today} onChange={(x) => setF({ ...f, date: x, nextDue: gap > 0 && x ? addDays(x, gap) : f.nextDue })} />
            <TextField label="Prochain rappel" type="date" value={f.nextDue} onChange={(x) => setF({ ...f, nextDue: x })} hint={f.nextDue ? "Même intervalle que la dernière fois : à vérifier" : "Vide : aucun rappel"} />
            <TextField label="N° de lot (facultatif)" value={f.lotRef} onChange={(x) => setF({ ...f, lotRef: x })} />
          </FormGrid>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => go({ ...base, how: "carnet", date: f.date, nextDue: f.nextDue || undefined, lotRef: f.lotRef })}>Noter dans le carnet</Button>
            {!care && <Button size="sm" variant="outline" onClick={() => setStock(true)}>Avec sortie de stock et facture</Button>}
          </div>
          <p className="text-theme-xs text-gray-500">« Noter dans le carnet » ne touche ni au stock ni à la facture.</p>
        </div>
      )}
      {mode === "date" && (
        <div className="flex flex-wrap items-end gap-2 rounded-xl border border-gray-200 p-3 dark:border-gray-800">
          <TextField label="Nouvelle date du rappel" type="date" value={f.due} onChange={(x) => setF({ ...f, due: x })} />
          <Button size="sm" onClick={() => go({ ...base, how: "date", nextDue: f.due })}>Enregistrer la date</Button>
        </div>
      )}
      {mode === "arret" && (
        <div className="space-y-2 rounded-xl border border-gray-200 p-3 dark:border-gray-800">
          <TextField label="Motif (facultatif)" value={f.reason} onChange={(x) => setF({ ...f, reason: x })} placeholder="Ex. : client parti, vaccin plus nécessaire" />
          <Button size="sm" onClick={() => go({ ...base, how: "arret", reason: f.reason })}>Arrêter ce rappel</Button>
          <p className="text-theme-xs text-gray-500">Le vaccin reste dans le carnet. Vous pourrez rétablir le rappel depuis la fiche de l&apos;animal.</p>
        </div>
      )}
      <VaccinationModal patient={p} isOpen={stock} onClose={() => setStock(false)} preset={{ productId: v.productId ?? db.products.find((x) => [x.name, x.brandName].some((n) => n && vaccineKey(n) === vaccineKey(v.name)))?.id, label: v.name, nextDue: gap > 0 ? addDays(today, gap) : undefined }} onDone={(consultationId) => { run(settleVaccineReminder, { ...base, how: "lie", consultationId }, { silent: true }); onDone(); }} />
    </div>
  );
}

/** Action d'un programme de prophylaxie : faite, à reporter, ou à retirer. */
function StepActions({ planId, stepId, onDone }: { planId: string; stepId: string; onDone: () => void }) {
  const { db, run, today } = useDemo();
  const plan = db.prophylaxisPlans?.find((x) => x.id === planId);
  const s = plan?.steps.find((x) => x.id === stepId);
  const [mode, setMode] = useState<Mode>(null);
  const [f, setF] = useState({ date: today, lotRef: "", due: s?.dueDate.slice(0, 10) ?? "", shift: false });
  if (!plan || !s || s.status !== "a_faire") return null;
  const measured = !!s.products?.some((l) => l.measure && l.role === "principal");
  const pet = plan.patientId ? db.patients.find((x) => x.id === plan.patientId) : undefined;
  const used = new Set(plan.steps.flatMap((x) => [x.logId, x.linkedVaccinationId]));
  const rows = s.kind === "vaccination" && pet ? pet.vaccinations.filter((v) => !used.has(v.id) && v.date.slice(0, 10) >= plan.startDate.slice(0, 10)).slice(0, 5) : [];
  const ok = (r: { ok: boolean }) => { if (r.ok) onDone(); };
  return (
    <div className="space-y-3" data-testid="reminder-actions">
      <Choice mode={mode} onChange={setMode} care={s.kind !== "vaccination"} />
      {mode === "fait" && (
        <div className="space-y-3 rounded-xl border border-gray-200 p-3 dark:border-gray-800">
          <BookPick rows={rows} onPick={(v) => ok(run(linkProphyStep, { planId, stepId, vaccinationId: v.id }))} />
          {measured ? <p className="text-sm text-gray-600 dark:text-gray-400">Pour cette action, il faut confirmer les quantités utilisées dans le programme.</p> : (
            <>
              <FormGrid>
                <TextField label="Fait le" type="date" value={f.date} max={today} onChange={(x) => setF({ ...f, date: x })} />
                <TextField label="N° de lot (facultatif)" value={f.lotRef} onChange={(x) => setF({ ...f, lotRef: x })} />
              </FormGrid>
              <Button size="sm" onClick={() => ok(run(markProphyStepDone, { planId, stepId, date: f.date, lotRef: f.lotRef }))}>Noter comme fait</Button>
            </>
          )}
          <p className="text-theme-xs text-gray-500">Pour sortir le produit du stock et facturer : <Link href={`/prophylaxie?programme=${planId}`} className="font-medium text-brand-600 underline">ouvrir le programme</Link>.</p>
        </div>
      )}
      {mode === "date" && (
        <div className="space-y-2 rounded-xl border border-gray-200 p-3 dark:border-gray-800">
          <TextField label="Nouvelle date du rappel" type="date" value={f.due} onChange={(x) => setF({ ...f, due: x })} />
          <CheckField label="Décaler aussi les actions suivantes" checked={f.shift} onChange={(x) => setF({ ...f, shift: x })} />
          <Button size="sm" onClick={() => ok(run(editProphyStep, { planId, stepId, dueDate: f.due, shiftFollowing: f.shift }))}>Enregistrer la date</Button>
        </div>
      )}
      {mode === "arret" && (
        <div className="space-y-2 rounded-xl border border-gray-200 p-3 dark:border-gray-800">
          <p className="text-sm text-gray-600 dark:text-gray-400">Cette action sort du programme. Vous pourrez la rétablir depuis le programme.</p>
          <Button size="sm" onClick={() => ok(run(cancelProphyStep, { planId, stepId }))}>Arrêter ce rappel</Button>
        </div>
      )}
    </div>
  );
}

/** « Fait », « Corriger la date », « Ne plus rappeler », directement depuis le rappel. */
export default function ReminderActions({ target, onDone }: { target: ReminderRef; onDone: () => void }) {
  const { can } = useDemo();
  if (target.planId && target.stepId) return can("patients", "update") || can("exploitations", "update") || can("consultations", "update") ? <StepActions key={target.stepId} planId={target.planId} stepId={target.stepId} onDone={onDone} /> : null;
  if (target.patientId && target.vaccinationId) return can("patients", "update") ? <VaccineActions key={target.vaccinationId} patientId={target.patientId} vaccinationId={target.vaccinationId} onDone={onDone} /> : null;
  return null;
}

export function VaccineReminderModal({ target, onClose }: { target: { patientId: string; vaccinationId: string } | null; onClose: () => void }) {
  const { db } = useDemo();
  const p = db.patients.find((x) => x.id === target?.patientId);
  const v = p?.vaccinations.find((x) => x.id === target?.vaccinationId);
  if (!target || !p || !v) return null;
  return (
    <AppModal isOpen onClose={onClose} size="md" title={`${p.name} : ${v.name}`} description={v.nextDue ? `Rappel prévu le ${formatDate(v.nextDue)}` : undefined}>
      <ReminderActions target={target} onDone={onClose} />
    </AppModal>
  );
}
