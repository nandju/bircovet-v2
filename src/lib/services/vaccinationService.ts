/**
 * Vaccins faits au cabinet ou en élevage, saisis une seule fois :
 *  - la dose (ou le flacon) sort du stock, lot par lot, celui qui périme le premier d'abord ;
 *  - le carnet de l'animal (ou l'historique de l'exploitation) est rempli avec le lot et le rappel ;
 *  - la ligne va sur la facture ; rien n'apparaît sur l'ordonnance.
 */
import { lotUsable, pickLotsFEFO } from "../calc";
import { uid } from "../format";
import type { ActionCtx, Consultation, DemoDB, InvoiceLine, VaccineGiven } from "../types";
import { createConsultation, validateConsultation, type ConsultationInput } from "./consultationsService";
import { audit, fail, must, produce, requireRole, today, type Service } from "./core";
import { applyMovement } from "./inventoryService";
import { buildInvoice } from "./invoicesService";
import { markProphyStepDone } from "./prophylaxisService";

const nameOf = (d: DemoDB, productId: string) => {
  const p = d.products.find((x) => x.id === productId);
  return p?.brandName ?? p?.name ?? "Vaccin";
};

/** Doses contenues dans une unité de stock : réglage du produit, sinon « (1000 doses) » dans le nom, sinon 1. */
export function dosesPerUnit(p: { name: string; clinicUse?: { unit: string; perStockUnit: number } } | undefined): number {
  if (!p) return 1;
  const m = p.name.match(/(\d[\d\s.]*)\s*doses?\b/i);
  const fromName = m ? Number(m[1]!.replace(/[\s.]/g, "")) : NaN;
  if (Number.isFinite(fromName) && fromName > 1) return fromName;
  return p.clinicUse && /dose/i.test(p.clinicUse.unit) && p.clinicUse.perStockUnit > 1 ? p.clinicUse.perStockUnit : 1;
}

/** Lots à prendre : le lot choisi, sinon les lots utilisables par date de péremption. */
function allocate(d: DemoDB, ctx: ActionCtx, productId: string, qty: number, lotId: string | undefined, establishmentId: string) {
  const name = nameOf(d, productId);
  if (!(qty > 0)) fail(`${name} : quantité invalide.`);
  if (lotId) {
    const lot = must(d.lots.find((l) => l.id === lotId && l.productId === productId), `${name} : lot introuvable.`);
    if (!lotUsable(lot, today(ctx))) fail(`${name} : le lot ${lot.ref} est périmé ou bloqué.`);
    if (lot.qtyAvailable < qty) fail(`${name} : lot ${lot.ref} insuffisant (${lot.qtyAvailable} disponible(s)).`);
    return [{ lotId: lot.id, qty }];
  }
  const pick = pickLotsFEFO(d, productId, establishmentId, qty, today(ctx));
  if (!pick.ok) fail(`${name} : ${pick.error}`);
  return pick.allocations;
}

/**
 * Accorde les vaccins d'une consultation avec le stock et le carnet :
 * vaccin retiré ou modifié → dose remise en stock et ligne du carnet retirée ; nouveau vaccin → sortie de stock et carnet.
 */
