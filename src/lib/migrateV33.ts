/**
 * Schéma v33 : photos de l'examen et conseils dans les consultations, conseils sur les ordonnances,
 * bibliothèque de conseils. Base existante : bibliothèque vide (le DG ou un vétérinaire charge les exemples s'il le souhaite).
 * Démonstration : la bibliothèque reçoit les exemples.
 */
import { ADVICE_EXAMPLES } from "./advice";
import { uid } from "./format";
import type { DemoDB } from "./types";

export function migrateToV33(db: DemoDB, now: string, demo = false): DemoDB {
  const d: DemoDB = { ...db, schemaVersion: 33, adviceTemplates: db.adviceTemplates ?? [] };
  if (!demo || d.adviceTemplates!.length) return d;
  const author = d.users.find((u) => u.roleId === "dg")?.id ?? d.users[0]?.id ?? "";
  d.adviceTemplates = ADVICE_EXAMPLES.map((e) => ({ ...e, id: uid("adv"), active: true, authorId: author, updatedAt: now, example: true }));
  return d;
}
