/**
 * Reprise des anciens dossiers (avant l'usage de Cliva) : client, animaux, lien du dossier scanné et consultations
 * antérieures. Les consultations reprises sont validées, marquées « reprise » et hors comptabilité : elles ne créent
 * ni facture, ni encaissement, ni sortie de stock ; leur montant éventuel n'est qu'une estimation de ce que le client a dépensé.
 */
import { addDays, daysBetween, uid } from "../format";
import type { Consultation, DemoDB, Invoice, Patient, Payment, Vaccination } from "../types";
import { applyMovement } from "./inventoryService";
import { docTotal, receivablePaid } from "../calc";
import type { ActionCtx } from "../types";
import { can } from "../permissions";
import { billingOperator, audit, checkOpenPeriod, fail, must, nextCode, produce, requireRole, type Service } from "./core";
import { addMinimalClient } from "./quickRegisterService";

export interface LegacyAnimal {
  /** Animal existant, ou nouvel animal (ref libre utilisée par les visites). */
  id?: string;
  ref: string;
  name: string;
  species: string;
  breed?: string;
  sex?: Patient["sex"];
  birthDate?: string;
}
export interface LegacyVisit {
  animalRef: string;
  date: string;
  reason: string;
  diagnosis?: string;
  treatment?: string;
  amount?: number;
}
export interface LegacyInput {
  clientId?: string;
  client?: { name: string; phone: string; address?: string; city?: string };
  archiveUrl?: string;
  archiveNote?: string;
  /** Date de bascule : les visites reprises sont antérieures. */
  before?: string;
  animals: LegacyAnimal[];
  visits: LegacyVisit[];
}

export const isLegacy = (c: Pick<Consultation, "legacy">) => !!c.legacy;

export const importLegacyRecord: Service<LegacyInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "gerant", "vet", "vet_consultant", "accueil", "assistant"], "reprise des dossiers");
    const url = input.archiveUrl?.trim();
    if (url && !/^https:\/\//.test(url)) fail("Le lien du dossier doit commencer par https://");
    const client = input.clientId ? must(d.clients.find((c) => c.id === input.clientId), "Client introuvable.") : addMinimalClient(d, ctx, input.client);
    if (!input.clientId && input.client) {
      client.address = input.client.address?.trim() ?? client.address;
      client.city = input.client.city?.trim() ?? client.city;
    }
    if (url) client.archive = { url, note: input.archiveNote?.trim() || undefined, before: input.before || undefined };
    const day = ctx.now.slice(0, 10);
    const ids = new Map<string, string>();
    for (const a of input.animals) {
      if (a.id) {
        const p = must(d.patients.find((x) => x.id === a.id && x.ownerId === client.id), "Animal introuvable chez ce client.");
        ids.set(a.ref, p.id);
        continue;
      }
      if (!a.name.trim() || !a.species) fail("Chaque animal a un nom et une espèce.");
      const pid = uid("pat");
      d.patients.unshift({ id: pid, code: nextCode(d, "patient", "PAT"), name: a.name.trim(), species: a.species, breed: a.breed?.trim() ?? "", sex: a.sex ?? "inconnu", birthDate: a.birthDate ?? "", chip: "", passport: "", insurance: "", color: "", ownerId: client.id, ownerHistory: [{ clientId: client.id, from: day, reason: "Reprise du dossier papier" }], allergies: [], alerts: [], vitalStatus: "vivant", vitals: [], vaccinations: [], notes: [], photos: [], exams: [], archived: false, createdAt: day, incomplete: true } as unknown as Patient);
      ids.set(a.ref, pid);
    }
    let n = 0;
    for (const v of input.visits) {
      if (!v.reason.trim() && !v.diagnosis?.trim()) continue;
      const pid = must(ids.get(v.animalRef), "Visite : animal inconnu.");
      if (!/^\d{4}-\d{2}-\d{2}/.test(v.date)) fail("Date de visite invalide.");
      if (v.date.slice(0, 10) > day) fail("Une visite reprise ne peut pas être dans le futur.");
      if (v.amount != null && v.amount < 0) fail("Montant invalide.");
      d.consultations.unshift({
        id: uid("con"), code: nextCode(d, "consultation", "CONS"), establishmentId: ctx.establishmentId, clientId: client.id, patientId: pid, date: `${v.date.slice(0, 10)}T09:00:00`,
        reason: v.reason.trim() || "Visite (dossier papier)", anamnesis: "", exam: "", hypotheses: "", diagnosis: v.diagnosis?.trim() ?? "", complementaryExams: "", carePlan: v.treatment?.trim() ?? "", observations: "Reprise du dossier papier.",
        vetId: ctx.user.id, authorId: ctx.user.id, status: "valide", validatedById: ctx.user.id, validatedAt: ctx.now, financialStatus: "facture", acts: [],
        legacy: { amount: v.amount && v.amount > 0 ? Math.round(v.amount) : undefined, source: url ? "Drive" : "papier" },
      } as Consultation);
      n++;
    }
    audit(d, ctx, { module: "Clients", action: "Reprise de dossier", target: client.name, newValue: `${input.animals.filter((a) => !a.id).length} animal(aux), ${n} visite(s)` });
    return { message: `Dossier de ${client.name} repris : ${n} visite(s) antérieure(s) enregistrée(s), hors comptabilité.`, data: client.id };
  });

