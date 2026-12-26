/**
 * v114 : alertes de l'agenda, calculées sur chaque poste à partir des données de la clinique.
 * - la veille : ce qui est prévu demain ;
 * - le jour même : le programme de la journée ;
 * - à l'approche : chaque rendez-vous, mission ou événement, X minutes avant.
 * Les identifiants sont fixes (même événement, même étape = même alerte) : deux postes ne créent jamais de doublon.
 */
import { seesClinicalAgenda, eventAccess } from "./agendaEvents";
import { agendaReminders } from "./agendaReminders";
import { apptWho, patientName } from "./calc";
import { addDays } from "./format";
import type { AppNotification, DemoDB, ID, Settings, User } from "./types";

export interface AgendaAlertSettings {
  enabled: boolean;
  /** Prévenir la veille, à partir de cette heure. */
  eve: boolean;
  eveHour: number;
  /** Programme du jour à la première ouverture. */
  day: boolean;
  /** Minutes avant chaque événement. */
  minutes: number[];
  /** Toute l'équipe du site, ou seulement les personnes du rendez-vous (et la direction). */
  audience: "equipe" | "concernes";
}
export const AGENDA_ALERT_DEFAULTS: AgendaAlertSettings = { enabled: true, eve: true, eveHour: 16, day: true, minutes: [60, 15], audience: "equipe" };
export const MINUTE_CHOICES = [5, 10, 15, 30, 60, 120];
export const agendaAlertSettings = (s: Pick<Settings, "agendaAlerts">): AgendaAlertSettings => ({ ...AGENDA_ALERT_DEFAULTS, ...s.agendaAlerts });

export const AGENDA_RULE = "agenda";
export const isAgendaAlert = (n: Pick<AppNotification, "rule">) => !!n.rule?.startsWith(AGENDA_RULE);
/** Heure de l'événement portée par l'alerte (« à l'approche » seulement). */
export const agendaAlertStart = (n: Pick<AppNotification, "rule">) => (n.rule?.startsWith("agenda@") ? n.rule.slice(7) : undefined);

export type AgendaAlert = Omit<AppNotification, "date" | "read">;

interface Item {
  key: string;
  start: string;
  what: string;
  where: string;
  link: string;
  to: ID[];
}

const ms = (iso: string) => new Date(iso).getTime();
const hour = (iso: string) => iso.slice(11, 16);
/** Encore une minute de marge après l'heure : au-delà, l'événement a commencé. */
const GRACE = 5 * 60_000;

function itemsOf(db: DemoDB, day: string, audience: AgendaAlertSettings["audience"]): Item[] {
  const staff = db.users.filter((u) => u.active && seesClinicalAgenda(u));
  const oneSite = db.establishments.filter((e) => e.active).length < 2;
  const team = (est: ID, people: (ID | undefined)[]) =>
    staff.filter((u: User) => people.includes(u.id) || u.roleId === "dg" || (audience === "equipe" && (oneSite || u.establishmentId === est))).map((u) => u.id);
  const out: Item[] = [];
  for (const a of db.appointments) {
    if (a.start.slice(0, 10) !== day || !["demande", "planifie", "confirme"].includes(a.status) || a.queueStatus !== "attendu") continue;
    out.push({
      key: `rdv:${a.id}`,
      start: a.start.slice(0, 16),
      what: `${a.patientId ? `${patientName(db, a.patientId)} · ` : ""}${apptWho(db, a)}`,
      where: [a.reason, a.home ? "à domicile" : "", a.status === "demande" ? "à confirmer" : ""].filter(Boolean).join(" · "),
      link: `/agenda?rdv=${encodeURIComponent(a.id)}`,
      to: team(a.establishmentId, [a.practitionerId, ...(a.teamIds ?? [])]),
    });
  }
  for (const m of db.missions) {
    const at = (m.departAt || m.date).slice(0, 16);
    if (at.slice(0, 10) !== day || m.status !== "planifiee") continue;
    out.push({ key: `mission:${m.id}`, start: at, what: `Mission ${m.code} · ${m.objective}`, where: m.location, link: `/missions/${m.id}`, to: team(m.establishmentId, [m.leaderId, ...m.teamIds]) });
  }
  for (const e of db.agendaEvents ?? []) {
    if (e.start.slice(0, 10) !== day) continue;
    const to = db.users.filter((u) => u.active && u.roleId !== "editeur" && u.roleId !== "confrere" && eventAccess(e, u) === "complet").map((u) => u.id);
    out.push({ key: `evt:${e.id}`, start: e.start.slice(0, 16), what: e.title, where: e.location ?? "", link: `/agenda?jour=${day}`, to });
  }
  return out.filter((x) => x.to.length).sort((a, b) => a.start.localeCompare(b.start));
}

