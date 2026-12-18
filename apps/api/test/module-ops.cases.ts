// Une opération typique par module, construite à partir de l'état de
// démonstration (createSeed) — utilisée par state-ops.e2e-spec.ts : chaque
// opération passe par POST /api/ops, puis on vérifie qu'elle a persisté
// (marqueur unique retrouvé dans GET /api/state).
import type { DemoDB } from "@cliva/core";

export interface ModuleOpCase {
  module: string;
  name: string;
  input: unknown;
  /** Compte qui lance l'opération (dg par défaut). */
  as?: "dg" | "assistant";
  /** Persistance vérifiée dans l'état relu (marqueur par défaut). */
  persisted?: (state: DemoDB) => boolean;
  marker?: string;
}

/** Marqueur unique attendu dans l'état après l'opération. */
export const markerOf = (c: ModuleOpCase): string | undefined =>
  c.marker ?? JSON.stringify(c.input).match(/E2E-\w+-\d{4}-\d{2}-\d{2}/)?.[0];

const pick = <T extends object, K extends keyof T>(o: T, keys: K[]): Pick<T, K> =>
  Object.fromEntries(keys.map((k) => [k, o[k]])) as Pick<T, K>;
const omit = <T extends object, K extends keyof T>(o: T, keys: K[]): Omit<T, K> => {
  const out = { ...o };
  for (const k of keys) delete out[k];
  return out;
};
const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};