/** Lien du dossier scanné, sur la fiche du client ou de l'animal. */
export const setArchiveLink: Service<{ kind: "client" | "patient"; id: string; url: string; note?: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    const url = input.url.trim();
    if (url && !/^https:\/\//.test(url)) fail("Le lien doit commencer par https://");
    const t = input.kind === "client" ? must(d.clients.find((c) => c.id === input.id)) : must(d.patients.find((p) => p.id === input.id));
    t.archive = url ? { url, note: input.note?.trim() || undefined, before: t.archive?.before } : undefined;
    audit(d, ctx, { module: "Clients", action: url ? "Lien du dossier ancien" : "Lien du dossier ancien retiré", target: t.name });
    return { message: url ? "Lien du dossier ancien enregistré." : "Lien retiré." };
  });

/**
 * Consultation saisie dans Cliva mais déjà facturée et encaissée dans l'ancien cahier ou l'ancien logiciel :
 * elle passe « hors comptabilité » (comme une visite reprise), sans facture ni encaissement dans Cliva.
 * Son montant éventuel compte seulement dans le panier moyen « avec l'historique ».
 */
export const markBilledBeforeCliva: Service<{ id: string; amount?: number; note?: string; date?: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    if (!billingOperator(ctx)) requireRole(ctx, ["dg", "gerant", "associe", "vet", "comptable"], "marquer une consultation comme facturée avant Cliva");
    const c = must(d.consultations.find((x) => x.id === input.id), "Consultation introuvable.");
    if (c.invoiceId) fail("Cette consultation a déjà une facture dans Cliva : utilisez un avoir pour l'annuler d'abord.");
    if (c.legacy) fail("Déjà marquée hors comptabilité.");
    if (c.financialStatus === "regle_avance") fail("Un paiement a été constaté dans Cliva pour cette consultation.");
    if (input.amount != null && !(input.amount >= 0)) fail("Montant invalide.");
    const date = checkLegacyDate(ctx, input.date) ?? c.date.slice(0, 10);
    if (input.date) moveVisit(d, ctx, c, date);
    c.legacy = { amount: input.amount && input.amount > 0 ? Math.round(input.amount) : undefined, source: input.note?.trim() || "ancien cahier", date };
    c.legacyPrevStatus = c.financialStatus;
    c.financialStatus = "facture";
    audit(d, ctx, { module: "Consultations", action: "Facturée avant Cliva (hors comptabilité)", target: c.code, newValue: c.legacy.amount ? `${c.legacy.amount} F notés` : undefined });
    return { message: "Consultation marquée « facturée avant Cliva » : hors comptabilité, montant gardé pour le panier moyen." };
  });