export function syncVaccines(d: DemoDB, ctx: ActionCtx, c: Consultation, before: VaccineGiven[]) {
  const now = c.vaccines ?? [];
  const patient = d.patients.find((p) => p.id === c.patientId);
  const same = (a: VaccineGiven, b: VaccineGiven) => a.productId === b.productId && a.qty === b.qty && (a.lotId ?? "") === (b.lotId ?? "");
  for (const old of before) {
    const cur = now.find((x) => x.id === old.id);
    if (cur && same(cur, old) && old.draws?.length) {
      cur.draws = old.draws;
      cur.vaccinationId = old.vaccinationId;
      const vac = patient?.vaccinations.find((v) => v.id === old.vaccinationId);
      if (vac) vac.nextDue = cur.nextDue || undefined;
      continue;
    }
    for (const dr of old.draws ?? []) applyMovement(d, ctx, { lotId: dr.lotId, type: "correction", qty: dr.qty, ref: { kind: "consultation", id: c.id }, note: `Vaccin retiré de la consultation ${c.code}`, opKey: `vacback-${c.id}-${old.id}-${dr.lotId}-${uid("k")}` });
    if (patient && old.vaccinationId) patient.vaccinations = patient.vaccinations.filter((v) => v.id !== old.vaccinationId);
  }
  for (const it of now) {
    if (it.draws?.length && before.some((o) => o.id === it.id && same(o, it))) continue;
    const name = nameOf(d, it.productId);
    const draws: NonNullable<VaccineGiven["draws"]> = [];
    for (const a of allocate(d, ctx, it.productId, it.qty, it.lotId, c.establishmentId)) {
      const lot = d.lots.find((l) => l.id === a.lotId)!;
      applyMovement(d, ctx, { lotId: a.lotId, type: "administration", qty: -a.qty, ref: { kind: "consultation", id: c.id }, note: `Vaccination — ${patient?.name ?? "animal"} (${c.code})`, opKey: `vac-${c.id}-${it.id}-${a.lotId}-${uid("k")}` });
      draws.push({ lotId: a.lotId, qty: a.qty, lotRef: lot.ref });
    }
    it.draws = draws;
    if (patient) {
      it.vaccinationId = it.vaccinationId && !patient.vaccinations.some((v) => v.id === it.vaccinationId) ? it.vaccinationId : uid("vac");
      patient.vaccinations.unshift({ id: it.vaccinationId, name, date: c.date.slice(0, 10), nextDue: it.nextDue || undefined, authorId: ctx.user.id, lotRef: draws.map((x) => x.lotRef).join(", "), consultationId: c.id, productId: it.productId });
    }
  }
  // Une ligne de facture par vaccin (même identifiant), mise à jour avec le prix ; retirée avec le vaccin.
  const ids = new Set(now.map((x) => x.id));
  const removed = before.filter((o) => !ids.has(o.id)).map((o) => o.id);
  if (removed.length) c.acts = c.acts.filter((a) => !removed.includes(a.id));
  for (const it of now) {
    const line = { id: it.id, label: `Vaccination — ${nameOf(d, it.productId)}`, qty: 1, unitPrice: Math.max(0, Math.round(it.price)) };
    c.acts = c.acts.some((a) => a.id === it.id) ? c.acts.map((a) => (a.id === it.id ? { ...a, label: line.label, unitPrice: line.unitPrice } : a)) : [...c.acts, line];
  }
}

export function checkVaccinesChange(c: Pick<Consultation, "invoiceId" | "vaccines">, next: VaccineGiven[] | undefined, offline?: boolean) {
  if (!next) return;
  const key = (l: VaccineGiven[] | undefined) => JSON.stringify((l ?? []).map((x) => [x.id, x.productId, x.qty, x.lotId ?? "", x.price]));
  if (key(c.vaccines) === key(next)) return;
  if (c.invoiceId) fail("Consultation déjà facturée : les vaccins ne peuvent plus changer.");
  if (offline) fail("Vaccins : la sortie de stock demande d'être en ligne.");
}

export interface QuickVaccinationInput {
  patientId: string;
  vetId: string;
  date: string;
  vaccines: VaccineGiven[];
  /** Examen avant vaccination facturé (0 : non facturé). */
  examPrice: number;
  /** Animal examiné et jugé apte : la fiche est validée tout de suite par le vétérinaire qui saisit. */
  fit: boolean;
  note?: string;
  /** Étape « vaccination » d'un programme de prophylaxie de l'animal, cochée en même temps. */
  planId?: string;
  stepId?: string;
}

