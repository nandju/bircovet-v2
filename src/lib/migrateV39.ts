/**
 * Schéma v39 : « Reçu par » sur les consultations.
 * Toutes les bases : une consultation saisie par un assistant est reçue par lui ; sinon par le vétérinaire responsable.
 * Démonstration : quelques consultations récentes reçues par les assistants, sous la responsabilité d'un vétérinaire.
 */
import { baseRole } from "./permissions";
import type { DemoDB } from "./types";

export function migrateToV39(db: DemoDB, _now: string, demo = false): DemoDB {
  void _now;
  const role = (id: string) => db.users.find((u) => u.id === id)?.roleId;
  let consultations = db.consultations.map((c) => {
    if (c.seenById) return c;
    const r = role(c.authorId);
    return { ...c, seenById: r && baseRole(r) === "assistant" ? c.authorId : c.vetId };
  });
  if (demo) {
    const assistants = db.users.filter((u) => u.active && u.roleId === "assistant").map((u) => u.id);
    if (assistants.length) {
      const recent = [...consultations].sort((a, b) => b.date.localeCompare(a.date)).filter((c) => c.seenById === c.vetId).slice(0, 12).filter((_, i) => i % 3 === 0);
      const pick = new Map(recent.map((c, i) => [c.id, assistants[i % assistants.length]!]));
      consultations = consultations.map((c) => (pick.has(c.id) ? { ...c, seenById: pick.get(c.id) } : c));
    }
  }
  return { ...db, schemaVersion: 39, consultations };
}
