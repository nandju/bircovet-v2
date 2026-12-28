import {ruralSubject,type RuralSubject} from "../ruralOrder";
import { CLINICAL_VALIDATORS, RESPONSIBLE_VET_ROLES, roleIn } from "../permissions";
import { activatePlannedFor, daysFromDuration, slotsFromFrequency } from "../treatments";
import { lotBlockReason, pickLotsFEFO } from "../calc";
import { addDays, uid } from "../format";
import type { AdviceNote, DemoDB, LotAllocation, Prescription } from "../types";
import { cleanAdvice } from "./adviceService";
import { audit, fail, must, nextCode, positive, produce, requireRole, today, type Service } from "./core";
import { applyMovement } from "./inventoryService";

export type PrescriptionInput = Pick<
  Prescription,
  "patientId" | "consultationId" | "hospitalizationId" | "productId" | "form" | "route" | "quantity" | "dose" | "frequency" | "duration" | "instructions" | "vetId"
>;

export const delivered = (p: Prescription) => p.deliveries.reduce((s, x) => s + x.qty, 0);
export const remaining = (p: Prescription) => (p.external ? 0 : p.quantity - delivered(p));

/** Nom imprimé d'une ligne d'ordonnance : molécule seule, molécule + dosage (sans marque) ou nom commercial. */
export function rxDrugName(db: DemoDB, p: Pick<Prescription, "productId" | "molecule" | "genericOnly">): string {
  const prod = db.products.find((x) => x.id === p.productId);
  if (!prod) return p.molecule?.trim() || "Médicament";
  if (p.genericOnly) return [prod.activeIngredient || p.molecule || prod.name, prod.concentration ? `${String(prod.concentration.value).replace(".", ",")} ${prod.concentration.unit}` : ""].filter(Boolean).join(" ");
  return prod.brandName ?? prod.name;
}

/** Une prescription ne crée JAMAIS de mouvement de stock. */
export const createPrescription: Service<PrescriptionInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet"], "prescription");
    positive(input.quantity, "La quantité prescrite");
    if (!input.dose.trim()) fail("La dose doit être saisie par le professionnel (aucune dose n'est proposée automatiquement).");
    const vet = must(d.users.find((u) => u.id === input.vetId), "Responsable clinique requis.");
    if (!roleIn(vet.roleId, RESPONSIBLE_VET_ROLES)) fail("Le responsable clinique doit être un vétérinaire habilité.");
    const patient = must(d.patients.find((p) => p.id === input.patientId));
    if (patient.vitalStatus === "decede") fail("Animal décédé.");
    must(d.products.find((p) => p.id === input.productId), "Produit introuvable.");
    const id = uid("rx");
    const code = nextCode(d, "prescription", "ORD");
    d.prescriptions.unshift({ ...input, id, code, clientId: patient.ownerId, authorId: ctx.user.id, date: ctx.now, status: "brouillon", deliveries: [] });
    audit(d, ctx, { module: "Prescriptions", action: "Création (brouillon)", target: `${code} — ${patient.name}` });
    return { message: `Prescription ${code} créée en brouillon. Le stock n'est pas modifié.`, data: id };
  });

export type OrderLineInput = Pick<Prescription, "productId" | "form" | "route" | "quantity" | "dose" | "frequency" | "duration" | "instructions"> & Partial<Pick<Prescription, "care" | "repeat" | "purpose" | "external" | "molecule" | "genericOnly" | "unitPrice">>;

/** Prix unitaire d'une ligne fournie par la clinique : prix convenu, sinon prix de vente du produit ; 0 si achetée en pharmacie. */
export const rxUnitPrice = (db: Pick<DemoDB, "products">, l: Pick<Prescription, "productId" | "external" | "unitPrice">) => (l.external || !l.productId ? 0 : l.unitPrice ?? db.products.find((p) => p.id === l.productId)?.salePrice ?? 0);

/** Ligne remplie : un produit du catalogue ou une molécule écrite (achetée en pharmacie). */
export const rxLineFilled = (l: Pick<OrderLineInput, "productId" | "molecule">) => !!l.productId || !!l.molecule?.trim();

export interface OrderInput {
  rural?:RuralSubject;
  patientId: string;
  consultationId?: string;
  hospitalizationId?: string;
  vetId: string;
  lines: OrderLineInput[];
  note?: string;
  /** Conseils imprimés avec l'ordonnance. */
  advice?: AdviceNote[];
  /** Ordonnance faite après une vente au comptoir : les produits sont déjà remis. */
  sale?: { invoiceId: string };
  /** Ordonnance de portée (au nom de la mère, pour elle et ses petits). */
  litterId?: string;
}

