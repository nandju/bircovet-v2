import { agendaAlertSettings, agendaDelta, MINUTE_CHOICES, type AgendaAlertSettings } from "../agendaAlerts";
import { ALERT_DEFS, evaluateAlerts, itemsKey, rulesOf, type PendingAlert } from "../alerts";
import type { AppNotification } from "../types";
import { addDays } from "../format";
import type { AlertRule } from "../types";
import { fail, notify, produce, type Service } from "./core";

/** Envoie les alertes du jour qui n'ont pas encore été envoyées. */
/**
 * Vérification des alertes. Une alerte lue ne revient que si de NOUVEAUX éléments apparaissent :
 * - éléments seulement réglés : la notification est mise à jour sans redevenir « non lue » ;
 * - tout réglé : elle disparaît ;
 * - éléments nouveaux : une notification non lue qui dit combien sont nouveaux.
 * Seules les alertes critiques (soins) reviennent, au plus tous les 14 jours, si la situation n'est toujours pas réglée.
 */
export const runAlertScan: Service<Record<string, never>, number> = (db, ctx) =>
  produce(db, (d) => {
    const today = ctx.now.slice(0, 10);
    // Première vérification après la mise à jour : les alertes déjà affichées servent de point de départ (pas de rafale).
    const firstRun = !d.alertSeen;
    const seen = { ...(d.alertSeen ?? {}) };
    const sameAudience = (n: AppNotification, a: PendingAlert) => n.rule === a.notif.rule && JSON.stringify([n.toRoles ?? [], n.toUserIds ?? []]) === JSON.stringify([a.notif.toRoles ?? [], a.notif.toUserIds ?? []]);
    const pending = evaluateAlerts(d, ctx.now);
    const live = new Set(pending.map((a) => a.audience));
    let sent = 0;
    for (const a of pending) {
      const before = seen[a.audience];
      const keys = a.items.flatMap((x) => x.keys);
      // Repères enregistrés par une version plus ancienne : on les remplace sans renvoyer d'alerte.
      const old = !!before && before.v !== 2;
      const fresh = old ? [] : a.items.filter((x) => x.keys.some((k) => !before?.labels.includes(k))).map((x) => x.label);
      const reminder = !!before && !old && a.notif.level === "critique" && !!a.notif.rule?.startsWith("traitement_") && before.at < addDays(today, -14);
      const current = d.notifications.find((n) => sameAudience(n, a));
      if (firstRun && current) {
        Object.assign(current, { title: a.notif.title, body: a.notif.body });
        seen[a.audience] = { labels: keys, at: today, v: 2 };
        continue;
      }
      if (!fresh.length && !reminder) {
        // Rien de nouveau : on met le texte à jour (éléments réglés) sans toucher à « lu ».
        if (current) Object.assign(current, { title: a.notif.title, body: a.notif.body });
        seen[a.audience] = { labels: keys, at: before!.at, v: 2 };
        continue;
      }
      d.notifications = d.notifications.filter((n) => !sameAudience(n, a));
      const title = before && fresh.length && fresh.length < a.items.length ? `${a.notif.title} — ${fresh.length} nouveau${fresh.length > 1 ? "x" : ""}` : a.notif.title;
      const body = before && fresh.length && fresh.length < a.items.length ? `Nouveau : ${fresh.slice(0, 3).join(" ; ")}${fresh.length > 3 ? ` … (+${fresh.length - 3})` : ""}` : a.notif.body;
      notify(d, ctx, { ...a.notif, title, body });
      // Identifiant fixe : deux postes qui vérifient en même temps donnent la même alerte, lue une fois pour toutes.
      d.notifications[0]!.id = `alerte:${a.audience}:${today}:${itemsKey(keys)}`;
      seen[a.audience] = { labels: keys, at: today, v: 2 };
      sent++;
    }
    // Situations réglées : la notification de la règle disparaît.
    for (const k of Object.keys(seen)) {
      if (live.has(k)) continue;
      delete seen[k];
      const [rule, who] = [k.slice(0, k.indexOf(":")), k.slice(k.indexOf(":") + 1)];
      d.notifications = d.notifications.filter((n) => !(n.rule === rule && (who === "roles" ? !(n.toUserIds ?? []).length : (n.toUserIds ?? []).includes(who))));
    }
    d.alertSeen = seen;
    d.alertLog = {};
    return { message: sent ? `${sent} alerte(s) envoyée(s).` : "Aucune nouvelle alerte.", data: sent };
  });

