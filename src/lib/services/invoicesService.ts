import {guardRemoval} from "../removal";
import { can } from "../permissions";
import { rxUnitPrice } from "./prescriptionsService";
import { addMinimalClient } from "./quickRegisterService";
import { drawClinical } from "./clinicUseService";
import { applyMovement } from "./inventoryService";
import { pickLotsFEFO, docTotal, invoiceCredited, invoiceTotal, isActiveInvoice } from "../calc";
import { addDays, formatXOF, uid } from "../format";
import { belowFloor, effectiveUnit } from "../tariffs";
import type { ActionCtx, DemoDB, Invoice, InvoiceLine, InvoiceTax, Patient, Quote, TaxSettings } from "../types";
import { billingOperator, audit, fail, must, nextCode, produce, requireOnline, requireRole, today, type Service, checkOpenPeriod } from "./core";

function checkLines(lines: InvoiceLine[]) {
  if (!lines.length) fail("Au moins une ligne est requise.");
  for (const l of lines) {
    if (![l.qty,l.unitPrice,l.discountPct??0].every(Number.isFinite)) fail("Vérifiez la quantité, le prix et la remise.");
    if (!l.label.trim()) fail("Chaque ligne doit avoir un libellé.");
    if (!(l.qty > 0)) fail(`Quantité invalide sur « ${l.label} ».`);
    if (l.unitPrice < 0) fail(`Prix invalide sur « ${l.label} ».`);
    if (l.discountPct < 0 || l.discountPct > 100) fail(`Remise invalide sur « ${l.label} ».`);
  }
}

/**
 * Prix plancher des actes du tarif : en dessous, seul le DG peut accorder le prix.
 * (Au-dessus du plancher, la remise est déjà autorisée par le DG à travers le tarif.)
 */
function checkFloors(ctx: ActionCtx, lines: InvoiceLine[]) {
  if (ctx.user.roleId === "dg") return;
  const low = belowFloor(lines)[0];
  if (low) fail(`« ${low.label} » à ${formatXOF(Math.round(effectiveUnit(low)))} : sous le prix plancher (${formatXOF(low.floorUnit!)}). Seul le DG peut descendre en dessous.`);
}

/** Plus forte remise sur les lignes hors tarif (les actes du tarif sont encadrés par leur plancher). */
const maxDiscountOutsideTariff = (lines: InvoiceLine[]) => lines.reduce((m, l) => (l.floorUnit !== undefined ? m : Math.max(m, l.discountPct || 0)), 0);

/** Vérifie qu'aucune source (visite) n'est déjà présente sur une facture active ou brouillon. */
function assertSourcesFree(d: DemoDB, lines: InvoiceLine[], ignoreInvoiceId?: string) {
  for (const l of lines) {
    if (!l.source || l.source.kind === "vente") continue;
    const dup = d.invoices.find(
      (i) => i.id !== ignoreInvoiceId && i.kind === "facture" && i.status !== "annulee" && i.lines.some((x) => x.source?.kind === l.source!.kind && x.source?.id === l.source!.id),
    );
    if (dup && l.source.kind === "consultation") fail(`La visite ${l.source.label} est déjà facturée (${dup.code}).`);
  }
}

/** v133 : intitulé et commentaire d'un document, sans espaces inutiles (absents s'ils sont vides). */
const subject = (i: { title?: string; comment?: string }) => ({ ...(i.title?.trim() ? { title: i.title.trim().slice(0, 120) } : {}), ...(i.comment?.trim() ? { comment: i.comment.trim().slice(0, 1000) } : {}) });

export function buildInvoice(d: DemoDB, ctx: ActionCtx, i: { clientId: string; lines: InvoiceLine[]; notes?: string; quoteId?: string; dueDays?: number; floorsApproved?: boolean; taxes?: InvoiceTax[]; title?: string; comment?: string }): string {
  checkLines(i.lines);
  if (!i.floorsApproved) checkFloors(ctx, i.lines);
  assertSourcesFree(d, i.lines);
  const client = must(d.clients.find((c) => c.id === i.clientId), "Client introuvable.");
  const id = uid("inv");
  const code = nextCode(d, "invoice", d.settings.invoicePrefix);
  d.invoices.unshift({
    id,
    code,
    kind: "facture",
    clientId: client.id,
    payerName: client.payerName || client.name,
    establishmentId: ctx.establishmentId,
    date: today(ctx),
    dueDate: addDays(today(ctx), i.dueDays ?? (client.type === "entreprise" ? 30 : 7)),
    lines: i.lines.map((l) => ({ ...l, id: l.id || uid("il") })),
    status: "brouillon",
    authorId: ctx.user.id,
    creditNoteIds: [],
    quoteId: i.quoteId,
    ...(() => {
      const taxes = i.taxes ?? defaultTaxes(d);
      return taxes.length ? { taxes } : {};
    })(),
    fiscalStatus: "a_transmettre_backend",
    notes: i.notes ?? "",
    ...subject(i),
  });
  for (const l of i.lines) {
    if (l.source?.kind === "consultation") {
      const c = d.consultations.find((x) => x.id === l.source!.id);
      if (c) {
        c.invoiceId = id;
        c.financialStatus = "facture";
      }
    }
  }
  audit(d, ctx, { module: "Facturation", action: "Création de facture (brouillon)", target: code, newValue: String(docTotal(i.lines)) });
  return id;
}

/* ---------------- Devis ---------------- */

