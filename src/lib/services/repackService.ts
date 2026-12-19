/**
 * Reconditionnement en pharmacie : on ouvre un conditionnement d'origine (ex. flacon de 100 ml)
 * et on le répartit en unités de détail (ex. 10 × 10 ml) qui se vendent comme des articles ordinaires.
 * - Le conditionnement d'origine sort du stock (traçé « ouvert pour le détail »).
 * - Les unités entrent dans un lot qui garde le numéro de lot et la péremption d'origine
 *   (raccourcie à la durée d'utilisation après ouverture si elle est renseignée).
 * - Chaque unité porte sa part du coût d'achat : la marge se suit sans double comptage.
 */
import { accountBalance, lotBlockReason } from "../calc";
import { repackStats,repackProof,bottleSummary } from "../repack";
import { addDays, uid } from "../format";
import {can} from "../permissions";
import {buildInvoice,defaultTaxes} from "./invoicesService";
import type { ActionCtx,DemoDB,Product } from "../types";
import { audit, fail, must, nextCode, positive, produce, requireRole, today, type Service } from "./core";
import { applyMovement } from "./inventoryService";

const ROLES = ["dg", "vet", "accueil", "assistant"] as const;

export interface RepackItemInput {
  parentId: string;
  perParent: number;
  /** Contenance d'une unité de détail, ex. « 10 ml ». */
  sizeLabel: string;
  salePrice: number;
  inUseDays?: number;
}

/** Crée l'article de détail rattaché au produit d'origine (une seule fois par produit et contenance). */
export const createRepackItem: Service<RepackItemInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet", "accueil"], "création d'un article au détail");
    const parent = must(d.products.find((p) => p.id === input.parentId), "Produit d'origine introuvable.");
    if (parent.repack) fail("Ce produit est déjà un article au détail : choisissez le conditionnement d'origine.");
    if (!Number.isInteger(input.perParent) || input.perParent < 2 || input.perParent > 1000) fail("Nombre d'unités par conditionnement : entre 2 et 1000.");
    const size = input.sizeLabel.trim();
    if (!size) fail("Indiquez la contenance d'une unité (ex. 10 ml).");
    positive(input.salePrice, "Prix de vente de l'unité");
    if (input.inUseDays !== undefined && (!Number.isInteger(input.inUseDays) || input.inUseDays < 1)) fail("Durée après ouverture invalide.");
    const dup = d.products.find((p) => p.repack?.parentId === parent.id && p.repack.sizeLabel.toLowerCase() === size.toLowerCase() && p.status === "actif");
    if (dup) fail(`L'article au détail « ${dup.name} » existe déjà.`);
    const n = d.products.filter((p) => p.repack?.parentId === parent.id).length + 1;
    const id = uid("prd");
    const child: Product = {
      ...parent,
      id,
      code: `${parent.code}-D${n}`,
      // Même nom que le produit d'origine, avec la contenance : c'est ce qui apparaît sur la facture.
      name: `${parent.name} — ${size}`,
      brandName: parent.brandName ? `${parent.brandName} — ${size}` : undefined,
      purchaseUnit: size,
      stockUnit: size,
      saleUnit: size,
      conversion: 1,
      alertThreshold: 0,
      purchasePrice: Math.round(parent.purchasePrice / input.perParent),
      salePrice: Math.round(input.salePrice),
      repack: { parentId: parent.id, perParent: input.perParent, sizeLabel: size, inUseDays: input.inUseDays },
      status: "actif",
    };
    if (!child.brandName) delete child.brandName;
    d.products.push(child);
    audit(d, ctx, { module: "Pharmacie", action: "Article au détail créé", target: `${child.code} — ${child.name}`, newValue: `${input.perParent} × ${size} par ${parent.stockUnit.toLowerCase()}` });
    return { message: `Article au détail créé : ${child.name}.`, data: id };
  });

export interface RepackInput {
  childProductId: string;
  parentLotId: string;
  parentQty: number;
  note?: string;
  opKey: string;
}

