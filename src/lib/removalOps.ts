import {removalCatalog,removalRows,removalInput,type ExtendedKind} from "./removalCatalog";
import {removalActions} from "./removalActions";
import {fail,must,audit,produce} from "./services/core";
import {applyMovement} from "./services/inventoryService";
import {accountBalance} from "./calc";
import type {DemoDB,ActionCtx,User} from "./types";

// Repère de changement local. Aucun contenu clinique ou fichier dans les demandes.
function changeMark(value:unknown){
 const text=JSON.stringify(value,(_k,v)=>v&&typeof v==="object"&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
 let a=0,b=0;
 for(let i=0;i<text.length;i++){a=(Math.imul(a,31)+text.charCodeAt(i))|0;b=(Math.imul(b,131)+text.charCodeAt(text.length-1-i))|0}
 return [text.length,a,b].join(".");
}
export function extendedTarget(d:DemoDB,u:User,kind:ExtendedKind,id:string){
 const row=must(removalRows(d,u,kind).find(x=>x.id===id),"Élément absent, déjà traité ou hors de vos accès.");
 let impact="Application des règles de la rubrique après confirmation du DG.",link="/aval";
 const x=row.item;
 let extra:unknown;
 if(["reunion","rapportMission","rapportVisite"].includes(kind)){
  impact="Retrait du compte rendu. La réunion, la mission ou la visite et les actes restent enregistrés.";
  link="/comptes-rendus";
 }else if(kind==="patient"){
  impact="Archivage du dossier patient avec historique conservé.";link="/patients/"+id;
 }else if(kind==="depense"){
  link="/finances/depenses";
  impact=x.status==="approuvee"?"Annulation de la sortie et réintégration de "+x.amount+" F sur le compte.":"Retrait de la dépense sans mouvement de trésorerie.";
 }else if(kind==="encaissement"){
  link="/finances/encaissements";
  const ids=x.allocations.map((a:{invoiceId?:string})=>a.invoiceId);
  const docs=d.invoices.filter(i=>ids.includes(i.id));
  extra=docs.map(i=>[i.id,i.status]);
  impact="Retrait de "+x.amount+" F du compte et recalcul des soldes affectés. "+docs.map(i=>i.code).join(", ");
 }else if(kind==="mouvement"){
  link="/stock/mouvements";
  const lot=must(d.lots.find(l=>l.id===x.lotId));
  extra=[lot.qtyAvailable,lot.status];
  impact=independentMove(x)?"Lot "+lot.ref+" · stock actuel "+lot.qtyAvailable+" → "+(lot.qtyAvailable-x.qty)+". Écriture inverse conservant l’original.":"Mouvement lié ou protégé. Vérifiez et corrigez le document d’origine avant toute modification du stock.";
 }else if(kind==="rapport"){
  link="/comptes-rendus";impact="Retrait du registre des comptes rendus. Les fichiers externes restent inchangés.";
 }else if(kind==="examen"||kind==="analyse"){
  link="/patients/"+x.patientId;impact="Suppression de la fiche clinique sélectionnée, sans annulation automatique des actes facturés.";
 }
 const label=row.label+(x.accountId?" · "+(d.accounts.find(a=>a.id===x.accountId)?.name||x.accountId):"");
 return {label,impact,link,version:changeMark([kind,id,label,x,extra])};
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- mouvement lu depuis le catalogue (champs variés)
function independentMove(x:Record<string,any>){
 return ["correction","inventaire","perte"].includes(x.type)&&!String(x.opKey).startsWith("del-")&&!String(x.opKey).startsWith("undo-move:")&&(!x.ref||["correction","inventaire"].includes(x.ref.kind));
}
export function applyExtended(d:DemoDB,ctx:ActionCtx,u:User,kind:ExtendedKind,id:string,reason:string){
 const row=must(removalRows(d,u,kind).find(x=>x.id===id));
 const op=removalCatalog[kind][2];
 if(op){
  const fn=must(removalActions()[op],"Action non disponible sur cette version.");
  return fn(d,kind==="evenement"?{...ctx,user:u}:ctx,removalInput(kind,row,reason) as never);
 }
 return produce(d,db=>{
  const x=row.item;
  const date=String(x.date).slice(0,10);
  if(["reunion","rapportMission","rapportVisite","patient"].includes(kind)){
   const record=must(removalRows(db,u,kind).find(r=>r.id===id)).item;
   if(kind==="patient")record.archived=true;
   else{
    if(kind==="rapportMission"&&(record.status==="terminee"||record.validation==="pending"||record.reportSyncStatus==="en_attente"))fail("Mission clôturée, en validation ou en attente de synchronisation.");
    record.report="";
    if(kind==="reunion")record.reportValidated=false;
    if(kind==="rapportMission"){record.reportSections=undefined;record.reportUpdatedAt=ctx.now;record.reportById=ctx.user.id}
   }
   audit(db,ctx,{module:"Avals",action:kind==="patient"?"Archivage patient":"Retrait de rapport",target:row.label,reason});
   return {message:"Action réalisée."};
  }
  if(db.settings.lockedUntil&&date<=db.settings.lockedUntil)fail("Période clôturée. Corrigez dans une période ouverte.");
  if(kind==="mouvement"){
   if(!independentMove(x)||!Number.isFinite(x.qty)||!x.qty)fail("Mouvement lié ou protégé. Corrigez le document d’origine.");
   const lot=must(db.lots.find(l=>l.id===x.lotId));
   if(lot.qtyAvailable-x.qty<0)fail("Stock insuffisant pour inverser ce mouvement.");
   if(db.movements.some(m=>m.opKey==="undo-move:"+id))fail("Mouvement déjà inversé.");
   applyMovement(db,ctx,{lotId:lot.id,type:"correction",qty:-x.qty,note:"Annulation du mouvement "+id+" · "+reason,opKey:"undo-move:"+id});
  }else{
   const acc=must(db.accounts.find(a=>a.id===x.accountId));
   if(acc.closedAt||db.closings.some(c=>c.accountId===acc.id&&c.date.slice(0,10)>=date))fail("Compte ou journée de caisse clôturé. Rapprochement requis.");
   if(kind==="depense"){
    const cost=must(db.expenses.find(e=>e.id===id));
    if(cost.cleared||cost.status==="rejetee")fail("Dépense rapprochée ou déjà annulée.");
    cost.status="rejetee";cost.decidedById=ctx.user.id;cost.decidedAt=ctx.now;
    cost.voidReason=reason;
   }else if(kind==="encaissement"){
    const pay=must(db.payments.find(p=>p.id===id));
    if(pay.allocations.some(a=>a.dispatchRef)||db.repackagings?.some(r=>r.bons?.some(b=>b.paymentId===id)))fail("Règlement lié à un bon de livraison. Vérifiez ce bon avant correction.");
    if(pay.training)fail("Règlement lié à une inscription. Vérifiez la session de formation.");
    if(accountBalance(db,acc.id,ctx.now.slice(0,10))<pay.amount)fail("Solde insuffisant pour annuler cet encaissement.");
    (db.voidReceipts??=[]).push({id:pay.id,payment:pay,reason,at:ctx.now,by:ctx.user.id});
    db.payments=db.payments.filter(p=>p.id!==id);
    for(const box of db.cashBoxes??[])box.entries=box.entries.filter(e=>e.paymentId!==id);
   }else fail("Opération non reconnue.");
  }
  audit(db,ctx,{action:"Annulation validée",module:kind==="mouvement"?"Stock":"Finances",target:row.label,reason});
  return {message:"Annulation enregistrée."};
 });
}
