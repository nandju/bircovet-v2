import { settingsOf } from "../followup";
import { startPlanInDraft } from "./followUpService";
import { formatXOF, uid } from "../format";
import { pickLotsFEFO } from "../calc";
import { provisionalLines, stayAccount, type StayItem } from "../stay";
import { patientProfile, tariffPrice } from "../tariffs";
import type { ActionCtx, DemoDB, Hospitalization, LotAllocation } from "../types";
import { audit, fail, must, nextCode, produce, requireRole, today, type Service } from "./core";
import { fmtQty, injectionPrice } from "../clinicUse";
import { drawClinical } from "./clinicUseService";
import { applyMovement } from "./inventoryService";
import { buildInvoice } from "./invoicesService";
import { rxUnitPrice } from "./prescriptionsService";

export interface AdmitInput {
  patientId: string;
  reason: string;
  cage: string;
  vetId: string;
  consentSigned: boolean;
  consentBy: string;
  quoteId?: string;
  dailyRate: number;
  /** Consultation d'origine. */
  consultationId?: string;
  /** v137 : premiers soins de la consultation et lignes d'ordonnance qui passent au compte du séjour. */
  take?: { actIds: string[]; rxIds: string[] };
}

export const admitPatient: Service<AdmitInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet"], "admission");
    const p = must(d.patients.find((x) => x.id === input.patientId));
    if (p.vitalStatus === "decede") fail("Animal décédé.");
    if (d.hospitalizations.some((h) => h.patientId === p.id && h.status === "en_cours")) fail("Ce patient a déjà un séjour en cours.");
    if (!input.cage) fail("Emplacement requis.");
    if (d.hospitalizations.some((h) => h.status === "en_cours" && h.cage === input.cage && h.establishmentId === ctx.establishmentId)) fail("Emplacement déjà occupé.");
    if (!input.reason.trim()) fail("Motif d'admission requis.");
    if (input.consultationId) {
      const c = must(d.consultations.find((x) => x.id === input.consultationId), "Consultation introuvable.");
      if (c.patientId !== p.id) fail("La consultation choisie n'est pas celle de cet animal.");
    }
    const id = uid("hosp");
    const code = nextCode(d, "hospitalization", "HOSP");
    d.hospitalizations.unshift({
      id,
      code,
      consultationId: input.consultationId || undefined,
      patientId: p.id,
      clientId: p.ownerId,
      establishmentId: ctx.establishmentId,
      admittedAt: ctx.now,
      reason: input.reason,
      consent: { signed: input.consentSigned, signedBy: input.consentBy, date: input.consentSigned ? ctx.now : undefined },
      cage: input.cage,
      quoteId: input.quoteId,
      vetId: input.vetId,
      carePlan: [],
      observations: [],
      transmissions: [],
      careActs: [],
      status: "en_cours",
      dailyRate: input.dailyRate,
    });
    if (input.take) takeOver(d, ctx, d.hospitalizations[0]!, input.take);
    audit(d, ctx, { module: "Hospitalisation", action: "Admission", target: `${code} — ${p.name}`, newValue: input.cage });
    return { message: `Admission ${code} enregistrée.`, data: id };
  });

/** Les premiers soins (pas encore facturés) et l'ordonnance de la consultation passent au séjour : jamais payés deux fois. */
function takeOver(d: DemoDB, ctx: ActionCtx, h: Hospitalization, take: { actIds: string[]; rxIds: string[] }) {
  const c = h.consultationId ? d.consultations.find((x) => x.id === h.consultationId) : undefined;
  if (take.actIds.length) {
    if (!c) fail("Choisissez la consultation d'origine.");
    if (c.invoiceId || c.legacy || c.financialStatus === "regle_avance") fail("Les actes de cette consultation sont déjà facturés : ils ne passent pas au séjour.");
    const moved = c.acts.filter((a) => take.actIds.includes(a.id));
    c.acts = c.acts.filter((a) => !take.actIds.includes(a.id));
    c.movedToStay = { stayId: h.id, code: h.code, at: ctx.now, acts: moved };
    for (const a of moved) h.careActs.unshift({ id: uid("ca"), date: ctx.now, authorId: c.vetId, label: a.label, billingLine: { label: a.label, qty: a.qty, unitPrice: a.unitPrice, status: "provisoire" }, opKey: `cons-${c.id}-${a.id}` });
    audit(d, ctx, { module: "Hospitalisation", action: "Premiers soins passés au séjour", target: `${c.code} → ${h.code}`, newValue: moved.map((a) => a.label).join(", ") });
  }
  for (const id of new Set(take.rxIds)) {
    const r = must(d.prescriptions.find((x) => x.id === id), "Ligne d'ordonnance introuvable.");
    if (r.patientId !== h.patientId) fail("Cette ordonnance est celle d'un autre animal.");
    const rest = r.quantity - r.deliveries.reduce((s, x) => s + x.qty, 0);
    if (r.external || !r.productId || r.billedInvoiceId || r.hospitalizationId || ["annulee", "delivree"].includes(r.status) || rest <= 0) fail("Une ligne de l'ordonnance est déjà vendue ou remise.");
    r.hospitalizationId = h.id;
    const p = d.products.find((x) => x.id === r.productId);
    (h.dayItems ??= []).push({ id: uid("sd"), date: today(ctx), kind: "produit", refId: r.productId, label: p?.brandName ?? p?.name ?? "Produit", qty: rest, unitPrice: rxUnitPrice(d, r), rxId: r.id, dose: [r.dose, r.route, r.frequency, r.duration && `pendant ${r.duration}`].filter(Boolean).join(", ") || undefined });
  }
}

