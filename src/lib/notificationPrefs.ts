/**
 * Notifications : catégories, réglages par personne et destinataires des push.
 * Partagé front (fenêtre + son dans l'application) et API (Web Push) :
 * la même classification et les mêmes droits des deux côtés.
 */
import { visibleTo } from "./notifications";
import { canWith, type ModuleId } from "./permissions";
import type { AppNotification, DemoDB, User } from "./types";

export type NotifCategory = "rdv" | "aval" | "stock" | "prophylaxie" | "taches" | "demandes" | "autres";

export const NOTIF_CATEGORIES: { key: NotifCategory; label: string; desc: string }[] = [
  { key: "rdv", label: "Demandes de rendez-vous", desc: "Demande à valider, acceptée ou refusée." },
  { key: "aval", label: "Avals du directeur", desc: "Aval demandé, décidé ou précisions reçues." },
  { key: "stock", label: "Stock et péremption", desc: "Stock sous le seuil, lots proches de la péremption." },
  { key: "prophylaxie", label: "Prophylaxie du jour", desc: "Étapes de prophylaxie prévues aujourd'hui." },
  { key: "taches", label: "Tâches", desc: "Tâche assignée, à vérifier ou à reprendre." },
  { key: "demandes", label: "Appels, demandes et pré-inscriptions", desc: "Demande reçue d'un collègue, prise en charge, réponse, demande traitée ; nouvelle pré-inscription du portail." },
  { key: "autres", label: "Autres notifications", desc: "Budgets, finances, personnel, modules…" },
];

/** Catégories envoyées en push (application fermée). « autres » reste dans l'application. */
export const PUSH_CATEGORIES: NotifCategory[] = ["rdv", "aval", "stock", "prophylaxie", "taches", "demandes"];

/** Module(s) que le rôle doit pouvoir lire pour recevoir la catégorie (un seul suffit). */
const CATEGORY_MODULES: Record<NotifCategory, ModuleId[]> = {
  rdv: ["agenda"],
  aval: ["dashboard"],
  stock: ["stock"],
  prophylaxie: ["patients", "exploitations"],
  taches: ["dashboard"],
  demandes: [],
  autres: [],
};

export function notificationCategory(n: Pick<AppNotification, "rule" | "link" | "title">): NotifCategory {
  const rule = n.rule ?? "";
  const link = n.link ?? "";
  if (rule === "aval" || rule === "aval_attente" || link.startsWith("/aval")) return "aval";
  if (rule === "stock_bas" || rule === "peremption") return "stock";
  if (rule === "prophylaxie_jour" || link.startsWith("/prophylaxie")) return "prophylaxie";
  if (link.startsWith("/agenda/demandes") || /demande de (rdv|rendez-vous)/i.test(n.title)) return "rdv";
  if (link.startsWith("/equipe/taches")) return "taches";
  if (link.startsWith("/demandes") || link.startsWith("/clients/inscriptions")) return "demandes";
  if (/^stock faible/i.test(n.title)) return "stock";
  return "autres";
}

export interface NotificationPrefs {
  /** Son court à l'arrivée d'une notification dans l'application. */
  sound: boolean;
  /** Volume du son, de 0 à 1. */
  volume: number;
  /** Catégories reçues (fenêtre dans l'application ET push). */
  types: Record<NotifCategory, boolean>;
}

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  sound: true,
  volume: 0.6,
  types: { rdv: true, aval: true, stock: true, prophylaxie: true, taches: true, demandes: true, autres: true },
};

/** Réglages lus d'une source non fiable (base, stockage local, requête) : valeurs bornées. */
export function normalizePrefs(raw: unknown): NotificationPrefs {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<NotificationPrefs>;
  const types = { ...DEFAULT_NOTIFICATION_PREFS.types };
  if (r.types && typeof r.types === "object") {
    for (const k of Object.keys(types) as NotifCategory[]) {
      if (typeof r.types[k] === "boolean") types[k] = r.types[k];
    }
  }
  const volume = typeof r.volume === "number" && Number.isFinite(r.volume) ? Math.min(1, Math.max(0, r.volume)) : DEFAULT_NOTIFICATION_PREFS.volume;
  return { sound: typeof r.sound === "boolean" ? r.sound : DEFAULT_NOTIFICATION_PREFS.sound, volume, types };
}

/** Le rôle a-t-il le droit de recevoir cette catégorie (matrice de l'état) ? */
export function roleMayReceive(db: Pick<DemoDB, "settings">, user: User, category: NotifCategory): boolean {
  const mods = CATEGORY_MODULES[category];
  return !mods.length || mods.some((m) => canWith(db.settings?.permissions, user.roleId, m, "read", db.settings?.subRoles));
}

/** Notifications apparues entre deux états (par identifiant). */
export function newNotifications(before: Pick<DemoDB, "notifications">, after: Pick<DemoDB, "notifications">): AppNotification[] {
  const seen = new Set((before.notifications ?? []).map((n) => n.id));
  return (after.notifications ?? []).filter((n) => !seen.has(n.id));
}

/**
 * Destinataires push d'une notification : utilisateurs actifs qui la voient
 * (personnes/rôles ciblés) ET dont le rôle a le droit d'en lire le module.
 * Les réglages personnels (types) sont appliqués ensuite, par compte.
 */
export function pushRecipients(db: Pick<DemoDB, "users" | "settings">, n: AppNotification): { user: User; category: NotifCategory }[] {
  const category = notificationCategory(n);
  if (!PUSH_CATEGORIES.includes(category)) return [];
  return db.users
    .filter((u) => u.active && visibleTo(n, u) && roleMayReceive(db, u, category))
    .map((user) => ({ user, category }));
}