/** v132 : vaccins et rappels de soins inscrits au carnet pendant cette visite. */
export const visitVaccines = (db: Pick<DemoDB, "patients">, c: Pick<Consultation, "id" | "patientId">): Vaccination[] => (db.patients.find((p) => p.id === c.patientId)?.vaccinations ?? []).filter((v) => v.consultationId === c.id);

/** v132 : la visite prend sa vraie date, avec tout ce qui a été noté ce jour-là (carnet et rappels, poids, examens, ordonnances). */
function moveVisit(d: DemoDB, ctx: ActionCtx, c: Consultation, date: string, due: Record<string, string> = {}) {
  const old = c.date.slice(0, 10), delta = daysBetween(old, date);
  const p = d.patients.find((x) => x.id === c.patientId);
  const at = (x: string) => date + x.slice(10);
  const alone = !d.consultations.some((x) => x.id !== c.id && x.patientId === c.patientId && x.date.slice(0, 10) === old);
  for (const v of p ? visitVaccines(d, c) : []) {
    const was = v.nextDue;
    if (v.date.slice(0, 10) === old) v.date = at(v.date);
    if (due[v.id] !== undefined) v.nextDue = due[v.id] || undefined;
    else if (v.nextDue && delta) v.nextDue = addDays(v.nextDue, delta);
    const given = c.vaccines?.find((x) => x.vaccinationId === v.id);
    if (given && given.nextDue === was) given.nextDue = v.nextDue;
  }
  if (delta) {
    for (const v of p?.vitals ?? []) if (alone && v.date.slice(0, 10) === old) v.date = at(v.date);
    for (const e of [...(p?.exams ?? []), ...(d.examReports ?? []), ...(d.labResults ?? []), ...d.prescriptions]) if (e.consultationId === c.id && e.date.slice(0, 10) === old) e.date = at(e.date);
    for (const t of d.treatments ?? []) if (t.consultationId === c.id && !t.doses.length) t.startDate = addDays(t.startDate, delta);
    if (c.followUpDate) c.followUpDate = addDays(c.followUpDate, delta);
    if (p?.lifestyle?.consultationId === c.id && p.lifestyle.updatedAt) p.lifestyle.updatedAt = at(p.lifestyle.updatedAt);
    audit(d, ctx, { module: "Consultations", action: "Vraie date de la visite", target: c.code, oldValue: old, newValue: date });
  }
  c.realDate = { from: c.realDate?.from ?? c.date, at: ctx.now, byId: ctx.user.id };
  c.date = at(c.date);
}

/** v132 : ce qui restait à payer sur une visite d'avant Cliva devient une ancienne dette du client (0 : tout était payé). */
function setRest(d: DemoDB, ctx: ActionCtx, c: Consultation, rest: number) {
  const lg = c.legacy!;
  const cur = d.openingReceivables.find((r) => r.id === lg.receivableId);
  const paid = cur ? receivablePaid(d, cur.id) : 0;
  if (rest === (cur?.amount ?? 0)) return;
  if (rest < paid) fail(`${c.code} : ${paid.toLocaleString("fr-FR")} F de ce reliquat ont déjà été payés dans Cliva. Il ne peut pas être plus petit.`);
  if (rest > (lg.amount ?? 0)) fail(`${c.code} : le reliquat ne peut pas dépasser le montant facturé.`);
  if (!rest) {
    d.openingReceivables = d.openingReceivables.filter((r) => r.id !== lg.receivableId);
    lg.receivableId = undefined;
  } else if (cur) cur.amount = rest;
  else {
    const id = uid("or");
    const code = nextCode(d, "reliquat", "REL");
    d.openingReceivables.unshift({ id, code, clientId: c.clientId, label: `Reliquat d'avant Cliva · ${d.patients.find((p) => p.id === c.patientId)?.name ?? ""} · ${c.code}`, amount: rest, originDate: legacyDate(c) });
    lg.receivableId = id;
  }
  audit(d, ctx, { module: "Consultations", action: "Reliquat d'avant Cliva", target: c.code, oldValue: String(cur?.amount ?? 0), newValue: String(rest) });
}