const CARERS = ["dg", "vet", "assistant"] as const;
export interface StayItemInput { kind: StayItem["kind"]; refId?: string; label?: string; qty: number; unitPrice?: number; /** Dose tirée du flacon, dans l'unité d'utilisation du produit. */ use?: number; dose?: string }

/** Prix relus ici : celui du tarif pour cet animal, ou le prix de vente du produit. Seul un soin libre a un prix saisi. */
function itemOf(d: DemoDB, h: Hospitalization, x: StayItemInput, date: string): StayItem {
  if (!Number.isSafeInteger(x.qty) || x.qty < 1) fail("Quantité : entrez un nombre entier.");
  const base = { id: uid("sd"), date, qty: x.qty, dose: x.dose?.trim() || undefined };
  if (x.kind === "acte") {
    const t = must((d.tariffs ?? []).find((y) => y.id === x.refId && y.status === "actif"), "Cet acte n'est plus au tarif.");
    return { ...base, kind: "acte", refId: t.id, label: t.name, unitPrice: tariffPrice(t, patientProfile(d, d.patients.find((p) => p.id === h.patientId))).price };
  }
  if (x.kind === "produit") {
    const p = must(d.products.find((y) => y.id === x.refId && y.status === "actif"), "Produit introuvable.");
    if (x.use !== undefined) {
      const cu = p.clinicUse;
      if (!cu) fail(`${p.name} : réglez l'usage en clinique sur la fiche du produit pour donner une dose.`);
      if (!(Number.isFinite(x.use) && x.use > 0)) fail(`${p.name} : écrivez la dose à donner.`);
      const species = d.patients.find((y) => y.id === h.patientId)?.species;
      return { ...base, qty: 1, kind: "produit", refId: p.id, label: `${p.brandName ?? p.name} (${fmtQty(x.use)} ${cu.unit})`, unitPrice: injectionPrice(cu, species, x.use), use: { qty: x.use, unit: cu.unit } };
    }
    return { ...base, kind: "produit", refId: p.id, label: p.brandName ?? p.name, unitPrice: p.salePrice };
  }
  if (!x.label?.trim()) fail("Donnez un nom au soin.");
  if (!Number.isFinite(x.unitPrice) || x.unitPrice! < 0) fail(`Prix de « ${x.label.trim()} » : entrez un montant (0 si gratuit).`);
  return { ...base, kind: "libre", label: x.label.trim(), unitPrice: x.unitPrice! };
}

