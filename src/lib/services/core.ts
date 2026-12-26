/**
 * Socle des services simulés.
 * Chaque service est une fonction pure : (db, ctx, input) => ServiceResult.
 * Point d'intégration futur : remplacer l'implémentation par des appels API
 * en conservant les mêmes signatures côté composants.
 */
import { cleanPrefix } from "../docText";
import { can, coreRole, roleLabel, withRoleSettings } from "../permissions";
import { deriveInvoiceStatus, mutationEnd, mutationStart } from "../calc";
import { setUidFactory, uid } from "../format";
import { roleAllows } from "../permissions";
import type { ActionCtx, AppNotification, AuditEntry, DemoDB, RoleId, ServiceResult } from "../types";

export type Service<I, T = undefined> = (db: DemoDB, ctx: ActionCtx, input: I) => ServiceResult<T>;

/**
 * Exécute un service avec des identifiants DÉTERMINISTES dérivés de ctx.opKey :
 * même opKey + même now + même input ⇒ mêmes ids, donc même résultat côté
 * navigateur (exécution optimiste) et côté serveur (exécution de référence).
 * Format : `${prefix}-${opKey court}-${compteur}`.
 */
export function executeService<I, T = undefined>(svc: Service<I, T>, db: DemoDB, ctx: ActionCtx, input: I): ServiceResult<T> {
  const short = ctx.opKey.replace(/[^a-zA-Z0-9]/g, "").slice(0, 10) || "op";
  let counter = 0;
  setUidFactory((prefix) => `${prefix}-${short}-${++counter}`);
  try {
    // Les règles de rôle des services (sous-rôles, droits du DG) lisent les réglages de CET état.
    return withRoleSettings(db.settings, () => svc(db, ctx, input));
  } finally {
    setUidFactory(null);
  }
}

export class ServiceError extends Error {}

/** Exécute une mutation sur une copie profonde de la base. */
export function produce<T = undefined>(
  db: DemoDB,
  fn: (draft: DemoDB) => { message?: string; data?: T } | void,
): ServiceResult<T> {
  const draft = structuredClone(db);
  mutationStart();
  try {
    const out = fn(draft) || {};
    return { ok: true, db: draft, message: out.message, data: out.data };
  } catch (e) {
    if (e instanceof ServiceError) return { ok: false, error: e.message };
    throw e;
  } finally {
    mutationEnd();
  }
}

export function fail(msg: string): never {
  throw new ServiceError(msg);
}

export function must<T>(v: T | undefined | null, msg = "Élément introuvable."): T {
  if (v === undefined || v === null) fail(msg);
  return v as T;
}

/** Contrôle de rôle des services ; les nouveaux rôles passent par la correspondance ROLE_BASE. */
export function requireRole(ctx: ActionCtx, roles: readonly RoleId[], what: string) {
  if (!roleAllows(ctx.user.roleId, roles, what)) fail(`Action réservée (${what}). Profil actuel non autorisé dans la simulation.`);
}

/** Droits de saisie par profil, sans étendre les accès aux stagiaires ou consultants. */
export function billingOperator(ctx: ActionCtx, invoice?: { authorId?: string }, validate = false) {
  const role = ctx.user.roleId;
  const profile = coreRole(role);
  if (profile !== "assistant" && profile !== "accueil") return false;
  if (!can(role, "facturation", "create")) fail("Création de factures non autorisée.");
  if (profile === "assistant") {
    if (invoice && invoice.authorId !== ctx.user.id) fail("Cette facture appartient à un autre utilisateur.");
    if (validate && !can(role, "facturation", "validate")) fail("Validation de facture non autorisée.");
  }
  return true;
}

export function requireOnline(ctx: ActionCtx, what: string) {
  if (ctx.offline) fail(`${what} : indisponible hors ligne (pas de connexion au serveur). Cette action sera possible au retour du réseau.`);
}

export function nextCode(draft: DemoDB, key: string, prefix: string, width = 4): string {
  const n = (draft.counters[key] ?? 0) + 1;
  draft.counters[key] = n;
  return `${cleanPrefix(prefix)}-${String(n).padStart(width, "0")}`;
}

export function audit(draft: DemoDB, ctx: ActionCtx, e: Omit<AuditEntry, "id" | "date" | "userId">) {
  draft.audit.unshift({ id: uid("aud"), date: ctx.now, userId: ctx.user.id, role: roleLabel(ctx.user.roleId), ...e });
  if (draft.audit.length > 3000) draft.audit.length = 3000;
}

export function notify(draft: DemoDB, ctx: ActionCtx, n: Omit<AppNotification, "id" | "date" | "read">) {
  draft.notifications.unshift({ id: uid("ntf"), date: ctx.now, read: false, ...n });
  if (draft.notifications.length > 100) draft.notifications.length = 100;
}

export const today = (ctx: ActionCtx) => ctx.now.slice(0, 10);

/** Recalcule les données dérivées persistées (statuts de paiement…). */
export function refreshDerived(db: DemoDB, todayIso: string): DemoDB {
  let changed = false;
  const invoices = db.invoices.map((inv) => {
    const s = deriveInvoiceStatus(db, inv, todayIso);
    if (s !== inv.status) {
      changed = true;
      return { ...inv, status: s };
    }
    return inv;
  });
  const lots = db.lots.map((l) => {
    if (l.status === "disponible" && l.expiryDate < todayIso) {
      changed = true;
      return { ...l, status: "perime" as const };
    }
    return l;
  });
  return changed ? { ...db, invoices, lots } : db;
}

export const positive = (n: number, label: string) => {
  if (!Number.isFinite(n) || n <= 0) fail(`${label} doit être un nombre strictement positif.`);
};

/**
 * Période clôturée : une opération datée dans un mois clôturé est refusée, sauf pour le DG
 * (son opération reste tracée dans le journal, comme toute opération).
 */
export function checkOpenPeriod(draft: DemoDB, ctx: ActionCtx, date: string | undefined, what: string) {
  const lock = draft.settings.lockedUntil;
  if (!lock || !date) return;
  if (date.slice(0, 10) > lock) return;
  if (ctx.user.roleId === "dg") return;
  fail(`${what} : la période jusqu'au ${lock.split("-").reverse().join("/")} est clôturée. Seul le DG peut y intervenir.`);
}
