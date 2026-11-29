/**
 * Registre central des opérations exposées par l'API (POST /api/ops).
 * Chaque clé stable associe un service à son module et à l'action de permission
 * correspondante (vérifiée côté serveur via canRunOperation + db.settings.permissions).
 * `or` : droits alternatifs, quand l'écran ouvre l'action à plusieurs modules
 * (ex. dette fournisseur : achats OU finances) — même règle que le bouton.
 *
 * ⚠️ Les contrôles fins (requireRole, requireOnline, délégations) restent DANS
 * les services : le couple module/action du registre est une porte d'entrée
 * supplémentaire, pas un remplacement.
 *
 * Toute opération appelée par un écran doit figurer ici (vérifié par
 * npm run test:rules — scripts/opsCoverage.ts). JAMAIS dans ce registre
 * (décision volontaire, liste NOT_IN_API du script) :
 *  - platformService (console éditeur) sauf trackCampaign ;
 *  - simulateRemoteConflict, synchronize, resolveConflict, clearSynced (outils
 *    de la démo hors ligne — remplacés par le vrai offline en production) ;
 *  - restoreBackup, simulateReminder (outils de démonstration locale).
 */
import { canWith, type ModuleId, type PermAction } from "../permissions";
import type { RoleId } from "../types";
import { saveAdminFile, setAdminFileStatus, setDirectoryLink, toggleObligation } from "./adminFilesService";
import { askAssistant, deleteConversation, setDraftStatus } from "./aiService";
import { answerApproval, decideApproval, requestApproval } from "./approvalsService";
import { decideBudget, saveBudget, setPOBudgetLine, submitBudget } from "./budgetsService";
import { createConsignment, setConsignmentStatus } from "./consignmentsService";
import { addDocument, newDocumentVersion, setDocumentArchived } from "./documentsService";
import { deleteEquipment, saveEquipment } from "./equipmentService";
import {
  startFollowUp, stopPlan, completeTouch, postponeTouch, skipTouch, recordContact, updateFollowUpSettings,
  saveTemplate, deleteTemplate, createProspect, updateProspect, moveProspect, logProspectContact, convertProspect,
} from "./followUpService";
import {
  admitPatient, addObservation, addTransmission, addCarePlanItem, toggleCarePlan, recordCareAct, setConsent,
  dischargePatient, invoiceStay, closeStay, completeFollowUp,
} from "./hospitalizationsService";
import {
  createMission, updateMission, setMissionStatus, recordArrival, recordMissionUsage, saveMissionReport,
  addMissionAction, toggleMissionAction, addMissionPhoto, updateMissionPhoto, transferToMission, reconcileMission,
  invoiceMission,
} from "./missionsService";
import { createBill, payBill, setPayAsSold } from "./payablesService";
import { addExpenseProof, removeExpenseProof, saveProject, setExpenseProject } from "./projectsService";
import { addExternalLink, removeExternalLink, saveProtocol, setProtocolStatus } from "./protocolsService";
import { cancelLeave, decideLeave, requestLeave, reviewObjective, saveEvaluation, saveObjective } from "./staffService";
import { createTask, logInteraction, logSimulatedMessage, postponeTask, setTaskStatus, updateTask } from "./tasksService";
import {
  addMeetingAction, addStaffPost, commentStaffPost, createMeeting, toggleMeetingAction, togglePinPost,
  updateMeetingReport, validateMeetingReport,
} from "./teamService";
import { assignTeamTask, completeTeamTask, reviewTeamTask } from "./teamTasksService";
import {
  createSession, createTraining, invoiceSessionPayer, registerParticipant, removeParticipant, signalCapacityAttempt,
  toggleAttendance, updateSession,
} from "./trainingsService";
import { markTutorialSeen, setTutorialVideo } from "./tutorialsService";
import {
  createUser, updateUser, setUserActive, setUserRole, createEstablishment, updateEstablishment,
  updateSettings, setRolePermission, resetRolePermissions, setRoleLabel, saveCategories, saveRevenueFamilies,
  saveAnnouncement, moveAnnouncement, deleteAnnouncement, trackAnnouncement, recordLicencePayment,
} from "./adminService";
import { runAlertScan, saveAlertRules, sendTestNotification } from "./alertsService";
import {
  createAppointment, decideAppointmentRequest, updateAppointment, cancelAppointment, confirmAppointment,
  setQueueStatus, markHomeVisit, addUnavailability, removeUnavailability, saveApptApproval,
} from "./appointmentsService";
import { deleteAgendaEvent, leaveAgendaEvent, saveAgendaEvent } from "./agendaEventService";
import { saveCashBox, assignToCashBox, addCashBoxEntry, removeCashBoxEntry } from "./cashBoxService";
import { openCareCase, logCareFollowUp, closeCareCase, registerFarmAnimal } from "./careService";
import { closeContainer } from "./clinicUseService";
import { createClient, updateClient, setClientArchived, addClientNote, mergeClients } from "./clientsService";
import {
  createConsultation, updateConsultation, submitConsultation, validateConsultation, returnToDraft,
  setActs, markPrepaid, requestPaymentException, decidePaymentException, recordEuthanasia,
} from "./consultationsService";
import type { Service } from "./core";
import { counterSale } from "./counterSaleService";
import { importDrugIndex, saveDrugIndexEntry, deleteDrugIndexEntry, removeDrugIndexSource } from "./drugIndexService";
import {
  createFarm, updateFarm, addBuilding, addFarmLot, addHeadcount, addAnimalMovement, addFarmVisit,
  addFarmIntervention, setFarmScale, setLotCount, saveFarmScaleSettings,
} from "./farmsService";
import {
  createExpense, decideExpense, createAccountTransfer, closeCash, requestCredit, decideCredit,
  createOpeningReceivable, setOpeningBalance, createAccount,
} from "./financesService";
import { cancelFunding, recordFunding, repayFunding } from "./fundingService";
import {
  connectGcal, disconnectGcal, removeFromGcal, saveGcalSettings, sendManyToGcal, sendToGcal,
} from "./gcalService";
import { setModuleDisabled } from "./healthService";
import {
  createProduct, updateProduct, setLotStatus, proposeCorrection, decideCorrection, transferStock,
  receiveTransfer, startInventory, setInventoryCount, proposeInventory, validateInventory,
} from "./inventoryService";
import {
  createQuote, updateQuote, setQuoteStatus, convertQuote, createInvoice, updateInvoiceDraft, submitInvoice,
  validateInvoice, cancelInvoice, createCreditNote, createGroupedInvoice, createProforma, convertProforma,
  setFneStatus, setFneNumber,
} from "./invoicesService";
import {
  createPatient, updatePatient, addVital, addVaccination, addPatientNote, transferOwnership, declareDeath,
  setPatientAlerts, addPatientPhoto, removePatientPhoto, addPatientExam, setPatientAvatar,
} from "./patientsService";
import { markNotificationsRead } from "./notificationsService";
import { deletePosition, deleteProcess, savePosition, saveProcess, setProcessStatus } from "./organisationService";
import { recordPayment, allocatePayment } from "./paymentsService";
import { logCalculation, saveDraftMolecule, setMoleculeStatus } from "./pharmaService";
import { trackCampaign } from "./platformService";
import {
  createPrescription, createPrescriptionOrder, validatePrescriptionOrder, submitPrescription,
  validatePrescription, cancelPrescription, deliverPrescription,
} from "./prescriptionsService";
import {
  saveProphylaxisProgram, setProgramActive, assignProphylaxis, markProphyStepDone, undoProphyStep,
  editProphyStep, addProphyStep, cancelProphyStep, closeProphyPlan, planToProgram,
} from "./prophylaxisService";
import { quickRegister } from "./quickRegisterService";
import { createRepackItem, repackLot } from "./repackService";
import { directStockEntry, importStockSheet } from "./stockEntryService";
import {
  createSupplier, updateSupplier, createPurchaseOrder, updatePurchaseOrder, setPOStatus,
  saveOrderReview, createReception, validateReception, checkReceptionLine, rejectReception,
} from "./suppliersService";
import { createTreatment, logDose, logDay, addEvolution, stopTreatment } from "./treatmentsService";
import {
  bankDeposit, bankWithdrawal, closePettyCash, replenishPettyCash, savePettyCash, setCleared,
} from "./treasuryService";