function carryOut(d: DemoDB, ctx: ActionCtx, h: Hospitalization, it: StayItem) {
  if (it.doneAt) return;
  const id = uid("ca");
  let movementId: string | undefined;
  if (it.kind === "produit" && it.use) {
    const draws = drawClinical(d, { ...ctx, establishmentId: h.establishmentId }, it.refId!, it.use.qty, { kind: "hospitalisation", id: h.id }, it.id);
    h.careActs.unshift({ id, date: ctx.now, authorId: ctx.user.id, label: it.label, dose: it.dose, clinic: { productId: it.refId!, ...it.use, draws }, billingLine: { label: it.label, qty: 1, unitPrice: it.unitPrice, status: "provisoire" }, opKey: it.id });
    Object.assign(it, { doneAt: ctx.now, doneById: ctx.user.id, careActId: id });
    return;
  }
  if (it.kind === "produit") {
    const pick = pickLotsFEFO(d, it.refId!, h.establishmentId, it.qty, today(ctx));
    if (!pick.ok) fail(`${it.label} : ${pick.error}`);
    movementId = pick.allocations.map((a, k) => applyMovement(d, ctx, { lotId: a.lotId, type: "administration", qty: -a.qty, ref: { kind: "hospitalisation", id: h.id }, note: `Soin ${h.code} — ${it.label}`, opKey: `${it.id}-${k}` }))[0];
    const r = it.rxId ? d.prescriptions.find((x) => x.id === it.rxId) : undefined;
    if (r) {
      const rest = r.quantity - r.deliveries.reduce((s, x) => s + x.qty, 0);
      if (it.qty > rest) fail(`${it.label} : il ne reste que ${rest} sur l'ordonnance.`);
      r.deliveries.push({ id: uid("dl"), date: ctx.now, qty: it.qty, allocations: [], userId: ctx.user.id, movementIds: [], opKey: `stay-${it.id}`, kind: "administration" });
      r.status = it.qty >= rest ? "delivree" : "partiellement_delivree";
    }
  }
  h.careActs.unshift({ id, date: ctx.now, authorId: ctx.user.id, label: it.label, dose: it.dose, productId: it.kind === "produit" ? it.refId : undefined, qty: it.kind === "produit" ? it.qty : undefined, movementId, billingLine: { label: it.label, qty: it.qty, unitPrice: it.unitPrice, status: "provisoire" }, opKey: it.id });
  Object.assign(it, { doneAt: ctx.now, doneById: ctx.user.id, careActId: id });
}

/** Prévoir des soins pour une journée, ou les noter comme déjà faits. */
export const addStayItems: Service<{ id: string; date: string; items: StayItemInput[]; done?: boolean }> = (db, ctx, { id, date, items, done }) =>
  produce(db, (d) => {
    requireRole(ctx, [...CARERS], "soins du séjour");
    const h = getOpen(d, id);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < h.admittedAt.slice(0, 10)) fail("Date invalide.");
    if (done && date !== today(ctx)) fail("Un soin se note « fait » le jour même.");
    if (!done && date < today(ctx)) fail("On ne prévoit pas un soin dans le passé.");
    if (!items.length) fail("Ajoutez un soin.");
    for (const x of items) {
      const it = itemOf(d, h, x, date);
      (h.dayItems ??= []).push(it);
      if (done) carryOut(d, ctx, h, it);
    }
    return { message: done ? "Soin fait, ajouté au compte du séjour." : "Soin prévu." };
  });

export const doStayItem: Service<{ id: string; itemId: string }> = (db, ctx, { id, itemId }) =>
  produce(db, (d) => {
    requireRole(ctx, [...CARERS], "soins du séjour");
    const h = getOpen(d, id), it = must(h.dayItems?.find((x) => x.id === itemId), "Soin introuvable.");
    if (it.doneAt) return { message: "Soin déjà noté." };
    if (it.date > today(ctx)) fail("Ce soin est prévu pour un autre jour.");
    // Fait avec retard : il compte pour aujourd'hui.
    it.date = today(ctx);
    carryOut(d, ctx, h, it);
    return { message: `${it.label} : fait.` };
  });

/** Changer la quantité d'un soin prévu, ou le retirer (quantité 0). Un soin fait ne se modifie plus ici. */
export const editStayItem: Service<{ id: string; itemId: string; qty: number }> = (db, ctx, { id, itemId, qty }) =>
  produce(db, (d) => {
    requireRole(ctx, [...CARERS], "soins du séjour");
    const h = getOpen(d, id), it = must(h.dayItems?.find((x) => x.id === itemId), "Soin introuvable.");
    if (it.doneAt) fail("Ce soin est déjà fait.");
    if (!Number.isSafeInteger(qty) || qty < 0) fail("Quantité : entrez un nombre entier.");
    if (qty === 0) h.dayItems = h.dayItems!.filter((x) => x.id !== itemId);
    else if (it.use) fail("Retirez cette dose et ajoutez-la de nouveau.");
    else it.qty = qty;
    return { message: qty ? "Quantité changée." : "Soin retiré." };
  });

