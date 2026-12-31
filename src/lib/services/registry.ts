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
import { canWith, hasDuty, type ModuleId, type PermAction } from "../permissions";
import { removalCatalog, removalIntercept } from "../removalCatalog";
import { removalMode } from "../removal";
import type { ActionCtx, DemoDB, InternalDuty, RoleId, SubRole } from "../types";
import { saveAdminFile, setAdminFileStatus, setDirectoryLink, toggleObligation } from "./adminFilesService";
import { askAssistant, deleteConversation, setDraftStatus } from "./aiService";
import { answerApproval, decideApproval, directorRemoval, requestApproval, requestRemoval, setRemovalMode } from "./approvalsService";
import { attachRuralOrder } from "../ruralOrder";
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
  addStayItems, doStayItem, editStayItem, copyStayDay,
} from "./hospitalizationsService";
import {
  createMission, updateMission, setMissionStatus, recordArrival, recordMissionUsage, saveMissionReport,
  addMissionAction, toggleMissionAction, addMissionPhoto, updateMissionPhoto, transferToMission, reconcileMission,
  invoiceMission, saveMissionEstimate, takeContainerToMission, recordMissionVolume, invoiceField,
} from "./missionsService";
import { createBill, payBill, setPayAsSold, cancelBill, correctSupplierBill } from "./payablesService";
import { addExpenseProof, removeExpenseProof, saveProject, setExpenseProject } from "./projectsService";
import { addExternalLink, removeExternalLink, saveProtocol, setProtocolStatus, importProtocolModels } from "./protocolsService";
import { cancelLeave, decideLeave, requestLeave, reviewObjective, saveEvaluation, saveObjective, saveObjectives } from "./staffService";
import { createTask, logInteraction, logSimulatedMessage, postponeTask, setTaskStatus, updateTask } from "./tasksService";
import {
  addMeetingAction, addStaffPost, commentStaffPost, createMeeting, toggleMeetingAction, togglePinPost,
  updateMeetingReport, validateMeetingReport,
} from "./teamService";
import { assignTeamTask, completeTeamTask, reviewTeamTask } from "./teamTasksService";
import {
  createSession, createTraining, invoiceSessionPayer, registerParticipant, removeParticipant, signalCapacityAttempt,
  toggleAttendance, updateSession, importParticipants, updateParticipant, setSessionLinks, saveSessionResources,
  saveSessionCosts, logTrainingContact, logTrainingCampaign,
} from "./trainingsService";
import { markTutorialSeen, setTutorialVideo } from "./tutorialsService";
import {
  createUser, updateUser, setUserActive, setUserRole, createEstablishment, updateEstablishment,
  updateSettings, setRolePermission, resetRolePermissions, setRoleLabel, saveCategories, saveRevenueFamilies,
  saveAnnouncement, moveAnnouncement, deleteAnnouncement, trackAnnouncement, recordLicencePayment,
} from "./adminService";
import { runAlertScan, saveAgendaAlerts, saveAlertRules, sendTestNotification } from "./alertsService";
import {
  createAppointment, decideAppointmentRequest, updateAppointment, cancelAppointment, confirmAppointment,
  setQueueStatus, markHomeVisit, addUnavailability, removeUnavailability, saveApptApproval,
} from "./appointmentsService";
import { deleteAgendaEvent, leaveAgendaEvent, saveAgendaEvent } from "./agendaEventService";
import { saveCashBox, assignToCashBox, addCashBoxEntry, removeCashBoxEntry } from "./cashBoxService";
import { openCareCase, logCareFollowUp, closeCareCase, registerFarmAnimal } from "./careService";
import { closeContainer } from "./clinicUseService";
import { createClient, updateClient, setClientArchived, addClientNote, mergeClients, rateClient, saveClientStars, setClientIcon } from "./clientsService";
import {
  createConsultation, updateConsultation, submitConsultation, validateConsultation, returnToDraft,
  setActs, markPrepaid, requestPaymentException, decidePaymentException, recordEuthanasia,
  addConsultationPhoto, removeConsultationPhoto, setConsultationAdvice,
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
  createOpeningReceivable, setOpeningBalance, createAccount, createExpenses,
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
  correctVaccination, reopenVaccineReminder, settleVaccineReminder,
} from "./patientsService";
import { markNotificationsRead } from "./notificationsService";
import { saveAdvice, setAdviceActive, loadAdviceExamples } from "./adviceService";
import { savePetFood, setPetFoodActive, loadPetFoodExamples, saveNutritionPlan, removeNutritionPlan } from "./nutritionService";
import { saveFeedIngredient, setFeedIngredientActive, loadFeedDefaults, saveFarmRation, removeFarmRation } from "./farmFeedService";
import { saveKit, supplyKit, recordKitUse, returnFromKit, countKit, requestRefill, serveRefill, refuseRefill, sendRepackSurplus } from "./kitService";
import { saveTariff, savePackage, loadTariffExamples } from "./tariffService";
import { deletePosition, deleteProcess, savePosition, saveProcess, setProcessStatus } from "./organisationService";
import { recordPayment, allocatePayment, recordTrainingPayment, allocateTrainingPayments } from "./paymentsService";
import { logCalculation, saveDraftMolecule, setMoleculeStatus, setPosologyPurpose } from "./pharmaService";
import { trackCampaign } from "./platformService";
import {
  createPrescription, createPrescriptionOrder, validatePrescriptionOrder, submitPrescription,
  validatePrescription, cancelPrescription, deliverPrescription, setOrderAdvice,
} from "./prescriptionsService";
import {
  saveProphylaxisProgram, setProgramActive, assignProphylaxis, markProphyStepDone, undoProphyStep,
  editProphyStep, addProphyStep, cancelProphyStep, closeProphyPlan, planToProgram, linkProphyStep, startProtocol,
} from "./prophylaxisService";
import {
  sendToCounter, recallFromCounter, counterCheckout, counterCredit, counterPay,
} from "./counterDueService";
import { quickRegister } from "./quickRegisterService";
import { createRepackItem, repackLot } from "./repackService";
import { directStockEntry, importStockSheet } from "./stockEntryService";
import {
  createSupplier, updateSupplier, createPurchaseOrder, updatePurchaseOrder, setPOStatus,
  saveOrderReview, createReception, validateReception, checkReceptionLine, rejectReception,
} from "./suppliersService";
import { createTreatment, logDose, logDay, addEvolution, stopTreatment, createTreatmentPlan, logSlotForAll } from "./treatmentsService";
import {
  bankDeposit, bankWithdrawal, closePettyCash, replenishPettyCash, savePettyCash, setCleared,
} from "./treasuryService";