export function moduleOpCases(db: DemoDB, today: string): ModuleOpCase[] {
  const dg = db.users.find((u) => u.roleId === "dg")!;
  const vet = db.users.find((u) => u.roleId === "vet" && u.active)!;
  const est = dg.establishmentId;
  const M = (m: string) => `E2E-${m}-${today}`;
  const client = db.clients.find((c) => c.status === "actif")!;
  const patient = db.patients.find((p) => p.vitalStatus === "vivant" && !db.hospitalizations.some((h) => h.patientId === p.id && h.status === "en_cours"))!;
  const cage = db.establishments.find((e) => e.id === est)!.cages.find((c) => !db.hospitalizations.some((h) => h.status === "en_cours" && h.cage === c && h.establishmentId === est))!;
  const farm = db.farms[0];
  const consult = db.consultations.find((c) => c.status === "brouillon")!;
  const med = db.products.find((p) => p.status === "actif" && p.category === "medicament")!;
  const product = db.products.find((p) => p.status === "actif" && p.salePrice > 0 && db.lots.some((l) => l.productId === p.id && l.establishmentId === est && l.status === "disponible" && l.qtyAvailable >= 2))!;
  const cash = db.accounts.find((a) => a.type === "caisse" && a.establishmentId === est)!;
  const bank = db.accounts.find((a) => a.type === "banque") ?? cash;
  const expenseCategory = db.expenses.find((e) => !e.confidential)!.category;
  const mission = db.missions[0];
  const supplier = db.suppliers[0];
  const bill = db.bills![0];
  const quoteLine = db.quotes.find((q) => q.lines.length)!.lines[0];
  const project = db.projects![0];
  const equipment = db.equipment![0];
  const adminFile = db.adminFiles![0];
  const protocol = db.protocols![0];
  const tutorial = db.tutorials![0];
  // > 100 Ko : vérifie que la limite de corps JSON de l'API est suffisante.
  const bigText = `${M("documents")}\n${"Ligne de compte rendu E2E. ".repeat(6000)}`;

  return [
    { module: "agenda", name: "agenda.indisponibilite.ajouter", input: { userId: dg.id, start: `${addDays(today, 2)}T08:00`, end: `${addDays(today, 2)}T09:00`, reason: M("agenda") } },
    { module: "clients", name: "clients.note", input: { id: client.id, text: M("clients") } },
    { module: "patients", name: "patients.note", input: { patientId: patient.id, text: M("patients") } },
    { module: "exploitations", name: "exploitations.visite", input: { farmId: farm.id, visit: { date: today, vetId: vet.id, purpose: "Visite E2E", report: M("exploitations") } } },
    { module: "consultations", name: "consultations.modifier", input: { id: consult.id, patch: { reason: M("consultations") } } },
    { module: "prescriptions", name: "ordonnances.creer", input: { patientId: patient.id, vetId: vet.id, lines: [{ productId: med.id, form: "", route: "PO", quantity: 1, dose: "1 cp", frequency: "2 fois par jour", duration: "7 jours", instructions: M("prescriptions") }] } },
    { module: "hospitalisation", name: "hospitalisation.admettre", input: { patientId: patient.id, reason: M("hospitalisation"), cage, vetId: dg.id, consentSigned: false, consentBy: "", dailyRate: 12000 } },
    { module: "missions", name: "missions.creer", input: { ...pick(mission, ["category", "serviceType", "location", "leaderId", "teamIds", "farmIds", "clientIds", "plannedInterventions"]), objective: M("missions"), date: addDays(today, 3), endDate: addDays(today, 3), ruralType: "mission" } },
    { module: "stock", name: "stock.venteComptoir", input: { lines: [{ productId: product.id, qty: 1, unitPrice: product.salePrice, discountPct: 0 }], payment: { method: "especes", accountId: cash.id, amount: product.salePrice }, walkIn: { name: M("stock"), phone: "0101010101" }, opKey: `e2e-cs-${today}` } },
    { module: "stock (rayons v106)", name: "stock.rayons.enregistrer", input: { custom: [{ key: "", group: "Hygiène et soins", label: M("rayons") }], renamed: { humain: { group: "Spécialités humaines", label: "Hors AMM vétérinaire" } }, hidden: ["vac-porc"] }, persisted: (st) => { const c = st.settings.shelves; return !!c && c.custom?.length === 1 && c.custom[0].key.startsWith("cus-") && c.custom[0].group === "Hygiène et soins" && c.custom[0].label === M("rayons") && c.renamed?.humain?.label === "Hors AMM vétérinaire" && c.renamed.humain.group === "Spécialités humaines" && JSON.stringify(c.hidden) === JSON.stringify(["vac-porc"]); } },
    { module: "stock (consignations)", name: "consignations.creer", input: { clientId: client.id, productId: product.id, qty: 1, unitPrice: 1000, note: M("consignations") } },
    { module: "achats", name: "achats.fournisseur.creer", input: { ...omit(supplier, ["id", "code"]), name: M("achats") } },
    { module: "achats (dettes)", name: "dettes.creer", input: { ...pick(bill, ["supplierId", "kind", "date", "dueDate", "amount"]), ref: "E2E", label: M("dettes"), payAsSold: false, notes: "" } },
    { module: "facturation", name: "devis.creer", input: { clientId: client.id, lines: [quoteLine], validDays: 30, notes: M("facturation") } },
    { module: "finances", name: "depenses.creer", input: { accountId: bank.id, category: expenseCategory, label: M("finances"), amount: 1000, date: today } },
    { module: "finances (projets)", name: "projets.enregistrer", input: { ...pick(project, ["description", "budget", "startDate", "endDate", "status", "ownerId", "driveUrl"]), name: M("projets") } },
    { module: "budgets", name: "budgets.enregistrer", input: { title: M("budgets"), period: today.slice(0, 7), lines: [{ id: "bl-e2e", category: "Achats de stock", label: "Ligne E2E", amount: 10000 }], justification: "" } },
    { module: "matériel", name: "materiel.enregistrer", input: { ...omit(equipment, ["id", "code", "createdAt", "updatedAt", "establishmentId"]), name: M("materiel") } },
    { module: "relation client", name: "relation.interaction", input: { clientId: client.id, channel: "appel", summary: M("relation") } },
    { module: "formations", name: "formations.creer", input: { title: M("formations"), description: "", category: "Élevage", durationDays: 1, defaultPrice: 0 } },
    { module: "documents", name: "documents.ajouter", input: { title: M("documents"), category: "administratif", linked: { kind: "client", id: client.id }, fileName: "e2e.txt", mimeType: "text/plain", size: bigText.length, contentText: bigText }, marker: M("documents") },
    { module: "dossiers administratifs", name: "dossiersAdmin.enregistrer", input: { ...omit(adminFile, ["id", "number", "updatedAt"]), name: M("dossiersAdmin") } },
    { module: "protocoles", name: "protocoles.enregistrer", input: { ...pick(protocol, ["category", "subject", "species", "summary", "steps", "materials", "warnings", "links"]), title: M("protocoles") } },
    { module: "équipe", name: "equipe.message", input: { text: M("equipe") } },
    { module: "équipe (tâches)", name: "equipe.tache.confier", input: { title: M("equipeTache"), description: "", assigneeId: vet.id, priority: "normale", dueDate: addDays(today, 5), category: "equipe" } },
    { module: "personnel", name: "personnel.objectif.enregistrer", input: { userId: vet.id, title: M("personnel"), metric: "Relances", target: 10, unit: "relances", period: "T4", dueDate: addDays(today, 30) } },
    { module: "avals du directeur", name: "avals.demander", as: "assistant", input: { refKind: "autre", link: "/aval", title: M("avals"), detail: "Demande E2E", urgency: "normale" } },
    { module: "assistant IA", name: "assistant.demander", input: { prompt: `${M("ia")} signale les anomalies` } },
    { module: "centre d'aide", name: "aide.tutorielVu", input: { id: tutorial.id, seen: true }, persisted: (s) => JSON.stringify(s.tutorials?.find((t) => t.id === tutorial.id)).includes(dg.id) },
  ];
}
