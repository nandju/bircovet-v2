import type {ModuleId} from "./permissions";
export const removalCatalog={
 depense:["finances", "expenses", "", "Annuler une dépense"],
 encaissement:["encaissement", "payments", "", "Annuler un encaissement"],
 mouvement:["stock", "movements", "", "Contrepasser un mouvement de stock"],
 reunion:["dashboard","meetings","","Retirer le rapport de réunion"],
 rapportMission:["missions","missions","","Retirer le rapport de mission"],
 rapportVisite:["exploitations","farms.visits","","Retirer le rapport de visite"],
 patient:["patients","patients","","Archiver un patient"],
 rapport:["rapports", "writtenReports", "crmService.deleteWrittenReport", "Retirer un compte rendu"],
 examen:["consultations", "examReports", "examReportService.deleteExamReport", "Supprimer un rapport d’examen"],
 analyse:["consultations", "labResults", "labResultService.deleteLabResult", "Supprimer un résultat de laboratoire"],
 ordonnance:["prescriptions", "prescriptions", "prescriptionsService.cancelPrescription", "Annuler une ordonnance"],
 consentement:["patients", "patients.signedConsents", "consentService.removeSignedConsent", "Retirer un consentement"],
 photoConsult:["consultations", "consultations.photos", "consultationsService.removeConsultationPhoto", "Retirer une photo de consultation"],
 photoPatient:["patients", "patients.photos", "patientsService.removePatientPhoto", "Retirer une photo de patient"],
 chaleur:["patients", "patients.heats", "heatService.deleteHeat", "Supprimer un relevé de chaleurs"],
 nutrition:["patients", "nutritionPlans", "nutritionService.removeNutritionPlan", "Retirer un plan nutritionnel"],
 aliment:["patients", "petFoods", "nutritionService.setPetFoodActive", "Désactiver un aliment"],
 traitement:["hospitalisation", "treatments", "treatmentsService.dropPlannedTreatments", "Retirer un traitement prévu"],
 rdv:["agenda", "appointments", "appointmentsService.cancelAppointment", "Annuler un rendez-vous"],
 evenement:["agenda", "agendaEvents", "agendaEventService.deleteAgendaEvent", "Supprimer un événement personnel"],
 indisponible:["agenda", "unavailabilities", "appointmentsService.removeUnavailability", "Retirer une indisponibilité"],
 jour:["agenda", "clinicDays", "clinicDaysService.deleteClinicDay", "Supprimer une journée clinique"],
 deplacement:["agenda", "travelFees", "travelFeesService.deleteTravelFee", "Supprimer des frais de déplacement"],
 gcal:["agenda", "gcal.sent", "gcalService.removeFromGcal", "Retirer un envoi Google Agenda"],
 mission:["missions", "missions", "missionsService.setMissionStatus", "Annuler une mission"],
 photoMission:["missions", "missions.photos", "missionsService.updateMissionPhoto", "Retirer une photo de mission"],
 batiment:["exploitations", "farms.buildings", "farmsService.deleteBuilding", "Supprimer un bâtiment"],
 noteFerme:["exploitations", "farms.journal", "farmsService.removeFarmNote", "Retirer une note d’exploitation"],
 ration:["exploitations", "farmRations", "farmFeedService.removeFarmRation", "Retirer une ration"],
 ingredient:["exploitations", "feedIngredients", "farmFeedService.setFeedIngredientActive", "Désactiver un ingrédient"],
 releve:["exploitations", "feedLogs", "herdTrackingService.removeFeedLog", "Supprimer un relevé alimentaire"],
 pesee:["exploitations", "herdWeighings", "herdTrackingService.removeHerdWeighing", "Retirer une pesée de troupeau"],
 programme:["exploitations", "prophylaxisPrograms", "prophylaxisService.setProgramActive", "Désactiver un modèle de prophylaxie"],
 etape:["exploitations", "prophylaxisPlans.steps", "prophylaxisService.cancelProphyStep", "Annuler une étape de prophylaxie"],
 realisation:["exploitations", "prophylaxisPlans.steps", "prophylaxisService.undoProphyStep", "Annuler une réalisation de prophylaxie"],
 commande:["achats", "purchaseOrders", "suppliersService.setPOStatus", "Annuler une commande fournisseur"],
 reception:["achats", "receptions", "suppliersService.rejectReception", "Refuser une réception"],
 index:["stock", "drugIndex.entries", "drugIndexService.deleteDrugIndexEntry", "Supprimer une ligne de l’index"],
 source:["stock", "drugIndex.sources", "drugIndexService.removeDrugIndexSource", "Retirer une source de l’index"],
 materiel:["stock", "equipment", "equipmentService.deleteEquipment", "Supprimer un équipement"],
 caisse:["finances", "cashBoxes.entries", "cashBoxService.removeCashBoxEntry", "Retirer une écriture de caisse de suivi"],
 budget:["finances", "budgets", "budgetsService.deleteBudget", "Supprimer un budget"],
 charge:["finances", "fixedCharges", "fixedChargesService.deleteFixedCharge", "Supprimer une charge fixe"],
 apport:["finances", "fundings", "fundingService.cancelFunding", "Annuler un apport"],
 projet:["finances", "projects", "projectsService.deleteProject", "Supprimer un projet"],
 preuve:["finances", "expenses.proofs", "projectsService.removeExpenseProof", "Retirer un justificatif de dépense"],
 document:["documents", "documents", "documentsService.setDocumentArchived", "Archiver un document"],
 bibliotheque:["documents", "library", "libraryService.deleteLibraryItem", "Supprimer une ressource"],
 lien:["documents", "links", "protocolsService.removeExternalLink", "Retirer un lien"],
 conseil:["relation", "adviceTemplates", "adviceService.setAdviceActive", "Désactiver un conseil"],
 message:["relation", "templates", "followUpService.deleteTemplate", "Supprimer un modèle de message"],
 inscription:["clients", "preRegistrations", "preRegistrationService.rejectPreReg", "Refuser un préenregistrement"],
 participant:["formations", "sessions.participants", "trainingsService.removeParticipant", "Retirer un participant"],
 annonce:["admin", "announcements", "adminService.deleteAnnouncement", "Supprimer une annonce"],
 poste:["admin", "orgPositions", "organisationService.deletePosition", "Supprimer un poste"],
 procedure:["admin", "processes", "organisationService.deleteProcess", "Supprimer une procédure"],
 conge:["admin", "leaves", "staffService.cancelLeave", "Annuler un congé"],
 terme:["documents", "lexiconTerms", "lexiconService.deleteLexiconTerm", "Supprimer un terme"],
 conversation:["ia", "aiConversations", "aiService.deleteConversation", "Supprimer une conversation"],
} as const satisfies Record<string,readonly [ModuleId,string,string,string]>;
export type ExtendedKind=keyof typeof removalCatalog;
export const extendedLabels=Object.fromEntries(Object.entries(removalCatalog).map(([key,row])=>[key,row[3]])) as Record<ExtendedKind,string>;

