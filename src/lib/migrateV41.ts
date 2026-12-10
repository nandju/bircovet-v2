/**
 * Schéma v41 : anniversaires des animaux, médicaments non pris au comptoir, continuité des consultations,
 * registre des comptes rendus, origine détaillée des clients.
 * Toutes les bases : rien à convertir (champs facultatifs, listes vides).
 * Démonstration : quelques animaux avec l'accord « anniversaire » (dont deux dont l'anniversaire tombe dans les jours
 * qui viennent), un compte rendu d'exemple et une ligne d'ordonnance non prise. Tout est fictif.
 */
import type { DemoDB, WrittenReport } from "./types";

const shiftBirthday = (birth: string, today: string, inDays: number) => {
  // Garde l'année de naissance, place le jour et le mois à « aujourd'hui + inDays ».
  const d = new Date(`${today}T12:00:00`);
  d.setDate(d.getDate() + inDays);
  const y = Number(birth.slice(0, 4)) || d.getFullYear() - 3;
  const year = y >= d.getFullYear() ? d.getFullYear() - 2 : y;
  return `${year}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export function migrateToV41(db: DemoDB, now: string, demo = false): DemoDB {
  const today = now.slice(0, 10);
  let patients = db.patients;
  let prescriptions = db.prescriptions;
  const writtenReports = db.writtenReports ?? [];
  const counters = { ...db.counters };
  if (demo && !patients.some((p) => p.birthdayWish)) {
    const pets = patients.filter((p) => p.vitalStatus === "vivant" && !p.archived && ["Chien", "Chat"].includes(p.species)).slice(0, 5);
    const ids = new Map(pets.map((p, i) => [p.id, i]));
    patients = patients.map((p) => {
      const i = ids.get(p.id);
      if (i === undefined) return p;
      return { ...p, birthdayWish: true, socialConsent: i < 2 ? true : p.socialConsent, birthDate: i < 2 ? shiftBirthday(p.birthDate, today, i === 0 ? 2 : 5) : p.birthDate };
    });
  }
  if (demo && !writtenReports.length) {
    const dg = db.users.find((u) => u.roleId === "dg");
    counters.writtenReport = (counters.writtenReport ?? 0) + 1;
    const r: WrittenReport = {
      id: "cr-demo-1",
      code: `CR-${String(counters.writtenReport).padStart(4, "0")}`,
      type: "externe",
      title: "Rencontre avec un fournisseur d'aliments (exemple)",
      date: today,
      authorId: dg?.id ?? "",
      participants: "Direction, délégué du fournisseur (fictif)",
      body: "Exemple de démonstration : présentation de la gamme, conditions de livraison, échantillons pour la clinique.",
      decisions: "Demander une offre écrite ; comparer avec le fournisseur actuel avant la prochaine commande.",
      url: "https://example.com/cliva-demo/compte-rendu-fournisseur",
      tags: ["fournisseur", "aliment"],
      createdAt: now,
    };
    writtenReports.push(r);
  }
  if (demo && !prescriptions.some((r) => r.counterSkippedAt)) {
    const target = prescriptions.find((r) => (r.status === "validee" || r.status === "partiellement_delivree") && r.quantity > r.deliveries.reduce((s, x) => s + x.qty, 0));
    if (target) prescriptions = prescriptions.map((r) => (r.id === target.id ? { ...r, counterSkippedAt: now, counterSkippedById: db.users.find((u) => u.roleId === "assistant")?.id ?? r.authorId } : r));
  }
  return { ...db, schemaVersion: 41, patients, prescriptions, writtenReports, counters };
}