/** Lignes d'une même ordonnance (une prescription seule forme une ordonnance d'une ligne). */
export const orderLines = (db: DemoDB, p: Prescription): Prescription[] =>
  p.orderId ? db.prescriptions.filter((x) => x.orderId === p.orderId).sort((a, b) => (a.lineNo ?? 0) - (b.lineNo ?? 0)) : [p];

/** Ordonnance de plusieurs médicaments : une ligne de prescription par médicament, un seul numéro. */
export const createPrescriptionOrder: Service<OrderInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet"], "prescription");
    // Une molécule sans produit du catalogue s'achète forcément en pharmacie.
    const lines = input.lines.filter(rxLineFilled).map((l) => (l.productId ? (l.external ? { ...l, unitPrice: undefined } : l) : { ...l, productId: "", molecule: l.molecule!.trim(), external: true, unitPrice: undefined }));
    if (!lines.length) fail("Ajoutez au moins un médicament.");
    lines.forEach((l, i) => {
      positive(l.quantity, `La quantité du médicament ${i + 1}`);
      if (l.repeat && !(l.repeat.afterDays >= 1 && l.repeat.afterDays <= 365 && l.repeat.times >= 1 && l.repeat.times <= 12)) fail(`Médicament ${i + 1} : reprise entre 1 et 365 jours, 12 fois au plus.`);
      if (!l.dose.trim()) fail(`Médicament ${i + 1} : la dose doit être saisie par le professionnel.`);
      if (l.productId) must(d.products.find((p) => p.id === l.productId), `Médicament ${i + 1} : produit introuvable.`);
      if (l.unitPrice != null && !(l.unitPrice >= 0)) fail(`Médicament ${i + 1} : prix invalide.`);
    });
    const vet = must(d.users.find((u) => u.id === input.vetId), "Responsable clinique requis.");
    if (!roleIn(vet.roleId, RESPONSIBLE_VET_ROLES)) fail("Le responsable clinique doit être un vétérinaire habilité.");
    const subject=input.rural?ruralSubject(d,ctx,input):undefined;
    const patient = subject??must(d.patients.find((p) => p.id === input.patientId), "Choisissez l'animal.");
    if (patient.vitalStatus === "decede") fail("Animal décédé.");
    const orderId = uid("ord");
    const orderCode = nextCode(d, "prescription", "ORD");
    const note = input.note?.trim() || undefined;
    const advice = cleanAdvice(input.advice);
    const rows: Prescription[] = lines.map((l, i) => {
      const sold = !!input.sale && !l.external;
      return {
        ...l,
        rural:subject?.rural,
        patientId: patient.id,
        consultationId: input.consultationId,
        hospitalizationId: input.hospitalizationId,
        vetId: vet.id,
        id: uid("rx"),
        code: lines.length > 1 ? `${orderCode}-${i + 1}` : orderCode,
        orderId,
        orderCode,
        lineNo: i + 1,
        orderNote: note,
        orderAdvice: advice,
        clientId: patient.ownerId,
        authorId: ctx.user.id,
        date: ctx.now,
        status: sold ? "delivree" : "brouillon",
        validatedById: sold ? ctx.user.id : undefined,
        saleInvoiceId: input.sale?.invoiceId,
        litterId: input.litterId,
        deliveries: sold ? [{ id: uid("dl"), date: ctx.now, qty: l.quantity, allocations: [], userId: ctx.user.id, movementIds: [], opKey: `sale-${input.sale!.invoiceId}-${i}`, kind: "delivrance" }] : [],
      };
    });
    d.prescriptions.unshift(...rows);
    // Suivi des traitements : chaque médicament « à domicile » ou « en clinique » y entre tout de suite.
    // En clinique, l'équipe le fait : il démarre. À domicile, il attend que le propriétaire ait les produits (vente ou délivrance).
    const planned = rows.filter((r) => r.care);
    const repeats = rows.filter((r) => r.repeat);
    if (planned.length || repeats.length) {
      const planId = uid("plan");
      d.treatments = d.treatments ?? [];
      const day = ctx.now.slice(0, 10);
      // Reprises programmées : une ligne par reprise, à la date prévue (ivermectine à J14, antiparasitaire du mois suivant…).
      for (const r of repeats) {
        const prod = d.products.find((p) => p.id === r.productId);
        for (let k = 1; k <= r.repeat!.times; k++) {
          d.treatments.unshift({
            id: uid("trt"),
            code: nextCode(d, "trt", "TRT"),
            patientId: patient.id,
            clientId: patient.ownerId,
            setting: r.care === "clinique" ? "hospitalisation" : "domicile",
            consultationId: input.consultationId,
            label: `${prod?.name ?? "Médicament"} — reprise ${k}/${r.repeat!.times}`,
            productId: r.productId,
            dose: r.dose,
            route: r.route || "Voie orale",
            slots: ["08:00"],
            startDate: addDays(day, r.repeat!.afterDays * k),
            days: 1,
            vetId: vet.id,
            instructions: [`Reprise prévue ${r.repeat!.afterDays} jours après`, r.instructions].filter(Boolean).join(" · "),
            status: "prevu",
            doses: [],
            evolution: [],
            createdAt: ctx.now,
            planId,
            prescriptionId: r.id,
            repeatIndex: k,
          });
        }
      }
      for (const r of planned) {
        const prod = d.products.find((p) => p.id === r.productId);
        const days = daysFromDuration(r.duration);
        const code = nextCode(d, "trt", "TRT");
        const active = r.care === "clinique" || r.status === "delivree";
        d.treatments.unshift({
          id: uid("trt"),
          code,
          patientId: patient.id,
          clientId: patient.ownerId,
          setting: r.care === "clinique" ? "hospitalisation" : "domicile",
          hospitalizationId: input.hospitalizationId,
          consultationId: input.consultationId,
          label: prod?.name ?? "Médicament",
          productId: r.productId,
          dose: r.dose,
          route: r.route || "Voie orale",
          slots: slotsFromFrequency(r.frequency),
          startDate: day,
          days: days ?? 5,
          vetId: vet.id,
          instructions: [r.frequency, r.duration, r.instructions, days ? "" : "Durée non précisée sur l'ordonnance : 5 jours par défaut, à ajuster."].filter(Boolean).join(" · ") || undefined,
          status: active ? "actif" : "prevu",
          doses: [],
          evolution: [],
          createdAt: ctx.now,
          planId,
          prescriptionId: r.id,
        });
      }
    }
    audit(d, ctx, { module: "Prescriptions", action: input.sale ? "Ordonnance après vente" : "Création (brouillon)", target: `${orderCode} — ${patient.name} — ${rows.length} médicament(s)` });
    const home = planned.filter((r) => r.care === "domicile" && r.status !== "delivree").length;
    const clinic = planned.filter((r) => r.care === "clinique").length;
    const nRep = repeats.reduce((t, r) => t + r.repeat!.times, 0);
    const follow = planned.length || nRep ? ` Suivi des traitements : ${[clinic && `${clinic} en clinique (démarré)`, home && `${home} à domicile (démarrera quand le propriétaire aura les produits)`, nRep && `${nRep} reprise(s) programmée(s)`].filter(Boolean).join(", ")}.` : "";
    return { message: `Ordonnance ${orderCode} créée : ${rows.length} médicament(s)${input.sale ? ", déjà remis à la vente" : " en brouillon. Le stock n'est pas modifié"}.${follow}`, data: orderId };
  });

