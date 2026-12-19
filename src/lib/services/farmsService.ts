import {saveDossier,type DossierInput} from "../farmDossier";
import {createMission,setMissionStatus} from "./missionsService";
import type {DemoDB,ActionCtx,Mission,Interaction} from "../types";
import {notify} from "./core";
import { logCareFollowUp } from "./careService";
import type { FarmReview,Task } from "../types";
import { assignTeamTask } from "./teamTasksService";
import { createAppointment } from "./appointmentsService";
import { buildInvoice,createQuote,splitDraft } from "./invoicesService";
import type { InvoiceLine, Invoice, HerdTemplate, Product } from "../types";
import { uid } from "../format";
import { herdGroups } from "../herd";
import type { HerdSlice } from "../types";
import { farmTypeFromHerd, isMapsUrl } from "../farmProfile";
import { cleanPhotos } from "../photos";
import { can, roleIn, RESPONSIBLE_VET_ROLES } from "../permissions";
import type { CareCase, AttachedPhoto, AnimalMovement, Farm, FarmBuilding, FarmIntervention, FarmLot, FarmScaleSettings, FarmVisit } from "../types";
import { audit, fail, must, nextCode, produce, requireRole, type Service } from "./core";

export type FarmInput = Pick<Farm, "name" | "clientId" | "type" | "location" | "region" | "gps" | "access" | "managerName" | "managerPhone" | "status" | "mapsUrl"> & Partial<Pick<Farm, "notes">> & {
  /** Cheptel initial : une ligne par espèce (crée un lot par espèce). */
  herd?: { species: string; count: number; category?: string }[];
};

export const createFarm: Service<FarmInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    if (!input.name.trim()) fail("Nom de l'exploitation requis.");
    if (input.mapsUrl && !isMapsUrl(input.mapsUrl)) fail("Le lien doit être un lien Google Maps (maps.app.goo.gl, google.com/maps…).");
    must(d.clients.find((c) => c.id === input.clientId), "Client associé introuvable.");
    const id = uid("farm");
    const code = nextCode(d, "farm", "EXP");
    const { herd, ...base } = input;
    const lines = (herd ?? []).filter((h) => h.species && h.count > 0);
    const day = ctx.now.slice(0, 10);
    const lots = lines.map((h) => ({ id: uid("flot"), name: `${h.species}${h.category ? ` — ${h.category}` : ""}`, species: h.species, category: h.category || undefined, startDate: day, status: "actif" as const }));
    d.farms.unshift({
      ...base,
      type: lines.length ? farmTypeFromHerd(lines.map((h) => h.species)) : base.type,
      id,
      code,
      contacts: [],
      buildings: [],
      lots,
      headcounts: lots.map((l, k) => ({ id: uid("hc"), lotId: l.id, date: day, count: lines[k].count, authorId: ctx.user.id, source: "declaration" as const })),
      movements: lots.map((l, k) => ({ id: uid("amv"), lotId: l.id, date: day, type: "entree" as const, count: lines[k].count, note: "Effectif déclaré à l'enregistrement" })),
      visits: [],
      interventions: [],
      createdAt: day,
    });
    audit(d, ctx, { module: "Exploitations", action: "Création", target: `${code} — ${input.name}` });
    return { message: `Exploitation ${code} créée.`, data: id };
  });

export const updateFarm: Service<{ id: string; patch: Partial<FarmInput> }> = (db, ctx, { id, patch }) =>
  produce(db, (d) => {
    const f = must(d.farms.find((x) => x.id === id));
    if (patch.mapsUrl && !isMapsUrl(patch.mapsUrl)) fail("Le lien doit être un lien Google Maps (maps.app.goo.gl, google.com/maps…).");
    const { herd: _herd, ...rest } = patch;
    void _herd;
    Object.assign(f, rest);
    audit(d, ctx, { module: "Exploitations", action: "Modification", target: f.code });
    return { message: "Exploitation mise à jour." };
  });

export const addBuilding: Service<{ farmId: string; b: Omit<FarmBuilding, "id"> }> = (db, ctx, { farmId, b }) =>
  produce(db, (d) => {
    if (!b.name.trim()) fail("Nom du bâtiment requis.");
    must(d.farms.find((x) => x.id === farmId)).buildings.push({ ...b, id: uid("bat") });
    return { message: "Bâtiment ajouté." };
  });

/** v103 : superficie du terrain et bâtiments / enclos (dimensions, surface, capacité). */
export const saveFarmLand: Service<{ farmId: string; landArea?: number }> = (db, ctx, { farmId, landArea }) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet", "assistant", "gerant", "accueil"], "superficie de l'exploitation");
    const f = must(d.farms.find((x) => x.id === farmId), "Exploitation introuvable.");
    if (landArea !== undefined && !(landArea > 0)) fail("Superficie invalide.");
    f.landArea = landArea;
    audit(d, ctx, { module: "Exploitations", action: "Superficie du terrain", target: f.code, newValue: landArea ? `${landArea} m²` : "—" });
    return { message: "Superficie enregistrée." };
  });

export const saveBuilding: Service<{ farmId: string; b: FarmBuilding | Omit<FarmBuilding, "id"> }, string> = (db, ctx, { farmId, b }) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet", "assistant", "gerant", "accueil"], "bâtiments de l'exploitation");
    const f = must(d.farms.find((x) => x.id === farmId), "Exploitation introuvable.");
    if (!b.name.trim()) fail("Nom du bâtiment ou de l'enclos requis.");
    for (const k of ["area", "length", "width", "height", "capacity"] as const) if (b[k] !== undefined && b[k] !== null && !(Number(b[k]) >= 0)) fail("Dimensions invalides.");
    const area = b.area || (b.length && b.width ? Math.round(b.length * b.width * 100) / 100 : undefined);
    const clean = { ...b, name: b.name.trim(), area, capacity: Math.round(b.capacity || 0) };
    if ("id" in b && b.id) {
      const i = f.buildings.findIndex((x) => x.id === b.id);
      if (i < 0) fail("Bâtiment introuvable.");
      f.buildings[i] = clean as FarmBuilding;
      return { message: "Bâtiment mis à jour.", data: b.id };
    }
    const id = uid("bat");
    f.buildings.push({ ...clean, id });
    audit(d, ctx, { module: "Exploitations", action: "Bâtiment ou enclos ajouté", target: f.code, newValue: clean.name });
    return { message: "Bâtiment ou enclos ajouté.", data: id };
  });

export const deleteBuilding: Service<{ farmId: string; id: string }> = (db, ctx, { farmId, id }) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet", "gerant"], "bâtiments de l'exploitation");
    const f = must(d.farms.find((x) => x.id === farmId), "Exploitation introuvable.");
    f.buildings = f.buildings.filter((x) => x.id !== id);
    for (const l of f.lots) if (l.buildingId === id) l.buildingId = undefined;
    return { message: "Bâtiment retiré (les lots restent)." };
  });

/** v104 : note datée sur la fiche (observation, consigne, rappel). */
export const addFarmNote: Service<{ farmId: string; text: string; date?: string; lotId?: string; animalId?: string }, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet", "vet_consultant", "assistant", "gerant", "accueil"], "notes de l'exploitation");
    const f = must(d.farms.find((x) => x.id === input.farmId), "Exploitation introuvable.");
    const text = input.text.trim();
    if (!text) fail("Écrivez la note.");
    if (text.length > 4000) fail("Note trop longue (4 000 caractères au plus).");
    const date = input.date || ctx.now.slice(0, 10);
    if (date > ctx.now.slice(0, 10)) fail("Date dans le futur.");
    const id = uid("fnote");
    (f.journal = f.journal ?? []).unshift({ id, date, text, byId: ctx.user.id, lotId: input.lotId || undefined, animalId: input.animalId || undefined });
    f.journal.sort((a, b) => b.date.localeCompare(a.date));
    return { message: "Note ajoutée.", data: id };
  });

export const removeFarmNote: Service<{ farmId: string; id: string }> = (db, ctx, { farmId, id }) =>
  produce(db, (d) => {
    const f = must(d.farms.find((x) => x.id === farmId), "Exploitation introuvable.");
    const n = must((f.journal ?? []).find((x) => x.id === id), "Note introuvable.");
    if (ctx.user.roleId !== "dg" && n.byId !== ctx.user.id) fail("Seul l'auteur ou le DG retire une note.");
    f.journal = (f.journal ?? []).filter((x) => x.id !== id);
    return { message: "Note retirée." };
  });