export const createQuote: Service<{ clientId: string; patientId?: string; lines: InvoiceLine[]; validDays: number; notes: string; packageId?: string; protocol?: Quote["protocol"]; prospect?: Quote["prospect"]; title?: string; comment?: string }, string> = (db, ctx, input) =>
  produce(db, (d) => {
    checkLines(input.lines);
    checkFloors(ctx, input.lines);
    // Sans client choisi : devis sans fiche ; le nom est facultatif (« Client de passage » par défaut).
    const prospect = !input.clientId ? { name: input.prospect?.name?.trim() || "Client de passage", phone: input.prospect?.phone?.trim() || undefined, animal: input.prospect?.animal?.trim() || undefined, species: input.prospect?.species || undefined } : undefined;
    if (!prospect) must(d.clients.find((c) => c.id === input.clientId), "Client introuvable.");
    const id = uid("quo");
    const code = nextCode(d, "quote", d.settings.quotePrefix);
    d.quotes.unshift({ id, code, clientId: prospect ? "" : input.clientId, patientId: prospect ? undefined : input.patientId, establishmentId: ctx.establishmentId, date: today(ctx), validUntil: addDays(today(ctx), input.validDays || 30), lines: input.lines, status: "brouillon", authorId: ctx.user.id, notes: input.notes, packageId: input.packageId, protocol: input.protocol, ...subject(input), ...(prospect ? { prospect } : {}) });
    audit(d, ctx, { module: "Facturation", action: "Création de devis", target: code });
    return { message: `Devis ${code} créé.`, data: id };
  });

/** Remplace l'intitulé et le commentaire, seulement s'ils sont fournis. */
function setSubject(doc: Pick<Quote, "title" | "comment">, i: { title?: string; comment?: string }) {
  const s = subject(i);
  if (i.title !== undefined) doc.title = s.title;
  if (i.comment !== undefined) doc.comment = s.comment;
}

/** v133 : intitulé et commentaire d'un devis ou d'une facture, à tout moment : ils ne changent ni montant, ni ligne, ni date. */
export const setDocSubject: Service<{ kind: "devis" | "facture"; id: string; title: string; comment: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    const doc: Quote | Invoice = must<Quote | Invoice>(input.kind === "devis" ? d.quotes.find((x) => x.id === input.id) : d.invoices.find((x) => x.id === input.id), "Document introuvable.");
    const seller = "saleInfo" in doc ? doc.saleInfo?.sellerId : undefined;
    if (!can(ctx.user.roleId, "facturation", "create") || (!can(ctx.user.roleId, "facturation", "figures") && doc.authorId !== ctx.user.id && seller !== ctx.user.id)) fail("Modification non autorisée.");
    const old = [doc.title, doc.comment].filter(Boolean).join(" · ");
    setSubject(doc, input);
    audit(d, ctx, { module: "Facturation", action: "Intitulé du document", target: doc.code, oldValue: old || undefined, newValue: [doc.title, doc.comment].filter(Boolean).join(" · ") || "(vide)" });
    return { message: "Intitulé enregistré." };
  });

export const updateQuote: Service<{ id: string; lines: InvoiceLine[]; notes: string; title?: string; comment?: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    const q = must(d.quotes.find((x) => x.id === input.id));
    if (q.status !== "brouillon") fail("Seul un devis brouillon est modifiable.");
    checkLines(input.lines);
    checkFloors(ctx, input.lines);
    q.lines = input.lines;
    q.notes = input.notes;
    setSubject(q, input);
    return { message: "Devis enregistré." };
  });

export const setQuoteStatus: Service<{ id: string; status: Quote["status"] }> = (db, ctx, { id, status }) =>
  produce(db, (d) => {
    const q = must(d.quotes.find((x) => x.id === id));
    if (q.status === "converti") fail("Devis déjà converti.");
    q.status = status;
    audit(d, ctx, { module: "Facturation", action: "Statut de devis", target: q.code, newValue: status });
    return { message: status === "envoye" ? "Devis marqué envoyé (simulation — aucun envoi réel)." : "Statut du devis mis à jour." };
  });

/**
 * Devis accepté → facture brouillon. Un devis sans fiche reçoit d'abord son client :
 * un client existant choisi, ou une fiche créée à partir du nom et du téléphone notés (et l'animal, s'il est indiqué).
 */
export const convertQuote: Service<{ id: string; clientId?: string; phone?: string }, string> = (db, ctx, { id, clientId, phone }) =>
  produce(db, (d) => {
    const q = must(d.quotes.find((x) => x.id === id));
    if (q.status === "converti") fail("Devis déjà converti en facture.");
    if (q.status !== "accepte") fail("Le devis doit être accepté avant conversion.");
    if (!q.clientId) {
      const p = must(q.prospect, "Client du devis introuvable.");
      if (clientId) q.clientId = must(d.clients.find((c) => c.id === clientId), "Client introuvable.").id;
      else {
        const c = addMinimalClient(d, ctx, { name: p.name, phone: phone?.trim() || p.phone || "" });
        q.clientId = c.id;
        audit(d, ctx, { module: "Clients", action: "Client créé depuis un devis", target: `${c.name} — ${q.code}` });
      }
      if (p.animal && p.species && !q.patientId) {
        const day = today(ctx);
        const pid = uid("pat");
        d.patients.unshift({ id: pid, code: nextCode(d, "patient", "PAT"), name: p.animal, species: p.species, breed: "", sex: "inconnu", birthDate: "", chip: "", passport: "", insurance: "", color: "", ownerId: q.clientId, ownerHistory: [{ clientId: q.clientId, from: day, reason: `Devis ${q.code}` }], allergies: [], alerts: [], vitalStatus: "vivant", vitals: [], vaccinations: [], notes: [], photos: [], exams: [], archived: false, createdAt: day, incomplete: true } as unknown as Patient);
        q.patientId = pid;
      }
    }
    const invId = buildInvoice(d, ctx, { clientId: q.clientId, lines: q.lines.map((l) => ({ ...l, id: uid("il") })), notes: `Issu du devis ${q.code}`, title: q.title ?? q.protocol?.name, comment: q.comment, quoteId: q.id, floorsApproved: true });
    q.status = "converti";
    q.invoiceId = invId;
    return { message: "Devis converti en facture brouillon.", data: invId };
  });

