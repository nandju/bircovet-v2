/**
 * Schéma v44 : examens des nouveau-nés, couvées suivies en lot, suivi des chaleurs, ordonnances de portée.
 * Toutes les bases reçoivent les conseils d'exemple qui leur manquent (mère qui allaite, chaleurs, couvée, lapereaux).
 * Démonstration : examen de la portée PORT-001 et une femelle suivie (chaleurs, saillie), données fictives.
 */
import { ADVICE_EXAMPLES } from "./advice";
import { addDays, uid } from "./format";
import type { DemoDB } from "./types";

export function migrateToV44(db: DemoDB, now: string, demo = false): DemoDB {
  const author = db.users.find((u) => u.roleId === "dg")?.id ?? db.users[0]?.id ?? "";
  const lib = [...(db.adviceTemplates ?? [])];
  const have = new Set(lib.map((a) => a.title.toLowerCase()));
  for (const e of ADVICE_EXAMPLES) if (!have.has(e.title.toLowerCase())) lib.push({ ...e, id: uid("adv"), active: true, authorId: author, updatedAt: now, example: true });
  let patients = db.patients;
  if (demo) {
    const day = now.slice(0, 10);
    const litter = (db.litters ?? []).find((l) => l.id === "lit-demo-1");
    const motherId = litter?.motherId;
    // Examen fictif de la portée de démonstration, il y a deux jours.
    const exams: Record<string, Record<string, number | string>> = {
      "pat-demo-pup-1": { temperature: 37.8, heartRate: 210, mucous: "roses", suckle: "fort", nursing: "tète bien", vigor: "vigoureux" },
      "pat-demo-pup-2": { temperature: 37.6, heartRate: 205, mucous: "roses", suckle: "fort", nursing: "tète bien", vigor: "vigoureux" },
      "pat-demo-pup-3": { temperature: 37.9, heartRate: 215, mucous: "roses", suckle: "fort", nursing: "tète bien", vigor: "vigoureux" },
      "pat-demo-pup-4": { temperature: 36.4, heartRate: 180, mucous: "pâles", suckle: "faible", nursing: "tète peu", vigor: "faible" },
      "pat-demo-pup-5": { temperature: 37.7, heartRate: 208, mucous: "roses", suckle: "fort", nursing: "tète bien", vigor: "vigoureux" },
    };
    const female = db.patients.find((p) => p.sex === "femelle" && p.vitalStatus === "vivant" && !p.litterId && p.id !== motherId && /chien|chat/i.test(p.species) && !(p.heats ?? []).length);
    patients = db.patients.map((p) => {
      if (litter && exams[p.id] && !(p.youngExams ?? []).length) return { ...p, youngExams: [{ id: `yex-demo-${p.id}`, date: `${addDays(day, -2)}T09:30:00`, litterId: litter.id, values: exams[p.id]!, authorId: author }] };
      if (female && p.id === female.id) {
        const start = addDays(day, -66);
        return { ...p, heats: [{ id: "heat-demo-1", date: start, endDate: addDays(start, 12), signs: ["pertes sanguines", "vulve gonflée", "accepte le mâle"], method: "observation" as const, matings: [{ id: "mat-demo-1", date: addDays(start, 10), kind: "saillie" as const, male: "Mâle du voisin (démonstration)" }], pregnancy: { date: addDays(start, 38), result: "gestante" as const, method: "échographie" }, note: "Données fictives de démonstration", authorId: author, createdAt: `${start}T10:00:00` }] };
      }
      return p;
    });
  }
  return { ...db, schemaVersion: 44, adviceTemplates: lib, patients };
}
