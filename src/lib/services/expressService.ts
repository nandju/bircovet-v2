/**
 * Vente express (v136) : actes et produits encaissés tout de suite à partir de la fiche papier,
 * client et animal reliés maintenant ou plus tard, consultation ouverte en brouillon à remplir ensuite.
 * L'argent et le stock passent par la vente au comptoir ; relier un dossier ne change ni montant, ni stock.
 */
import { phoneKey } from "../clientActivity";
import { uid } from "../format";
import { fileOf, type ExpressRx } from "../express";
import { can, roleIn } from "../permissions";
import type { ActionCtx, DemoDB, Invoice, Patient, ServiceResult } from "../types";
import { createConsultation } from "./consultationsService";
import { audit, fail, must, produce, requireOnline, type Service } from "./core";
import { counterSale, type CounterSaleInput } from "./counterSaleService";
import { createPrescriptionOrder } from "./prescriptionsService";
import { admitPatient } from "./hospitalizationsService";
import { quickRegister } from "./quickRegisterService";

export interface ExpressSaleInput {
  who: { patientId?: string; owner?: string; phone?: string; pet?: string; species?: string; ref?: string; reason?: string; /** Créer la fiche tout de suite (nom, téléphone et animal connus). */ create?: boolean };
  vetId?: string;
  acts: NonNullable<CounterSaleInput["acts"]>;
  products: { productId: string; qty: number; unitPrice: number; discountPct: number }[];
  rx?: Omit<ExpressRx, "id">[];
  rxNote?: string;
  payment: CounterSaleInput["payment"];
  taxIds?: string[];
  /** v137 : date promise pour le reste. */
  dueDate?: string;
  /** v137 : l'animal reste hospitalisé après la consultation. */
  stay?: { cage: string; dailyRate: number };
  opKey: string;
}
type Out = { invoiceId: string; patientId?: string; consultationId?: string; stayId?: string };

const VETS = ["dg", "vet"] as const;
const saleOf = (d: Pick<DemoDB, "invoices">, id: string): Invoice => {
  const inv = must(d.invoices.find((x) => x.id === id), "Vente introuvable.");
  if (inv.kind !== "facture" || inv.channel !== "comptoir" || inv.status === "annulee" || inv.removedAt || inv.creditNoteIds.length) fail("Cette vente ne peut plus être reliée.");
  return inv;
};
const mayEdit = (ctx: ActionCtx, inv: Invoice) => {
  if (!can(ctx.user.roleId, "facturation", "create") || (!can(ctx.user.roleId, "facturation", "figures") && inv.authorId !== ctx.user.id && inv.saleInfo?.sellerId !== ctx.user.id)) fail("Vous ne pouvez relier que vos propres ventes.");
  if (inv.establishmentId !== ctx.establishmentId) fail("Cette vente a été faite dans un autre site.");
};

/** Rattache la vente au propriétaire et à l'animal, puis ouvre la consultation si le profil le permet. */
function attach(db: DemoDB, ctx: ActionCtx, invoiceId: string, patientId: string, vetId?: string): ServiceResult<Out> {
  const r = produce(db, (d) => {
    const inv = saleOf(d, invoiceId);
    mayEdit(ctx, inv);
    if (fileOf(d, inv)) fail("Cette vente a déjà sa consultation.");
    const p = must(d.patients.find((x) => x.id === patientId), "Animal introuvable.");
    const owner = must(d.clients.find((c) => c.id === p.ownerId), "Propriétaire introuvable.");
    const was = d.clients.find((c) => c.id === inv.clientId);
    if (inv.clientId !== owner.id) {
      if (!was?.isWalkIn) fail(`Cette vente est au nom de ${was?.name ?? "un autre client"} : choisissez un de ses animaux.`);
      for (const pay of d.payments) if (pay.clientId === inv.clientId && pay.allocations.length && pay.allocations.every((a) => a.invoiceId === inv.id)) pay.clientId = owner.id;
      inv.clientId = owner.id;
      // Le nom porté sur une facture normalisée (FNE) ne change jamais.
      if (!inv.fneNumber) inv.payerName = owner.payerName || owner.name;
      if (owner.lastActivityAt < inv.date) owner.lastActivityAt = inv.date;
    }
    inv.express = { ...inv.express, patientId: p.id, species: p.species, vetId: vetId || inv.express?.vetId, closedAt: undefined, closedById: undefined };
    audit(d, ctx, { module: "Facturation", action: "Vente reliée à un dossier", target: inv.code, oldValue: was?.name, newValue: `${owner.name} · ${p.name}` });
  });
  if (!r.ok) return r;
  return openFile(r.db, ctx, invoiceId);
}