export const setLotBuilding: Service<{ farmId: string; lotId: string; buildingId?: string }> = (db, ctx, { farmId, lotId, buildingId }) =>
  produce(db, (d) => {
    const f = must(d.farms.find((x) => x.id === farmId), "Exploitation introuvable.");
    const l = must(f.lots.find((x) => x.id === lotId), "Lot introuvable.");
    if (buildingId) must(f.buildings.find((b) => b.id === buildingId), "Bâtiment introuvable.");
    l.buildingId = buildingId || undefined;
    return { message: "Lot logé dans ce bâtiment." };
  });

/** Surfaces : terrain, bâti, densité par bâtiment (têtes par m²). */
export function farmSurfaces(f: Farm) {
  const rows = f.buildings.map((b) => {
    const area = b.area || (b.length && b.width ? b.length * b.width : 0);
    const heads = f.lots.filter((l) => l.buildingId === b.id && l.status === "actif").reduce((s, l) => s + currentHeadcount(f, l.id), 0);
    return { b, area, heads, density: area && heads ? Math.round((heads / area) * 100) / 100 : undefined, perHead: area && heads ? Math.round((area / heads) * 100) / 100 : undefined };
  });
  const built = rows.reduce((s, r) => s + r.area, 0);
  return { rows, built, land: f.landArea, share: f.landArea && built ? Math.round((built / f.landArea) * 1000) / 10 : undefined };
}

export const addFarmLot: Service<{ farmId: string; lot: Omit<FarmLot, "id" | "status">; initialCount: number }> = (db, ctx, { farmId, lot, initialCount }) =>
  produce(db, (d) => {
    if (!lot.name.trim()) fail("Nom du lot / troupeau requis.");
    const f = must(d.farms.find((x) => x.id === farmId));
    const id = uid("flot");
    f.lots.push({ ...lot, id, status: "actif" });
    if (initialCount > 0) {
      f.movements.push({ id: uid("amv"), lotId: id, date: lot.startDate, type: "entree", count: initialCount, note: "Mise en place" });
      f.headcounts.push({ id: uid("hc"), lotId: id, date: lot.startDate, count: initialCount, authorId: ctx.user.id, source: "declaration" });
    }
    return { message: "Lot / troupeau ajouté." };
  });

export const addHeadcount: Service<{ farmId: string; lotId: string; date: string; count: number }> = (db, ctx, input) =>
  produce(db, (d) => {
    if (input.count < 0) fail("Effectif invalide.");
    must(d.farms.find((x) => x.id === input.farmId)).headcounts.push({ id: uid("hc"), lotId: input.lotId, date: input.date, count: input.count, authorId: ctx.user.id, source: "visite" });
    return { message: "Effectif daté enregistré." };
  });

export const addAnimalMovement: Service<{ farmId: string; mv: Omit<AnimalMovement, "id"> }> = (db, ctx, { farmId, mv }) =>
  produce(db, (d) => {
    if (!(mv.count > 0)) fail("Le nombre d'animaux doit être positif.");
    must(d.farms.find((x) => x.id === farmId)).movements.push({ ...mv, id: uid("amv") });
    return { message: "Mouvement d'animaux enregistré." };
  });

export const addFarmVisit: Service<{ farmId: string; visit: Omit<FarmVisit, "id"> }> = (db, ctx, { farmId, visit }) =>
  produce(db, (d) => {
    if (!visit.purpose.trim()) fail("Objet de la visite requis.");
    const f = must(d.farms.find((x) => x.id === farmId));
    if (!visit.vetId) fail("Intervenant principal requis.");
    f.visits.unshift({ ...visit, teamIds:[...new Set([visit.vetId,...(visit.teamIds??[])])], id: uid("vis") });
    audit(d, ctx, { module: "Exploitations", action: "Visite enregistrée", target: f.code });
    return { message: "Visite enregistrée." };
  });

export function currentHeadcount(f: Farm, lotId: string): number {
  const last = f.headcounts.filter((h) => h.lotId === lotId).sort((a, b) => b.date.localeCompare(a.date))[0];
  return last?.count ?? 0;
}

export const addFarmIntervention: Service<{ farmId: string; it: Omit<FarmIntervention, "id" | "byId"> }> = (db, ctx, { farmId, it }) =>
  produce(db, (d) => {
    const f = must(d.farms.find((x) => x.id === farmId));
    if (!it.species) fail("Espèce requise.");
    if (!(it.count >= 0)) fail("Nombre d'animaux invalide.");
    if (it.lab?.reportUrl && !/^https?:\/\//i.test(it.lab.reportUrl)) fail("Lien du compte rendu invalide (https://…).");
    f.interventions = f.interventions ?? [];
    f.interventions.unshift({ ...it, id: uid("fint"), byId: ctx.user.id });
    audit(d, ctx, { module: "Exploitations", action: "Intervention", target: `${f.code} — ${it.kind} ${it.species}` });
    return { message: "Intervention enregistrée." };
  });

/** Catégorie fixée à la main (ou retour au calcul automatique si scale = null). */
export const setFarmScale: Service<{ farmId: string; scale: "petit" | "moyen" | "gros" | null; reason: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    const f = must(d.farms.find((x) => x.id === input.farmId));
    if (input.scale && !input.reason.trim()) fail("Indiquez pourquoi vous fixez la catégorie.");
    f.scaleOverride = input.scale ? { scale: input.scale, reason: input.reason.trim(), byId: ctx.user.id, at: ctx.now } : undefined;
    audit(d, ctx, { module: "Exploitations", action: "Catégorie d'éleveur", target: `${f.code} → ${input.scale ?? "automatique"}` });
    return { message: input.scale ? "Catégorie fixée." : "Catégorie recalculée automatiquement." };
  });

/** Mise à jour directe de l'effectif d'un lot (historisée en interne). */
export const setLotCount: Service<{ farmId: string; lotId: string; count: number; status?: "actif" | "cloture" }> = (db, ctx, input) =>
  produce(db, (d) => {
    const f = must(d.farms.find((x) => x.id === input.farmId));
    const l = must(f.lots.find((x) => x.id === input.lotId));
    if (!(input.count >= 0)) fail("Effectif invalide.");
    f.headcounts.push({ id: uid("hc"), lotId: l.id, date: ctx.now.slice(0, 10), count: input.count, authorId: ctx.user.id, source: "declaration" });
    if (input.status) l.status = input.status;
    return { message: "Effectif mis à jour." };
  });

export const saveFarmScaleSettings: Service<FarmScaleSettings> = (db, ctx, input) =>
  produce(db, (d) => {
    if (ctx.user.roleId !== "dg") fail("Seul le DG règle les catégories d'éleveurs.");
    for (const [k, [a, b]] of Object.entries(input.herd)) if (!(a >= 0 && b > a)) fail(`Seuils incohérents pour ${k} : le « gros » doit dépasser le « moyen ».`);
    if (!(input.revenue[1] > input.revenue[0])) fail("Seuils de chiffre d'affaires incohérents.");
    d.settings.farmScale = input;
    return { message: "Catégories d'éleveurs enregistrées." };
  });

/** Photos de l'exploitation (bâtiments, accès, installations). */
export const setFarmPhotos: Service<{ farmId: string; photos: AttachedPhoto[] }> = (db, ctx, input) =>
  produce(db, (d) => {
    const f = must(d.farms.find((x) => x.id === input.farmId), "Exploitation introuvable.");
    f.photos = cleanPhotos(input.photos, 16);
    audit(d, ctx, { module: "Exploitations", action: "Photos", target: f.code, newValue: String(f.photos.length) });
    return { message: "Photos de l'exploitation enregistrées." };
  });