/** Reprendre les soins d'une journée pour une autre. */
export const copyStayDay: Service<{ id: string; from: string; to: string }> = (db, ctx, { id, from, to }) =>
  produce(db, (d) => {
    requireRole(ctx, [...CARERS], "soins du séjour");
    const h = getOpen(d, id);
    if (to < today(ctx)) fail("On ne prévoit pas un soin dans le passé.");
    const has = new Set((h.dayItems ?? []).filter((x) => x.date === to).map((x) => `${x.kind}|${x.refId ?? x.label}`));
    let n = 0;
    for (const x of (h.dayItems ?? []).filter((y) => y.date === from)) {
      if (has.has(`${x.kind}|${x.refId ?? x.label}`)) continue;
      const r = x.rxId ? d.prescriptions.find((y) => y.id === x.rxId) : undefined;
      const rest = r ? r.quantity - r.deliveries.reduce((s, y) => s + y.qty, 0) : Infinity;
      const qty = Math.min(x.qty, rest);
      if (qty <= 0) continue;
      h.dayItems!.push({ id: uid("sd"), date: to, kind: x.kind, refId: x.refId, label: x.label, qty, unitPrice: x.unitPrice, rxId: x.rxId, use: x.use, dose: x.dose });
      n++;
    }
    if (!n) fail("Rien à reprendre de cette journée.");
    return { message: `${n} soin(s) repris.` };
  });

const getOpen = (d: { hospitalizations: Hospitalization[] }, id: string) => {
  const h = must(d.hospitalizations.find((x) => x.id === id));
  if (h.status !== "en_cours") fail("Séjour non actif : action impossible.");
  return h;
};

export const addObservation: Service<{ id: string; text: string }> = (db, ctx, { id, text }) =>
  produce(db, (d) => {
    if (!text.trim()) fail("Observation vide.");
    getOpen(d, id).observations.unshift({ id: uid("obs"), date: ctx.now, authorId: ctx.user.id, text });
    return { message: "Observation horodatée ajoutée." };
  });

export const addTransmission: Service<{ id: string; text: string; shift: string }> = (db, ctx, { id, text, shift }) =>
  produce(db, (d) => {
    if (!text.trim()) fail("Transmission vide.");
    getOpen(d, id).transmissions.unshift({ id: uid("trn"), date: ctx.now, authorId: ctx.user.id, text, shift });
    return { message: "Transmission enregistrée." };
  });

export const addCarePlanItem: Service<{ id: string; label: string; schedule: string }> = (db, ctx, { id, label, schedule }) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet"], "plan de soins");
    if (!label.trim()) fail("Libellé requis.");
    getOpen(d, id).carePlan.push({ id: uid("cp"), label, schedule, done: false });
    return { message: "Élément ajouté au plan de soins." };
  });

export const toggleCarePlan: Service<{ id: string; itemId: string }> = (db, ctx, { id, itemId }) =>
  produce(db, (d) => {
    const it = must(getOpen(d, id).carePlan.find((c) => c.id === itemId));
    it.done = !it.done;
  });

/**
 * Soin effectué : peut consommer un produit (mouvement unique, idempotent)
 * et proposer une ligne PROVISOIRE de facturation (jamais facturée deux fois).
 */
export const recordCareAct: Service<{ id: string; label: string; productId?: string; qty?: number; billing?: { label: string; qty: number; unitPrice: number }; opKey: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet", "assistant"], "réalisation de soins");
    const h = getOpen(d, input.id);
    if (h.careActs.some((c) => c.opKey === input.opKey)) return { message: "Soin déjà enregistré — aucun doublon." };
    if (!input.label.trim()) fail("Libellé du soin requis.");
    let movementId: string | undefined;
    if (input.productId) {
      const qty = input.qty ?? 0;
      if (!(qty > 0)) fail("Quantité de produit invalide.");
      const pick = pickLotsFEFO(d, input.productId, h.establishmentId, qty, today(ctx));
      if (!pick.ok) fail(pick.error);
      const allocs = (pick as { allocations: LotAllocation[] }).allocations;
      movementId = allocs.map((a, k) => applyMovement(d, ctx, { lotId: a.lotId, type: "administration", qty: -a.qty, ref: { kind: "hospitalisation", id: h.id }, note: `Soin ${h.code} — ${input.label}`, opKey: `${input.opKey}-${k}` }))[0];
    }
    h.careActs.unshift({
      id: uid("ca"),
      date: ctx.now,
      authorId: ctx.user.id,
      label: input.label,
      productId: input.productId,
      qty: input.qty,
      movementId,
      billingLine: input.billing ? { ...input.billing, status: "provisoire" } : undefined,
      opKey: input.opKey,
    });
    return { message: input.productId ? "Soin enregistré ; consommation de produit tracée (une seule fois)." : "Soin enregistré." };
  });