function openFile(db: DemoDB, ctx: ActionCtx, invoiceId: string): ServiceResult<Out> {
  const inv = db.invoices.find((x) => x.id === invoiceId)!;
  const e = inv.express!, patientId = e.patientId!;
  let cur = db, consultationId: string | undefined;
  if (e.vetId && can(ctx.user.roleId, "consultations", "create")) {
    const c = createConsultation(cur, ctx, {
      patientId, clientId: inv.clientId, vetId: e.vetId, date: inv.validatedAt ?? inv.date, reason: e.reason || "Consultation papier", anamnesis: e.ref ? `Fiche papier n° ${e.ref}.` : "", exam: "", hypotheses: "", diagnosis: "", carePlan: "", observations: "", complementaryExams: "",
      financialStatus: "non_regle", context: "clinique", acts: [], fromQuickRx: true, paperOrigin: { invoice: inv.id },
    });
    if (!c.ok) return c;
    cur = c.db;
    consultationId = c.data;
  }
  if (e.rx?.length && !e.orderId) {
    // La posologie a été écrite par ce vétérinaire au moment de la vente : l'ordonnance garde son auteur.
    const author = cur.users.find((u) => u.id === e.rxById) ?? ctx.user;
    const o = createPrescriptionOrder(cur, { ...ctx, user: author }, {
      patientId, consultationId, vetId: e.vetId!, note: e.rxNote, sale: { invoiceId: inv.id },
      lines: e.rx.map((r) => ({ productId: r.productId, molecule: r.molecule, external: !r.productId || undefined, quantity: r.quantity, dose: r.dose, form: "", route: "", frequency: "", duration: "", instructions: r.note ?? "" })),
    });
    if (!o.ok) return o;
    const fixed = produce(o.db, (d) => {
      const rows = d.prescriptions.filter((x) => x.orderId === o.data).sort((a, b) => (a.lineNo ?? 0) - (b.lineNo ?? 0));
      rows.forEach((row, i) => {
        const taken = e.rx![i]!.taken;
        row.date = inv.validatedAt ?? row.date;
        if (row.external || taken >= row.quantity) return;
        // Pris en partie : le reste peut encore être remis plus tard.
        row.deliveries = taken > 0 ? row.deliveries.map((x) => ({ ...x, qty: taken })) : [];
        row.status = taken > 0 ? "partiellement_delivree" : "validee";
        if (!taken) row.saleInvoiceId = undefined;
      });
      d.invoices.find((x) => x.id === inv.id)!.express!.orderId = o.data;
    });
    if (!fixed.ok) return fixed;
    cur = fixed.db;
  } else if (e.orderId && consultationId) {
    const l = produce(cur, (d) => { for (const x of d.prescriptions) if (x.orderId === e.orderId && !x.consultationId) x.consultationId = consultationId; });
    if (!l.ok) return l;
    cur = l.db;
  }
  return { ok: true, db: cur, data: { invoiceId, patientId, consultationId }, message: consultationId ? "Vente reliée. La consultation est ouverte, à remplir quand vous voulez." : "Vente reliée à l'animal. Il reste à ouvrir la consultation." };
}

