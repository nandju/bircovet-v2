"use client";

import AppModal from "@/components/common/AppModal";
import { FormGrid, SelectField, TextAreaField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { clientName, patientName, userName } from "@/lib/calc";
import { formatDate, formatDateTime } from "@/lib/format";
import { logDose, logSlotForAll } from "@/lib/services/treatmentsService";
import { addDay, courseEnd, courseStats, rateTone } from "@/lib/treatments";
import type { DoseLog, TreatmentCourse } from "@/lib/types";
import { cn } from "@/utils";
import { useEffect, useState } from "react";
import TreatmentCard from "./TreatmentCard";

const CHANNELS = [
  { value: "appel", label: "Appel" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "sms", label: "SMS" },
  { value: "visite", label: "Passage au cabinet" },
];

type Target = { courseIds: string[]; slot: string; label: string; single?: boolean };

/**
 * Toutes les molécules d'un animal sur une journée : une ligne par molécule, une colonne par horaire.
 * Un clic coche une prise ; « Tout » coche toutes les molécules de l'horaire.
 */
export default function PatientTreatmentBoard({ courses, now, fixedDay, overview = false }: { courses: TreatmentCourse[]; now: string; fixedDay?: string; overview?: boolean }) {
  const { db, run, can } = useDemo();
  const today = now.slice(0, 10);
  const [day, setDay] = useState(fixedDay ?? today);
  useEffect(() => {
    if (fixedDay) setDay(fixedDay);
  }, [fixedDay]);
  const [details, setDetails] = useState(false);
  const [target, setTarget] = useState<Target | null>(null);
  const [form, setForm] = useState<{ status: DoseLog["status"]; channel: string; note: string }>({ status: "donne", channel: "appel", note: "" });
  const first = courses[0]!;
  const home = first.setting === "domicile";
  const editable = can("hospitalisation", "update") || can("consultations", "update");
  const onDay = courses.filter((c) => c.startDate <= day && courseEnd(c) >= day);
  const slots = [...new Set(onDay.flatMap((c) => c.slots))].sort();
  const stats = courses.map((c) => courseStats(c, now));
  const due = stats.reduce((s, x) => s + x.due, 0);
  const given = stats.reduce((s, x) => s + x.given, 0);
  const rate = due ? Math.round((given / due) * 100) : null;
  const overdue = stats.reduce((s, x) => s + x.overdue, 0);
  const start = courses.map((c) => c.startDate).sort()[0]!;
  const end = courses.map((c) => courseEnd(c)).sort().pop()!;
  const logOf = (c: TreatmentCourse, slot: string) => c.doses.find((d) => d.day === day && d.slot === slot);
  const isDue = (slot: string) => `${day}T${slot === "24:00" ? "23:59" : slot}` <= now;

  const tick = (c: TreatmentCourse, slot: string) => {
    if (!editable || c.status !== "actif" || day > today) return;
    const log = logOf(c, slot);
    if (!home && !log) {
      run(logDose, { courseId: c.id, day, slot, status: "donne", by: "equipe", channel: "sur_place" }, { silent: true });
      return;
    }
    setForm({ status: log?.status ?? "donne", channel: log?.channel && log.channel !== "sur_place" ? log.channel : "appel", note: log?.note ?? "" });
    setTarget({ courseIds: [c.id], slot, label: `${c.label} · ${slot}`, single: true });
  };
  const all = (slot: string) => {
    const ids = onDay.filter((c) => c.status === "actif" && c.slots.includes(slot)).map((c) => c.id);
    if (!home) {
      run(logSlotForAll, { courseIds: ids, day, slot, status: "donne", by: "equipe", channel: "sur_place", onlyMissing: true });
      return;
    }
    setForm({ status: "donne", channel: "appel", note: "" });
    setTarget({ courseIds: ids, slot, label: `toutes les molécules de ${slot}` });
  };
  const save = () => {
    if (!target) return;
    const base = { day, slot: target.slot, status: form.status, by: home ? ("proprietaire" as const) : ("equipe" as const), channel: (home ? form.channel : "sur_place") as DoseLog["channel"], note: form.note };
    const r = target.single ? run(logDose, { ...base, courseId: target.courseIds[0]! }) : run(logSlotForAll, { ...base, courseIds: target.courseIds });
    if (r.ok) setTarget(null);
  };

  return (
    <article className="cliva-rise rounded-3xl border border-gray-200/70 bg-white p-4 shadow-cliva dark:border-gray-800 dark:bg-white/3">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
            <Link href={`/patients/${first.patientId}`} className="hover:text-brand-600">{patientName(db, first.patientId)}</Link>
            <span className="ms-2 text-sm font-normal text-gray-500">{courses.length} molécule(s)</span>
          </h3>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            {clientName(db, first.clientId)} · {home ? "à domicile" : "en clinique"}
            {first.hospitalizationId && <> · <Link href={`/hospitalisation/${first.hospitalizationId}`} className="text-brand-600 hover:underline dark:text-brand-400">séjour</Link></>}
            {" "}· du {formatDate(start)} au {formatDate(end)} · {userName(db, first.vetId)}
          </p>
        </div>
        <div className="text-end">
          <p className={cn("text-2xl font-semibold tabular-nums", rateTone(rate))}>{rate === null ? "—" : `${rate} %`}</p>
          <p className="text-theme-xs text-gray-500">observance · {given}/{due} prises</p>
        </div>
      </header>
      {overdue > 0 && <p className="mt-2 rounded-lg bg-warning-50 px-3 py-1.5 text-theme-xs text-warning-700 dark:bg-warning-500/10 dark:text-warning-300">{overdue} prise(s) échue(s) sans confirmation.</p>}

      {overview && <DurationGrid courses={courses} now={now} start={start} end={end} day={day} onDay={setDay} />}

      <div className="mt-3 flex items-center justify-between gap-2">
        <div className={cn("flex items-center gap-1", fixedDay && "hidden")}>
          <Button size="xs" variant="outline" onClick={() => setDay(addDay(day, -1))} disabled={day <= start} aria-label="Jour précédent">‹</Button>
          <span className="min-w-28 text-center text-sm font-medium text-gray-800 dark:text-white/90">{day === today ? "Aujourd'hui" : formatDate(day)}</span>
          <Button size="xs" variant="outline" onClick={() => setDay(addDay(day, 1))} disabled={day >= end || day >= today} aria-label="Jour suivant">›</Button>
        </div>
        {fixedDay && <span className="text-sm font-medium text-gray-800 dark:text-white/90">{day === today ? "Aujourd'hui" : day === addDay(today, -1) ? `Hier · ${formatDate(day)}` : formatDate(day)}</span>}
        <button className="text-theme-xs font-medium text-brand-600 hover:underline dark:text-brand-400" onClick={() => setDetails(!details)}>{details ? "Masquer le détail" : "Détail par molécule"}</button>
      </div>

      {onDay.length ? (
        <div className="custom-scrollbar mt-2 overflow-x-auto">
          <table className="w-full border-separate border-spacing-y-1 text-sm">
            <thead>
              <tr>
                <th className="pe-3 text-start text-theme-xs font-medium text-gray-500">Molécule</th>
                {slots.map((s) => (
                  <th key={s} className="px-1 text-center">
                    <span className="block text-theme-xs font-semibold text-gray-700 dark:text-gray-300">{s}</span>
                    {editable && day <= today && (
                      <button onClick={() => all(s)} className="mt-0.5 rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-semibold text-brand-700 hover:bg-brand-100 dark:bg-brand-500/15 dark:text-brand-300" title={`Cocher toutes les molécules de ${s}`}>
                        ✓ Tout
                      </button>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {onDay.map((c) => (
                <tr key={c.id} className="bg-gray-50 dark:bg-white/3">
                  <td className="rounded-s-xl py-2 ps-3 pe-3">
                    <span className="block font-medium text-gray-800 dark:text-white/90">{c.label}</span>
                    <span className="block text-theme-xs text-gray-500">{c.dose} · {c.route}{c.status !== "actif" ? " · arrêté" : ""}</span>
                  </td>
                  {slots.map((s, i) => {
                    const has = c.slots.includes(s);
                    const log = has ? logOf(c, s) : undefined;
                    const dueNow = has && isDue(s);
                    return (
                      <td key={s} className={cn("px-1 py-1.5 text-center", i === slots.length - 1 && "rounded-e-xl")}>
                        {has ? (
                          <button
                            type="button"
                            onClick={() => tick(c, s)}
                            disabled={!editable || c.status !== "actif" || day > today}
                            title={log ? `${log.status === "donne" ? "Donné" : log.status === "refuse" ? "Refusé" : "Manqué"} — ${log.by === "proprietaire" ? "confirmé par le propriétaire" : userName(db, log.userId)} le ${formatDateTime(log.at)}${log.note ? ` · ${log.note}` : ""}` : dueNow ? "À cocher" : "Prévu"}
                            className={cn(
                              "cliva-press mx-auto flex size-9 items-center justify-center rounded-xl text-base font-bold transition-colors",
                              log?.status === "donne" ? (log.by === "proprietaire" ? "bg-tertiary-500 text-white" : "bg-success-500 text-white") : log ? "bg-error-500 text-white" : dueNow ? "bg-warning-100 text-warning-700 ring-1 ring-warning-400 ring-inset dark:bg-warning-500/20 dark:text-warning-300" : "border border-dashed border-gray-300 bg-white text-gray-300 dark:border-gray-700 dark:bg-transparent",
                            )}
                          >
                            {log?.status === "donne" ? "✓" : log ? "✕" : dueNow ? "!" : ""}
                          </button>
                        ) : (
                          <span className="text-gray-300 dark:text-gray-700">—</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-1 text-[11px] text-gray-500">✓ vert : donné par l&apos;équipe · ✓ bleu : confirmé par le propriétaire · ✕ : manqué ou refusé · ! : à cocher · — : pas de prise à cet horaire.</p>
        </div>
      ) : (
        <p className="mt-3 text-sm text-gray-500">Aucune prise prévue ce jour-là.</p>
      )}

      {details && <div className="mt-4 space-y-3">{courses.map((c) => <TreatmentCard key={c.id} c={c} now={now} showPatient={false} />)}</div>}

      <AppModal
        isOpen={!!target}
        onClose={() => setTarget(null)}
        title={home ? `Confirmation du propriétaire — ${target?.label ?? ""}` : `Prise — ${target?.label ?? ""}`}
        footer={
          <>
            <Button size="sm" variant="outline" onClick={() => setTarget(null)}>Annuler</Button>
            <Button size="sm" onClick={save}>Enregistrer</Button>
          </>
        }
      >
        <FormGrid>
          <SelectField label="Prise" value={form.status} onChange={(x) => setForm({ ...form, status: x as DoseLog["status"] })} options={[{ value: "donne", label: "Donnée" }, { value: "manque", label: "Oubliée / manquée" }, { value: "refuse", label: "Refusée par l'animal" }]} />
          {home && <SelectField label="Comment avez-vous eu l'information ?" value={form.channel} onChange={(x) => setForm({ ...form, channel: x })} options={CHANNELS} />}
          <TextAreaField label={form.status === "donne" ? "Note" : "Raison (obligatoire)"} value={form.note} onChange={(x) => setForm({ ...form, note: x })} rows={2} className="sm:col-span-2" />
        </FormGrid>
      </AppModal>
    </article>
  );
}

/**
 * Toute la durée du traitement : une ligne par molécule, une colonne par jour, prises données / prévues.
 * Un clic sur un jour affiche le détail des horaires de ce jour en dessous.
 */
function DurationGrid({ courses, now, start, end, day, onDay }: { courses: TreatmentCourse[]; now: string; start: string; end: string; day: string; onDay: (d: string) => void }) {
  const today = now.slice(0, 10);
  const days: string[] = [];
  for (let d = start; d <= end && days.length < 120; d = addDay(d, 1)) days.push(d);
  const cell = (c: TreatmentCourse, d: string) => {
    if (d < c.startDate || d > courseEnd(c)) return null;
    const planned = c.slots.length;
    const logs = c.doses.filter((x) => x.day === d);
    const given = logs.filter((x) => x.status === "donne").length;
    const bad = logs.length - given;
    const due = c.slots.filter((s) => `${d}T${s === "24:00" ? "23:59" : s}` <= now).length;
    const tone = d > today || (due === 0 && !logs.length) ? "future" : given >= planned ? "ok" : bad > 0 || given < due ? (given ? "part" : "ko") : "wait";
    return { planned, given, tone };
  };
  const TONE: Record<string, string> = {
    ok: "bg-success-500 text-white",
    part: "bg-warning-100 text-warning-800 dark:bg-warning-500/25 dark:text-warning-200",
    ko: "bg-error-500 text-white",
    wait: "bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-gray-300",
    future: "border border-dashed border-gray-300 text-gray-400 dark:border-gray-700",
  };
  return (
    <div className="custom-scrollbar mt-3 overflow-x-auto">
      <table className="border-separate border-spacing-1 text-[11px]">
        <thead>
          <tr>
            <th className="sticky start-0 z-10 bg-white pe-2 text-start font-medium text-gray-500 dark:bg-gray-900">Toute la durée</th>
            {days.map((d, i) => (
              <th key={d} className="min-w-10 text-center font-medium">
                <button type="button" onClick={() => onDay(d)} className={cn("w-full rounded-md px-1 py-0.5", d === day ? "bg-brand-500 text-white" : d === today ? "text-brand-700 dark:text-brand-300" : "text-gray-500 hover:bg-gray-100 dark:hover:bg-white/5")} title={formatDate(d)}>
                  <span className="block">J{i + 1}</span>
                  <span className="block font-normal">{d.slice(8, 10)}/{d.slice(5, 7)}</span>
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {courses.map((c) => (
            <tr key={c.id}>
              <td className="sticky start-0 z-10 max-w-40 truncate bg-white pe-2 text-theme-xs font-medium text-gray-800 dark:bg-gray-900 dark:text-white/90">{c.label}</td>
              {days.map((d) => {
                const x = cell(c, d);
                return (
                  <td key={d} className="p-0 text-center">
                    {x ? (
                      <button type="button" onClick={() => onDay(d)} className={cn("h-7 w-full min-w-10 rounded-md font-semibold tabular-nums", TONE[x.tone], d === day && "ring-2 ring-brand-500 ring-offset-1 dark:ring-offset-gray-900")}>
                        {x.tone === "future" ? x.planned : `${x.given}/${x.planned}`}
                      </button>
                    ) : (
                      <span className="text-gray-300 dark:text-gray-700">·</span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-1 text-[11px] text-gray-500">Prises données / prévues par jour · vert : complet · orange : incomplet · rouge : rien de donné · pointillés : à venir. Cliquez un jour pour voir ses horaires.</p>
    </div>
  );
}
