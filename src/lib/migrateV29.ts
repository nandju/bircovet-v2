/**
 * Schéma v29 : usage en clinique des injectables (flacons entamés, tarif de l'injection par espèce).
 * Base existante : rien ne change (chaque clinique règle ses produits). Nouvelle démonstration : trois injectables
 * réglés et quelques injections en consultation pour voir la consommation et la rupture prévue.
 */
import { addDays, uid } from "./format";
import { drawClinical } from "./services/clinicUseService";
import type { ActionCtx, ClinicUse, DemoDB } from "./types";
import { baseRole } from "./permissions";

const USE: Record<string, ClinicUse> = {
  "prd-05": { unit: "ml", perStockUnit: 100, pricing: "injection", defaultPrice: 3000, defaultQty: 1, inUseDays: 28, alertDays: 14, speciesPrices: [{ species: "Chien", price: 5000 }, { species: "Chat", price: 4000 }, { species: "Volaille", price: 2000 }, { species: "Bovin", price: 3000 }] },
  "prd-04": { unit: "ml", perStockUnit: 100, pricing: "unite", defaultPrice: 400, defaultQty: 5, inUseDays: 28, alertDays: 14, speciesPrices: [{ species: "Chien", price: 600 }, { species: "Chat", price: 600 }] },
  "prd-13": { unit: "ml", perStockUnit: 50, pricing: "injection", defaultPrice: 2500, defaultQty: 1, inUseDays: 28, alertDays: 10, speciesPrices: [{ species: "Chien", price: 4000 }, { species: "Bovin", price: 3000 }, { species: "Ovin", price: 1500 }, { species: "Caprin", price: 1500 }] },
};

export function migrateToV29(db: DemoDB, now: string, demo = false): DemoDB {
  let cur: DemoDB = { ...db, schemaVersion: 29 };
  if (!demo) return cur;
  cur = { ...cur, products: cur.products.map((p) => (USE[p.id] && !p.clinicUse ? { ...p, clinicUse: USE[p.id] } : p)) };
  const vet = cur.users.find((u) => u.id === "u-vet1") ?? cur.users.find((u) => baseRole(u.roleId) === "vet");
  const today = now.slice(0, 10);
  if (!vet) return cur;
  const d: DemoDB = structuredClone(cur);
  const est = d.establishments.find((e) => e.id === "est-abj") ?? d.establishments[0];
  const dogs = d.patients.filter((p) => p.species === "Chien" && p.vitalStatus === "vivant");
  const plan = [
    { day: -20, prd: "prd-05", qty: 1 },
    { day: -14, prd: "prd-05", qty: 1 },
    { day: -9, prd: "prd-04", qty: 8 },
    { day: -6, prd: "prd-05", qty: 2 },
    { day: -2, prd: "prd-05", qty: 1 },
  ];
  plan.forEach((x, i) => {
    const pt = dogs[i % Math.max(1, dogs.length)];
    const p = d.products.find((y) => y.id === x.prd);
    if (!pt || !p?.clinicUse) return;
    const ctx: ActionCtx = { user: vet, establishmentId: est.id, offline: false, now: `${addDays(today, x.day)}T10:30`, opKey: `migrateV29.${i}` };
    const id = uid("con");
    const itemId = uid("adm");
    const price = p.clinicUse.pricing === "unite" ? Math.round((p.clinicUse.speciesPrices.find((s) => s.species === pt.species)?.price ?? p.clinicUse.defaultPrice) * x.qty) : (p.clinicUse.speciesPrices.find((s) => s.species === pt.species)?.price ?? p.clinicUse.defaultPrice);
    try {
      const draws = drawClinical(d, ctx, p.id, x.qty, { kind: "consultation", id }, `seed-adm-${i}`);
      d.counters.consultation = (d.counters.consultation ?? 0) + 1;
      d.consultations.unshift({
        id, code: `CONS-${String(d.counters.consultation).padStart(4, "0")}`, establishmentId: est.id, clientId: pt.ownerId, patientId: pt.id, date: ctx.now,
        reason: "Soins de soutien (démonstration)", anamnesis: "", exam: "", hypotheses: "", diagnosis: "Asthénie (démonstration)", complementaryExams: "", carePlan: "", observations: "",
        vetId: vet.id, authorId: vet.id, status: "valide", validatedById: vet.id, validatedAt: ctx.now, financialStatus: "non_regle",
        acts: [{ id: uid("act"), label: "Consultation", qty: 1, unitPrice: 15000 }, { id: itemId, label: `Injection — ${p.name} (${x.qty} ml, IM)`, qty: 1, unitPrice: price }],
        administered: [{ id: itemId, productId: p.id, qty: x.qty, route: "IM", price, draws }],
      });
    } catch {
      /* stock de démonstration insuffisant : on n'ajoute pas cet exemple */
    }
  });
  return d;
}