/** Valider d'un coup toutes les lignes encore à valider d'une ordonnance. */
export const validatePrescriptionOrder: Service<{ orderId: string }> = (db, ctx, { orderId }) =>
  produce(db, (d) => {
    requireRole(ctx, CLINICAL_VALIDATORS, "validation de prescription");
    const served = d.prescriptions.filter((x) => x.orderId === orderId && x.servedUnvalidated && !x.servedUnvalidated.checkedAt);
    const list = d.prescriptions.filter((x) => x.orderId === orderId && (x.status === "brouillon" || x.status === "a_valider"));
    if (!list.length && !served.length) fail("Rien à valider sur cette ordonnance.");
    for (const p of list) {
      p.status = "validee";
      p.validatedById = ctx.user.id;
    }
    // Lignes déjà servies au comptoir : le vétérinaire confirme après coup.
    for (const p of served) {
      p.servedUnvalidated = { ...p.servedUnvalidated!, checkedAt: ctx.now, checkedById: ctx.user.id };
      p.validatedById = ctx.user.id;
      if (!list.includes(p)) list.push(p);
    }
    audit(d, ctx, { module: "Prescriptions", action: "Validation", target: list[0].orderCode ?? list[0].code, decision: `${list.length} ligne(s) validée(s) par ${ctx.user.name}` });
    return { message: `Ordonnance ${list[0].orderCode ?? ""} validée (${list.length} médicament(s)).` };
  });