/** Vaccination seule (sans consultation détaillée) : une fiche courte est créée, avec les vaccins et l'examen. */
export const quickVaccination: Service<QuickVaccinationInput, string> = (db, ctx, input) => {
  if (!input.vaccines.length) return { ok: false, error: "Ajoutez au moins un vaccin." };
  const pt = db.patients.find((p) => p.id === input.patientId);
  if (!pt) return { ok: false, error: "Animal introuvable." };
  const names = input.vaccines.map((v) => nameOf(db, v.productId)).join(", ");
  const c: ConsultationInput = {
    clientId: pt.ownerId,
    patientId: pt.id,
    date: input.date.length === 10 ? `${input.date}T${ctx.now.slice(11, 19) || "09:00:00"}` : input.date,
    reason: `Vaccination : ${names}`,
    anamnesis: "",
    exam: input.fit ? "Examen avant vaccination : animal apte." : "",
    hypotheses: "",
    diagnosis: input.fit ? "Animal apte à la vaccination" : "",
    complementaryExams: "",
    carePlan: "",
    observations: input.note?.trim() ?? "",
    vetId: input.vetId,
    financialStatus: "non_regle",
    acts: input.examPrice > 0 ? [{ id: uid("act"), label: "Examen avant vaccination", qty: 1, unitPrice: Math.round(input.examPrice) }] : [],
    vaccines: input.vaccines,
    context: "clinique",
  };
  const r = createConsultation(db, ctx, c);
  if (!r.ok) return r;
  let cur = r.db;
  let msg = `Vaccination enregistrée : ${names}. Stock et carnet mis à jour, ligne prête à facturer.`;
  if (input.planId && input.stepId) {
    const m = produce(cur, (d) => {
      const pl = must(d.prophylaxisPlans?.find((x) => x.id === input.planId && x.patientId === pt.id), "Programme introuvable.");
      const s = must(pl.steps.find((x) => x.id === input.stepId), "Action introuvable.");
      if (s.status === "fait") fail("Cette action du programme est déjà notée comme faite.");
      const given = d.consultations.find((x) => x.id === r.data)?.vaccines?.[0];
      Object.assign(s, { status: "fait", doneDate: input.date.slice(0, 10), doneById: ctx.user.id, logId: given?.vaccinationId, lotRef: given?.draws?.map((x) => x.lotRef).join(", "), product: names });
      if (pl.status === "en_cours" && pl.steps.every((x) => x.status !== "a_faire")) {
        pl.status = "termine";
        pl.closedAt = ctx.now.slice(0, 10);
      }
    });
    if (!m.ok) return m;
    cur = m.db;
  }
  if (input.fit && (ctx.user.roleId === "dg" || ctx.user.id === input.vetId)) {
    const v = validateConsultation(cur, ctx, { id: r.data! });
    if (v.ok) cur = v.db;
  } else msg += " Le vétérinaire responsable validera la fiche.";
  return { ok: true, db: cur, message: msg, data: r.data };
};

export interface FarmVaccinationInput {
  farmId: string;
  lotId?: string;
  species: string;
  count: number;
  productId: string;
  /** Unités de stock ouvertes (flacons). */
  units: number;
  dosesPerUnit: number;
  stockLotId?: string;
  date: string;
  route?: string;
  note?: string;
  /** Étape d'un programme de prophylaxie à cocher en même temps. */
  planId?: string;
  stepId?: string;
  /** Prix par sujet ; facture créée si > 0 et demandé. */
  pricePerHead?: number;
  invoice?: boolean;
  opKey: string;
}

