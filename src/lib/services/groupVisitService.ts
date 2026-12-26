/**
 * v110 : visite de plusieurs animaux d'un même client (vaccination ou consultation), saisie une seule fois.
 * Chaque animal garde sa fiche, son carnet et ses sorties de stock. Tout est enregistré, ou rien.
 */
import { uid } from "../format";
import { necError, type Condition } from "../condition";
import { CLINICAL_VALIDATORS, roleIn } from "../permissions";
import type { AdministeredItem, DemoDB, VaccineGiven } from "../types";
import { addVital } from "./patientsService";
import { createConsultation, PREVENTIVE_DIAGNOSES, updateConsultation, validateConsultation, type ConsultationInput } from "./consultationsService";
import { audit, must, produce, type Service } from "./core";
import { clinicRxToBill, createGroupedInvoice } from "./invoicesService";
import { createPrescriptionOrder, rxLineFilled, validatePrescriptionOrder, type OrderLineInput } from "./prescriptionsService";

export type GroupVisitMode = "vaccination" | "consultation";
/** apte : examiné, sans anomalie ; report : non vacciné ce jour, ou anomalie constatée ; vide : pas encore examiné. */
export type GroupAnimalState = "" | "apte" | "report";
/** Soin administré, avec son prochain rappel (vermifuge, antiparasitaire…). */
export type GroupCare = AdministeredItem & { nextDue?: string };
export interface GroupAnimal {
  patientId: string;
  state: GroupAnimalState;
  weightKg?: number;
  temperature?: number;
  note: string;
  vaccines: VaccineGiven[];
  care: GroupCare[];
  /** État corporel (grille de l'espèce) ; `bcs` : note sur 9 du chien et du chat. */
  condition?: Condition;
  bcs?: number;
  diagnosis?: string;
  /** Médicaments à donner à la maison : une ordonnance (brouillon) par animal. */
  rx?: { lines: OrderLineInput[]; note: string };
  /** Prix de l'examen ou de la consultation de cet animal (0 : non facturé). */
  actPrice: number;
}
export interface GroupVisitInput {
  mode: GroupVisitMode;
  clientId: string;
  date: string;
  vetId: string;
  reason: string;
  anamnesis: string;
  carePlan: string;
  followUpDate?: string;
  context?: ConsultationInput["context"];
  animals: GroupAnimal[];
  /** Rendez-vous d'où part la visite. */
  appointmentId?: string;
  /** Préparer une seule facture (brouillon) pour tout le groupe. */
  invoice: boolean;
}
export interface GroupVisitResult { groupId: string; consultations: { id: string; patientId: string }[]; invoiceId?: string }

/** En prévention, un animal reporté ne reçoit rien : ni vaccin, ni soin. */
export const careOf = (mode: GroupVisitMode, a: Pick<GroupAnimal, "state" | "care">) => (mode === "vaccination" && a.state === "report" ? [] : a.care);

/** Ce qui manque avant d'enregistrer (texte), ou rien. */
export function groupVisitProblem(db: DemoDB, v: GroupVisitInput): string | undefined {
  if (!v.clientId) return "Choisissez le client.";
  if (!v.animals.length) return "Cochez au moins un animal.";
  if (new Set(v.animals.map((a) => a.patientId)).size !== v.animals.length) return "Un animal est coché deux fois.";
  if (!v.vetId) return "Choisissez le vétérinaire.";
  if (v.mode === "consultation" && !v.reason.trim()) return "Indiquez le motif.";
  for (const a of v.animals) {
    const p = db.patients.find((x) => x.id === a.patientId);
    if (!p || p.ownerId !== v.clientId || p.archived || p.vitalStatus !== "vivant") return "Un animal coché n'appartient pas à ce client ou n'est plus suivi.";
    if (!a.state) return `${p.name} : indiquez ${v.mode === "vaccination" ? "s'il est apte ou non" : "« Normal » ou « Anomalie »"}.`;
    if (a.state === "report" && !a.note.trim()) return `${p.name} : notez ${v.mode === "vaccination" ? "pourquoi il n'est pas vacciné" : "l'anomalie constatée"}.`;
    if (v.mode === "vaccination" && a.state === "apte" && !a.vaccines.length && !a.care.length) return `${p.name} : choisissez un vaccin ou un soin.`;
    const nec = necError(a.condition, p.species);
    if (nec) return `${p.name} : ${nec}`;
    const rx = (a.rx?.lines ?? []).filter(rxLineFilled);
    const bad = rx.findIndex((l) => !l.dose.trim() || !(l.quantity > 0));
    if (bad >= 0) return `${p.name} : ordonnance, médicament ${bad + 1}, saisissez la dose et la quantité.`;
    if (a.state === "apte" && a.vaccines.some((x) => !(x.qty > 0))) return `${p.name} : quantité de vaccin invalide.`;
    if (careOf(v.mode, a).some((x) => !(x.qty > 0) || !x.route.trim())) return `${p.name} : indiquez la quantité et la voie du soin.`;
    if ([a.actPrice, ...a.vaccines.map((x) => x.price), ...careOf(v.mode, a).map((x) => x.price)].some((n) => !Number.isFinite(n) || n < 0)) return `${p.name} : vérifiez les prix.`;
    if (a.weightKg !== undefined && !(a.weightKg > 0)) return `${p.name} : poids invalide.`;
  }
  return undefined;
}