/* Compatibilité « fichier.fonction » (serveur d'opérations du client, non déployé). */
import * as adminFilesService from "./adminFilesService";
import * as adminService from "./adminService";
import * as adviceService from "./adviceService";
import * as toxService from "./toxService";
import { validateTox, withdrawTox } from "./toxService";
import * as expressService from "./expressService";
import * as counterDueService from "./counterDueService";
import * as reproService from "./reproService";
import * as driveService from "./driveService";
import * as herdTrackingService from "./herdTrackingService";
import * as trashService from "./trashService";
import * as quickRxService from "./quickRxService";
import * as campaignsService from "./campaignsService";
import * as libraryService from "./libraryService";
import * as crmService from "./crmService";
import * as normsService from "./normsService";
import * as fixedChargesService from "./fixedChargesService";
import * as dashboardService from "./dashboardService";
import * as agendaEventService from "./agendaEventService";
import * as aiService from "./aiService";
import * as alertsService from "./alertsService";
import * as appointmentsService from "./appointmentsService";
import * as approvalsService from "./approvalsService";
import * as budgetsService from "./budgetsService";
import * as careService from "./careService";
import * as cashBoxService from "./cashBoxService";
import * as clientsService from "./clientsService";
import * as clinicUseService from "./clinicUseService";
import * as consignmentsService from "./consignmentsService";
import * as groupVisitService from "./groupVisitService";
import { createGroupVisit, finishGroupVisit } from "./groupVisitService";
import * as consultationsService from "./consultationsService";
import * as counterSaleService from "./counterSaleService";
import * as documentsService from "./documentsService";
import * as drugIndexService from "./drugIndexService";
import * as equipmentService from "./equipmentService";
import * as farmFeedService from "./farmFeedService";
import * as farmsService from "./farmsService";
import * as financesService from "./financesService";
import * as followUpService from "./followUpService";
import * as fundingService from "./fundingService";
import * as gcalService from "./gcalService";
import * as healthService from "./healthService";
import * as farmExpressService from "./farmExpressService";
import * as stayService from "./stayService";
import * as hospitalizationsService from "./hospitalizationsService";
import * as inventoryService from "./inventoryService";
import * as invoicesService from "./invoicesService";
import * as kitService from "./kitService";
import * as missionsService from "./missionsService";
import * as notificationsService from "./notificationsService";
import * as nutritionService from "./nutritionService";
import * as organisationService from "./organisationService";
import * as patientsService from "./patientsService";
import * as payablesService from "./payablesService";
import * as paymentsService from "./paymentsService";
import * as pharmaService from "./pharmaService";
import * as platformService from "./platformService";
import * as prescriptionsService from "./prescriptionsService";
import * as projectsService from "./projectsService";
import * as openingService from "./openingService";
import * as prophylaxisService from "./prophylaxisService";
import * as protocolsService from "./protocolsService";
import * as quickRegisterService from "./quickRegisterService";
import * as preRegistrationService from "./preRegistrationService";
import * as legacyService from "./legacyService";
import * as consentService from "./consentService";
import * as closingService from "./closingService";
import * as necropsyService from "./necropsyService";
import * as vaccinationService from "./vaccinationService";
import * as travelFeesService from "./travelFeesService";
import * as bonusService from "./bonusService";
import * as litterService from "./litterService";
import * as heatService from "./heatService";
import * as examReportService from "./examReportService";
import * as labResultService from "./labResultService";
import * as clinicDaysService from "./clinicDaysService";
import * as lexiconService from "./lexiconService";
import * as shareService from "./shareService";
import * as repackService from "./repackService";
import * as reportsService from "./reportsService";
import * as staffService from "./staffService";
import * as stockEntryService from "./stockEntryService";
import * as suppliersService from "./suppliersService";
import * as syncService from "./syncService";
import * as tariffService from "./tariffService";
import * as tasksService from "./tasksService";
import * as teamService from "./teamService";
import * as teamTasksService from "./teamTasksService";
import * as requestsService from "./requestsService";
import * as trainingsService from "./trainingsService";
import * as treasuryService from "./treasuryService";
import * as treatmentsService from "./treatmentsService";
import * as tutorialsService from "./tutorialsService";
/* Services v37-v42 du client : opérations ajoutées (les noms existants ne changent pas). */
import { linkVisitorClient } from "./appointmentsService";
import { reopenBonusProposal, saveBonusProposal, saveBonusRules } from "./bonusService";
import { deleteClinicDay, saveClinicDay } from "./clinicDaysService";
import { closeMonth, reopenMonth } from "./closingService";
import { deleteExamReport, saveExamReport, validateExamReport } from "./examReportService";
import { setMaintenance } from "./healthService";
import { addHeat, addMating, deleteHeat, saveReproRefs, setPregnancy, setMatingCount } from "./heatService";
import {
  createRepro, updateRepro, setReproCheck, addProgesterone, removeProgesterone, setDayZero,
  addReproMating, planMating, cancelPlannedMating, removeReproMating, toggleReproStep, setExpected,
  reproToAgenda, startLabour, cancelLabour, markLabour, addBirth, removeBirth, endLabour,
  closeRepro, reopenRepro, validateReproGuide, withdrawReproGuide,
} from "./reproService";
import { markInvoiceReviewed } from "./invoicesService";
import { importLegacyRecord, setArchiveLink, markBilledBeforeCliva, unmarkBilledBeforeCliva, fixVisitDates } from "./legacyService";
import { saveLabResult, deleteLabResult } from "./labResultService";
import { importPreRegistrations, acceptPreRegAsClient, acceptPreRegAsProspect, rejectPreReg, saveRegistrationSettings } from "./preRegistrationService";
import { deleteLexiconTerm, saveLexiconTerm } from "./lexiconService";
import { addBroodRecord, addFarmBroodRecord, createLitter, examLitter, litterGroupCare, saveYoungBounds, setLitterStatus, weighLitter } from "./litterService";
import { saveNecropsy, validateNecropsy } from "./necropsyService";
import { markNotificationRead } from "./notificationsService";
import { appendToOrder } from "./prescriptionsService";
import { setAsideRepackSurplus, validateRepackThreshold } from "./repackService";
import { importSharedItems } from "./shareService";
import { addTravelFee, markTravelFeeCollected } from "./travelFeesService";
import { farmVaccination, quickVaccination } from "./vaccinationService";
import { createSubRole, deleteSubRole, saveTwoFactorPolicy, setRoleHiddenPages } from "./adminService";
import { deleteBudget, setExpenseBudgetLine } from "./budgetsService";
import { campaignEntry, closeCampaign, saveCampaign } from "./campaignsService";
import { invoiceCareCase, setCarePhotos } from "./careService";
import { moveToClinic, returnToPharmacy } from "./clinicUseService";
import { amendDiagnosis, askAboutConsultation, recordExamResult, updateConsultationPhoto } from "./consultationsService";
import { deleteWrittenReport, followUpUntaken, logBirthdayAction, saveBirthdaySettings, saveWrittenReport, setBirthdayConsent } from "./crmService";
import { saveDashboardPrefs } from "./dashboardService";
import { setFarmPhotos } from "./farmsService";
import { deleteFixedCharge, payFixedCharge, saveFixedCharge } from "./fixedChargesService";
import { editFollowUpSchedule } from "./followUpService";
import { saveTaxSettings, setInvoiceTaxes, splitInvoice, mergeInvoices } from "./invoicesService";
import { deleteLibraryItem, saveLibraryItem } from "./libraryService";
import { saveQuickPreset, saveVitalNorm } from "./normsService";
import { updatePatientPhoto } from "./patientsService";
import { deleteProject } from "./projectsService";
import { quickPrescription } from "./quickRxService";
import { pushDailyReport } from "./reportsService";
import { decidePO, recordSupplierQuote, reorderElsewhere, submitPOToDG } from "./suppliersService";
import { adjustProductStock, deleteConsultation, deleteProduct, restoreTrashItem } from "./trashService";
import { dropPlannedTreatments, startPlannedTreatments } from "./treatmentsService";

