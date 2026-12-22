import {applyExtended,extendedTarget} from "../removalOps";
import {removalCatalog,type ExtendedKind} from "../removalCatalog";
import { uid } from "../format";
import type { ApprovalRequest } from "../types";
import { audit, fail, must, nextCode, notify, produce, type Service } from "./core";

import {removalLabels,removalMode,type RemovalKind,type RemovalMode} from "../removal";
import {can} from "../permissions";
import type {DemoDB,ActionCtx} from "../types";
import {cancelBill} from "./payablesService";
import {cancelInvoice} from "./invoicesService";
import {deleteProduct,deleteConsultation} from "./trashService";
import {setClientArchived} from "./clientsService";

export const setRemovalMode:Service<{userId:string;kind:RemovalKind|"all";mode:RemovalMode}>=(db,ctx,input)=>produce(db,d=>{
 if(ctx.user.roleId!=="dg")fail("Seul le DG règle les autorisations.");
 const u=must(d.users.find(x=>x.id===input.userId&&x.active&&x.roleId!=="dg"),"Choisissez un collaborateur actif.");
 if((input.kind!=="all"&&!Object.prototype.hasOwnProperty.call(removalLabels, input.kind))||!["role","demande","bloque"].includes(input.mode))fail("Choix incorrect.");
 d.settings.removalRules??={};
 const prefs=d.settings.removalRules[u.id]??={};
 for(const key of input.kind==="all"?Object.keys(removalLabels) as RemovalKind[]:[input.kind])prefs[key]=input.mode;
 audit(d,ctx,{module:"Avals",action:"Autorisation de suppression",target:u.name+" · "+(input.kind==="all"?"Toutes les rubriques":removalLabels[input.kind])+" · "+input.mode});
 return {message:"Autorisation mise à jour."};
});