/* ---------------- Factures ---------------- */

export const createInvoice: Service<{ clientId: string; lines: InvoiceLine[]; notes: string; title?: string; comment?: string }, string> = (db, ctx, input) =>
  produce(db, (d) => {
    if (!billingOperator(ctx)) requireRole(ctx, ["dg", "vet", "accueil"], "facturation");
    const id = buildInvoice(d, ctx, input);
    return { message: "Facture brouillon créée.", data: id };
  });

export function recordChoices(d:DemoDB,inv:Invoice){
  const client=inv.clientId;
  const patient=(id:string)=>d.patients.find(x=>x.id===id)?.name??"";
  return [
    ...d.consultations.filter(c=>c.clientId===client&&!c.legacy).map(c=>({key:"consultations:"+c.id,label:"Consultation · "+c.code+" · "+patient(c.patientId)+" · "+c.date.slice(0,10),invoice:c.invoiceId,link:(id:string)=>{c.invoiceId=id;c.financialStatus="facture"}})),
    ...d.prescriptions.filter(r=>r.clientId===client&&r.status!=="annulee"&&!r.external).map(r=>({key:"prescriptions:"+r.id,label:"Ordonnance · "+(r.orderCode||r.code)+" · "+patient(r.patientId)+" · "+(d.products.find(p=>p.id===r.productId)?.name??r.form)+" · "+r.date.slice(0,10),invoice:r.billedInvoiceId||r.saleInvoiceId,link:(id:string)=>{r.billedInvoiceId=id}})),
    ...d.hospitalizations.filter(h=>h.clientId===client).map(h=>({key:"hospitalisation:"+h.id,label:"Soins hospitaliers · "+h.code+" · "+patient(h.patientId)+" · "+h.admittedAt.slice(0,10),invoice:h.invoiceId,link:(id:string)=>{h.invoiceId=id}})),
    ...(d.careCases??[]).filter(c=>d.farms.some(f=>f.id===c.farmId&&f.clientId===client)).map(c=>({key:"exploitations:"+c.id,label:"Soin d’élevage · "+c.code+" · "+c.species+" · "+(c.fieldMark||c.complaint),invoice:c.invoiceId,link:(id:string)=>{c.invoiceId=id}}))
  ];
}
function attachRecords(d:DemoDB,ctx:ActionCtx,inv:Invoice,keys:string[]){
  const role=ctx.user.roleId;
  if(!can(role,"facturation","create")||(!can(role,"facturation","figures")&&inv.authorId!==ctx.user.id&&inv.saleInfo?.sellerId!==ctx.user.id))fail("Facture non autorisée.");
  if(inv.kind!=="facture"||["annulee","ancien"].includes(inv.status)||inv.pairId||!keys.length)fail("Liaison indisponible.");
  const choices=recordChoices(d,inv);
  for(const key of new Set(keys)){
    const item=must(choices.find(x=>x.key===key),"Dossier introuvable pour ce client.");
    if(!can(role,key.split(":")[0] as import("../permissions").ModuleId,"read"))fail("Accès au dossier requis.");
    if(item.invoice)fail("Ce dossier est déjà lié à une facture.");
    item.link(inv.id);
    (inv.linkedRecords??=[]).push(key);
    audit(d,ctx,{module:"Facturation",action:"Dossier lié",target:inv.code,newValue:item.label});
  }
  return {message:"Dossiers liés sans changer les montants ni le stock."};
}

export const updateInvoiceDraft: Service<{id:string;attach:string[]}|{ id: string; lines: InvoiceLine[]; notes: string; dueDate: string; title?: string; comment?: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    const inv = must(d.invoices.find((x) => x.id === input.id));
    if(inv.dispatchRefs?.length)fail("Facture liée aux bons de livraison. Annulez le brouillon pour regrouper à nouveau.");
    if("attach" in input)return attachRecords(d,ctx,inv,input.attach);
    if (inv.status !== "brouillon" && inv.status !== "a_valider") fail("Facture validée : aucune modification silencieuse. Créez un avoir lié.");
    if(inv.herdUsage?.length)fail("Annulez le brouillon et reprenez la facturation depuis le bilan pour corriger les doses.");
    checkLines(input.lines);
    checkFloors(ctx, input.lines);
    assertSourcesFree(d, input.lines, inv.id);
    if(!can(ctx.user.roleId,"facturation","create")||(!can(ctx.user.roleId,"facturation","figures")&&inv.authorId!==ctx.user.id&&inv.saleInfo?.sellerId!==ctx.user.id))fail("Modification non autorisée.");
    audit(d,ctx,{module:"Facturation",action:"Correction de brouillon",target:inv.code,oldValue:JSON.stringify(inv.lines),newValue:JSON.stringify(input.lines)});
    inv.lines = input.lines;
    inv.notes = input.notes;
    setSubject(inv, input);
    inv.dueDate = input.dueDate;
    inv.status = "brouillon";
    return { message: "Brouillon de facture enregistré." };
  });

export const submitInvoice: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    const inv = must(d.invoices.find((x) => x.id === id));
    if (inv.status !== "brouillon") fail("Seul un brouillon peut être soumis.");
    inv.status = "a_valider";
    return { message: "Facture soumise à validation." };
  });

