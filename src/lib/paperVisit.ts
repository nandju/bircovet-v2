import type {ActionCtx,Consultation,DemoDB,Invoice,InvoiceLine,Prescription,BillableAct} from "./types";
import {can} from "./permissions";
import {fail,must,audit} from "./services/core";

export type PaperOrigin={invoice?:string;order?:string};
export function paperEligible(db:DemoDB,x:Invoice,client:string,patient:string){
 return x.clientId===client&&x.kind==="facture"&&["validee","partiellement_payee","payee","en_retard"].includes(x.status)
 &&!x.pairId&&!x.dispatchRefs?.length&&!x.herdRoundId&&!x.counterTarget&&!x.ruralMission&&!x.creditNoteIds?.length&&!x.linkedRecords?.length
 &&!x.lines.some(l=>l.source&&l.source.kind!=="vente")
 &&!db.consultations.some(c=>c.invoiceId===x.id)
 &&!db.prescriptions.some(r=>(r.saleInvoiceId===x.id||r.billedInvoiceId===x.id)&&(!!r.consultationId||r.patientId!==patient));
}
export function paperOrderKey(r:Prescription){return r.orderId||r.id}
export function paperImport(db:DemoDB,ctx:ActionCtx,c:Consultation,origin?:PaperOrigin){
 if(!origin)return;
 delete (c as Consultation&{paperOrigin?:PaperOrigin}).paperOrigin;
 const role=ctx.user.roleId;
 if(!can(role,"consultations","create")||!db.patients.some(p=>p.id===c.patientId&&p.ownerId===c.clientId)||db.clients.find(x=>x.id===c.clientId)?.isWalkIn)fail("Vérifiez le patient et son propriétaire.");
 if(c.legacy||c.visitGroup||c.vaccines?.length||c.administered?.length||(!origin.invoice&&!origin.order))fail("Sélectionnez une visite individuelle.");
 const orders=db.prescriptions.filter(r=>origin.order&&paperOrderKey(r)===origin.order&&r.status!=="annulee");
 if(origin.order&&!orders.length)fail("Ordonnance indisponible.");
 const invoiceIds=new Set(orders.flatMap(r=>[r.saleInvoiceId,r.billedInvoiceId]).filter(Boolean));
 if(origin.invoice)invoiceIds.add(origin.invoice);
 if(invoiceIds.size>1)fail("Ces documents concernent des ventes différentes.");
 const id=Array.from(invoiceIds)[0];
 const inv=id?must(db.invoices.find(i=>i.id===id)):undefined;
 const refs=new Set([origin.order,...db.prescriptions.filter(r=>inv&&(r.saleInvoiceId===inv.id||r.billedInvoiceId===inv.id)).map(paperOrderKey)].filter(Boolean));
 const lines=db.prescriptions.filter(r=>refs.has(paperOrderKey(r))&&r.status!=="annulee");
 if(lines.length&&(!can(role,"prescriptions","read")||!can(role,"prescriptions","create")))fail("Accès aux ordonnances requis.");
 for(const r of lines){
  if(r.clientId!==c.clientId||r.patientId!==c.patientId||r.consultationId||r.hospitalizationId||r.litterId)fail("Ordonnance déjà liée ou patient différent.");
  if(inv&&((r.saleInvoiceId&&r.saleInvoiceId!==inv.id)||(r.billedInvoiceId&&r.billedInvoiceId!==inv.id)))fail("Autre vente liée à cette ordonnance.");
  if(inv&&!r.external&&r.productId&&!r.saleInvoiceId&&!r.billedInvoiceId)fail("Produit non rapproché de la vente. Vérifiez la délivrance avant de relier ces documents.");
 }
 if(inv){
  if(!can(role,"facturation","create")||(!can(role,"facturation","figures")&&inv.authorId!==ctx.user.id&&inv.saleInfo?.sellerId!==ctx.user.id)||!paperEligible(db,inv,c.clientId,c.patientId)||inv.establishmentId!==ctx.establishmentId)fail("Vente indisponible, déjà liée ou non autorisée.");
  c.acts=inv.lines.filter(l=>l.kind==="service").map(l=>({id:l.id,label:l.label,qty:l.qty,unitPrice:l.unitPrice*(1-l.discountPct/100),tariffId:l.tariffId}));
  c.invoiceId=inv.id;c.financialStatus="facture";inv.linkedRecords=["consultations:"+c.id];
 }
 for(const r of lines)r.consultationId=c.id;
 audit(db,ctx,{module:"Consultations",action:"Reprise du dossier papier",target:c.code,newValue:[inv?.code,...lines.map(x=>x.code)].filter(Boolean).join(" · ")});
}
export function paperActsError(acts:BillableAct[]){
 return acts.some(a=>!a.label.trim()||!Number.isFinite(a.unitPrice)||a.unitPrice<0||!Number.isSafeInteger(a.qty)||a.qty<1||a.unitPrice<(a.floorUnit||0));
}
export function paperSaleLines(d:DemoDB,ctx:ActionCtx,client:string,inv:string,request?:{id:string;version:string},basket?:{rxId?:string}[]):InvoiceLine[]{
 if(!request)return [];
 const c=must(d.consultations.find(x=>x.id===request.id));
 if(!can(ctx.user.roleId,"facturation","create")||!can(ctx.user.roleId,"encaissement","create"))fail("Facturation et encaissement requis.");
 if(!c.fromQuickRx||c.context!=="clinique"||c.establishmentId!==ctx.establishmentId||c.clientId!==client||c.invoiceId||c.legacy||!c.acts.length||paperActsError(c.acts)||JSON.stringify(c.acts)!==request.version)fail("Actes modifiés, indisponibles ou déjà facturés. Rechargez le panier.");
 for(const x of basket||[])if(x.rxId&&!d.prescriptions.some(r=>r.id===x.rxId&&r.consultationId===c.id&&!r.external))fail("Ordonnance d’une autre visite.");
 c.invoiceId=inv;c.financialStatus="facture";
 audit(d,ctx,{module:"Facturation",action:"Actes au comptoir",target:c.code,newValue:inv});
 return c.acts.map((x,i)=>({id:inv+"-act-"+i,kind:"service",label:x.label,qty:x.qty,unitPrice:x.unitPrice,discountPct:0,tariffId:x.tariffId,floorUnit:x.floorUnit,source:{kind:"consultation",id:c.id,label:c.code}}));
}
