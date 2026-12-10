/**
 * Campagnes (vaccination, déparasitage, stérilisation…) : une saisie rapide par animal sur le terrain.
 * Chaque saisie crée (ou reprend) le client et l'animal, une consultation de campagne avec ses actes,
 * inscrit les vaccins au carnet, établit la facture et l'encaissement, et peut porter une ordonnance rapide.
 * Les fiches créées au minimum sont marquées « à compléter » ; le bilan se lit par campagne et par client.
 */
import { invoiceBalance } from "../calc";
import { addDays, uid } from "../format";
import { RESPONSIBLE_VET_ROLES, roleIn } from "../permissions";
import type { Campaign, CampaignAct, DemoDB, PaymentMethod } from "../types";
import { createConsultation } from "./consultationsService";
import { audit, fail, must, nextCode, produce, type Service } from "./core";
import { createGroupedInvoice, validateInvoice } from "./invoicesService";
import { addVaccination } from "./patientsService";
import { recordPayment } from "./paymentsService";
import { counterSale } from "./counterSaleService";
import { createPrescriptionOrder, type OrderLineInput } from "./prescriptionsService";
import { quickRegister, type QuickInput } from "./quickRegisterService";

export interface CampaignInput {
  id?: string;
  name: string;
  kind: Campaign["kind"];
  place: string;
  startDate: string;
  endDate?: string;
  vetId: string;
  acts: CampaignAct[];
  note?: string;
}

export const saveCampaign: Service<CampaignInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    if (!input.name.trim()) fail("Nom de la campagne requis.");
    if (!input.startDate) fail("Date de début requise.");
    const vet = must(d.users.find((u) => u.id === input.vetId), "Vétérinaire responsable requis.");
    if (!roleIn(vet.roleId, RESPONSIBLE_VET_ROLES)) fail("Le responsable doit être un vétérinaire.");
    const acts = input.acts.filter((a) => a.label.trim()).map((a) => ({ ...a, id: a.id || uid("cact"), label: a.label.trim(), price: Math.max(0, Math.round(a.price || 0)) }));
    if (!acts.length) fail("Ajoutez au moins un acte (ex. vaccin antirabique) avec son prix.");
    const list = (d.campaigns ??= []);
    if (input.id) {
      const c = must(list.find((x) => x.id === input.id), "Campagne introuvable.");
      Object.assign(c, { name: input.name.trim(), kind: input.kind, place: input.place.trim(), startDate: input.startDate, endDate: input.endDate || undefined, vetId: input.vetId, acts, note: input.note?.trim() || undefined });
      audit(d, ctx, { module: "Campagnes", action: "Modification", target: `${c.code} — ${c.name}` });
      return { message: "Campagne mise à jour.", data: c.id };
    }
    const id = uid("cmp");
    const code = nextCode(d, "campaign", "CMP");
    list.unshift({ id, code, name: input.name.trim(), kind: input.kind, place: input.place.trim(), startDate: input.startDate, endDate: input.endDate || undefined, status: "en_cours", acts, vetId: input.vetId, note: input.note?.trim() || undefined, createdAt: ctx.now, createdById: ctx.user.id });
    audit(d, ctx, { module: "Campagnes", action: "Création", target: `${code} — ${input.name.trim()}` });
    return { message: `Campagne ${code} créée : passez à la saisie rapide.`, data: id };
  });

export const closeCampaign: Service<{ id: string; reopen?: boolean }> = (db, ctx, { id, reopen }) =>
  produce(db, (d) => {
    const c = must((d.campaigns ?? []).find((x) => x.id === id), "Campagne introuvable.");
    c.status = reopen ? "en_cours" : "terminee";
    if (!reopen && !c.endDate) c.endDate = ctx.now.slice(0, 10);
    audit(d, ctx, { module: "Campagnes", action: reopen ? "Réouverture" : "Clôture", target: `${c.code} — ${c.name}` });
    return { message: reopen ? "Campagne rouverte." : "Campagne clôturée." };
  });

export interface CampaignEntryInput {
  campaignId: string;
  /** Animal déjà enregistré, sinon client (existant ou nouveau) et animal minimaux. */
  patientId?: string;
  register?: QuickInput;
  /** Actes faits (identifiants des actes de la campagne) et prix appliqués. */
  acts: { actId: string; price: number }[];
  /** Montant payé tout de suite (0 : rien encaissé). */
  paid: number;
  method: PaymentMethod;
  accountId?: string;
  /** Constats rapides (examen sommaire). */
  note?: string;
  weightKg?: number;
  rxLines?: OrderLineInput[];
  /** Comment le propriétaire a entendu parler de la campagne. */
  heardVia?: string;
  /** Actes ou soins faits en plus de ceux de la campagne (libellé et prix libres). */
  extraActs?: { label: string; qty: number; unitPrice: number }[];
  /** Produits vendus sur place (sortent du stock, facturés à part comme au comptoir). */
  products?: { productId: string; qty: number; unitPrice: number }[];
  /** Consultation rapide facultative : motif, ce qui est observé, ce qui a été dit au propriétaire. */
  quick?: { reason?: string; findings?: string; discussion?: string };
}