function issueHerdStock(d:DemoDB,ctx:ActionCtx,inv:Invoice) {
  if (!inv.herdRoundId) return;
  const m=inv.ruralMission?must(d.missions.find(m=>m.id===inv.ruralMission&&m.establishmentId===inv.establishmentId&&m.status!=="annulee"),"Mission indisponible."):undefined;
  const fromField=(id:string,qty:number,unit?:string,capacity?:number)=>{
    const lines=m?.stock.filter(l=>l.productId===id)??[];
    if(!lines.length)return false;
    let remaining=qty;
    for(const l of lines){
      if(l.reconciled||!!l.vol!==!!unit||l.vol&&(l.vol.unit!==unit||l.vol.capacity!==capacity))continue;
      const lot=must(d.lots.find(x=>x.id===l.lotId));
      if(lot.expiryDate<today(ctx)||["quarantaine","perime"].includes(lot.status))continue;
      const free=l.vol?l.vol.out-l.vol.used-l.vol.lost-l.vol.back-l.vol.billed:l.transferred-l.consumed-l.delivered-l.lost-l.returned;
      const take=Math.min(remaining,Math.round(free*1000)/1000);
      if(take<=0)continue;
      if(l.vol)l.vol.billed=Math.round((l.vol.billed+take)*1000)/1000;
      else{l.billed=(l.billed??0)+take;l.delivered+=take}
      (inv.terrainDraws??=[]).push({lineId:l.id,lotId:l.lotId,qty:take,unit:unit||"unité"});
      remaining=Math.round((remaining-take)*1000)/1000;
      if(!remaining)return true;
    }
    fail("Stock emporté insuffisant ou incompatible. Vérifiez le conditionnement et les quantités déjà déclarées. Aucune nouvelle sortie pharmacie.");
  };

  for(const u of inv.herdUsage??[]){
    const p=must(d.products.find(x=>x.id===u.productId&&x.status==="actif"),"Produit indisponible.");
    if(!p.clinicUse||p.clinicUse.unit!==u.unit||p.clinicUse.perStockUnit!==u.capacity)fail("Conditionnement modifié. Reprenez le bilan.");
    if(fromField(p.id,u.qty,u.unit,u.capacity)){
      u.left=m!.stock.filter(s=>!s.reconciled&&s.productId===p.id&&s.vol).reduce((sum,s)=>sum+s.vol!.out-s.vol!.used-s.vol!.lost-s.vol!.back-s.vol!.billed,0);
      u.wasted=0;
      continue;
    }
    const site={...ctx,establishmentId:inv.establishmentId};
    u.draws=drawClinical(d,site,p.id,u.qty,{kind:"facture",id:inv.id},"round-"+inv.id+"-"+p.id);
    u.left=0;
    u.wasted=0;
    for(const draw of u.draws){
      const c=must(d.openContainers?.find(x=>x.id===draw.containerId));
      if(c.capacity!==u.capacity)fail("Capacité du flacon entamé différente. Vérifiez le conditionnement.");
      if(c.remaining>0 && u.remainder==="discard"){
        u.wasted+=c.remaining;
        c.wasted=c.remaining;
        c.remaining=0;
        c.closedAt=ctx.now;
        c.closeReason="Reste écarté · "+inv.code;
      }
      u.left+=c.remaining;
    }
  }
  for (const [index,line] of inv.lines.entries()) {
    if (line.kind==="service" && !line.productId) continue;
    const p=must(d.products.find(x=>x.id===line.productId && x.status==="actif"),"Sélectionnez un produit actif du stock.");
    if (line.kind!=="produit" || !Number.isSafeInteger(line.qty) || line.qty<=0) fail("Vérifiez la quantité en unités de stock.");
    if(fromField(p.id,line.qty))continue;
    const pick=pickLotsFEFO(d,p.id,inv.establishmentId,line.qty,today(ctx));
    if (!pick.ok) fail(p.name+" : "+pick.error);
    for (const a of pick.allocations) applyMovement(d,ctx,{lotId:a.lotId,type:"delivrance",qty:-a.qty,
      ref:{kind:"facture",id:inv.id},note:"Bilan du troupeau · "+inv.code,opKey:["herd",inv.id,index,a.lotId].join("-")});
  }
}

/** Contrôles et validation d'un brouillon (prix plancher, remise, stock d'élevage). Le droit de valider est vérifié par l'appelant. */
export function validateDraft(d: DemoDB, ctx: ActionCtx, inv: Invoice): { message: string } {
  if (inv.status !== "brouillon" && inv.status !== "a_valider") fail("Facture déjà validée.");
  if (ctx.user.roleId !== "dg" && belowFloor(inv.lines).length && !inv.quoteId) fail("Un acte est sous son prix plancher : validation DG requise.");
  const disc = maxDiscountOutsideTariff(inv.lines);
  if (disc > d.settings.discountDelegationPct) {
    if (ctx.user.roleId !== "dg") fail(`Remise de ${disc} % hors délégation (${d.settings.discountDelegationPct} %) : validation DG requise.`);
    inv.discountApprovedById = ctx.user.id;
  }
  if(inv.dispatchPayers){
    const rows=inv.dispatchPayers;
    if(new Set(rows.map(r=>r.bl)).size!==inv.dispatchRefs?.length||rows.reduce((a,r)=>a+r.amount,0)!==invoiceTotal(inv))
      fail("Le total de la facture doit correspondre aux BL, taxes comprises.");
    for(const row of rows){
      const payment=d.payments.find(p=>p.clientId===row.clientId&&p.amount===row.amount&&p.allocations.length===1&&p.allocations[0].dispatchRef===row.bl);
      if(!payment||payment.allocations[0].invoiceId||payment.allocations[0].amount!==row.amount)fail("Enregistrez le règlement de "+row.bl+" dans Reconditionnement avant de valider.");
      payment.allocations[0].invoiceId=inv.id;
    }
  }
  issueHerdStock(d,ctx,inv);
  inv.status = "validee";
  inv.validatedById = ctx.user.id;
  inv.validatedAt = ctx.now;
  audit(d, ctx, { module: "Facturation", action: "Validation de facture", target: inv.code, newValue: String(docTotal(inv.lines)), decision: `Validée par ${ctx.user.name}${inv.discountApprovedById ? " (remise hors délégation approuvée DG)" : ""}` });
  return { message: `Facture ${inv.code} validée. Toute correction passera désormais par un avoir.` };
}