/** Classement annulé : la visite reprend la date de saisie. */
function restoreVisit(d: DemoDB, ctx: ActionCtx, c: Consultation) {
  if (c.legacy?.receivableId) setRest(d, ctx, c, 0);
  if (!c.realDate) return;
  moveVisit(d, ctx, c, c.realDate.from.slice(0, 10));
  c.realDate = undefined;
}

/**
 * v132 : « cette visite a été faite avant Cliva, à telle date ». Une ou plusieurs à la fois : tout passe ou rien ne change.
 * La visite est marquée hors comptabilité si elle ne l'était pas ; les messages et soins à domicile qu'elle avait lancés s'arrêtent.
 */
export const fixVisitDates: Service<{ items: { id: string; date: string; amount?: number; /** Reliquat encore dû ; 0 : tout était payé. */ rest?: number; due?: Record<string, string> }[] }> = (db, ctx, input) =>
  produce(db, (d) => {
    if (!billingOperator(ctx)) requireRole(ctx, ["dg", "gerant", "associe", "vet", "comptable"], "corriger la date d'une visite");
    if (!input.items.length) fail("Aucune date à enregistrer.");
    if (input.items.some((it) => it.amount != null || it.rest != null) && !can(ctx.user.roleId, "facturation", "update")) fail("Toucher aux montants demande le droit « facturation ».");
    let stopped = 0;
    for (const it of input.items) {
      const c = must(d.consultations.find((x) => x.id === it.id), "Consultation introuvable.");
      const date = must(checkLegacyDate(ctx, it.date), `${c.code} : indiquez la vraie date.`);
      if (date === ctx.now.slice(0, 10)) fail(`${c.code} : une visite d'avant Cliva ne peut pas être datée d'aujourd'hui.`);
      if (it.amount != null && !(it.amount >= 0)) fail("Montant invalide.");
      for (const x of Object.values(it.due ?? {})) if (x && (!/^\d{4}-\d{2}-\d{2}$/.test(x) || x <= date)) fail(`${c.code} : le rappel doit être après la visite.`);
      const inv = c.invoiceId ? d.invoices.find((x) => x.id === c.invoiceId) : undefined;
      const mates = inv ? d.consultations.filter((x) => x.invoiceId === inv.id).length : 0;
      if (!c.legacy) {
        if (inv) {
          if (!["brouillon", "a_valider"].includes(inv.status) || mates > 1 || inv.fneNumber || inv.fneStatus === "fne") fail(`${c.code} a la facture ${inv.code} dans Cliva. Ouvrez cette facture et choisissez « avant Cliva » : la caisse et le stock doivent suivre.`);
          inv.legacy = { at: ctx.now, byId: ctx.user.id };
          inv.status = "ancien";
        }
        const amount = it.amount ?? (inv ? docTotal(inv.lines) : c.acts.reduce((s, a) => s + a.qty * a.unitPrice, 0));
        c.legacyPrevStatus = c.financialStatus;
        c.financialStatus = "facture";
        c.legacy = { amount: amount > 0 ? Math.round(amount) : undefined, source: "ancien dossier", invoiceId: inv?.id };
        audit(d, ctx, { module: "Consultations", action: "Facturée avant Cliva (hors comptabilité)", target: c.code });
      } else if (it.amount != null) c.legacy.amount = it.amount > 0 ? Math.round(it.amount) : undefined;
      moveVisit(d, ctx, c, date, it.due);
      c.legacy.date = date;
      const owed = d.openingReceivables.find((r) => r.id === c.legacy?.receivableId);
      if (it.rest != null) {
        if (!(it.rest >= 0)) fail("Reliquat invalide.");
        setRest(d, ctx, c, Math.round(it.rest));
      } else if (owed && owed.amount > (c.legacy.amount ?? 0)) fail(`${c.code} : le reliquat ne peut pas dépasser le montant facturé.`);
      if (owed) owed.originDate = date;
      if (inv?.status === "ancien" && mates === 1) { inv.date = date; inv.dueDate = date; }
      for (const f of d.followUps) if (f.source === "consultation" && f.sourceId === c.id && f.status === "actif" && !(c.visitGroup && d.consultations.some((x) => x.visitGroup === c.visitGroup && !x.legacy))) {
        f.status = "arrete"; f.stopReason = "Visite faite avant Cliva"; stopped++;
        for (const t of f.touches) if (t.status === "a_faire") t.status = "ignore";
      }
      for (const t of d.treatments ?? []) if (t.consultationId === c.id && !t.hospitalizationId && (t.status === "prevu" || t.status === "actif") && addDays(t.startDate, t.days) < ctx.now.slice(0, 10)) { t.status = "arrete"; t.stopReason = "Visite faite avant Cliva"; }
    }
    const n = input.items.length;
    return { message: `${n > 1 ? `${n} visites datées` : "Visite datée"} avant Cliva, hors comptabilité.${stopped ? ` ${stopped} suivi(s) client arrêté(s).` : ""}` };
  });