/** N'importe quel service (contravariance : accepte tout Service<I, T>). */
export type AnyService = Service<never, unknown>;

export interface OperationDef {
  fn: AnyService;
  module: ModuleId;
  action: PermAction;
  /** Droits alternatifs (un seul suffit), comme le bouton de l'écran. */
  or?: [ModuleId, PermAction][];
}

const op = (fn: AnyService, module: ModuleId, action: PermAction, or?: [ModuleId, PermAction][]): OperationDef => (or ? { fn, module, action, or } : { fn, module, action });

/** Le rôle peut-il lancer cette opération ? (version pure : matrice lue dans l'état). */
export function canRunOperation(
  settingsPermissions: Partial<Record<RoleId, Partial<Record<string, string>>>> | undefined,
  roleId: RoleId | undefined,
  def: OperationDef,
): boolean {
  return [[def.module, def.action] as [ModuleId, PermAction], ...(def.or ?? [])].some(([m, a]) => canWith(settingsPermissions, roleId, m, a));
}

/** Traitements : ouverts depuis l'hospitalisation comme depuis la consultation. */
const TRT_CREATE: [ModuleId, PermAction][] = [["hospitalisation", "update"], ["consultations", "create"]];
const TRT_UPDATE: [ModuleId, PermAction][] = [["hospitalisation", "update"], ["consultations", "update"]];

