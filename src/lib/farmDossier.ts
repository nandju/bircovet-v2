import type {ActionCtx,DemoDB,Farm,Invoice,CounterTarget,FeedProgram,FarmDocument,DocumentLine} from "./types";
import {can,roleIn,RESPONSIBLE_VET_ROLES} from "./permissions";
import {uid} from "./format";
import {audit,fail,must,nextCode,notify} from "./services/core";
import {assignTeamTask} from "./services/teamTasksService";
import {necText} from "./condition";
import {invoiceBalance,invoiceTotal} from "./calc";

export type DossierInput={farmId:string;dossier:"sale";invoiceId:string;target:CounterTarget}
 |{farmId:string;dossier:"program";program:FeedProgram}
 |{farmId:string;dossier:"check";id:string;note:string;state:string}
 |{farmId:string;dossier:"template";name:string;fields:string[]}
 |{farmId:string;dossier:"message";body:string;channel:"whatsapp"|"sms"|"appel";recipient:string;token:string}
 |{farmId:string;dossier:"text";name:string;body:string}
 |{farmId:string;dossier:"certificate";document:FarmDocument;validate:boolean;confirmed:boolean}
 |{farmId:string;dossier:"revoke";id:string;reason:string};

export const certificateKinds=["Certificat de bonne santé","Attestation de vaccination","Attestation de déparasitage","Attestation de suivi sanitaire","Bilan sanitaire du troupeau","Attestation de réalisation du programme de prophylaxie"];
export function farmDateValid(s:string){
  return /^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
}
export function feedTotals(p:FeedProgram){
  const days=Math.round((Date.parse(p.end)-Date.parse(p.start))/86400000)+1;
  const cost=p.foods.reduce((sum,x)=>sum+x.qty*(x.price??0),0)*p.count;
  const complete=p.foods.length>0&&p.foods.every(x=>x.price!==undefined);
  return {days,cost,complete,quantity:p.foods.reduce((sum,x)=>sum+x.qty,0)*p.count,water:p.water===undefined?undefined:p.water*p.count};
}
export function attachFarmSale(d:DemoDB,ctx:ActionCtx,inv:Invoice,t:CounterTarget){
  if(!can(ctx.user.roleId,"exploitations","read")||(!can(ctx.user.roleId,"facturation","create")&&!can(ctx.user.roleId,"stock","update")))fail("Accès à la vente et à l’exploitation requis.");
  if(inv.counterTarget||inv.ruralFarm||inv.ruralVisit||inv.ruralMission)fail("Cette vente a déjà un rattachement.");
  const f=must(d.farms.find(x=>x.id===t.farmId&&x.clientId===inv.clientId),"Choisissez une exploitation du client.");
  if(inv.channel!=="comptoir"||inv.kind!=="facture"||inv.establishmentId!==ctx.establishmentId||inv.removedAt||inv.status==="annulee")fail("Vente incompatible.");
  if(!can(ctx.user.roleId,"facturation","figures")&&inv.authorId!==ctx.user.id&&inv.saleInfo?.sellerId!==ctx.user.id)fail("Vente non accessible.");
  const c=t.caseId?must(d.careCases?.find(c=>c.farmId===f.id&&c.id===t.caseId),"Cas incompatible."):undefined;
  const animal=t.animalId?must(f.animals?.find(x=>x.id===t.animalId),"Animal incompatible."):undefined;
  const lot=t.lotId?must(f.lots.find(x=>x.id===t.lotId),"Lot incompatible."):undefined;
  const species=new Set([t.species,c?.species,animal?.species,lot?.species].filter(Boolean));
  if(species.size>1||new Set([t.lotId,c?.lotId,animal?.lotId].filter(Boolean)).size>1||c?.animalId&&animal&&c.animalId!==animal.id)fail("Vérifiez le lien entre espèce, lot, animal et dossier.");
  if(!Number.isSafeInteger(t.count)||t.count<1||(animal||c?.animalId)&&t.count!==1)fail("Effectif concerné invalide.");
  const reason=t.problem.trim()||c?.complaint||inv.saleInfo?.purpose||"";
  if(t.due&&(!farmDateValid(t.due)||t.due<ctx.now.slice(0,10)||!t.owner))fail("Indiquez une date et un responsable pour le rappel.");
  const link={...t,problem:reason,species:t.species||c?.species||animal?.species||lot?.species||"",animalId:t.animalId||c?.animalId,lotId:t.lotId||animal?.lotId||c?.lotId,by:ctx.user.id,at:ctx.now,taskId:undefined as string|undefined};
  inv.ruralFarm=f.id;inv.counterTarget=link;
  if(t.due){
    const result=assignTeamTask(d,ctx,{recordKey:"farm:"+f.id,title:"Rappeler l’éleveur · "+f.name+" · "+inv.code,description:"Achat au comptoir · "+(reason||t.group||link.species),assigneeId:t.owner!,priority:"normale",category:"equipe",dueDate:t.due});
    if(!result.ok)fail(result.error);
    d.tasks=result.db.tasks;d.notifications=result.db.notifications;link.taskId=result.data;
  }
  audit(d,ctx,{module:"Exploitations",action:"Achat au comptoir rattaché",target:inv.code,newValue:f.code+" · "+(c?.code||link.species)});
}
export function saveDossier(d:DemoDB,ctx:ActionCtx,input:DossierInput){
  const f=must(d.farms.find(f=>f.id===input.farmId));
  const today=ctx.now.slice(0,10),vet=roleIn(ctx.user.roleId,RESPONSIBLE_VET_ROLES);
  if(input.dossier==="sale"){
    if(input.target.farmId!==f.id)fail("Vérifiez l’exploitation.");
    attachFarmSale(d,ctx,must(d.invoices.find(i=>i.id===input.invoiceId)),input.target);
    return {message:"Vente rattachée. Stock et paiements inchangés."};
  }
  if(!can(ctx.user.roleId,"exploitations","update"))fail("Modification de l’exploitation non autorisée.");
  const store=f.dossier??={programs:[],documents:[],templates:[],texts:[]};
  let value="";
  switch(input.dossier){
    case "program":{
      const p=structuredClone(input.program);
      if(!p.id||!p.name.trim()||!p.target.trim()||!farmDateValid(p.start)||!farmDateValid(p.end)||p.start>p.end||!Number.isSafeInteger(p.count)||p.count<=0)fail("Vérifiez le titre, le groupe, l’effectif et les dates.");
      if(!p.foods.length||p.foods.some(x=>!x.name.trim()||!(x.qty>0)||!Number.isFinite(x.qty)||!x.frequency.trim()||x.price!==undefined&&(!Number.isFinite(x.price)||x.price<0))||p.water!==undefined&&(!Number.isFinite(p.water)||p.water<0))fail("Précisez les aliments, les quantités et les fréquences. Vérifiez les prix et l’eau.");
      if(p.lotId&&!f.lots.some(x=>x.id===p.lotId))fail("Lot inconnu.");
      if(p.rationId&&!d.farmRations?.some(r=>r.id===p.rationId&&(!r.farmId||r.farmId===f.id)))fail("Ration introuvable.");
      if(store.programs.some(x=>x.id===p.id))fail("Programme déjà enregistré.");
      p.checks=[];p.by=ctx.user.id;store.programs.unshift(p);value=p.name;break;
    }
    case "check":{
      const p=must(store.programs.find(x=>x.id===input.id));
      if(!input.note.trim()||!["Appliqué","Partiel","Non appliqué"].includes(input.state))fail("Précisez l’application et le constat.");
      p.checks.unshift({date:today,by:ctx.user.id,note:input.note.trim(),state:input.state});value=p.name;break;
    }
    case "template":{
      if(!input.name.trim()||!input.fields.length)fail("Nommez et sélectionnez les rubriques.");
      const prior=store.templates.find(x=>x.name===input.name.trim()&&x.by===ctx.user.id);
      if(prior)prior.fields=input.fields;else store.templates.unshift({name:input.name.trim(),by:ctx.user.id,fields:input.fields});value=input.name;break;
    }
    case "text":{
      if(!input.name.trim()||!input.body.trim())fail("Nom et message requis.");
      store.texts.unshift({name:input.name.trim(),body:input.body.trim()});value=input.name;break;
    }
    case "message":{
      if(!input.recipient.trim()||!input.token||!input.body.trim()||d.interactions.some(i=>i.id===input.token))fail("Message vide ou déjà enregistré.");
      d.interactions.unshift({id:input.token,clientId:f.clientId,farmId:f.id,userId:ctx.user.id,date:ctx.now,channel:input.channel,summary:input.recipient+" · "+input.body.trim(),simulated:false});value=input.channel;break;
    }
    case "certificate":{
      const doc=structuredClone(input.document);
      if(!certificateKinds.includes(doc.kind)||!doc.id||!doc.scope.trim()||!doc.lines.length||!farmDateValid(doc.date)||doc.date>today)fail("Précisez le document, les sujets, la date et les informations à annexer.");
      const before=store.documents.find(x=>x.id===doc.id);
      if(before&&before.status!=="draft")fail("Document déjà validé ou annulé.");
      const lines=dossierRows(d,f,ctx.user.id,false,doc.from,doc.to,doc.lotId);
      const available=new Map<string,number>();
      const key=(r:DocumentLine)=>JSON.stringify([r.section,r.key,r.title,r.value,r.date]);
      for(const r of lines)available.set(key(r),(available.get(key(r))||0)+1);
      for(const r of doc.lines){
        const left=available.get(key(r))||0;
        if(!left)fail("Les données ont évolué. Actualisez les annexes avant validation.");
        available.set(key(r),left-1);
      }
      if(!farmDateValid(doc.from)||!farmDateValid(doc.to)||doc.from>doc.to)fail("Période invalide.");
      if(doc.lotId&&!f.lots.some(x=>x.id===doc.lotId))fail("Lot inconnu.");
      if(input.validate){
        if(doc.lines.some(r=>r.date&&r.date>today))fail("Retirez les événements futurs du document.");
        if(!vet||!input.confirmed||!doc.findings.trim()||!doc.conclusion.trim())fail("Validation vétérinaire, constatations et conclusion explicites requis.");
        const required=["","vaccination","deparasitage","","","performed"][certificateKinds.indexOf(doc.kind)];
        if(required&&!doc.lines.some(x=>x.key===required))fail("Annexez les actes réalisés correspondants.");
      }
      const record:FarmDocument={id:doc.id,kind:doc.kind,from:doc.from,to:doc.to,lotId:doc.lotId,scope:doc.scope,date:doc.date,findings:doc.findings,conclusion:doc.conclusion,limits:doc.limits,lines:doc.lines,clinic:d.settings.clinicName,owner:must(d.clients.find(c=>c.id===f.clientId)).name,farm:f.name+" · "+f.code+" · "+f.location,code:before?.code||nextCode(d,"farmDocument","DOC-EXP"),by:before?.by||ctx.user.id,status:input.validate?"valid":"draft",signer:input.validate?ctx.user.name:undefined,validatedAt:input.validate?ctx.now:undefined,vetId:input.validate?ctx.user.id:undefined};
      store.documents=[record,...store.documents.filter(x=>x.id!==doc.id)];value=record.code!;
      if(!input.validate&&!vet&&!before)notify(d,ctx,{title:"Document à vérifier · "+f.name,body:doc.kind,level:"info",toRoles:["dg","vet"],link:"/exploitations/"+f.id});
      break;
    }
    case "revoke":{
      const doc=must(store.documents.find(x=>x.id===input.id));
      if(doc.status!=="valid"||!vet||!input.reason.trim()||ctx.user.roleId!=="dg"&&doc.vetId!==ctx.user.id)fail("Annulation motivée par le signataire ou le DG requise.");
      doc.status="void";doc.reason=input.reason;value=doc.code!;break;
    }
    default:fail("Opération inconnue.");
  }
  audit(d,ctx,{module:"Exploitations",action:"Dossier · "+input.dossier,target:f.code,newValue:value});
  return {message:"Enregistrement effectué · "+value};
}

