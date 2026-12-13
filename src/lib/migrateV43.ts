/**
 * Schéma v43 : portées (mère et petits), frais de déplacement remis aux intervenants, primes d'équipe.
 * Toutes les bases reçoivent les conseils d'exemple qui leur manquent (dont « Voyager avec son animal »).
 * Démonstration : une portée de cinq chiots avec trois pesées (poids fictifs).
 */
import { ADVICE_EXAMPLES } from "./advice";
import { addDays, uid } from "./format";
import type { DemoDB, Litter, Patient } from "./types";

export function migrateToV43(db: DemoDB, now: string, demo = false): DemoDB {
  const author = db.users.find((u) => u.roleId === "dg")?.id ?? db.users[0]?.id ?? "";
  const lib = [...(db.adviceTemplates ?? [])];
  const have = new Set(lib.map((a) => a.title.toLowerCase()));
  for (const e of ADVICE_EXAMPLES) if (!have.has(e.title.toLowerCase())) lib.push({ ...e, id: uid("adv"), active: true, authorId: author, updatedAt: now, example: true });
  let patients = db.patients;
  let litters = db.litters ?? [];
  const mother = demo && !litters.length ? db.patients.find((p) => p.species === "Chien" && p.sex === "femelle" && p.vitalStatus === "vivant") : undefined;
  if (mother) {
    const day = now.slice(0, 10);
    const birth = addDays(day, -14);
    const id = "lit-demo-1";
    const marks: [string, Patient["sex"], number[]][] = [
      ["collier rouge", "male", [420, 610, 840]],
      ["collier bleu", "femelle", [390, 570, 790]],
      ["collier vert", "male", [450, 660, 900]],
      ["collier jaune", "femelle", [310, 380, 430]],
      ["collier violet", "male", [400, 590, 820]],
    ];
    const pups: Patient[] = marks.map(([mark, sex, w], i) => ({
      id: `pat-demo-pup-${i + 1}`,
      code: `PAT-P${String(i + 1).padStart(3, "0")}`,
      name: `Chiot ${i + 1} (${mark})`,
      species: mother.species,
      breed: mother.breed,
      sex,
      birthDate: birth,
      birthDateEstimated: false,
      chip: "",
      passport: "",
      insurance: "",
      color: "",
      ownerId: mother.ownerId,
      ownerHistory: [{ clientId: mother.ownerId, from: birth, reason: "Né dans l'élevage du propriétaire" }],
      allergies: [],
      alerts: [],
      vitalStatus: "vivant",
      vitals: w.map((g, k) => ({ id: `vit-demo-pup-${i}-${k}`, date: `${addDays(birth, k * 7)}T09:00:00`, weightKg: g / 1000, authorId: author })),
      vaccinations: [],
      notes: [],
      photos: [],
      exams: [],
      archived: false,
      litterId: id,
      motherId: mother.id,
      mark,
      createdAt: `${birth}T09:00:00`,
    }));
    const litter: Litter = { id, code: "PORT-001", motherId: mother.id, birthDate: birth, stillborn: 1, father: "Inconnu (démonstration)", note: "Portée de démonstration, poids fictifs", status: "en_cours", createdAt: `${birth}T09:00:00`, createdById: author };
    patients = [...pups, ...db.patients];
    litters = [litter];
  }
  // Chez nous, TOUTES les collections v43-v45 existent après migration (vides
  // sur un état réel) : les tables S7 correspondantes existent en base.
  return {
    ...db, schemaVersion: 43, adviceTemplates: lib, patients, litters,
    travelFees: db.travelFees ?? [], bonusProposals: db.bonusProposals ?? [],
    necropsies: db.necropsies ?? [], lexiconTerms: db.lexiconTerms ?? [], monthClosings: db.monthClosings ?? [],
    bonusRules: db.bonusRules ?? { weekendPct: 5, outingPct: 5, overallPct: 0, threshold: 0 },
  };
}