export const validateInvoice: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    if (!billingOperator(ctx, db.invoices.find((i) => i.id === id), true)) requireRole(ctx, ["dg", "accueil"], "validation de facture");
    requireOnline(ctx, "Validation de facture");
    return validateDraft(d, ctx, must(d.invoices.find((x) => x.id === id)));
  });

export const cancelInvoice: Service<{ id: string; reason: string;remove?:boolean }> = (db, ctx, { id, reason, remove }) =>
  produce(db, (d) => {
    const inv = must(d.invoices.find((x) => x.id === id));
    if(inv.kind==="facture")guardRemoval(d,ctx,"facture");
    if (!reason.trim()) fail("Motif requis.");
    if (inv.status !== "brouillon" && inv.status !== "a_valider") fail("Une facture validée ne s'annule pas : créez un avoir lié.");
    checkOpenPeriod(d, ctx, inv.date, "Annulation de facture");
    if(remove){
      if(inv.kind!=="facture"||!can(ctx.user.roleId,"facturation","create")||(!can(ctx.user.roleId,"facturation","figures")&&inv.authorId!==ctx.user.id&&inv.saleInfo?.sellerId!==ctx.user.id))fail("Suppression non autorisée.");
      inv.removedAt=ctx.now;
    }
    inv.status = "annulee";
    for(const rx of d.prescriptions)if(rx.billedInvoiceId===inv.id)rx.billedInvoiceId=undefined;
    for(const c of d.careCases??[]) if(c.invoiceId===inv.id)c.invoiceId=undefined;
    inv.correctionReason = reason;
    d.consultations.forEach((c) => {
      if (c.invoiceId === inv.id) {
        c.invoiceId = undefined;
        c.financialStatus = "non_regle";
      }
    });
    d.hospitalizations.forEach((h) => {
      // Seuls les soins de ce brouillon redeviennent à facturer ; les autres jours déjà facturés ne bougent pas.
      const own = h.invoiceId === inv.id;
      for (const c of h.careActs) if (c.billingLine && (c.billingLine.invoiceId === inv.id || (own && !c.billingLine.invoiceId))) { c.billingLine.status = "provisoire"; c.billingLine.invoiceId = undefined; }
      if (own) h.invoiceId = d.invoices.filter((i) => i.id !== inv.id && i.kind === "facture" && i.status !== "annulee" && i.lines.some((l) => l.source?.kind === "hospitalisation" && l.source.id === h.id)).sort((x, y) => y.date.localeCompare(x.date))[0]?.id;
    });
    audit(d, ctx, { module: "Facturation", action: "Annulation de brouillon", target: inv.code, reason });
    return { message: "Brouillon annulé ; les visites associées redeviennent facturables." };
  });

/** Avoir lié à la facture d'origine (qui reste consultable et inchangée). */
export const createCreditNote: Service<{ invoiceId: string; lines: InvoiceLine[]; reason: string }, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "accueil"], "émission d'avoir");
    requireOnline(ctx, "Émission d'avoir");
    const orig = must(d.invoices.find((x) => x.id === input.invoiceId));
    if (orig.kind !== "facture" || !isActiveInvoice(orig)) fail("Un avoir ne peut être émis que sur une facture validée.");
    if (!input.reason.trim()) fail("Le motif de correction est obligatoire.");
    checkLines(input.lines);
    // Le droit fixe (timbre) reste acquis : l'avoir ne reprend que les taxes en pourcentage.
    const creditTaxes = orig.taxes?.filter((t) => !t.brackets?.length);
    const amount = invoiceTotal({ lines: input.lines, taxes: creditTaxes });
    const max = invoiceTotal(orig) - invoiceCredited(d, orig.id);
    if (amount > max) fail(`Montant de l'avoir supérieur au montant restant créditable (${max}).`);
    const id = uid("inv");
    const code = nextCode(d, "creditNote", "DEMO-AV");
    d.invoices.unshift({
      id,
      code,
      kind: "avoir",
      clientId: orig.clientId,
      payerName: orig.payerName,
      establishmentId: orig.establishmentId,
      date: today(ctx),
      dueDate: today(ctx),
      lines: input.lines.map((l) => ({ ...l, id: uid("il") })),
      ...(creditTaxes?.length ? { taxes: creditTaxes.map((t) => ({ ...t })) } : {}),
      status: "validee",
      authorId: ctx.user.id,
      validatedById: ctx.user.id,
      validatedAt: ctx.now,
      originalInvoiceId: orig.id,
      creditNoteIds: [],
      correctionReason: input.reason,
      fiscalStatus: "a_transmettre_backend",
      notes: `Avoir sur ${orig.code}`,
    });
    orig.creditNoteIds.push(id);
    audit(d, ctx, { module: "Facturation", action: "Émission d'avoir", target: `${code} → ${orig.code}`, newValue: String(amount), reason: input.reason });
    return { message: `Avoir ${code} émis et lié à ${orig.code}.`, data: id };
  });

/* ---------------- Facturation regroupée ---------------- */

export function billableConsultations(db: DemoDB, clientId: string) {
  return db.consultations.filter((c) => c.clientId === clientId && !c.invoiceId && !c.legacy && c.acts.length > 0);
}