export const createGroupVisit: Service<GroupVisitInput, GroupVisitResult> = (db, ctx, input) => {
  const problem = groupVisitProblem(db, input);
  if (problem) return { ok: false, error: problem };
  const vaccination = input.mode === "vaccination";
  const date = input.date.length === 10 ? `${input.date}T${ctx.now.slice(11, 19) || "09:00:00"}` : input.date;
  const name = (id: string) => db.patients.find((p) => p.id === id)?.name ?? "Animal";
  const product = (id: string) => { const p = db.products.find((x) => x.id === id); return p?.brandName ?? p?.name ?? "produit"; };
  let cur = db;
  const made: GroupVisitResult["consultations"] = [];
  for (const a of input.animals) {
    const fit = a.state === "apte";
    // Un animal reporté ou malade n'est jamais vacciné, même si un vaccin était choisi pour le groupe.
    const vaccines = fit ? a.vaccines.map((x) => ({ ...x, draws: undefined, vaccinationId: undefined })) : [];
    const care = careOf(input.mode, a).map(({ nextDue: _next, ...x }) => ({ ...x, draws: undefined }));
    const what = [...vaccines, ...care].map((x) => product(x.productId)).join(", ");
    const note = a.note.trim();
    const r = createConsultation(cur, ctx, {
      clientId: input.clientId,
      patientId: a.patientId,
      date,
      reason: vaccination ? (fit ? `${vaccines.length ? "Vaccination" : "Prévention"} : ${what}` : "Prévention reportée") : input.reason.trim(),
      anamnesis: input.anamnesis.trim(),
      exam: vaccination ? (fit ? (vaccines.length ? "Examen avant vaccination : animal apte." : "Examen avant traitement préventif : animal apte.") : `Prévention reportée : ${note}`) : fit ? "Examen général : sans anomalie." : note,
      hypotheses: "",
      diagnosis: a.diagnosis?.trim() || (vaccination && fit ? PREVENTIVE_DIAGNOSES[vaccines.length ? 0 : 1]! : ""),
      complementaryExams: "",
      carePlan: input.carePlan.trim(),
      followUpDate: input.followUpDate || undefined,
      observations: fit ? note : "",
      vetId: input.vetId,
      financialStatus: "non_regle",
      weightKg: a.weightKg,
      temperature: a.temperature,
      condition: a.condition,
      bodyCondition: a.bcs,
      appointmentId: made.length ? undefined : input.appointmentId,
      acts: a.actPrice > 0 ? [{ id: uid("act"), label: vaccination ? (vaccines.length ? "Examen avant vaccination" : "Examen") : "Consultation", qty: 1, unitPrice: Math.round(a.actPrice) }] : [],
      vaccines: vaccines.length ? vaccines : undefined,
      administered: care.length ? care : undefined,
      context: input.context ?? "clinique",
    });
    if (!r.ok) return { ok: false, error: `${name(a.patientId)} : ${r.error} Rien n'a été enregistré.` };
    cur = r.db;
    made.push({ id: r.data!, patientId: a.patientId });
    if (a.weightKg) {
      const w = addVital(cur, ctx, { patientId: a.patientId, vital: { date, weightKg: a.weightKg, temperature: a.temperature, condition: a.condition, bcs: a.bcs } });
      if (!w.ok) return { ok: false, error: `${name(a.patientId)} : ${w.error} Rien n'a été enregistré.` };
      cur = w.db;
    }
    const lines = (a.rx?.lines ?? []).filter(rxLineFilled);
    if (lines.length) {
      const o = createPrescriptionOrder(cur, ctx, { patientId: a.patientId, consultationId: r.data!, vetId: input.vetId, lines, note: a.rx!.note });
      if (!o.ok) return { ok: false, error: `${name(a.patientId)} : ${o.error} Rien n'a été enregistré.` };
      cur = o.db;
    }
  }
  const link = produce(cur, (d) => {
    if (made.length > 1) for (const m of made) must(d.consultations.find((c) => c.id === m.id)).visitGroup = made[0]!.id;
    for (const [i, a] of input.animals.entries()) {
      const c = must(d.consultations.find((x) => x.id === made[i]!.id));
      // Diagnostic écrit par un assistant : une proposition, à confirmer par le vétérinaire.
      if (a.diagnosis?.trim() && !roleIn(ctx.user.roleId, CLINICAL_VALIDATORS)) {
        c.diagnosisProposed = a.diagnosis.trim();
        c.diagnosisProposedById = ctx.user.id;
      }
      // Rappel des soins : une ligne au carnet, reliée au soin de la fiche.
      const pet = must(d.patients.find((p) => p.id === a.patientId));
      for (const x of careOf(input.mode, a))
        if (x.nextDue) pet.vaccinations.unshift({ id: uid("vac"), name: product(x.productId), date: date.slice(0, 10), nextDue: x.nextDue, authorId: ctx.user.id, consultationId: c.id, productId: x.productId, careId: x.id });
    }
    audit(d, ctx, { module: "Consultations", action: vaccination ? "Prévention groupée" : "Consultation groupée", target: d.clients.find((c) => c.id === input.clientId)?.name ?? "", newValue: made.map((m) => name(m.patientId)).join(", ") });
  });
  if (!link.ok) return link;
  cur = link.db;
  // Vaccination d'un animal apte : la fiche est validée si c'est le vétérinaire responsable (ou le DG) qui saisit.
  let waiting = 0;
  if (vaccination)
    for (const [i, a] of input.animals.entries()) {
      if (a.state !== "apte") continue;
      const v = ctx.user.roleId === "dg" || ctx.user.id === input.vetId ? validateConsultation(cur, ctx, { id: made[i]!.id }) : undefined;
      if (v?.ok) cur = v.db;
      else waiting++;
    }
  const data: GroupVisitResult = { groupId: made[0]!.id, consultations: made };
  if (input.invoice) {
    const ids = made.map((m) => m.id).filter((id) => cur.consultations.find((c) => c.id === id)!.acts.length || clinicRxToBill(cur, id).length);
    if (ids.length) {
      const inv = createGroupedInvoice(cur, ctx, { clientId: input.clientId, consultationIds: ids });
      if (!inv.ok) return { ok: false, error: `Facture : ${inv.error} Rien n'a été enregistré.` };
      cur = inv.db;
      data.invoiceId = inv.data;
    }
  }
  const done = input.animals.filter((a) => a.state === "apte" && a.vaccines.length).length;
  return { ok: true, db: cur, data, message: `${made.length > 1 ? `${made.length} fiches enregistrées` : "Fiche enregistrée"}${done ? `, ${done} animal(aux) vacciné(s)` : ""}${data.invoiceId ? ", une seule facture préparée" : ""}.${waiting ? " Le vétérinaire responsable validera les fiches." : ""}` };
};

