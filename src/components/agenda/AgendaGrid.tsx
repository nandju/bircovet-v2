"use client";

import ActivityIcon from "@/components/common/ActivityIcon";
import { useDemo } from "@/context/DemoStoreContext";
import { apptKind, missionKind } from "@/lib/activityKinds";
import { WORLD_DAY_CATS, worldDaysOn, type WorldDay } from "@/lib/worldDays";
import { REMINDER_KINDS, remindersOn, type AgendaReminder } from "@/lib/agendaReminders";
import { apptConsultHref, apptWho, clientName, patientName, userName } from "@/lib/calc";
import { formatTime, isoDay } from "@/lib/format";
import { useEffect, useState } from "react";
import { AGENDA_COLORS, apptCategory, missionCategory, missionsOn } from "@/lib/agendaCategory";
import { Link } from "@/i18n/navigation";
import { RURAL_LABEL, ruralTypeOf } from "@/lib/rural";
import type { AgendaEvent, Appointment, Mission, Unavailability } from "@/lib/types";
import { EVENT_COLORS, EVENT_KIND_LABEL, type VisibleEvent } from "@/lib/agendaEvents";
import { cn } from "@/utils";

const START_H = 7;
const END_H = 20;
/** Hauteur d'une heure : plus grande en vue jour pour lire toute la fiche d'un coup d'œil. */
const WEEK_HOUR_PX = 76;
const DAY_HOUR_PX = 112;
const DAYS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];

/** La couleur dit la catégorie ; le statut se lit au style (barré, pointillé, opacité). */
const STATUS_MOD: Record<string, string> = {
  demande: "border-dashed opacity-80",
  planifie: "",
  confirme: "",
  honore: "opacity-70",
  annule: "!border-gray-200 !bg-gray-50 !text-gray-400 line-through dark:!border-gray-700 dark:!bg-white/3",
  absent: "border-dashed opacity-70",
};
const STATUS_LABEL: Record<string, string> = { demande: "À valider", planifie: "Planifié", confirme: "Confirmé", honore: "Honoré", annule: "Annulé", absent: "Absent" };

const minutes = (iso: string) => {
  const d = new Date(iso);
  return d.getHours() * 60 + d.getMinutes();
};

interface Props {
  days: Date[];
  appointments: Appointment[];
  unavailabilities: Unavailability[];
  conflictIds: Set<string>;
  onSlot: (startIso: string) => void;
  onOpen: (a: Appointment) => void;
  /** Missions et visites terrain (ligne « Terrain » au-dessus de la grille). */
  missions?: Mission[];
  /** Journées mondiales et fêtes (ligne « Journées »). */
  worldDays?: WorldDay[];
  /** Rappels du jour (anniversaires, prophylaxie, vaccins). */
  reminders?: AgendaReminder[];
  onOpenReminder?: (r: AgendaReminder) => void;
  /** Événements des agendas individuels (complets ou « Occupé »). */
  events?: VisibleEvent[];
  onOpenEvent?: (e: AgendaEvent) => void;
}

