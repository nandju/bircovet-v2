/**
 * Qui a fait quoi sur une consultation : le vétérinaire responsable, la personne qui a reçu l'animal
 * (souvent un assistant, sous la responsabilité du vétérinaire), l'auteur de la saisie et le validateur.
 * Sert à savoir à qui poser les questions pour un suivi.
 */
import { baseRole } from "./permissions";
import type { Consultation, DemoDB, RoleId, User } from "./types";

/** Personne qui a reçu l'animal (le responsable si rien n'est précisé). */
export const seenByOf = (c: Pick<Consultation, "seenById" | "vetId">) => c.seenById || c.vetId;

/** Membres pouvant recevoir un animal en consultation : DG, vétérinaires, assistants, techniciens, stagiaires (et leurs sous-rôles). */
const RECEIVERS: RoleId[] = ["dg", "vet", "assistant"];
export const canReceive = (u: Pick<User, "roleId" | "active">) => u.active && (u.roleId === "accueil" || RECEIVERS.includes(baseRole(u.roleId)));

export interface ConsultationTeam {
  responsible?: User;
  seenBy?: User;
  author?: User;
  validator?: User;
  /** La personne qui a reçu l'animal n'est pas le responsable (cas d'un assistant). */
  delegated: boolean;
}

export function consultationTeam(db: Pick<DemoDB, "users">, c: Consultation): ConsultationTeam {
  const u = (id?: string) => (id ? db.users.find((x) => x.id === id) : undefined);
  const seen = seenByOf(c);
  return { responsible: u(c.vetId), seenBy: u(seen), author: u(c.authorId), validator: u(c.validatedById), delegated: seen !== c.vetId };
}

/** Consultations où la personne est impliquée : reçues, sous sa responsabilité ou saisies par elle. */
export const involves = (c: Consultation, userId: string) => seenByOf(c) === userId || c.vetId === userId || c.authorId === userId;

/** Pour un suivi né d'une consultation : « reçu par X » (personne à interroger), vide sinon. */
export function receivedByNote(db: Pick<DemoDB, "users" | "consultations">, plan: { source?: string; sourceId?: string }): string {
  if (plan.source !== "consultation" || !plan.sourceId) return "";
  const c = db.consultations.find((x) => x.id === plan.sourceId);
  const u = c ? db.users.find((x) => x.id === seenByOf(c)) : undefined;
  return u ? `reçu par ${u.name}` : "";
}