/** Séance de vaccination en élevage : flacons sortis du stock, doses perdues notées, historique et programme à jour, facture. */
export const farmVaccination: Service<FarmVaccinationInput, string> = (db, ctx, input) => {
  let cur = db;
  let logId: string | undefined;
  if (input.planId && input.stepId) {
    const pl = cur.prophylaxisPlans?.find((p) => p.id === input.planId);
    const r = markProphyStepDone(cur, ctx, { planId: input.planId, stepId: input.stepId, date: input.date, note: input.note, product: nameOf(cur, input.productId) });
    if (!r.ok) return r;
    cur = r.db;
    logId = r.db.prophylaxisPlans?.find((p) => p.id === pl?.id)?.steps.find((s) => s.id === input.stepId)?.logId;
  }
  return produce(cur, (d) => {
    requireRole(ctx, ["dg", "vet", "vet_consultant", "assistant"], "séance de vaccination");
    const f = must(d.farms.find((x) => x.id === input.farmId), "Exploitation introuvable.");
    if (!(input.count > 0)) fail("Indiquez le nombre d'animaux vaccinés.");
    if (!(input.units > 0)) fail("Indiquez le nombre de flacons (ou doses) utilisés.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date) || input.date > ctx.now.slice(0, 10)) fail("Date de la séance invalide.");
    const per = Math.max(1, Math.round(input.dosesPerUnit || 1));
    const doses = input.units * per;
    if (doses < input.count) fail(`${input.units} × ${per} doses = ${doses} doses : pas assez pour ${input.count} animaux.`);
    const name = nameOf(d, input.productId);
    const out: { lotId: string; lotRef: string; qty: number }[] = [];
    for (const a of allocate(d, ctx, input.productId, input.units, input.stockLotId, ctx.establishmentId)) {
      const lot = d.lots.find((l) => l.id === a.lotId)!;
      applyMovement(d, ctx, { lotId: a.lotId, type: "administration", qty: -a.qty, ref: { kind: "exploitation", id: f.id }, note: `Vaccination ${f.name} — ${input.count} animaux`, opKey: `${input.opKey}-${a.lotId}` });
      out.push({ lotId: lot.id, lotRef: lot.ref, qty: a.qty });
    }
    const wasted = doses - input.count;
    const lotName = input.lotId ? f.lots.find((l) => l.id === input.lotId)?.name : undefined;
    f.interventions = f.interventions ?? [];
    const detail = `${input.units} ${input.units > 1 ? "unités" : "unité"} de ${per} dose(s), lot ${out.map((x) => x.lotRef).join(", ")}${wasted > 0 ? ` · ${wasted} dose(s) ouverte(s) non utilisée(s)` : ""}`;
    const existing = logId ? f.interventions.find((x) => x.id === logId) : undefined;
    if (existing) {
      existing.productId = input.productId;
      existing.product = name;
      existing.count = input.count;
      existing.stockOut = out;
      existing.wastedDoses = wasted || undefined;
      existing.note = `${existing.note} · ${detail}`;
    } else {
      f.interventions.unshift({ id: uid("fint"), date: input.date, kind: "vaccination", species: input.species, lotId: input.lotId || undefined, count: input.count, product: name, productId: input.productId, note: [input.route, input.note?.trim(), detail].filter(Boolean).join(" · "), byId: ctx.user.id, stockOut: out, wastedDoses: wasted || undefined });
    }
    if (input.planId) {
      const s = d.prophylaxisPlans?.find((p) => p.id === input.planId)?.steps.find((x) => x.id === input.stepId);
      if (s) s.lotRef = out.map((x) => x.lotRef).join(", ");
    }
    let invoiceId: string | undefined;
    if (input.invoice && (input.pricePerHead ?? 0) > 0) {
      const line: InvoiceLine = { id: uid("il"), label: `Vaccination ${name} — ${lotName ?? input.species} (${input.date})`, kind: "service", qty: input.count, unitPrice: Math.round(input.pricePerHead!), discountPct: 0 };
      invoiceId = buildInvoice(d, ctx, { clientId: f.clientId, lines: [line], notes: `Séance de vaccination — ${f.name}`, floorsApproved: true });
    }
    audit(d, ctx, { module: "Stock", action: "Séance de vaccination", target: `${f.name} — ${name}`, newValue: `${input.count} animaux, ${input.units} unité(s) sorties${wasted > 0 ? `, ${wasted} dose(s) perdue(s)` : ""}` });
    return { message: `Séance enregistrée : ${input.count} animaux vaccinés, ${input.units} unité(s) sortie(s) du stock${wasted > 0 ? ` (${wasted} doses non utilisées)` : ""}${invoiceId ? ", facture en brouillon" : ""}.`, data: invoiceId };
  });
};