/** Lignes d'ordonnance d'une consultation fournies par la clinique et pas encore facturées. */
export const clinicRxToBill = (db: Pick<DemoDB, "prescriptions" | "products">, consultationId: string) =>
  db.prescriptions.filter((rx) => rx.consultationId === consultationId && !rx.external && !!rx.productId && rx.status !== "annulee" && !rx.saleInvoiceId && !rx.billedInvoiceId && db.products.some((p) => p.id === rx.productId));

interface GroupedInput { clientId: string; consultationIds: string[]; split?: boolean; /** v128 : sans les médicaments, vendus au comptoir (le stock sort à la vente). */ actsOnly?: boolean }
export function groupedInvoice(d: DemoDB, ctx: ActionCtx, { clientId, consultationIds, split, actsOnly }: GroupedInput): { message: string; data: string } {
  if (!billingOperator(ctx)) requireRole(ctx, ["dg", "vet", "accueil"], "facturation");
  if (!consultationIds.length) fail("Sélectionnez au moins une visite.");
  const unique = Array.from(new Set(consultationIds));
  if (unique.length !== consultationIds.length) fail("Une visite a été sélectionnée deux fois.");
  const lines: InvoiceLine[] = [];
  const billed: string[] = [];
  for (const cid of unique) {
    const c = must(d.consultations.find((x) => x.id === cid));
    if (c.clientId !== clientId) fail(`${c.code} n'appartient pas à ce payeur.`);
    if (c.invoiceId) fail(`La visite ${c.code} est déjà facturée.`);
    if (c.legacy) fail(`La visite ${c.code} est hors comptabilité (facturée avant Cliva).`);
    const pName = d.patients.find((p) => p.id === c.patientId)?.name ?? "";
    // Produits injectés ou administrés : une ligne « Soins » pour le client (le détail reste dans le dossier médical),
    // sauf si la clinique choisit de les détailler.
    const careIds = new Set((c.administered ?? []).map((x) => x.id));
    const grouped = !d.settings.careInvoiceDetail && careIds.size > 0;
    let care = 0;
    for (const a of c.acts) {
      if (grouped && careIds.has(a.id)) {
        care += a.qty * a.unitPrice;
        continue;
      }
      lines.push({ id: uid("il"), label: `${a.label} — ${pName} (${c.date.slice(0, 10)})`, kind: "service", qty: a.qty, unitPrice: a.unitPrice, discountPct: 0, source: { kind: "consultation", id: c.id, label: c.code }, tariffId: a.tariffId, floorUnit: a.floorUnit });
    }
    if (grouped && care > 0) lines.push({ id: uid("il"), label: `Soins — ${pName} (${c.date.slice(0, 10)})`, kind: "service", qty: 1, unitPrice: Math.round(care), discountPct: 0, source: { kind: "consultation", id: c.id, label: c.code } });
    // Produits de l'ordonnance fournis par la clinique : facturés avec la consultation (ceux à acheter en pharmacie, non).
    for (const rx of actsOnly ? [] : clinicRxToBill(d, c.id)) {
      const prod = d.products.find((p) => p.id === rx.productId)!;
      lines.push({ id: uid("il"), label: `${prod.brandName ?? prod.name} — ${pName} (ordonnance ${rx.orderCode ?? rx.code})`, kind: "produit", productId: prod.id, qty: rx.quantity, unitPrice: rxUnitPrice(d, rx), discountPct: 0, source: { kind: "consultation", id: c.id, label: c.code } });
      billed.push(rx.id);
    }
  }
  const invId = buildInvoice(d, ctx, { clientId, lines, notes: `Facture regroupée de ${unique.length} visite(s)` });
  for (const id of billed) { const rx = d.prescriptions.find((x) => x.id === id); if (rx) rx.billedInvoiceId = invId; }
  const inv = d.invoices.find((x) => x.id === invId)!;
  if ((split ?? d.settings.splitSales) && inv.lines.some((l) => l.kind === "produit") && inv.lines.some((l) => l.kind !== "produit")) {
    const second = splitDraft(d, ctx, invId);
    return { message: `Deux documents créés : ${inv.code} (consultation et actes) et ${d.invoices.find((x) => x.id === second)!.code} (pharmacie et produits).`, data: invId };
  }
  return { message: `Document de vente créé (${unique.length} visite(s)).`, data: invId };
}
export const createGroupedInvoice: Service<GroupedInput, string> = (db, ctx, input) => produce(db, (d) => groupedInvoice(d, ctx, input));

/* ---------------- Pro forma (document commercial non engageant) ---------------- */

/** Pro forma : hors balance, sans règlement — convertible en facture brouillon. */
export const createProforma: Service<{ clientId: string; lines: InvoiceLine[]; notes: string; title?: string; comment?: string }, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet", "accueil"], "facturation");
    checkLines(input.lines);
    checkFloors(ctx, input.lines);
    const client = must(d.clients.find((c) => c.id === input.clientId), "Client requis.");
    const id = uid("inv");
    const code = nextCode(d, "proforma", "DEMO-PF");
    d.invoices.unshift({
      id,
      code,
      kind: "proforma",
      clientId: client.id,
      payerName: client.payerName || client.name,
      establishmentId: ctx.establishmentId,
      date: today(ctx),
      dueDate: today(ctx),
      lines: input.lines.map((l) => ({ ...l, id: l.id || uid("il") })),
      status: "validee",
      authorId: ctx.user.id,
      creditNoteIds: [],
      fiscalStatus: "non_concerne_demo",
      fneStatus: "non_renseigne",
      notes: input.notes,
      ...subject(input),
    });
    audit(d, ctx, { module: "Facturation", action: "Émission de facture pro forma", target: code });
    return { message: `Pro forma ${code} émis (document non engageant — hors comptabilité).`, data: id };
  });