function removalTarget(d:DemoDB,who:string,kind:RemovalKind,id:string){
 const u=must(d.users.find(x=>x.id===who&&x.active),"Collaborateur inactif.");
 if(removalMode(d,u,kind)!=="demande"||!Object.prototype.hasOwnProperty.call(removalLabels, kind))fail("Demande non autorisée ou autorisation retirée.");
 if(Object.prototype.hasOwnProperty.call(removalCatalog, kind))return extendedTarget(d,u,kind as ExtendedKind,id);
 const role=u.roleId;
 const deny=()=>fail("Accès insuffisant ou élément non admissible.");
 let label="",impact="",link="",version:unknown;
 if(kind==="dette"){
  if(!can(role,"achats","figures")&&!can(role,"finances","figures"))deny();
  const b=must(d.bills?.find(x=>x.id===id));
  if(b.status!=="ouverte"||b.payments.length)fail("Dette réglée, annulée ou comportant un paiement.");
  label=[b.code,d.suppliers.find(x=>x.id===b.supplierId)?.name,b.label,b.ref,b.date,b.amount+" F"].filter(Boolean).join(" · ");
  impact="Retrait du reste à payer, sans mouvement de caisse ni de stock."+(b.receptionId?" Réception à vérifier séparément.":"");
  link="/achats/dettes";version=[b.supplierId,b.dueDate,b.kind,b.receptionId,b.lines];
 }else if(kind==="facture"){
  const f=must(d.invoices.find(x=>x.id===id));
  if(!can(role,"facturation")||(!can(role,"facturation","figures")&&f.authorId!==who&&f.saleInfo?.sellerId!==who)||f.kind!=="facture"||!["brouillon","a_valider"].includes(f.status))deny();
  label=f.code+" · "+f.date+" · "+f.lines.length+" ligne(s)";
  impact="Annulation du brouillon et libération des actes liés.";
  link="/facturation/factures/"+f.id;version=[f.clientId,f.status,f.lines,f.taxes];
 }else if(kind==="client"){
  if(!can(role,"clients"))deny();
  const c=must(d.clients.find(x=>x.id===id&&x.status!=="archive"));
  label=c.code+" · "+c.name;link="/clients/"+id;impact="Archivage du dossier, historique conservé.";version=c.status;
 }else if(kind==="consultation"){
  if(!can(role,"consultations"))deny();
  const c=must(d.consultations.find(x=>x.id===id));
  label=c.code+" · "+c.date;
  impact="Retrait de la consultation et des ordonnances associées. Les règles de facturation et de délivrance restent applicables.";
  link="/consultations/"+id;version=[c.status,c.patientId,c.invoiceId,c.acts,c.vaccines,d.prescriptions.filter(x=>x.consultationId===id).map(x=>[x.id,x.status])];
 }else{
  if(!can(role,"stock"))deny();
  const p=must(d.products.find(x=>x.id===id&&!x.deleted));
  const lots=d.lots.filter(x=>x.productId===id);
  label=p.code+" · "+p.name;
  impact="Retrait du catalogue. Sortie du stock restant · "+lots.reduce((n,l)=>n+Math.max(0,l.qtyAvailable),0)+" "+p.stockUnit+".";
  link="/stock/articles/"+id;version=lots.map(l=>[l.id,l.qtyAvailable]);
 }
 return {label,impact,link,version:JSON.stringify([label,impact,version])};
}
export const directorRemoval:Service<{kind:ExtendedKind;id:string;reason:string;version:string}>=(db,ctx,input)=>produce(db,d=>{
 if(ctx.user.roleId!=="dg"||!Object.prototype.hasOwnProperty.call(removalCatalog, input.kind))fail("Action réservée au DG.");
 const {kind,id,reason,version}=input;
 if(reason.trim().length<3)fail("Indiquez un motif.");
 if(d.approvals?.some(a=>a.removal?.kind===kind&&a.refId===id&&["en_attente","info_demandee"].includes(a.status)))fail("Traitez la demande existante dans Avals.");
 const target=extendedTarget(d,ctx.user,kind,id);
 if(target.version!==version)fail("Élément modifié. Vérifiez la fiche.");
 const r=applyExtended(d,ctx,ctx.user,kind,id,reason.trim());
 if(!r.ok)fail(r.error);
 Object.assign(d,r.db);
 audit(d,ctx,{module:"Avals",action:removalLabels[kind],target:target.label,reason});
 return {message:"Opération enregistrée."};
});
export const requestRemoval:Service<{kind:RemovalKind;id:string;reason:string},string>=(db,ctx,input)=>produce(db,d=>{
 const {kind,id}=input,reason=input.reason.trim();
 if(reason.length<3||reason.length>800)fail("Précisez le motif en 3 à 800 caractères.");
 const target=removalTarget(d,ctx.user.id,kind,id);
 if(d.approvals?.some(a=>a.removal?.kind===kind&&a.refId===id&&["en_attente","info_demandee"].includes(a.status)))fail("Une demande est déjà en cours.");
 const dg=must(d.users.find(x=>x.active&&x.roleId==="dg"),"Aucun directeur actif.");
 const key=uid("apv"),code=nextCode(d,"apv","AVAL");
 const title=removalLabels[kind]+" · "+target.label;
 (d.approvals??=[]).unshift({id:key,code,refKind:"autre",refId:id,title,link:target.link,detail:"Motif · "+reason+"\n"+target.impact,urgency:"normale",requestedById:ctx.user.id,requestedAt:ctx.now,toUserId:dg.id,status:"en_attente",removal:{kind,reason,version:target.version},history:[{date:ctx.now,userId:ctx.user.id,text:"Suppression demandée"}]});
 notify(d,ctx,{title:"Suppression à vérifier · "+code,body:ctx.user.name+" · "+removalLabels[kind],level:"alerte",link:"/aval",toUserIds:[dg.id],push:true,rule:"aval"});
 audit(d,ctx,{module:"Avals",action:"Demande de suppression",target:code+" · "+title,reason});
 return {message:"Demande envoyée au DG. Aucun changement avant validation.",data:key};
});
function applyRemoval(d:DemoDB,ctx:ActionCtx,a:ApprovalRequest){
 if(ctx.user.roleId!=="dg"||a.requestedById===ctx.user.id||a.status!=="en_attente")fail("Validation réservée au DG pour une demande en attente.");
 const id=must(a.refId),{kind,reason,version}=must(a.removal);
 if(removalTarget(d,a.requestedById,kind,id).version!==version)fail("Élément modifié. Refusez cette demande et faites-en créer une nouvelle.");
 const data={id,reason:a.code+" · "+reason};
 const r=Object.prototype.hasOwnProperty.call(removalCatalog, kind)?applyExtended(d,ctx,must(d.users.find(x=>x.id===a.requestedById)),kind as ExtendedKind,id,data.reason):kind==="dette"?cancelBill(d,ctx,data):kind==="produit"?deleteProduct(d,ctx,data):kind==="consultation"?deleteConsultation(d,ctx,data):kind==="client"?setClientArchived(d,ctx,{...data,archived:true}):cancelInvoice(d,ctx,{...data,remove:true});
 if(!r.ok)fail(r.error);
 Object.assign(d,r.db);
 return must(d.approvals?.find(x=>x.id===a.id));
}

export type ApprovalInput = Pick<ApprovalRequest, "refKind" | "refId" | "link" | "title" | "detail" | "amount" | "urgency">;