export const expressSale: Service<ExpressSaleInput, Out> = (db, ctx, input) => {
  const again = db.invoices.find((i) => i.express && i.notes.includes(`[${input.opKey}]`));
  if (again) return { ok: true, db, message: "Vente déjà enregistrée.", data: { invoiceId: again.id, patientId: again.express!.patientId, consultationId: fileOf(db, again)?.id } };
  const w = input.who, rx = (input.rx ?? []).filter((r) => r.productId || r.molecule?.trim());
  let cur = db, patientId = w.patientId;
  const checked = produce(db, (d) => {
    requireOnline(ctx, "Vente express");
    if (!input.acts.length && !input.products.length) fail("Ajoutez au moins un acte ou un produit.");
    if (rx.length) {
      if (!roleIn(ctx.user.roleId, VETS)) fail("Seul un vétérinaire peut écrire l'ordonnance.");
      if (!input.vetId) fail("Choisissez le vétérinaire qui prescrit.");
      for (const r of rx) {
        if (!r.dose.trim()) fail("Écrivez la posologie de chaque médicament de l'ordonnance, ou retirez-le de l'ordonnance.");
        if (!(r.quantity > 0) || !(r.taken >= 0) || r.taken > r.quantity) fail("Ordonnance : vérifiez les quantités.");
        if (r.productId && r.taken !== input.products.filter((p) => p.productId === r.productId).reduce((s, p) => s + p.qty, 0)) fail("La quantité emportée doit être celle du panier.");
      }
    }
    if (input.stay && !w.patientId && !w.create) fail("Pour hospitaliser, notez l'animal, le propriétaire et son téléphone.");
    if ((w.patientId || w.create) && !input.vetId) fail("Choisissez le vétérinaire responsable.");
    if (input.vetId && !roleIn(must(d.users.find((u) => u.id === input.vetId), "Vétérinaire introuvable.").roleId, VETS)) fail("Le responsable doit être un vétérinaire.");
  });
  if (!checked.ok) return checked;
  if (!patientId && w.create) {
    const known = db.clients.find((c) => !c.isWalkIn && c.status === "actif" && phoneKey(c.phone) === phoneKey(w.phone ?? ""));
    const r = quickRegister(cur, ctx, { clientId: known?.id, client: { name: w.owner ?? "", phone: w.phone ?? "" }, patient: { name: w.pet ?? "", species: w.species ?? "" } });
    if (!r.ok) return r;
    cur = r.db;
    patientId = r.data!.patientId;
  }
  const owner = patientId ? cur.patients.find((p) => p.id === patientId)?.ownerId : undefined;
  if (patientId && !owner) return { ok: false, error: "Animal introuvable." };
  const s = counterSale(cur, ctx, { clientId: owner, walkIn: { name: w.owner, phone: w.phone }, lines: input.products, acts: input.acts, payment: input.payment, taxIds: input.taxIds, species: w.species, purpose: w.reason, dueDate: input.dueDate, opKey: input.opKey });
  if (!s.ok) return s;
  const invoiceId = s.data!.invoiceId;
  const clean = (x?: string) => x?.trim() || undefined;
  const m = produce(s.db, (d) => {
    d.invoices.find((i) => i.id === invoiceId)!.express = {
      ref: clean(w.ref), owner: clean(w.owner), phone: clean(w.phone), pet: clean(w.pet), species: clean(w.species), reason: clean(w.reason), vetId: input.vetId || undefined, patientId,
      ...(rx.length ? { rx: rx.map((r) => ({ id: uid("erx"), productId: r.productId, molecule: clean(r.molecule), dose: r.dose.trim(), note: clean(r.note), quantity: r.quantity, taken: r.taken })), rxNote: clean(input.rxNote), rxById: ctx.user.id } : {}),
    };
  });
  if (!m.ok) return m;
  if (!patientId) return { ok: true, db: m.db, message: `${s.message ?? "Vente enregistrée."} À relier à l'animal quand vous voulez.`, data: { invoiceId } };
  const o = openFile(m.db, ctx, invoiceId);
  if (!o.ok) return o;
  if (input.stay) {
    const a = admitPatient(o.db, ctx, { patientId, reason: w.reason?.trim() || "Suite de la consultation", cage: input.stay.cage, vetId: input.vetId!, consentSigned: false, consentBy: "", dailyRate: input.stay.dailyRate, consultationId: o.data?.consultationId });
    if (!a.ok) return a;
    return { ok: true, db: a.db, message: `${s.message ?? "Vente enregistrée."} ${a.message ?? ""}`, data: { ...o.data!, stayId: a.data } };
  }
  return { ...o, message: `${s.message ?? "Vente enregistrée."} La fiche de consultation est à remplir plus tard.` };
};

/** Relier une vente déjà encaissée : animal existant, nouvel animal d'un client, ou nouveau client et son animal. */
export const linkExpress: Service<{ invoiceId: string; vetId?: string; patientId?: string; clientId?: string; client?: { name: string; phone: string }; patient?: { name: string; species: string; sex?: Patient["sex"] } }, Out> = (db, ctx, input) => {
  let cur = db, patientId = input.patientId;
  const inv = db.invoices.find((x) => x.id === input.invoiceId);
  const vetId = input.vetId || inv?.express?.vetId;
  if (!vetId) return { ok: false, error: "Choisissez le vétérinaire responsable." };
  if (!db.users.some((u) => u.id === vetId && roleIn(u.roleId, VETS))) return { ok: false, error: "Le responsable doit être un vétérinaire." };
  if (!patientId) {
    if (!input.patient) return { ok: false, error: "Choisissez l'animal." };
    const r = quickRegister(cur, ctx, { clientId: input.clientId, client: input.client, patient: input.patient });
    if (!r.ok) return r;
    cur = r.db;
    patientId = r.data!.patientId;
  }
  return attach(cur, ctx, input.invoiceId, patientId, vetId);
};

/** Simple vente, sans consultation à faire : la retirer de la liste (ou l'y remettre). */
export const closeExpress: Service<{ invoiceId: string; closed: boolean }> = (db, ctx, { invoiceId, closed }) =>
  produce(db, (d) => {
    const inv = must(d.invoices.find((x) => x.id === invoiceId), "Vente introuvable.");
    mayEdit(ctx, inv);
    if (!inv.express) fail("Cette vente n'est pas une vente express.");
    inv.express.closedAt = closed ? ctx.now : undefined;
    inv.express.closedById = closed ? ctx.user.id : undefined;
    audit(d, ctx, { module: "Facturation", action: closed ? "Vente express sans dossier" : "Vente express à relier", target: inv.code });
    return { message: closed ? "Vente retirée de la liste." : "Vente remise dans la liste." };
  });