/** Ouvre des conditionnements d'origine et met les unités au détail. */
type DispatchInput={opId:string;payerId?:string;bottle?:number;clientId:string;opKey:string;quantity:number;cashId?:string;bl?:string;action:"deliver"|"bill"|"pay"};
function dispatchDetail(d:DemoDB,ctx:ActionCtx,input:DispatchInput){
  if(!can(ctx.user.roleId,"facturation","create")||!can(ctx.user.roleId,"stock","update"))fail("Droits de facturation et de stock requis.");
  const op=must(d.repackagings?.find(x=>x.id===input.opId),"Reconditionnement introuvable.");
  if(op.establishmentId!==ctx.establishmentId||!input.opKey.trim())fail("Établissement ou référence invalide.");
  const client=must(d.clients.find(c=>c.id===input.clientId&&c.status==="actif"&&!c.isWalkIn),"Sélectionnez un client identifié.");
  const parent=must(d.products.find(p=>p.id===op.parentProductId));
  const child=must(d.products.find(p=>p.id===op.childProductId));
  const lot=must(d.lots.find(l=>l.id===op.childLotId&&l.productId===child.id&&l.establishmentId===ctx.establishmentId));
  const slips=op.bons??(op.bons=[]);
  const old=slips.find(b=>b.key===input.opKey);
  if(old)return {message:"BL déjà enregistré.",data:old.invoiceId||old.code};
  const active=(id?:string)=>id&&d.invoices.some(i=>i.id===id&&i.status!=="annulee");
  const prior=slips.find(b=>b.billKey===input.opKey&&active(b.invoiceId));
  if(prior)return {message:"Facture déjà créée.",data:prior.invoiceId!};
  const bottle=input.bottle??1;
  if(!Number.isSafeInteger(bottle)||bottle<1||bottle>op.parentQty)fail("Flacon introuvable.");
  const payer=must(d.clients.find(c=>c.id===(input.payerId||client.id)&&c.status==="actif"&&!c.isWalkIn),"Payeur identifié requis.");
  const before=bottleSummary(op,bottle);
  function collect(b:(typeof slips)[number]){
    if(!can(ctx.user.roleId,"encaissement","create"))fail("Encaissement non autorisé.");
    const cash=must(d.accounts.find(a=>a.id===input.cashId&&a.type==="caisse"&&a.establishmentId===ctx.establishmentId),"Choisissez une caisse de cet établissement.");
    if(b.paymentId||d.payments.some(p=>p.allocations.some(a=>a.dispatchRef===b.code)))fail("BL déjà réglé.");
    if(active(b.invoiceId)&&!d.invoices.some(i=>i.id===b.invoiceId&&i.dispatchPayers?.some(a=>a.bl===b.code)&&["brouillon","a_valider"].includes(i.status)))fail("Utilisez la facture existante.");
    const amount=b.qty*b.unitPrice;
    b.paymentId=uid("pay");
    d.payments.unshift({id:b.paymentId,code:nextCode(d,"payment","DEMO-ENC"),date:today(ctx),clientId:b.payerId||b.clientId,
      amount,method:"especes",accountId:cash.id,kind:"reglement",allocations:[{dispatchRef:b.code,amount}],
      reference:b.code,userId:ctx.user.id,opKey:"bl-pay-"+b.code,note:"Règlement du BL · "+b.code});
    audit(d,ctx,{module:"Encaissement",action:"Règlement du BL",target:b.code,newValue:amount+" F · "+cash.name});
  }
  if(input.action==="pay"){
    const b=must(before.slips.find(b=>b.code===input.bl&&b.clientId===client.id),"BL introuvable.");
    collect(b);
    return {message:b.code+" · règlement enregistré.",data:b.code};
  }
  if(input.action==="deliver"){
    if(input.quantity>before.remaining)fail("Quantité supérieure au reste de ce flacon.");
    const qty=input.quantity;
    if(!Number.isSafeInteger(qty)||qty<=0||qty>lot.qtyAvailable||child.status!=="actif")fail("Quantité ou stock disponible invalide.");
    if(!(op.childSalePrice>0&&op.parentSalePrice>0))fail("Vérifiez les prix du reconditionnement.");
    const code=nextCode(d,"repackDelivery","BL-RCD");
    const move=applyMovement(d,ctx,{lotId:lot.id,qty:-qty,type:"delivrance",ref:{kind:"reconditionnement",id:op.id},
      note:code+" · "+op.code+" · "+client.code,opKey:"bl-rcd-"+op.id+"-"+input.opKey});
    slips.push({code,move,clientId:client.id,bottle,payerId:payer.id,customer:client.name,date:ctx.now,qty,unitPrice:op.childSalePrice,key:input.opKey});
    if(input.cashId)collect(slips[slips.length-1]);
    audit(d,ctx,{module:"Pharmacie",action:"Livraison au détail",target:code,newValue:op.code+" · "+client.code+" · "+qty+" × "+child.name});
  }else if(input.action!=="bill")fail("Action non reconnue.");
  const summary=bottleSummary(op,bottle);
  const refsAtThreshold=summary.parts.map(b=>b.code).join(", ");
  const unbilled=summary.slips.filter(b=>!active(b.invoiceId));
  if(input.action==="deliver"){
    const last=summary.slips[summary.slips.length-1];
    if(!summary.reached||before.reached)return {message:last.code+" · cumul du flacon "+summary.total+" F · "+(summary.reached?"surplus "+summary.extra+" F":"seuil "+op.parentSalePrice+" F"),data:last.code};
    audit(d,ctx,{module:"Facturation",action:"Seuil du flacon atteint",target:summary.ref,newValue:refsAtThreshold+" · "+summary.total+" F"});
    if(unbilled.length!==summary.parts.length){
      return {message:summary.ref+" · seuil atteint, récapitulatif disponible. Facturez les BL restants par payeur.",data:last.code};
    }
  }
  const group=summary.reached&&summary.parts.every(b=>!active(b.invoiceId));
  const pending=group?summary.parts:unbilled.filter(b=>(b.payerId||b.clientId)===payer.id);
  if(!pending.length)fail("Aucun bon à facturer pour ce client.");
  const qty=pending.reduce((n,b)=>n+b.qty,0);
  const total=pending.reduce((n,b)=>n+b.qty*b.unitPrice,0);
  const refs=pending.map(b=>b.code).join(", ");
  const lineId=uid("il");
  const label=parent.name+" — détail "+(child.repack?.sizeLabel||child.saleUnit)+" · lot "+lot.ref;
  const ids=new Set(pending.map(b=>b.payerId||b.clientId));
  const multi=ids.size>1;
  const account=must(d.clients.find(c=>c.id===(pending[0].payerId||pending[0].clientId)));
  const name=multi?"Vente groupée · "+ids.size+" payeurs":account.code;
  const notes="Livraison groupée · "+summary.ref+" · "+name+" · "+qty+" × "+child.name+
    (total===op.parentSalePrice?" · Équivalence en valeur : 1 × "+parent.name:"")+" · Bons de livraison : "+refs;
  const lines=[{id:lineId,kind:"produit" as const,productId:child.id,label,qty,unitPrice:op.childSalePrice,discountPct:0}];
  const invoiceId=multi?uid("inv"):buildInvoice(d,ctx,{clientId:account.id,lines,notes});
  if(multi)d.invoices.unshift({id:invoiceId,code:nextCode(d,"invoice",d.settings.invoicePrefix),kind:"facture",
    clientId:"",payerName:name,establishmentId:ctx.establishmentId,date:today(ctx),dueDate:today(ctx),
    lines,status:"brouillon",authorId:ctx.user.id,creditNoteIds:[],taxes:defaultTaxes(d),fiscalStatus:"a_transmettre_backend",notes});
  const invoice=must(d.invoices.find(i=>i.id===invoiceId));
  if(multi||pending.some(b=>b.paymentId))invoice.dispatchPayers=pending.map(b=>({bl:b.code,clientId:b.payerId||b.clientId,amount:b.qty*b.unitPrice}));
  invoice.dispatchRefs=pending.map(b=>b.code);
  for(const b of pending){
    b.invoiceId=invoiceId;b.billKey=input.opKey;
    const movement=must(d.movements.find(m=>m.id===b.move&&m.lotId===lot.id&&m.qty===-b.qty));
    movement.ref={kind:"facture",id:invoiceId,lineId};
  }
  audit(d,ctx,{module:"Facturation",action:"Regroupement de BL",target:invoice.code,newValue:notes});
  return {message:invoice.code+" · "+pending.length+" BL regroupés. Facture à valider.",data:invoiceId};
}

