/**
 * Google Agenda : rappels (notifications), répétition et formats d'échange.
 * - Lien « Ajouter à Google Agenda » : marche sans serveur, mais Google n'y accepte pas de rappels sur mesure.
 * - Fichier .ics : porte les rappels (VALARM) et la répétition (RRULE) pour les agendas qui les lisent.
 * - Version serveur (MVP) : l'API Google Calendar reçoit les rappels exacts (reminders.overrides).
 * Limites de Google respectées ici : 5 rappels au plus par événement, 4 semaines avant au maximum.
 */
import { clientName, patientName } from "./calc";
import type { AgendaEvent, Appointment, DemoDB, GcalRecurrence, GcalReminder, ProphylaxisPlan, ProphyPlanStep } from "./types";

export const GCAL_MAX_REMINDERS = 5;
export const GCAL_MAX_MINUTES = 40320; // 4 semaines
export const GCAL_TZ = "Africa/Abidjan";

export const UNIT_MIN: Record<GcalReminder["unit"], number> = { minutes: 1, heures: 60, jours: 1440, semaines: 10080 };
export const UNIT_LABEL: Record<GcalReminder["unit"], [string, string]> = { minutes: ["minute", "minutes"], heures: ["heure", "heures"], jours: ["jour", "jours"], semaines: ["semaine", "semaines"] };
export const METHOD_LABEL: Record<GcalReminder["method"], string> = { popup: "Notification", email: "E-mail" };
export const FREQ_LABEL: Record<GcalRecurrence["freq"], [string, string]> = { DAILY: ["jour", "jours"], WEEKLY: ["semaine", "semaines"], MONTHLY: ["mois", "mois"], YEARLY: ["an", "ans"] };

export const DEFAULT_REMINDERS: GcalReminder[] = [
  { amount: 1, unit: "jours", method: "popup" },
  { amount: 1, unit: "heures", method: "popup" },
];

export const PRESETS: GcalReminder[] = [
  { amount: 10, unit: "minutes", method: "popup" },
  { amount: 30, unit: "minutes", method: "popup" },
  { amount: 1, unit: "heures", method: "popup" },
  { amount: 1, unit: "jours", method: "popup" },
  { amount: 2, unit: "jours", method: "email" },
  { amount: 1, unit: "semaines", method: "email" },
];

export interface GcalEvent {
  title: string;
  /** Début et fin en heure locale, AAAA-MM-JJTHH:mm. */
  start: string;
  end: string;
  location?: string;
  description?: string;
}

export const minutesOf = (r: GcalReminder) => Math.round(r.amount * UNIT_MIN[r.unit]);

export function describeReminder(r: GcalReminder): string {
  const [one, many] = UNIT_LABEL[r.unit];
  return `${r.amount} ${r.amount > 1 ? many : one} avant · ${METHOD_LABEL[r.method].toLowerCase()}`;
}

export function describeRecurrence(rec?: GcalRecurrence): string {
  if (!rec) return "Ne se répète pas";
  const [one, many] = FREQ_LABEL[rec.freq];
  const every = rec.interval > 1 ? `Tous les ${rec.interval} ${many}` : rec.freq === "WEEKLY" ? "Chaque semaine" : rec.freq === "MONTHLY" ? "Chaque mois" : rec.freq === "YEARLY" ? "Chaque année" : `Chaque ${one}`;
  return `${every}, ${rec.count} fois`;
}

/** Erreurs à corriger avant l'envoi ; tableau vide = valide. */
export function validateGcal(reminders: GcalReminder[], rec?: GcalRecurrence): string[] {
  const errs: string[] = [];
  if (reminders.length > GCAL_MAX_REMINDERS) errs.push(`Google accepte ${GCAL_MAX_REMINDERS} rappels au plus par événement.`);
  for (const r of reminders) {
    if (!Number.isFinite(r.amount) || r.amount <= 0) errs.push("Chaque rappel doit avoir une durée positive.");
    else if (minutesOf(r) > GCAL_MAX_MINUTES) errs.push(`« ${describeReminder(r)} » : Google n'accepte pas de rappel plus de 4 semaines avant.`);
  }
  const keys = reminders.map((r) => `${minutesOf(r)}|${r.method}`);
  if (new Set(keys).size < keys.length) errs.push("Deux rappels identiques : retirez le doublon.");
  if (rec) {
    if (!Number.isInteger(rec.interval) || rec.interval < 1 || rec.interval > 99) errs.push("L'intervalle de répétition doit être entre 1 et 99.");
    if (!Number.isInteger(rec.count) || rec.count < 2 || rec.count > 100) errs.push("Le nombre de fois doit être entre 2 et 100.");
  }
  return [...new Set(errs)];
}