export function feedSummary(p:FeedProgram,prices=true){
  const t=feedTotals(p),n=(x:number)=>x.toLocaleString("fr-FR",{maximumFractionDigits:4});
  return [p.name+" · "+p.stage,p.target+" · "+p.count+" sujets · "+p.start+" au "+p.end,
    ...p.foods.map(x=>x.name+" · "+n(x.qty)+" kg/tête/j · "+x.frequency+" · "+n(x.qty*p.count)+" kg/j pour le groupe"+(prices&&x.price!==undefined?" · "+x.price+" F/kg":"")),
    "Groupe · "+n(t.quantity)+" kg/j · "+n(t.quantity*t.days)+" kg sur "+t.days+" j",
    t.water!==undefined?"Eau · "+p.water+" L/tête/j · "+n(t.water)+" L/j pour le groupe":"",
    prices?(t.complete?"Coût estimé · "+n(t.cost)+" F/j · "+n(t.cost*30)+" F/30 j · "+n(t.cost*t.days)+" F sur la période":"Coût incomplet"):"",p.note].filter(Boolean).join("\n");
}
export function dossierRows(d:DemoDB,f:Farm,viewerId:string,internal:boolean,from:string,to:string,lotId?:string){
  const rows:DocumentLine[]=[],owner=d.clients.find(x=>x.id===f.clientId),viewer=d.users.find(x=>x.id===viewerId);
  const figures=!!viewer&&can(viewer.roleId,"facturation","figures");
  function add(section:string,key:string,title:string,parts:unknown[],date?:string){
    const day=date?.slice(0,10);
    if(day&&(day<from||day>to))return;
    const value=parts.filter(x=>x!=null&&x!=="").join(" · ");
    if(value)rows.push({section,key,title,value,date:day});
  }
  const match=(id?:string)=>!lotId||id===lotId,lot=(id?:string)=>f.lots.find(l=>l.id===id)?.name;
  const tag=(id?:string)=>f.animals?.find(a=>a.id===id)?.tag;
  const base="Identification",herd="Cheptel",health="Actes réalisés",care="Dossiers de soins",food="Alimentation";
  add(base,"identity","Exploitation",[f.code,f.name,f.type,f.status]);
  add(base,"owner","Propriétaire",[owner?.code,owner?.name]);
  add(base,"address","Localisation",[f.location,f.region]);
  if(internal){
    add(base,"contact","Contacts",[owner?.phone,owner?.email,f.managerName,f.managerPhone]);
    add(base,"access","Accès et GPS",[f.access,f.gps]);
    add("Installations","area","Superficie",[f.landArea!=null?f.landArea+" m²":""]);
    for(const b of f.buildings||[])add("Installations","buildings","Bâtiments",[b.name,b.kind,"Capacité "+b.capacity,b.area?b.area+" m²":"",b.notes]);
    add(base,"notes","Notes internes",[f.notes]);
  }
  for(const l of f.lots.filter(x=>match(x.id))){
    add(herd,"lots","Lots",[l.name,l.species,l.category,l.ageRange,l.status]);
    for(const h of f.headcounts.filter(h=>h.lotId===l.id))add(herd,"counts","Effectifs relevés",[l.name,h.count,h.source],h.date);
  }
  for(const g of f.composition||[])if(match(g.lotId))for(const r of g.rows)add(herd,"groups","Répartition actuelle",[lot(g.lotId),g.species,r.label,r.sex,r.count,r.age,r.kg?r.kg+" kg":""]);
  const unit=(v:number|undefined,s:string)=>v===undefined?"":v+" "+s;
  for(const a of f.animals||[])if(match(a.lotId)){
    add(herd,"animals","Animaux identifiés",[a.tag,a.name,a.species,lot(a.lotId),a.sex,a.category,a.birthDate||a.ageText,a.status]);
    for(const m of a.measures||[])add(herd,"measures","Mensurations",[a.tag,unit(m.weightKg,"kg"),unit(m.estimatedKg,"kg estimés"),unit(m.chestCm,"cm de tour de poitrine"),unit(m.lengthCm,"cm de longueur"),unit(m.heightCm,"cm de hauteur"),necText(m.condition,m.weightKg??m.estimatedKg),m.note],m.date);
  }
  if(internal){
    for(const n of f.journal||[])if(match(n.lotId))add("Organisation","journal","Journal interne",[lot(n.lotId),tag(n.animalId),n.text],n.date);
    for(const r of f.broodRecords||[])if(match(r.lotId))add(herd,"brood","Démarrage des volailles",[lot(r.lotId),unit(r.dead,"morts"),r.cause,r.signs,unit(r.tempC,"°C"),unit(r.waterL,"L"),unit(r.feedKg,"kg d’aliments"),r.sampleG?.length?r.sampleG.join(", ")+" g":""],r.date);
    for(const r of d.feedLogs||[])if(r.farmId===f.id&&match(r.lotId||r.recipient?.lotId)){
      const group=[r.subject,r.species,lot(r.lotId),unit(r.headcount,"sujets")];
      if(r.waterL!=null)add(food,"water","Eau relevée",[...group,unit(r.waterL,"L")],r.date);
      if(r.feedKg!=null)add(food,"intake","Aliments relevés",[...group,unit(r.feedKg,"kg")],r.date);
      if(r.avgWeightKg!=null)add(herd,"average","Poids moyen",[...group,unit(r.avgWeightKg,"kg")],r.date);
      if(r.morts!=null||r.note)add(herd,"daily","Observations quotidiennes",[...group,unit(r.morts,"morts"),r.note],r.date);
    }
    if(!lotId)for(const w of d.herdWeighings||[])if(w.farmId===f.id)for(const g of w.groups)add(herd,"weights","Pesées par groupe",[w.species,g.label,g.count+" sujets",g.sample.length?g.sample.join(", ")+" kg":"",necText(g.condition,g.sample.reduce((a,b)=>a+b,0)/g.sample.length),w.note],w.date);
    for(const b of d.reproBatches||[])if(b.farmId===f.id)for(const a of b.females)if(match(f.animals?.find(y=>y.id===a.animalId)?.lotId)){
      const g=[b.species,a.label,b.protocol,b.method];
      for(const date of a.services)add("Reproduction","services","Saillies et inséminations",(a.serviceCounts?.[date]??1)>1?[...g,`${a.serviceCounts![date]} fois`]:g,date);
      if(a.resultDate)add("Reproduction","gestation","Contrôles",[...g,a.result],a.resultDate);
      if(a.birthDate)add("Reproduction","births","Mises bas",[...g,unit(a.bornAlive,"nés vivants"),unit(a.bornDead,"mort-nés")],a.birthDate);
    }
  }
  if(internal)for(const m of f.movements||[])if(match(m.lotId))add(herd,"moves","Mouvements",[lot(m.lotId),m.type,m.count,m.note],m.date);
  for(const v of f.visits.filter(x=>match(x.lotId))){
    add("Visites","visits","Motif et examen",[v.purpose,v.fieldVisit?.vet,v.examined!=null?v.examined+" examinés":""],v.date);
    if(v.fieldVisit){
      for(const [k,label] of Object.entries({purpose:"Motif",buildings:"Bâtiments",hygiene:"Hygiène",area:"Superficie",pasture:"Pâturages",feed:"Aliments",water:"Eau",issues:"Insuffisances",advice:"Recommandations"}))if(k!=="purpose")add("Visites","visit."+k,label,[v.fieldVisit.sections[k]],v.date);
      for(const o of v.fieldVisit.orders)add("Visites","orders","Ordonnances",[o.code,o.subject,o.body,o.review],v.date);
    }else add("Visites","report","Compte rendu",[v.report],v.date);
  }
  const names={vaccination:"Vaccinations",deparasitage:"Déparasitages",traitement:"Traitements",analyse:"Analyses",prelevement:"Prélèvements",conseil:"Conseils",autopsie:"Autopsies",autre:"Autres actes"};
  for(const i of f.interventions||[])if(match(i.lotId)){
    const who=[lot(i.lotId),i.species,i.group,tag(i.animalId),i.count+" sujets",unit(i.male,"mâles"),unit(i.female,"femelles"),i.age];
    add(health,i.kind,names[i.kind],[...who,i.product,i.problem,i.note,...(i.groups||[]).map(g=>g.label+" × "+g.count+" à "+g.dose+" "+(i.doseUnit||"")),...(i.stockOut||[]).map(x=>"Lot produit "+x.lotRef)],i.date);
    if(i.lab)add(health,"results","Résultats",[...who,i.lab.test,i.lab.name,i.lab.result||"En attente"],i.date);
  }
  for(const c of d.careCases||[])if(c.farmId===f.id&&match(c.lotId)){
    add(care,"cases","Cas rencontrés",[c.code,c.species,c.count,lot(c.lotId),tag(c.animalId),c.fieldMark,c.complaint],c.openedAt);
    if(c.exam.findings||c.diagnosis)add(care,"exam","Examen et diagnostic",[c.code,c.exam.findings,c.diagnosis],c.openedAt);
    for(const t of c.treatments)add(care,"rx","Traitements prescrits",[c.code,t.product,t.dose,t.route,t.duration],c.openedAt);
    if(c.advice)add(care,"advice","Consignes",[c.code,c.advice],c.openedAt);
    for(const u of c.followUps)add(care,"tracking","Évolution",[c.code,u.state,u.note],u.date);
  }
  for(const p of d.prophylaxisPlans||[])if(p.farmId===f.id&&match(p.lotId))for(const x of p.steps){
    const info=[p.code,p.name,p.species,lot(p.lotId),tag(p.animalId),p.groupLabel,x.label,x.product,x.lotRef?"Lot "+x.lotRef:""];
    if(x.status==="fait"&&x.doneDate)add("Prophylaxie","performed","Étapes réalisées",[...info,x.doneNote],x.doneDate);
    else if(internal&&x.status==="a_faire"&&p.status==="en_cours")add("Prophylaxie","planned","Échéances",info,x.dueDate);
  }
  if(!internal)return rows;
  for(const r of d.farmRations||[])if(r.farmId===f.id&&match(r.recipient?.lotId))add(food,"ration","Rations",[r.title,r.groupLabel,r.target,...r.items.map(i=>i.name+" "+i.qty+" "+iUnit(r)),r.note],r.date);
  for(const p of f.dossier?.programs||[])if(match(p.lotId)){
    if(p.start<=to&&p.end>=from)add(food,"feed","Programmes",[feedSummary(p,figures)]);
    for(const c of p.checks)add(food,"checks","Contrôles",[p.name,p.target,c.state,c.note],c.date);
  }
  for(const i of d.invoices)if(i.clientId===f.clientId&&!i.removedAt&&i.status!=="annulee"&&(i.ruralFarm===f.id||f.visits.some(v=>v.roundId&&v.roundId===i.herdRoundId||v.id===i.ruralVisit))&&match(i.counterTarget?.lotId||f.visits.find(v=>v.id===i.ruralVisit||v.roundId&&v.roundId===i.herdRoundId)?.lotId)){
    const t=i.counterTarget;
    if(t)add("Comptoir","sales","Achats déclarés, hors actes",[i.code,t.species,lot(t.lotId),t.group,tag(t.animalId),d.careCases?.find(c=>c.id===t.caseId)?.code,t.count,t.present?"Présent":"Absent",t.problem,...i.lines.map(l=>l.label+" × "+l.qty)],i.date);
    if(figures)add("Facturation","billing","Documents et soldes",[i.code,i.kind,i.status,invoiceTotal(i)+" F","Solde "+invoiceBalance(d,i)+" F"],i.date);
  }
  if(!lotId){
    for(const m of d.missions)if(m.farmIds.includes(f.id))add("Organisation","missions","Missions",[m.code,m.objective,m.status],m.date);
    for(const t of d.tasks)if(t.recordKey==="farm:"+f.id)add("Organisation","tasks","Actions à mener",[t.title,t.status,d.users.find(u=>u.id===t.assigneeId)?.name],t.dueDate);
    for(const i of d.interactions)if(i.farmId===f.id)add("Organisation","messages","Échanges",[i.channel,i.summary],i.date);
  }
  return rows;
}
export function iUnit(r:{kind:string;unit:string}){return r.kind==="journaliere"?"kg/j groupe":r.unit}