/** Grille horaire jour / semaine. En vue jour : une colonne par intervenant, fiches détaillées. */
export default function AgendaGrid({ days, appointments, unavailabilities, conflictIds, onSlot, onOpen, missions = [], worldDays = [], events = [], onOpenEvent, reminders = [], onOpenReminder }: Props) {
  const { db, today } = useDemo();
  const hours = Array.from({ length: END_H - START_H }, (_, i) => START_H + i);
  const dayMode = days.length === 1;
  const HOUR_PX = dayMode ? DAY_HOUR_PX : WEEK_HOUR_PX;
  const [nowMin, setNowMin] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => {
      const d = new Date();
      setNowMin(d.getHours() * 60 + d.getMinutes());
    };
    tick();
    const t = setInterval(tick, 60_000);
    return () => clearInterval(t);
  }, []);

  /** Colonnes : un jour par colonne (semaine), ou un intervenant par colonne (jour). */
  const dayKey = isoDay(days[0]!);
  const columns: { key: string; day: string; label: React.ReactNode; userId?: string }[] = dayMode
    ? (() => {
        const dayAppts = appointments.filter((a) => a.start.slice(0, 10) === dayKey);
        const ids = [...new Set([...dayAppts.flatMap(a=>[a.practitionerId,...(a.teamIds??[])]), ...unavailabilities.filter((u) => u.start.slice(0, 10) <= dayKey && u.end.slice(0, 10) >= dayKey).map((u) => u.userId)])];
        const list = ids.length ? ids : [""];
        return list.map((uid) => {
          const n = dayAppts.filter((a) => (a.practitionerId === uid || a.teamIds?.includes(uid)) && a.status !== "annule").length;
          const name = uid ? userName(db, uid) : "Tous les intervenants";
          const initials = name.replace(/^Dr\.?\s+/, "").split(" ").map((x) => x[0]).slice(0, 2).join("").toUpperCase();
          return {
            key: uid || "all",
            day: dayKey,
            userId: uid || undefined,
            label: (
              <span className="flex items-center justify-center gap-2">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-100 text-[11px] font-semibold text-brand-700 dark:bg-brand-500/20 dark:text-brand-300">{initials}</span>
                <span className="min-w-0 text-start">
                  <span className="block truncate text-sm font-semibold text-gray-800 dark:text-white/90">{name}</span>
                  <span className="block text-[11px] text-gray-500">{n} rendez-vous</span>
                </span>
              </span>
            ),
          };
        });
      })()
    : days.map((d) => {
        const k = isoDay(d);
        const isToday = k === today;
        return {
          key: k,
          day: k,
          label: (
            <span className="flex flex-col items-center gap-0.5">
              <span className={cn("text-[11px] font-medium uppercase tracking-wide", isToday ? "text-brand-600 dark:text-brand-400" : "text-gray-500")}>{DAYS[d.getDay()]}</span>
              <span className={cn("flex size-8 items-center justify-center rounded-full text-base font-semibold", isToday ? "bg-brand-500 text-white shadow-theme-xs" : "text-gray-800 dark:text-white/90")}>{d.getDate()}</span>
            </span>
          ),
        };
      });
  const grid = { gridTemplateColumns: `3.75rem repeat(${columns.length}, minmax(${dayMode ? "13rem" : "0"}, 1fr))` };
  const top = (min: number) => ((min - START_H * 60) / 60) * HOUR_PX;

  return (
    <div className="custom-scrollbar overflow-x-auto rounded-2xl border border-gray-200/80 dark:border-gray-800">
      <div className="min-w-full" style={{ minWidth: !dayMode ? 900 : columns.length * 208 + 60 }}>
        <div className="sticky top-0 z-2 grid border-b border-gray-200 bg-white/95 backdrop-blur dark:border-gray-800 dark:bg-gray-900/95" style={grid}>
          <div className="flex items-end justify-end pe-2 pb-2 text-[10px] text-gray-400">{dayMode ? "" : "GMT"}</div>
          {columns.map((c) => (
            <div key={c.key} className={cn("border-s border-gray-100 px-2 py-2.5 dark:border-gray-800", !dayMode && c.day === today && "bg-brand-25 dark:bg-brand-500/5")}>
              {c.label}
            </div>
          ))}
        </div>
        {worldDays.length > 0 && days.some((d) => worldDaysOn(worldDays, isoDay(d)).length) && (
          <div className="grid border-b border-gray-200 dark:border-gray-800" style={dayMode ? { gridTemplateColumns: "3.75rem 1fr" } : grid}>
            <div className="pe-2 pt-2 text-end text-[11px] font-medium text-gray-500">Journées</div>
            {days.map((d) => (
              <div key={isoDay(d)} className={cn("flex flex-wrap gap-1 border-s border-gray-100 p-1 dark:border-gray-800", !dayMode && "flex-col")}>
                {worldDaysOn(worldDays, isoDay(d)).map((w) => (
                  <span key={w.id} title={`${w.title} — idée : ${w.idea}`} className={cn("cliva-fade flex items-center gap-1 truncate rounded-md px-1.5 py-1 text-[11px] leading-tight font-medium", WORLD_DAY_CATS[w.cat].chip)}>
                    <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", WORLD_DAY_CATS[w.cat].dot)} />
                    <span className="truncate">{w.title}</span>
                  </span>
                ))}
              </div>
            ))}
          </div>
        )}
        {reminders.length > 0 && days.some((d) => remindersOn(reminders, isoDay(d)).length) && (
          <div className="grid border-b border-gray-200 dark:border-gray-800" style={dayMode ? { gridTemplateColumns: "3.75rem 1fr" } : grid}>
            <div className="pe-2 pt-2 text-end text-[11px] font-medium text-gray-500">Rappels</div>
            {days.map((d) => (
              <div key={isoDay(d)} className={cn("flex flex-wrap gap-1 border-s border-gray-100 p-1 dark:border-gray-800", !dayMode && "flex-col")}>
                {remindersOn(reminders, isoDay(d)).map((r) => (
                  <button key={r.id} type="button" onClick={() => onOpenReminder?.(r)} title={r.detail} className={cn("cliva-fade flex items-center gap-1 truncate rounded-md px-1.5 py-1 text-start text-[11px] leading-tight font-medium", REMINDER_KINDS[r.kind].chip, r.late && "ring-1 ring-error-400")}>
                    <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", REMINDER_KINDS[r.kind].dot)} />
                    <span className="truncate">{r.kind === "anniversaire" ? "🎂 " : ""}{r.title}</span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        )}
        {missions.length > 0 && days.some((d) => missionsOn(missions, isoDay(d)).length) && (
          <div className="grid border-b border-gray-200 bg-gray-50/60 dark:border-gray-800 dark:bg-white/3" style={dayMode ? { gridTemplateColumns: "3.75rem 1fr" } : grid}>
            <div className="pe-2 pt-2 text-end text-[11px] font-medium text-gray-500">Terrain</div>
            {days.map((d) => (
              <div key={isoDay(d)} className={cn("flex gap-1 border-s border-gray-100 p-1 dark:border-gray-800", dayMode ? "flex-wrap" : "flex-col")}>
                {missionsOn(missions, isoDay(d)).map((m) => (
                  <Link key={m.id} href={`/missions/${m.id}`} className={cn("cliva-rise block truncate rounded-lg border px-2 py-1 text-[11px] font-medium leading-tight", AGENDA_COLORS[missionCategory(m)].block)} title={`${RURAL_LABEL[ruralTypeOf(m)]} ${m.code} — ${m.objective} (${m.location})`}>
                    <span className="flex items-center gap-1 truncate"><ActivityIcon kind={missionKind(m)} className="!text-current" />{RURAL_LABEL[ruralTypeOf(m)]} · {m.location}{dayMode ? ` · ${m.objective}` : ""}</span>
                  </Link>
                ))}
              </div>
            ))}
          </div>
        )}
        <div className="relative grid" style={grid}>
          <div className="bg-white dark:bg-transparent">
            {hours.map((h, i) => (
              <div key={h} className="relative pe-2 text-end" style={{ height: HOUR_PX }}>
                <span className={cn("inline-block text-[11px] font-medium tabular-nums text-gray-400", i > 0 && "-translate-y-2")}>{String(h).padStart(2, "0")}:00</span>
              </div>
            ))}
          </div>
          {columns.map((c) => {
            const key = c.day;
            const inCol = (who: string | undefined) => !dayMode || !c.userId || who === c.userId;
            const dayAppts = appointments.filter((a) => a.start.slice(0, 10) === key && (inCol(a.practitionerId) || a.teamIds?.some(inCol)));
            const dayUna = unavailabilities.filter((u) => u.start.slice(0, 10) <= key && u.end.slice(0, 10) >= key && inCol(u.userId));
            const dayEvents = events.filter(({ ev }) => ev.start.slice(0, 10) <= key && ev.end.slice(0, 10) >= key && (!dayMode || !c.userId || ev.ownerId === c.userId || (ev.participantIds ?? []).includes(c.userId)));
            const isToday = key === today;
            return (
              <div key={c.key} className={cn("relative border-s border-gray-100 dark:border-gray-800", isToday && !dayMode && "bg-brand-25/40 dark:bg-brand-500/3")}>
                {hours.map((h) => (
                  <div key={h} className="border-b border-gray-100 dark:border-gray-800" style={{ height: HOUR_PX }}>
                    {[0, 30].map((m) => (
                      <button
                        key={m}
                        aria-label={`Créer un rendez-vous le ${key} à ${h}:${m || "00"}`}
                        onClick={() => onSlot(`${key}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`)}
                        className={cn("group block h-1/2 w-full text-start transition-colors hover:bg-brand-25 dark:hover:bg-white/3", m === 30 && "border-t border-dashed border-gray-100/80 dark:border-gray-800/60")}
                      >
                        <span className="invisible ps-2 text-[10px] font-medium text-brand-600 group-hover:visible dark:text-brand-400">+ {String(h).padStart(2, "0")}:{m || "00"}</span>
                      </button>
                    ))}
                  </div>
                ))}
                {isToday && nowMin !== null && nowMin >= START_H * 60 && nowMin <= END_H * 60 && (
                  <div aria-hidden className="pointer-events-none absolute inset-x-0 z-3 flex items-center" style={{ top: top(nowMin) }}>
                    <span className="-ms-1 size-2.5 rounded-full bg-error-500" />
                    <span className="h-0.5 flex-1 bg-error-500/80" />
                  </div>
                )}
                {dayUna.map((u) => {
                  const s = u.start.slice(0, 10) < key ? START_H * 60 : minutes(u.start);
                  const e = u.end.slice(0, 10) > key ? END_H * 60 : minutes(u.end);
                  return (
                    <div
                      key={u.id}
                      className="pointer-events-none absolute inset-x-1 rounded-lg border border-dashed border-gray-300 bg-[repeating-linear-gradient(135deg,transparent_0_8px,rgba(148,163,184,.12)_8px_16px)] px-2 py-1.5 text-[11px] text-gray-500 dark:border-gray-700"
                      style={{ top: top(s), height: Math.max(20, ((e - s) / 60) * HOUR_PX) }}
                    >
                      <span className="font-medium">Indisponible</span>
                      {(!dayMode || !c.userId) && <> — {userName(db, u.userId)}</>} · {u.reason}
                    </div>
                  );
                })}
                {dayEvents.map(({ ev, access }, i) => {
                  const s = ev.start.slice(0, 10) < key ? START_H * 60 : minutes(ev.start);
                  const e = ev.end.slice(0, 10) > key ? END_H * 60 : minutes(ev.end);
                  const busy = access === "occupe";
                  return (
                    <button
                      key={ev.id}
                      onClick={() => onOpenEvent?.(ev)}
                      data-event={busy ? "occupe" : "complet"}
                      className={cn(
                        "absolute end-1 z-1 overflow-hidden rounded-lg border px-2 py-1 text-start text-[11px] leading-snug shadow-theme-xs transition hover:z-9 hover:shadow-theme-md",
                        busy ? "border-gray-300 bg-[repeating-linear-gradient(135deg,var(--color-gray-100)_0_6px,var(--color-gray-200)_6px_12px)] text-gray-600 dark:border-gray-700 dark:bg-[repeating-linear-gradient(135deg,rgba(255,255,255,.04)_0_6px,rgba(255,255,255,.08)_6px_12px)] dark:text-gray-400" : EVENT_COLORS[ev.kind],
                      )}
                      style={{ top: top(s) + 1, height: Math.max(22, ((e - s) / 60) * HOUR_PX - 3), width: dayMode ? "38%" : "46%", insetInlineStart: dayMode ? `${60 - (i % 2) * 4}%` : `${52 - (i % 2) * 4}%` }}
                      title={busy ? `Occupé — ${userName(db, ev.ownerId)}` : `${formatTime(ev.start)} ${ev.title} · ${EVENT_KIND_LABEL[ev.kind]}`}
                    >
                      {busy ? (
                        <>
                          <span className="block truncate font-semibold">Occupé</span>
                          <span className="block truncate opacity-80">{userName(db, ev.ownerId)}</span>
                        </>
                      ) : (
                        <>
                          <span className="block truncate font-semibold">{ev.visibility !== "equipe" && <span aria-label="Visibilité restreinte">🔒 </span>}{formatTime(ev.start)} {ev.title}</span>
                          <span className="block truncate opacity-75">{EVENT_KIND_LABEL[ev.kind]} · {userName(db, ev.ownerId)}</span>
                        </>
                      )}
                    </button>
                  );
                })}
                {dayAppts.map((a, i) => {
                  const s = minutes(a.start);
                  const overlapping = dayAppts.filter((b) => b.status !== "annule" && minutes(b.start) < s + a.durationMin && s < minutes(b.start) + b.durationMin);
                  const idx = overlapping.findIndex((b) => b.id === a.id);
                  const width = 100 / Math.max(1, overlapping.length);
                  const h = Math.max(24, (a.durationMin / 60) * HOUR_PX - 3);
                  const cat = AGENDA_COLORS[apptCategory(db, a)];
                  const endMin = s + a.durationMin;
                  const end = `${String(Math.floor(endMin / 60) % 24).padStart(2, "0")}:${String(endMin % 60).padStart(2, "0")}`;
                  return (
                    <button
                      key={a.id}
                      onClick={() => onOpen(a)}
                      className={cn("cliva-rise absolute flex flex-col overflow-hidden rounded-lg border border-s-4 px-2 py-1 text-start leading-snug shadow-theme-xs transition hover:z-9 hover:-translate-y-px hover:shadow-theme-lg", dayMode ? "text-xs" : "text-[11px]", cat.block, STATUS_MOD[a.status], conflictIds.has(a.id) && "ring-2 ring-error-500")}
                      style={{ top: top(s) + 1, height: h, insetInlineStart: `calc(${(idx < 0 ? i : idx) * width}% + 2px)`, width: `calc(${width}% - 4px)` }}
                      title={`${formatTime(a.start)}–${end} ${a.reason} — ${patientName(db, a.patientId)} (${apptWho(db, a)}) · ${userName(db, a.practitionerId)} · ${cat.label} · ${STATUS_LABEL[a.status] ?? a.status}`}
                    >
                      <span className="flex min-w-0 items-center gap-1 font-semibold">
                        <ActivityIcon kind={apptKind(a)} className="shrink-0 !text-current opacity-80" />
                        <span className="tabular-nums">{formatTime(a.start)}</span>
                        <span className="truncate">{patientName(db, a.patientId)}</span>
                      </span>
                      {h >= 34 && <span className="truncate opacity-90">{a.reason}</span>}
                      {h >= 50 && <span className="truncate opacity-70">{apptWho(db, a)}{dayMode || !c.userId ? ` · ${userName(db, a.practitionerId)}` : ""}</span>}
                      {h >= 70 && (
                        <span className="mt-auto flex items-center gap-1.5 text-[10px] opacity-80">
                          <span className="tabular-nums">{formatTime(a.start)}–{end}</span>
                          <span className="rounded-full bg-white/70 px-1.5 py-px font-medium dark:bg-black/20">{STATUS_LABEL[a.status] ?? a.status}</span>
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