export const setConsent: Service<{ id: string; signedBy: string }> = (db, ctx, { id, signedBy }) =>
  produce(db, (d) => {
    if (!signedBy.trim()) fail("Nom du signataire requis.");
    const h = getOpen(d, id);
    h.consent = { signed: true, signedBy, date: ctx.now };
    audit(d, ctx, { module: "Hospitalisation", action: "Consentement enregistré", target: h.code });
    return { message: "Consentement enregistré." };
  });

/** Sortie médicale : ne clôture PAS le solde financier. */
export const dischargePatient: Service<{ id: string; notes: string; followUpDate?: string; followUpNotes?: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet"], "sortie médicale");
    const h = getOpen(d, input.id);
    if (!input.notes.trim()) fail("Compte rendu de sortie requis.");
    h.status = "sortie_medicale";
    h.dischargedAt = ctx.now;
    h.dischargeNotes = input.notes;
    // Médicaments passés au séjour et pas donnés : l'ordonnance redevient à remettre au propriétaire.
    for (const r of d.prescriptions) if (r.hospitalizationId === h.id && r.consultationId && !["delivree", "annulee"].includes(r.status)) r.hospitalizationId = undefined;
    h.dayItems = h.dayItems?.filter((x) => x.doneAt);
    if (input.followUpDate) h.followUp = { date: input.followUpDate, notes: input.followUpNotes ?? "", done: false };
    if (input.followUpDate)
      d.tasks.unshift({ id: uid("tsk"), title: `Suivi post-sortie ${h.code}`, description: input.followUpNotes || "Suivi après hospitalisation", assigneeId: h.vetId, priority: "normale", dueDate: input.followUpDate, status: "a_faire", category: "suivi_hospitalisation", clientId: h.clientId, patientId: h.patientId, result: "", history: [{ date: ctx.now, userId: ctx.user.id, action: "Tâche créée à la sortie médicale" }] });
    audit(d, ctx, { module: "Hospitalisation", action: "Sortie médicale", target: h.code, reason: "Le solde financier reste distinct" });
    if (settingsOf(d).autoStart.hospitalisation) {
      const pat = d.patients.find((p) => p.id === h.patientId);
      startPlanInDraft(d, ctx, { clientId: h.clientId, patientId: h.patientId, source: "hospitalisation", sourceId: h.id, label: `Sortie d'hospitalisation ${h.code} — ${pat?.name ?? "patient"}`, motif: input.notes.slice(0, 120), ownerId: h.vetId });
    }
    return { message: "Sortie médicale enregistrée. Le solde financier reste à traiter séparément." };
  });

/** Préfacturation : crée une facture brouillon, chaque ligne provisoire passe « facturée » une seule fois. */
export const invoiceStay: Service<{ id: string }, string> = (db, ctx, { id }) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet", "accueil"], "préfacturation");
    const h = must(d.hospitalizations.find((x) => x.id === id));
    const lines = provisionalLines(d, h, ctx.now);
    if (!lines.length) fail("Rien de nouveau à facturer pour ce séjour.");
    const invId = buildInvoice(d, ctx, { clientId: h.clientId, lines, notes: `Séjour ${h.code}` });
    for (const c of h.careActs) if (c.billingLine && lines.some((l) => l.id === `hl-${c.id}`)) { c.billingLine.status = "facturee"; c.billingLine.invoiceId = invId; }
    h.invoiceId = invId;
    audit(d, ctx, { module: "Hospitalisation", action: "Préfacturation", target: h.code });
    return { message: "Facture brouillon créée à partir des lignes provisoires.", data: invId };
  });

export const closeStay: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    const h = must(d.hospitalizations.find((x) => x.id === id));
    if (h.status !== "sortie_medicale") fail("La sortie médicale doit précéder la clôture.");
    const a = stayAccount(d, h, ctx.now), left = a.freshTotal + a.owed;
    if (left > 0) fail(`Clôture impossible : il reste ${formatXOF(left)} à facturer ou à régler.`);
    h.status = "cloture";
    audit(d, ctx, { module: "Hospitalisation", action: "Clôture administrative", target: h.code });
    return { message: "Séjour clôturé." };
  });

export const completeFollowUp: Service<{ id: string; notes: string }> = (db, ctx, { id, notes }) =>
  produce(db, (d) => {
    const h = must(d.hospitalizations.find((x) => x.id === id));
    if (!h.followUp) fail("Aucun suivi programmé.");
    h.followUp.done = true;
    h.followUp.notes = notes || h.followUp.notes;
    return { message: "Suivi post-sortie réalisé." };
  });