/** Conversion pro forma → facture brouillon liée (sans double comptabilisation). */
export const convertProforma: Service<{ id: string }, string> = (db, ctx, { id }) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "accueil"], "conversion de pro forma");
    const pf = must(d.invoices.find((x) => x.id === id));
    if (pf.kind !== "proforma") fail("Ce document n'est pas un pro forma.");
    if (pf.convertedToInvoiceId) fail("Ce pro forma est déjà converti en facture.");
    const invId = buildInvoice(d, ctx, { clientId: pf.clientId, lines: pf.lines.map((l) => ({ ...l, id: uid("il"), source: undefined })), notes: `Issu du pro forma ${pf.code}`, title: pf.title, comment: pf.comment });
    pf.convertedToInvoiceId = invId;
    audit(d, ctx, { module: "Facturation", action: "Conversion pro forma → facture", target: `${pf.code} → ${d.invoices.find((x) => x.id === invId)?.code}` });
    return { message: "Facture brouillon créée à partir du pro forma.", data: invId };
  });

/** Distinction FNE / hors FNE — champ informatif, conformité réelle non simulée. */
export const setFneStatus: Service<{ id: string; fne: NonNullable<Invoice["fneStatus"]> }> = (db, ctx, { id, fne }) =>
  produce(db, (d) => {
    const inv = must(d.invoices.find((x) => x.id === id));
    if (inv.kind !== "facture") fail("La distinction FNE concerne les factures.");
    inv.fneStatus = fne;
    audit(d, ctx, { module: "Facturation", action: "Distinction FNE", target: inv.code, newValue: fne });
    return { message: "Marquage FNE enregistré (informatif — la conformité FNE n'est pas simulée)." };
  });

/** Enregistre le numéro FNE de la facture (saisi depuis la plateforme DGI) ; la facture est alors marquée FNE. */
export const setFneNumber: Service<{ id: string; number: string }> = (db, ctx, { id, number }) =>
  produce(db, (d) => {
    const inv = must(d.invoices.find((x) => x.id === id));
    if(inv.dispatchRefs?.length&&!isActiveInvoice(inv))fail("Validez la facture groupée avant la saisie FNE.");
    if (inv.kind !== "facture") fail("Le numéro FNE concerne les factures.");
    const n = number.trim().toUpperCase();
    if (n && d.invoices.some((x) => x.id !== id && x.fneNumber === n)) fail(`Ce numéro FNE est déjà utilisé par la facture ${d.invoices.find((x) => x.fneNumber === n)?.code}.`);
    const old = inv.fneNumber;
    inv.fneNumber = n || undefined;
    if (n) inv.fneStatus = "fne";
    audit(d, ctx, { module: "Facturation", action: "Numéro FNE", target: inv.code, oldValue: old ?? "—", newValue: n || "—" });
    return { message: n ? `Numéro FNE ${n} enregistré.` : "Numéro FNE retiré." };
  });

/* ---------------- Taxes ---------------- */

/** Taxes cochées par défaut dans le régime de la clinique. */
export function defaultTaxes(d: DemoDB): InvoiceTax[] {
  const t = d.settings.tax;
  if (!t) return [];
  return t.taxes.filter((x) => t.defaultIds.includes(x.id)).map((x) => ({ ...x }));
}

function cleanTaxes(list: InvoiceTax[]): InvoiceTax[] {
  return list
    .filter((t) => t.label.trim())
    .map((t) => {
      if (!(t.ratePct >= 0 && t.ratePct <= 50)) fail(`Taux de « ${t.label} » : entre 0 et 50 %.`);
      const brackets = t.brackets?.filter((b) => b.amount >= 0).map((b) => ({ upTo: b.upTo != null && b.upTo > 0 ? Math.round(b.upTo) : null, amount: Math.round(b.amount) }));
      if (brackets && !brackets.length) fail(`« ${t.label} » : au moins une tranche.`);
      if (brackets && brackets.filter((b) => b.upTo == null).length > 1) fail(`« ${t.label} » : une seule tranche « au-delà ».`);
      return { id: t.id || uid("tax"), label: t.label.trim().slice(0, 40), ratePct: brackets ? 0 : Math.round(t.ratePct * 100) / 100, ...(brackets ? { brackets: brackets.sort((a, b) => (a.upTo ?? Infinity) - (b.upTo ?? Infinity)) } : {}) };
    });
}

/** Régime fiscal et taxes de la clinique (DG). Les factures déjà validées gardent leurs taxes. */
export const saveTaxSettings: Service<TaxSettings> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "régime fiscal");
    const taxes = cleanTaxes(input.taxes);
    d.settings.tax = { regime: input.regime.trim().slice(0, 60), taxes, defaultIds: input.defaultIds.filter((id) => taxes.some((t) => t.id === id)) };
    audit(d, ctx, { module: "Facturation", action: "Régime fiscal", target: "Paramètres", newValue: `${d.settings.tax.regime} · ${taxes.map((t) => (t.brackets ? `${t.label} par tranche` : `${t.label} ${t.ratePct} %`)).join(", ") || "aucune taxe"}` });
    return { message: "Régime fiscal enregistré. Il s'applique aux nouvelles factures." };
  });

/** Appliquer ou non chaque taxe à une facture en brouillon (selon le client ou la vente). */
export const setInvoiceTaxes: Service<{ id: string; taxIds: string[] }> = (db, ctx, input) =>
  produce(db, (d) => {
    const inv = must(d.invoices.find((x) => x.id === input.id));
    if (inv.status !== "brouillon" && inv.status !== "a_valider") fail("Facture validée : les taxes ne changent plus. Passez par un avoir.");
    const catalogue = [...(d.settings.tax?.taxes ?? []), ...(inv.taxes ?? [])];
    const taxes = [...new Map(catalogue.filter((t) => input.taxIds.includes(t.id)).map((t) => [t.id, { ...t }])).values()];
    inv.taxes = taxes.length ? taxes : undefined;
    audit(d, ctx, { module: "Facturation", action: "Taxes de la facture", target: inv.code, newValue: taxes.map((t) => `${t.label} ${t.ratePct} %`).join(", ") || "sans taxe" });
    return { message: taxes.length ? `Taxes appliquées : ${taxes.map((t) => t.label).join(", ")}.` : "Facture sans taxe." };
  });