export const repackLot: Service<RepackInput|DispatchInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...ROLES], "reconditionnement");
    if("opId" in input)return dispatchDetail(d,ctx,input);
    const done = (d.repackagings ?? []).find((r) => r.note?.includes(`[${input.opKey}]`));
    if (done) return { message: "Reconditionnement déjà enregistré.", data: done.id };
    const child = must(d.products.find((p) => p.id === input.childProductId), "Article au détail introuvable.");
    const rp = child.repack ?? fail("Cet article n'est pas un article au détail.");
    const parent = must(d.products.find((p) => p.id === rp.parentId), "Produit d'origine introuvable.");
    const lot = must(d.lots.find((l) => l.id === input.parentLotId), "Lot introuvable.");
    if (lot.productId !== parent.id) fail("Ce lot n'appartient pas au produit d'origine.");
    if (lot.establishmentId !== ctx.establishmentId) fail("Ce lot est dans un autre établissement.");
    if (!Number.isInteger(input.parentQty) || input.parentQty < 1) fail(`Nombre de ${parent.stockUnit.toLowerCase()}s à ouvrir invalide.`);
    const block = lotBlockReason(lot, today(ctx));
    if (block) fail(`${lot.ref} — ${block}`);
    if (lot.qtyAvailable < input.parentQty) fail(`Quantité insuffisante sur le lot ${lot.ref} (disponible : ${lot.qtyAvailable}).`);

    const id = uid("rcd");
    const code = nextCode(d, "repack", "RCD");
    const units = input.parentQty * rp.perParent;
    const inUse = rp.inUseDays ? addDays(today(ctx), rp.inUseDays) : lot.expiryDate;
    const expiryDate = inUse < lot.expiryDate ? inUse : lot.expiryDate;
    const ref = { kind: "reconditionnement" as const, id };
    applyMovement(d, ctx, { lotId: lot.id, type: "reconditionnement_sortie", qty: -input.parentQty, ref, note: `${code} : ouvert pour la vente au détail (${units} × ${rp.sizeLabel})`, opKey: `${input.opKey}-out` });
    const childLotId = uid("lot");
    d.lots.push({ id: childLotId, ref: lot.ref, productId: child.id, supplierId: lot.supplierId, establishmentId: lot.establishmentId, location: lot.location, receivedAt: today(ctx), expiryDate, qtyReceived: 0, qtyAvailable: 0, unitCost: lot.unitCost / rp.perParent, status: "disponible" });
    applyMovement(d, ctx, { lotId: childLotId, type: "reconditionnement_entree", qty: units, ref, note: `${code} : ${input.parentQty} ${parent.stockUnit.toLowerCase()}(s) du lot ${lot.ref}`, opKey: `${input.opKey}-in` });
    d.lots.find((l) => l.id === childLotId)!.qtyReceived = units;
    (d.repackagings = d.repackagings ?? []).unshift({
      id,
      code,
      date: ctx.now,
      establishmentId: lot.establishmentId,
      parentProductId: parent.id,
      parentLotId: lot.id,
      parentQty: input.parentQty,
      childProductId: child.id,
      childLotId,
      units,
      parentUnitCost: lot.unitCost,
      parentSalePrice: parent.salePrice,
      childSalePrice: child.salePrice,
      expiryDate,
      userId: ctx.user.id,
      note: `${input.note?.trim() ? `${input.note.trim()} ` : ""}[${input.opKey}]`,
    });
    audit(d, ctx, { module: "Pharmacie", action: "Reconditionnement", target: `${code} — ${parent.name}`, newValue: `${input.parentQty} → ${units} × ${rp.sizeLabel}` });
    return { message: `${code} : ${units} unités de ${rp.sizeLabel} mises au détail (lot ${lot.ref}, péremption ${expiryDate.split("-").reverse().join("/")}).`, data: id };
  });