/** Visites « avant Cliva » dont la date est sans doute celle de la saisie : jamais relues, et datées du jour où on les a tapées. */
export function visitsToDate(db: Pick<DemoDB, "consultations" | "audit">): Consultation[] {
  const typed = new Map<string, string>();
  for (const a of db.audit) if (a.module === "Consultations" && a.action.startsWith("Création") && a.target) typed.set(a.target.split(" — ")[0]!, a.date.slice(0, 10));
  return db.consultations.filter((c) => {
    if (!c.legacy || c.realDate) return false;
    const day = c.date.slice(0, 10);
    // Dossier papier repris : la date y est tapée à la main, seule celle du jour de la reprise est suspecte.
    if (c.legacyPrevStatus === undefined) return day === c.validatedAt?.slice(0, 10);
    const t = typed.get(c.code);
    return t ? t === day : true;
  });
}

function checkLegacyDate(ctx: { now: string }, date?: string) {
  if (!date) return undefined;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) fail("Date de facture invalide.");
  if (date > ctx.now.slice(0, 10)) fail("La date de la facture ne peut pas être dans le futur.");
  return date;
}

/**
 * Facture en brouillon (créée depuis une consultation, une hospitalisation ou au comptoir) dont l'argent a déjà été
 * encaissé avant Cliva : elle passe dans l'ancien dossier. Elle garde ses lignes (actes, produits) pour l'historique et
 * le panier moyen, mais ne compte ni dans le chiffre d'affaires, ni dans la caisse, ni dans les impayés, et ne peut plus
 * être validée. Aucun mouvement de stock n'est créé.
 */
