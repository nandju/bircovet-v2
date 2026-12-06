/**
 * Schéma v31 : trousses et caisses (stock confié, utilisations déclarées, réapprovisionnements).
 * Base existante : liste vide. Démonstration : la trousse de terrain de l'assistant, avec un historique.
 */
import { addDays } from "./format";
import { lotBlockReason } from "./calc";
import { countKit, recordKitUse, requestRefill, saveKit, serveRefill, supplyKit } from "./services/kitService";
import { createTreatmentPlan, logSlotForAll } from "./services/treatmentsService";
import { FOLLOWUP_TEMPLATES, LEGACY_FOLLOWUP_BODIES } from "./followup";
import { LEGACY_TEMPLATE_BODIES, TEMPLATES } from "./seed/base";
import type { ActionCtx, DemoDB, ServiceResult } from "./types";
import { baseRole } from "./permissions";

/** Messages plus chaleureux : les modèles restés au texte d'origine prennent le nouveau ; les textes personnalisés sont gardés. */
function warmTemplates(db: DemoDB): DemoDB["templates"] {
  const fresh = new Map([...TEMPLATES, ...FOLLOWUP_TEMPLATES].map((t) => [t.id, t.body]));
  const legacy: Record<string, string> = { ...LEGACY_TEMPLATE_BODIES, ...LEGACY_FOLLOWUP_BODIES };
  return db.templates.map((t) => (legacy[t.id] !== undefined && t.body === legacy[t.id] && fresh.has(t.id) ? { ...t, body: fresh.get(t.id)! } : t));
}

export function migrateToV31(db: DemoDB, now: string, demo = false): DemoDB {
  let d: DemoDB = { ...db, schemaVersion: 31, kits: db.kits ?? [], templates: warmTemplates(db) };
  if (!demo) return d;
  const dg = d.users.find((u) => u.roleId === "dg");
  const asst = d.users.find((u) => u.id === "u-asst1") ?? d.users.find((u) => baseRole(u.roleId) === "assistant");
  if (!dg || !asst) return d;
  // Plan de traitement à plusieurs molécules (animal hospitalisé), pour la démonstration.
  const stay = d.hospitalizations.find((h) => h.status === "en_cours");
  if (stay) {
    const yesterday = addDays(now.slice(0, 10), -1);
    const r = createTreatmentPlan(d, { user: dg, establishmentId: stay.establishmentId ?? "est-abj", offline: false, now: `${yesterday}T07:30`, opKey: "mig31-plan" }, {
      patientId: stay.patientId, setting: "hospitalisation", hospitalizationId: stay.id, startDate: yesterday, days: 4, vetId: stay.vetId ?? dg.id, instructions: "Plan de démonstration : trois molécules le matin, une le soir.",
      drugs: [
        { label: "Amoxicilline-acide clavulanique", dose: "12,5 mg/kg", route: "Voie orale", slots: ["08:00", "20:00"] },
        { label: "Méloxicam", dose: "0,1 mg/kg", route: "Sous-cutanée", slots: ["08:00"], days: 3 },
        { label: "Oméprazole", dose: "1 mg/kg", route: "Voie orale", slots: ["08:00"] },
      ],
    });
    if (r.ok) {
      d = r.db;
      const ids = r.data ?? [];
      const c = { user: asst, establishmentId: stay.establishmentId ?? "est-abj", offline: false, now: `${yesterday}T20:10`, opKey: "mig31-log" };
      for (const slot of ["08:00", "20:00"]) {
        const x = logSlotForAll(d, c, { courseIds: ids, day: yesterday, slot, status: "donne", by: "equipe", channel: "sur_place" });
        if (x.ok) d = x.db;
      }
    }
  }
  const est = asst.establishmentId ?? "est-abj";
  const today = now.slice(0, 10);
  const lots = d.lots
    .filter((l) => l.establishmentId === est && l.qtyAvailable >= 6 && !lotBlockReason(l, today))
    .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
  const picked: typeof lots = [];
  for (const l of lots) if (!picked.some((p) => p.productId === l.productId) && picked.length < 3) picked.push(l);
  if (picked.length < 2) return d;
  const at = (daysAgo: number, who = dg): ActionCtx => ({ user: who, establishmentId: est, offline: false, now: `${addDays(today, -daysAgo)}T09:00`, opKey: `mig31-${daysAgo}-${who.id}` });
  const step = <T,>(r: ServiceResult<T>) => {
    if (r.ok) d = r.db;
    return r.ok ? r.data : undefined;
  };
  const kitId = step(saveKit(d, at(40), { name: `Trousse terrain — ${asst.name.split(" ")[0]}`, kind: "trousse", holderId: asst.id, standard: picked.map((l) => ({ productId: l.productId, qty: 3 })), note: "Visites à domicile et fermes." }));
  if (!kitId) return d;
  picked.forEach((l, i) => step(supplyKit(d, at(40), { kitId, lotId: l.id, qty: 3, opKey: `demo-kit-${i}` })));
  const farm = d.farms?.[0];
  const pat = d.patients[0];
  step(recordKitUse(d, at(33, asst), { kitId, productId: picked[0]!.productId, qty: 2, link: farm ? { kind: "exploitation", id: farm.id, label: farm.name } : { kind: "autre", label: "Visite à domicile" } }));
  step(recordKitUse(d, at(30, asst), { kitId, productId: picked[1]!.productId, qty: 1, link: pat ? { kind: "patient", id: pat.id, label: pat.name } : { kind: "autre", label: "Visite à domicile" } }));
  const r1 = step(requestRefill(d, at(29, asst), { kitId, lines: [{ productId: picked[0]!.productId, qty: 2 }, { productId: picked[1]!.productId, qty: 1 }] }));
  if (r1) step(serveRefill(d, at(28), { kitId, requestId: r1, lines: [{ productId: picked[0]!.productId, qty: 2 }, { productId: picked[1]!.productId, qty: 1 }] }));
  step(recordKitUse(d, at(12, asst), { kitId, productId: picked[0]!.productId, qty: 2, link: farm ? { kind: "exploitation", id: farm.id, label: farm.name } : { kind: "autre", label: "Visite à domicile" } }));
  step(countKit(d, at(5, asst), { kitId, counts: [{ productId: picked[1]!.productId, qty: Math.max(0, 3 - 1 - 1) }], note: "Comptage du vendredi" }));
  step(requestRefill(d, at(1, asst), { kitId, lines: [{ productId: picked[0]!.productId, qty: 2 }] }));
  return d;
}