export const OPERATIONS: Record<string, OperationDef> = {
  /* ---- Accueil & agenda ---- */
  "agenda.creerRdv": op(createAppointment, "agenda", "create"),
  "agenda.deciderDemande": op(decideAppointmentRequest, "agenda", "update"),
  "agenda.modifierRdv": op(updateAppointment, "agenda", "update"),
  "agenda.annulerRdv": op(cancelAppointment, "agenda", "update"),
  "agenda.confirmerRdv": op(confirmAppointment, "agenda", "update"),
  "agenda.fileAttente": op(setQueueStatus, "agenda", "update"),
  "agenda.visiteDomicile": op(markHomeVisit, "agenda", "update"),
  "agenda.indisponibilite.ajouter": op(addUnavailability, "agenda", "update"),
  "agenda.indisponibilite.retirer": op(removeUnavailability, "agenda", "update"),
  "accueil.enregistrementRapide": op(quickRegister, "clients", "create"),
  "agenda.validationRdv": op(saveApptApproval, "admin", "admin"),
  "notifications.lire": op(markNotificationsRead, "dashboard", "read"),
  /* Agendas individuels : événements personnels/partagés (propriétaire vérifié dans le service). */
  "agenda.evenement.enregistrer": op(saveAgendaEvent, "agenda", "update"),
  "agenda.evenement.supprimer": op(deleteAgendaEvent, "agenda", "update"),
  "agenda.evenement.quitter": op(leaveAgendaEvent, "agenda", "update"),
  /* Google Agenda (envoi simulé pour l'instant) : réglages par utilisateur. */
  "gcal.connecter": op(connectGcal, "agenda", "update"),
  "gcal.deconnecter": op(disconnectGcal, "agenda", "update"),
  "gcal.parametres": op(saveGcalSettings, "agenda", "update"),
  "gcal.envoyer": op(sendToGcal, "agenda", "update"),
  "gcal.envoyerPlusieurs": op(sendManyToGcal, "agenda", "update"),
  "gcal.retirer": op(removeFromGcal, "agenda", "update"),

  /* ---- Clients ---- */
  "clients.creer": op(createClient, "clients", "create"),
  "clients.modifier": op(updateClient, "clients", "update"),
  "clients.archiver": op(setClientArchived, "clients", "update"),
  "clients.note": op(addClientNote, "clients", "update"),
  "clients.fusionner": op(mergeClients, "clients", "update"),

  /* ---- Patients & fiches ---- */
  "patients.creer": op(createPatient, "patients", "create"),
  "patients.modifier": op(updatePatient, "patients", "update"),
  "patients.constantes": op(addVital, "patients", "update"),
  "patients.vaccination": op(addVaccination, "patients", "update"),
  "patients.note": op(addPatientNote, "patients", "update"),
  "patients.cession": op(transferOwnership, "patients", "update"),
  "patients.deces": op(declareDeath, "patients", "validate"),
  "patients.alertes": op(setPatientAlerts, "patients", "update"),
  "patients.photo.ajouter": op(addPatientPhoto, "patients", "update"),
  "patients.photo.retirer": op(removePatientPhoto, "patients", "update"),
  "patients.examen": op(addPatientExam, "patients", "update"),
  "patients.avatar": op(setPatientAvatar, "patients", "update"),

  /* ---- Consultations ---- */
  "consultations.creer": op(createConsultation, "consultations", "create"),
  "consultations.modifier": op(updateConsultation, "consultations", "update"),
  "consultations.soumettre": op(submitConsultation, "consultations", "update"),
  "consultations.valider": op(validateConsultation, "consultations", "validate"),
  "consultations.brouillon": op(returnToDraft, "consultations", "validate"),
  "consultations.actes": op(setActs, "consultations", "update"),
  "consultations.prepayee": op(markPrepaid, "consultations", "update"),
  "consultations.exception.demander": op(requestPaymentException, "consultations", "update"),
  "consultations.exception.decider": op(decidePaymentException, "consultations", "validate"),
  "consultations.euthanasie": op(recordEuthanasia, "consultations", "validate"),

  /* ---- Ordonnances & traitements ---- */
  "ordonnances.creer": op(createPrescriptionOrder, "prescriptions", "create"),
  "ordonnances.valider": op(validatePrescriptionOrder, "prescriptions", "validate"),
  "prescriptions.creer": op(createPrescription, "prescriptions", "create"),
  "prescriptions.soumettre": op(submitPrescription, "prescriptions", "update"),
  "prescriptions.valider": op(validatePrescription, "prescriptions", "validate"),
  "prescriptions.annuler": op(cancelPrescription, "prescriptions", "validate"),
  "prescriptions.delivrer": op(deliverPrescription, "prescriptions", "update"),
  "traitements.creer": op(createTreatment, "prescriptions", "create", TRT_CREATE),
  "traitements.dose": op(logDose, "prescriptions", "update", TRT_UPDATE),
  "traitements.jour": op(logDay, "prescriptions", "update", TRT_UPDATE),
  "traitements.evolution": op(addEvolution, "prescriptions", "update", TRT_UPDATE),
  "traitements.arreter": op(stopTreatment, "prescriptions", "update", TRT_UPDATE),

  /* ---- Hospitalisation ---- */
  "hospitalisation.admettre": op(admitPatient, "hospitalisation", "create"),
  "hospitalisation.observation": op(addObservation, "hospitalisation", "update"),
  "hospitalisation.transmission": op(addTransmission, "hospitalisation", "update"),
  "hospitalisation.planSoins.ajouter": op(addCarePlanItem, "hospitalisation", "validate"),
  "hospitalisation.planSoins.cocher": op(toggleCarePlan, "hospitalisation", "update"),
  "hospitalisation.soin": op(recordCareAct, "hospitalisation", "update"),
  "hospitalisation.consentement": op(setConsent, "hospitalisation", "update"),
  "hospitalisation.sortie": op(dischargePatient, "hospitalisation", "validate"),
  "hospitalisation.prefacturer": op(invoiceStay, "facturation", "create"),
  "hospitalisation.cloturer": op(closeStay, "hospitalisation", "update"),
  "hospitalisation.suiviRealise": op(completeFollowUp, "hospitalisation", "update"),

  /* ---- Prévention / prophylaxie (module patients — à confirmer avec les écrans) ---- */
  "prophylaxie.programme.enregistrer": op(saveProphylaxisProgram, "patients", "update"),
  "prophylaxie.programme.actif": op(setProgramActive, "patients", "update"),
  "prophylaxie.assigner": op(assignProphylaxis, "patients", "update"),
  "prophylaxie.etape.faite": op(markProphyStepDone, "patients", "update"),
  "prophylaxie.etape.annulerFait": op(undoProphyStep, "patients", "update"),
  "prophylaxie.etape.modifier": op(editProphyStep, "patients", "update"),
  "prophylaxie.etape.ajouter": op(addProphyStep, "patients", "update"),
  "prophylaxie.etape.annuler": op(cancelProphyStep, "patients", "update"),
  "prophylaxie.plan.cloturer": op(closeProphyPlan, "patients", "update"),
  "prophylaxie.planVersProgramme": op(planToProgram, "patients", "update"),

  /* ---- Élevages ---- */
  "exploitations.creer": op(createFarm, "exploitations", "create"),
  "exploitations.modifier": op(updateFarm, "exploitations", "update"),
  "exploitations.batiment": op(addBuilding, "exploitations", "update"),
  "exploitations.lot": op(addFarmLot, "exploitations", "update"),
  "exploitations.effectif": op(addHeadcount, "exploitations", "update"),
  "exploitations.mouvement": op(addAnimalMovement, "exploitations", "update"),
  "exploitations.visite": op(addFarmVisit, "exploitations", "update"),
  "exploitations.intervention": op(addFarmIntervention, "exploitations", "update"),
  "exploitations.taille": op(setFarmScale, "exploitations", "update"),
  "exploitations.lot.effectif": op(setLotCount, "exploitations", "update"),
  "exploitations.animal": op(registerFarmAnimal, "exploitations", "update"),
  "exploitations.reglagesTaille": op(saveFarmScaleSettings, "exploitations", "update"),
  "priseEnCharge.ouvrir": op(openCareCase, "exploitations", "create"),
  "priseEnCharge.suivre": op(logCareFollowUp, "exploitations", "update"),
  "priseEnCharge.cloturer": op(closeCareCase, "exploitations", "update"),

  /* ---- Missions terrain ---- */
  "missions.creer": op(createMission, "missions", "create"),
  "missions.modifier": op(updateMission, "missions", "update"),
  "missions.statut": op(setMissionStatus, "missions", "update"),
  "missions.arrivee": op(recordArrival, "missions", "update"),
  "missions.consommation": op(recordMissionUsage, "missions", "update"),
  "missions.rapport": op(saveMissionReport, "missions", "update"),
  "missions.action.ajouter": op(addMissionAction, "missions", "update"),
  "missions.action.cocher": op(toggleMissionAction, "missions", "update"),
  "missions.photo.ajouter": op(addMissionPhoto, "missions", "update"),
  "missions.photo.modifier": op(updateMissionPhoto, "missions", "update"),
  "missions.stock.transferer": op(transferToMission, "missions", "update"),
  "missions.stock.rapprocher": op(reconcileMission, "missions", "update"),
  "missions.facturer": op(invoiceMission, "facturation", "create"),

  /* ---- Pharmacie & stock ---- */
  "stock.produit.creer": op(createProduct, "stock", "create"),
  "stock.produit.modifier": op(updateProduct, "stock", "update"),
  "stock.lot.statut": op(setLotStatus, "stock", "update"),
  "stock.correction.proposer": op(proposeCorrection, "stock", "update"),
  "stock.correction.decider": op(decideCorrection, "stock", "validate"),
  "stock.transfert.envoyer": op(transferStock, "stock", "update"),
  "stock.transfert.recevoir": op(receiveTransfer, "stock", "update"),
  "stock.inventaire.demarrer": op(startInventory, "stock", "update"),
  "stock.inventaire.compter": op(setInventoryCount, "stock", "update"),
  "stock.inventaire.proposer": op(proposeInventory, "stock", "update"),
  "stock.inventaire.valider": op(validateInventory, "stock", "validate"),
  "stock.venteComptoir": op(counterSale, "stock", "create"),
  "index.importer": op(importDrugIndex, "stock", "update"),
  "index.entree": op(saveDrugIndexEntry, "stock", "update"),
  "index.supprimerEntree": op(deleteDrugIndexEntry, "stock", "update"),
  "index.supprimerSource": op(removeDrugIndexSource, "stock", "admin"),
  "index.molecule.brouillon": op(saveDraftMolecule, "stock", "update"),
  "index.molecule.statut": op(setMoleculeStatus, "stock", "update"),
  "calculateur.journal": op(logCalculation, "stock", "create"),
  "stock.usageClinique.clore": op(closeContainer, "stock", "update"),
  "stock.reconditionnement.article": op(createRepackItem, "stock", "update"),
  "stock.reconditionnement.lot": op(repackLot, "stock", "update"),
  "stock.reprise.directe": op(directStockEntry, "stock", "create"),
  "stock.reprise.import": op(importStockSheet, "stock", "create"),
  "alertes.scanner": op(runAlertScan, "stock", "read"),
  "alertes.regles": op(saveAlertRules, "stock", "update"),
  "alertes.notificationTest": op(sendTestNotification, "admin", "admin"),
  "consignations.creer": op(createConsignment, "stock", "create"),
  "consignations.statut": op(setConsignmentStatus, "stock", "update"),

  /* ---- Achats : fournisseurs, commandes, réceptions (entrées de stock) ---- */
  "achats.fournisseur.creer": op(createSupplier, "achats", "create"),
  "achats.fournisseur.modifier": op(updateSupplier, "achats", "update"),
  "achats.commande.creer": op(createPurchaseOrder, "achats", "create"),
  "achats.commande.modifier": op(updatePurchaseOrder, "achats", "update"),
  "achats.commande.statut": op(setPOStatus, "achats", "validate"),
  "achats.commande.evaluation": op(saveOrderReview, "achats", "update"),
  "achats.reception.creer": op(createReception, "achats", "create"),
  "achats.reception.valider": op(validateReception, "achats", "validate"),
  "achats.reception.ligne": op(checkReceptionLine, "achats", "update"),
  "achats.reception.rejeter": op(rejectReception, "achats", "validate"),
  "achats.commande.budget": op(setPOBudgetLine, "achats", "create"),
  "dettes.creer": op(createBill, "achats", "create", [["finances", "create"]]),
  "dettes.payer": op(payBill, "finances", "create", [["achats", "update"]]),
  "dettes.payerAuFilDesVentes": op(setPayAsSold, "finances", "create", [["achats", "update"]]),

  /* ---- Facturation & caisse ---- */
  "devis.creer": op(createQuote, "facturation", "create"),
  "devis.modifier": op(updateQuote, "facturation", "update"),
  "devis.statut": op(setQuoteStatus, "facturation", "update"),
  "devis.convertir": op(convertQuote, "facturation", "create"),
  "factures.creer": op(createInvoice, "facturation", "create"),
  "factures.modifierBrouillon": op(updateInvoiceDraft, "facturation", "update"),
  "factures.soumettre": op(submitInvoice, "facturation", "update"),
  "factures.valider": op(validateInvoice, "facturation", "validate"),
  "factures.annuler": op(cancelInvoice, "facturation", "validate"),
  "factures.avoir": op(createCreditNote, "facturation", "validate"),
  "factures.groupee": op(createGroupedInvoice, "facturation", "create"),
  "factures.proforma": op(createProforma, "facturation", "create"),
  "factures.convertirProforma": op(convertProforma, "facturation", "create"),
  "factures.fne.statut": op(setFneStatus, "facturation", "update"),
  "factures.fne.numero": op(setFneNumber, "facturation", "update"),
  "paiements.encaisser": op(recordPayment, "finances", "create"),
  "paiements.affecter": op(allocatePayment, "finances", "update"),
  "depenses.creer": op(createExpense, "finances", "create"),
  "depenses.decider": op(decideExpense, "finances", "validate"),
  "finances.transfert": op(createAccountTransfer, "finances", "validate"),
  "finances.clotureCaisse": op(closeCash, "finances", "update"),
  "finances.credit.demander": op(requestCredit, "finances", "update"),
  "finances.credit.decider": op(decideCredit, "finances", "validate"),
  "finances.creanceOuverture": op(createOpeningReceivable, "finances", "validate"),
  "finances.soldeOuverture": op(setOpeningBalance, "finances", "validate"),
  "finances.compte.creer": op(createAccount, "finances", "admin"),
  "caisses.enregistrer": op(saveCashBox, "finances", "update"),
  "caisses.affecter": op(assignToCashBox, "finances", "update"),
  "caisses.entree": op(addCashBoxEntry, "finances", "update"),
  "caisses.retirerEntree": op(removeCashBoxEntry, "finances", "update"),
  /* Banque, caisses de dépenses, apports (rôles fins dans les services). */
  "finances.banque.depot": op(bankDeposit, "finances", "update"),
  "finances.banque.retrait": op(bankWithdrawal, "finances", "update"),
  "finances.banque.pointe": op(setCleared, "finances", "update"),
  "finances.petiteCaisse.enregistrer": op(savePettyCash, "finances", "update"),
  "finances.petiteCaisse.approvisionner": op(replenishPettyCash, "finances", "update"),
  "finances.petiteCaisse.cloturer": op(closePettyCash, "finances", "update"),
  "finances.apport.enregistrer": op(recordFunding, "finances", "create"),
  "finances.apport.rembourser": op(repayFunding, "finances", "update"),
  "finances.apport.annuler": op(cancelFunding, "finances", "update"),
  "projets.enregistrer": op(saveProject, "finances", "create"),
  "depenses.projet": op(setExpenseProject, "finances", "create"),
  "depenses.preuve.ajouter": op(addExpenseProof, "finances", "create"),
  "depenses.preuve.retirer": op(removeExpenseProof, "finances", "create"),

  /* ---- Budgets, matériel, avals du directeur (contrôles fins dans les services) ---- */
  "budgets.enregistrer": op(saveBudget, "dashboard", "read"),
  "budgets.soumettre": op(submitBudget, "dashboard", "read"),
  "budgets.decider": op(decideBudget, "dashboard", "read"),
  "materiel.enregistrer": op(saveEquipment, "dashboard", "read"),
  "materiel.supprimer": op(deleteEquipment, "dashboard", "read"),
  "avals.demander": op(requestApproval, "dashboard", "read"),
  "avals.decider": op(decideApproval, "dashboard", "read"),
  "avals.completer": op(answerApproval, "dashboard", "read"),

  /* ---- Relation client : tâches, interactions, suivis, prospects, modèles ---- */
  "relation.tache.creer": op(createTask, "relation", "create"),
  "relation.tache.modifier": op(updateTask, "relation", "update"),
  "relation.tache.statut": op(setTaskStatus, "relation", "update"),
  "relation.tache.reporter": op(postponeTask, "relation", "update"),
  "relation.interaction": op(logInteraction, "relation", "update"),
  "relation.message": op(logSimulatedMessage, "relation", "update"),
  "relation.suivi.demarrer": op(startFollowUp, "relation", "update"),
  "relation.suivi.arreter": op(stopPlan, "relation", "update"),
  "relation.suivi.contact": op(completeTouch, "relation", "update"),
  "relation.suivi.reporter": op(postponeTouch, "relation", "update"),
  "relation.suivi.passer": op(skipTouch, "relation", "update"),
  "relation.suivi.reglages": op(updateFollowUpSettings, "relation", "update"),
  "relation.contact": op(recordContact, "relation", "update"),
  "relation.modele.enregistrer": op(saveTemplate, "relation", "update"),
  "relation.modele.supprimer": op(deleteTemplate, "relation", "update"),
  "relation.prospect.creer": op(createProspect, "relation", "update"),
  "relation.prospect.modifier": op(updateProspect, "relation", "update"),
  "relation.prospect.etape": op(moveProspect, "relation", "update"),
  "relation.prospect.contact": op(logProspectContact, "relation", "update"),
  "relation.prospect.convertir": op(convertProspect, "relation", "update"),

  /* ---- Formations ---- */
  "formations.creer": op(createTraining, "formations", "create"),
  "formations.session.creer": op(createSession, "formations", "create"),
  "formations.session.modifier": op(updateSession, "formations", "update"),
  "formations.participant.inscrire": op(registerParticipant, "formations", "update"),
  "formations.participant.retirer": op(removeParticipant, "formations", "update"),
  "formations.participant.presence": op(toggleAttendance, "formations", "update"),
  "formations.capaciteAtteinte": op(signalCapacityAttempt, "formations", "update"),
  "formations.facturer": op(invoiceSessionPayer, "facturation", "create"),

  /* ---- Documents, protocoles, dossiers administratifs, liens ---- */
  "documents.ajouter": op(addDocument, "documents", "create"),
  "documents.version": op(newDocumentVersion, "documents", "create"),
  "documents.archiver": op(setDocumentArchived, "documents", "create"),
  "dossiersAdmin.enregistrer": op(saveAdminFile, "documents", "create"),
  "dossiersAdmin.statut": op(setAdminFileStatus, "documents", "create"),
  "dossiersAdmin.lienRepertoire": op(setDirectoryLink, "documents", "create"),
  "dossiersAdmin.obligation": op(toggleObligation, "documents", "create"),
  "protocoles.enregistrer": op(saveProtocol, "dashboard", "read"),
  "protocoles.statut": op(setProtocolStatus, "dashboard", "read"),
  "liens.ajouter": op(addExternalLink, "dashboard", "read"),
  "liens.retirer": op(removeExternalLink, "dashboard", "read"),

  /* ---- Équipe et personnel (contrôles fins DG / auteur dans les services) ---- */
  "equipe.message": op(addStaffPost, "dashboard", "read"),
  "equipe.commentaire": op(commentStaffPost, "dashboard", "read"),
  "equipe.epingler": op(togglePinPost, "dashboard", "read"),
  "equipe.reunion.creer": op(createMeeting, "dashboard", "read"),
  "equipe.reunion.compteRendu": op(updateMeetingReport, "dashboard", "read"),
  "equipe.reunion.valider": op(validateMeetingReport, "dashboard", "read"),
  "equipe.reunion.action.ajouter": op(addMeetingAction, "dashboard", "read"),
  "equipe.reunion.action.cocher": op(toggleMeetingAction, "dashboard", "read"),
  "equipe.tache.confier": op(assignTeamTask, "dashboard", "read"),
  "equipe.tache.faite": op(completeTeamTask, "dashboard", "read"),
  "equipe.tache.verifier": op(reviewTeamTask, "dashboard", "read"),
  "personnel.absence.demander": op(requestLeave, "dashboard", "read"),
  "personnel.absence.decider": op(decideLeave, "dashboard", "read"),
  "personnel.absence.annuler": op(cancelLeave, "dashboard", "read"),
  "personnel.objectif.enregistrer": op(saveObjective, "dashboard", "read"),
  "personnel.objectif.pointEtape": op(reviewObjective, "dashboard", "read"),
  "personnel.evaluation": op(saveEvaluation, "dashboard", "read"),

  /* ---- Assistant IA, centre d'aide ---- */
  "assistant.demander": op(askAssistant, "ia", "create"),
  "assistant.brouillon": op(setDraftStatus, "ia", "create"),
  "assistant.supprimer": op(deleteConversation, "ia", "create"),
  "aide.tutorielVu": op(markTutorialSeen, "dashboard", "read"),
  "aide.videoTutoriel": op(setTutorialVideo, "admin", "admin"),

  /* ---- Équipe & réglages ---- */
  "admin.utilisateur.creer": op(createUser, "admin", "admin"),
  "admin.utilisateur.modifier": op(updateUser, "admin", "admin"),
  "admin.utilisateur.actif": op(setUserActive, "admin", "admin"),
  "admin.utilisateur.role": op(setUserRole, "admin", "admin"),
  "admin.etablissement.creer": op(createEstablishment, "admin", "admin"),
  "admin.etablissement.modifier": op(updateEstablishment, "admin", "admin"),
  "admin.parametres": op(updateSettings, "admin", "admin"),
  "admin.permissions.modifier": op(setRolePermission, "admin", "admin"),
  "admin.permissions.reinitialiser": op(resetRolePermissions, "admin", "admin"),
  "admin.permissions.libelle": op(setRoleLabel, "admin", "admin"),
  "admin.categories": op(saveCategories, "admin", "admin"),
  "admin.famillesRecettes": op(saveRevenueFamilies, "admin", "admin"),
  "admin.licence.paiement": op(recordLicencePayment, "admin", "admin"),
  "annonces.enregistrer": op(saveAnnouncement, "admin", "admin"),
  "annonces.deplacer": op(moveAnnouncement, "admin", "admin"),
  "annonces.supprimer": op(deleteAnnouncement, "admin", "admin"),
  "annonces.suivi": op(trackAnnouncement, "dashboard", "read"),
  /* Organisation et processus (contrôles DG / auteur dans le service). */
  "organisation.poste.enregistrer": op(savePosition, "dashboard", "read"),
  "organisation.poste.supprimer": op(deletePosition, "dashboard", "read"),
  "organisation.process.enregistrer": op(saveProcess, "dashboard", "read"),
  "organisation.process.supprimer": op(deleteProcess, "dashboard", "read"),
  "organisation.process.statut": op(setProcessStatus, "dashboard", "read"),
  /* Santé du logiciel : activation / coupure d'un module (DG). */
  "admin.sante.module": op(setModuleDisabled, "admin", "admin"),

  /* ---- Annonces (seule opération platformService autorisée) ---- */
  "annonces.comptage": op(trackCampaign, "dashboard", "read"),
};

/** Clé d'opération valide ? (pour la future API : rejeter toute clé inconnue.) */
export const isOperationKey = (k: string): boolean => Object.prototype.hasOwnProperty.call(OPERATIONS, k);