/** Saisie d'un animal pendant la campagne : fiche, actes, carnet de vaccination, facture, encaissement, ordonnance. */
export const campaignEntry: Service<CampaignEntryInput, { consultationId: string; invoiceId?: string; patientId: string; clientId: string }> = (db, ctx, input) => {
  const cmp = (db.campaigns ?? []).find((c) => c.id === input.campaignId);
  if (!cmp) return { ok: false, error: "Campagne introuvable." };
  if (cmp.status !== "en_cours") return { ok: false, error: "Campagne clôturée : rouvrez-la pour saisir." };
  const done = input.acts.map((a) => ({ def: cmp.acts.find((x) => x.id === a.actId), price: Math.max(0, Math.round(a.price || 0)) })).filter((a): a is { def: CampaignAct; price: number } => !!a.def);
  const extras = (input.extraActs ?? []).filter((a) => a.label.trim() && a.qty > 0).map((a) => ({ label: a.label.trim(), qty: a.qty, unitPrice: Math.max(0, Math.round(a.unitPrice || 0)) }));
  const prods = (input.products ?? []).filter((x) => x.productId && x.qty > 0);
  if (!done.length && !extras.length && !prods.length) return { ok: false, error: "Cochez au moins un acte, ou ajoutez un soin ou un produit." };
  if (input.paid < 0) return { ok: false, error: "Montant payé invalide." };
  let cur: DemoDB = db;
  let patientId = input.patientId ?? "";
  let clientId = "";
  let newClient = false;
  if (patientId) {
    const p = cur.patients.find((x) => x.id === patientId);
    if (!p) return { ok: false, error: "Animal introuvable." };
    clientId = p.ownerId;
  } else {
    if (!input.register) return { ok: false, error: "Indiquez le propriétaire et l'animal." };
    const r = quickRegister(cur, ctx, input.register);
    if (!r.ok) return r;
    cur = r.db;
    patientId = r.data!.patientId;
    clientId = r.data!.clientId;
    newClient = !input.register.clientId;
  }
  if (newClient) {
    cur = { ...cur, clients: cur.clients.map((c) => (c.id === clientId ? { ...c, campaignId: cmp.id, acquisition: `Campagne : ${cmp.name}` } : c)) };
  }
  const total = done.reduce((s, a) => s + a.price, 0) + extras.reduce((s, a) => s + a.qty * a.unitPrice, 0);
  const allLabels = [...done.map((a) => a.def.label), ...extras.map((a) => a.label), ...prods.map((x) => cur.products.find((p) => p.id === x.productId)?.name ?? "produit")];
  const c = createConsultation(cur, ctx, {
    clientId,
    patientId,
    date: ctx.now,
    reason: input.quick?.reason?.trim() ? `${cmp.name} : ${input.quick.reason.trim()}` : `${cmp.name} : ${allLabels.join(", ")}`,
    anamnesis: input.quick?.discussion?.trim() ? `Échange avec le propriétaire : ${input.quick.discussion.trim()}` : "",
    exam: [input.quick?.findings?.trim(), input.note?.trim()].filter(Boolean).join(" — "),
    hypotheses: "",
    diagnosis: "",
    complementaryExams: "",
    carePlan: "",
    observations: "",
    vetId: cmp.vetId,
    financialStatus: "non_regle",
    acts: [...done.map((a) => ({ id: uid("act"), label: a.def.label, qty: 1, unitPrice: a.price })), ...extras.map((a) => ({ id: uid("act"), label: a.label, qty: a.qty, unitPrice: a.unitPrice }))],
    context: "campagne",
    campaignId: cmp.id,
    weightKg: input.weightKg,
  });
  if (!c.ok) return c;
  cur = c.db;
  const consultationId = c.data!;
  if (input.heardVia?.trim()) cur = { ...cur, consultations: cur.consultations.map((x) => (x.id === consultationId ? { ...x, heardVia: input.heardVia!.trim() } : x)) };
  // Carnet : vaccins et déparasitages avec leur rappel.
  for (const a of done.filter((x) => x.def.vaccine || x.def.nextDueDays)) {
    const v = addVaccination(cur, ctx, { patientId, vac: { name: a.def.label, date: ctx.now.slice(0, 10), nextDue: a.def.nextDueDays ? addDays(ctx.now.slice(0, 10), a.def.nextDueDays) : undefined } });
    if (v.ok) cur = v.db;
  }
  if (input.rxLines?.some((l) => l.productId)) {
    const o = createPrescriptionOrder(cur, ctx, { patientId, consultationId, vetId: cmp.vetId, lines: input.rxLines.filter((l) => l.productId) });
    if (!o.ok) return o;
    cur = o.db;
  }
  let invoiceId: string | undefined;
  let note = "";
  if (total > 0) {
    const inv = createGroupedInvoice(cur, ctx, { clientId, consultationIds: [consultationId] });
    if (!inv.ok) return inv;
    cur = inv.db;
    invoiceId = inv.data!;
    cur = { ...cur, invoices: cur.invoices.map((i) => (i.id === invoiceId ? { ...i, campaignId: cmp.id, notes: `Campagne ${cmp.code} — ${cmp.name}` } : i)) };
    const val = validateInvoice(cur, ctx, { id: invoiceId });
    if (val.ok) cur = val.db;
    else note = " Facture en brouillon : l'accueil ou le DG la validera.";
  }
  const prodTotal = prods.reduce((t, x) => t + Math.round(x.qty * x.unitPrice), 0);
  const paidActs = Math.min(input.paid, total);
  const paidProds = Math.max(0, Math.min(input.paid - paidActs, prodTotal));
  if (paidActs > 0) {
    const account = input.accountId ? cur.accounts.find((a) => a.id === input.accountId) : cur.accounts.find((a) => a.type === (input.method === "especes" ? "caisse" : input.method === "mobile_money" ? "mobile_money" : "banque") && (!a.establishmentId || a.establishmentId === ctx.establishmentId));
    if (!account) return { ok: false, error: "Aucun compte d'encaissement pour ce moyen de paiement." };
    const inv = invoiceId ? cur.invoices.find((i) => i.id === invoiceId) : undefined;
    const alloc = inv && inv.status === "validee" ? Math.min(paidActs, invoiceBalance(cur, inv)) : 0;
    const p = recordPayment(cur, ctx, {
      clientId,
      amount: paidActs,
      method: input.method,
      accountId: account.id,
      kind: "reglement",
      allocations: alloc > 0 ? [{ invoiceId: invoiceId!, amount: alloc }] : [],
      reference: `Campagne ${cmp.code}`,
      note: `Campagne ${cmp.name}`,
      opKey: `cmp-${consultationId}`,
      campaignId: cmp.id,
    });
    if (!p.ok) return p;
    cur = p.db;
  }
  let saleInvoiceId: string | undefined;
  if (prods.length) {
    const account = input.accountId ? cur.accounts.find((a) => a.id === input.accountId) : cur.accounts.find((a) => a.type === (input.method === "especes" ? "caisse" : input.method === "mobile_money" ? "mobile_money" : "banque") && (!a.establishmentId || a.establishmentId === ctx.establishmentId));
    const sale = counterSale(cur, ctx, {
      clientId,
      lines: prods.map((x) => ({ productId: x.productId, qty: x.qty, unitPrice: x.unitPrice, discountPct: 0 })),
      payment: { method: input.method, accountId: account?.id ?? "", amount: paidProds },
      opKey: `cmp-sale-${consultationId}`,
    });
    if (!sale.ok) return sale;
    cur = sale.db;
    saleInvoiceId = sale.data!.invoiceId;
    cur = { ...cur, invoices: cur.invoices.map((i) => (i.id === saleInvoiceId ? { ...i, campaignId: cmp.id, notes: `Campagne ${cmp.code} — produits vendus sur place` } : i)), payments: cur.payments.map((p) => (p.allocations.some((a) => a.invoiceId === saleInvoiceId) ? { ...p, campaignId: cmp.id } : p)) };
  }
  const pat = cur.patients.find((p) => p.id === patientId);
  return { ok: true, db: cur, message: `${pat?.name ?? "Animal"} enregistré : ${allLabels.join(", ")}.${input.paid ? ` ${Math.min(input.paid, total + prodTotal)} F encaissés.` : ""}${note}`, data: { consultationId, invoiceId, patientId, clientId } };
};