export const classifyInvoiceLegacy: Service<{ id: string; date: string; note?: string; /** Vente déjà validée : remettre en stock les produits sortis par Cliva. */ restock?: boolean }> = (db, ctx, input) =>
  produce(db, (d) => {
    if (!billingOperator(ctx)) requireRole(ctx, ["dg", "gerant", "associe", "vet", "comptable"], "classer une facture dans l'ancien dossier");
    const inv = must(d.invoices.find((x) => x.id === input.id), "Facture introuvable.");
    if (billingOperator(ctx, inv) && !["brouillon", "a_valider"].includes(inv.status)) fail("Classement limité aux brouillons pour ce profil.");
    if (inv.kind !== "facture") fail("Seule une facture peut passer dans l'ancien dossier.");
    if (inv.status === "ancien") fail("Cette facture est déjà dans l'ancien dossier.");
    if (inv.status === "annulee") fail("Facture annulée.");
    // Une FNE est déclarée à la DGI : elle reste dans la comptabilité (pas de sous-déclaration).
    if (inv.fneNumber || inv.fneStatus === "fne") fail("Facture certifiée FNE : elle est déclarée à la DGI et doit rester dans la comptabilité. Si elle fait doublon avec le cahier, voyez avec votre comptable (avoir FNE).");
    if (inv.creditNoteIds.length) fail("Un avoir est déjà lié à cette facture : elle reste dans la comptabilité.");
    const date = must(checkLegacyDate(ctx, input.date), "Indiquez la date réelle de la vente.");
    const validated = inv.status !== "brouillon" && inv.status !== "a_valider";
    if (validated) checkOpenPeriod(d, ctx, inv.date, "Classement d'une vente avant Cliva");
    // Encaissements de Cliva sur cette facture : l'argent est déjà dans le cahier, il sort des caisses de Cliva.
    const removed: Payment[] = [];
    const accounts = new Set<string>();
    for (const p of [...d.payments]) {
      const a = p.allocations.find((x) => x.invoiceId === inv.id);
      if (!a) continue;
      checkOpenPeriod(d, ctx, p.date, "Retrait d'un encaissement");
      removed.push(structuredClone(p));
      accounts.add(p.accountId);
      p.allocations = p.allocations.filter((x) => x !== a);
      p.amount -= a.amount;
      if (p.amount <= 0) d.payments.splice(d.payments.indexOf(p), 1);
    }
    // Stock : la vente avait déjà eu lieu au moment du comptage de départ ; on remet ce que Cliva avait sorti.
    const restocked: { lotId: string; qty: number }[] = [];
    if (input.restock) {
      for (const m of d.movements.filter((x) => x.ref?.kind === "facture" && x.ref.id === inv.id && x.qty < 0)) {
        applyMovement(d, ctx, { lotId: m.lotId, type: "correction", qty: -m.qty, ref: { kind: "facture", id: inv.id }, note: `Vente ${inv.code} classée avant Cliva : stock remis`, opKey: `legacy-${inv.id}-${m.id}` });
        restocked.push({ lotId: m.lotId, qty: -m.qty });
      }
    }
    inv.legacy = { at: ctx.now, byId: ctx.user.id, note: input.note?.trim() || undefined, prevStatus: validated ? inv.status : undefined, payments: removed.length ? removed : undefined, restocked: restocked.length ? restocked : undefined };
    inv.status = "ancien";
    inv.date = date;
    inv.dueDate = date;
    const visits = d.consultations.filter((c) => c.invoiceId === inv.id);
    for (const c of visits) {
      // Une seule visite sur la facture : elle prend aussi la vraie date.
      if (visits.length === 1) moveVisit(d, ctx, c, date);
      const amount = docTotal(inv.lines.filter((l) => l.source?.kind === "consultation" && l.source.id === c.id));
      c.legacyPrevStatus = c.financialStatus;
      c.financialStatus = "facture";
      c.legacy = { amount: amount > 0 ? Math.round(amount) : undefined, source: "ancien dossier", date, invoiceId: inv.id };
    }
    const paid = removed.reduce((t, p) => t + (p.allocations.find((x) => x.invoiceId === inv.id)?.amount ?? 0), 0);
    const closed = d.closings.some((c) => accounts.has(c.accountId) && removed.some((p) => c.date.slice(0, 10) >= p.date.slice(0, 10)));
    audit(d, ctx, { module: "Facturation", action: "Facture classée dans l'ancien dossier (hors comptabilité)", target: inv.code, newValue: `${docTotal(inv.lines)} F · ${date}${paid ? ` · ${paid} F retirés des caisses` : ""}${restocked.length ? " · stock remis" : ""}`, reason: input.note });
    const f = (n: number) => n.toLocaleString("fr-FR");
    return {
      message: `${inv.code} classée dans l'ancien dossier, datée du ${date.split("-").reverse().join("/")} : hors comptabilité, gardée pour l'historique et le panier moyen.${paid ? ` ${f(paid)} F retirés des caisses de Cliva (déjà comptés dans le cahier).` : ""}${restocked.length ? ` ${restocked.reduce((t, r) => t + r.qty, 0)} unité(s) remises en stock.` : ""}${closed ? " Une clôture de caisse a été faite depuis : vérifiez son écart." : ""}`,
    };
  });