/** Le prix du conditionnement entier est atteint : le DG le constate (le flacon est « vendu » au sens de la gestion). */
export const validateRepackThreshold: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "reconditionnement");
    const op = must((d.repackagings ?? []).find((x) => x.id === id), "Reconditionnement introuvable.");
    const st = repackStats(d, op);
    if (!st.reachedAt) fail("Le prix du conditionnement entier n'est pas encore atteint.");
    if (op.thresholdValidatedAt) fail("Déjà constaté.");
    if(st.needsReview)fail("Vérifiez les avoirs ou les ventes ambiguës avant de confirmer.");
    op.equivalence=repackProof(st);
    op.thresholdValidatedAt = ctx.now;
    op.thresholdValidatedById = ctx.user.id;
    audit(d, ctx, { module: "Stock", action: "Reconditionnement : prix du flacon atteint", target: op.code, newValue: JSON.stringify(op.equivalence) });
    return { message: `${st.parent?.name ?? "Conditionnement"} : prix du flacon atteint et constaté. Le surplus peut être mis de côté.` };
  });

/** Nom du compte où va le surplus des reconditionnements. */
export const REPACK_FUND = "Caisse reconditionnement";

/**
 * Met de côté le surplus (ventes au détail au-delà du prix du flacon entier) dans la caisse de reconditionnement :
 * un virement interne, sans effet sur le chiffre d'affaires (chaque vente au détail reste facturée normalement).
 */