export const submitPrescription: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    const p = must(d.prescriptions.find((x) => x.id === id));
    if (p.status !== "brouillon") fail("Seul un brouillon peut être soumis.");
    p.status = "a_valider";
    return { message: "Prescription soumise à validation." };
  });

export const validatePrescription: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    requireRole(ctx, CLINICAL_VALIDATORS, "validation de prescription");
    const p = must(d.prescriptions.find((x) => x.id === id));
    if (p.servedUnvalidated && !p.servedUnvalidated.checkedAt) {
      p.servedUnvalidated = { ...p.servedUnvalidated, checkedAt: ctx.now, checkedById: ctx.user.id };
      p.validatedById = ctx.user.id;
      audit(d, ctx, { module: "Prescriptions", action: "Validation après délivrance", target: p.code, decision: `Confirmée par ${ctx.user.name}` });
      return { message: "Prescription confirmée après sa délivrance au comptoir." };
    }
    if (p.status !== "brouillon" && p.status !== "a_valider") fail("Prescription déjà traitée.");
    p.status = "validee";
    p.validatedById = ctx.user.id;
    audit(d, ctx, { module: "Prescriptions", action: "Validation", target: p.code, decision: `Validée par ${ctx.user.name}` });
    return { message: `Prescription validée par ${ctx.user.name}. Stock inchangé tant qu'aucune délivrance n'est confirmée.` };
  });

export const cancelPrescription: Service<{ id: string; reason: string }> = (db, ctx, { id, reason }) =>
  produce(db, (d) => {
    requireRole(ctx, CLINICAL_VALIDATORS, "annulation de prescription");
    const p = must(d.prescriptions.find((x) => x.id === id));
    if (!reason.trim()) fail("Motif requis.");
    if (p.status === "delivree") fail("Prescription entièrement délivrée : annulation impossible.");
    p.status = "annulee";
    audit(d, ctx, { module: "Prescriptions", action: "Annulation", target: p.code, reason, newValue: `Reliquat non délivré : ${remaining(p)}` });
    return { message: "Prescription annulée (les délivrances déjà effectuées restent tracées)." };
  });

/**
 * Délivrance (ou administration) confirmée : seul cet acte produit un mouvement de stock.
 * - quantité ≤ reliquat ;
 * - lots périmés / en quarantaine refusés ;
 * - FEFO par défaut, choix manuel possible ;
 * - idempotence via opKey.
 */
export const deliverPrescription: Service<{ id: string; qty: number; opKey: string; lotId?: string; kind?: "delivrance" | "administration" }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet", "assistant", "accueil"], "délivrance");
    const p = must(d.prescriptions.find((x) => x.id === input.id));
    if (p.deliveries.some((x) => x.opKey === input.opKey)) return { message: "Opération déjà enregistrée — aucun double mouvement." };
    if (p.external) fail("Médicament à acheter en pharmacie : il n'est pas délivré par la clinique.");
    if (p.status !== "validee" && p.status !== "partiellement_delivree") fail("Seule une prescription validée peut être délivrée.");
    positive(input.qty, "La quantité délivrée");
    const rest = remaining(p);
    if (input.qty > rest) fail(`Quantité supérieure au reliquat (${rest}).`);
    let allocations: LotAllocation[];
    if (input.lotId) {
      const lot = must(d.lots.find((l) => l.id === input.lotId));
      if (lot.productId !== p.productId) fail("Ce lot ne correspond pas au produit prescrit.");
      const reason = lotBlockReason(lot, today(ctx));
      if (reason) fail(`Délivrance bloquée : ${reason}`);
      if (lot.qtyAvailable < input.qty) fail(`Quantité insuffisante sur ${lot.ref}.`);
      allocations = [{ lotId: lot.id, qty: input.qty }];
    } else {
      const pick = pickLotsFEFO(d, p.productId, ctx.establishmentId, input.qty, today(ctx));
      if (!pick.ok) fail(pick.error);
      allocations = (pick as { allocations: LotAllocation[] }).allocations;
    }
    const kind = input.kind ?? "delivrance";
    const movementIds = allocations.map((a, k) =>
      applyMovement(d, ctx, { lotId: a.lotId, type: kind, qty: -a.qty, ref: { kind: "prescription", id: p.id }, note: `${kind === "delivrance" ? "Délivrance" : "Administration"} ${p.code}`, opKey: `${input.opKey}-${k}` }),
    );
    p.deliveries.push({ id: uid("dl"), date: ctx.now, qty: input.qty, allocations, userId: ctx.user.id, movementIds, opKey: input.opKey, kind });
    p.status = remaining(p) === 0 ? "delivree" : "partiellement_delivree";
    activatePlannedFor(d, p.id, ctx.now.slice(0, 10));
    audit(d, ctx, { module: "Prescriptions", action: kind === "delivrance" ? "Délivrance confirmée" : "Administration confirmée", target: p.code, newValue: `${input.qty} (reliquat : ${remaining(p)})` });
    return { message: `${input.qty} unité(s) délivrée(s). Reliquat : ${remaining(p)}.` };
  });