/** Annule le classement (erreur) : la facture redevient un brouillon, ses visites redeviennent à facturer. */
export const unclassifyInvoiceLegacy: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    if (!billingOperator(ctx)) requireRole(ctx, ["dg", "gerant", "associe", "vet", "comptable"], "annuler le classement");
    const inv = must(d.invoices.find((x) => x.id === id), "Facture introuvable.");
    if (inv.status !== "ancien") fail("Cette facture n'est pas dans l'ancien dossier.");
    if (billingOperator(ctx, inv) && inv.legacy?.prevStatus) fail("Annulation réservée à la direction pour cette vente.");
    const lg = inv.legacy;
    // Vente validée dans Cliva : encaissements et sorties de stock reviennent tels qu'ils étaient.
    for (const p of lg?.payments ?? []) {
      const i = d.payments.findIndex((x) => x.id === p.id);
      if (i >= 0) d.payments[i] = p;
      else d.payments.unshift(p);
    }
    for (const [k, r] of (lg?.restocked ?? []).entries()) applyMovement(d, ctx, { lotId: r.lotId, type: "correction", qty: -r.qty, ref: { kind: "facture", id: inv.id }, note: `Classement « avant Cliva » de ${inv.code} annulé : stock ressorti`, opKey: `legacy-undo-${inv.id}-${lg!.at}-${k}` });
    inv.status = lg?.prevStatus ?? "brouillon";
    inv.legacy = undefined;
    for (const c of d.consultations) {
      if (c.invoiceId !== inv.id || c.legacy?.invoiceId !== inv.id) continue;
      c.financialStatus = c.legacyPrevStatus ?? "facture";
      restoreVisit(d, ctx, c);
      c.legacy = undefined;
      c.legacyPrevStatus = undefined;
    }
    audit(d, ctx, { module: "Facturation", action: "Classement « ancien dossier » annulé", target: inv.code });
    return { message: lg?.prevStatus ? `${inv.code} revient dans la comptabilité, avec ses encaissements.` : `${inv.code} redevient un brouillon à valider.` };
  });

/** Annule le marquage « facturée avant Cliva » (erreur de saisie) : la consultation redevient à facturer. */
export const unmarkBilledBeforeCliva: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    if (!billingOperator(ctx)) requireRole(ctx, ["dg", "gerant", "associe", "vet", "comptable"], "annuler le marquage");
    const c = must(d.consultations.find((x) => x.id === id), "Consultation introuvable.");
    if (!c.legacy || c.legacyPrevStatus === undefined) fail("Seule une consultation marquée depuis Cliva peut revenir à facturer (pas une visite reprise d'un dossier papier).");
    c.financialStatus = c.legacyPrevStatus;
    restoreVisit(d, ctx, c);
    c.legacy = undefined;
    c.legacyPrevStatus = undefined;
    audit(d, ctx, { module: "Consultations", action: "Marquage « facturée avant Cliva » annulé", target: c.code });
    return { message: "La consultation est de nouveau à facturer dans Cliva." };
  });

/** Date retenue pour une visite ou une facture d'avant Cliva. */
export const legacyDate = (c: Pick<Consultation, "date" | "legacy">) => (c.legacy?.date ?? c.date).slice(0, 10);

export interface LegacyEntry {
  date: string;
  amount: number;
  clientId: string;
  patientId?: string;
  lines: { label: string; qty: number; amount: number; kind: "acte" | "produit" }[];
}

/**
 * Tout ce qui a été facturé avant Cliva : factures classées dans l'ancien dossier (avec leurs lignes), puis visites
 * reprises ou marquées sans facture (avec leur montant noté). Rien de tout cela n'entre en comptabilité.
 */
export function legacyEntries(db: { consultations: Consultation[]; invoices: Invoice[] }): LegacyEntry[] {
  const out: LegacyEntry[] = [];
  for (const inv of db.invoices) {
    if (inv.status !== "ancien") continue;
    const patientId = db.consultations.find((c) => c.invoiceId === inv.id)?.patientId;
    out.push({
      date: inv.date.slice(0, 10), amount: Math.round(docTotal(inv.lines)), clientId: inv.clientId, patientId,
      lines: inv.lines.map((l) => ({ label: l.label, qty: l.qty, amount: Math.round(docTotal([l])), kind: l.productId ? "produit" : "acte" })),
    });
  }
  for (const c of db.consultations) {
    if (!c.legacy || c.legacy.invoiceId) continue;
    out.push({ date: legacyDate(c), amount: c.legacy.amount ?? 0, clientId: c.clientId, patientId: c.patientId, lines: c.acts.map((a) => ({ label: a.label, qty: a.qty, amount: Math.round(a.qty * a.unitPrice), kind: "acte" as const })) });
  }
  return out.sort((a, b) => b.date.localeCompare(a.date));
}