export const setAsideRepackSurplus: Service<{ id: string; fromAccountId: string;toAccountId?:string }, number> = (db, ctx, { id, fromAccountId,toAccountId }) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "reconditionnement");
    const op = must((d.repackagings ?? []).find((x) => x.id === id), "Reconditionnement introuvable.");
    if (!op.thresholdValidatedAt) fail("Constatez d'abord que le prix du flacon est atteint.");
    const st = repackStats(d, op);
    if(st.needsReview||!st.reachedAt||(op.equivalence&&JSON.stringify(op.equivalence)!==JSON.stringify(repackProof(st))))fail("Équivalence à vérifier avant transfert.");
    const amount = st.clearedSurplus - (op.surplusSetAside ?? 0);
    if (amount <= 0) fail("Pas de nouveau surplus à mettre de côté.");
    const from = must(d.accounts.find((a) => a.id === fromAccountId), "Compte de départ introuvable.");
    if (accountBalance(d, from.id) < amount) fail("Solde insuffisant sur ce compte.");
    if(from.type!=="caisse"||from.establishmentId!==op.establishmentId)fail("Choisissez une caisse de cet établissement.");
    let fund = toAccountId?must(d.accounts.find(a=>a.id===toAccountId),"Caisse de destination introuvable."):d.accounts.find(a=>a.name===REPACK_FUND&&a.establishmentId===from.establishmentId);
    if(fund&&(fund.id===from.id||fund.type!=="caisse"||fund.establishmentId!==from.establishmentId))fail("Choisissez une autre caisse du même établissement.");
    if (!fund) {
      fund = { id: uid("acc"), name: REPACK_FUND, type: "caisse", establishmentId: from.establishmentId, openingBalance: 0, openingDate: today(ctx), provider: "", purpose: "Surplus des reconditionnements (améliorations, petites dépenses)" } as typeof from;
      d.accounts.push(fund);
    }
    const code = nextCode(d, "transfer", "VIR");
    d.accountTransfers.unshift({ id: uid("trf"), code, date: today(ctx), fromAccountId: from.id, toAccountId: fund.id, amount, fees: 0, note: `Surplus du reconditionnement ${op.code}`, userId: ctx.user.id });
    op.surplusSetAside = (op.surplusSetAside ?? 0) + amount;
    audit(d, ctx, { module: "Finances", action: "Surplus de reconditionnement mis de côté", target: op.code, newValue: code+" · "+from.name+" → "+fund.name+" · "+amount });
    return { message: `${amount.toLocaleString("fr-FR")} F mis de côté dans la « ${fund.name} ».`, data: amount };
  });
