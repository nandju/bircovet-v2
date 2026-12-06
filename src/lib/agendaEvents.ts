/**
 * Agenda partagé et agendas individuels.
 * - Les rendez-vous clients restent visibles par toute l'équipe (l'accueil doit pouvoir les gérer).
 * - Chaque membre peut ajouter ses propres événements et choisir qui les voit :
 *   moi seul, toute l'équipe, certains rôles ou certaines personnes.
 * - Ceux qui n'y ont pas accès voient au plus un créneau « Occupé », sans titre ni détail.
 */
import type { AgendaEvent, AgendaEventKind, AgendaVisibility, DemoDB, RoleId, User } from "./types";
import { baseRole } from "./permissions";

export type EventAccess = "complet" | "occupe" | "aucun";

export const EVENT_KIND_LABEL: Record<AgendaEventKind, string> = {
  perso: "Personnel",
  reunion: "Réunion",
  formation: "Formation",
  tache: "Tâche",
  rappel: "Rappel",
  deplacement: "Déplacement",
};

export const VISIBILITY_LABEL: Record<AgendaVisibility, string> = {
  prive: "Moi seul",
  equipe: "Toute l'équipe",
  roles: "Certains rôles",
  personnes: "Certaines personnes",
};

/** Rôles internes qui partagent l'agenda de la clinique (l'éditeur et le confrère externe n'y ont pas accès). */
export const AGENDA_ROLES: RoleId[] = ["dg", "vet", "assistant", "accueil", "comptable"];

/** Rôles qui voient les rendez-vous clients et les missions (le comptable ne voit que les événements partagés). */
export const seesClinicalAgenda = (u?: Pick<User, "roleId"> | null) => !!u && ["dg", "vet", "assistant", "accueil"].includes(baseRole(u.roleId));

export const isInternal = (u?: Pick<User, "roleId"> | null) => !!u && AGENDA_ROLES.includes(baseRole(u.roleId));

/** Ce qu'un utilisateur voit d'un événement. */
export function eventAccess(ev: AgendaEvent, user?: Pick<User, "id" | "roleId"> | null): EventAccess {
  if (!user) return "aucun";
  if (ev.ownerId === user.id || ev.participantIds.includes(user.id)) return "complet";
  if (!isInternal(user)) return "aucun";
  const allowed =
    ev.visibility === "equipe" ||
    (ev.visibility === "roles" && ((ev.roles ?? []).includes(user.roleId) || (ev.roles ?? []).includes(baseRole(user.roleId)))) ||
    (ev.visibility === "personnes" && (ev.userIds ?? []).includes(user.id));
  if (allowed) return "complet";
  return ev.othersSee === "occupe" ? "occupe" : "aucun";
}

export interface VisibleEvent {
  ev: AgendaEvent;
  access: Exclude<EventAccess, "aucun">;
}

/**
 * Événements à afficher.
 * - `moi` : mes événements et ceux où je suis invité.
 * - `equipe` : tout ce que j'ai le droit de voir, plus les créneaux « Occupé » des autres.
 * `forUserId` filtre sur l'agenda d'une personne (propriétaire ou participant).
 */
export function visibleEvents(db: DemoDB, user: Pick<User, "id" | "roleId"> | null | undefined, scope: "moi" | "equipe", forUserId = ""): VisibleEvent[] {
  const out: VisibleEvent[] = [];
  for (const ev of db.agendaEvents ?? []) {
    const access = eventAccess(ev, user);
    if (access === "aucun") continue;
    if (scope === "moi" && access !== "complet") continue;
    if (scope === "moi" && user && ev.ownerId !== user.id && !ev.participantIds.includes(user.id)) continue;
    if (forUserId && ev.ownerId !== forUserId && !ev.participantIds.includes(forUserId)) continue;
    out.push({ ev, access });
  }
  return out.sort((a, b) => a.ev.start.localeCompare(b.ev.start));
}

/** Résumé lisible de « qui voit » (affiché sur l'événement et dans le formulaire). */
export function describeVisibility(db: DemoDB, ev: Pick<AgendaEvent, "visibility" | "roles" | "userIds" | "othersSee">, roleName: (r: RoleId) => string): string {
  const others = ev.othersSee === "occupe" ? "les autres voient « Occupé »" : "les autres ne voient rien";
  if (ev.visibility === "equipe") return "Visible par toute l'équipe";
  if (ev.visibility === "prive") return `Visible par moi seul (et les invités) · ${others}`;
  if (ev.visibility === "roles") return `Visible par : ${(ev.roles ?? []).map(roleName).join(", ") || "aucun rôle"} · ${others}`;
  const names = (ev.userIds ?? []).map((id) => db.users.find((u) => u.id === id)?.name ?? id);
  return `Visible par : ${names.join(", ") || "personne"} · ${others}`;
}

/** Événements qui rendent une personne indisponible sur un créneau (pour la prise de rendez-vous). */
export function busyEvents(db: DemoDB, userId: string, startMs: number, endMs: number): AgendaEvent[] {
  return (db.agendaEvents ?? []).filter(
    (ev) => ev.blocksAppointments && (ev.ownerId === userId || ev.participantIds.includes(userId)) && new Date(ev.start).getTime() < endMs && startMs < new Date(ev.end).getTime(),
  );
}

export const EVENT_COLORS: Record<AgendaEventKind, string> = {
  perso: "border-theme-purple-300 bg-theme-purple-50 text-theme-purple-900 dark:border-theme-purple-500/40 dark:bg-theme-purple-500/15 dark:text-white",
  reunion: "border-blue-light-300 bg-blue-light-50 text-blue-light-900 dark:border-blue-light-700 dark:bg-blue-light-500/15 dark:text-blue-light-100",
  formation: "border-success-300 bg-success-50 text-success-900 dark:border-success-700 dark:bg-success-500/15 dark:text-success-100",
  tache: "border-warning-300 bg-warning-50 text-warning-900 dark:border-warning-700 dark:bg-warning-500/15 dark:text-warning-100",
  rappel: "border-gray-300 bg-gray-50 text-gray-800 dark:border-gray-600 dark:bg-white/5 dark:text-gray-100",
  deplacement: "border-orange-300 bg-orange-50 text-orange-900 dark:border-orange-700 dark:bg-orange-500/15 dark:text-orange-100",
};