/** Fiches d'une même visite groupée (ou la fiche seule). */
export const groupConsultations = (db: DemoDB, groupId: string) => db.consultations.filter((c) => c.visitGroup === groupId || c.id === groupId);

/**
 * v112 : terminer la visite depuis un seul écran : diagnostics, puis validation des fiches qui en ont un.
 * Les ordonnances ne sont validées que si on le demande.
 */
export const finishGroupVisit: Service<{ groupId: string; diagnoses: Record<string, string>; validate: boolean; orders: boolean }> = (db, ctx, input) => {
  const list = groupConsultations(db, input.groupId);
  if (!list.length) return { ok: false, error: "Visite introuvable." };
  let cur = db, saved = 0, validated = 0, orders = 0;
  const missing: string[] = [];
  const name = (id: string) => db.patients.find((p) => p.id === id)?.name ?? "Animal";
  for (const c of list) {
    if (c.status === "valide") continue;
    const text = (input.diagnoses[c.id] ?? c.diagnosis).trim();
    if (text !== c.diagnosis) {
      const u = updateConsultation(cur, ctx, { id: c.id, patch: { diagnosis: text } });
      if (!u.ok) return { ok: false, error: `${name(c.patientId)} : ${u.error}` };
      cur = u.db;
      saved++;
    }
    if (!input.validate) continue;
    if (!text) { missing.push(name(c.patientId)); continue; }
    const v = validateConsultation(cur, ctx, { id: c.id });
    if (!v.ok) return { ok: false, error: `${name(c.patientId)} : ${v.error}` };
    cur = v.db;
    validated++;
  }
  if (input.orders)
    for (const id of new Set(cur.prescriptions.filter((r) => list.some((c) => c.id === r.consultationId) && r.orderId && ["brouillon", "a_valider"].includes(r.status)).map((r) => r.orderId!))) {
      const o = validatePrescriptionOrder(cur, ctx, { orderId: id });
      if (!o.ok) return { ok: false, error: `Ordonnance : ${o.error}` };
      cur = o.db;
      orders++;
    }
  const parts = [saved && `${saved} diagnostic(s) enregistré(s)`, validated && `${validated} fiche(s) validée(s)`, orders && `${orders} ordonnance(s) validée(s)`, missing.length && `sans diagnostic : ${missing.join(", ")}`].filter(Boolean);
  if (!saved && !validated && !orders) return { ok: false, error: missing.length ? `Écrivez d'abord le diagnostic : ${missing.join(", ")}.` : "Rien à enregistrer." };
  return { ok: true, db: cur, message: `${parts.join(", ")}.` };
};