export const saveAlertRules: Service<AlertRule[]> = (db, ctx, rules) =>
  produce(db, (d) => {
    if (ctx.user.roleId !== "dg") fail("Seul le DG paramètre les alertes.");
    for (const r of rules) {
      const def = ALERT_DEFS.find((x) => x.key === r.key);
      if (!def) fail("Règle inconnue.");
      const max = def.unit?.includes("FCFA") ? 100_000_000 : 365;
      if (!(r.threshold >= 0 && r.threshold <= max)) fail(`Seuil entre 0 et ${max.toLocaleString("fr-FR")} pour « ${def.label} ».`);
    }
    // Seules les alertes dont les destinataires changent repartent : les autres, déjà lues, le restent.
    const was = new Map(rulesOf(d).map((r) => [r.key, r]));
    d.settings.alertRules = rules;
    d.alertLog = {};
    for (const r of rules) {
      const o = was.get(r.key);
      if (!o || o.enabled !== r.enabled || o.owner !== r.owner || JSON.stringify([...o.roles].sort()) !== JSON.stringify([...r.roles].sort()))
        for (const k of Object.keys(d.alertSeen ?? {})) if (k.startsWith(`${r.key}:`)) d.alertSeen![k] = { labels: [], at: ctx.now.slice(0, 10), v: 2 };
    }
    return { message: "Réglages des alertes enregistrés." };
  });

export const sendTestNotification: Service<Record<string, never>> = (db, ctx) =>
  produce(db, (d) => {
    notify(d, ctx, { title: "Notification de test", body: "Si vous voyez ce message en dehors de l'onglet, le push fonctionne sur cet appareil.", level: "info", push: true, toUserIds: [ctx.user.id], link: "/administration/alertes" });
    return { message: "Notification de test envoyée." };
  });

/** v114 : envoie les alertes d'agenda dues et retire celles qui ne servent plus (événement passé, reçu, annulé ou déplacé). */
export const runAgendaAlerts: Service<Record<string, never>, number> = (db, ctx) =>
  produce(db, (d) => {
    const { add, drop } = agendaDelta(d, ctx.now);
    const gone = new Set(drop);
    d.notifications = d.notifications.filter((n) => !gone.has(n.id));
    const today = ctx.now.slice(0, 10);
    const log = Object.fromEntries(Object.entries(d.agendaAlertLog ?? {}).filter(([, day]) => day >= addDays(today, -2)));
    for (const a of add) {
      notify(d, ctx, a);
      // Identifiant fixe : deux postes qui préviennent en même temps donnent une seule alerte.
      d.notifications[0]!.id = a.id;
      log[a.id] = today;
    }
    d.agendaAlertLog = log;
    return { message: add.length ? `${add.length} alerte(s) d'agenda.` : "Agenda à jour.", data: add.length };
  });

export const saveAgendaAlerts: Service<AgendaAlertSettings> = (db, ctx, s) =>
  produce(db, (d) => {
    if (ctx.user.roleId !== "dg") fail("Seul le DG règle les alertes de l'agenda.");
    if (!(s.eveHour >= 0 && s.eveHour <= 23)) fail("Heure de la veille : entre 0 et 23.");
    d.settings.agendaAlerts = { ...agendaAlertSettings(d.settings), enabled: s.enabled, eve: s.eve, eveHour: Math.round(s.eveHour), day: s.day, minutes: s.minutes.filter((m) => MINUTE_CHOICES.includes(m)), audience: s.audience === "concernes" ? "concernes" : "equipe" };
    return { message: "Alertes de l'agenda enregistrées." };
  });