export const rruleOf = (rec: GcalRecurrence) => `RRULE:FREQ=${rec.freq};${rec.interval > 1 ? `INTERVAL=${rec.interval};` : ""}COUNT=${rec.count}`;

const pad = (n: number) => String(n).padStart(2, "0");
const parse = (s: string) => {
  const [d, t = "00:00"] = s.split("T");
  const [y, m, day] = d.split("-").map(Number);
  const [h, mi] = t.split(":").map(Number);
  return new Date(y, m - 1, day, h, mi);
};
const fmtLocal = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const compact = (s: string) => `${s.replace(/[-:]/g, "").slice(0, 13)}00`;

/** Dates des premières occurrences (aperçu). */
export function occurrences(start: string, rec: GcalRecurrence | undefined, max = 6): string[] {
  if (!rec) return [start];
  const out: string[] = [];
  const base = parse(start);
  for (let i = 0; i < Math.min(rec.count, max); i++) {
    const d = new Date(base);
    const k = i * rec.interval;
    if (rec.freq === "DAILY") d.setDate(d.getDate() + k);
    if (rec.freq === "WEEKLY") d.setDate(d.getDate() + 7 * k);
    if (rec.freq === "MONTHLY") d.setMonth(d.getMonth() + k);
    if (rec.freq === "YEARLY") d.setFullYear(d.getFullYear() + k);
    out.push(fmtLocal(d));
  }
  return out;
}

/** Moment où chaque rappel sonnera pour la première occurrence. */
export const reminderTimes = (start: string, reminders: GcalReminder[]) => reminders.map((r) => ({ r, at: fmtLocal(new Date(parse(start).getTime() - minutesOf(r) * 60000)) })).sort((a, b) => a.at.localeCompare(b.at));

/** Lien « Ajouter à Google Agenda » (sans serveur). Google n'y prend pas les rappels : ils suivent les réglages du compte. */
export function googleTemplateUrl(e: GcalEvent, rec?: GcalRecurrence): string {
  const q = new URLSearchParams({ action: "TEMPLATE", text: e.title, dates: `${compact(e.start)}/${compact(e.end)}`, ctz: GCAL_TZ });
  if (e.description) q.set("details", e.description);
  if (e.location) q.set("location", e.location);
  if (rec) q.set("recur", rruleOf(rec));
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}

const icsText = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** Un VEVENT complet (dates, titre, rappels VALARM, répétition RRULE). */
function veventLines(e: GcalEvent, reminders: GcalReminder[], rec: GcalRecurrence | undefined, uid: string, stamp: string): string[] {
  return [
    "BEGIN:VEVENT",
    `UID:${uid}@cliva`,
    `DTSTAMP:${compact(stamp)}Z`,
    `DTSTART;TZID=${GCAL_TZ}:${compact(e.start)}`,
    `DTEND;TZID=${GCAL_TZ}:${compact(e.end)}`,
    `SUMMARY:${icsText(e.title)}`,
    ...(e.location ? [`LOCATION:${icsText(e.location)}`] : []),
    ...(e.description ? [`DESCRIPTION:${icsText(e.description)}`] : []),
    ...(rec ? [rruleOf(rec)] : []),
    ...reminders.flatMap((r) => ["BEGIN:VALARM", `ACTION:${r.method === "email" ? "EMAIL" : "DISPLAY"}`, `TRIGGER:-PT${minutesOf(r)}M`, `DESCRIPTION:${icsText(e.title)}`, ...(r.method === "email" ? [`SUMMARY:${icsText(e.title)}`] : []), "END:VALARM"]),
    "END:VEVENT",
  ];
}

/** Fichier iCalendar (.ics) avec les rappels et la répétition. */
export function buildIcs(e: GcalEvent, reminders: GcalReminder[], rec: GcalRecurrence | undefined, uid: string, stamp: string): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Cliva//Agenda//FR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    ...veventLines(e, reminders, rec, uid, stamp),
    "END:VCALENDAR",
  ];
  return lines.join("\r\n") + "\r\n";
}