/* Services v133-v141 du client : vente express, visite express de ferme, séjour. */
import { expressSale, linkExpress, closeExpress } from "./expressService";
import { farmExpress, completeFarmVisit } from "./farmExpressService";
import { payStay } from "./stayService";
import { saveWeightStates } from "./careService";
import { setDocSubject } from "./invoicesService";

/* Services v98-v105 du client : opérations ajoutées. */
import { addFarmAnimalMeasure, registerFarmAnimals, updateFarmAnimal } from "./careService";
import { addSignedConsent, removeSignedConsent } from "./consentService";
import { setDriveFolders, setDriveLink } from "./driveService";
import { applyReferenceFeeds } from "./farmFeedService";
import { addFarmNote, deleteBuilding, removeFarmNote, saveBuilding, saveFarmLand, setLotBuilding } from "./farmsService";
import { addFeedLog, closeReproBatch, createReproBatch, removeFeedLog, removeHerdWeighing, saveHerdWeighing, updateReproFemale } from "./herdTrackingService";
import { classifyExpenseLegacy, classifyInvoiceLegacy, unclassifyExpenseLegacy, unclassifyInvoiceLegacy } from "./legacyService";
import { recordSplitPayment } from "./paymentsService";
import { closeRequest, createRequest, forwardRequest, linkRequest, markRequestSeen, reopenRequest, replyRequest, takeRequest } from "./requestsService";
import { deleteTravelFee } from "./travelFeesService";
import { saveHerdRound } from "./farmsService";
import { recordBankFees } from "./treasuryService";
import { farmGroupTreatment } from "./vaccinationService";
import { saveShelfSettings } from "./adminService";
const MODULES: Record<string, Record<string, unknown>> = { farmExpressService, stayService, expressService, counterDueService, reproService, groupVisitService, toxService, openingService, adminFilesService, adminService, adviceService, agendaEventService, aiService, alertsService, appointmentsService, approvalsService, budgetsService, campaignsService, crmService, dashboardService, fixedChargesService, libraryService, normsService, quickRxService, trashService, careService, cashBoxService, clientsService, clinicUseService, consignmentsService, consultationsService, counterSaleService, documentsService, drugIndexService, equipmentService, farmFeedService, driveService, herdTrackingService, consentService, requestsService, farmsService, financesService, followUpService, fundingService, gcalService, healthService, hospitalizationsService, inventoryService, invoicesService, kitService, missionsService, notificationsService, nutritionService, organisationService, patientsService, payablesService, paymentsService, pharmaService, platformService, prescriptionsService, projectsService, prophylaxisService, protocolsService, quickRegisterService, preRegistrationService, legacyService, necropsyService, vaccinationService, travelFeesService, bonusService, litterService, heatService, examReportService, labResultService, clinicDaysService, lexiconService, shareService, closingService, repackService, reportsService, staffService, stockEntryService, suppliersService, syncService, tariffService, tasksService, teamService, teamTasksService, trainingsService, treasuryService, treatmentsService, tutorialsService };


/** N'importe quel service (contravariance : accepte tout Service<I, T>). */
export type AnyService = Service<never, unknown>;

export interface OperationDef {
  fn: AnyService;
  module: ModuleId;
  action: PermAction;
  /** Droits alternatifs (un seul suffit), comme le bouton de l'écran. */
  or?: [ModuleId, PermAction][];
  /**
   * Port de la garde du client (guard.ts) : n'importe quel droit d'ÉCRITURE
   * (create/update/validate/admin) sur l'un de ces modules suffit — le module/
   * action principaux servent alors de libellé de repli.
   */
  writeOn?: ModuleId[];
  /** Règle « * » de la garde : toute l'équipe, sauf confrère et éditeur. */
  teamOnly?: boolean;
  /** v106-2 : délégation interne (DG) qui autorise aussi l'opération à un profil d'administration (accueil). */
  duty?: InternalDuty;
}

const op = (fn: AnyService, module: ModuleId, action: PermAction, or?: [ModuleId, PermAction][]): OperationDef => (or ? { fn, module, action, or } : { fn, module, action });

const WRITE_ACTIONS: PermAction[] = ["create", "update", "validate", "admin"];
/** Opération soumise à la garde « droit d'écriture sur l'un des modules ». */
const opW = (fn: AnyService, writeOn: ModuleId[]): OperationDef => ({ fn, module: writeOn[0], action: "create", writeOn });
/** Opération « toute l'équipe » (règle * de la garde : pas confrère ni éditeur). */
const opT = (fn: AnyService): OperationDef => ({ fn, module: "dashboard", action: "read", teamOnly: true });