export type Prevention = "vaccination" | "deparasitage";
export type RoundRow = { prescription?:string; mark: string; count: number; signs: string; treatment: string; review: string; pending: Prevention[]; animalId?: string };
export type DosePlan = {
  mode:"bundle"|"volume";
  groups:{label:string;count:number}[];
  items:{productId:string;unit?:string;capacity?:number;doses:number[];remainder:""|"keep"|"discard"}[];
};
export function doseQuantity(groups:DosePlan["groups"],doses:number[]){
  return groups.reduce((s,g,i)=>s+g.count*Math.round(doses[i]*1000),0)/1000;
}
export type RoundCharge = { plan?:DosePlan; productId?: string; tariffId?: string; label: string; qty: number; unitPrice: number };
type TemplateAction = {template:RoundCharge;id?:string} | {archiveTemplate:string;archived:boolean};
export function templateCharge(model:HerdTemplate):RoundCharge {
  return {label:model.label,unitPrice:model.unitPrice,qty:1,plan:{mode:"bundle",
    groups:model.categories.map(label=>({label,count:0})),
    items:model.items.map(x=>({productId:x.productId,unit:x.unit,capacity:x.capacity,doses:[...x.doses],remainder:""}))}};
}
export function templateReady(model:HerdTemplate,products:Product[]){
  return !model.archived && model.items.every(i=>products.some(p=>p.id===i.productId&&p.status==="actif"&&p.clinicUse?.unit===i.unit&&p.clinicUse?.perStockUnit===i.capacity));
}
export const fieldSections = {
  purpose:"Motif de la visite", buildings:"Bâtiments et équipements", hygiene:"Hygiène et sécurité",
  area:"Superficie et organisation des espaces", pasture:"Pâturages et environnement",
  feed:"Aliments, quantités et fréquences", water:"Eau et abreuvement",
  issues:"Insuffisances constatées", advice:"Recommandations et délais"
};
export const visitStates={amelioration:"Amélioration",stable:"Stable",aggravation:"Aggravation",gueri:"Guérison",deces:"Décès"};
export const adviceStates={todo:"À faire",partial:"En partie réalisé",done:"Réalisé"};
export function farmTaskState(t:Task){
  if(t.review?.status==="a_reprendre")return "À reprendre";
  if(t.status==="termine")return t.review?.status==="a_verifier"?"À valider":t.review?.status==="valide"?"Validée":"Terminée";
  return t.status==="en_attente"?"En attente":t.status==="en_cours"?"En cours":"À faire";
}
export function farmReviewItems(farm:Farm){
  const visits=[...farm.visits].sort((a,b)=>b.date.localeCompare(a.date));
  const updates=new Map<string,FarmReview["checks"][number]>();
  for(const v of visits)for(const check of v.review?.checks??[])if(!updates.has(check.key))updates.set(check.key,check);
  const items=visits.flatMap(v=>(v.fieldVisit?.sections.advice??"").split(/\r?\n/).map((line,i)=>{
    const key=v.id+"-"+i;
    const current=updates.get(key)??{key,status:"todo" as const,note:""};
    return {...current,text:line.trim(),date:v.date};
  }).filter(x=>x.text));
  return {visits,items};
}
export type RecoveryAct={caseId:string;kind:Prevention;action:"plan"|"done";date:string;note:string;charge?:RoundCharge};
export type RuralAction={rural:"contact"|"lab"|"link"|"submit"|"changes"|"approve"|"program"|"correct";farmId:string;missionId?:string;note:string;id?:string;date?:string;leader?:string;channel?:Interaction["channel"];category?:string;target?:Mission["ruralType"]|"task"|"quote"|"estimate"|"";severity?:"grave"|"vitale"|"moderee";diagnosis?:string;round?:string;count?:number;male?:number;female?:number;age?:string;amount?:number};

export function ruralData(d:DemoDB,ctx:ActionCtx,input:RuralAction){
  const f=must(d.farms.find(x=>x.id===input.farmId));
  const role=ctx.user.roleId;
  const day=ctx.now.slice(0,10);
  const text=input.note.trim();
  const m=input.missionId?must(d.missions.find(x=>x.id===input.missionId&&x.establishmentId===ctx.establishmentId&&x.farmIds.includes(f.id)&&x.status!=="annulee"),"Mission incompatible."):undefined;
  if(m&&!can(role,"missions","update")&&input.rural!=="link")fail("Modification de mission non autorisée.");
  const person=(id?:string)=>must(d.users.find(u=>u.active&&u.id===id),"Responsable requis.");
  const date=input.date||day;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)fail("Date invalide.");
  if(input.rural==="contact"){
    if(!text||!input.id)fail("Précisez la demande ou l’échange.");
    if(d.interactions.some(i=>i.id===input.id))fail("Échange déjà enregistré.");
    const entry:Interaction={id:input.id,farmId:f.id,missionId:m?.id,clientId:f.clientId,date:day,channel:input.channel||"appel",userId:ctx.user.id,summary:[input.category,text].filter(Boolean).join(" · "),simulated:false,urgent:input.target==="urgence"||input.category==="Urgence"};
    d.interactions.unshift(entry);
    if(input.target&&["visite","mission","task","quote"].includes(input.target)&&date<day)fail("Choisissez une échéance à partir d’aujourd’hui.");
    if(input.target==="estimate"){
      if(!can(role,"facturation","create")||!Number.isSafeInteger(input.amount)||!(input.amount!>0))fail("Montant du devis requis et facturation autorisée.");
      const quote=createQuote(d,ctx,{clientId:f.clientId,lines:[{id:uid("il"),label:text,qty:1,unitPrice:input.amount!,discountPct:0,kind:"service"}],validDays:30,notes:f.name+" · "+(m?.code||"Demande de l’éleveur")});
      if(!quote.ok)fail(quote.error);
      Object.assign(d,quote.db);
      must(d.interactions.find(i=>i.id===entry.id)).quoteId=quote.data;
    }else if(input.target==="task"||input.target==="quote"){
      const r=assignTeamTask(d,ctx,{recordKey:"farm:"+f.id,title:(input.target==="quote"?"Préparer le devis · ":"")+text,description:f.name,assigneeId:person(input.leader).id,dueDate:date,priority:entry.urgent?"urgente":"normale",category:"equipe"});
      if(!r.ok)fail(r.error);
      Object.assign(d,r.db);
    }else if(input.target){
      if(!can(role,"missions","create"))fail("Création de mission non autorisée.");
      const urgent=input.target==="urgence";
      const client=must(d.clients.find(c=>c.id===f.clientId));
      const leaderId=person(input.leader).id;
      const serviceDate=urgent?day:date;
      const r=createMission(d,ctx,{ruralType:input.target,category:urgent?"urgence":"exploitation",serviceType:"intervention",location:f.location,objective:text,date:serviceDate,endDate:serviceDate,teamIds:[],leaderId,farmIds:[f.id],clientIds:[f.clientId],plannedInterventions:[text],emergency:urgent?{calledAt:ctx.now,caller:client.name,callerPhone:client.phone||"",animals:"",reason:text,severity:input.severity||"moderee"}:undefined});
      if(!r.ok)fail(r.error);
      Object.assign(d,r.db);
      must(d.interactions.find(i=>i.id===entry.id)).missionId=r.data;
      if(!urgent){
        const started=setMissionStatus(d,ctx,{id:r.data!,status:"planifiee"});
        if(!started.ok)fail(started.error);
        Object.assign(d,started.db);
      }
    }
  }else if(input.rural==="program"){
    const plan=must(d.prophylaxisPlans?.find(p=>p.id===input.id&&p.farmId===f.id));
    if(plan.missionId&&plan.missionId!==m?.id)fail("Programme déjà rattaché.");
    plan.missionId=m?.id;
    if(text)plan.groupLabel=text;
  }else if(input.rural==="lab"){
    if(!roleIn(role,RESPONSIBLE_VET_ROLES)||!text)fail("Résultat et validation vétérinaire requis.");
    const test=must(f.interventions?.find(x=>x.id===input.id&&x.lab));
    const lab=must(test.lab);
    lab.result=text;lab.status="resultat";lab.reviewedAt=ctx.now;lab.reviewer=ctx.user.id;
    const c=d.careCases?.find(x=>x.id===test.caseId&&x.farmId===f.id);
    if(c&&input.diagnosis?.trim())c.diagnosis=input.diagnosis.trim();
    if(c)notify(d,ctx,{title:"Résultat disponible · "+c.code,body:lab.test||f.name,link:"/exploitations/"+f.id+"?suivi="+c.id,level:"info",toUserIds:[c.vetId]});
  }else if(input.rural==="correct"){
    if(!text)fail("Justifiez la correction.");
    const it=must(f.interventions?.find(x=>x.id===input.id));
    checkRuralCounts(input.count!,input.male,input.female);
    if(it.count!==input.count&&(it.stockOut?.length||it.roundToken||it.missionId))fail("Pour un acte lié, conservez l’effectif enregistré et corrigez la répartition.");
    audit(d,ctx,{module:"Exploitations",action:"Correction des effectifs",target:it.id,newValue:JSON.stringify([it.count,it.male,it.female,input.count,input.male,input.female,text])});
    Object.assign(it,{male:input.male,female:input.female,age:input.age,count:input.count});
  }else if(input.rural==="link"){
    if(!can(role,"facturation","create"))fail("Facturation non autorisée.");
    const inv=must(d.invoices.find(i=>i.id===input.id&&i.kind==="facture"&&i.clientId===f.clientId&&i.establishmentId===ctx.establishmentId&&i.status!=="annulee"),"Facture incompatible.");
    const v=input.round?must(f.visits.find(x=>x.id===input.round)):undefined;
    if(v?.missionId&&m&&v.missionId!==m.id)fail("Visite associée à une autre mission.");
    const mid=m?.id||v?.missionId;
    if(!can(role,"facturation","figures")&&inv.authorId!==ctx.user.id)fail("Accès à la facture non autorisé.");
    if(mid&&!v&&d.invoices.some(i=>i.id!==inv.id&&i.clientId===f.clientId&&i.status!=="annulee"&&(i.ruralMission===mid||i.lines.some(l=>l.source?.kind==="mission"&&l.source.id===mid))))fail("Cette mission comporte déjà une facture. Choisissez une visite distincte.");
    if(!mid&&!v)fail("Sélectionnez une mission ou une visite.");
    if(inv.ruralFarm&&inv.ruralFarm!==f.id||inv.ruralMission&&inv.ruralMission!==mid||inv.ruralVisit&&inv.ruralVisit!==v?.id||inv.herdRoundId&&inv.herdRoundId!==v?.roundId||inv.lines.some(l=>l.source?.kind==="mission"&&l.source.id!==mid))fail("Cette facture est déjà liée à une autre intervention.");
    if(v&&d.invoices.some(i=>i.id!==inv.id&&i.status!=="annulee"&&(i.ruralVisit===v.id||v.roundId&&i.herdRoundId===v.roundId)))fail("Visite déjà facturée.");
    inv.ruralMission=mid;inv.ruralFarm=f.id;inv.ruralVisit=v?.id;
  }else{
    const mission=must(m);
    if(mission.status!=="en_cours")fail("Démarrez d’abord la mission.");
    if(input.rural==="submit"){
      if(!mission.report.trim()||mission.validation==="pending")fail("Rapport manquant ou déjà transmis.");
      mission.fieldWorkflow=true;mission.validation="pending";
      notify(d,ctx,{title:"Mission à valider · "+mission.code,body:mission.objective,link:"/missions/"+mission.id,level:"info",toUserIds:d.users.filter(u=>u.active&&u.roleId==="dg").map(u=>u.id)});
    }else{
      if(role!=="dg"||mission.validation!=="pending")fail("Validation DG requise.");
      if(input.rural==="changes"&&!text)fail("Précisez les corrections à effectuer.");
      mission.validation=input.rural==="approve"?"approved":"changes";mission.reviewNote=text;
      notify(d,ctx,{title:mission.validation==="approved"?"Mission validée":"Corrections demandées",body:mission.code+" · "+text,level:"info",link:"/missions/"+mission.id,toUserIds:[...new Set([mission.leaderId,...mission.teamIds])]});
      if(input.rural==="approve"){
        if(d.invoices.some(i=>i.ruralMission===mission.id&&i.herdRoundId&&["brouillon","a_valider"].includes(i.status)&&(i.herdUsage?.length||i.lines.some(l=>l.productId))))fail("Validez les sorties des factures de visite avant la clôture.");
        if(mission.stock.some(l=>!l.reconciled))fail("Rapprochez le stock avant clôture.");
        const r=setMissionStatus(d,ctx,{id:mission.id,status:"terminee"});
        if(!r.ok)fail(r.error);
        Object.assign(d,r.db);
      }
    }
  }
  audit(d,ctx,{module:"Exploitations",action:"Suivi terrain · "+input.rural,target:m?.code||f.code,newValue:input.id||text});
  return {message:"Enregistrement effectué."};
}
export function checkRuralCounts(count:number,male=0,female=0){
  if(!Number.isSafeInteger(count)||count<1||![male,female].every(n=>Number.isSafeInteger(n)&&n>=0)||male+female>count)fail("Répartition invalide ou supérieure à l’effectif.");
}
export type RoundInput = {
  missionId?:string;duration?:number;split?:boolean;
  results?:{label:string;state:"réalisée"|"partielle"|"reportée";reason:string}[];
  tests?:{subject:string;name:string;tariffId?:string;price:number;lab:string;suspicion:string}[];
  requests?:{category:string;note:string}[];
  catchUp?:RecoveryAct[];
  review?:FarmReview;
  field?:Partial<Record<keyof typeof fieldSections,string>>;
  photos?:AttachedPhoto[];
  tasks?:{title:string;assigneeId:string;dueDate:string}[];
  next?:string; minutes?:number; charges?: RoundCharge[]; farmId: string; token: string; date: string; vetId: string; teamIds: string[]; lotId: string; species: string; total: number; report: string; rows: RoundRow[]; actions: { male?:number;female?:number;age?:string;price?:number;tariffId?:string;stepId?:string;group?:string; kind: Prevention; count: number; product: string }[] };
