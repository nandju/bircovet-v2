"use client";

import Button from "@/components/ui/button/Button";
import { describeReminder, GCAL_MAX_REMINDERS, METHOD_LABEL, minutesOf, PRESETS, UNIT_LABEL } from "@/lib/gcal";
import type { GcalRecurrence, GcalReminder } from "@/lib/types";
import { cn } from "@/utils";
import DecimalInput from "@/components/form/input/DecimalInput";

const ctl = "h-10 rounded-lg border border-gray-300 bg-transparent px-2 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

/** Liste des rappels (notifications ou e-mails), 5 au plus comme dans Google Agenda. */
export function ReminderEditor({ value, onChange }: { value: GcalReminder[]; onChange: (v: GcalReminder[]) => void }) {
  const set = (i: number, patch: Partial<GcalReminder>) => onChange(value.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const has = (p: GcalReminder) => value.some((r) => minutesOf(r) === minutesOf(p) && r.method === p.method);
  const full = value.length >= GCAL_MAX_REMINDERS;
  return (
    <div>
      <ul className="space-y-2">
        {value.map((r, i) => (
          <li key={i} className="flex flex-wrap items-center gap-2">
            <span aria-hidden className="text-gray-400">🔔</span>
            <DecimalInput aria-label={`Rappel ${i + 1} : durée`} min={1} className={cn(ctl, "w-20")} value={Number.isFinite(r.amount) ? r.amount : ""} onChange={(e) => set(i, { amount: Number(e.target.value) })} />
            <select aria-label={`Rappel ${i + 1} : unité`} className={ctl} value={r.unit} onChange={(e) => set(i, { unit: e.target.value as GcalReminder["unit"] })}>
              {(Object.keys(UNIT_LABEL) as GcalReminder["unit"][]).map((u) => <option key={u} value={u}>{UNIT_LABEL[u][r.amount > 1 ? 1 : 0]} avant</option>)}
            </select>
            <select aria-label={`Rappel ${i + 1} : type`} className={ctl} value={r.method} onChange={(e) => set(i, { method: e.target.value as GcalReminder["method"] })}>
              {(Object.keys(METHOD_LABEL) as GcalReminder["method"][]).map((m) => <option key={m} value={m}>{METHOD_LABEL[m]}</option>)}
            </select>
            <Button size="xs" variant="ghost" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label={`Retirer le rappel ${i + 1}`}>Retirer</Button>
          </li>
        ))}
        {value.length === 0 && <li className="text-theme-sm text-gray-500">Aucun rappel : Google n&apos;enverra pas de notification.</li>}
      </ul>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <Button size="xs" variant="outline" disabled={full} onClick={() => onChange([...value, { amount: 30, unit: "minutes", method: "popup" }])}>Ajouter un rappel</Button>
        <span className="text-[11px] text-gray-500">ou :</span>
        {PRESETS.map((p) => (
          <button key={`${minutesOf(p)}${p.method}`} type="button" disabled={full || has(p)} onClick={() => onChange([...value, p])} className="rounded-full border border-gray-200 px-2.5 py-0.5 text-[11px] text-gray-600 hover:border-brand-300 disabled:opacity-40 dark:border-gray-700 dark:text-gray-300">
            {describeReminder(p)}
          </button>
        ))}
      </div>
      <p className="mt-1 text-[11px] text-gray-500">{value.length} / {GCAL_MAX_REMINDERS} rappels · Google accepte jusqu&apos;à 4 semaines avant.</p>
    </div>
  );
}

/** Répétition : fréquence, intervalle et nombre de fois. */
export function RecurrenceEditor({ value, onChange }: { value?: GcalRecurrence; onChange: (v?: GcalRecurrence) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select aria-label="Répétition" className={ctl} value={value?.freq ?? ""} onChange={(e) => onChange(e.target.value ? { freq: e.target.value as GcalRecurrence["freq"], interval: value?.interval ?? 1, count: value?.count ?? 3 } : undefined)}>
        <option value="">Ne pas répéter</option>
        <option value="DAILY">Tous les jours</option>
        <option value="WEEKLY">Toutes les semaines</option>
        <option value="MONTHLY">Tous les mois</option>
        <option value="YEARLY">Tous les ans</option>
      </select>
      {value && (
        <>
          <label className="flex items-center gap-1.5 text-theme-sm text-gray-600 dark:text-gray-300">
            tous les
            <DecimalInput aria-label="Intervalle" min={1} max={99} className={cn(ctl, "w-16")} value={value.interval} onChange={(e) => onChange({ ...value, interval: Number(e.target.value) })} />
          </label>
          <label className="flex items-center gap-1.5 text-theme-sm text-gray-600 dark:text-gray-300">
            nombre de fois
            <DecimalInput aria-label="Nombre de fois" min={2} max={100} className={cn(ctl, "w-20")} value={value.count} onChange={(e) => onChange({ ...value, count: Number(e.target.value) })} />
          </label>
        </>
      )}
    </div>
  );
}