/** Le rôle peut-il lancer cette opération ? (version pure : matrice lue dans l'état). */
export function canRunOperation(
  settingsPermissions: Partial<Record<RoleId, Partial<Record<string, string>>>> | undefined,
  roleId: RoleId | undefined,
  def: OperationDef,
  subRoles?: readonly SubRole[],
  /** État et personne du jeton : applique les délégations internes (dutyAllows). */
  actor?: { db: DemoDB; userId: string },
): boolean {
  if (!roleId) return false;
  if (def.duty && actor && hasDuty(actor.db, { id: actor.userId, roleId }, def.duty)) return true;
  // Règle « * » de la garde : toute l'équipe interne (ni confrère référent ni éditeur).
  if (def.teamOnly) return roleId !== "confrere" && roleId !== "editeur";
  // Garde « écriture sur l'un des modules » (port de guard.ts).
  if (def.writeOn) return def.writeOn.some((m) => WRITE_ACTIONS.some((a) => canWith(settingsPermissions, roleId, m, a, subRoles)));
  return [[def.module, def.action] as [ModuleId, PermAction], ...(def.or ?? [])].some(([m, a]) => canWith(settingsPermissions, roleId, m, a, subRoles));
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
  "notifications.lire": opT(markNotificationsRead),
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

  /* ---- v37 → v42 du client : sous-rôles, corbeille, campagnes, comptes rendus, charges fixes… ---- */
  "admin.sousRole.creer": op(createSubRole, "admin", "admin"),
  "admin.sousRole.supprimer": op(deleteSubRole, "admin", "admin"),
  "admin.pagesMasquees": op(setRoleHiddenPages, "admin", "admin"),
  "admin.securite.doubleAuth": op(saveTwoFactorPolicy, "admin", "admin"),
  "budgets.supprimer": op(deleteBudget, "dashboard", "read"),
  "depenses.ligneBudget": op(setExpenseBudgetLine, "finances", "create"),
  "campagnes.enregistrer": op(saveCampaign, "consultations", "create"),
  "campagnes.cloturer": op(closeCampaign, "consultations", "update"),
  "campagnes.saisie": op(campaignEntry, "consultations", "create"),
  "priseEnCharge.facturer": op(invoiceCareCase, "facturation", "create"),
  "priseEnCharge.photos": opW(setCarePhotos, ["patients", "exploitations", "consultations"]),
  "stock.clinique.mettre": opW(moveToClinic, ["stock", "consultations", "hospitalisation"]),
  "stock.clinique.retourPharmacie": opW(returnToPharmacy, ["stock", "consultations", "hospitalisation"]),
  "consultations.corrigerDiagnostic": op(amendDiagnosis, "consultations", "validate"),
  "consultations.question": op(askAboutConsultation, "consultations", "update", [["relation", "update"]]),
  "consultations.resultatExamen": op(recordExamResult, "consultations", "update"),
  "consultations.photo.modifier": op(updateConsultationPhoto, "consultations", "update"),
  "relation.compteRendu.enregistrer": opW(saveWrittenReport, ["documents", "relation", "exploitations"]),
  "relation.compteRendu.supprimer": opW(deleteWrittenReport, ["documents", "relation", "exploitations"]),
  "relation.nonPris.suivi": opW(followUpUntaken, ["relation", "stock", "facturation"]),
  "relation.anniversaire.action": op(logBirthdayAction, "relation", "update"),
  "relation.anniversaire.reglages": op(saveBirthdaySettings, "relation", "update"),
  "patients.accordAnniversaire": opW(setBirthdayConsent, ["patients", "relation"]),
  "relation.suivi.calendrier": opW(editFollowUpSchedule, ["relation", "clients"]),
  "accueil.disposition": opT(saveDashboardPrefs),
  "exploitations.photos": op(setFarmPhotos, "exploitations", "update"),
  "finances.chargesFixes.enregistrer": op(saveFixedCharge, "finances", "create"),
  "finances.chargesFixes.supprimer": op(deleteFixedCharge, "finances", "update"),
  "finances.chargesFixes.payer": op(payFixedCharge, "finances", "create"),
  "factures.taxes.reglages": op(saveTaxSettings, "admin", "admin"),
  "factures.taxes": op(setInvoiceTaxes, "facturation", "update"),
  "bibliotheque.enregistrer": op(saveLibraryItem, "documents", "create"),
  "bibliotheque.supprimer": op(deleteLibraryItem, "documents", "update"),
  "consultations.normes": opW(saveVitalNorm, ["consultations", "exploitations"]),
  "consultations.phrasesRapides": opW(saveQuickPreset, ["consultations", "exploitations"]),
  "patients.photo.modifier": op(updatePatientPhoto, "patients", "update"),
  "projets.supprimer": op(deleteProject, "finances", "update"),
  "ordonnances.rapide": op(quickPrescription, "prescriptions", "create"),
  "rapports.journee.envoyer": opT(pushDailyReport),
  "achats.commande.decider": op(decidePO, "achats", "validate"),
  "achats.devisFournisseur": op(recordSupplierQuote, "achats", "update"),
  "achats.commande.autreFournisseur": op(reorderElsewhere, "achats", "create"),
  "achats.commande.soumettre": op(submitPOToDG, "achats", "update"),
  /* Corbeille : suppression avec motif = droit « Suppression » (lettre d) du module ; rétablir = DG (administration). */
  "corbeille.article.supprimer": op(deleteProduct, "stock", "delete"),
  "corbeille.consultation.supprimer": op(deleteConsultation, "consultations", "delete"),
  "corbeille.restaurer": op(restoreTrashItem, "admin", "admin"),
  "stock.ajuster": op(adjustProductStock, "stock", "update"),
  "traitements.programmes.abandonner": op(dropPlannedTreatments, "hospitalisation", "update", [["consultations", "update"]]),
  "traitements.programmes.demarrer": op(startPlannedTreatments, "hospitalisation", "update", [["consultations", "update"]]),

  /* ---- Clients ---- */
  "clients.creer": op(createClient, "clients", "create"),
  "clients.modifier": op(updateClient, "clients", "update"),
  "clients.archiver": op(setClientArchived, "clients", "update"),
  "clients.note": op(addClientNote, "clients", "update"),
  "clients.fusionner": op(mergeClients, "clients", "update"),
  "clients.noter": op(rateClient, "clients", "update"),
  "clients.etoiles": op(saveClientStars, "clients", "update"),
  "clients.icone": op(setClientIcon, "clients", "update"),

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
  "consultations.groupe.creer": op(createGroupVisit, "consultations", "create"),
  "consultations.groupe.terminer": op(finishGroupVisit, "consultations", "update"),
  "intoxications.posologies.valider": opW(validateTox, ["consultations", "patients", "exploitations"]),
  "intoxications.posologies.retirer": opW(withdrawTox, ["consultations", "patients", "exploitations"]),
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
  /* Ordonnance de rente : rattachement à un élevage (le service exige aussi exploitations/update). */
  "ordonnances.rural.rattacher": op(attachRuralOrder, "prescriptions", "update"),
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
  "alertes.scanner": opT(runAlertScan),
  "alertes.regles": opW(saveAlertRules, ["admin"]),
  "alertes.notificationTest": opT(sendTestNotification),
  "alertes.agenda.regler": opW(saveAgendaAlerts, ["admin"]),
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
  "paiements.encaisser": op(recordPayment, "encaissement", "create"),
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
  "avals.demander": opT(requestApproval),
  "avals.decider": opW(decideApproval, ["admin"]),

  /* v106-3 : suppressions soumises au DG. La demande est ouverte à tous (le service vérifie le droit de suppression de la personne, selon la catégorie) ; réglage des autorisations et annulation/correction de dette réservés au DG (contrôlés dans le service). */

  "avals.suppression.demander": op(requestRemoval, "dashboard", "read"),
  /* Application directe par le DG seul (motif obligatoire dans le service). */
  "avals.suppression.appliquer": op(directorRemoval, "admin", "admin"),

  "avals.suppression.regler": op(setRemovalMode, "admin", "admin"),

  "dettes.annuler": op(cancelBill, "admin", "admin"),

  "dettes.corriger": op(correctSupplierBill, "admin", "admin"),
  "avals.completer": op(answerApproval, "dashboard", "read"),

  /* ---- Relation client : tâches, interactions, suivis, prospects, modèles ---- */
  "relation.tache.creer": opT(createTask),
  "relation.tache.modifier": opT(updateTask),
  "relation.tache.statut": opT(setTaskStatus),
  "relation.tache.reporter": opT(postponeTask),
  "relation.interaction": opT(logInteraction),
  "relation.message": opT(logSimulatedMessage),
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
  "equipe.message": opT(addStaffPost),
  "equipe.commentaire": opT(commentStaffPost),
  "equipe.epingler": opT(togglePinPost),
  "equipe.reunion.creer": opT(createMeeting),
  "equipe.reunion.compteRendu": opT(updateMeetingReport),
  "equipe.reunion.valider": opW(validateMeetingReport, ["admin"]),
  "equipe.reunion.action.ajouter": opT(addMeetingAction),
  "equipe.reunion.action.cocher": opT(toggleMeetingAction),
  "equipe.tache.confier": opT(assignTeamTask),
  "equipe.tache.faite": opT(completeTeamTask),
  "equipe.tache.verifier": opT(reviewTeamTask),
  "personnel.absence.demander": opT(requestLeave),
  "personnel.absence.decider": { ...op(decideLeave, "admin", "admin"), duty: "leaves" },
  "personnel.absence.annuler": opT(cancelLeave),
  "personnel.objectif.enregistrer": op(saveObjective, "dashboard", "read"),
  "personnel.objectif.pointEtape": opT(reviewObjective),
  "personnel.evaluation": op(saveEvaluation, "dashboard", "read"),

  /* ---- Assistant IA, centre d'aide ---- */
  "assistant.demander": op(askAssistant, "ia", "create"),
  "assistant.brouillon": op(setDraftStatus, "ia", "create"),
  "assistant.supprimer": op(deleteConversation, "ia", "create"),
  "aide.tutorielVu": opT(markTutorialSeen),
  "aide.videoTutoriel": opT(setTutorialVideo),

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
  "annonces.enregistrer": { ...op(saveAnnouncement, "admin", "admin"), duty: "announcements" },
  "annonces.deplacer": op(moveAnnouncement, "admin", "admin"),
  "annonces.supprimer": op(deleteAnnouncement, "admin", "admin"),
  "annonces.suivi": opT(trackAnnouncement),
  /* Organisation et processus (contrôles DG / auteur dans le service). */
  "organisation.poste.enregistrer": { ...op(savePosition, "admin", "admin"), duty: "positions" },
  "organisation.poste.supprimer": op(deletePosition, "dashboard", "read"),
  "organisation.process.enregistrer": op(saveProcess, "dashboard", "read"),
  "organisation.process.supprimer": op(deleteProcess, "dashboard", "read"),
  "organisation.process.statut": { ...op(setProcessStatus, "admin", "admin"), duty: "processes" },
  /* Santé du logiciel : activation / coupure d'un module (DG). */
  "admin.sante.module": op(setModuleDisabled, "admin", "admin"),

  /* ---- Annonces (seule opération platformService autorisée) ---- */
  "annonces.comptage": opT(trackCampaign),

  /* ---- Nouveautés v50 — droits selon la garde du client (opW = écriture sur
     l'un des modules listés, comme guard.ts ; voir OperationDef.writeOn) ---- */

  /* Conseils (bibliothèque de conseils prodigués, ordonnances et consultations). */
  "conseils.enregistrer": opW(saveAdvice, ["consultations", "prescriptions"]),
  "conseils.activer": opW(setAdviceActive, ["consultations", "prescriptions"]),
  "conseils.chargerExemples": opW(loadAdviceExamples, ["consultations", "prescriptions"]),
  /* Photos et conseil d'une consultation. */
  "consultations.photo.ajouter": opW(addConsultationPhoto, ["consultations"]),
  "consultations.photo.supprimer": opW(removeConsultationPhoto, ["consultations"]),
  "consultations.conseil.fixer": opW(setConsultationAdvice, ["consultations"]),
  /* Conseil affiché sur l'ordonnance (impression client). */
  "ordonnances.conseil.fixer": opW(setOrderAdvice, ["prescriptions", "consultations"]),
  /* Alimentation animale : catalogue croquettes + plans nutritionnels. */
  "alimentation.produit.enregistrer": opW(savePetFood, ["consultations", "patients"]),
  "alimentation.produit.activer": opW(setPetFoodActive, ["consultations", "patients"]),
  "alimentation.exemples.charger": opW(loadPetFoodExamples, ["consultations", "patients"]),
  "alimentation.plan.enregistrer": opW(saveNutritionPlan, ["consultations", "patients"]),
  "alimentation.plan.supprimer": opW(removeNutritionPlan, ["consultations", "patients"]),
  /* Alimentation d'élevage : matières premières et rations. */
  "exploitations.alimentation.ingredient.enregistrer": opW(saveFeedIngredient, ["exploitations"]),
  "exploitations.alimentation.ingredient.activer": opW(setFeedIngredientActive, ["exploitations"]),
  "exploitations.alimentation.chargerDefauts": opW(loadFeedDefaults, ["exploitations"]),
  "exploitations.alimentation.ration.enregistrer": opW(saveFarmRation, ["exploitations"]),
  "exploitations.alimentation.ration.supprimer": opW(removeFarmRation, ["exploitations"]),
  /* Trousses / caisses de consultation (kits matériels). */
  "stock.trousse.enregistrer": opW(saveKit, ["stock"]),
  "stock.trousse.approvisionner": opW(supplyKit, ["stock"]),
  "stock.trousse.utiliser": opW(recordKitUse, ["stock"]),
  "stock.trousse.retour": opW(returnFromKit, ["stock"]),
  "stock.trousse.compter": opW(countKit, ["stock"]),
  "stock.trousse.reassort.demander": opW(requestRefill, ["stock"]),
  "stock.trousse.reassort.servir": opW(serveRefill, ["stock"]),
  "stock.trousse.reassort.refuser": opW(refuseRefill, ["stock"]),
  "stock.trousse.surplusReconditionnement": opW(sendRepackSurplus, ["stock"]),
  /* Tarifs des actes et forfaits de soins (facturation). */
  "tarifs.enregistrer": opW(saveTariff, ["facturation"]),
  "tarifs.forfait.enregistrer": opW(savePackage, ["facturation"]),
  "tarifs.exemples.charger": opW(loadTariffExamples, ["facturation"]),
  /* Formations : participants, coûts, campagnes de prospection. */
  "formations.participants.importer": opW(importParticipants, ["formations"]),
  "formations.participant.modifier": opW(updateParticipant, ["formations"]),
  "formations.session.liens": opW(setSessionLinks, ["formations"]),
  "formations.session.ressources": opW(saveSessionResources, ["formations"]),
  "formations.session.couts": opW(saveSessionCosts, ["formations"]),
  "formations.contact.enregistrer": opW(logTrainingContact, ["formations"]),
  "formations.campagne.enregistrer": opW(logTrainingCampaign, ["formations"]),
  /* Encaissements de formation (atomique : fiche du payeur + paiement). */
  "formations.paiement.enregistrer": opW(recordTrainingPayment, ["facturation", "finances"]),
  "formations.paiement.repartir": opW(allocateTrainingPayments, ["facturation", "finances"]),
  /* Objectifs du personnel (fixés par la direction). */
  "personnel.objectifs.enregistrer": opW(saveObjectives, ["admin"]),
  /* Plans de traitement hospitalisation/consultation (v50). */
  "traitements.plan.creer": opW(createTreatmentPlan, ["hospitalisation", "consultations", "patients"]),
  "traitements.plan.logTout": opW(logSlotForAll, ["hospitalisation", "consultations", "patients"]),

  /* ---- Nouveautés v43–v45 : portées, autopsies, rapports, reprise, clôture,
     primes, frais de déplacement, lexique, partage, journées, vaccination ---- */

  /* Agenda : fiche visiteur rattachée à un client existant ; journées de la clinique. */
  "agenda.rattacherVisiteur": op(linkVisitorClient, "agenda", "update"),
  "journees.enregistrer": op(saveClinicDay, "agenda", "update"),
  "journees.supprimer": op(deleteClinicDay, "agenda", "update"),
  /* Reprise des dossiers papier (fiche + ancienneté, lien vers l'archive). */
  "reprise.importer": opW(importLegacyRecord, ["clients", "patients", "consultations"]),
  "reprise.lienArchive": opW(setArchiveLink, ["clients", "patients", "consultations"]),
  /* Portées et reproduction (accueil + soins). */
  "portee.creer": op(createLitter, "patients", "create"),
  "portee.examiner": op(examLitter, "patients", "update"),
  "portee.peser": op(weighLitter, "patients", "update"),
  "portee.soinsGroupe": op(litterGroupCare, "patients", "update"),
  "portee.statut": op(setLitterStatus, "patients", "update"),
  "portee.couvee": op(addBroodRecord, "patients", "update"),
  "portee.couveeElevage": op(addFarmBroodRecord, "exploitations", "update"),
  "portee.reperesJeunes": op(saveYoungBounds, "admin", "admin"),
  "reproduction.chaleurs": op(addHeat, "patients", "update"),
  "reproduction.saillie": op(addMating, "patients", "update"),
  "reproduction.saillie.nombre": op(setMatingCount, "patients", "update"),
  "reproduction.supprimer": op(deleteHeat, "patients", "update"),
  "reproduction.gestation": op(setPregnancy, "patients", "update"),
  "reproduction.reperes": op(saveReproRefs, "admin", "admin"),
  /* Dossier de reproduction (v120-126) : progestérone, accouplements, mise bas. */
  "reproduction.dossier.creer": op(createRepro, "patients", "create"),
  "reproduction.dossier.modifier": op(updateRepro, "patients", "update"),
  "reproduction.dossier.controle": op(setReproCheck, "patients", "update"),
  "reproduction.dossier.progesterone": op(addProgesterone, "patients", "update"),
  "reproduction.dossier.progesteroneRetirer": op(removeProgesterone, "patients", "update"),
  "reproduction.dossier.jourZero": op(setDayZero, "patients", "update"),
  "reproduction.dossier.accouplement": op(addReproMating, "patients", "update"),
  "reproduction.dossier.accouplementPrevu": op(planMating, "patients", "update"),
  "reproduction.dossier.accouplementAnnuler": op(cancelPlannedMating, "patients", "update"),
  "reproduction.dossier.accouplementRetirer": op(removeReproMating, "patients", "update"),
  "reproduction.dossier.etape": op(toggleReproStep, "patients", "update"),
  "reproduction.dossier.porteeAttendue": op(setExpected, "patients", "update"),
  "reproduction.dossier.agenda": op(reproToAgenda, "patients", "update"),
  "reproduction.dossier.travail": op(startLabour, "patients", "update"),
  "reproduction.dossier.travailAnnuler": op(cancelLabour, "patients", "update"),
  "reproduction.dossier.travailMarquer": op(markLabour, "patients", "update"),
  "reproduction.dossier.naissance": op(addBirth, "patients", "update"),
  "reproduction.dossier.naissanceRetirer": op(removeBirth, "patients", "update"),
  "reproduction.dossier.travailTerminer": op(endLabour, "patients", "update"),
  "reproduction.dossier.clore": op(closeRepro, "patients", "update"),
  "reproduction.dossier.rouvrir": op(reopenRepro, "patients", "update"),
  /* Guide des repères : validation par un vétérinaire habilité (comme les posologies d'antidotes). */
  "reproduction.guide.valider": opW(validateReproGuide, ["consultations", "patients", "exploitations"]),
  "reproduction.guide.retirer": opW(withdrawReproGuide, ["consultations", "patients", "exploitations"]),
  /* Carnet de vaccination : correction et rappels (v123-125). */
  "patients.vaccin.corriger": op(correctVaccination, "patients", "update"),
  "patients.vaccin.rappelClore": op(settleVaccineReminder, "patients", "update"),
  "patients.vaccin.rappelRouvrir": op(reopenVaccineReminder, "patients", "update"),
  "prophylaxie.etapeRelier": op(linkProphyStep, "patients", "update"),
  /* Autopsies et rapports d'examens. */
  "autopsie.enregistrer": opW(saveNecropsy, ["consultations", "patients", "exploitations"]),
  "autopsie.valider": op(validateNecropsy, "consultations", "validate"),
  "examens.rapport.enregistrer": op(saveExamReport, "consultations", "create"),
  "examens.rapport.valider": op(validateExamReport, "consultations", "validate"),
  "examens.rapport.supprimer": op(deleteExamReport, "consultations", "delete"),
  /* Clôture du mois et primes : droit « Chiffres » (f) sur Finances exigé. */
  "finances.clotureMois": op(closeMonth, "finances", "figures"),
  "finances.clotureMois.rouvrir": op(reopenMonth, "finances", "figures"),
  "finances.primes.regles": op(saveBonusRules, "finances", "figures"),
  "finances.primes.proposition": op(saveBonusProposal, "finances", "figures"),
  "finances.primes.rouvrir": op(reopenBonusProposal, "finances", "figures"),
  /* Frais de déplacement (visites à domicile). */
  "domicile.frais.noter": op(addTravelFee, "consultations", "create"),
  "domicile.frais.percu": op(markTravelFeeCollected, "consultations", "update"),
  /* Lexique maison. */
  "lexique.enregistrer": op(saveLexiconTerm, "documents", "create"),
  "lexique.supprimer": op(deleteLexiconTerm, "documents", "delete"),
  /* Partage de fiches entre cabinets (fichier .cliva). */
  "partage.importer": opW(importSharedItems, ["documents", "consultations", "patients", "admin"]),
  /* Vaccination seule au cabinet ou séance en élevage. */
  "vaccination.rapide": op(quickVaccination, "consultations", "create"),
  "vaccination.elevage": op(farmVaccination, "exploitations", "update"),
  /* Reconditionnement : surplus mis de côté, seuil validé. */
  "reconditionnement.surplus": op(setAsideRepackSurplus, "stock", "update"),
  "reconditionnement.seuil": op(validateRepackThreshold, "stock", "update"),
  /* Notification marquée lue ; facture revue ; ordonnance complétée ; maintenance. */
  "notifications.lireUne": opT(markNotificationRead),
  "facturation.revue": op(markInvoiceReviewed, "facturation", "update"),
  "ordonnances.completer": op(appendToOrder, "prescriptions", "update"),
  "admin.sante.maintenance": op(setMaintenance, "admin", "admin"),
  /* ---- Nouveautés v97 : analyses de sang, pré-inscriptions, dépenses
     groupées, périmés, facturation de terrain, modèles de protocoles ---- */

  /* Analyses de sang : même garde que la consultation et le dossier patient. */
  "lab.resultat.enregistrer": opW(saveLabResult, ["consultations", "patients"]),
  "lab.resultat.supprimer": opW(deleteLabResult, ["consultations", "patients"]),
  /* Pré-inscriptions (lien public / collage du message) : écriture sur les clients. */
  "clients.preInscriptions.importer": opW(importPreRegistrations, ["clients"]),
  "clients.preInscriptions.client": opW(acceptPreRegAsClient, ["clients"]),
  "clients.preInscriptions.prospect": opW(acceptPreRegAsProspect, ["clients"]),
  "clients.preInscriptions.ecarter": opW(rejectPreReg, ["clients"]),
  "clients.preInscriptions.reglages": opW(saveRegistrationSettings, ["clients"]),
  /* Dépenses groupées ; facture séparée en deux documents ou regroupée. */
  "depenses.creerPlusieurs": op(createExpenses, "finances", "create"),
  "factures.separer": op(splitInvoice, "facturation", "update"),
  "factures.regrouper": op(mergeInvoices, "facturation", "update"),
  /* Reprise : consultation déjà réglée dans l'ancien cahier (bouton « facturation »). */
  "reprise.dejaFacturee": op(markBilledBeforeCliva, "facturation", "create"),
  "reprise.dejaFacturee.retirer": op(unmarkBilledBeforeCliva, "facturation", "create"),
  /* v132 : vraie date d'une visite d'avant Cliva (montants/reliquats réservés au droit facturation, côté service). */
  "reprise.visites.dater": opW(fixVisitDates, ["consultations", "facturation"]),
  /* Missions : estimation, flacons emportés, volumes, facturation de terrain. */
  "missions.estimation": op(saveMissionEstimate, "missions", "update"),
  "missions.flacons": op(takeContainerToMission, "missions", "update"),
  "missions.volume": op(recordMissionVolume, "missions", "update"),
  "missions.facturationTerrain": op(invoiceField, "facturation", "create"),
  /* Fiches modèles de protocoles : écriture sur consultations ou hospitalisation. */
  "protocoles.modeles.importer": opW(importProtocolModels, ["consultations", "hospitalisation"]),

  /* ---- Nouveautés v105 : élevages, suivi de troupeau, consentements, Drive,
     demandes (appels), paiement scindé, classement avant Cliva ---- */

  /* Élevages : animaux, notes, bâtiments, superficies (garde « exploitations »). */
  "exploitations.animal.mesure": op(addFarmAnimalMeasure, "exploitations", "update"),
  "exploitations.animaux.liste": op(registerFarmAnimals, "exploitations", "update"),
  "exploitations.animal.modifier": op(updateFarmAnimal, "exploitations", "update"),
  "exploitations.note.ajouter": op(addFarmNote, "exploitations", "update"),
  "exploitations.note.retirer": op(removeFarmNote, "exploitations", "update"),
  "exploitations.batiment.enregistrer": op(saveBuilding, "exploitations", "update"),
  "exploitations.batiment.supprimer": op(deleteBuilding, "exploitations", "update"),
  "exploitations.superficie": op(saveFarmLand, "exploitations", "update"),
  "exploitations.lot.batiment": op(setLotBuilding, "exploitations", "update"),
  "exploitations.alimentation.reference": opW(applyReferenceFeeds, ["exploitations"]),
  "vaccination.groupe": op(farmGroupTreatment, "exploitations", "update"),
  /* Suivi de troupeau : rations distribuées, pesées, lots de reproduction. */
  "suiviElevage.alimentation.ajouter": op(addFeedLog, "exploitations", "update"),
  "suiviElevage.alimentation.supprimer": op(removeFeedLog, "exploitations", "update"),
  "suiviElevage.pesee.enregistrer": op(saveHerdWeighing, "exploitations", "update"),
  "suiviElevage.pesee.supprimer": op(removeHerdWeighing, "exploitations", "update"),
  "suiviElevage.reproduction.lotCreer": op(createReproBatch, "exploitations", "update"),
  "suiviElevage.reproduction.lotCloturer": op(closeReproBatch, "exploitations", "update"),
  "suiviElevage.reproduction.femelle": op(updateReproFemale, "exploitations", "update"),
  /* Consentements signés (garde « patients » ; rôles précisés dans le service). */
  "consentements.ajouter": op(addSignedConsent, "patients", "update"),
  "consentements.retirer": op(removeSignedConsent, "patients", "update"),
  /* Google Drive : dossiers du cabinet (DG seul) ; lien d'un dossier (consultation, hospitalisation, élevage, administration). */
  "drive.dossiers": op(setDriveFolders, "admin", "admin"),
  "drive.lien": opW(setDriveLink, ["consultations", "hospitalisation", "exploitations", "admin"]),
  /* Appels et demandes : ouverts à tous les rôles (adressage contrôlé dans le service). */
  "demandes.creer": opT(createRequest),
  "demandes.transmettre": opT(forwardRequest),
  "demandes.repondre": opT(replyRequest),
  "demandes.prendre": opT(takeRequest),
  "demandes.traiter": opT(closeRequest),
  "demandes.rouvrir": opT(reopenRequest),
  "demandes.lier": opT(linkRequest),
  "demandes.vue": opT(markRequestSeen),
  /* Paiement scindé, frais bancaires, frais de déplacement supprimés. */
  "paiements.scinde": op(recordSplitPayment, "encaissement", "create"),
  "finances.banque.frais": op(recordBankFees, "finances", "create"),
  "domicile.frais.supprimer": op(deleteTravelFee, "consultations", "update"),
  /* Reprise : factures et dépenses classées dans l'ancien dossier. */
  "reprise.facture.classer": op(classifyInvoiceLegacy, "facturation", "create"),
  "reprise.facture.declasser": op(unclassifyInvoiceLegacy, "facturation", "create"),
  "reprise.depense.classer": op(classifyExpenseLegacy, "finances", "create"),
  "reprise.depense.declasser": op(unclassifyExpenseLegacy, "finances", "create"),
  /* v106-2 : dossier d'élevage, tournées, composition des lots, forfaits (droits précisés dans le service). */
  "exploitations.tournee.enregistrer": op(saveHerdRound, "exploitations", "update"),
  /* v106 : rayons de la pharmacie (DG et gérant : contrôlé dans le service, comme les rayons du stock). */
  "stock.rayons.enregistrer": op(saveShelfSettings, "stock", "update"),
  /* ---- v127-v131 : comptoir « À régler », protocoles par étapes, posologies ---- */
  /* Comptoir : même garde que chez le client (consultations, facturation, encaissement). */
  "comptoir.envoyer": opW(sendToCounter, ["consultations", "facturation", "encaissement"]),
  "comptoir.reprendre": opW(recallFromCounter, ["consultations", "facturation", "encaissement"]),
  "comptoir.preparer": opW(counterCheckout, ["consultations", "facturation", "encaissement"]),
  "comptoir.credit": opW(counterCredit, ["consultations", "facturation", "encaissement"]),
  "comptoir.encaisser": opW(counterPay, ["consultations", "facturation", "encaissement"]),
  /* Mise au dossier d'un protocole par étapes (devis accepté → plan de prophylaxie daté). */
  "prophylaxie.protocole.demarrer": opW(startProtocol, ["patients", "exploitations", "consultations"]),
  /* Posologies préventives/curatives : écriture pharmacie, classement réservé aux vétérinaires référents (dans le service). */
  "pharma.posologie.usage": opW(setPosologyPurpose, ["stock", "prescriptions"]),
  /* ---- v133-v141 : vente express, visite express de ferme, séjour facturé au jour, intitulés de documents ---- */
  /* Vente express : même garde que chez le client (facturation, stock, prescriptions). Encaissement en ligne seulement (requireOnline dans le service). */
  "venteExpress.encaisser": opW(expressSale, ["facturation", "stock", "prescriptions"]),
  "venteExpress.relier": opW(linkExpress, ["facturation", "stock", "prescriptions"]),
  "venteExpress.clore": opW(closeExpress, ["facturation", "stock", "prescriptions"]),
  /* Visite express de ferme : droit exploitations, comme chez le client. En ligne seulement. */
  "exploitations.visiteExpress": opW(farmExpress, ["exploitations"]),
  "exploitations.visiteExpress.compteRendu": opW(completeFarmVisit, ["exploitations"]),
  /* Encaissement d'un séjour : droit d'encaissement vérifié avant toute écriture, en ligne seulement. */
  "hospitalisation.sejour.encaisser": opW(payStay, ["encaissement"]),
  /* Soins du séjour au jour le jour. */
  "hospitalisation.sejour.items.ajouter": op(addStayItems, "hospitalisation", "create"),
  "hospitalisation.sejour.item.faire": op(doStayItem, "hospitalisation", "update"),
  "hospitalisation.sejour.item.modifier": op(editStayItem, "hospitalisation", "update"),
  "hospitalisation.sejour.jour.copier": op(copyStayDay, "hospitalisation", "create"),
  /* Corrections de poids par état corporel (réglage clinique). */
  "patients.poids.etats": opW(saveWeightStates, ["patients", "exploitations", "consultations"]),
  /* Intitulé libre d'un devis ou d'une facture. */
  "factures.intitule": op(setDocSubject, "facturation", "update"),
};