import type {DemoDB,User} from "./types";
import {can} from "./permissions";
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- éléments hétérogènes du catalogue (formes différentes par rubrique)
type RemovalData=Record<string,any>;
const removalParents:Partial<Record<ExtendedKind,[string,string]>>={
 rapportVisite:["farmId","id"],consentement:["patientId","id"],photoConsult:["consultationId","photoId"],photoPatient:["patientId","photoId"],
 chaleur:["patientId","heatId"],photoMission:["id","photoId"],batiment:["farmId","id"],noteFerme:["farmId","id"],
 etape:["planId","stepId"],realisation:["planId","stepId"],caisse:["boxId","entryId"],preuve:["id","proofId"],participant:["sessionId","participantId"]
};
export function removalIntercept(name:string|undefined,raw:unknown){
 if(!name||!raw||typeof raw!=="object")return;
 const input=raw as RemovalData;
 const kind=(Object.keys(removalCatalog) as ExtendedKind[]).find(k=>removalCatalog[k][2]===name);
 if(!kind)return;
 if(name.endsWith("Active")&&input.active!==false||kind==="document"&&!input.archived||kind==="photoMission"&&!input.remove||kind==="etape"&&input.restore||["mission","commande"].includes(kind)&&input.status!=="annulee")return;
 const pair=removalParents[kind];
 const id=pair?JSON.stringify([input[pair[0]],input[pair[1]]]):kind==="traitement"?(input.ids?.length===1?input.ids[0]:""):input.id;
 return {kind,id,reason:typeof input.reason==="string"?input.reason:""};
}
export function removalAllowed(u:Pick<User,"roleId">,k:ExtendedKind){
 const role=u.roleId;
 if(role==="editeur")return false;
 if(k==="encaissement")return can(role,"encaissement")||can(role,"finances","figures");
 if(k==="rapport")return can(role,"rapports")||can(role,"relation")||can(role,"documents")||can(role,"exploitations");
 if(k==="examen"||k==="analyse")return can(role,"patients")||can(role,"consultations");
 if(["budget","caisse","apport"].includes(k))return can(role,"finances","figures");
 return can(role,removalCatalog[k][0]);
}
export function removalRows(d:DemoDB,u:Pick<User,"id"|"roleId">,k:ExtendedKind){
 const result:{id:string;label:string;item:RemovalData;parent?:RemovalData}[]=[];
 if(!Object.prototype.hasOwnProperty.call(removalCatalog, k)||!removalAllowed(u,k))return result;
 const [table,child]=removalCatalog[k][1].split(".");
 const root=(d as unknown as RemovalData)[table];
 const nested=removalParents[k];
 const list:RemovalData[]=nested?root:child?root?.[child]:root;
 if(!Array.isArray(list))return result;
 const fig=can(u.roleId,"finances","figures");
 const reversed=new Set(k==="mouvement"?d.movements.map(m=>m.opKey):[]);
 const names=new Map(k==="mouvement"?d.products.map(p=>[p.id,p.name]):[]);
 for(const p of list){
  if(k==="patient"&&p.archived)continue;
  if((k==="depense"||k==="preuve")&&(p.confidential&&u.roleId!=="dg"||!fig&&p.requestedById!==u.id))continue;
  if(k==="encaissement"&&!fig&&p.userId!==u.id)continue;
  if(k==="evenement"&&p.ownerId!==u.id)continue;
  if(k==="indisponible"&&p.userId!==u.id&&!can(u.roleId,"agenda","update"))continue;
  if(k==="rapport"&&p.authorId!==u.id&&!can(u.roleId,"rapports")&&!can(u.roleId,"documents"))continue;
  if(k==="depense"&&p.status==="rejetee"||k==="traitement"&&p.status!=="prevu"||k==="document"&&p.status==="archive")continue;
  if(k==="mouvement"&&(reversed.has("undo-move:"+p.id)||String(p.opKey).startsWith("undo-move:")))continue;
  if(k==="inscription"&&p.status!=="a_traiter"||removalCatalog[k][2].endsWith("Active")&&p.active===false)continue;
  const items:RemovalData[]=!nested?[p]:k==="preuve"?[...p.photos??[],...p.proofLinks??[]]:p[child]??[];
  for(const item of items){
   if(["reunion","rapportMission","rapportVisite"].includes(k)&&!item.report?.trim())continue;
   if(!item.id||k==="realisation"&&item.status!=="fait"||k==="etape"&&item.status!=="a_faire")continue;
   const id=nested?JSON.stringify([p.id,item.id]):item.id;
   const desc=k==="mouvement"?[names.get(item.productId),item.type,item.qty>0?"+"+item.qty:String(item.qty),item.note].filter(Boolean).join(" · "):
    item.title||item.objective||item.purpose||item.label||item.name||item.subject||item.caption||item.ref||item.kind||item.type;
   const label=[nested&&(p.name||p.code),item.code||item.id,typeof desc==="string"&&desc.slice(0,100),item.date||item.start||item.dueDate,item.status,
    (fig||k==="encaissement"||k==="depense")&&typeof item.amount==="number"&&item.amount+" F"].filter(Boolean).join(" · ");
   result.push({id,label,item,parent:nested?p:undefined});
  }
 }
 return result;
}
export function removalInput(k:ExtendedKind,row:ReturnType<typeof removalRows>[number],reason:string){
 const pair=removalParents[k];
 const keys=pair?{[pair[0]]:row.parent!.id,[pair[1]]:row.item.id}:{id:row.item.id};
 return {...keys,reason,note:reason,...(k==="document"?{archived:true}:k==="photoMission"?{remove:true}:k==="traitement"?{ids:[row.id]}:k==="mission"||k==="commande"?{status:"annulee"}:removalCatalog[k][2].endsWith("Active")?{active:false}:{})};
}