/** Conseils d'une ordonnance (toutes ses lignes) : ajoutés ou modifiés après coup, sans toucher aux médicaments. */
export const setOrderAdvice: Service<{ orderId: string; advice: AdviceNote[] }> = (db, ctx, { orderId, advice }) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet"], "conseils de l'ordonnance");
    const lines = d.prescriptions.filter((p) => (p.orderId ?? p.id) === orderId);
    if (!lines.length) fail("Ordonnance introuvable.");
    const list = cleanAdvice(advice);
    for (const l of lines) l.orderAdvice = list;
    audit(d, ctx, { module: "prescriptions", action: "update", target: `Conseils de l'ordonnance ${lines[0]!.orderCode ?? lines[0]!.code} (${list?.length ?? 0})` });
    return { message: list?.length ? `${list.length} conseil(s) sur l'ordonnance.` : "Conseils retirés de l'ordonnance." };
  });

/**
 * Ajoute des lignes (et des conseils) à une ordonnance déjà rédigée, par exemple la ration calculée après coup.
 * Les nouvelles lignes prennent l'état de l'ordonnance : validées si elle l'est déjà.
 */
export const appendToOrder: Service<{ orderId: string; lines: OrderLineInput[]; advice?: AdviceNote[] }, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet"], "ordonnance");
    const order = d.prescriptions.filter((p) => (p.orderId ?? p.id) === input.orderId).sort((a, b) => (a.lineNo ?? 0) - (b.lineNo ?? 0));
    const first = must(order[0], "Ordonnance introuvable.");
    if (order.every((l) => l.status === "annulee")) fail("Cette ordonnance est annulée.");
    const lines = input.lines.filter(rxLineFilled);
    if (!lines.length && !input.advice?.length) fail("Rien à ajouter.");
    lines.forEach((l, i) => {
      positive(l.quantity, `La quantité du produit ${i + 1}`);
      if (!l.dose.trim()) fail(`Produit ${i + 1} : la dose doit être saisie.`);
      if (l.productId) must(d.products.find((p) => p.id === l.productId), `Produit ${i + 1} : introuvable.`);
    });
    const orderId = first.orderId ?? first.id;
    const orderCode = first.orderCode ?? first.code;
    const validated = order.some((l) => ["validee", "partiellement_delivree", "delivree"].includes(l.status));
    const advice = cleanAdvice([...(first.orderAdvice ?? []), ...(input.advice ?? [])]);
    let n = Math.max(...order.map((l) => l.lineNo ?? 1));
    for (const l of lines) {
      n += 1;
      d.prescriptions.unshift({
        ...l,
        id: uid("rx"),
        code: `${orderCode}-${n}`,
        orderId,
        orderCode,
        lineNo: n,
        orderNote: first.orderNote,
        rural:first.rural,
        orderAdvice: advice,
        patientId: first.patientId,
        clientId: first.clientId,
        consultationId: first.consultationId,
        hospitalizationId: first.hospitalizationId,
        vetId: first.vetId,
        authorId: ctx.user.id,
        date: first.date,
        status: validated ? "validee" : first.status === "annulee" ? "brouillon" : first.status,
        validatedById: validated ? ctx.user.id : undefined,
        deliveries: [],
      } as Prescription);
    }
    for (const l of d.prescriptions) if ((l.orderId ?? l.id) === orderId) l.orderAdvice = advice;
    audit(d, ctx, { module: "prescriptions", action: "update", target: `Ordonnance ${orderCode} : ${lines.length} ligne(s) ajoutée(s)` });
    return { message: `Ajouté à l'ordonnance ${orderCode}${lines.length ? ` : ${lines.length} produit(s)` : ""}${input.advice?.length ? ", conseil joint" : ""}.`, data: orderId };
  });
