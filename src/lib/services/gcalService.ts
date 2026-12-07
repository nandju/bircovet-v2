/**
 * Liaison Google Agenda. Ces services gèrent l'ÉTAT (réglages par personne et
 * journal `gcal.sent` des événements à placer dans Google) — identique en démo
 * et en production. En mode connecté, l'API NestJS lit les changements de
 * `gcal.sent` et effectue les vrais appels à l'API Google Calendar (OAuth par
 * utilisateur, jetons chiffrés côté serveur) : rien ne part du navigateur.
 */
import { uid } from "../format";
import { DEFAULT_REMINDERS, validateGcal, type GcalEvent } from "../gcal";
import type { DemoDB, GcalRecurrence, GcalReminder, GcalSettings } from "../types";
import { audit, fail, produce, type Service } from "./core";

export const defaultSettings = (): GcalSettings => ({ connected: false, calendar: "Agenda principal", defaults: DEFAULT_REMINDERS, syncAppointments: true, syncEvents: true, syncProphylaxis: true, syncVaccines: true, privacy: "minimal" });

export const gcalSettingsOf = (db: DemoDB, userId?: string): GcalSettings => (userId && db.gcal?.settings[userId]) || defaultSettings();

export const sentFor = (db: DemoDB, ref: string, userId?: string) => (db.gcal?.sent ?? []).find((e) => e.ref === ref && (!userId || e.userId === userId));

const ensure = (d: DemoDB) => (d.gcal = d.gcal ?? { settings: {}, sent: [] });

export const connectGcal: Service<{ account: string; calendar?: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    const acc = input.account.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(acc)) fail("Saisissez l'adresse du compte Google (ex. nom@gmail.com).");
    const g = ensure(d);
    g.settings[ctx.user.id] = { ...(g.settings[ctx.user.id] ?? defaultSettings()), connected: true, account: acc, calendar: input.calendar?.trim() || "Agenda principal", connectedAt: ctx.now };
    audit(d, ctx, { module: "Agenda", action: "Google Agenda relié", target: acc });
    return { message: "Compte Google relié : aucun accès réel n'est demandé dans la démo." };
  });

export const disconnectGcal: Service<Record<string, never>> = (db, ctx) =>
  produce(db, (d) => {
    const g = ensure(d);
    const s = g.settings[ctx.user.id];
    if (s) g.settings[ctx.user.id] = { ...s, connected: false, account: undefined, connectedAt: undefined };
    return { message: "Google Agenda détaché. Les événements déjà envoyés restent dans Google." };
  });

export const saveGcalSettings: Service<Omit<GcalSettings, "connected" | "account" | "connectedAt">> = (db, ctx, input) =>
  produce(db, (d) => {
    const errs = validateGcal(input.defaults);
    if (errs.length) fail(errs[0]);
    const g = ensure(d);
    g.settings[ctx.user.id] = { ...(g.settings[ctx.user.id] ?? defaultSettings()), ...input };
    return { message: "Réglages Google Agenda enregistrés." };
  });

export interface SendInput {
  ref: string;
  event: GcalEvent;
  reminders: GcalReminder[];
  recurrence?: GcalRecurrence;
}

/** Crée ou met à jour l'entrée à placer dans le Google Agenda de l'utilisateur. */
export const sendToGcal: Service<SendInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    const g = ensure(d);
    const st = g.settings[ctx.user.id];
    if (!st?.connected) fail("Reliez d'abord votre compte Google (Agenda → Google Agenda).");
    if (!input.event.title.trim()) fail("Titre requis.");
    if (!input.event.start || input.event.end <= input.event.start) fail("Horaires invalides.");
    const errs = validateGcal(input.reminders, input.recurrence);
    if (errs.length) fail(errs[0]);
    const existing = g.sent.find((e) => e.ref === input.ref && e.userId === ctx.user.id);
    const data = { title: input.event.title.trim(), start: input.event.start, end: input.event.end, reminders: input.reminders, recurrence: input.recurrence };
    if (existing) {
      Object.assign(existing, data, { updatedAt: ctx.now });
      if (!input.recurrence) delete existing.recurrence;
      return { message: `Événement mis à jour dans « ${st.calendar} » : ${input.reminders.length} rappel(s).`, data: existing.id };
    }
    const id = uid("gce");
    g.sent.unshift({ id, ref: input.ref, userId: ctx.user.id, ...data, googleId: `sim_${id}`, sentAt: ctx.now });
    return { message: `Événement créé dans « ${st.calendar} » : ${input.reminders.length} rappel(s)${input.recurrence ? `, ${input.recurrence.count} fois` : ""}.`, data: id };
  });

/** Envoie plusieurs événements d'un coup (ex. toutes les actions d'un programme de prophylaxie). */
export const sendManyToGcal: Service<{ items: SendInput[] }, number> = (db, ctx, { items }) => {
  let cur = db;
  let n = 0;
  for (const it of items) {
    const r = sendToGcal(cur, ctx, it);
    if (!r.ok) return { ok: false, error: r.error };
    cur = r.db;
    n++;
  }
  return { ok: true, db: cur, data: n, message: `${n} événement(s) envoyé(s) à Google Agenda.` };
};

export const removeFromGcal: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    const g = ensure(d);
    const e = g.sent.find((x) => x.id === id);
    if (!e) fail("Événement introuvable.");
    if (e.userId !== ctx.user.id && ctx.user.roleId !== "dg") fail("Seul l'auteur retire cet événement.");
    g.sent = g.sent.filter((x) => x.id !== id);
    return { message: "Événement retiré de Google Agenda." };
  });