/** Dépenses d'avant Cliva d'un client (ou d'un animal), hors chiffre d'affaires ; `since` limite à une période. */
export function legacySpend(db: { consultations: Consultation[]; invoices?: Invoice[] }, clientId: string, opts: { since?: string; patientId?: string } = {}) {
  const list = legacyEntries({ consultations: db.consultations, invoices: db.invoices ?? [] }).filter(
    (e) => e.clientId === clientId && (!opts.patientId || e.patientId === opts.patientId) && (!opts.since || e.date >= opts.since),
  );
  const withAmount = list.filter((e) => e.amount > 0);
  const total = withAmount.reduce((s, e) => s + e.amount, 0);
  return { visits: list.length, priced: withAmount.length, total, average: withAmount.length ? Math.round(total / withAmount.length) : 0 };
}

/** Synthèse par année : nombre de factures, total, panier moyen et actes les plus facturés. */
export function legacyByYear(db: { consultations: Consultation[]; invoices: Invoice[] }) {
  const years = new Map<string, { year: string; count: number; total: number; acts: Map<string, { label: string; qty: number; amount: number }> }>();
  for (const e of legacyEntries(db)) {
    const y = e.date.slice(0, 4);
    const g = years.get(y) ?? { year: y, count: 0, total: 0, acts: new Map() };
    g.count++;
    g.total += e.amount;
    for (const l of e.lines) {
      const k = `${l.kind}:${l.label.trim().toLowerCase()}`;
      const a = g.acts.get(k) ?? { label: l.label, qty: 0, amount: 0 };
      a.qty += l.qty;
      a.amount += l.amount;
      g.acts.set(k, a);
    }
    years.set(y, g);
  }
  return [...years.values()].sort((a, b) => b.year.localeCompare(a.year)).map((g) => ({ year: g.year, count: g.count, total: g.total, average: g.count ? Math.round(g.total / g.count) : 0, top: [...g.acts.values()].sort((a, b) => b.amount - a.amount).slice(0, 8) }));
}

/** v102 : dépense saisie dans Cliva alors qu'elle était déjà notée dans le cahier avant Cliva : hors caisse et hors résultat. */
export const classifyExpenseLegacy: Service<{ id: string; date: string; note?: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "gerant", "associe", "comptable"], "classer une dépense avant Cliva");
    const e = must(d.expenses.find((x) => x.id === input.id), "Dépense introuvable.");
    if (e.status !== "approuvee" && e.status !== "en_attente") fail("Seule une dépense approuvée ou en attente peut passer avant Cliva.");
    const date = must(checkLegacyDate(ctx, input.date), "Indiquez la date réelle de la dépense.");
    checkOpenPeriod(d, ctx, e.date, "Classement d'une dépense avant Cliva");
    e.legacy = { at: ctx.now, byId: ctx.user.id, prevStatus: e.status, prevDate: e.date, note: input.note?.trim() || undefined };
    e.status = "ancien";
    e.date = date;
    audit(d, ctx, { module: "Finances", action: "Dépense classée avant Cliva (cahier)", target: e.code, newValue: `${e.amount} F · ${date}`, reason: input.note });
    return { message: `${e.code} classée avant Cliva : elle sort de la caisse et du résultat, et reste visible dans l'historique.` };
  });

export const unclassifyExpenseLegacy: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "gerant", "associe", "comptable"], "annuler le classement");
    const e = must(d.expenses.find((x) => x.id === id), "Dépense introuvable.");
    if (e.status !== "ancien" || !e.legacy) fail("Cette dépense n'est pas classée avant Cliva.");
    e.status = e.legacy.prevStatus;
    e.date = e.legacy.prevDate;
    e.legacy = undefined;
    audit(d, ctx, { module: "Finances", action: "Classement « avant Cliva » annulé", target: e.code });
    return { message: `${e.code} revient dans la caisse.` };
  });