/** Bilan d'une campagne : animaux, clients (dont nouveaux), actes, facturé, encaissé, fiches à compléter. */
export function campaignStats(db: DemoDB, id: string) {
  const cons = db.consultations.filter((c) => c.campaignId === id);
  const invoices = db.invoices.filter((i) => i.campaignId === id && i.status !== "annulee");
  const billed = invoices.reduce((s, i) => s + i.lines.reduce((t, l) => t + l.qty * l.unitPrice * (1 - (l.discountPct || 0) / 100), 0), 0);
  const cashed = db.payments.filter((p) => p.campaignId === id).reduce((s, p) => s + p.amount, 0);
  const clients = new Set(cons.map((c) => c.clientId));
  const acts = new Map<string, { n: number; amount: number }>();
  for (const c of cons) for (const a of c.acts) acts.set(a.label, { n: (acts.get(a.label)?.n ?? 0) + a.qty, amount: (acts.get(a.label)?.amount ?? 0) + a.qty * a.unitPrice });
  const incomplete = cons.filter((c) => db.patients.find((p) => p.id === c.patientId)?.incomplete || db.clients.find((x) => x.id === c.clientId)?.incomplete).length;
  return {
    entries: cons.length,
    animals: new Set(cons.map((c) => c.patientId)).size,
    clients: clients.size,
    newClients: db.clients.filter((c) => c.campaignId === id).length,
    billed,
    cashed,
    acts: [...acts.entries()].map(([label, v]) => ({ label, ...v })).sort((a, b) => b.n - a.n),
    incomplete,
    consultations: cons,
  };
}