export const APPROVAL_STATUS: Record<ApprovalRequest["status"], { label: string; chip: string }> = {
  en_attente: { label: "En attente d'aval", chip: "bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-300" },
  approuvee: { label: "Aval donné", chip: "bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-300" },
  refusee: { label: "Refusé", chip: "bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-300" },
  info_demandee: { label: "Précisions demandées", chip: "bg-tertiary-50 text-tertiary-700 dark:bg-tertiary-500/15 dark:text-tertiary-300" },
};

/** Un collaborateur demande l'aval du directeur ; le DG reçoit une notification push. */
export const requestApproval: Service<ApprovalInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    if (!input.title.trim()) fail("Objet de la décision requis.");
    if (!input.detail.trim()) fail("Expliquez la décision à valider.");
    const dg = must(d.users.find((u) => u.roleId === "dg" && u.active), "Aucun directeur actif.");
    if ((d.approvals ?? []).some((a) => a.status === "en_attente" && a.refId && a.refId === input.refId && a.title === input.title)) fail("Une demande identique est déjà en attente.");
    const id = uid("apv");
    const code = nextCode(d, "apv", "AVAL");
    d.approvals = d.approvals ?? [];
    d.approvals.unshift({ ...input, removal:undefined, title: input.title.trim(), detail: input.detail.trim(), id, code, requestedById: ctx.user.id, requestedAt: ctx.now, toUserId: dg.id, status: "en_attente", history: [{ date: ctx.now, userId: ctx.user.id, text: "Demande d'aval envoyée" }] });
    notify(d, ctx, { title: `${input.urgency === "urgente" ? "URGENT — " : ""}Aval demandé : ${input.title}`, body: `${ctx.user.name} : ${input.detail.slice(0, 140)}`, level: input.urgency === "urgente" ? "critique" : "alerte", link: "/aval", toUserIds: [dg.id], push: true, rule: "aval" });
    audit(d, ctx, { module: "Avals", action: "Demande", target: `${code} — ${input.title}` });
    return { message: "Demande envoyée au directeur.", data: id };
  });

export const decideApproval: Service<{ id: string; decision: "approuvee" | "refusee" | "info_demandee"; note: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    let a = must((d.approvals ?? []).find((x) => x.id === input.id));
    if (!["approuvee","refusee","info_demandee"].includes(input.decision))fail("Décision invalide.");
    if (ctx.user.roleId !== "dg") fail("Seul le directeur décide.");
    if (a.status === "approuvee" || a.status === "refusee") fail("Décision déjà rendue.");
    if (input.decision !== "approuvee" && !input.note.trim()) fail("Un commentaire est requis.");
    if(a.removal&&input.decision==="approuvee"){
      a=applyRemoval(d,ctx,a);
      a.link=undefined;
      a.history.push({date:ctx.now,userId:ctx.user.id,text:"Action exécutée par le DG"});
    }
    a.status = input.decision;
    a.decisionNote = input.note.trim() || undefined;
    a.decidedAt = ctx.now;
    a.history.push({ date: ctx.now, userId: ctx.user.id, text: `${APPROVAL_STATUS[input.decision].label}${input.note ? ` — ${input.note}` : ""}` });
    notify(d, ctx, { title: `${APPROVAL_STATUS[input.decision].label} : ${a.title}`, body: input.note || "Le directeur a validé votre demande.", level: input.decision === "approuvee" ? "succes" : "alerte", link: a.removal?"/aval":a.link ?? "/aval", toUserIds: [a.requestedById], push: true, rule: "aval" });
    audit(d, ctx, { module: "Avals", action: APPROVAL_STATUS[input.decision].label, target: a.code });
    return { message: "Décision transmise au demandeur." };
  });

/** Le demandeur complète sa demande (après « précisions demandées »). */
export const answerApproval: Service<{ id: string; text: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    const a = must((d.approvals ?? []).find((x) => x.id === input.id));
    if(a.status!=="info_demandee")fail("Aucune précision en attente.");
    if (a.requestedById !== ctx.user.id) fail("Seul le demandeur peut compléter.");
    if (!input.text.trim()) fail("Réponse vide.");
    a.history.push({ date: ctx.now, userId: ctx.user.id, text: input.text.trim() });
    a.status = "en_attente";
    notify(d, ctx, { title: `Précisions reçues : ${a.title}`, body: input.text.slice(0, 140), level: "alerte", link: "/aval", toUserIds: [a.toUserId], push: true, rule: "aval" });
    return { message: "Précisions envoyées au directeur." };
  });