/** Le DG a vérifié une vente faite sans son accord (remise hors délégation…). Les corrections passent par un avoir. */
export const markInvoiceReviewed: Service<{ id: string; note?: string }> = (db, ctx, { id, note }) =>
  produce(db, (d) => {
    if (ctx.user.roleId !== "dg") fail("Seul le DG vérifie ces ventes.");
    const inv = must(d.invoices.find((x) => x.id === id));
    if (!inv.review || inv.review.doneAt) fail("Rien à vérifier sur cette vente.");
    inv.review = { ...inv.review, doneAt: ctx.now, doneById: ctx.user.id };
    audit(d, ctx, { module: "Facturation", action: "Vente vérifiée", target: inv.code, decision: note?.trim() || "Acceptée" });
    return { message: "Vente vérifiée." };
  });

/* ---------------- Un ou deux documents : actes d'un côté, pharmacie et stock de l'autre ---------------- */

export const PART_LABEL: Record<NonNullable<Invoice["part"]>, string> = { actes: "Consultation et actes", produits: "Pharmacie et produits" };

/** Sépare un brouillon : les lignes de produits (pharmacie, stock) passent dans un second document lié. Renvoie l'id du second. */
export function splitDraft(d: DemoDB, ctx: ActionCtx, id: string): string {
  const inv = must(d.invoices.find((x) => x.id === id), "Document introuvable.");
  if(inv.linkedRecords?.length)fail("Facture liée à des dossiers. Conservez le document unique.");
  if (inv.herdRoundId) fail("Conservez une facture unique pour ce bilan.");
  if (inv.kind !== "facture") fail("Seul un document de vente se sépare.");
  if (inv.status !== "brouillon" && inv.status !== "a_valider") fail("Document validé : il ne se sépare plus (avoir si besoin).");
  if (inv.pairId) fail("Ce document est déjà séparé.");
  const prods = inv.lines.filter((l) => l.kind === "produit");
  const acts = inv.lines.filter((l) => l.kind !== "produit");
  if (!prods.length || !acts.length) fail(prods.length ? "Ce document ne contient que des produits : rien à séparer." : "Ce document ne contient que des actes : rien à séparer.");
  const newId = uid("inv");
  const code = nextCode(d, "invoice", d.settings.invoicePrefix);
  const copy: Invoice = { ...structuredClone(inv), id: newId, code, lines: prods, pairId: inv.id, part: "produits", creditNoteIds: [], review: undefined };
  inv.lines = acts;
  inv.pairId = newId;
  inv.part = "actes";
  d.invoices.splice(d.invoices.indexOf(inv) + 1, 0, copy);
  // Ce qui suit les produits : ordonnances facturées, sorties de stock de la vente.
  for (const rx of d.prescriptions) if (rx.billedInvoiceId === inv.id) rx.billedInvoiceId = newId;
  for (const mv of d.movements) if (mv.ref?.kind === "facture" && mv.ref.id === inv.id) mv.ref = { kind: "facture", id: newId };
  audit(d, ctx, { module: "Facturation", action: "Vente séparée en deux documents", target: `${inv.code} (actes) + ${code} (pharmacie et produits)` });
  return newId;
}

export const splitInvoice: Service<{ id: string }, string> = (db, ctx, { id }) =>
  produce(db, (d) => {
    const newId = splitDraft(d, ctx, id);
    const a = d.invoices.find((x) => x.id === id)!;
    const b = d.invoices.find((x) => x.id === newId)!;
    return { message: `Deux documents : ${a.code} (consultation et actes, ${docTotal(a.lines).toLocaleString("fr-FR")} F) et ${b.code} (pharmacie et produits, ${docTotal(b.lines).toLocaleString("fr-FR")} F).`, data: newId };
  });

/** Regroupe les deux documents d'une vente séparée (tant qu'ils ne sont pas validés). */
export const mergeInvoices: Service<{ id: string }, string> = (db, ctx, { id }) =>
  produce(db, (d) => {
    const one = must(d.invoices.find((x) => x.id === id), "Document introuvable.");
    const two = must(d.invoices.find((x) => x.id === one.pairId), "Document lié introuvable.");
    for (const x of [one, two]) if (x.status !== "brouillon" && x.status !== "a_valider") fail(`${x.code} est validé : les deux documents restent séparés.`);
    const main = one.part === "produits" ? two : one;
    const other = main === one ? two : one;
    main.lines = [...main.lines, ...other.lines];
    main.pairId = undefined;
    main.part = undefined;
    main.status = "brouillon";
    for (const rx of d.prescriptions) if (rx.billedInvoiceId === other.id) rx.billedInvoiceId = main.id;
    for (const mv of d.movements) if (mv.ref?.kind === "facture" && mv.ref.id === other.id) mv.ref = { kind: "facture", id: main.id };
    other.status = "annulee";
    other.correctionReason = `Regroupé dans ${main.code}`;
    other.lines = [];
    audit(d, ctx, { module: "Facturation", action: "Documents regroupés", target: `${other.code} → ${main.code}` });
    return { message: `Un seul document : ${main.code} (${docTotal(main.lines).toLocaleString("fr-FR")} F). ${other.code} est annulé.`, data: main.id };
  });