/** Flux iCalendar d'abonnement : plusieurs événements dans un seul calendrier (côté serveur). */
export function buildFeedIcs(name: string, items: { event: GcalEvent; reminders?: GcalReminder[]; recurrence?: GcalRecurrence; uid: string }[], stamp: string): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Cliva//Agenda//FR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${icsText(name)}`,
    `X-WR-TIMEZONE:${GCAL_TZ}`,
    ...items.flatMap((i) => veventLines(i.event, i.reminders ?? [], i.recurrence, i.uid, stamp)),
    "END:VCALENDAR",
  ];
  return lines.join("\r\n") + "\r\n";
}

/** Corps exact envoyé à l'API Google Calendar (events.insert) par la version serveur. */
export function apiPayload(e: GcalEvent, reminders: GcalReminder[], rec?: GcalRecurrence) {
  return {
    summary: e.title,
    ...(e.location ? { location: e.location } : {}),
    ...(e.description ? { description: e.description } : {}),
    start: { dateTime: `${e.start}:00`, timeZone: GCAL_TZ },
    end: { dateTime: `${e.end}:00`, timeZone: GCAL_TZ },
    ...(rec ? { recurrence: [rruleOf(rec)] } : {}),
    reminders: { useDefault: false, overrides: reminders.map((r) => ({ method: r.method, minutes: minutesOf(r) })) },
  };
}

const addMinutes = (s: string, n: number) => fmtLocal(new Date(parse(s).getTime() + n * 60000));

/**
 * Titre et description sans données sensibles : en mode « minimal », pas de diagnostic, pas de nom de client
 * (Google garde les données hors de Côte d'Ivoire).
 */
export function eventFromAppointment(db: DemoDB, a: Appointment, privacy: "minimal" | "detaille" = "minimal"): GcalEvent {
  const est = db.establishments.find((x) => x.id === a.establishmentId);
  const pet = a.patientId ? patientName(db, a.patientId) : "";
  const title = `RDV clinique — ${pet || "client"} (${a.reason})`;
  const desc = [
    privacy === "detaille" ? `Client : ${clientName(db, a.clientId)}` : "",
    `Clinique : ${est?.name ?? ""} · ${est?.phone ?? ""}`,
    "Créé depuis Cliva.",
  ].filter(Boolean);
  const start = a.start.slice(0, 16);
  return { title, start, end: addMinutes(start, a.durationMin || 30), location: est ? `${est.name}, ${est.address}` : undefined, description: desc.join("\n") };
}

/** Action de prophylaxie : événement de 30 minutes à 8 h le jour prévu. */
export function eventFromProphyStep(db: DemoDB, p: ProphylaxisPlan, s: ProphyPlanStep, privacy: "minimal" | "detaille" = "minimal"): GcalEvent {
  const farm = p.farmId ? db.farms.find((f) => f.id === p.farmId) : undefined;
  const who = p.patientId ? patientName(db, p.patientId) : farm?.name ?? p.name;
  const start = `${s.dueDate}T08:00`;
  return {
    title: `Prophylaxie — ${s.label} (${who})`,
    start,
    end: addMinutes(start, 30),
    location: farm ? `${farm.name}${farm.location ? `, ${farm.location}` : ""}` : undefined,
    description: [`Programme ${p.code} : ${p.name}`, s.product ? `Produit : ${s.product}${s.dose ? `, ${s.dose}` : ""}` : "", privacy === "detaille" && s.note ? `Note : ${s.note}` : "", "Créé depuis Cliva."].filter(Boolean).join("\n"),
  };
}

/** Rappel de vaccin d'un animal de compagnie, à 9 h le jour du rappel. */
export function eventFromVaccineRecall(db: DemoDB, patientId: string, vaccine: string, due: string): GcalEvent {
  const start = `${due}T09:00`;
  return { title: `Rappel vaccin ${vaccine} — ${patientName(db, patientId)}`, start, end: addMinutes(start, 30), description: "Rappel de vaccination créé depuis Cliva." };
}

/** Événement d'agenda individuel : tel quel dans l'agenda Google de son auteur. */
export function eventFromAgendaEvent(ev: AgendaEvent): GcalEvent {
  return {
    title: ev.title,
    start: ev.start.slice(0, 16),
    end: ev.end.slice(0, 16),
    location: ev.location,
    description: [ev.notes, "Créé depuis Cliva."].filter(Boolean).join("\n"),
  };
}