/* ---- Compatibilité avec le serveur d'opérations du client (serverEntry.ts,
   useServerSync.ts — conservés dans le dépôt mais non déployés ; l'API NestJS
   les remplace). Notre format de noms reste « domaine.action » : il est gravé
   dans les files hors ligne des appareils du cabinet. */

/**
 * Nom stable de l'opération portant cette fonction : « domaine.action » si
 * l'opération est enregistrée, sinon « fichier.fonction » (format du client).
 */
export function serviceName(fn: AnyService): string | null {
  for (const [key, def] of Object.entries(OPERATIONS)) if (def.fn === fn) return key;
  return serviceModuleName(fn);
}

/**
 * Nom « fichier.fonction » (format du client) — celui attendu par le
 * catalogue des suppressions (removalCatalog), indépendant des clés
 * « domaine.action » du registre OPERATIONS.
 */
export function serviceModuleName(fn: AnyService): string | null {
  for (const [file, mod] of Object.entries(MODULES))
    for (const [name, v] of Object.entries(mod)) if (v === fn) return `${file}.${name}`;
  return null;
}

/** Fonction portée par le nom d'opération — « domaine.action » ou « fichier.fonction » (compatibilité client). */
export function serviceByName(name: string): AnyService | null {
  const fn = OPERATIONS[name]
    ? OPERATIONS[name].fn
    : (MODULES[name.split(".")[0]]?.[name.split(".")[1]] as AnyService | undefined);
  if (typeof fn !== "function") return null;
  // Opérations du catalogue des suppressions : l'exécution directe est
  // soumise au mode choisi par le DG (selon le profil / demande / interdit) —
  // la vérification est refaite ici comme dans /api/ops (removalRefusal).
  if (!Object.values(removalCatalog).some((row) => row[2] === name)) return fn;
  return ((db: DemoDB, ctx: ActionCtx, input: unknown) => {
    const route = removalIntercept(name, input);
    if (route && removalMode(db, ctx.user, route.kind) !== "role") {
      return { ok: false, error: "Suppression directe non autorisée. Consultez les avals du DG." };
    }
    return fn(db, ctx, input as never);
  }) as AnyService;
}

/** Fichiers de services couverts (tout src/lib/services hors core/registry/guard — vérifié par le test de cohérence). */
export const SERVICE_FILES: string[] = Object.keys(MODULES);

/** Clé d'opération valide ? (pour la future API : rejeter toute clé inconnue.) */
export const isOperationKey = (k: string): boolean => Object.prototype.hasOwnProperty.call(OPERATIONS, k);