const timed = (iso: string) => iso.length >= 16;
const line = (x: Item) => `${timed(x.start) ? `${hour(x.start)} ` : ""}${x.what}`;
const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

/** Programme d'une journée. */
function summaries(db: DemoDB, items: Item[], day: string, today: string, kind: "jour" | "veille", at: number): AgendaAlert[] {
  const out: AgendaAlert[] = [];
  const calls = agendaReminders(db, day, day, today).length;
  for (const u of db.users.filter((x) => x.active && x.roleId !== "editeur" && x.roleId !== "confrere")) {
    // Un programme par personne : chacun ne lit que ce qu'il a le droit de voir, ses propres événements compris.
    const reminders = seesClinicalAgenda(u) ? calls : 0;
    const mine = items.filter((x) => x.to.includes(u.id) && (kind === "veille" || !timed(x.start) || ms(x.start) + GRACE > at));
    if (!mine.length && !(reminders && kind === "jour")) continue;
    const n = [mine.length ? plural(mine.length, "événement", "événements") : "", reminders ? plural(reminders, "rappel client", "rappels clients") : ""].filter(Boolean).join(", ");
    out.push({
      id: `agenda:${kind}:${day}:${u.id}`,
      title: `${kind === "jour" ? "Aujourd'hui" : "Demain"} à l'agenda : ${n}`,
      body: mine.length ? `${mine.slice(0, 4).map(line).join(" ; ")}${mine.length > 4 ? ` … (+${mine.length - 4})` : ""}` : "Vaccins, prophylaxie ou anniversaires à traiter : ouvrez l'agenda.",
      level: "info",
      link: `/agenda?jour=${day}`,
      toUserIds: [u.id],
      push: true,
      rule: `agenda:${kind}`,
    });
  }
  return out;
}

/** Toutes les alertes valables à cet instant (déjà envoyées ou non). */
export function liveAgendaAlerts(db: DemoDB, now: string): AgendaAlert[] {
  const s = agendaAlertSettings(db.settings);
  if (!s.enabled) return [];
  const today = now.slice(0, 10);
  const at = ms(now);
  const items = itemsOf(db, today, s.audience);
  const out: AgendaAlert[] = [];
  if (s.day) out.push(...summaries(db, items, today, today, "jour", at));
  if (s.eve && Number(now.slice(11, 13)) >= s.eveHour) {
    const next = addDays(today, 1);
    out.push(...summaries(db, itemsOf(db, next, s.audience), next, today, "veille", at));
  }
  // À l'approche : une seule alerte par événement, celle de l'étape la plus proche. Vers minuit, on regarde aussi demain.
  const near = [...items, ...itemsOf(db, addDays(today, 1), s.audience)].filter((x) => timed(x.start));
  const steps = [...new Set(s.minutes)].sort((a, b) => a - b);
  for (const x of near) {
    const left = ms(x.start) - at;
    if (left <= -GRACE) continue;
    const step = steps.find((m) => left <= m * 60_000);
    if (step === undefined) continue;
    out.push({
      id: `agenda:${x.key}:${x.start}:${step}`,
      title: `${hour(x.start)} · ${x.what}`,
      body: x.where || "À l'agenda",
      level: step <= 15 || step === steps[0] ? "alerte" : "info",
      link: x.link,
      toUserIds: x.to,
      push: true,
      rule: `agenda@${x.start}`,
    });
  }
  return out;
}

/** Y a-t-il quelque chose à envoyer ou à retirer ? (évite d'enregistrer pour rien toutes les 30 secondes) */
export function agendaDelta(db: DemoDB, now: string): { add: AgendaAlert[]; drop: string[] } {
  const live = liveAgendaAlerts(db, now);
  const ids = new Set(live.map((x) => x.id));
  const sent = db.agendaAlertLog ?? {};
  return {
    add: live.filter((x) => !sent[x.id]),
    drop: db.notifications.filter((n) => isAgendaAlert(n) && !ids.has(n.id)).map((n) => n.id),
  };
}

/** « dans 12 min », « maintenant » : compte à rebours affiché sur le poste. */
export function untilText(start: string, now: number): string {
  const m = Math.round((ms(start) - now) / 60_000);
  if (m <= 0) return "maintenant";
  return m < 60 ? `dans ${m} min` : `dans ${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, "0")}` : ""}`;
}