export type RoundUpdate = { farmId: string; caseId: string; kind: Prevention; action: "plan" | "done" | "cancel"; date: string; note: string };
/** Plafonds des photos d'un compte rendu de visite d'élevage. */
export const MAX_VISIT_PHOTOS = 6;
export const MAX_VISIT_PHOTO_CHARS = 450_000;
export const roundLabel = (kind: Prevention) => kind === "vaccination" ? "Vaccination" : "Déparasitage";
export const saveHerdRound: Service<DossierInput|RuralAction|{farmId:string;species:string;lotId:string;composition:HerdSlice[]} | TemplateAction | RoundInput | RoundUpdate | {farmId:string; roundId:string; charges:RoundCharge[]}> = (db, ctx, input) =>
  produce(db, d => {
    const role = ctx.user.roleId;
    if("dossier" in input)return saveDossier(d,ctx,input);
    if (!can(role, "exploitations", "update")) fail("Modification de l’exploitation non autorisée.");
    if("rural" in input)return ruralData(d,ctx,input);
    const precise=(n:number)=>n>0&&Number.isSafeInteger(Math.round(n*1000))&&Math.round(n*1000)/1000===n;
    if("template" in input || "archiveTemplate" in input){
      if(!["dg","vet"].includes(role)||!can(role,"facturation","create"))fail("Gestion des forfaits réservée au DG et aux vétérinaires habilités.");
      const models=d.herdTemplates??=[];
      if("archiveTemplate" in input){
        const current=must(models.find(x=>x.id===input.archiveTemplate),"Forfait introuvable.");
        current.archived=input.archived;
        const action=input.archived?"Forfait archivé":"Forfait réactivé";
        audit(d,ctx,{module:"Exploitations",action,target:current.label});
        return {message:action};
      }
      const {label,unitPrice,plan}=input.template;
      const old=input.id?must(models.find(m=>m.id===input.id),"Forfait introuvable."):undefined;
      if(!label.trim()||models.some(m=>m!==old&&m.label.toLowerCase()===label.trim().toLowerCase()))fail("Choisissez un nom unique pour ce forfait.");
      if(!Number.isSafeInteger(unitPrice)||unitPrice<=0)fail("Prix par animal requis.");
      if(!plan||plan.mode!=="bundle"||!plan.groups.length||!plan.items.length)fail("Ajoutez au moins une catégorie et un produit au forfait.");
      const categories=plan.groups.map(g=>g.label.trim());
      if(categories.includes("")||new Set(categories.map(c=>c.toLowerCase())).size!==categories.length)fail("Chaque catégorie doit avoir un nom distinct.");
      const seen=new Set<string>();
      const items=plan.items.map(x=>{
        const p=must(d.products.find(v=>v.id===x.productId&&v.status==="actif"),"Produit indisponible.");
        const cu=must(p.clinicUse,"Configurez l’usage clinique du produit.");
        if(seen.has(p.id))fail("Produit en double.");
        seen.add(p.id);
        if(x.unit!==undefined&&(x.unit!==cu.unit||x.capacity!==cu.perStockUnit))fail("Conditionnement modifié. Retirez puis ajoutez à nouveau le produit.");
        if(!cu.unit.trim()||!precise(cu.perStockUnit)||x.doses.length!==categories.length||!x.doses.every(precise))fail("Vérifiez la contenance et toutes les doses par catégorie (trois décimales maximum).");
        return {productId:p.id,name:p.name,unit:cu.unit,capacity:cu.perStockUnit,doses:[...x.doses]};
      });
      const model={id:old?.id??uid("forfait"),label:label.trim(),unitPrice,categories,items,archived:false};
      if(old)Object.assign(old,model);else models.unshift(model);
      const action=old?"Forfait modifié":"Forfait créé";
      audit(d,ctx,{module:"Exploitations",action,target:model.label,newValue:model.id});
      return {message:action};
    }
    const farm = must(d.farms.find(x => x.id === input.farmId), "Exploitation introuvable.");
    if("composition" in input){
      const h=must(herdGroups(farm).find(x=>x.species===input.species),"Cheptel introuvable.");
      const lot=input.lotId?must(h.lots.find(x=>x.id===input.lotId),"Lot introuvable."):undefined;
      const total=lot?currentHeadcount(farm,lot.id):h.total-h.heads;
      const rows=input.composition.filter(r=>r.count!==0);
      const names=new Set<string>();
      for(const r of rows){
        const key=r.sex+r.label.trim().toLowerCase();
        if(!r.label.trim()||!["M","F","?"].includes(r.sex)||names.has(key)||!Number.isSafeInteger(r.count)||r.count<1||(r.kg!==undefined&&(!Number.isFinite(r.kg)||r.kg<=0)))fail("Vérifiez les catégories, les doublons et les valeurs positives.");
        names.add(key);
      }
      if(rows.reduce((s,r)=>s+r.count,0)>total)fail("La répartition dépasse l’effectif.");
      farm.composition=(farm.composition??[]).filter(x=>x.species!==h.species||x.lotId!==input.lotId);
      farm.composition.push({species:h.species,lotId:input.lotId,rows:structuredClone(rows),at:ctx.now,byId:ctx.user.id});
      audit(d,ctx,{module:"Exploitations",action:"Répartition du cheptel",target:farm.code+" · "+(lot?.name??h.species),newValue:JSON.stringify(rows)});
      return {message:"Répartition enregistrée."};
    }
    const today = ctx.now.slice(0,10);
    const valid = (s: string) => /^\d{4}-\d\d-\d\d$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10) === s;
    const positive = (n: number) => Number.isSafeInteger(n) && n > 0;
    const kinds = ["vaccination","deparasitage"];
    const staff = (id: string) => d.users.some(u => u.active && u.id === id && roleIn(u.roleId, ["dg","vet","assistant"]));
    const cases = d.careCases ??= [];
    const records = farm.interventions ??= [];
    const bill = (token:string, charges:RoundCharge[]) => {
      if (!can(role,"facturation","create")) fail("Facturation non autorisée.");
      const visit = must(farm.visits.find(v=>v.roundId===token && !!token),"Bilan introuvable.");
      const linked = cases.filter(c=>c.farmId===farm.id && c.roundId===token);
      if (d.invoices.some(i=>i.status!=="annulee" && (i.herdRoundId===token || i.ruralVisit===visit.id || (visit.missionId&&i.clientId===farm.clientId&&(i.ruralMission===visit.missionId&&!i.ruralVisit||!i.herdRoundId&&i.lines.some(l=>l.source?.kind==="mission"&&l.source.id===visit.missionId))) || linked.some(c=>c.invoiceId===i.id)))) fail("Bilan ou dossier déjà facturé.");
      const usage:NonNullable<Invoice["herdUsage"]>=[];
      const lines = charges.map((l):InvoiceLine=>{
        if(l.plan){
          const {mode,groups,items}=l.plan;
          if(!["bundle","volume"].includes(mode)||!groups.length||!items.length||(mode==="volume"&&items.length!==1))fail("Vérifiez les groupes et les produits du forfait ou du prélèvement.");
          if(groups.some(g=>!g.label.trim()||!Number.isSafeInteger(g.count)||g.count<0))fail("Indiquez chaque catégorie et son effectif.");
          const count=groups.reduce((n,g)=>n+g.count,0);
          if(!positive(count))fail("Indiquez au moins un animal concerné.");
          if(count>(visit.examined??Infinity))fail("Effectif supérieur au nombre examiné.");
          if(!Number.isSafeInteger(l.unitPrice)||l.unitPrice<=0)fail("Saisissez le prix par animal ou par unité utilisée.");
          for(const item of items){
            if(usage.some(u=>u.productId===item.productId)||charges.some(x=>x.productId===item.productId))fail("Produit en double. Regroupez ses doses sur une seule ligne.");
            const p=must(d.products.find(x=>x.id===item.productId&&x.status==="actif"),"Produit indisponible.");
            const cu=must(p.clinicUse,"Configurez l’usage clinique du produit.");
            if(item.unit!==undefined&&(item.unit!==cu.unit||item.capacity!==cu.perStockUnit))fail("Conditionnement modifié. Vérifiez le forfait.");
            if(!cu.unit.trim()||!precise(cu.perStockUnit)||item.doses.length!==groups.length||!item.doses.every(precise))fail("Précisez les quantités positives par animal, avec trois décimales maximum.");
            if(!item.remainder||!["keep","discard"].includes(item.remainder))fail("Précisez le sort de chaque reste de flacon.");
            const qty=doseQuantity(groups,item.doses);
            if(!precise(qty))fail("Volume total invalide.");
            usage.push({productId:p.id,name:p.name,unit:cu.unit,capacity:cu.perStockUnit,qty,remainder:item.remainder,
              groups:groups.map((g,i)=>({...g,dose:item.doses[i]})).filter(g=>g.count>0)});
          }
          const last=usage[usage.length-1];
          return {id:uid("il"),kind:"service",discountPct:0,unitPrice:l.unitPrice,
            label:mode==="bundle"?l.label.trim():last.name+" · "+last.unit,qty:mode==="bundle"?count:last.qty};
        }
        if (!Number.isSafeInteger(l.qty) || l.qty<=0) fail("Saisissez une quantité entière positive en unités de stock ou en actes.");
        const base={id:uid("il"),qty:l.qty,discountPct:0};
        if (l.productId) {
          const p=must(d.products.find(x=>x.id===l.productId && x.status==="actif"),"Produit indisponible.");
          return {...base,kind:"produit",productId:p.id,label:p.name+" · "+p.stockUnit,unitPrice:p.salePrice};
        }
        if (!Number.isSafeInteger(l.unitPrice) || l.unitPrice<0) fail("Prix de l’acte invalide.");
        const t=l.tariffId?must(d.tariffs?.find(x=>x.id===l.tariffId && x.status==="actif"),"Tarif indisponible."):undefined;
        return {...base,kind:"service",label:t?.name??l.label.trim(),tariffId:t?.id,floorUnit:t?.floorPrice,unitPrice:l.unitPrice};
      });
      const id=buildInvoice(d,ctx,{clientId:farm.clientId,lines,notes:[visit.purpose,farm.name,visit.date,...cases.filter(c=>c.farmId===farm.id).flatMap(c=>(c.deferred??[]).filter(p=>p.performedRoundId===token).map(p=>c.code+" · "+roundLabel(p.kind)))].join(" · ")});
      const invoice=must(d.invoices.find(i=>i.id===id));
      const second="split" in input&&input.split&&lines.some(l=>l.kind==="produit")&&lines.some(l=>l.kind!=="produit")?splitDraft(d,ctx,id):undefined;
      invoice.herdRoundId=token;
      invoice.ruralFarm=farm.id;invoice.ruralVisit=visit.id;invoice.ruralMission=visit.missionId;
      if(visit.missionId){
        const m=must(d.missions.find(m=>m.id===visit.missionId&&m.establishmentId===ctx.establishmentId&&m.status!=="annulee"),"Mission indisponible.");
        invoice.notes+=" · "+m.code;
        for(const l of invoice.lines)l.source={kind:"mission",id:m.id,label:m.code};
      }
      if(second){
        const prods=must(d.invoices.find(i=>i.id===second));
        prods.herdRoundId=token;prods.ruralFarm=farm.id;prods.ruralVisit=visit.id;prods.ruralMission=visit.missionId;prods.notes=invoice.notes;
        if(visit.missionId)for(const l of prods.lines)l.source={kind:"mission",id:visit.missionId,label:must(d.missions.find(m=>m.id===visit.missionId)).code};
      }
      if(usage.length)invoice.herdUsage=usage;
      for(const c of linked)c.invoiceId=id;
      return {message:(second?"Deux brouillons créés pour les actes et les produits.":"Brouillon "+invoice.code+" créé.")+" Validez la facture pour déduire les produits du stock."};
    };
    if ("roundId" in input) return bill(input.roundId,input.charges);
    if ("caseId" in input) {
      const c = must(cases.find(x => x.id === input.caseId && x.farmId === farm.id), "Dossier introuvable.");
      const pending = must(c.deferred?.find(x => x.kind === input.kind), "Acte non prévu.");
      if (pending.status === "done" || pending.status === "cancel") fail("Acte déjà soldé.");
      if (!["plan","done","cancel"].includes(input.action) || !valid(input.date) || input.date < c.openedAt) fail("Date ou action invalide.");
      if (input.action === "plan" && input.date < today) fail("Choisissez une date à venir.");
      if (input.action !== "plan" && input.date > today) fail("Une réalisation ou annulation ne peut pas être future.");
      if (input.action !== "cancel" && c.status === "deces") fail("Décès enregistré.");
      if (!input.note.trim()) fail("Précisez la décision ou le produit utilisé.");
      if (input.action === "done") {
        if (!roleIn(role, RESPONSIBLE_VET_ROLES)) fail("Le vétérinaire confirme la réalisation après réévaluation.");
        records.unshift({id:uid("fint"), kind:input.kind, date:input.date, lotId:c.lotId, count:c.count, species:c.species, product:input.note.trim(), byId:ctx.user.id, note:c.code+" · "+c.fieldMark});
      }
      pending.status = input.action;
      pending.date = input.date;
      pending.note = input.note.trim();
      pending.byId = ctx.user.id;
      const event = roundLabel(input.kind) + " · " + ({plan:"reprogrammée",done:"réalisée",cancel:"annulée"}[input.action]);
      audit(d,ctx,{module:"Exploitations",action:event,target:c.code,newValue:input.date+" · "+pending.note});
      return {message:event};
    }
    const mission=input.missionId?must(d.missions.find(m=>m.id===input.missionId&&m.farmIds.includes(farm.id)&&m.establishmentId===ctx.establishmentId&&m.status==="en_cours"),"Démarrez la mission de cette exploitation."):undefined;
    if(mission&&!can(role,"missions","update"))fail("Accès à la mission requis.");
    if(mission&&input.date<mission.date.slice(0,10))fail("La visite précède la mission.");
    const newCases:CareCase[]=[];
    const priorRecords=records.length;
    if (!input.token || farm.visits.some(v => v.roundId === input.token)) fail("Bilan déjà enregistré.");
    if (!valid(input.date) || input.date > today) fail("Vérifiez la date de la visite.");
    if(mission?.validation==="pending")fail("Mission soumise au DG. Attendez son retour avant toute nouvelle saisie.");
    const technical=input.field&&input.total===0&&!input.rows.length&&!input.actions.length&&!input.lotId;
    if(technical&&!input.report.trim()&&!Object.values(input.field??{}).some(s=>s.trim()))fail("Renseignez le motif ou un constat de la visite.");
    if (!technical&&((!input.field&&!input.report.trim()) || !input.species.trim() || !positive(input.total))) fail("Renseignez l’espèce, l’effectif examiné et le bilan général.");
    if (!d.users.some(u => u.active && u.id === input.vetId && roleIn(u.roleId, RESPONSIBLE_VET_ROLES))) fail("Vétérinaire responsable requis.");
    if (!input.teamIds.length || !input.teamIds.every(staff)) fail("Indiquez les personnes présentes sur place.");
    const lot = farm.lots.find(l => l.id === input.lotId && l.status === "actif");
    if (input.lotId && (!lot || lot.species !== input.species)) fail("Vérifiez le lot et son espèce.");
    const last = lot && farm.headcounts.filter(h=>h.lotId===lot.id && h.date.slice(0,10)<=input.date).sort((a,b)=>b.date.localeCompare(a.date))[0];
    if (last && input.total > last.count) fail("L’effectif examiné dépasse celui du lot. Vérifiez le dernier comptage.");
    const excluded = input.rows.reduce((s,r)=>s+r.count,0);
    if (excluded > input.total) fail("Trop d’animaux mis à part.");
    const review=input.review;
    const sections:Record<string,string>={};
    const summary:string[]=[];
    const charges=[...(input.charges??[])];
    const recovered=new Map<string,number>();
    const dateFr=(iso:string)=>iso.slice(0,10).split("-").reverse().join("/");
    const person=(id:string)=>d.users.find(u=>u.id===id)?.name||id;
    const details:FarmVisit["fieldVisit"]=input.field?{
      clinic:d.settings.clinicName,farmName:farm.name,location:farm.location,client:d.clients.find(c=>c.id===farm.clientId)?.name||"",
      vet:person(input.vetId),team:input.teamIds.map(person),sections,taskIds:[],orders:[],photos:(input.photos??[]).slice(0,MAX_VISIT_PHOTOS).filter(p=>/^data:image\/(jpeg|png|webp|jpg);/i.test(p.dataUrl))
    }:undefined;
    // Photos du compte rendu : réduites par compressImage à la prise (1280 px, qualité ~0,72) ; plafond de nombre et de poids sur les NOUVELLES photos.
    if((input.photos??[]).some(p=>typeof p.dataUrl!=="string"||p.dataUrl.length>MAX_VISIT_PHOTO_CHARS))fail("Photo trop lourde : reprenez-la (elle est réduite automatiquement).");
    if(!details&&(input.tasks?.length||input.next||input.rows.some(r=>r.prescription)))fail("Utilisez la visite complète.");
    for(const key of Object.keys(fieldSections) as (keyof typeof fieldSections)[]){
      const text=input.field?.[key]?.trim();
      if(text)sections[key]=text;
      if(text&&key!=="issues"&&key!=="advice")summary.push(fieldSections[key]+"\n"+text);
    }
    if(input.report.trim()||!technical)summary.push("Bilan sanitaire\n"+(technical?"":[input.species,lot?.name,input.total+" examinés",excluded+" à part",(input.total-excluded)+" dans le groupe restant"].filter(Boolean).join(" · ")+"\n")+input.report.trim());
    if(input.catchUp?.length&&!review)fail("Ouvrez une visite de suivi pour ces actes.");
    if(review){
      const {visits,items}=farmReviewItems(farm);
      const previous=visits[0];
      if(!details||!previous||previous.id!==review.previousId||previous.date>input.date)fail("La visite de référence a changé ou sa date est postérieure au suivi. Vérifiez l’historique.");
      if(new Set(review.checks.map(x=>x.key)).size!==review.checks.length||new Set(review.cases.map(x=>x.caseId)).size!==review.cases.length)fail("Doublon dans le suivi.");
      summary.push("Suivi de la visite du "+dateFr(previous.date)+" · "+previous.purpose);
      for(const check of review.checks){
        if(!items.some(x=>x.key===check.key)||!Object.prototype.hasOwnProperty.call(adviceStates,check.status))fail("Recommandation inconnue.");
      }
      for(const item of items){
        const update=review.checks.find(x=>x.key===item.key);
        if(!update&&item.status==="done")continue;
        const check=update??item;
        summary.push(adviceStates[check.status]+" · "+item.text+(check.note.trim()?"\n"+check.note.trim():""));
      }
      const ids=new Set(visits.flatMap(v=>v.fieldVisit?.taskIds??[]));
      for(const t of d.tasks.filter(t=>ids.has(t.id)&&t.recordKey==="farm:"+farm.id)){
        summary.push("Action · "+farmTaskState(t)+" · "+person(t.assigneeId)+" · "+dateFr(t.dueDate)+"\n"+t.title);
      }
      for(const update of review.cases){
        const c=must(cases.find(x=>x.id===update.caseId&&x.farmId===farm.id&&x.status==="en_cours"),"Dossier indisponible ou clôturé.");
        if(input.date<c.openedAt||c.followUps.some(x=>x.date.slice(0,10)>input.date))fail("La date précède le dernier contrôle de "+c.code+".");
        if(!Object.prototype.hasOwnProperty.call(visitStates,update.state)||!update.note.trim())fail("Précisez l’évolution et les observations de "+c.code+".");
        const closed=update.state==="gueri"||update.state==="deces";
        if(update.state==="deces"&&c.scope!=="animal")fail("Enregistrez les pertes dans le dossier du groupe.");
        if(!closed&&(!valid(update.next)||update.next<=input.date))fail("Précisez le prochain contrôle de "+c.code+" après cette visite.");
        if(input.rows.some(r=>c.animalId?c.animalId===r.animalId:!!c.fieldMark&&c.fieldMark.toLowerCase()===r.mark.trim().toLowerCase()))fail("Le dossier "+c.code+" est déjà suivi. Retirez le doublon des nouveaux cas.");
        summary.push([c.code+" · "+(c.fieldMark||c.species)+" · "+visitStates[update.state],"Motif initial — "+c.complaint,update.note.trim(),closed?"Dossier clôturé":"Prochain contrôle le "+dateFr(update.next)].join("\n"));
      }
      const seen=new Set<string>();
      for(const act of input.catchUp??[]){
        const c=must(cases.find(x=>x.id===act.caseId&&x.farmId===farm.id),"Dossier de suivi introuvable.");
        const key=c.id+"-"+act.kind;
        const p=must(c.deferred?.find(x=>x.kind===act.kind),"Acte non reporté.");
        if(seen.has(key)||!["review","plan"].includes(p.status))fail("Acte déjà traité ou en double.");
        seen.add(key);
        if(!(c.status==="gueri"||c.status==="en_cours"&&review.cases.some(x=>x.caseId===c.id&&x.state==="gueri"))||input.date<(c.closedAt||c.openedAt).slice(0,10))fail("Confirmez la guérison du dossier "+c.code+" avant la reprise.");
        const label=roundLabel(act.kind)+" · "+c.code+" · "+(c.fieldMark||c.species);
        if(act.action==="plan"){
          if(act.charge||!valid(act.date)||act.date<today)fail("Choisissez une date de reprogrammation valide, sans facturer.");
          p.status="plan";p.date=act.date;p.note=act.note.trim();p.byId=ctx.user.id;
          summary.push(label+" · à revoir le "+dateFr(act.date)+(p.note?" · "+p.note:""));
        }else if(act.action==="done"){
          if(!roleIn(role,RESPONSIBLE_VET_ROLES))fail("Le vétérinaire confirme la réalisation après réévaluation.");
          const line=act.charge;
          if(line?.productId)fail("Utilisez un acte ou un forfait.");
          if(line?.plan&&(line.plan.mode!=="bundle"||line.plan.groups.reduce((n,g)=>n+g.count,0)!==c.count))fail("Le forfait doit couvrir exactement "+c.count+" animal(s) du dossier "+c.code+".");
          const product=line?.plan?line.plan.items.map(item=>must(d.products.find(x=>x.id===item.productId)).name).join(", "):act.note.trim();
          if(!product)fail("Indiquez les produits utilisés pour "+label+".");
          if(line){
            if(line.unitPrice<=0)fail("Précisez le prix de "+label+".");
            charges.push({...line,qty:c.count,label:line.plan?label+" · "+line.label:label});
          }
          recovered.set(c.id,c.count);
          p.status="done";p.date=input.date;p.note=product;p.byId=ctx.user.id;p.performedRoundId=input.token;
          records.unshift({id:uid("fint"),kind:act.kind,date:input.date,lotId:c.lotId,count:c.count,species:c.species,product,byId:ctx.user.id,note:label+" · "+input.token});
          summary.push(label+" · réalisé le "+dateFr(input.date)+" · "+product+" × "+c.count);
        }else fail("Décision de suivi invalide.");
        audit(d,ctx,{module:"Exploitations",action:act.action==="done"?"Acte reporté réalisé":"Acte reprogrammé",target:c.code,newValue:label+" · "+p.date+" · "+p.note});
      }
      for(const c of cases.filter(c=>c.farmId===farm.id&&(c.status==="gueri"||review.cases.some(x=>x.caseId===c.id&&x.state==="gueri")))){
        for(const p of c.deferred??[])if(p.status==="review")summary.push(c.code+" · "+roundLabel(p.kind)+" toujours à réévaluer");
      }
    }
    const clinical:string[]=[];
    const used = new Set<string>();
    for (const row of input.rows) {
      const animal = row.animalId ? must(farm.animals?.find(a=>a.id===row.animalId && a.status==="present" && a.species===input.species && (!lot || !a.lotId || a.lotId===lot.id)), "Animal incompatible avec ce groupe.") : undefined;
      const mark = animal ? "N° "+animal.tag : row.mark.trim();
      if (!mark || !row.signs.trim() || !positive(row.count) || (animal && row.count!==1)) fail("Chaque ligne doit préciser le repère, le nombre et les observations.");
      if (used.has(mark.toLowerCase())) fail("Repère en double dans cette visite.");
      used.add(mark.toLowerCase());
      if (!valid(row.review) || row.review<input.date) fail("Précisez une date de contrôle pour chaque cas.");
      if (row.pending.some(k=>!kinds.includes(k))) fail("Acte inconnu.");
      const code=nextCode(d,"care","PEC");
      const c: CareCase = {
        id:uid("care"), code, farmId:farm.id, roundId:input.token, fieldMark:mark, animalId:animal?.id,
        scope:row.count===1?"animal":"lot", reason:"pathologie", lotId:lot?.id, species:input.species, count:row.count,
        openedAt:input.date, vetId:input.vetId, complaint:row.signs.trim(), exam:{findings:row.signs.trim()}, diagnosis:"",
        treatments:row.treatment.trim()?[{id:uid("ctr"),product:row.treatment.trim(),count:row.count}]:[], advice:row.prescription?.trim()||"",
        status:"en_cours", nextCheck:row.review, followUps:[], deferred:[...new Set(row.pending)].map(kind=>({kind,status:"review",date:row.review})),
      };
      cases.unshift(c);newCases.push(c);c.missionId=mission?.id;
      if (row.treatment.trim()) records.unshift({id:uid("fint"),date:input.date,kind:"traitement",species:c.species,count:c.count,lotId:c.lotId,product:row.treatment.trim(),note:code+" · "+mark,byId:ctx.user.id});
      const subject=mark+" × "+row.count;
      if(row.prescription?.trim()&&details){
        if(ctx.user.id!==input.vetId||!["vet","dg"].includes(role))fail("Le vétérinaire responsable doit saisir et valider ses prescriptions.");
        details.orders.push({code:"ORD-"+code,subject:input.species+" · "+subject,body:row.prescription.trim(),review:row.review});
      }
      clinical.push([code+" · "+subject,row.signs,row.treatment.trim()&&"Soins réalisés — "+row.treatment.trim(),
        row.prescription?.trim()&&"Prescription ORD-"+code+" — "+row.prescription.trim(),
        "Contrôle le "+dateFr(row.review),row.pending.length&&"À réévaluer — "+row.pending.map(roundLabel).join(", ")].filter(Boolean).join("\n"));
    }
    const counts: Record<Prevention,number> = {vaccination:0,deparasitage:0};
    for(const act of input.actions) {
      if(!kinds.includes(act.kind) || !positive(act.count) || !act.product.trim()) fail("Précisez le produit et le nombre pour chaque acte réalisé.");
      counts[act.kind]+=act.count;
      if(counts[act.kind]>input.total-excluded) fail(roundLabel(act.kind)+" : dépassement du groupe restant.");
      checkRuralCounts(act.count,act.male,act.female);
      const log=uid("fint");
      let animalId:string|undefined;
      if(act.stepId){
        const plan=must(d.prophylaxisPlans?.find(p=>p.farmId===farm.id&&p.status==="en_cours"&&p.steps.some(s=>s.id===act.stepId)),"Programme indisponible.");
        const step=must(plan.steps.find(s=>s.id===act.stepId&&s.status==="a_faire"&&s.kind===act.kind),"Action déjà traitée.");
        if(plan.species!==input.species||plan.lotId&&plan.lotId!==input.lotId)fail("Vérifiez l’espèce et le lot du programme.");
        const done=(step.fieldCount??0)+act.count;
        if(plan.count&&done>plan.count)fail("L’effectif dépasse le solde du programme.");
        if(input.actions.filter(a=>a.stepId===act.stepId).length!==1)fail("Étape en double dans la visite.");
        step.fieldCount=done;(step.fieldLogs??=[]).push(log);
        if(!plan.count||done===plan.count){
          step.status="fait";step.doneDate=input.date;step.doneById=ctx.user.id;step.product=act.product;step.logId=log;
        }else summary.push("Programme "+plan.code+" · "+(plan.count-done)+" sujet(s) restant à prendre en charge");
        animalId=plan.animalId;
        if(plan.steps.every(s=>s.status!=="a_faire")){plan.status="termine";plan.closedAt=input.date}
        summary.push("Prophylaxie · "+plan.code+" · "+step.label);
      }
      if(act.price!==undefined){
        charges.push({qty:act.count,unitPrice:act.price,label:roundLabel(act.kind)+" · "+act.product,tariffId:act.tariffId});
      }
      records.unshift({id:log,animalId,male:act.male,female:act.female,age:act.age,group:act.group, date:input.date, kind:act.kind, count:act.count, species:input.species,lotId:lot?.id,product:act.product.trim(),note:[act.group,"Bilan "+input.token].filter(Boolean).join(" · "),byId:ctx.user.id});
      summary.push([act.group,roundLabel(act.kind)+" × "+act.count,act.product.trim()].filter(Boolean).join(" · "));
    }
    summary.push(...clinical);
    for(const test of input.tests??[]){
      const c=test.subject.startsWith("new-")?newCases[Number(test.subject.slice(4))]:cases.find(x=>x.farmId===farm.id&&x.id===test.subject);
      if(test.subject&&!c)fail("Sélectionnez le dossier de l’examen.");
      if(!test.name.trim()||!Number.isSafeInteger(test.price)||test.price<0)fail("Vérifiez le nom et le prix de l’examen.");
      const code=c?.code??farm.code;
      const label=test.name+" · "+code;
      records.unshift({id:uid("fint"),date:input.date,kind:"analyse",count:c?.count??(input.total||1),caseId:c?.id,animalId:c?.animalId,species:c?.species||input.species||"Non renseignée",lotId:c?.lotId||input.lotId||undefined,byId:ctx.user.id,problem:test.suspicion,note:label,lab:{test:test.name,name:test.lab,status:"envoye"}});
      summary.push("Examen demandé · "+label+" · "+test.lab+" · "+test.suspicion);
      if(test.price)charges.push({label,tariffId:test.tariffId,qty:1,unitPrice:test.price});
    }
    for(const request of input.requests??[]){
      if(!request.note.trim())fail("Complétez la demande du client.");
      d.interactions.unshift({id:uid("int"),date:input.date,userId:ctx.user.id,channel:"visite",clientId:farm.clientId,farmId:farm.id,missionId:mission?.id,summary:request.category+" · "+request.note,urgent:request.category==="Urgence",simulated:false});
      summary.push(request.category+" · "+request.note);
    }
    for(const r of records.slice(0,records.length-priorRecords)){r.roundToken=input.token;r.missionId=mission?.id}
    if(input.duration!==undefined&&(!Number.isSafeInteger(input.duration)||input.duration<0))fail("Durée invalide.");
    if(input.duration)summary.push("Durée sur place · "+input.duration+" min");
    if(mission){
      for(const t of input.tasks??[])summary.push("Action · "+dateFr(t.dueDate)+" · "+person(t.assigneeId)+"\n"+t.title.trim());
      for(const line of input.results??[]){
        if(!mission.plannedInterventions.includes(line.label)||line.state!=="réalisée"&&!line.reason.trim())fail("Précisez le motif des actions partielles ou reportées.");
        if(line.state==="réalisée"&&!mission.interventionsDone.includes(line.label))mission.interventionsDone.push(line.label);
        summary.push([line.label,line.state,line.reason].filter(Boolean).join(" · "));
      }
      mission.fieldWorkflow=true;mission.validation=undefined;
      const added=farm.name+" · "+input.date+"\n"+summary.join("\n");
      mission.report=[mission.report,added].filter(Boolean).join("\n\n");
      if(mission.reportSections){
        const section=mission.ruralType==="urgence"?"examen":mission.ruralType==="visite"?"clinique":"resultats";
        mission.reportSections[section]=[mission.reportSections[section],added].filter(Boolean).join("\n\n");
      }
      if(details?.photos.length)mission.photos=[...(mission.photos??[]),...details.photos.map(p=>({...p,caption:p.caption??"",takenAt:ctx.now,byId:ctx.user.id}))].slice(0,8);
      mission.reportUpdatedAt=ctx.now;mission.reportById=ctx.user.id;
      if(input.total)mission.observedHeadcounts.push({farmId:farm.id,lotLabel:lot?.name||input.species,count:input.total});
    }
    for(const key of ["issues","advice"] as const)if(sections[key])summary.push(fieldSections[key]+"\n"+sections[key]);
    for(const task of input.tasks??[]){
      if(!valid(task.dueDate)||task.dueDate<input.date||!task.title.trim()||!d.users.some(u=>u.active&&u.id===task.assigneeId&&!["confrere","editeur"].includes(u.roleId)))fail("Vérifiez chaque action, son responsable et son échéance.");
      if(!mission)summary.push("Action · "+dateFr(task.dueDate)+" · "+person(task.assigneeId)+"\n"+task.title.trim());
    }
    if(input.next){
      if(!can(role,"agenda","create"))fail("Création de rendez-vous non autorisée.");
      if(!valid(input.next.slice(0,10))||!Number.isFinite(Date.parse(input.next))||input.next.slice(0,16)<=ctx.now.slice(0,16)||!Number.isSafeInteger(input.minutes)||(input.minutes??0)<5)fail("Vérifiez la date, l’heure et la durée du prochain rendez-vous.");
      summary.push("Prochaine visite proposée · "+dateFr(input.next)+" à "+input.next.slice(11,16)+" · "+input.minutes+" min");
    }
    farm.visits.unshift({id:uid("vis"),lotId:lot?.id,missionId:mission?.id,minutes:input.duration, review:review?structuredClone(review):undefined, fieldVisit:details, examined:Math.max(input.total,Array.from(recovered.values()).reduce((a,b)=>a+b,0)), roundId:input.token, date:input.date, vetId:input.vetId, teamIds:[...new Set(input.teamIds)], purpose:sections.purpose||(technical?"Visite technique":"Bilan du troupeau · "+(lot?.name||input.species)), report:summary.join("\n\n")});
    audit(d,ctx,{module:"Exploitations",action:"Bilan du troupeau",target:farm.code,newValue:summary.join("\n")});
    const result=charges.length?bill(input.token,charges):undefined;
    if(details){
      // Les services travaillent sur une copie. Ne publier que si toutes les opérations réussissent.
      for(const update of review?.cases??[]){
        const days=Math.round((Date.parse(update.next)-Date.parse(input.date))/86400000);
        const follow=logCareFollowUp(d,{...ctx,now:input.date+ctx.now.slice(10)},{caseId:update.caseId,channel:"visite",state:update.state,note:update.note,nextCheckDays:Number.isFinite(days)?days:undefined});
        if(!follow.ok)fail(follow.error);
        Object.assign(d,follow.db);
      }
      const taskIds:string[]=[];
      for(const task of input.tasks??[]){
        const saved=assignTeamTask(d,ctx,{title:task.title,assigneeId:task.assigneeId,dueDate:task.dueDate,description:farm.name+" · Visite du "+dateFr(input.date),recordKey:"farm:"+farm.id,priority:"haute",category:"equipe"});
        if(!saved.ok)fail(saved.error);
        Object.assign(d,saved.db);
        taskIds.push(saved.data!);
      }
      let appointmentId:string|undefined;
      let notice="";
      if(input.next){
        const booked=createAppointment(d,ctx,{input:{establishmentId:ctx.establishmentId,clientId:farm.clientId,practitionerId:input.vetId,start:input.next,durationMin:input.minutes!,reason:"Visite de suivi · "+farm.name,resource:"",reminder:{enabled:false,channel:"appel",offsetHours:24}}});
        if(!booked.ok)fail(booked.error);
        Object.assign(d,booked.db);
        appointmentId=booked.data;notice=booked.message??"";
      }
      const visit=must(d.farms.find(f=>f.id===input.farmId)?.visits.find(v=>v.roundId===input.token));
      visit.fieldVisit={...details,taskIds,appointmentId};
      return {message:["Visite et rapport enregistrés.",result?.message,notice].filter(Boolean).join(" ")};
    }
    if(result)return result;
    return {message:"Visite enregistrée. "+input.rows.length+" dossier(s) de suivi."};
  });
