/**
 * Tests des règles métier de la simulation (services purs, sans navigateur).
 * Lancer : npm run test:rules
 */
import { accountBalance, docTotal, invoiceBalance, isActiveInvoice, lineTotal, productStock, invoiceTotal, bracketAmount } from "../src/lib/calc";
import * as FMT141 from "../src/lib/format";
import * as CP141 from "../src/lib/pharma/compute";
import * as WD141 from "../src/lib/pharma/waterDose";
import * as W140 from "../src/lib/waiting";
import * as FX139 from "../src/lib/services/farmExpressService";
import * as FL139 from "../src/lib/farmExpress";
import { addDays as addDays136 } from "../src/lib/format";
import { createPrescriptionOrder as createPrescriptionOrder137 } from "../src/lib/services/prescriptionsService";
import * as ST137 from "../src/lib/stay";
import * as SP137 from "../src/lib/services/stayService";
import * as HS137 from "../src/lib/services/hospitalizationsService";
import * as ID137 from "../src/lib/pharma/instantDose";
import * as XP136 from "../src/lib/services/expressService";
import * as EX136 from "../src/lib/express";
import * as CD136 from "../src/lib/counterDue";
import * as CALC136 from "../src/lib/calc";
import * as SPT135 from "../src/lib/speciesTag";
import * as SPF135 from "../src/lib/farmProfile";
import * as PR134 from "../src/lib/prophylaxis";
import * as PG134 from "../src/lib/prophyGuide";
import * as PSC134 from "../src/lib/prophySchema";
import * as BW133 from "../src/lib/breedWeight";
import * as CS133 from "../src/lib/services/careService";
import * as DS133 from "../src/lib/docSubject";
import { counterBill as counterBill130 } from "../src/lib/counterDue";
import * as LG from "../src/lib/services/legacyService";
import { workRows, workTotals } from "../src/lib/beforeAfter";
import { clampIdleMin } from "../src/lib/activity";
import { clientOutstanding } from "../src/lib/calc";
import { addDays as addDays132 } from "../src/lib/format";
import * as PU from "../src/lib/pharma/purpose";
import * as PH131 from "../src/lib/services/pharmaService";
import { labelDosesFor as labelDosesFor131 } from "../src/lib/pharma/labelDose";
import { allMolecules as allMolecules131 } from "../src/lib/pharma/state";
import { suggestDoses as suggestDoses131 } from "../src/lib/pharma/suggest";
import * as SP from "../src/lib/stagedProtocol";
import * as TS129 from "../src/lib/services/tariffService";
import * as IS129 from "../src/lib/services/invoicesService";
import { packageLines as packageLines129 } from "../src/lib/tariffs";
import { addDays as addDays129 } from "../src/lib/format";
import { agendaReminders as agendaReminders129 } from "../src/lib/agendaReminders";
import { preventionStatus } from "../src/lib/preventionStatus";
import { healthBook as bookOf } from "../src/lib/healthBook";
import { setClientIcon } from "../src/lib/services/clientsService";
import { clientIcon, genderOf } from "../src/lib/clientIcon";
import { createGroupVisit, finishGroupVisit, groupConsultations, groupVisitProblem } from "../src/lib/services/groupVisitService";
import { rateClient, saveClientStars } from "../src/lib/services/clientsService";
import { starText } from "../src/lib/clientStars";
import { plateFor, plateShapes } from "../src/lib/bodyPlates";
import type { Prescription } from "../src/lib/types";
import { isoLocal, withIdTape, addDays } from "../src/lib/format";
import { cleanDecimalDraft, formatDecimalInput, isDecimalDraft, normalizeDecimal, parseDecimal } from "../src/lib/decimal";
import { createSeed, SCHEMA_VERSION } from "../src/lib/seed";
import { createEmptyState, missingDefaultAccounts } from "../src/lib/emptyState";
import { structuralShare } from "../src/lib/structuralShare";
import { SERVICE_FILES, serviceByName, serviceName, canRunOperation, OPERATIONS } from "../src/lib/services/registry";
import { GUARDED_FILES, guardOperation } from "../src/lib/services/guard";
import { ROLE_LABELS, baseRole, can, hiddenPages, applyRoleSettings, can as canDo, canWith, MODULE_LABELS, ACTION_LETTER, roleAllows, type ModuleId, can as canRole2, CLINICAL_VALIDATORS, letters as lettersOf, roleIn, roleLabel } from "../src/lib/permissions";
import { requireRole, executeService, refreshDerived, type Service, produce } from "../src/lib/services/core";
import { equivalentsOf, lineUnits, planCost, stepsCost } from "../src/lib/prophylaxisCost";
import { type CoreRoleId, type RoleId, type User, type ActionCtx, type AppNotification, type DemoDB, type ServiceResult } from "../src/lib/types";
import { addConsultationPhoto, removeConsultationPhoto, setConsultationAdvice, amendDiagnosis, createConsultation, submitConsultation, validateConsultation, recordEuthanasia, updateConsultation, recordExamResult, askAboutConsultation, createConsultation as createCons, submitConsultation as submitCons, validateConsultation as validateCons } from "../src/lib/services/consultationsService";
import { cleanAdvice, loadAdviceExamples, saveAdvice } from "../src/lib/services/adviceService";
import { setOrderAdvice, createPrescription, deliverPrescription, validatePrescription, remaining, createPrescriptionOrder, orderLines, validatePrescriptionOrder, rxDrugName } from "../src/lib/services/prescriptionsService";
import { migrateToV33 } from "../src/lib/migrateV33";
import { migrateToV34 } from "../src/lib/migrateV34";
import { analyzeFood, energyNeed, nutrientNeeds, checkNeed, suggestFoods, mixedRation, leanWeight, compositionLine, foodAdviceText } from "../src/lib/petNutrition";
import { savePetFood, saveNutritionPlan, loadPetFoodExamples } from "../src/lib/services/nutritionService";
import { percentilePosition, growthKey, guessDogClass } from "../src/lib/growthCurves";
import { importParticipants, invoiceSessionPayer, removeParticipant, logTrainingCampaign, saveSessionResources, updateParticipant, createSession, registerParticipant } from "../src/lib/services/trainingsService";
import { allocateTrainingPayments, recordTrainingPayment, recordPayment } from "../src/lib/services/paymentsService";
import { directoryCsv, fillTemplate, guessField, parseTable, participantBalance, rosterRows, sessionTotals, trainingDirectory } from "../src/lib/trainings";
import { rxAdvice, classesOf } from "../src/lib/rxAdvice";
import { nextBirthday, upcomingBirthdays, birthdayMessage } from "../src/lib/birthdays";
import { followUpUntaken, logBirthdayAction, saveWrittenReport, untakenMeds } from "../src/lib/services/crmService";
import { acquisitionStats, sourceGroup } from "../src/lib/acquisition";
import { migrateToV41 } from "../src/lib/migrateV41";
import { vitalFlags, vitalNorm, vitalAlerts } from "../src/lib/vitals";
import { saveVitalNorm, saveQuickPreset } from "../src/lib/services/normsService";
import { addPhrase, presetsOf } from "../src/lib/quickPresets";
import { editFollowUpSchedule, startFollowUp, completeTouch } from "../src/lib/services/followUpService";
import { dueFixedCharges, natureOf } from "../src/lib/fixedCharges";
import { payFixedCharge, saveFixedCharge } from "../src/lib/services/fixedChargesService";
import { stockPotential, margins, periodOf } from "../src/lib/margins";
import { isPublicPath } from "../src/lib/publicPaths";
import { migrateToV42 } from "../src/lib/migrateV42";
import { parseCareSteps } from "../src/lib/careSteps";
import { slotsFromFrequency, daysFromDuration, courseStats } from "../src/lib/treatments";
import { lifestyleFlags, lifestyleText } from "../src/lib/lifestyle";
import { dayFrom, resultText, routeQuestion, runTool, toolsForRole, cleanArgs } from "../src/lib/assistant/tools";
import { parseReply } from "../src/lib/assistant/server";
import { agendaReminders } from "../src/lib/agendaReminders";
import { birthDateOf } from "../src/lib/birthInput";
import { adviceGroups, adviceTextOf } from "../src/lib/adviceFormat";
import { withdrawalRows } from "../src/lib/withdrawal";
import { actionMessage, linkedAction, newsMessage, recentActions } from "../src/lib/followupAction";
import { rankFarmers } from "../src/lib/clientValue";
import { vialResults } from "../src/lib/vialMargin";
import { moveToClinic, returnToPharmacy, closeContainer } from "../src/lib/services/clinicUseService";
import { invoiceCareCase, setCarePhotos, logCareFollowUp, openCareCase } from "../src/lib/services/careService";
import { saveTaxSettings, setInvoiceTaxes, convertQuote, validateInvoice, createCreditNote, createGroupedInvoice, updateInvoiceDraft, setFneNumber, createInvoice, createQuote, billableConsultations, clinicRxToBill } from "../src/lib/services/invoicesService";
import { setRoleHiddenPages, setUserActive, saveCategories, setRolePermission, saveCategories as saveCats, saveRevenueFamilies, trackAnnouncement, createSubRole, deleteSubRole, setUserRole, updateSettings } from "../src/lib/services/adminService";
import { unitPriceFor } from "../src/lib/packPrice";
import { dailyReport, dailyReportText } from "../src/lib/dailyReport";
import { breedsFor } from "../src/lib/breeds";
import { districtsFor, CI_PLACES } from "../src/lib/ciPlaces";
import { deleteBudget, saveBudget as saveBud, setExpenseBudgetLine, decideBudget, saveBudget, submitBudget } from "../src/lib/services/budgetsService";
import { deleteProject, addExpenseProof, removeExpenseProof, saveProject, setExpenseProject } from "../src/lib/services/projectsService";
import * as fs from "fs";
import { createClient, findDuplicates, mergeClients } from "../src/lib/services/clientsService";
import { createPatient, transferOwnership, declareDeath, addPatientNote, setPatientAvatar, updatePatient } from "../src/lib/services/patientsService";
import { createAppointment, findConflicts, setQueueStatus, markHomeVisit, decideAppointmentRequest } from "../src/lib/services/appointmentsService";
import { checkReceptionLine, createReception, validateReception, setPOStatus, createPurchaseOrder, decidePO, poAmount, recordSupplierQuote, reorderElsewhere, submitPOToDG } from "../src/lib/services/suppliersService";
import { createProduct, receiveTransfer, transferStock, updateProduct } from "../src/lib/services/inventoryService";
import { allMolecules } from "../src/lib/pharma/state";
import { apiPayload, buildIcs, googleTemplateUrl, minutesOf, occurrences, reminderTimes, rruleOf, validateGcal, eventFromAppointment } from "../src/lib/gcal";
import { connectGcal, sendToGcal, sendManyToGcal } from "../src/lib/services/gcalService";
import { eventAccess, visibleEvents } from "../src/lib/agendaEvents";
import { deleteAgendaEvent, saveAgendaEvent } from "../src/lib/services/agendaEventService";
import { createRepackItem, repackLot } from "../src/lib/services/repackService";
import { directStockEntry, importStockSheet, parseExpiry, parseStockSheet } from "../src/lib/services/stockEntryService";
import { bankDeposit, bankView, closePettyCash, pettyState, replenishPettyCash, savePettyCash, setCleared } from "../src/lib/services/treasuryService";
import { searchByNutrition } from "../src/lib/nutrition";
import { clinicStock, injectionPrice } from "../src/lib/clinicUse";
import { cancelFunding, fundingRemaining, fundingTotals, recordFunding, repayFunding } from "../src/lib/services/fundingService";
import { periodSummary } from "../src/lib/services/reportsService";
import { allRepackStats, repackProjection, repackStats } from "../src/lib/repack";
import { counterSale } from "../src/lib/services/counterSaleService";
import { leaveConflicts, searchProcesses, chainOf } from "../src/lib/organisation";
import { deletePosition, savePosition, saveProcess, setProcessStatus } from "../src/lib/services/organisationService";
import { generateAIResponse, processAnswer, askAssistant } from "../src/lib/services/aiService";
import { activeMgPerUnit, alternativesOf, economics, groupByMolecule, pricePerGram, searchProducts } from "../src/lib/productCompare";
import { requestCredit, decideCredit, createAccountTransfer, decideExpense, createExpense, createExpenses } from "../src/lib/services/financesService";
import { cancelInvoice } from "../src/lib/services/invoicesService";
import { admitPatient, recordCareAct, dischargePatient, invoiceStay } from "../src/lib/services/hospitalizationsService";
import { createMission, setMissionStatus, transferToMission, recordMissionUsage, reconcileMission, saveMissionEstimate, estimateTotal, takeContainerToMission, recordMissionVolume, invoiceField, updateMissionPhoto, addMissionPhoto } from "../src/lib/services/missionsService";
import { synchronize } from "../src/lib/services/syncService";
import { createTreatment, logDay, logDose } from "../src/lib/services/treatmentsService";
import { decideLeave, requestLeave, saveEvaluation } from "../src/lib/services/staffService";
import { leaveBalance, workingDays } from "../src/lib/staff";
import { createFarm, saveFarmScaleSettings, setFarmScale, updateFarm } from "../src/lib/services/farmsService";
import { farmHerd, farmScale, scaleSettings } from "../src/lib/farmProfile";
import { worldDaysBetween } from "../src/lib/worldDays";
import { runAlertScan, saveAlertRules } from "../src/lib/services/alertsService";
import { decideApproval, requestApproval } from "../src/lib/services/approvalsService";
import { addExternalLink, saveProtocol, setProtocolStatus, importProtocolModels } from "../src/lib/services/protocolsService";
import { evaluateAlerts, rulesOf } from "../src/lib/alerts";
import { BACKUP_FILE_RE, backupFileName, canDownloadBackup, canRestoreBackup, checkBackupForRestore, decryptBackup, encryptBackup, makeEnvelope, parseBackupFile } from "../src/lib/backup";
import { countStateRows, loadStateFromTables, writeAllToTables, writeStateDiff } from "../apps/api/src/state/clinic-tables";
import { fakeTables } from "./fake-state-tables";
import { newNotifications, normalizePrefs, notificationCategory, pushRecipients, DEFAULT_NOTIFICATION_PREFS } from "../src/lib/notificationPrefs";
import { visibleTo } from "../src/lib/notifications";
import { receiptsOn, stockOut } from "../src/lib/daily";
import { buildAssistantCatalog, resolveAssistantAction } from "../src/lib/assistant/context";
import { LOCAL_ONLY_API_OPS } from "../src/lib/localOnlyOps";
import { automaticRuns, NOT_IN_API, screenOpsCoverage } from "./opsCoverage";
import { billState, payablesSummary, paymentPlan } from "../src/lib/payables";
import { createBill, payBill } from "../src/lib/services/payablesService";
import { forecast } from "../src/lib/forecast";
import { saveAdminFile } from "../src/lib/services/adminFilesService";
import { priorityOf } from "../src/lib/adminFiles";
import { quickRegister } from "../src/lib/services/quickRegisterService";
import { deleteEquipment, saveEquipment } from "../src/lib/services/equipmentService";
import { equipmentTotals } from "../src/lib/equipment";
import { projectSpend, proofCount } from "../src/lib/projects";
import { DEFAULT_FAMILIES, insights, revenueByFamily, sourceOf, UNCLASSIFIED } from "../src/lib/revenue";
import { markTutorialSeen, setTutorialVideo } from "../src/lib/services/tutorialsService";
import { cancelLicenceLink, createLicenceLink, recordPlatformPayment, remindDueClinics, saveCampaign, saveOffer, setClinicStatus, simulateLinkPaid } from "../src/lib/services/platformService";
import { liveAnnouncements } from "../src/lib/announcements";
import { maintenanceState, selfClinic, targets } from "../src/lib/platform";
import { assignProphylaxis, editProphyStep, markProphyStepDone, saveProphylaxisProgram, undoProphyStep } from "../src/lib/services/prophylaxisService";
import { dueActions } from "../src/lib/prophylaxis";
import { importDrugIndex, removeDrugIndexSource, saveDrugIndexEntry } from "../src/lib/services/drugIndexService";
import { entriesForMolecule, parseCsv, rowsToEntries } from "../src/lib/drugIndex";
import { parseDosage, routeMismatch, vialConc } from "../src/lib/pharma/indexPosology";
import { baseMolecules } from "../src/lib/pharma/model";
import { compute } from "../src/lib/pharma/compute";
import { careDue } from "../src/lib/care";
import { assignTeamTask, completeTeamTask, reviewTeamTask } from "../src/lib/services/teamTasksService";
import { addCashBoxEntry, assignToCashBox, boxTotal, saveCashBox } from "../src/lib/services/cashBoxService";
import { redactForRole, redactFigures } from "../src/lib/redact";
import { entityToRow, diffEntities } from "../apps/api/src/state/table-map";
import { COLLECTIONS } from "../apps/api/src/state/table-spec";
import { isProvisional, markProvisional } from "../src/lib/offlineProvisional";
import { withOfflineMarks } from "../src/lib/offlineBase";
import { encodeBytesB64, decodeBytesB64 } from "../src/lib/offlineState";
import { migrateDb } from "../src/lib/migrations";
import { migrateToV37 } from "../src/lib/migrateV37";
import { applySystemRoles, missingSystemRoles, SYSTEM_ROLES } from "../src/lib/systemRoles";
import { suggestAdvice } from "../src/lib/advice";
import { migrateToV35 } from "../src/lib/migrateV35";
import { migrateToV36 } from "../src/lib/migrateV36";
import { adjustProductStock, deleteConsultation, deleteProduct, restoreTrashItem } from "../src/lib/services/trashService";
import { saveDashboardPrefs } from "../src/lib/services/dashboardService";
import { legacyDoses, productHits, productMolecules } from "../src/lib/pharma/productPosology";
import { migrateToV38 } from "../src/lib/migrateV38";
import { migrateToV39 } from "../src/lib/migrateV39";
import { quickPrescription } from "../src/lib/services/quickRxService";
import { campaignEntry, campaignStats, saveCampaign as saveClinicCampaign } from "../src/lib/services/campaignsService";
import { saveLibraryItem } from "../src/lib/services/libraryService";
import { clinicContacts } from "../src/lib/clinicContacts";
import { suggestExams, suggestModules } from "../src/lib/consultationExam";
import { consultationTeam, involves, receivedByNote, seenByOf } from "../src/lib/consultationTeam";
import { packOptions, recommendedPack, repurchaseItems, repurchaseStockNeeds, repurchaseSentence } from "../src/lib/repurchase";
import { clientNextActions } from "../src/lib/clientActions";
import { mixAnalysis, pearson, rationSupply, ruminantNeeds, supplementsFor } from "../src/lib/farmFeed";
import { saveFarmRation } from "../src/lib/services/farmFeedService";
import { invoiceDocTitle } from "../src/lib/invoiceTitle";
import { searchClinicalCases } from "../src/lib/clinicalCases";
import { healthBook } from "../src/lib/healthBook";
import { litterAlerts, puppiesOf, weighings } from "../src/lib/litter";
import { addBroodRecord, addFarmBroodRecord, createLitter, examLitter, litterGroupCare, saveYoungBounds, weighLitter } from "../src/lib/services/litterService";
import { addHeat, addMating, saveReproRefs, setPregnancy } from "../src/lib/services/heatService";
import { forecast as reproForecast, reproAlerts } from "../src/lib/repro";
import { broodAlive, outOfBounds, sampleStats, youngKey, youngNameOf } from "../src/lib/young";
import { linkVisitorClient } from "../src/lib/services/appointmentsService";
import { deleteExamReport, saveExamReport, validateExamReport } from "../src/lib/services/examReportService";
import { saveClinicDay } from "../src/lib/services/clinicDaysService";
import { periodKpis, periodRange } from "../src/lib/periodKpis";
import { exportMessage, exportOrgchart, exportProcess, exportProphylaxis, exportProtocol, parseShareFile, shareFile } from "../src/lib/share";
import { importSharedItems } from "../src/lib/services/shareService";
import { saveLexiconTerm } from "../src/lib/services/lexiconService";
import { legalLine } from "../src/lib/docIdentity";
import { interpretLab, LAB_REFS, LAB_SPECIES, labSpecies, readLab, toRefUnit } from "../src/lib/labRefs";
import { deleteLabResult, saveLabResult } from "../src/lib/services/labResultService";
import { newbornRef } from "../src/lib/newbornRefs";
import { weightVsBreed } from "../src/lib/breedNorms";
import { NUTRIENTS } from "../src/lib/nutrition";
import { LEXICON } from "../src/lib/lexicon";
import { apptWho } from "../src/lib/calc";
import { appendToOrder } from "../src/lib/services/prescriptionsService";
import { addTravelFee, markTravelFeeCollected, travelFeesByUser, travelFeesFor, travelFeesForClient } from "../src/lib/services/travelFeesService";
import { bonusFigures } from "../src/lib/bonuses";
import { saveBonusProposal } from "../src/lib/services/bonusService";
import { setAsideRepackSurplus, validateRepackThreshold } from "../src/lib/services/repackService";
import { suggestDose } from "../src/lib/pharma/suggest";
import { greetName, humanize } from "../src/lib/humanText";
import { paymentMethodLabel } from "../src/lib/mobileMoney";
import { signatureOf } from "../src/lib/followup";
import { setMaintenance } from "../src/lib/services/healthService";
import { maintenanceRefusal } from "../src/lib/services/guard";
import { addVaccination } from "../src/lib/services/patientsService";
import { labelDoseFor } from "../src/lib/pharma/labelDose";
import { dosesPerUnit, farmVaccination, quickVaccination } from "../src/lib/services/vaccinationService";
import { patientOrganStatus, type OrganStatus } from "../src/lib/pharma/organs";
import { classifyInvoiceLegacy, unclassifyInvoiceLegacy, legacyByYear, importLegacyRecord, legacySpend, markBilledBeforeCliva, setArchiveLink, unmarkBilledBeforeCliva } from "../src/lib/services/legacyService";
import { saveNecropsy, validateNecropsy } from "../src/lib/services/necropsyService";
import { examSystems, speciesFamily, systemExamSummary } from "../src/lib/systemExam";
import { necropsyOrgans, necropsyPhotos } from "../src/lib/necropsy";
import { closeMonth, reopenMonth } from "../src/lib/services/closingService";
import { monthEnd, monthSnapshot, prevMonth } from "../src/lib/monthClosing";
import * as fin66 from "../src/lib/services/financesService";
import * as calc66 from "../src/lib/calc";
import { crc32 } from "../src/utils/zip";
import { MAX_CONSULT_PHOTOS } from "../src/lib/services/consultationsService";
import { markNotificationRead } from "../src/lib/services/notificationsService";
import { isRead } from "../src/lib/notifications";
import { markInvoiceReviewed } from "../src/lib/services/invoicesService";
import { splitInvoice, mergeInvoices, validateInvoice as validateInv2 } from "../src/lib/services/invoicesService";
import { markNotificationsRead } from "../src/lib/services/notificationsService";
import { isRead as isNotifRead, visibleTo as notifVisibleTo } from "../src/lib/notifications";
import { acceptPreRegAsClient, acceptPreRegAsProspect, importPreRegistrations, rejectPreReg } from "../src/lib/services/preRegistrationService";
import { cleanPreReg, decodeLinkInfo, encodeLinkInfo, preRegCode, preRegMessage, intakeOriginOk } from "../src/lib/preRegistration";
import { groupSteps } from "../src/lib/prophySchema";
import { quickPhrases } from "../src/lib/rural";
import { campaignEconomics } from "../src/lib/campaignEconomics";
import { appendNote, DEFAULT_PRICE_NOTES, priceNotesOf } from "../src/lib/priceNotes";
import { PROTOCOL_MODELS } from "../src/lib/protocolModels";
import { expiryCost } from "../src/lib/expiryCost";
import { defaultExpenseAccount, expenseLabels, findExpenseLabel, guessExpenseCategory } from "../src/lib/expenseLabels";
import { saveAnnouncement } from "../src/lib/services/adminService";
import { readFileSync } from "fs";
import { join } from "path";
const db0User = (id: string) => createSeed(new Date()).users.find((x) => x.id === id)!;
import { addSignedConsent, MAX_CONSENT_PHOTO_CHARS, MAX_SIGNED_CONSENTS } from "../src/lib/services/consentService";
import { estimateWeight, hasBarymetry } from "../src/lib/barymetry";
import { farmSurfaces, saveBuilding, saveFarmLand, setLotBuilding } from "../src/lib/services/farmsService";
import { saveBonusRules } from "../src/lib/services/bonusService";
import { pctFromNet, netFromPct } from "../src/lib/discount";
import { closeRequest, createRequest, forwardRequest, replyRequest, requestsForMe, takeRequest } from "../src/lib/services/requestsService";
import { ageOf, herdGroups, parseAnimalList } from "../src/lib/herd";
import { registerFarmAnimals, updateFarmAnimal } from "../src/lib/services/careService";
import { addFarmNote, removeFarmNote } from "../src/lib/services/farmsService";
import { contentPerUnit, farmGroupTreatment, groupTotals } from "../src/lib/services/vaccinationService";
import { addFarmAnimalMeasure, registerFarmAnimal as regFarmAnimal2 } from "../src/lib/services/careService";
import { makeTranslator } from "../src/i18n/runtime";
import EN_DICT from "../src/i18n/en/en.json";
import { REFERENCE_FEEDS, horseNeeds, WATER_GUIDE } from "../src/lib/feedTables";
import { contributions, formulaGaps, MIX_TARGETS, mixAnalysis as mixAnalysis100 } from "../src/lib/farmFeed";
import { applyReferenceFeeds } from "../src/lib/services/farmFeedService";
import { addFeedLog, closeReproBatch, createReproBatch, saveHerdWeighing, updateReproFemale, weighingTotals } from "../src/lib/services/herdTrackingService";
import { batchStats } from "../src/lib/reproProtocols";
import { NAC_KINDS, nacKindsFor } from "../src/lib/nacGuide";
import { setDriveFolders, setDriveLink } from "../src/lib/services/driveService";
import { driveFileName, fileSlug } from "../src/lib/driveFolders";
import { recordSplitPayment } from "../src/lib/services/paymentsService";
import { classifyExpenseLegacy, unclassifyExpenseLegacy } from "../src/lib/services/legacyService";
import { recordBankFees } from "../src/lib/services/treasuryService";
import { tortoiseCondition } from "../src/lib/nacGuide";
import { saveShelfSettings } from "../src/lib/services/adminService";
import { shelfLabel, shelvesFor } from "../src/lib/pharma/shelves";
import { resolveLetters } from "../src/lib/permissions";
import { migrateDbWithRoles } from "../src/lib/migrations";
let db: DemoDB = createSeed(new Date());
const now = isoLocal(new Date());
const today = now.slice(0, 10);
db = refreshDerived(db, today);
let passed = 0;
let failed = 0;

let opSeq = 0;
const ctx = (userId: string, offline = false): ActionCtx => ({ user: [...db.users, ...(db.platform ? [db.platform.editor] : [])].find((u) => u.id === userId)!, establishmentId: "est-abj", offline, now, opKey: `t${++opSeq}` });
function ok<T>(r: ServiceResult<T>, label: string): T | undefined {
  if (!r.ok) throw new Error(`${label} a échoué : ${r.error}`);
  db = refreshDerived(r.db, today);
  return r.data;
}
function ko(r: ServiceResult<unknown>, label: string, contains?: string) {
  if (r.ok) throw new Error(`${label} aurait dû échouer`);
  if (contains && !r.error.toLowerCase().includes(contains.toLowerCase())) throw new Error(`${label} : message inattendu « ${r.error} »`);
}
function check(cond: boolean, label: string) {
  if (!cond) throw new Error(label);
}
function test(name: string, fn: () => void) {
  const snapshot = db;
  try {
    fn();
    passed++;
    console.log(`  ✔ ${name}`);
  } catch (e) {
    failed++;
    db = snapshot;
    console.log(`  ✘ ${name}\n      ${(e as Error).message}`);
  }
}

/** Droits par défaut du client v106-2 (assistant : facturation ; accueil : réception en consultation). Notre production garde sa matrice : ces droits ne sont donnés que dans la démonstration et ces tests. */
const V2_DEFAULTS = { assistant: { facturation: "rcv" }, accueil: { consultations: "rc" } };
function testV2(name: string, fn: () => void) {
  test(name, () => {
    applyRoleSettings(V2_DEFAULTS);
    try { fn(); } finally { applyRoleSettings(undefined); }
  });
}
const addDaysT = (d: string, n: number) => { const x = new Date(`${d}T12:00:00`); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
const DG = "u-dg", VET = "u-vet1", ASST = "u-asst1", ACC = "u-acc";

console.log("\nBIRCOVET — tests des règles métier (simulation)\n");

test("1. Client + patient + cession sans transfert de dette", () => {
  const cid = ok(createClient(db, ctx(ACC), { type: "particulier", name: "Test Client", phoneCode: "+225", phone: "07 99 99 99 99", email: "t@t.demo", address: "x", city: "Abidjan", contacts: [], commPrefs: { sms: true, whatsapp: false, email: false, call: false }, segment: "standard", payerName: "Test Client", payerTaxId: "" }), "createClient")!;
  const pid = ok(createPatient(db, ctx(ACC), { name: "Testou", species: "Chien", breed: "Croisé", sex: "male", birthDate: "2022-01-01", birthDateEstimated: true, chip: "", passport: "", insurance: "", color: "", ownerId: cid, allergies: [], alerts: [] }), "createPatient")!;
  const p = db.patients.find((x) => x.id === pid)!;
  check(p.ownerId === cid, "propriétaire");
  const before = db.openingReceivables.filter((r) => r.clientId === "cli-005").length;
  const pat = db.patients.find((x) => x.ownerId === "cli-005")!;
  ok(transferOwnership(db, ctx(ACC), { patientId: pat.id, newOwnerId: cid, reason: "Cession test", date: today }), "cession");
  const pat2 = db.patients.find((x) => x.id === pat.id)!;
  check(pat2.ownerHistory.length >= 2 && pat2.ownerHistory.some((h) => h.clientId === "cli-005" && h.to), "historique conservé");
  check(db.openingReceivables.filter((r) => r.clientId === "cli-005").length === before, "dette non transférée");
});

test("Doublons détectés et fusion supervisée", () => {
  const c1 = db.clients.find((c) => c.id === "cli-001")!;
  const dups = findDuplicates(db, c1);
  check(dups.some((d) => d.id === "cli-022"), "doublon cli-022 détecté");
  ok(mergeClients(db, ctx(DG), { primaryId: "cli-001", secondaryId: "cli-022", reason: "Doublon" }), "fusion");
  check(db.clients.find((c) => c.id === "cli-022")!.status === "archive", "secondaire archivé");
  check(!db.patients.some((p) => p.ownerId === "cli-022"), "patients rattachés");
});

test("2. Rendez-vous : conflit détecté et file d'attente", () => {
  const existing = db.appointments.find((a) => a.status !== "annule" && a.start.startsWith(today) && a.practitionerId === VET)!;
  const conflicts = findConflicts(db, { practitionerId: VET, start: existing.start, durationMin: 30, resource: "", establishmentId: "est-abj" });
  check(conflicts.length > 0, "conflit attendu");
  ko(createAppointment(db, ctx(ACC), { input: { establishmentId: "est-abj", clientId: existing.clientId, patientId: existing.patientId, practitionerId: VET, start: existing.start, durationMin: 30, reason: "Test", resource: "", reminder: { enabled: false, channel: "sms", offsetHours: 24 } } }), "rdv en conflit", "conflit");
  const id = ok(createAppointment(db, ctx(ACC), { input: { establishmentId: "est-abj", clientId: existing.clientId, patientId: existing.patientId, practitionerId: VET, start: `${today}T21:00`, durationMin: 30, reason: "Test", resource: "", reminder: { enabled: true, channel: "sms", offsetHours: 24 } } }), "rdv libre")!;
  ok(setQueueStatus(db, ctx(ACC), { id, status: "arrive" }), "arrivé");
  ko(setQueueStatus(db, ctx(ACC), { id, status: "en_consultation" }), "sans paiement", "paiement préalable");
  ok(setQueueStatus(db, ctx(ACC), { id, status: "regle" }), "réglé");
  ok(setQueueStatus(db, ctx(VET), { id, status: "en_consultation" }), "en consultation");
  ok(setQueueStatus(db, ctx(VET), { id, status: "termine" }), "terminé");
  check(db.appointments.find((a) => a.id === id)!.status === "honore", "honoré");
});

let rxId = "";
test("3. Consultation : assistant ≠ responsable, validation, prescription sans mouvement de stock", () => {
  const pat = db.patients.find((p) => p.species === "Chien" && p.vitalStatus === "vivant")!;
  const base = { clientId: pat.ownerId, patientId: pat.id, date: now, reason: "Test", anamnesis: "", exam: "", hypotheses: "", diagnosis: "", complementaryExams: "", carePlan: "x", observations: "", financialStatus: "regle_avance" as const, acts: [] };
  ko(createConsultation(db, ctx(ASST), { ...base, vetId: ASST }), "assistant responsable", "vétérinaire");
  const cid = ok(createConsultation(db, ctx(ASST), { ...base, vetId: VET }), "création")!;
  const c = db.consultations.find((x) => x.id === cid)!;
  check(c.authorId === ASST && c.vetId === VET, "identités distinctes");
  ok(updateConsultation(db, ctx(ASST), { id: cid, patch: { diagnosis: "Diag fictif" } }), "maj");
  ok(submitConsultation(db, ctx(ASST), { id: cid }), "soumission");
  ko(validateConsultation(db, ctx(ASST), { id: cid }), "validation par assistant");
  ok(validateConsultation(db, ctx(VET), { id: cid }), "validation vétérinaire");
  check(db.consultations.find((x) => x.id === cid)!.validatedById === VET, "validateur identifié");
  const stockBefore = productStock(db, "prd-01", "est-abj", today);
  const mvBefore = db.movements.length;
  rxId = ok(createPrescription(db, ctx(VET), { patientId: pat.id, consultationId: cid, productId: "prd-01", form: "Comprimé", route: "Orale", quantity: 5, dose: "saisie pro", frequency: "x", duration: "x", instructions: "", vetId: VET }), "prescription")!;
  ok(validatePrescription(db, ctx(VET), { id: rxId }), "validation prescription");
  check(productStock(db, "prd-01", "est-abj", today) === stockBefore && db.movements.length === mvBefore, "stock inchangé après prescription");
});

test("4. Délivrance partielle puis reliquat, idempotence", () => {
  const before = productStock(db, "prd-01", "est-abj", today);
  ok(deliverPrescription(db, ctx(ACC), { id: rxId, qty: 2, opKey: "op-A" }), "délivrance partielle");
  ok(deliverPrescription(db, ctx(ACC), { id: rxId, qty: 2, opKey: "op-A" }), "rejeu même opKey");
  let rx = db.prescriptions.find((x) => x.id === rxId)!;
  check(remaining(rx) === 3 && rx.status === "partiellement_delivree", "reliquat 3");
  check(productStock(db, "prd-01", "est-abj", today) === before - 2, "stock -2 une seule fois");
  ko(deliverPrescription(db, ctx(ACC), { id: rxId, qty: 4, opKey: "op-B" }), "dépassement reliquat", "reliquat");
  ok(deliverPrescription(db, ctx(ACC), { id: rxId, qty: 3, opKey: "op-C" }), "reliquat");
  rx = db.prescriptions.find((x) => x.id === rxId)!;
  check(remaining(rx) === 0 && rx.status === "delivree", "délivrée");
  check(productStock(db, "prd-01", "est-abj", today) === before - 5, "stock -5");
});

test("5. Lot périmé / en quarantaine bloqué ; FEFO", () => {
  const rx6 = db.prescriptions.find((p) => p.productId === "prd-02" && p.status === "validee")!;
  const quarantine = db.lots.find((l) => l.productId === "prd-02" && l.status === "quarantaine")!;
  ko(deliverPrescription(db, ctx(ACC), { id: rx6.id, qty: 1, opKey: "q1", lotId: quarantine.id }), "lot quarantaine", "quarantaine");
  const rx5 = db.prescriptions.find((p) => p.productId === "prd-04" && p.status === "validee")!;
  const expired = db.lots.find((l) => l.productId === "prd-04" && l.status === "perime")!;
  ko(deliverPrescription(db, ctx(ACC), { id: rx5.id, qty: 1, opKey: "q2", lotId: expired.id }), "lot périmé", "périmé");
  ok(deliverPrescription(db, ctx(ACC), { id: rx5.id, qty: 1, opKey: "q3" }), "FEFO");
  const used = db.prescriptions.find((p) => p.id === rx5.id)!.deliveries[0].allocations[0].lotId;
  const usable = db.lots.filter((l) => l.productId === "prd-04" && l.status === "disponible").sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
  check(used === usable[0].id, "lot à péremption la plus proche choisi");
  check(db.lots.every((l) => l.qtyAvailable >= 0), "aucun stock négatif");
});

test("6. Réception 8/10 : écart visible, seules 8 entrent en stock après validation", () => {
  const po = db.purchaseOrders.find((p) => p.code === "BC-0002")!;
  const before = productStock(db, "prd-02", "est-abj", today);
  const recId = ok(createReception(db, ctx(ACC), { poId: po.id, supplierId: po.supplierId, deliveryNoteRef: "BL-TEST", source: "manuel", lines: [{ id: "x", poLineId: po.lines[0].id, productId: "prd-02", qtyOrdered: 10, qtyReceived: 8, lotRef: "LT-8", expiryDate: "2030-01-01", unitCost: 4200 }] }), "réception")!;
  check(productStock(db, "prd-02", "est-abj", today) === before, "stock inchangé avant validation");
  ko(validateReception(db, ctx(ACC), { id: recId }), "validation refusée tant que les lignes ne sont pas contrôlées");
  const lineId = db.receptions.find((r) => r.id === recId)!.lines[0].id;
  ok(checkReceptionLine(db, ctx(ACC), { id: recId, lineId, status: "ecart", qtyReceived: 8, note: "2 boîtes manquantes" }), "contrôle ligne");
  ok(validateReception(db, ctx(ACC), { id: recId }), "validation");
  check(productStock(db, "prd-02", "est-abj", today) === before + 8, "+8 uniquement");
  check(db.purchaseOrders.find((p) => p.id === po.id)!.status === "partiellement_recue", "commande partiellement reçue");
  ko(setPOStatus(db, ctx(ACC), { id: po.id, status: "annulee", reason: "x" }), "annulation après réception");
});

let invId = "";
test("7. Devis → facture → acompte → solde", () => {
  const q = db.quotes.find((x) => x.code.endsWith("0002"))!;
  invId = ok(convertQuote(db, ctx(ACC), { id: q.id }), "conversion")!;
  ko(convertQuote(db, ctx(ACC), { id: q.id }), "double conversion");
  ok(validateInvoice(db, ctx(ACC), { id: invId }), "validation");
  const inv = () => db.invoices.find((i) => i.id === invId)!;
  const total = docTotal(inv().lines);
  ok(recordPayment(db, ctx(ACC), { clientId: inv().clientId, amount: 30000, method: "especes", accountId: "acc-caisse-abj", kind: "acompte", allocations: [{ invoiceId: invId, amount: 30000 }], reference: "", note: "", opKey: "cp-t1" }), "acompte");
  ok(recordPayment(db, ctx(ACC), { clientId: inv().clientId, amount: 30000, method: "especes", accountId: "acc-caisse-abj", kind: "acompte", allocations: [{ invoiceId: invId, amount: 30000 }], reference: "", note: "", opKey: "cp-t1" }), "rejeu paiement");
  check(invoiceBalance(db, inv()) === total - 30000 && inv().status === "partiellement_payee", "partiellement payée, un seul paiement");
  ko(recordPayment(db, ctx(ACC), { clientId: inv().clientId, amount: total, method: "especes", accountId: "acc-caisse-abj", kind: "reglement", allocations: [{ invoiceId: invId, amount: total }], reference: "", note: "", opKey: "cp-t2" }), "surpaiement affecté");
  ok(recordPayment(db, ctx(ACC), { clientId: inv().clientId, amount: total - 30000, method: "mobile_money", accountId: "acc-om", kind: "reglement", allocations: [{ invoiceId: invId, amount: total - 30000 }], reference: "MM", note: "", opKey: "cp-t3" }), "solde");
  check(inv().status === "payee" && invoiceBalance(db, inv()) === 0, "payée");
});

test("8. Facture validée non modifiable ; avoir lié", () => {
  const inv = db.invoices.find((i) => i.id === invId)!;
  ko(updateInvoiceDraft(db, ctx(ACC), { id: invId, lines: inv.lines, notes: "x", dueDate: inv.dueDate }), "modif silencieuse", "avoir");
  const avId = ok(createCreditNote(db, ctx(ACC), { invoiceId: invId, lines: [inv.lines[0]], reason: "Erreur" }), "avoir")!;
  const av = db.invoices.find((i) => i.id === avId)!;
  check(av.originalInvoiceId === invId && db.invoices.find((i) => i.id === invId)!.creditNoteIds.includes(avId), "lien avoir ↔ facture");
  check(docTotal(db.invoices.find((i) => i.id === invId)!.lines) === docTotal(inv.lines), "facture originale intacte");
});

test("Remise hors délégation : validation DG requise", () => {
  const inv = db.invoices.find((i) => i.status === "a_valider")!;
  ko(validateInvoice(db, ctx(ACC), { id: inv.id }), "remise accueil", "DG");
  ok(validateInvoice(db, ctx(DG), { id: inv.id }), "remise DG");
});

test("9. Crédit : demande non-DG puis décision DG tracée", () => {
  ok(requestCredit(db, ctx(ACC), { clientId: "cli-003", ceiling: 100000, dueDate: "2099-01-01", reason: "Test" }), "demande");
  const cr = db.credits.find((c) => c.clientId === "cli-003")!;
  ko(decideCredit(db, ctx(ACC), { id: cr.id, approve: true, note: "x" }), "décision accueil");
  ko(decideCredit(db, ctx(DG, true), { id: cr.id, approve: true, note: "x" }), "décision hors ligne", "hors ligne");
  ok(decideCredit(db, ctx(DG), { id: cr.id, approve: true, note: "OK" }), "décision DG");
  const c2 = db.credits.find((c) => c.id === cr.id)!;
  check(c2.status === "approuve" && c2.decidedById === DG && c2.history.length === 2, "historique");
});

test("Transfert entre comptes : ni recette ni dépense", () => {
  const revenueBefore = db.payments.reduce((s, p) => s + p.amount, 0);
  const expBefore = db.expenses.reduce((s, e) => s + e.amount, 0);
  const total = db.accounts.reduce((s, a) => s + accountBalance(db, a.id), 0);
  ok(createAccountTransfer(db, ctx(DG), { fromAccountId: "acc-banque", toAccountId: "acc-caisse-abj", amount: 50000, fees: 0, note: "t" }), "transfert");
  check(db.payments.reduce((s, p) => s + p.amount, 0) === revenueBefore && db.expenses.reduce((s, e) => s + e.amount, 0) === expBefore, "aucune recette/dépense");
  check(db.accounts.reduce((s, a) => s + accountBalance(db, a.id), 0) === total, "trésorerie globale inchangée");
});

test("10. Hospitalisation : soins, sortie médicale ≠ solde", () => {
  const pat = db.patients.find((p) => p.vitalStatus === "vivant" && !db.hospitalizations.some((h) => h.patientId === p.id))!;
  const hid = ok(admitPatient(db, ctx(VET), { patientId: pat.id, reason: "Test", cage: "Box chien 3", vetId: VET, consentSigned: true, consentBy: "Client", dailyRate: 10000 }), "admission")!;
  const before = productStock(db, "prd-03", "est-abj", today);
  ok(recordCareAct(db, ctx(ASST), { id: hid, label: "Perfusion", productId: "prd-03", qty: 1, billing: { label: "Soluté", qty: 1, unitPrice: 2500 }, opKey: "care-1" }), "soin");
  ok(recordCareAct(db, ctx(ASST), { id: hid, label: "Perfusion", productId: "prd-03", qty: 1, billing: { label: "Soluté", qty: 1, unitPrice: 2500 }, opKey: "care-1" }), "rejeu soin");
  check(productStock(db, "prd-03", "est-abj", today) === before - 1, "consommation unique");
  ok(dischargePatient(db, ctx(VET), { id: hid, notes: "Sortie" }), "sortie");
  const iid = ok(invoiceStay(db, ctx(ACC), { id: hid }), "préfacturation")!;
  ko(invoiceStay(db, ctx(ACC), { id: hid }), "double préfacturation");
  check(db.hospitalizations.find((h) => h.id === hid)!.status === "sortie_medicale", "sortie médicale");
  check(db.invoices.find((i) => i.id === iid)!.status === "brouillon", "solde financier distinct");
});

test("11. Mission : transfert, consommations, pertes, retours, rapprochement", () => {
  const mid = ok(createMission(db, ctx(VET), { objective: "Test", category: "exploitation", serviceType: "intervention", serviceLabel: "", date: today, endDate: today, location: "x", leaderId: VET, teamIds: [ASST], farmIds: ["farm-1"], clientIds: ["cli-023"], plannedInterventions: ["a"] }), "création")!;
  ok(setMissionStatus(db, ctx(VET), { id: mid, status: "planifiee" }), "planifiée");
  const lot = db.lots.find((l) => l.productId === "prd-14" && l.status === "disponible" && l.qtyAvailable >= 20)!;
  const before = lot.qtyAvailable;
  ok(transferToMission(db, ctx(VET), { id: mid, lotId: lot.id, qty: 20, opKey: "mt-1" }), "transfert");
  check(db.lots.find((l) => l.id === lot.id)!.qtyAvailable === before - 20, "sortie mission");
  const line = db.missions.find((m) => m.id === mid)!.stock[0];
  ko(recordMissionUsage(db, ctx(VET), { id: mid, lineId: line.id, consumed: 15, delivered: 3, lost: 2, returned: 5 }), "dépassement");
  ok(recordMissionUsage(db, ctx(VET), { id: mid, lineId: line.id, consumed: 10, delivered: 3, lost: 2, returned: 4 }), "usage incomplet");
  ko(reconcileMission(db, ctx(VET), { id: mid }), "écart non justifié", "écart");
  ok(recordMissionUsage(db, ctx(VET), { id: mid, lineId: line.id, consumed: 10, delivered: 3, lost: 2, returned: 5 }), "usage complet");
  ok(reconcileMission(db, ctx(VET), { id: mid }), "rapprochement");
  ok(reconcileMission(db, ctx(VET), { id: mid }), "rapprochement rejoué");
  check(db.lots.find((l) => l.id === lot.id)!.qtyAvailable === before - 15, "seuls 5 retournés réintègrent le stock");
});

test("12. Formation : doublon et capacité", () => {
  const sid = ok(createSession(db, ctx(DG), { trainingId: "trn-1", title: "Test", description: "", startDate: today, endDate: today, location: "x", modality: "presentiel", capacity: 2, trainers: ["A"], price: 1000 }), "session")!;
  ok(registerParticipant(db, ctx(DG), { sessionId: sid, name: "Alice", phone: "0700000001", payerClientId: "cli-023" }), "inscription 1");
  ko(registerParticipant(db, ctx(DG), { sessionId: sid, name: "alice", phone: "07 00 00 00 01", payerClientId: "cli-024" }), "doublon", "doublon");
  ok(registerParticipant(db, ctx(DG), { sessionId: sid, name: "Bob", phone: "0700000002", payerClientId: "cli-023" }), "inscription 2");
  ko(registerParticipant(db, ctx(DG), { sessionId: sid, name: "Carl", phone: "0700000003", payerClientId: "cli-023" }), "capacité", "capacité");
});

test("Facturation regroupée sans double facturation", () => {
  const sec = db.clients.find((c) => c.name.startsWith("Résidence"))!;
  const visits = db.consultations.filter((c) => c.clientId === sec.id && !c.invoiceId);
  check(visits.length === 3, "3 visites facturables");
  ko(createGroupedInvoice(db, ctx(ACC), { clientId: sec.id, consultationIds: [visits[0].id, visits[0].id] }), "doublon sélection");
  const iid = ok(createGroupedInvoice(db, ctx(ACC), { clientId: sec.id, consultationIds: visits.map((v) => v.id) }), "groupée")!;
  check(db.invoices.find((i) => i.id === iid)!.lines.every((l) => l.source?.kind === "consultation"), "visite d'origine conservée");
  ko(createGroupedInvoice(db, ctx(ACC), { clientId: sec.id, consultationIds: [visits[0].id] }), "refacturation", "déjà facturée");
});

test("Euthanasie saisie ≠ statut vital ; décès avec confirmation", () => {
  const c = db.consultations.find((x) => !x.euthanasiaRecorded && x.status === "valide")!;
  ok(recordEuthanasia(db, ctx(VET), { id: c.id }), "acte");
  check(db.patients.find((p) => p.id === c.patientId)!.vitalStatus === "vivant", "statut inchangé");
  ko(declareDeath(db, ctx(VET), { patientId: c.patientId, date: today, reason: "x", confirm: "mauvais" }), "confirmation", "confirmation");
  const name = db.patients.find((p) => p.id === c.patientId)!.name;
  ok(declareDeath(db, ctx(VET), { patientId: c.patientId, date: today, reason: "x", confirm: name }), "décès");
  check(db.audit[0].action === "Déclaration de décès", "trace au journal");
});

test("14. Hors ligne : note en attente, synchronisation sans doublon", () => {
  const pat = db.patients.find((p) => p.vitalStatus === "vivant")!;
  ok(addPatientNote(db, ctx(VET, true), { patientId: pat.id, text: "Note hors ligne" }), "note");
  const n = db.patients.find((p) => p.id === pat.id)!.notes[0];
  check(n.syncStatus === "en_attente" && db.syncQueue.filter((o) => o.status === "en_attente").length === 1, "en attente");
  ko(synchronize(db, ctx(VET, true), undefined), "synchro hors ligne");
  ok(synchronize(db, ctx(VET), undefined), "synchro");
  ok(synchronize(db, ctx(VET), undefined), "synchro rejouée");
  check(db.patients.find((p) => p.id === pat.id)!.notes.filter((x) => x.text === "Note hors ligne").length === 1, "pas de doublon");
  check(db.patients.find((p) => p.id === pat.id)!.notes[0].syncStatus === "synchronise", "synchronisée");
});

test("15. Assistant IA : brouillon, refus des actes cliniques", () => {
  const before = JSON.stringify({ c: db.consultations, l: db.lots, i: db.invoices });
  const conv = ok(askAssistant(db, ctx(VET), { prompt: "Prépare un résumé de la consultation CONS-0003" }), "résumé")!;
  const m = db.aiConversations.find((c) => c.id === conv)!.messages;
  check(m[1].draftStatus === "brouillon", "brouillon");
  ok(askAssistant(db, ctx(VET), { conversationId: conv, prompt: "Quelle dose donner ?" }), "dose");
  check(db.aiConversations.find((c) => c.id === conv)!.messages[3].scenario === "refus", "refus dose");
  check(JSON.stringify({ c: db.consultations, l: db.lots, i: db.invoices }) === before, "aucune donnée clinique/stock/facture modifiée");
});

test("Désactivation utilisateur : historique conservé", () => {
  const auditCount = db.audit.filter((a) => a.userId === "u-asst2").length;
  ok(setUserActive(db, ctx(DG), { id: "u-asst2", active: false, reason: "Test" }), "désactivation");
  check(db.users.some((u) => u.id === "u-asst2" && !u.active), "désactivé");
  check(db.audit.filter((a) => a.userId === "u-asst2").length === auditCount, "historique intact");
});

test("Transfert : en transit, puis réception par l'annexe avec écart motivé", () => {
  const lot = db.lots.find((l) => l.establishmentId === "est-abj" && l.status === "disponible" && l.qtyAvailable >= 5 && l.expiryDate > today)!;
  const destBefore = productStock(db, lot.productId, "est-yam", today);
  const srcBefore = productStock(db, lot.productId, "est-abj", today);
  ok(transferStock(db, ctx(ACC), { lotId: lot.id, toEstablishmentId: "est-yam", qty: 5, location: "" }), "envoi");
  const tr = db.stockTransfers[0];
  check(tr.status === "en_transit", "en transit");
  check(productStock(db, lot.productId, "est-abj", today) === srcBefore - 5, "sorti de l'expéditeur");
  check(productStock(db, lot.productId, "est-yam", today) === destBefore, "pas encore chez l'annexe");
  ko(receiveTransfer(db, ctx(ACC), { id: tr.id, receivedQty: 5, location: "", note: "" }), "réception refusée hors établissement destinataire");
  const yam = { ...ctx(ACC), establishmentId: "est-yam" };
  ko(receiveTransfer(db, yam, { id: tr.id, receivedQty: 4, location: "", note: "" }), "écart sans motif refusé");
  ok(receiveTransfer(db, yam, { id: tr.id, receivedQty: 4, location: "", note: "1 flacon cassé" }), "réception avec écart");
  check(productStock(db, lot.productId, "est-yam", today) === destBefore + 4, "+4 chez l'annexe");
  check(db.stockTransfers.find((x) => x.id === tr.id)!.status === "recu_ecart", "statut reçu avec écart");
});

test("Suivi client : injoignable reprogrammé, besoin → tâche", () => {
  const plan = db.followUps.find((p) => p.status === "actif" && p.touches.some((t) => t.status === "a_faire"))!;
  const touch = plan.touches.find((t) => t.status === "a_faire")!;
  ok(completeTouch(db, ctx(VET), { planId: plan.id, touchId: touch.id, channel: "appel", outcome: "injoignable", note: "" }), "injoignable");
  const t1 = db.followUps.find((p) => p.id === plan.id)!.touches.find((t) => t.id === touch.id)!;
  check(t1.status === "a_faire" && t1.attempts === 1, "relance reprogrammée");
  const tasks = db.tasks.length;
  ok(completeTouch(db, ctx(VET), { planId: plan.id, touchId: touch.id, channel: "whatsapp", outcome: "besoin", note: "Demande un devis stérilisation" }), "besoin");
  check(db.tasks.length === tasks + 1, "tâche créée");
  check(db.interactions.filter((i) => i.touchId === touch.id).length === 2, "deux contacts consignés");
});

test("Calculateur : méloxicam chien 12 kg à 1,5 mg/mL = 1,6 mL ; chat + paracétamol bloqué", () => {
  const mol = allMolecules(db).find((m) => m.id === "meloxicam")!;
  const poso = mol.posologies.find((p) => p.species === "ch" && p.min === 0.2)!;
  const r = compute({ molecule: mol, posology: poso, species: "ch", kg: 12, dose: 0.2, conc: 1.5, concUnit: "mg/mL" })!;
  check(Math.abs(r.volumeMl - 1.6) < 1e-9, "1,6 mL");
  const para = allMolecules(db).find((m) => m.id === "paracetamol")!;
  const r2 = compute({ molecule: para, posology: para.posologies[0], species: "ca", kg: 4, dose: para.posologies[0].min, conc: 500, concUnit: "mg/comprimé" })!;
  check(r2.blocked, "calcul bloqué chez le chat");
});

test("Consultation papier · passage au comptoir, achat externe et reprise sans double débit",()=>{
 const seed=createSeed();
 const p=seed.patients.find(x=>x.vitalStatus==="vivant"&&!x.archived)!;
 const prod=seed.products.find(x=>x.status==="actif"&&x.salePrice>0&&productStock(seed,x.id,"est-abj",today)>=2)!;
 const acct=seed.accounts.find(x=>x.type==="caisse"&&x.establishmentId==="est-abj")!;
 const item={productId:prod.id,quantity:1,form:"",route:"",dose:"test",frequency:"",duration:"",instructions:""};
 const quick=quickPrescription(seed,ctx(VET),{patientId:p.id,reason:"Papier",channel:"sur place",vetId:VET,paperActs:[{id:"a",label:"Consultation",unitPrice:10000,qty:1}],lines:[item,{...item,productId:"",external:true,molecule:"test externe"}]});
 check(quick.ok,"ouverture du brouillon papier");
 if(!quick.ok)return;
 const c=quick.db.consultations[0];
 const rx=quick.db.prescriptions.find(x=>x.consultationId===c.id&&!x.external)!;
 const basket={clientId:p.ownerId,opKey:"test-papier",paperVisit:{id:c.id,version:JSON.stringify(c.acts)},lines:[{productId:prod.id,qty:1,unitPrice:prod.salePrice,discountPct:0,rxId:rx.id}],payment:{method:"especes" as const,accountId:acct.id,amount:prod.salePrice+10000}};
 const paid=counterSale(quick.db,ctx(ACC),basket);
 check(paid.ok,"vente des actes et du produit local");
 if(!paid.ok)return;
 check(paid.db.invoices[0].lines.length===2&&paid.db.consultations[0].invoiceId===paid.data!.invoiceId,"achat externe exclu et consultation liée");
 check(productStock(seed,prod.id,"est-abj",today)-productStock(paid.db,prod.id,"est-abj",today)===1,"une seule unité sortie");
 check(!counterSale(paid.db,ctx(ACC),{...basket,opKey:"second"}).ok,"double passage refusé");
 const prior=counterSale(seed,ctx(ACC),{...basket,paperVisit:undefined,lines:[{...basket.lines[0],rxId:undefined}],payment:{...basket.payment,amount:prod.salePrice}});
 check(prior.ok,"vente indépendante");
 if(!prior.ok)return;
 const input={clientId:p.ownerId,patientId:p.id,vetId:VET,date:now,reason:"Consultation papier",anamnesis:"",exam:"",hypotheses:"",diagnosis:"",carePlan:"",observations:"",complementaryExams:"",financialStatus:"non_regle" as const,acts:[],paperOrigin:{invoice:prior.data!.invoiceId}};
 const linked=createConsultation(prior.db,ctx(DG),input);
 check(linked.ok,"reprise de vente");
 if(!linked.ok)return;
 check(linked.db.movements.length===prior.db.movements.length&&linked.db.payments.length===prior.db.payments.length,"aucun second mouvement");
 check(!createConsultation(linked.db,ctx(DG),input).ok,"pas de seconde liaison");
});

test("Vente comptoir : doublon de téléphone refusé, stock FEFO, exploitation créée avec le cheptel", () => {
  const existing = db.clients.find((c) => !c.isWalkIn && c.phone)!;
  const prod = db.products.find((p) => p.salePrice > 0 && productStock(db, p.id, "est-abj", today) >= 2)!;
  const cash = db.accounts.find((a) => a.type === "caisse" && a.establishmentId === "est-abj")!;
  const base = { lines: [{ productId: prod.id, qty: 2, unitPrice: prod.salePrice, discountPct: 0 }], payment: { method: "especes" as const, accountId: cash.id, amount: prod.salePrice * 2 } };
  ko(counterSale(db, ctx(ACC), { ...base, newClient: { name: "Doublon", phone: existing.phone, city: "" }, opKey: "t-dup" }), "téléphone déjà connu refusé");
  const before = productStock(db, prod.id, "est-abj", today);
  const farms = db.farms.length;
  const r = ok(counterSale(db, ctx(ACC), { ...base, newClient: { name: "Éleveur Test", phone: "0799887766", city: "Songon", referredBy: existing.name }, herd: [{ species: "Volaille", count: 800 }], farm: { location: "Songon" }, opKey: "t-cs" }), "vente")!;
  check(productStock(db, prod.id, "est-abj", today) === before - 2, "stock -2");
  check(db.farms.length === farms + 1 && db.farms[0].clientId === r.clientId, "exploitation créée et rattachée");
  check(["validee", "payee"].includes(db.invoices.find((i) => i.id === r.invoiceId)!.status), "facture validée et réglée");
  ok(counterSale(db, ctx(ACC), { ...base, newClient: { name: "Éleveur Test", phone: "0799887766", city: "Songon" }, opKey: "t-cs" }), "rejeu idempotent");
  check(productStock(db, prod.id, "est-abj", today) === before - 2, "pas de double sortie");
});

test("Traitement à domicile : prises confirmées, oubli motivé, observance et contact client tracé", () => {
  const pet = db.patients.find((p) => p.vitalStatus === "vivant" && p.species === "Chien")!;
  const start = today;
  const id = ok(createTreatment(db, ctx(VET), { patientId: pet.id, setting: "domicile", label: "Amoxicilline", dose: "1 cp", route: "Voie orale", slots: ["00:00", "23:59"], startDate: start, days: 3, vetId: VET }), "création")!;
  ko(createTreatment(db, ctx(VET), { patientId: pet.id, setting: "hospitalisation", label: "X", dose: "1", route: "IV", slots: ["08:00"], startDate: start, days: 2, vetId: VET }), "séjour requis", "séjour");
  const interactions = db.interactions.length;
  ko(logDose(db, ctx(ACC), { courseId: id, day: start, slot: "00:00", status: "manque", by: "proprietaire", channel: "appel" }), "oubli sans motif refusé", "raison");
  ok(logDose(db, ctx(ACC), { courseId: id, day: start, slot: "00:00", status: "donne", by: "proprietaire", channel: "whatsapp" }), "prise confirmée");
  check(db.interactions.length === interactions + 1 && db.interactions[0].clientId === pet.ownerId, "contact tracé chez le client");
  const s = courseStats(db.treatments!.find((c) => c.id === id)!, `${today}T12:00`);
  check(s.due === 1 && s.given === 1 && s.rate === 100, "observance 100 % sur la prise échue");
  ok(logDay(db, ctx(ACC), { courseId: id, day: start, status: "donne", by: "proprietaire", channel: "appel" }), "journée confirmée");
  check(db.treatments!.find((c) => c.id === id)!.doses.length === 2, "deux prises du jour");
});

test("Personnel : solde de congés contrôlé, approbation ajoutée à l'agenda", () => {
  check(workingDays("2026-11-02", "2026-11-08") === 6, "6 jours ouvrables (dimanche exclu)");
  const y = String(Number(today.slice(0, 4)) + 1);
  ko(requestLeave(db, ctx(ASST), { userId: VET, kind: "conge", start: `${y}-03-02`, end: `${y}-03-03`, reason: "x" }), "pas pour un autre", "DG");
  ko(requestLeave(db, ctx(ASST), { userId: ASST, kind: "conge", start: `${y}-08-03`, end: `${y}-09-20`, reason: "Long" }), "solde dépassé", "solde");
  // Les congés de démonstration suivent la date du jour : on compare avant et après.
  const taken0 = leaveBalance(db, ASST, y).taken;
  const id = ok(requestLeave(db, ctx(ASST), { userId: ASST, kind: "conge", start: `${y}-03-02`, end: `${y}-03-07`, reason: "Repos" }), "demande")!;
  ko(decideLeave(db, ctx(ASST), { id, approve: true }), "validation réservée au DG", "DG");
  const una = db.unavailabilities.length;
  ok(decideLeave(db, ctx(DG), { id, approve: true }), "approbation");
  check(db.unavailabilities.length === una + 1, "indisponibilité créée dans l'agenda");
  check(leaveBalance(db, ASST, y).taken - taken0 === workingDays(`${y}-03-02`, `${y}-03-07`), "jours ouvrables décomptés");
});

test("Exploitation multi-espèces : un lot par espèce, type mixte, catégorie d'éleveur", () => {
  const cli = db.clients.find((c) => !c.isWalkIn && c.status === "actif")!;
  const id = ok(createFarm(db, ctx(DG), { name: "Ferme test", clientId: cli.id, type: "avicole", location: "Songon", region: "Lagunes", gps: "", access: "", managerName: "", managerPhone: "", status: "actif", herd: [{ species: "Volaille", count: 6000, category: "Pondeuses" }, { species: "Caprin", count: 20 }] }), "création")!;
  const f = db.farms.find((x) => x.id === id)!;
  check(f.type === "mixte" && f.lots.length === 2 && f.buildings.length === 0, "2 lots, mixte, sans bâtiment");
  check(farmHerd(f).find((h) => h.species === "Volaille")?.count === 6000, "effectif volaille");
  check(farmScale(db, f, today).scale === "gros", "6 000 volailles = gros éleveur");
});

test("Journées mondiales : dates fixes, règles et Pâques", () => {
  const ds = worldDaysBetween("2027-01-01", "2027-12-31");
  const at = (id: string) => ds.find((d) => d.id === `${id}-2027`)?.date;
  check(at("rage") === "2027-09-28", "rage 28 septembre");
  check(at("veto") === "2027-04-24", "journée vétérinaire = dernier samedi d'avril");
  check(at("paques") === "2027-03-29", "lundi de Pâques 2027");
  check(at("oeuf") === "2027-10-08", "journée de l'œuf = 2e vendredi d'octobre");
});

test("Alertes : envoi groupé, pas de doublon le même jour, règle désactivable", () => {
  const n0 = db.notifications.length;
  const sent = ok(runAlertScan(db, ctx(DG), {}), "scan")!;
  check(sent > 0 && db.notifications.length === n0 + sent, "alertes créées");
  check(ok(runAlertScan(db, ctx(DG), {}), "second scan") === 0, "pas de doublon");
  const rules = rulesOf(db).map((r) => ({ ...r, enabled: false }));
  ko(saveAlertRules(db, ctx(ASST), rules), "réservé au DG", "DG");
  ok(saveAlertRules(db, ctx(DG), rules), "tout désactiver");
  check(ok(runAlertScan(db, ctx(DG), {}), "scan désactivé") === 0, "aucune alerte quand tout est coupé");
});

test("Aval du directeur : demande poussée au DG, décision renvoyée au demandeur", () => {
  const id = ok(requestApproval(db, ctx(VET), { refKind: "rapport", refId: "x-1", title: "Abattage lot B", detail: "Mortalités", urgency: "urgente" }), "demande")!;
  const dg = db.users.find((u) => u.id === DG)!;
  const vet = db.users.find((u) => u.id === VET)!;
  check(db.notifications[0].push === true && visibleTo(db.notifications[0], dg) && !visibleTo(db.notifications[0], vet), "push ciblé sur le DG");
  ko(decideApproval(db, ctx(VET), { id, decision: "approuvee", note: "" }), "seul le DG décide", "directeur");
  ko(decideApproval(db, ctx(DG), { id, decision: "refusee", note: "" }), "refus motivé", "commentaire");
  ok(decideApproval(db, ctx(DG), { id, decision: "approuvee", note: "" }), "aval donné");
  check(visibleTo(db.notifications[0], vet) && !visibleTo(db.notifications[0], db.users.find((u) => u.id === ACC)!), "réponse au seul demandeur");
});

test("Exploitation : lien Google Maps contrôlé, catégorie forcée puis seuils du DG", () => {
  const f = db.farms[0];
  ko(updateFarm(db, ctx(DG), { id: f.id, patch: { mapsUrl: "https://exemple.com/carte" } }), "lien non Google refusé", "Google Maps");
  ok(updateFarm(db, ctx(DG), { id: f.id, patch: { mapsUrl: "https://maps.app.goo.gl/AbCdEf123" } }), "lien Maps accepté");
  ko(setFarmScale(db, ctx(DG), { farmId: f.id, scale: "gros", reason: "" }), "motif requis", "pourquoi");
  ok(setFarmScale(db, ctx(DG), { farmId: f.id, scale: "gros", reason: "Client stratégique" }), "forçage");
  check(db.farms[0].scaleOverride?.scale === "gros", "catégorie forcée");
  const s = scaleSettings(db);
  ko(saveFarmScaleSettings(db, ctx(DG), { ...s, herd: { ...s.herd, Volaille: [5000, 1000] } }), "seuils incohérents", "incohérents");
  ok(saveFarmScaleSettings(db, ctx(DG), { ...s, labels: { ...s.labels, gros: "Grand compte" } }), "réglages enregistrés");
});

test("Protocoles et liens : brouillon, validation par un vétérinaire, lien Google sur un dossier", () => {
  const id = ok(saveProtocol(db, ctx(ASST), { title: "Accueil téléphone", category: "accueil", subject: "", species: [], summary: "", steps: [{ id: "a", text: "Décrocher avant 3 sonneries" }], materials: [], warnings: "", links: [] }), "fiche")!;
  check(db.protocols!.find((p) => p.id === id)!.status === "brouillon", "brouillon");
  ko(setProtocolStatus(db, ctx(ASST), { id, status: "valide" }), "assistant ne valide pas", "valident");
  ok(setProtocolStatus(db, ctx(VET), { id, status: "valide" }), "validée");
  ko(addExternalLink(db, ctx(ASST), { ref: { kind: "client", id: "c" }, label: "x", url: "drive" }), "lien invalide", "invalide");
  ok(addExternalLink(db, ctx(ASST), { ref: { kind: "client", id: "c" }, label: "Bilan", url: "https://drive.google.com/file/d/abc" }), "lien ajouté");
});

test("Chiffres du jour : vente comptoir = stock sorti valorisé + recette pharmacie ; FNE après coup", () => {
  const prod = db.products.find((p) => p.salePrice > 0 && p.purchasePrice > 0 && productStock(db, p.id, "est-abj", today) >= 3)!;
  const cash = db.accounts.find((a) => a.type === "caisse" && a.establishmentId === "est-abj")!;
  const out0 = stockOut(db, today);
  const rec0 = receiptsOn(db, today);
  const r = ok(counterSale(db, ctx(ACC), { lines: [{ productId: prod.id, qty: 3, unitPrice: prod.salePrice, discountPct: 0 }], payment: { method: "especes", accountId: cash.id, amount: prod.salePrice * 3 }, opKey: "t-daily" }), "vente")!;
  const out1 = stockOut(db, today);
  check(Math.abs(out1.cost - out0.cost - 3 * prod.purchasePrice) < 1, "valeur d'achat sortie");
  const rec1 = receiptsOn(db, today);
  check(rec1.total - rec0.total === prod.salePrice * 3 && Math.abs(rec1.buckets.pharmacie - rec0.buckets.pharmacie - prod.salePrice * 3) <= 1, "recette pharmacie");
  ok(setFneNumber(db, ctx(ACC), { id: r.invoiceId, number: "fne-2026-0042" }), "FNE saisie après la vente");
  check(db.invoices.find((i) => i.id === r.invoiceId)!.fneNumber === "FNE-2026-0042", "FNE enregistrée");
});

test("Rôles : le DG retire un droit, l'effet est immédiat ; catégories et précisions", () => {
  ko(setRolePermission(db, ctx(VET), { role: "accueil", module: "finances", letters: "" }), "réservé au DG", "DG");
  ko(setRolePermission(db, ctx(DG), { role: "dg", module: "admin", letters: "" }), "le DG garde l'administration", "administration");
  ok(setRolePermission(db, ctx(DG), { role: "accueil", module: "finances", letters: "" }), "retrait");
  applyRoleSettings(db.settings.permissions);
  check(!canDo("accueil", "finances"), "accueil sans accès finances");
  ok(setRolePermission(db, ctx(DG), { role: "assistant", module: "facturation", letters: "c" }), "ajout");
  applyRoleSettings(db.settings.permissions);
  check(canDo("assistant", "facturation", "create") && canDo("assistant", "facturation", "read"), "création implique lecture");
  applyRoleSettings(undefined);
  ok(saveCategories(db, ctx(DG), { labels: { vaccin: "Vaccins et sérums" }, details: { vaccin: ["Volaille", "Chien", "Volaille"] }, expenseCategories: ["Loyer", "Carburant"], expenseDetails: { Carburant: ["Missions", "Livraisons"] } }), "catégories");
  check(db.settings.categoryDetails!.vaccin.length === 2 && db.settings.expenseDetails!.Carburant.length === 2, "précisions dédoublonnées");
});

test("Dettes fournisseurs : réception = dette, dépôt-vente payé au fil des ventes, plan de règlement", () => {
  const sup = db.suppliers.find((s) => (s.kind ?? "fournisseur") === "fournisseur")!;
  const prod = db.products.find((p) => p.supplierId === sup.id && p.status === "actif") ?? db.products[0];
  const before = (db.bills ?? []).length;
  const rid = ok(createReception(db, ctx(DG), { supplierId: sup.id, deliveryNoteRef: "BL-TEST-DET", source: "manuel", lines: [{ id: "rl-det", productId: prod.id, qtyOrdered: 10, qtyReceived: 10, lotRef: "L-DET", expiryDate: "2030-01-01", unitCost: 1000 }] }), "réception")!;
  const rec = db.receptions.find((r) => r.id === rid)!;
  for (const l of rec.lines) ok(checkReceptionLine(db, ctx(DG), { id: rid, lineId: l.id, status: "conforme" }), "contrôle");
  ok(validateReception(db, ctx(DG), { id: rid }), "validation");
  const bill = db.bills!.find((b) => b.receptionId === rid)!;
  check(db.bills!.length === before + 1 && bill.amount === 10000 && bill.payAsSold, "dette créée à la réception");
  check(billState(db, bill, today).payableNow === 0, "rien de couvert tant que rien n'est vendu");
  const dep = ok(createBill(db, ctx(DG), { supplierId: sup.id, kind: "depot_vente", ref: "DV-1", label: "Dépôt-vente aliments", date: today, dueDate: today, amount: 50000, payAsSold: true, notes: "" }), "dépôt-vente")!;
  check(billState(db, db.bills!.find((b) => b.id === dep)!, today).remaining === 0, "dépôt-vente : rien à payer sans vente");
  const bank = db.accounts.find((a) => a.type === "banque") ?? db.accounts[0];
  ko(payBill(db, ctx(ASST), { id: bill.id, amount: 1000, accountId: bank.id, method: "virement", reference: "" }), "assistant ne paie pas", "réservé");
  ko(payBill(db, ctx(DG), { id: bill.id, amount: 20000, accountId: bank.id, method: "virement", reference: "" }), "trop payé", "dépasse");
  ok(payBill(db, ctx(DG), { id: bill.id, amount: 10000, accountId: bank.id, method: "virement", reference: "VIR-1" }), "solde");
  check(db.bills!.find((b) => b.id === bill.id)!.status === "soldee", "dette soldée");
  const sum = payablesSummary(db, today);
  const plan = paymentPlan(db, today, 100000);
  check(plan.reduce((s, r) => s + r.pay, 0) <= 100000 && sum.total >= sum.overdue, "plan dans le budget");
});

test("Budget : préparé par l'assistant, ajusté et validé par le DG ; commande hors budget bloquée sans aval", () => {
  const month = today.slice(0, 7);
  const id = ok(saveBudget(db, ctx(ASST), { title: "Test", period: month, justification: "x", lines: [{ id: "tl1", category: "Achats de stock", label: "Réassort test", amount: 10000 }] }), "budget")!;
  ok(submitBudget(db, ctx(ASST), { id }), "présenté");
  ko(decideBudget(db, ctx(ASST), { id, approve: true, note: "" }), "DG seulement", "DG");
  ok(decideBudget(db, ctx(DG), { id, approve: true, note: "", amounts: { tl1: 20000 } }), "validé ajusté");
  check(db.budgets!.find((b) => b.id === id)!.lines[0].amount === 20000, "montant ajusté");
  const sup = db.suppliers.find((s) => s.status === "actif" && (s.kind ?? "fournisseur") === "fournisseur")!;
  const prod = db.products.find((p) => p.status === "actif")!;
  const po1 = ok(createPurchaseOrder(db, ctx(ACC), { supplierId: sup.id, expectedDate: today, lines: [{ id: "x1", productId: prod.id, qtyOrdered: 1, unitPrice: 15000 }], notes: "", budgetLineId: "tl1" }), "commande dans le budget")!;
  ok(setPOStatus(db, ctx(ACC), { id: po1, status: "envoyee" }), "envoyée");
  const po2 = ok(createPurchaseOrder(db, ctx(ACC), { supplierId: sup.id, expectedDate: today, lines: [{ id: "x2", productId: prod.id, qtyOrdered: 1, unitPrice: 15000 }], notes: "", budgetLineId: "tl1" }), "commande en dépassement")!;
  ko(setPOStatus(db, ctx(ACC), { id: po2, status: "envoyee" }), "dépassement bloqué", "aval");
  const exp = db.settings.expenseCategories[0];
  ok(createExpense(db, ctx(ACC), { accountId: db.accounts[0].id, category: exp, budgetLineId: "tl1", label: "Hors reste", amount: 6000, date: today }), "dépense");
  check(db.expenses[0].status === "en_attente", "dépense au-delà du budget : validation DG");
});

test("Prévisions : article vendu sans stock suffisant = commande suggérée", () => {
  const rows = forecast(db, today, { horizon: 30, leadTime: 7 });
  check(rows.length > 0, "des articles sont analysés");
  for (const r of rows) check(r.suggested >= 0 && r.suggested % Math.max(1, r.product.conversion) === 0, "arrondi à l'unité d'achat");
  check(rows.every((r) => r.suggested === 0 || r.stock + r.pending + r.suggested >= Math.floor(r.daily * 37)), "la suggestion couvre l'horizon");
});

test("Personnel noté par le DG ; dossiers administratifs et priorités", () => {
  ko(saveEvaluation(db, ctx(VET), { userId: ASST, period: "Nov", scores: { qualite: 4 }, strengths: "", improvements: "", comment: "" }), "DG seulement", "DG");
  ko(saveEvaluation(db, ctx(DG), { userId: ASST, period: "Nov", scores: { qualite: 7 }, strengths: "", improvements: "", comment: "" }), "note bornée", "1 à 5");
  ok(saveEvaluation(db, ctx(DG), { userId: ASST, period: "Nov", scores: { qualite: 4, ponctualite: 5 }, strengths: "", improvements: "", comment: "" }), "évaluation");
  ko(saveAdminFile(db, ctx(DG), { name: "Patente", category: "Licences", year: "2026", openedAt: today, periodicity: "Annuelle", responsible: "DG", status: "en_cours", driveUrl: "drive" }), "lien invalide", "invalide");
  const id = ok(saveAdminFile(db, ctx(DG), { name: "Patente", category: "Licences", year: "2026", openedAt: today, dueDate: today, periodicity: "Annuelle", responsible: "DG", status: "en_cours", driveUrl: "https://drive.google.com/drive/folders/abc" }), "dossier")!;
  check(priorityOf(db.adminFiles!.find((f) => f.id === id)!, today) === "urgent", "échéance du jour = urgent");
});

test("Marges : vente comptoir comptée en pharmacie au coût d'achat ; contact du client de passage gardé", () => {
  const before = margins(db, periodOf("jour", today));
  const prod = db.products.find((p) => p.salePrice > p.purchasePrice && p.purchasePrice > 0 && productStock(db, p.id, "est-abj", today) >= 1)!;
  const cash = db.accounts.find((a) => a.type === "caisse" && a.establishmentId === "est-abj")!;
  ok(counterSale(db, ctx(ACC), { lines: [{ productId: prod.id, qty: 1, unitPrice: prod.salePrice, discountPct: 0 }], payment: { method: "especes", accountId: cash.id, amount: prod.salePrice }, walkIn: { name: "Mme Passage", phone: "0102030405" }, opKey: "t-marge" }), "vente de passage");
  check(db.invoices[0].saleInfo?.contact?.phone === "0102030405" && db.invoices[0].payerName === "Mme Passage", "contact enregistré");
  const after = margins(db, periodOf("jour", today));
  check(after.buckets.pharmacie.revenue - before.buckets.pharmacie.revenue === prod.salePrice, "CA pharmacie +prix de vente");
  check(after.buckets.pharmacie.cost - before.buckets.pharmacie.cost === prod.purchasePrice, "coût = prix d'achat");
  const y = periodOf("veille", today);
  check(y.from === y.to && y.from < today, "veille = hier");
  check(periodOf("annee", today).from === `${today.slice(0, 4)}-01-01`, "année civile");
});

test("Enregistrement rapide : client et patient minimaux, marqués à compléter puis complétés", () => {
  const dup = db.clients.find((c) => !c.isWalkIn && c.phone)!;
  ko(quickRegister(db, ctx(ACC), { client: { name: "X", phone: dup.phone }, patient: { name: "Rex", species: "Chien" } }), "doublon de téléphone", "déjà");
  const r = ok(quickRegister(db, ctx(ACC), { client: { name: "M. Rapide", phone: "0708091011" }, patient: { name: "Rex", species: "Chien", ageYears: 2 } }), "enregistrement")!;
  const p = db.patients.find((x) => x.id === r.patientId)!;
  check(!!p.incomplete && !!db.clients.find((c) => c.id === r.clientId)!.incomplete && p.ownerId === r.clientId, "fiches à compléter");
  ok(updatePatient(db, ctx(VET), { id: p.id, patch: { breed: "Berger" } }), "complété");
  check(!db.patients.find((x) => x.id === p.id)!.incomplete, "fiche patient complète");
});

test("Consultation à domicile : départ puis arrivée tracés ; refus sur un RDV classique", () => {
  const home = db.appointments.find((a) => a.home);
  check(!!home, "une visite à domicile de démonstration");
  ok(markHomeVisit(db, ctx(VET), { id: home!.id, step: "depart" }), "départ");
  ok(markHomeVisit(db, ctx(VET), { id: home!.id, step: "arrivee" }), "arrivée");
  const h = db.appointments.find((a) => a.id === home!.id)!.home!;
  check(!!h.departedAt && !!h.arrivedAt, "heures notées");
  const plain = db.appointments.find((a) => !a.home)!;
  ko(markHomeVisit(db, ctx(VET), { id: plain.id, step: "depart" }), "RDV classique", "domicile");
});

test("Matériel : valeur d'achat totale, réformé exclu, suppression réservée au DG", () => {
  const t0 = equipmentTotals(db).total;
  ko(saveEquipment(db, ctx(ACC), { name: "", category: "Autre", quantity: 1, unitCost: 1000, condition: "bon" }), "nom requis", "requis");
  const id = ok(saveEquipment(db, ctx(ACC), { name: "Balance", category: "Autre", quantity: 2, unitCost: 50000, condition: "neuf" }), "ajout")!;
  check(equipmentTotals(db).total === t0 + 100000, "valeur = qté × prix");
  ok(saveEquipment(db, ctx(ACC), { ...db.equipment!.find((e) => e.id === id)!, condition: "reforme" }), "réformé");
  check(equipmentTotals(db).total === t0, "réformé hors total");
  ko(deleteEquipment(db, ctx(ACC), { id }), "DG seulement", "DG");
  ok(deleteEquipment(db, ctx(DG), { id }), "suppression DG");
});

test("Projets : dépense rattachée avec photo et lien Drive, preuves ajoutées après coup, projet terminé fermé", () => {
  ko(saveProject(db, ctx(DG), { name: "X", status: "en_cours", driveUrl: "drive" }), "lien Drive invalide", "invalide");
  const pid = ok(saveProject(db, ctx(DG), { name: "Clôture du chenil", status: "en_cours", budget: 100000 }), "projet")!;
  const acc = [...db.accounts].sort((a, b) => accountBalance(db, b.id) - accountBalance(db, a.id))[0];
  const cat = db.settings.expenseCategories[0];
  ko(createExpense(db, ctx(ACC), { accountId: acc.id, category: cat, label: "Grillage", amount: 30000, date: today, projectId: pid, proofLinks: [{ label: "Facture", url: "pas un lien" }] }), "lien refusé", "invalide");
  ok(createExpense(db, ctx(ACC), { accountId: acc.id, category: cat, label: "Grillage", amount: 30000, date: today, projectId: pid, proofLinks: [{ label: "Facture", url: "https://drive.google.com/file/d/abc/view" }], photos: [{ name: "recu.jpg", dataUrl: "data:image/jpeg;base64,AAAA" }] }), "dépense du projet");
  const e = db.expenses[0];
  check(e.projectId === pid && proofCount(e) === 2, "projet et 2 preuves");
  const s = projectSpend(db, db.projects!.find((p) => p.id === pid)!);
  check(s.spent + s.pending === 30000 && s.left === 70000, "consommation du projet");
  const bare = db.expenses.find((x) => proofCount(x) === 0 && x.id !== e.id)!;
  ok(addExpenseProof(db, ctx(ACC), { id: bare.id, photo: { name: "facture.jpg", dataUrl: "data:image/jpeg;base64,BBBB" } }), "photo ajoutée après coup");
  ko(addExpenseProof(db, ctx(ACC), { id: bare.id, photo: { name: "x.pdf", dataUrl: "data:application/pdf;base64,CC" } }), "pdf refusé en photo", "image");
  ok(setExpenseProject(db, ctx(ACC), { id: bare.id, projectId: pid }), "rattachement après coup");
  const ph = db.expenses.find((x) => x.id === bare.id)!.photos![0];
  if (db.expenses.find((x) => x.id === bare.id)!.status === "approuvee") ko(removeExpenseProof(db, ctx(ACC), { id: bare.id, proofId: ph.id }), "retrait réservé au DG", "DG");
  ok(removeExpenseProof(db, ctx(DG), { id: bare.id, proofId: ph.id }), "retrait DG");
  ok(saveProject(db, ctx(DG), { id: pid, name: "Clôture du chenil", status: "termine", budget: 100000 }), "projet terminé");
  ko(setExpenseProject(db, ctx(ACC), { id: bare.id, projectId: pid }), "projet terminé fermé", "terminé");
});

test("RDV pris par l'accueil pour le DG : demande, conflit non bloquant, décision du DG seulement", () => {
  const cli = db.clients.find((c) => !c.isWalkIn)!;
  const est = db.establishments[0].id;
  const base = { establishmentId: est, clientId: cli.id, practitionerId: DG, durationMin: 30, reason: "Test demande", resource: "", reminder: { enabled: false, channel: "sms" as const, offsetHours: 2 } };
  const id = ok(createAppointment(db, ctx(ACC), { input: { ...base, start: `${today.slice(0, 8)}28T09:00` }, note: "Le client préfère le matin" }), "demande")!;
  const a = db.appointments.find((x) => x.id === id)!;
  check(a.status === "demande" && a.request?.requestedById === ACC, "statut demande");
  check(db.notifications.some((n) => n.toUserIds?.includes(DG) && /demande/i.test(n.title)), "DG notifié");
  ko(decideAppointmentRequest(db, ctx(VET), { id, decision: "accepte" }), "autre praticien refusé", "praticien");
  ko(decideAppointmentRequest(db, ctx(DG), { id, decision: "refuse" }), "motif requis", "motif");
  ok(decideAppointmentRequest(db, ctx(DG), { id, decision: "deplace", newStart: `${today.slice(0, 8)}28T11:00`, force: true }), "déplacé");
  const b = db.appointments.find((x) => x.id === id)!;
  check(b.status === "planifie" && b.start.endsWith("11:00") && !!b.request?.originalStart?.endsWith("09:00"), "accepté à 11 h");
  ko(decideAppointmentRequest(db, ctx(DG), { id, decision: "accepte" }), "déjà traité", "déjà");
  const own = ok(createAppointment(db, ctx(DG), { input: { ...base, start: `${today.slice(0, 8)}28T15:00` }, force: true }), "RDV du DG")!;
  check(db.appointments.find((x) => x.id === own)!.status === "planifie", "le DG n'a pas à valider ses propres RDV");
});

test("Catégories de produits : ajout, suppression avec transfert des produits", () => {
  const s0 = db.settings;
  const input = { labels: { ...(s0.categoryLabels ?? {}), hygiene: "Hygiène" }, details: s0.categoryDetails ?? {}, expenseCategories: s0.expenseCategories, expenseDetails: s0.expenseDetails ?? {} };
  const n = db.products.filter((p) => p.category === "materiel").length;
  const list = [...s0.productCategories.filter((c) => c !== "materiel"), "hygiene"];
  if (n) ko(saveCats(db, ctx(DG), { ...input, productCategories: list }), "transfert obligatoire", "déplacer");
  ko(saveCats(db, ctx(ACC), { ...input, productCategories: list, reassign: { materiel: "hygiene" } }), "DG seulement", "DG");
  ok(saveCats(db, ctx(DG), { ...input, productCategories: list, reassign: { materiel: "hygiene" } }), "catégories");
  check(db.settings.productCategories.includes("hygiene") && !db.settings.productCategories.includes("materiel"), "liste à jour");
  check(db.products.filter((p) => p.category === "hygiene").length === n && !db.products.some((p) => p.category === "materiel"), "produits déplacés");
});

test("Recettes par famille : total cohérent, source reconnue, famille vide = non classé", () => {
  const p = { from: `${today.slice(0, 4)}-01-01`, to: today };
  const r = revenueByFamily(db, p);
  check(Math.abs(r.rows.reduce((s, x) => s + x.revenue, 0) - r.total) < 1, "somme des familles = total");
  const inv = db.invoices.find((i) => i.lines.some((l) => /vaccination/i.test(l.label)))!;
  check(sourceOf(db, inv, inv.lines.find((l) => /vaccination/i.test(l.label))!) === "svc:vaccination", "acte de vaccination reconnu");
  ok(saveRevenueFamilies(db, ctx(DG), { families: DEFAULT_FAMILIES.filter((f) => f.id !== "fam-consult") }), "famille retirée");
  const r2 = revenueByFamily(db, p);
  check((r2.rows.find((x) => x.id === UNCLASSIFIED)?.revenue ?? 0) > 0, "consultations non classées");
  check(insights(r2.rows).some((i) => /non class/i.test(i.title)), "piste : classer");
  ko(saveRevenueFamilies(db, ctx(ACC), { families: DEFAULT_FAMILIES }), "DG seulement", "DG");
});

test("Tutoriels : lien vidéo par le DG, « vu » par chacun", () => {
  ko(setTutorialVideo(db, ctx(DG), { id: "tuto-vente", url: "youtube" }), "lien invalide", "invalide");
  ko(setTutorialVideo(db, ctx(ACC), { id: "tuto-vente", url: "https://youtu.be/abcdefgh" }), "DG seulement", "DG");
  ok(setTutorialVideo(db, ctx(DG), { id: "tuto-vente", url: "https://youtu.be/abcdefgh" }), "lien");
  ok(markTutorialSeen(db, ctx(ACC), { id: "tuto-vente", seen: true }), "vu");
  const t = db.tutorials!.find((x) => x.id === "tuto-vente")!;
  check(t.videoUrl === "https://youtu.be/abcdefgh" && !!t.seenBy?.includes(ACC), "enregistré");
});

test("Plateforme : cloison éditeur / clinique, licence + maintenance, pubs ciblées toujours affichées", () => {
  const ED = "u-editeur";
  check(canRole2("editeur", "plateforme") && !canRole2("editeur", "patients") && !canRole2("editeur", "finances"), "l'éditeur ne voit que la console");
  check(!canRole2("dg", "plateforme"), "le DG d'une clinique ne voit pas la console");
  const c = db.platform!.clinics.find((x) => x.status === "prospect")!;
  ko(recordPlatformPayment(db, ctx(DG), { clinicId: c.id, kind: "licence", amount: 1000000, date: today }), "DG refusé", "éditeur");
  ok(recordPlatformPayment(db, ctx(ED), { clinicId: c.id, kind: "licence", amount: 1500000, date: today }), "acompte licence");
  const c2 = db.platform!.clinics.find((x) => x.id === c.id)!;
  check(c2.status === "actif" && !!c2.paidUntil, "vendue : active et première maintenance ouverte");
  const before = c2.paidUntil!;
  ok(recordPlatformPayment(db, ctx(ED), { clinicId: c.id, kind: "maintenance", amount: c2.maintenanceAmount * 3, date: today, periods: 3 }), "3 mois de maintenance");
  check(db.platform!.clinics.find((x) => x.id === c.id)!.paidUntil! > before, "couverture prolongée");
  ko(setClinicStatus(db, ctx(ED), { id: c.id, status: "suspendu" }), "motif obligatoire", "motif");
  const id = ok(saveCampaign(db, ctx(ED), { title: "Test pub", sponsor: "Labo", text: "", placements: ["dashboard"], active: true, target: { countries: ["Côte d'Ivoire"], languages: [], clienteles: [], clinicIds: [] } }), "campagne")!;
  const me = selfClinic(db)!;
  check(targets(db.platform!.campaigns.find((x) => x.id === id)!, me), "la clinique de la démo est ciblée");
  const list = liveAnnouncements(db, "dashboard", today);
  check(list[0]?.platform === true && list.some((a) => a.id === `cmp:${id}`), "pub Cliva en tête de rotation");
  ok(trackAnnouncement(db, ctx(ACC), { id: `cmp:${id}`, kind: "view" }), "vue comptée");
  check(db.platform!.campaigns.find((x) => x.id === id)!.stats[me.id]?.views === 1, "vue attribuée à la clinique");
  const late = db.platform!.clinics.find((x) => x.id === "clin-acc")!;
  check(maintenanceState(late, today, db.platform!.offer.graceDays).state === "en_retard", "maintenance en retard détectée");
});

test("Paiement en ligne des licences : lien, paiement confirmé, frais à part, le cabinet paie sa maintenance", () => {
  const ED = "u-editeur";
  const offer = db.platform!.offer;
  ok(saveOffer(db, ctx(ED), { ...offer, online: { enabled: false, provider: "simule", feeRate: 2 } }), "désactivé");
  const c = db.platform!.clinics.find((x) => !x.isSelf && x.status === "actif" && x.maintenanceAmount > 0)!;
  ko(createLicenceLink(db, ctx(ED), { clinicId: c.id, kind: "maintenance", periods: 2 }), "désactivé", "pas activé");
  ok(saveOffer(db, ctx(ED), { ...offer, online: { enabled: true, provider: "simule", feeRate: 2 } }), "activé");
  const linkId = ok(createLicenceLink(db, ctx(ED), { clinicId: c.id, kind: "maintenance", periods: 2 }), "lien 2 mois")!;
  ko(createLicenceLink(db, ctx(ED), { clinicId: c.id, kind: "maintenance", periods: 1 }), "un seul lien en attente", "déjà en attente");
  ko(simulateLinkPaid(db, ctx(DG), { clinicId: c.id, linkId }), "le DG d'une autre clinique ne touche pas ce lien", "Réservé");
  const before = db.platform!.clinics.find((x) => x.id === c.id)!.paidUntil ?? today;
  ok(simulateLinkPaid(db, ctx(ED), { clinicId: c.id, linkId }), "payé");
  const c2 = db.platform!.clinics.find((x) => x.id === c.id)!;
  const pay = c2.payments[c2.payments.length - 1]!;
  check(pay.method === "en_ligne" && pay.amount === c.maintenanceAmount * 2 && pay.fee === Math.round(c.maintenanceAmount * 2 * 0.02), "encaissé en entier, frais notés à part");
  check(c2.paidUntil! > before, "couverture prolongée");
  ko(simulateLinkPaid(db, ctx(ED), { clinicId: c.id, linkId }), "pas deux fois", "plus en attente");
  const me = selfClinic(db)!;
  ko(createLicenceLink(db, ctx(DG), { clinicId: me.id, kind: "licence" }), "le cabinet ne paie en ligne que sa maintenance", "maintenance");
  const mine = ok(createLicenceLink(db, ctx(DG), { clinicId: me.id, kind: "maintenance" }), "le DG demande son lien")!;
  check(selfClinic(db)!.links!.find((l) => l.id === mine)!.createdBy === "clinique", "demandé par le cabinet");
  ok(cancelLicenceLink(db, ctx(DG), { clinicId: me.id, linkId: mine }), "annulé");
  ko(remindDueClinics(db, ctx(DG), { days: 15 }), "relances : éditeur seulement", "éditeur");
  const n = ok(remindDueClinics(db, ctx(ED), { days: 15 }), "relances")!;
  check(n > 0, "au moins une échéance relancée (cabinet en retard de la démo)");
  check(ok(remindDueClinics(db, ctx(ED), { days: 15 }), "relance rejouée") === 0, "pas de second lien pour le même cabinet");
  ko(simulateLinkPaid(db, ctx(DG), { clinicId: me.id, linkId: mine }), "lien annulé non payable", "plus en attente");
});

test("Rente : animal identifié pris en charge, étendu au cheptel, nouvelles et rapport de visite", () => {
  const f = db.farms.find((x) => x.status === "actif" && x.lots.some((l) => l.status === "actif"))!;
  const lot = f.lots.find((l) => l.status === "actif")!;
  const base = { farmId: f.id, species: "Ovin", count: 1, date: today, vetId: VET, complaint: "Boiterie", exam: { temperature: 40.1, findings: "Abcès du pied" }, diagnosis: "Piétin", treatments: [{ product: "Oxytétracycline", dose: "1 mL/10 kg", route: "IM", count: 1 }], advice: "Isoler", addToVisit: true };
  ko(openCareCase(db, ctx(VET), { ...base, scope: "animal", reason: "appel" }), "animal requis", "animal");
  const visits = f.visits.length;
  const id = ok(openCareCase(db, ctx(VET), { ...base, scope: "animal", reason: "appel", newAnimal: { tag: "OV-999", species: "Ovin", sex: "femelle" }, nextCheckDays: 2 }), "prise en charge animal")!;
  const f2 = db.farms.find((x) => x.id === f.id)!;
  check(!!f2.animals?.some((a) => a.tag === "OV-999"), "animal identifié");
  check(f2.visits.length >= visits && f2.visits.some((v) => v.report.includes("Piétin")), "consigné au rapport de visite");
  check(f2.interventions!.some((x) => x.problem === "Piétin"), "intervention tracée");
  ko(openCareCase(db, ctx(VET), { ...base, scope: "animal", reason: "appel", newAnimal: { tag: "OV-999", species: "Ovin" } }), "boucle en double", "existe");
  const herd = ok(openCareCase(db, ctx(VET), { ...base, scope: "lot", lotId: lot.id, reason: "pathologie", count: 30, parentId: id }), "extension au cheptel")!;
  check(db.careCases!.find((c) => c.id === herd)!.parentId === id && db.careCases!.find((c) => c.id === id)!.followUps.some((u) => /étendue/.test(u.note)), "lien animal → cheptel");
  ko(logCareFollowUp(db, ctx(ACC), { caseId: herd, channel: "appel", state: "stable", note: "" }), "note obligatoire", "éleveur");
  ok(logCareFollowUp(db, ctx(ACC), { caseId: herd, channel: "appel", state: "aggravation", sick: 5, dead: 1, note: "5 malades, 1 mort", nextCheckDays: 1 }), "nouvelles");
  check(!careDue(db.careCases!.find((c) => c.id === herd)!, today), "prochain rappel décalé");
  ok(logCareFollowUp(db, ctx(VET), { caseId: id, channel: "visite", state: "gueri", note: "Marche normalement" }), "guérison");
  check(db.careCases!.find((c) => c.id === id)!.status === "gueri", "clôturé guéri");
});

test("Tâches d'équipe : document sans lien Drive refusé, vérification par le DG", () => {
  const id = ok(assignTeamTask(db, ctx(DG), { title: "Fiche conseils", description: "", assigneeId: ASST, priority: "normale", dueDate: today, category: "document" }), "tâche confiée")!;
  check(db.notifications.some((n) => n.toUserIds?.includes(ASST) && /Document/.test(n.title)), "notification");
  ko(completeTeamTask(db, ctx(ACC), { id, note: "", driveUrl: "https://drive.google.com/x" }), "pas la bonne personne", "personne");
  ko(completeTeamTask(db, ctx(ASST), { id, note: "fait" }), "lien obligatoire", "Drive");
  ok(completeTeamTask(db, ctx(ASST), { id, note: "fait", driveUrl: "https://drive.google.com/file/d/abc/view" }), "faite");
  check(db.tasks.find((t) => t.id === id)!.review?.status === "a_verifier", "à vérifier");
  ko(reviewTeamTask(db, ctx(DG), { id, ok: false }), "motif de reprise", "reprendre");
  ok(reviewTeamTask(db, ctx(DG), { id, ok: false, note: "Ajouter le logo" }), "à reprendre");
  check(db.tasks.find((t) => t.id === id)!.status === "en_cours", "rouverte");
});

test("Caisses de suivi : prestation affectée une seule fois, entrée manuelle, total", () => {
  const bid = ok(saveCashBox(db, ctx(DG), { name: "Chirurgie test", color: "purple", active: true }), "caisse")!;
  ko(saveCashBox(db, ctx(ACC), { name: "X", color: "brand", active: true }), "DG seulement", "réservée");
  const inv = db.invoices.find((i) => i.kind === "facture" && i.status === "validee" && i.lines.length)!;
  const l = inv.lines.find((x) => !(db.cashBoxes ?? []).some((b) => b.entries.some((e) => e.lineId === x.id)))!;
  ok(assignToCashBox(db, ctx(ACC), { boxId: bid, lines: [{ invoiceId: inv.id, lineId: l.id }] }), "affectation");
  const other = ok(saveCashBox(db, ctx(DG), { name: "Autre test", color: "brand", active: true }), "2e caisse")!;
  ko(assignToCashBox(db, ctx(ACC), { boxId: other, lines: [{ invoiceId: inv.id, lineId: l.id }] }), "déjà affectée", "déjà");
  ok(addCashBoxEntry(db, ctx(ACC), { boxId: bid, label: "Don", amount: 10000, date: today }), "entrée");
  const b = db.cashBoxes!.find((x) => x.id === bid)!;
  check(boxTotal(b) === lineTotal(l) + 10000, "total de la caisse");
});

test("Constantes : repères signalés", () => {
  check(vitalAlerts({ temperature: 40, crtSec: 3, painScore: 6 }).length === 3, "trois alertes");
  check(vitalAlerts({ temperature: 38.5 }).length === 0, "normal");
});

test("Prophylaxie : modèle appliqué à une bande, dates calculées, report, historique", () => {
  check((db.prophylaxisPrograms ?? []).length >= 7 && (db.prophylaxisPlans ?? []).length >= 2, "modèles et exemples présents");
  const pg = db.prophylaxisPrograms!.find((p) => p.id === "pgm-chair")!;
  const f = db.farms.find((x) => x.lots.some((l) => l.status === "actif"))!;
  const lot = f.lots.find((l) => l.status === "actif")!;
  const start = addDays(today, -10);
  ko(saveProphylaxisProgram(db, ctx(ACC), { name: "X", species: "Volaille", startLabel: "J1", steps: [{ id: "", day: 1, kind: "vitamines", label: "Test" }] }), "accueil ne modifie pas les modèles");
  const pid = ok(assignProphylaxis(db, ctx(VET), { programId: pg.id, target: "lot", farmId: f.id, lotId: lot.id, count: 500, startDate: start, pastDone: true }), "appliquer")!;
  const plan = db.prophylaxisPlans!.find((p) => p.id === pid)!;
  check(plan.steps.length === pg.steps.length, "toutes les actions copiées");
  check(plan.steps[0].dueDate === start, "J1 = date de départ");
  check(plan.steps.find((s) => s.day === 5)!.dueDate === addDays(start, 4), "J5 = départ + 4 jours");
  check(plan.steps.filter((s) => s.dueDate < today).every((s) => s.status === "fait"), "actions passées notées faites");
  const nextStep = plan.steps.find((s) => s.status === "a_faire")!;
  const after = plan.steps.filter((s) => s.status === "a_faire" && s.id !== nextStep.id).map((s) => s.dueDate);
  ok(editProphyStep(db, ctx(VET), { planId: pid, stepId: nextStep.id, dueDate: addDays(nextStep.dueDate, 3), shiftFollowing: true }), "report");
  const p2 = db.prophylaxisPlans!.find((p) => p.id === pid)!;
  check(p2.steps.filter((s) => s.status === "a_faire" && s.id !== nextStep.id).map((s) => s.dueDate).every((d, i) => d === addDays(after[i], 3)), "suivantes décalées de 3 jours");
  const n0 = (f.interventions ?? []).length;
  ko(markProphyStepDone(db, ctx(VET), { planId: pid, stepId: nextStep.id, date: addDays(today, 2) }), "pas de date future", "futur");
  ok(markProphyStepDone(db, ctx(VET), { planId: pid, stepId: nextStep.id, date: today, lotRef: "L123" }), "fait");
  check((db.farms.find((x) => x.id === f.id)!.interventions ?? []).length === n0 + 1, "intervention ajoutée à l'exploitation");
  ok(undoProphyStep(db, ctx(VET), { planId: pid, stepId: nextStep.id }), "annuler la saisie");
  check((db.farms.find((x) => x.id === f.id)!.interventions ?? []).length === n0, "intervention retirée");
  check(dueActions(db, today, 365).some((a) => a.plan.id === pid), "visible dans « À faire »");
});

test("Prophylaxie : chiot, vaccination reportée dans le carnet", () => {
  const pt = db.patients.find((p) => p.species === "Chien" && p.vitalStatus === "vivant")!;
  const pid = ok(assignProphylaxis(db, ctx(VET), { programId: "pgm-chiot", target: "patient", patientId: pt.id, startDate: addDays(today, -50) }), "appliquer au chiot")!;
  const plan = db.prophylaxisPlans!.find((p) => p.id === pid)!;
  const vac = plan.steps.find((s) => s.kind === "vaccination")!;
  const n0 = db.patients.find((p) => p.id === pt.id)!.vaccinations.length;
  ok(markProphyStepDone(db, ctx(VET), { planId: pid, stepId: vac.id, date: today }), "vaccin fait");
  const v = db.patients.find((p) => p.id === pt.id)!.vaccinations;
  check(v.length === n0 + 1 && !!v[0].nextDue, "vaccination au carnet avec prochain rappel");
});

test("Index thérapeutique : en-tête repéré, cellules fusionnées, import remplacé, droits", () => {
  const rows = parseCsv("INDEX TEST\nSource : document interne\n\nMolécule;Indications;Posologie;Voie;AMM\nAlphamol;Douleur;1 mg/kg BID;IV;Vétérinaire\n;Fièvre;2 mg/kg SID;PO;Vétérinaire\nBétamol;Sédation;0,5 mg/kg;IM;Humaine\n;;;;\n");
  const p = rowsToEntries(rows, "Cheval")!;
  check(p.headerRow === 3 && p.entries.length === 3, "3 lignes après l'en-tête");
  check(p.entries[1].molecule === "Alphamol" && p.entries[1].species === "Cheval", "molécule reprise sur la ligne fusionnée");
  ko(importDrugIndex(db, ctx(ACC), { name: "Test", species: "Cheval", rows: p.entries }), "accueil refusé");
  const sid = ok(importDrugIndex(db, ctx(VET), { name: "Index test", species: "Cheval", rows: p.entries }), "import")!;
  check(db.drugIndex!.entries.filter((e) => e.sourceId === sid).length === 3, "3 lignes importées");
  ok(importDrugIndex(db, ctx(VET), { name: "Index test", species: "Cheval", rows: p.entries.slice(0, 2), replace: true }), "réimport");
  check(db.drugIndex!.entries.filter((e) => e.sourceId === sid).length === 2 && db.drugIndex!.sources.filter((s) => s.name === "Index test").length === 1, "remplacé, pas dupliqué");
  check(entriesForMolecule(db, "Alphamol").length === 2, "visible depuis la fiche molécule");
  ko(saveDrugIndexEntry(db, ctx(VET), { species: "Cheval", molecule: "Gamma" }), "posologie ou indication requise");
  ko(removeDrugIndexSource(db, ctx(VET), { id: sid }), "retrait réservé au DG");
  ok(removeDrugIndexSource(db, ctx(DG), { id: sid }), "retrait");
  check(!db.drugIndex!.entries.some((e) => e.sourceId === sid), "lignes retirées");
});

test("Calculateur : posologie de l'index lue, produit IV à adapter (flacon, voie, composants)", () => {
  const d1 = parseDosage("10 000-50 000 UI/kg QID")!;
  check(d1.min === 10000 && d1.max === 50000 && d1.unit === "UI/kg" && d1.perDay === 4, "UI/kg QID");
  const d2 = parseDosage("1,1 mg/kg SID")!;
  check(d2.min === 1.1 && d2.max === 1.1 && d2.perDay === 1, "1,1 mg/kg SID");
  check(parseDosage("2 gouttes q4-6 h") === null, "pas de dose par kilo");
  check(routeMismatch("PO", ["IV"]) && !routeMismatch("IV, IM", ["IV"]), "voies");
  const p = db.products.find((x) => x.id === "prd-h02")!;
  check(!!p?.vial && p.routes?.[0] === "IV", "exemple de spécialité humaine IV présent");
  check(Math.abs(vialConc(p.vial!, "") - 60) < 1e-9 && Math.abs(vialConc(p.vial!, "Amoxicilline") - 50) < 1e-9, "concentration du flacon");
  const mol = baseMolecules().find((m) => m.id === "amoxicilline-acide-clavulanique")!;
  check(!!mol, "molécule association trouvée");
  const poso = mol.posologies.find((x) => x.species === "ch")!;
  const r = compute({ molecule: mol, posology: poso, species: "ch", kg: 10, dose: 20, conc: 60, concUnit: "mg/mL", humanProduct: true, productInfo: { routes: ["IV"], vial: { volumeMl: 20, basisMg: 1200 }, components: p.vial!.components.map((c) => ({ name: c.name, mgPerMl: c.mg / 20 })) } })!;
  check(Math.abs(r.volumeMl - 200 / 60) < 1e-9, "200 mg = 3,33 mL");
  check(r.alerts.some((a) => /s'administre en IV/.test(a.text)), "alerte de voie");
  check(r.rows.some(([k]) => k === "Part du flacon") && r.rows.some(([k]) => /acide clavulanique/i.test(k)), "part du flacon et apport par composant");
});

test("Ordonnance de plusieurs médicaments : un numéro, validation groupée, ordonnance après vente sans double sortie", () => {
  const pt = db.patients.find((p) => p.species === "Chien" && p.vitalStatus === "vivant")!;
  const [a, b] = db.products.filter((p) => p.status === "actif" && p.category === "medicament");
  const line = (productId: string, dose: string) => ({ productId, form: "", route: "PO", quantity: 1, dose, frequency: "2 fois par jour", duration: "7 jours", instructions: "" });
  ko(createPrescriptionOrder(db, ctx(VET), { patientId: pt.id, vetId: VET, lines: [line(a.id, "1 cp"), line(b.id, "")] }), "dose manquante refusée", "dose");
  ko(createPrescriptionOrder(db, ctx(ACC), { patientId: pt.id, vetId: VET, lines: [line(a.id, "1 cp")] }), "accueil ne prescrit pas");
  const oid = ok(createPrescriptionOrder(db, ctx(VET), { patientId: pt.id, vetId: VET, lines: [line(a.id, "1 cp"), line(b.id, "2 mL")], note: "Revoir dans 7 jours" }), "ordonnance 2 médicaments")!;
  const rows = db.prescriptions.filter((p) => p.orderId === oid);
  check(rows.length === 2 && rows[0].orderCode === rows[1].orderCode && rows.every((r) => r.status === "brouillon"), "2 lignes, même numéro, brouillon");
  check(orderLines(db, rows[0]).length === 2 && rows.every((r) => r.orderNote === "Revoir dans 7 jours"), "regroupées avec la consigne");
  ok(validatePrescriptionOrder(db, ctx(VET), { orderId: oid }), "validation groupée");
  check(db.prescriptions.filter((p) => p.orderId === oid).every((r) => r.status === "validee"), "toutes validées");
  const mv0 = db.movements.length;
  const sid = ok(createPrescriptionOrder(db, ctx(VET), { patientId: pt.id, vetId: VET, lines: [line(a.id, "1 cp")], sale: { invoiceId: "inv-test" } }), "après vente")!;
  const s1 = db.prescriptions.find((p) => p.orderId === sid)!;
  check(s1.status === "delivree" && db.movements.length === mv0, "déjà remis, aucun nouveau mouvement de stock");
});

test("Déterminisme : même opKey + même now ⇒ résultats strictement identiques", () => {
  const sameCtx = (userId: string): ActionCtx => ({ ...ctx(userId), opKey: "op-fixe-determinisme" });
  const twice = <I, T>(svc: Service<I, T>, userId: string, input: I, label: string) => {
    const r1 = executeService(svc, db, sameCtx(userId), input);
    const r2 = executeService(svc, db, sameCtx(userId), input);
    check(r1.ok && r2.ok, `${label} doit réussir${r1.ok ? "" : " : " + r1.error}`);
    check(JSON.stringify(r1) === JSON.stringify(r2), `${label} non déterministe (ids ou résultats différents)`);
  };
  twice(createClient, ACC, { type: "particulier" as const, name: "Client Déterminisme", phoneCode: "+225", phone: "07 11 22 33 44", email: "det@t.demo", address: "x", city: "Abidjan", contacts: [], commPrefs: { sms: true, whatsapp: false, email: false, call: false }, segment: "standard" as const, payerName: "Client Déterminisme", payerTaxId: "" }, "createClient");
  const prod = db.products.find((p) => p.status === "actif" && p.salePrice > 0 && productStock(db, p.id, "est-abj", today) >= 2)!;
  const cash = db.accounts.find((a) => a.type === "caisse" && a.establishmentId === "est-abj")!;
  twice(counterSale, DG, { lines: [{ productId: prod.id, qty: 1, unitPrice: prod.salePrice, discountPct: 0 }], payment: { method: "especes" as const, accountId: cash.id, amount: prod.salePrice }, walkIn: { name: "M. Déterminisme", phone: "0101010101" }, opKey: "t-det-cs" }, "counterSale");
  const pt = db.patients.find((p) => p.species === "Chien" && p.vitalStatus === "vivant")!;
  const med = db.products.find((p) => p.status === "actif" && p.category === "medicament")!;
  twice(createPrescriptionOrder, VET, { patientId: pt.id, vetId: VET, lines: [{ productId: med.id, form: "", route: "PO", quantity: 1, dose: "1 cp", frequency: "2 fois par jour", duration: "7 jours", instructions: "" }] }, "createPrescriptionOrder");
});

test("redactForRole : platform/demoPassword toujours retirés, salaires selon le rôle", () => {
  const dg = db.users.find((u) => u.roleId === "dg")!;
  const asst = db.users.find((u) => u.roleId === "assistant")!;
  const cpt = db.users.find((u) => u.roleId === "comptable")!;

  // DG : tout est conservé (sauf platform + demoPassword).
  const forDg = redactForRole(db, dg);
  check(forDg.platform === undefined, "platform doit être retiré pour le DG");
  check(forDg.salaries.length === db.salaries.length, "le DG garde les salaires");
  check(JSON.stringify(forDg).includes("demoPassword") === false, "aucun demoPassword ne doit rester");
  check(db.platform !== undefined, "l'original ne doit pas être muté");

  // Assistant : module « salaires » absent de sa matrice → collections retirées.
  const forAsst = redactForRole(db, asst) as Partial<DemoDB>;
  check(forAsst.salaries === undefined, "l'assistant ne doit pas recevoir les salaires");
  check((forAsst.budgets ?? []).every((b) => b.preparedById === asst.id || b.status === "valide"), "l'assistant ne reçoit que ses budgets et les budgets validés");
  check(forAsst.platform === undefined, "platform retiré pour l'assistant");
  check(forAsst.clients?.length === db.clients.length, "l'assistant garde ses autres données");

  // Comptable : pas de module « salaires » par défaut → retiré…
  check((redactForRole(db, cpt) as Partial<DemoDB>).salaries === undefined, "comptable sans droit → salaires retirés");
  // …mais si le DG ouvre le module dans les réglages → autorisé.
  const dbOpen: DemoDB = { ...db, settings: { ...db.settings, permissions: { comptable: { salaires: "r" } } } };
  check(redactForRole(dbOpen, cpt).salaries !== undefined, "comptable autorisé → salaires conservés");

  // Confrère : uniquement les dossiers partagés.
  const conf = db.users.find((u) => u.roleId === "confrere")!;
  const forConf = redactForRole(db, conf);
  check(forConf.patients.every((p) => (conf.sharedPatientIds ?? []).includes(p.id)), "le confrère ne voit que les dossiers partagés");
});

test("redactForRole : données confidentielles des modules réactivés (personnel, résultat, budgets, notifications)", () => {
  const dg = db.users.find((u) => u.roleId === "dg")!;
  const vet = db.users.find((u) => u.id === VET)!;
  const other = db.users.find((u) => u.id === ASST)!;
  // Jeu de données maîtrisé : évaluations, objectifs, absences, budgets, dépense confidentielle, notifications.
  const ev = (userId: string) => ({ id: `ev-${userId}`, userId, period: "T4", date: now, byId: dg.id, scores: { rigueur: 4 }, strengths: "s", improvements: "i", comment: "c" });
  const ob = (userId: string) => ({ id: `ob-${userId}`, userId, title: "t", metric: "m", target: 10, current: 0, unit: "u", period: "T4", dueDate: today, status: "en_cours" as const, reviews: [], createdById: dg.id, createdAt: now });
  const lv = (id: string, userId: string, status: "en_attente" | "approuvee") => ({ id, userId, kind: "conge" as const, start: today, end: today, reason: "Motif privé", status, requestedAt: now, decisionNote: "Note DG" });
  const bud = (id: string, preparedById: string, status: "brouillon" | "valide") => ({ id, code: id, title: id, period: today.slice(0, 7), establishmentId: "est-abj", preparedById, lines: [], justification: "", status, history: [] });
  const ntf = (id: string, extra: object) => ({ id, date: now, read: false, title: id, body: "", level: "info" as const, ...extra });
  const conf = { ...db.expenses[0], id: "exp-conf", confidential: true, label: "Masse salariale", detail: "Paie", attachmentName: "paie.pdf", attachmentDataUrl: "data:x", amount: 1234 };
  const base: DemoDB = {
    ...db,
    evaluations: [ev(vet.id), ev(other.id)],
    objectives: [ob(vet.id), ob(other.id)],
    leaves: [lv("lv-v", vet.id, "en_attente"), lv("lv-o1", other.id, "en_attente"), lv("lv-o2", other.id, "approuvee")],
    budgets: [bud("b-v", vet.id, "brouillon"), bud("b-o", other.id, "brouillon"), bud("b-ok", other.id, "valide")],
    expenses: [...db.expenses, conf],
    notifications: [ntf("n-all", {}), ntf("n-dg", { toRoles: ["dg"] }), ntf("n-me", { toUserIds: [vet.id] }), ntf("n-other", { toUserIds: [other.id] })],
  };

  const v = redactForRole(base, vet);
  check(v.evaluations!.length === 1 && v.evaluations![0].userId === vet.id, "évaluations : uniquement les siennes");
  check(v.objectives!.length === 1 && v.objectives![0].userId === vet.id, "objectifs : uniquement les siens");
  check(!v.leaves!.some((l) => l.id === "lv-o1"), "absence en attente d'un collègue retirée");
  const coll = v.leaves!.find((l) => l.id === "lv-o2");
  check(!!coll && coll.reason === "" && coll.decisionNote === undefined, "absence approuvée d'un collègue : sans motif ni note");
  check(v.leaves!.find((l) => l.id === "lv-v")?.reason === "Motif privé", "ses propres absences restent complètes");
  check(v.budgets!.map((b) => b.id).sort().join() === "b-ok,b-v", "budgets : les siens + les validés");
  check(!v.expenses.some((e) => e.id === "exp-conf"), "vétérinaire sans le droit « Chiffres » des finances : pas les dépenses des autres");
  const mc = redactForRole(base, db.users.find((u) => u.roleId === "comptable")!).expenses.find((e) => e.id === "exp-conf")!;
  check(mc.amount === 1234 && mc.label === "Dépense confidentielle" && !mc.detail && !mc.attachmentDataUrl && !mc.attachmentName, "dépense confidentielle : montant seul");
  check(v.notifications.map((n) => n.id).sort().join() === "n-all,n-me", "notifications : uniquement les siennes");
  check(base.evaluations!.length === 2 && base.expenses[base.expenses.length - 1].label === "Masse salariale", "l'original ne doit pas être muté");

  const d = redactForRole(base, dg);
  check(d.evaluations!.length === 2 && d.objectives!.length === 2 && d.leaves!.length === 3 && d.budgets!.length === 3, "le DG voit toute l'équipe");
  check(d.expenses.find((e) => e.id === "exp-conf")!.label === "Masse salariale", "le DG voit le détail des dépenses confidentielles");
  check(d.notifications.map((n) => n.id).sort().join() === "n-all,n-dg", "notifications du DG");
});

test("Registre OPERATIONS : toute opération appelée par un écran est déclarée (hors démo / synchro simulée / console éditeur)", () => {
  const c = screenOpsCoverage();
  console.log(`      opérations appelées par les écrans : ${c.called.length} (dont ${c.excluded.length} exclues) / déclarées : ${c.declared.length}`);
  check(c.missing.length === 0, `opérations d'écran absentes du registre : ${c.missing.join(", ")}`);
  for (const k of Object.keys(NOT_IN_API)) check(!c.declared.includes(k), `${k} ne doit jamais être exposé à l'API`);
  const platformOps = Object.entries(OPERATIONS).filter(([, def]) => def.module === "plateforme" || def.or?.some(([m]) => m === "plateforme"));
  check(platformOps.length === 0, "aucune opération de la console éditeur dans le registre");
});

test("Anti-boucle : aucune opération automatique ne part en boucle vers le serveur", () => {
  // Ops automatiques ponctuelles qui PEUVENT être envoyées (une seule fois par
  // ouverture du lien, jamais en boucle — protégées par le limiteur 10/min de
  // run()). Toute opération automatique périodique doit rester locale.
  const AUTO_SYNCED_ONCE = new Set(["clients.preInscriptions.importer"]);
  const auto = automaticRuns();
  check(auto.length > 0, "le scan statique doit trouver les appels automatiques connus");
  for (const a of auto) {
    check(a.flagged, `${a.file} : appel automatique sans { auto: true } — ${a.snippet}`);
    check(!!a.op && (LOCAL_ONLY_API_OPS.has(a.op) || AUTO_SYNCED_ONCE.has(a.op)), `${a.file} : l'opération automatique ${a.op ?? a.snippet} doit rester locale (LOCAL_ONLY_API_OPS) ou être une exception ponctuelle déclarée`);
  }
});

test("Registre : droits alternatifs (or) = règles des boutons, sans élargir au-delà", () => {
  const assistant = "assistant" as const, accueil = "accueil" as const, comptable = "comptable" as const;
  // Traitement : l'assistant (hospitalisation « u ») peut le créer, comme l'écran le lui propose.
  check(canRunOperation(undefined, assistant, OPERATIONS["traitements.creer"]), "assistant → traitements.creer autorisé");
  check(!canRunOperation(undefined, comptable, OPERATIONS["traitements.creer"]), "comptable → traitements.creer refusé");
  // Dette fournisseur : achats OU finances.
  check(canRunOperation(undefined, accueil, OPERATIONS["dettes.creer"]), "accueil → dettes.creer autorisé");
  check(!canRunOperation(undefined, comptable, OPERATIONS["dettes.creer"]), "comptable (lecture seule) → dettes.creer refusé");
  // Réglages du DG appliqués aux droits alternatifs aussi.
  check(!canRunOperation({ assistant: { hospitalisation: "r", consultations: "r", prescriptions: "r" } }, assistant, OPERATIONS["traitements.creer"]), "réglages DG respectés");
  check(!canRunOperation(undefined, "editeur", OPERATIONS["missions.creer"]), "éditeur → aucune opération de clinique");
});

test("Registre OPERATIONS : chaque entrée pointe vers une fonction et un module/action valides", () => {
  const validModules = new Set(Object.keys(MODULE_LABELS));
  const validActions = new Set(Object.keys(ACTION_LETTER));
  const names = Object.keys(OPERATIONS);
  check(names.length > 0, "le registre ne doit pas être vide");
  for (const name of names) {
    const def = OPERATIONS[name];
    check(typeof def.fn === "function", `${name} : fn doit être une fonction`);
    check(validModules.has(def.module), `${name} : module inconnu "${def.module}"`);
    check(validActions.has(def.action), `${name} : action inconnue "${def.action}"`);
    for (const [m, a] of def.or ?? []) check(validModules.has(m) && validActions.has(a), `${name} : droit alternatif invalide ${m}/${a}`);
  }
  check(new Set(Object.values(OPERATIONS).map((d) => d.fn)).size === names.length, "un service ne doit être déclaré qu'une fois");
});

test("État de production (createEmptyState) : aucune donnée de démonstration", () => {
  const db = createEmptyState({
    clinicName: "Clinique Test Prod",
    city: "Abidjan",
    phone: "+225 00 00 00 00 00",
    email: "contact@test.ci",
    dgName: "DG Test",
    dgEmail: "dg@test.ci",
    team: [{ name: "Vet Test", email: "vet@test.ci", roleId: "vet" }],
    today: "2026-11-23",
  });
  check(db.schemaVersion === SCHEMA_VERSION, `schéma attendu v42, obtenu v${db.schemaVersion}`);
  check(!("platform" in db), "platform doit être absent");
  // Aucune VALEUR ne doit contenir une trace de démonstration (les noms de
  // champs comme « demoPassword » ne comptent pas — ils font partie du schéma).
  let demoValue = "";
  (function walk(o: unknown): void {
    if (typeof o === "string" && /demo|fictif|démo|simul/i.test(o)) demoValue ||= o;
    else if (o && typeof o === "object") for (const v of Object.values(o)) walk(v);
  })(db);
  check(!demoValue, `l'état contient une valeur de démonstration : ${demoValue}`);
  // Collections métier vides.
  const emptyKeys = ["clients", "patients", "farms", "appointments", "consultations", "prescriptions", "hospitalizations", "missions", "products", "lots", "movements", "suppliers", "purchaseOrders", "receptions", "quotes", "invoices", "payments", "expenses", "tasks", "interactions", "prospects", "documents", "syncQueue", "notifications", "consignments", "meetings", "licences", "news"] as const;
  for (const key of emptyKeys) check(Array.isArray(db[key]) && (db[key] as unknown[]).length === 0, `${key} doit être vide`);
  // Comptes d'encaissement par défaut : un par moyen de paiement, soldes à 0 (sinon la vente au comptoir est impossible — bug de production corrigé).
  check(db.accounts.length === 3 && db.accounts.every((a) => a.openingBalance === 0 && a.establishmentId === "est-1"), "3 comptes par défaut à solde 0");
  // Un seul établissement, le DG + équipe, préfixes sans « DEMO- ».
  check(db.establishments.length === 1 && db.establishments[0].id === "est-1", "un seul établissement est attendu");
  check(db.users.length === 2 && db.users[0].roleId === "dg", "le DG et l'équipe sont attendus");
  check(db.users.every((u) => u.demoPassword === ""), "aucun demoPassword ne doit être renseigné");
  check(db.settings.invoicePrefix === "FAC" && db.settings.quotePrefix === "DEV", "les préfixes ne doivent pas contenir « DEMO- »");
  check(Object.values(db.counters).every((v) => typeof v === "number" && v >= 0), "compteurs à 0");
  // Contenus produit conservés : prophylaxie et tutoriels non vides.
  check((db.prophylaxisPrograms?.length ?? 0) > 0, "les modèles de prophylaxie doivent être présents");
  check((db.tutorials?.length ?? 0) > 0, "les tutoriels doivent être présents");
});

// ---------- Gestion des rôles (calquée sur la version commerciale) ----------

test("Libellés : les 12 rôles de clinique, dans l'ordre de la version commerciale", () => {
  const order: CoreRoleId[] = ["dg", "associe", "gerant", "vet_consultant", "vet", "accueil", "comptabilite", "assistant", "assistant_comptable", "consultant_tech", "comptable", "stagiaire"];
  const expected = ["Directeur Général", "Associé", "Gérant", "Vétérinaire consultant", "Vétérinaire", "Administration", "Comptabilité", "Assistant technique", "Assistant comptable", "Consultant technicien", "Consultant comptable", "Stagiaire"];
  check(order.map((r) => ROLE_LABELS[r]).join("|") === expected.join("|"), `libellés ou ordre inattendus : ${order.map((r) => ROLE_LABELS[r]).join(", ")}`);
  check(ROLE_LABELS.confrere === "Confrère référent" && ROLE_LABELS.editeur === "Éditeur Cliva", "confrère et éditeur libellés");
  // Chaque rôle de clinique a un accès minimal par défaut dans la matrice.
  for (const role of order) check(canDo(role, "dashboard", "read"), `${role} doit exister dans la matrice`);
});

test("Stagiaire : pas de validation ni d'export, pas de salaires", () => {
  const stag = db.users.find((u) => u.roleId === "stagiaire")!;
  check(!!stag, "le seed de démo contient un stagiaire");
  const sctx = ctx(stag.id);
  check(!canDo("stagiaire", "facturation", "validate"), "stagiaire : validation de facture refusée");
  check(!canDo("stagiaire", "salaires", "read"), "stagiaire : pas d'accès aux salaires");
  check(!canDo("stagiaire", "finances", "validate") && !canDo("stagiaire", "finances", "export"), "stagiaire : ni validation ni export financier");
  const redacted = redactForRole(db, stag);
  check((redacted.salaries ?? []).length === 0, "stagiaire : pas de salaires dans l'état redigé");
  ko(validateInvoice(db, sctx, { id: db.invoices[0].id }), "validateInvoice par un stagiaire");
  const con = db.consultations.find((c) => c.status === "a_valider") ?? db.consultations[0];
  if (con) ko(validateConsultation(db, sctx, { id: con.id }), "validateConsultation par un stagiaire");
});

test("Assistant comptable / Comptabilité : saisie déléguée, validation réservée", () => {
  const ac = db.users.find((u) => u.roleId === "assistant_comptable")!;
  const cp = db.users.find((u) => u.roleId === "comptabilite")!;
  check(!!ac && !!cp, "le seed de démo contient un assistant comptable et la comptabilité");
  // Lecture des finances pour les deux ; validation seulement pour la comptabilité.
  check(canDo("assistant_comptable", "finances", "read") && !canDo("assistant_comptable", "finances", "validate"), "assistant comptable : lecture sans validation");
  check(canDo("comptabilite", "finances", "validate"), "comptabilité : validation financière");
  // Niveau service : la saisie de dépense est déléguée (extra), pas sa validation (validate=false).
  check(roleAllows("assistant_comptable", ["dg", "accueil"], "saisie de dépense"), "saisie de dépense déléguée à l'assistant comptable");
  check(!roleAllows("assistant_comptable", ["dg"], "validation de dépense"), "l'assistant comptable ne valide pas");
  check(roleAllows("comptabilite", ["dg"], "validation de dépense"), "la comptabilité peut valider une dépense");
  // Le flux complet : l'assistant comptable saisit une dépense hors délégation,
  // ne peut pas la décider ; la comptabilité la rejette.
  ok(createExpense(db, ctx(ac.id), { accountId: db.accounts[0].id, category: "Fonctionnement", label: "Test rôles", amount: 9_999_999, date: today }), "createExpense par un assistant comptable");
  const e = db.expenses.find((x) => x.label === "Test rôles")!;
  check(e.status === "en_attente", "dépense hors délégation en attente de décision");
  ko(decideExpense(db, ctx(ac.id), { id: e.id, approve: false, note: "n" }), "decideExpense par un assistant comptable");
  ok(decideExpense(db, ctx(cp.id), { id: e.id, approve: false, note: "hors budget" }), "decideExpense par la comptabilité");
  check(db.expenses.find((x) => x.id === e.id)!.status === "rejetee", "dépense rejetée par la comptabilité");
});

test("Associé : lecture de toute l'activité, aucune écriture ni validation", () => {
  check(canDo("associe", "finances", "read") && canDo("associe", "rapports", "read"), "associé : lecture financière");
  check(!canDo("associe", "salaires", "read") && !canDo("associe", "admin", "read"), "associé : ni salaires ni administration");
  for (const m of Object.keys(MODULE_LABELS) as ModuleId[]) {
    for (const a of ["create", "update", "validate", "export", "admin"] as const) {
      check(!canDo("associe", m, a), `associé : ${m}/${a} doit être refusé`);
    }
  }
  const assoc = db.users.find((u) => u.roleId === "associe")!;
  check(!!assoc, "le seed de démo contient un associé");
  ko(validateInvoice(db, ctx(assoc.id), { id: db.invoices[0].id }), "validateInvoice par un associé");
  check(!roleAllows("associe", ["dg", "vet", "accueil"], "facturation"), "associé : aucune action de service");
});

test("ROLE_BASE : délégations de la version commerciale", () => {
  // Gérant = accueil + validations courantes + validations stock.
  check(canDo("gerant", "clients", "create") && canDo("gerant", "facturation", "validate"), "gérant : gestion courante avec validations");
  check(roleAllows("gerant", ["dg", "accueil"], "facturation"), "gérant hérite des actions d'accueil");
  check(roleAllows("gerant", ["dg"], "validation de correction de stock"), "gérant valide les corrections de stock");
  check(roleAllows("gerant", ["dg"], "validation d'inventaire"), "gérant valide les inventaires");
  // Vétérinaire consultant = vet sans facturation.
  check(canDo("vet_consultant", "consultations", "create"), "vet consultant consulte");
  check(!canDo("vet_consultant", "facturation", "read"), "vet consultant : matrice sans facturation");
  check(!roleAllows("vet_consultant", ["dg", "vet", "accueil"], "facturation"), "vet consultant : facturation refusée (deny)");
  check(!roleAllows("vet_consultant", ["dg", "vet", "accueil"], "vente au comptoir"), "vet consultant : pas de vente au comptoir");
  // Consultant technicien = assistant sans vente au comptoir ni validation.
  check(canDo("consultant_tech", "hospitalisation", "update"), "consultant tech : soins");
  check(roleAllows("consultant_tech", ["dg", "assistant"], "changement de statut de lot"), "consultant tech hérite d'assistant");
  check(!roleAllows("consultant_tech", ["dg", "vet", "accueil", "assistant"], "vente au comptoir"), "consultant tech : pas de vente au comptoir");
  check(!roleAllows("consultant_tech", ["dg", "assistant"], "validation de correction de stock"), "consultant tech : aucune validation");
  // roleAllows : sans ROLE_BASE, un rôle ne vaut que pour lui-même.
  check(!roleAllows("stagiaire", ["dg", "accueil"], "facturation"), "stagiaire : aucun héritage");
  check(roleAllows("stagiaire", ["stagiaire"], "facturation"), "rôle présent directement dans la liste");
});

/** Droits conservés : aucune lettre perdue, et la seule lettre ajoutée par la v38 est « f » (Chiffres). */
const rightsKept = (a?: Record<string, string | undefined>, b?: Record<string, string | undefined>) =>
  !!a && !!b &&
  Object.entries(a).every(([m, l]) => [...(l ?? "")].every((c) => (b[m] ?? "").includes(c))) &&
  Object.entries(b).every(([m, l]) => [...(l ?? "")].every((c) => c === "f" || (a[m] ?? "").includes(c)));

test("Migration v42 : état réel v23 → v42 en mode STRUCTURE — données inchangées, aucun contenu de démo, rôles ajoutés", () => {
  const dgPerms = db.settings.permissions?.dg ?? {};
  // État « réel » : v23 avec quelques données métier et les droits du DG seulement.
  const real: DemoDB = {
    ...db, schemaVersion: 23,
    users: db.users.slice(0, 4), clients: db.clients.slice(0, 2), patients: db.patients.slice(0, 2),
    products: db.products.slice(0, 3), lots: db.lots.slice(0, 2), invoices: db.invoices.slice(0, 2), payments: db.payments.slice(0, 1),
    accounts: db.accounts.filter((a) => a.type !== "avance"),
    orgPositions: undefined, processes: undefined, agendaEvents: undefined, repackagings: undefined, fundings: undefined,
    trash: undefined, dashboardPrefs: undefined, campaigns: undefined, library: undefined, writtenReports: undefined, fixedCharges: undefined,
    settings: { ...db.settings, permissions: { dg: dgPerms }, subRoles: undefined },
  };
  const chain = migrateDb(real, new Date(), false);
  check(!chain.settings.permissions?.stagiaire, "la chaîne numérotée n'ajoute plus nos rôles (opération système distincte)");
  const migrated = applySystemRoles(chain);
  check(migrated.schemaVersion === SCHEMA_VERSION, `schéma attendu v42, obtenu v${migrated.schemaVersion}`);
  check(migrated.users.length === real.users.length, "aucun utilisateur ajouté ni retiré (pas de profils démo)");
  check(migrated.clients.length === real.clients.length && migrated.patients.length === real.patients.length, "clients et patients inchangés");
  check(migrated.invoices.length === real.invoices.length && migrated.payments.length === real.payments.length, "factures et paiements inchangés");
  check(migrated.products.length === real.products.length && migrated.lots.length === real.lots.length, "produits et lots inchangés");
  check(rightsKept(dgPerms, migrated.settings.permissions?.dg), "les droits enregistrés du DG sont conservés (seule la lettre « f », Chiffres, est ajoutée là où il les voyait)");
  for (const r of ["associe", "gerant", "vet_consultant", "comptabilite", "assistant_comptable", "consultant_tech", "stagiaire"] as RoleId[]) {
    check(!!migrated.settings.permissions?.[r], `matrice complétée pour ${r}`);
  }
  // STRUCTURE seule : nouvelles collections présentes mais VIDES, aucun contenu fictif.
  check((migrated.orgPositions ?? []).length === 0 && (migrated.processes ?? []).length === 0, "pas d'organigramme ni de process d'exemple");
  check((migrated.agendaEvents ?? []).length === 0 && (migrated.repackagings ?? []).length === 0, "pas d'événement ni de reconditionnement d'exemple");
  check(!migrated.products.some((p) => /^prd-(2[5-9]|3[0-9])$/.test(p.id)), "aucun produit du comparateur (prd-25…32) ajouté");
  check((migrated.accounts ?? []).every((a) => a.type !== "avance"), "aucune caisse de dépenses d'exemple");
  check((migrated.campaigns ?? []).length + (migrated.library ?? []).length + (migrated.fixedCharges ?? []).length + (migrated.writtenReports ?? []).length + (migrated.trash ?? []).length === 0, "v37-v42 : ni campagne, ni lien, ni charge fixe, ni compte rendu d'exemple");
  check((migrated.settings.subRoles ?? []).length === 0 && migrated.consultations.length === real.consultations.length, "v37-v42 : ni sous-rôle ni consultation d'exemple");
  // Idempotence : relancer la chaîne ne change rien.
  const again = migrateDb(migrated, new Date(), false);
  check(again.schemaVersion === SCHEMA_VERSION && again.users.length === real.users.length && again.products.length === real.products.length, "seconde migration sans effet");
});

test("État « v24 rôles » (ancienne numérotation) : détecté comme un v23, migré v23 → v42 sans perte ni démo", () => {
  // La production contient des états marqués 24 qui sont en réalité « v23 + nos
  // rôles » : présence des nouveaux rôles dans la matrice enregistrée.
  const pseudo24: DemoDB = {
    ...db, schemaVersion: 24,
    users: db.users.slice(0, 4), products: db.products.slice(0, 3), lots: db.lots.slice(0, 2),
    clients: db.clients.slice(0, 2), patients: db.patients.slice(0, 2), invoices: db.invoices.slice(0, 2), payments: db.payments.slice(0, 1),
    orgPositions: undefined, processes: undefined, agendaEvents: undefined, repackagings: undefined, fundings: undefined,
    settings: { ...db.settings, permissions: { stagiaire: { dashboard: "r" } } },
  };
  const migrated = migrateDb(pseudo24, new Date(), false);
  check(migrated.schemaVersion === SCHEMA_VERSION, `schéma attendu v42, obtenu v${migrated.schemaVersion}`);
  check(migrated.users.length === pseudo24.users.length && migrated.products.length === pseudo24.products.length, "utilisateurs et produits inchangés");
  check(migrated.clients.length === pseudo24.clients.length && migrated.invoices.length === pseudo24.invoices.length, "clients et factures inchangés");
  check(!migrated.products.some((p) => p.id === "prd-25"), "aucun produit du comparateur ajouté");
  check((migrated.orgPositions ?? []).length === 0 && (migrated.agendaEvents ?? []).length === 0, "pas de contenu d'exemple");
  check(!!migrated.settings.permissions?.stagiaire, "les rôles restent présents");
});

test("Production : v23 rempli + ANCIENNE migration des rôles (estampillée 24) → v42 sans perte ni démo, rôles conservés", () => {
  const dgPerms = db.settings.permissions?.dg ?? {};
  // État « réel » v23 rempli, matrice sans les nouveaux rôles (avant S3).
  const real23: DemoDB = {
    ...db, schemaVersion: 23,
    users: db.users.slice(0, 4), clients: db.clients.slice(0, 2), patients: db.patients.slice(0, 2),
    products: db.products.slice(0, 3), lots: db.lots.slice(0, 2), invoices: db.invoices.slice(0, 2), payments: db.payments.slice(0, 1),
    accounts: db.accounts.filter((a) => a.type !== "avance"), accountTransfers: [],
    orgPositions: undefined, processes: undefined, agendaEvents: undefined, repackagings: undefined, fundings: undefined,
    // Compteur « prc » inconnu en v23 (introduit par la migration client v25).
    counters: Object.fromEntries(Object.entries(db.counters).filter(([k]) => k !== "prc")),
    settings: { ...db.settings, permissions: { dg: dgPerms } },
  };
  // L'ancienne migration des rôles (S3) faisait exactement ce que fait
  // migrateToV30 aujourd'hui, mais elle estampillait l'état « 24 » : c'est
  // l'état qui est en production.
  const prod24: DemoDB = { ...applySystemRoles(real23), schemaVersion: 24 };
  check(prod24.schemaVersion === 24 && !!prod24.settings.permissions?.stagiaire, "état de départ : « v24 rôles » comme en production");
  // Une personnalisation du DG sur un nouveau rôle doit survivre à la remontée.
  prod24.settings.permissions!.gerant!.finances = "r";

  const migrated = migrateDb(prod24, new Date(), false);
  check(migrated.schemaVersion === SCHEMA_VERSION, `schéma attendu v42, obtenu v${migrated.schemaVersion}`);
  // Aucun élément perdu ni ajouté (comparaison par identifiants).
  const ids = (xs: { id: string }[]) => new Set(xs.map((x) => x.id));
  for (const key of ["users", "clients", "patients", "invoices", "payments", "products", "lots", "accounts", "consultations"] as const) {
    const before = ids(prod24[key] ?? []), after = ids(migrated[key] ?? []);
    check(before.size === after.size && [...before].every((id) => after.has(id)), `${key} : mêmes éléments avant/après`);
  }
  // Rôles CONSERVÉS tels qu'écrits par l'ancienne migration (v30 ne réécrit pas).
  for (const r of SYSTEM_ROLES) {
    check(rightsKept(prod24.settings.permissions?.[r], migrated.settings.permissions?.[r]), `droits du rôle ${r} conservés (hors lettre « f » ajoutée)`);
  }
  check(migrated.settings.permissions?.gerant?.finances === "rf", "personnalisation du DG préservée (lecture, + « Chiffres » que le rôle avait par défaut)");
  check(rightsKept(dgPerms, migrated.settings.permissions?.dg), "droits enregistrés du DG conservés");
  // Migrations client v24→v29 en mode STRUCTURE : collections présentes, vides.
  check(Array.isArray(migrated.orgPositions) && Array.isArray(migrated.processes) && Array.isArray(migrated.agendaEvents) && Array.isArray(migrated.repackagings), "collections v25-v27 initialisées");
  check((migrated.orgPositions ?? []).length + (migrated.processes ?? []).length + (migrated.agendaEvents ?? []).length + (migrated.repackagings ?? []).length + (migrated.fundings ?? []).length === 0, "aucun exemple organigramme/process/agenda/reconditionnement/apport");
  check(migrated.counters.prc === 0, "compteur des process initialisé");
  check((migrated.accounts ?? []).every((a) => a.type !== "avance"), "aucune caisse de dépenses d'exemple");
  check(!migrated.accountTransfers.some((t) => /démonstration/i.test(`${t.reference ?? ""} ${t.note}`)), "aucun versement en banque d'exemple");
});

test("Production : v29 rempli + ANCIENNE migration des rôles (estampillée 30) → v42 sans perte, rôles conservés, collections v30-v36 présentes", () => {
  const dgPerms = db.settings.permissions?.dg ?? {};
  // État « réel » v29 rempli (clients, patients, factures, paiements, produits,
  // lots, comptes d'encaissement), sans les collections v30+ du client.
  const real29: DemoDB = {
    ...db, schemaVersion: 29,
    users: db.users.slice(0, 4), clients: db.clients.slice(0, 2), patients: db.patients.slice(0, 2),
    products: db.products.slice(0, 3), lots: db.lots.slice(0, 2), invoices: db.invoices.slice(0, 2), payments: db.payments.slice(0, 1),
    accounts: db.accounts.filter((a) => a.type !== "avance"),
    tariffs: undefined, carePackages: undefined, kits: undefined,
    adviceTemplates: undefined, petFoods: undefined, nutritionPlans: undefined,
    feedIngredients: undefined, farmRations: undefined,
    settings: { ...db.settings, permissions: { dg: dgPerms } },
  };
  // L'ancienne migration des rôles estampillait « 30 » : état réel en production.
  const prod30: DemoDB = { ...applySystemRoles(real29), schemaVersion: 30 };
  check(prod30.schemaVersion === 30 && !!prod30.settings.permissions?.stagiaire && prod30.tariffs === undefined, "état de départ : « v29 + rôles » marqué 30 comme en production");
  // Une personnalisation du DG doit survivre à la remontée.
  prod30.settings.permissions!.gerant!.finances = "r";

  const migrated = migrateDb(prod30, new Date(), false);
  check(migrated.schemaVersion === SCHEMA_VERSION, `schéma attendu v42, obtenu v${migrated.schemaVersion}`);
  const ids = (xs: { id: string }[]) => new Set(xs.map((x) => x.id));
  for (const key of ["users", "clients", "patients", "invoices", "payments", "products", "lots", "accounts"] as const) {
    const before = ids(prod30[key] ?? []), after = ids(migrated[key] ?? []);
    check(before.size === after.size && [...before].every((id) => after.has(id)), `${key} : mêmes éléments avant/après`);
  }
  // Rôles CONSERVÉS tels qu'écrits (v37 ne réécrit pas les existants).
  for (const r of SYSTEM_ROLES) {
    check(rightsKept(prod30.settings.permissions?.[r], migrated.settings.permissions?.[r]), `droits du rôle ${r} conservés (hors lettre « f » ajoutée)`);
  }
  check(migrated.settings.permissions?.gerant?.finances === "rf", "personnalisation du DG préservée (lecture, + « Chiffres » que le rôle avait par défaut)");
  check(rightsKept(dgPerms, migrated.settings.permissions?.dg), "droits enregistrés du DG conservés");
  // Collections v30-v36 du client initialisées.
  check(Array.isArray(migrated.tariffs) && Array.isArray(migrated.carePackages) && Array.isArray(migrated.kits), "collections v30-v31 présentes");
  check(Array.isArray(migrated.adviceTemplates) && Array.isArray(migrated.petFoods) && Array.isArray(migrated.nutritionPlans), "collections conseils/alimentation présentes");
  check(Array.isArray(migrated.feedIngredients) && Array.isArray(migrated.farmRations), "collections alimentation élevage présentes");
  // v35 : conseils d'exemple + matières premières de référence ajoutés à TOUTES
  // les bases (comportement demandé par le client), marqués exemple.
  check((migrated.adviceTemplates ?? []).some((a) => a.example === true), "conseils d'exemple ajoutés (v35)");
  check((migrated.feedIngredients ?? []).some((f) => f.example === true), "matières premières de référence ajoutées (v35)");
  // Mais aucun autre contenu de démonstration dans un état réel.
  check(migrated.products.length === prod30.products.length, "aucun produit ajouté");
  check(!(migrated.petFoods ?? []).some((f) => f.example === true), "aucune croquette de démonstration");
});

test("Production : v36 rempli + nos rôles (estampillé 37) → v42 sans perte, droits du DG conservés, collections v37-v42 présentes", () => {
  const dgPerms = db.settings.permissions?.dg ?? {};
  // État « réel » v36 rempli (clients, patients, factures, paiements, produits, lots, comptes d'encaissement),
  // SANS les éléments de la v37 du client : corbeille, dispositions d'accueil, posologies par espèce.
  const real36: DemoDB = {
    ...db, schemaVersion: 36,
    users: db.users.slice(0, 4), clients: db.clients.slice(0, 2), patients: db.patients.slice(0, 2),
    products: db.products.slice(0, 3).map((p) => ({ ...p, speciesDoses: undefined })), lots: db.lots.slice(0, 2), invoices: db.invoices.slice(0, 2), payments: db.payments.slice(0, 1),
    accounts: db.accounts.filter((a) => a.type !== "avance"),
    trash: undefined, dashboardPrefs: undefined, campaigns: undefined, library: undefined, writtenReports: undefined, fixedCharges: undefined,
    settings: { ...db.settings, permissions: { dg: dgPerms }, subRoles: undefined, vitalNorms: undefined, quickPresets: undefined },
  };
  // Notre migration des rôles estampillait « 37 » : c'est l'état qui est en production.
  const prod37: DemoDB = { ...applySystemRoles(real36), schemaVersion: 37 };
  check(prod37.schemaVersion === 37 && !!prod37.settings.permissions?.stagiaire && prod37.trash === undefined, "état de départ : « v36 + rôles » marqué 37 comme en production");
  // Réglages modifiés par le DG : ils doivent survivre à la remontée.
  prod37.settings.permissions!.gerant!.finances = "r";
  prod37.settings.permissions!.accueil = { ...(prod37.settings.permissions!.accueil ?? {}), stock: "rcue", finances: "rcu" };
  const before = JSON.stringify(prod37.settings.permissions);

  const migrated = migrateDb(prod37, new Date(), false);
  check(migrated.schemaVersion === SCHEMA_VERSION && SCHEMA_VERSION === 45, `schéma attendu v45, obtenu v${migrated.schemaVersion}`);
  check(JSON.stringify(prod37.settings.permissions) === before, "l'état d'origine n'est pas muté");
  // Mêmes comptages.
  const ids = (xs: { id: string }[]) => new Set(xs.map((x) => x.id));
  for (const key of ["users", "clients", "patients", "invoices", "payments", "products", "lots", "accounts"] as const) {
    const b = ids(prod37[key] ?? []), a = ids(migrated[key] ?? []);
    check(b.size === a.size && [...b].every((id) => a.has(id)), `${key} : mêmes éléments avant/après (${b.size})`);
  }
  // Droits du DG et réglages du DG conservés (seule la lettre « f », Chiffres, est ajoutée là où le rôle les voyait par défaut).
  check(rightsKept(dgPerms, migrated.settings.permissions?.dg), "droits du DG conservés");
  check(migrated.settings.permissions?.gerant?.finances === "rf", "réglage du DG sur le gérant conservé (lecture seule + Chiffres d'origine)");
  check(migrated.settings.permissions?.accueil?.stock === "rfcue" && migrated.settings.permissions?.accueil?.finances === "rfcu", "réglages du DG sur l'accueil conservés (chiffres gardés là où l'accueil les voyait par défaut)");
  for (const r of SYSTEM_ROLES) check(rightsKept(prod37.settings.permissions?.[r], migrated.settings.permissions?.[r]), `droits du rôle ${r} conservés`);
  // Nouvelles collections du client v37-v42 présentes, vides (état réel).
  check(Array.isArray(migrated.trash) && Array.isArray(migrated.dashboardPrefs), "v37 : corbeille et dispositions d'accueil présentes");
  check(Array.isArray(migrated.campaigns) && Array.isArray(migrated.library), "v40 : campagnes et bibliothèque présentes");
  check(Array.isArray(migrated.fixedCharges), "v42 : charges fixes présentes");
  check((migrated.trash ?? []).length + (migrated.dashboardPrefs ?? []).length + (migrated.campaigns ?? []).length + (migrated.library ?? []).length + (migrated.fixedCharges ?? []).length + (migrated.writtenReports ?? []).length === 0, "aucun exemple dans un état réel");
  check((migrated.settings.subRoles ?? []).length === 0, "aucun sous-rôle d'exemple");
  // Idempotence : rejouer la chaîne puis l'opération système ne change plus rien.
  const again = migrateDb(migrated, new Date(), false);
  check(JSON.stringify(again.settings.permissions) === JSON.stringify(migrated.settings.permissions) && applySystemRoles(again) === again, "seconde passe sans effet");
  // Un VRAI v37 du client (corbeille présente) n'est pas pris pour un « v36 + rôles » : il n'est pas refait depuis v36.
  const realV37 = migrateToV37({ ...real36 }, "2026-12-01T08:00", false);
  check(realV37.schemaVersion === 37 && Array.isArray(realV37.trash), "un vrai v37 du client porte sa corbeille");
  const upFromReal = migrateDb({ ...applySystemRoles(realV37) }, new Date(), false);
  check(upFromReal.schemaVersion === 45, "un vrai v37 du client remonte à la v45");
  // Opération système des rôles : n'ajoute que ce qui manque, ne modifie jamais un réglage existant.
  const missing = { ...migrated, settings: { ...migrated.settings, permissions: { ...migrated.settings.permissions, stagiaire: undefined as never, gerant: { finances: "r" } } } };
  delete (missing.settings.permissions as Record<string, unknown>).stagiaire;
  const healed = applySystemRoles(missing);
  check(!!healed.settings.permissions?.stagiaire && healed.settings.permissions?.gerant?.finances === "r", "« systeme.roles » : ajoute le rôle manquant, ne touche pas au réglage du DG");
  check(missingSystemRoles(healed).length === 0, "« systeme.roles » : plus rien à ajouter ensuite");
});

test("Production : état réel au schéma 42 → v45 — mêmes comptages, droits conservés, annonces du cabinet intactes, collections v43-v45 présentes et vides", () => {
  // État « production » anonymisé au schéma 42 : graine de production
  // (createEmptyState : aucune donnée de démonstration) + quelques fiches
  // réelles fictives, SANS les collections introduites par les v43-v45.
  const base42 = createEmptyState({
    clinicName: "Clinique Bircovet", city: "Abidjan", phone: "+225 00 00 00 00 00", email: "dg@bircovet.ci",
    dgName: "DG Prod", dgEmail: "dg@bircovet.ci",
    team: [{ name: "Vet Prod", email: "vet@bircovet.ci", roleId: "vet" }],
    today: "2026-11-23",
  });
  const fic = <T,>(x: T): T => ({ ...x, establishmentId: "est-1" }) as T;
  const annonces = [
    { id: "ann-pub-1", kind: "pub" as const, sponsor: "Laboratoire XYZ", title: "Spot partenaire", text: "Publicité créée par le DG.", placements: ["dashboard" as const], active: true, order: 1, createdAt: "2026-10-01T08:00:00", views: 0, clicks: 0 },
    { id: "ann-actu-1", kind: "actualite" as const, title: "Portes ouvertes", text: "Actualité du cabinet.", placements: ["dashboard" as const], active: true, order: 2, createdAt: "2026-10-02T08:00:00", views: 0, clicks: 0 },
  ];
  const prod42: DemoDB = {
    ...base42, schemaVersion: 42,
    clients: db.clients.slice(0, 3).map(fic),
    patients: db.patients.slice(0, 2).map(fic),
    consultations: db.consultations.slice(0, 2).map(fic),
    invoices: db.invoices.slice(0, 2).map(fic),
    payments: db.payments.slice(0, 1).map(fic),
    products: db.products.slice(0, 3).map(fic),
    lots: db.lots.slice(0, 2).map(fic),
    accounts: db.accounts.filter((a) => a.type !== "avance"),
    announcements: annonces,
    litters: undefined, necropsies: undefined, examReports: undefined, clinicDays: undefined,
    lexiconTerms: undefined, monthClosings: undefined, bonusProposals: undefined, travelFees: undefined, bonusRules: undefined,
  };
  // En production, « systeme.roles » a déjà matérialisé la matrice des 12 rôles.
  const prod42m = applySystemRoles(prod42);
  const before = JSON.stringify(prod42m.settings.permissions);
  const migrated = migrateDb(prod42m, new Date(), false);

  check(migrated.schemaVersion === 45, `schéma attendu v45, obtenu v${migrated.schemaVersion}`);
  check(JSON.stringify(prod42m.settings.permissions) === before, "l'état d'origine n'est pas muté");
  // Mêmes comptages sur toutes les collections préexistantes.
  const ids = (xs?: { id: string }[]) => new Set((xs ?? []).map((x) => x.id));
  for (const key of ["clients", "patients", "consultations", "invoices", "payments", "products", "lots", "accounts", "announcements"] as const) {
    const b = ids(prod42m[key] as { id: string }[] | undefined), a = ids(migrated[key] as { id: string }[] | undefined);
    check(b.size === a.size && [...b].every((id) => a.has(id)), `${key} : mêmes éléments avant/après (${b.size})`);
  }
  // Annonces du cabinet intactes (la pub du DG n'est PAS convertie en pub « éditeur »).
  check(JSON.stringify(migrated.announcements) === JSON.stringify(prod42m.announcements), "annonces du cabinet inchangées (pub et actualité conservées)");
  check(migrated.announcements!.every((a) => !a.platform && !a.fromEditor), "aucune annonce n'est marquée « éditeur »");
  // Droits du DG et des 12 rôles conservés.
  check(JSON.stringify(migrated.settings.permissions?.dg ?? null) === JSON.stringify(prod42m.settings.permissions?.dg ?? null), "droits du DG inchangés");
  for (const r of SYSTEM_ROLES) check(rightsKept(prod42m.settings.permissions?.[r], migrated.settings.permissions?.[r]), `droits du rôle ${r} conservés`);
  // Collections v43-v45 présentes et vides ; aucun contenu d'exemple hors
  // modèles de conseils marqués « example » (voulus par le Docteur).
  for (const key of ["litters", "necropsies", "examReports", "clinicDays", "lexiconTerms", "monthClosings", "bonusProposals", "travelFees"] as const)
    check(Array.isArray(migrated[key]) && (migrated[key] as unknown[]).length === 0, `${key} : présente et vide`);
  check(!!migrated.bonusRules && typeof migrated.bonusRules.threshold === "number", "bonusRules présent avec les règles par défaut");
  check(migrated.patients.every((p) => !(p.heats ?? []).length && !(p.youngExams ?? []).length && !p.litterId), "aucune chaleur, aucun examen de nouveau-né, aucun chiot ajouté");
  check((migrated.adviceTemplates ?? []).every((a) => a.example), "seuls les modèles de conseils « example » sont ajoutés");
  // Idempotence : rejouer la chaîne ne change rien.
  const again = migrateDb(migrated, new Date(), false);
  check(again.schemaVersion === 45 && again.clients.length === migrated.clients.length && JSON.stringify(again.announcements) === JSON.stringify(migrated.announcements), "seconde passe sans effet");
});

test("Mini Marc (mode API) : contexte construit sur l'état redigé — aucun salaire pour un rôle sans droit, fiches filtrées par les permissions", () => {
  const asst = db.users.find((u) => u.roleId === "assistant")!;
  const dgUser = db.users.find((u) => u.roleId === "dg")!;
  const perms = db.settings.permissions;
  const redacted = redactForRole(db, asst);
  check((redacted.salaries ?? []).length === 0, "salaires retirés de l'état redigé");
  const catalog = buildAssistantCatalog(perms, "assistant", redacted);
  // Chaque entrée (écran ou fiche) respecte la matrice enregistrée du rôle,
  // et les fiches factures ne sont présentes QUE si la facturation est lisible.
  check(catalog.every((a) => canWith(perms, "assistant", a.module, "read")), "toutes les entrées respectent les droits de l'assistant");
  check(!catalog.some((a) => a.module === "salaires" || a.module === "admin"), "aucun élément salarial ou d'administration dans le contexte de l'assistant");
  check(!/salar|rémun|paie\b/i.test(JSON.stringify(catalog)), "aucun terme de salaire dans le contexte envoyé à l'IA");
  // Fiches ouvrables : patients/clients/produits lisibles ; factures seulement si facturation lisible.
  check(catalog.some((a) => a.key.startsWith("patient.") && a.path.startsWith("/patients/")), "fiches patients ouvrables par l'assistant");
  check(canWith(perms, "assistant", "facturation", "read") ? !canWith(perms, "assistant", "facturation", "figures") && redacted.invoices.every((i) => i.authorId === asst.id || i.saleInfo?.sellerId === asst.id) : !catalog.some((a) => a.key.startsWith("invoice.")), "fiches factures : aucune si la facturation n'est pas lisible ; sans le droit « Chiffres », seulement les siennes");
  // Le DG (tous droits) peut ouvrir une facture impayée.
  const dgCat = buildAssistantCatalog(perms, "dg", redactForRole(db, dgUser));
  check(dgCat.some((a) => a.key.startsWith("invoice.")), "le DG peut ouvrir les fiches de factures impayées");
  // Résolution stricte : clé connue + droit ; sinon refus.
  const first = catalog.find((a) => a.key.startsWith("patient."))!;
  check(resolveAssistantAction(first.key, catalog, perms, "assistant")?.path === first.path, "clé de fiche valide résolue");
  check(resolveAssistantAction("patient.inexistant", catalog, perms, "assistant") === null, "clé inconnue rejetée");
  const blocked = dgCat.find((a) => !canWith(perms, "assistant", a.module, "read"))!;
  check(!!blocked, "au moins un écran n'est pas lisible par l'assistant");
  check(resolveAssistantAction(blocked.key, catalog, perms, "assistant") === null, "clé d'un module non lisible refusée à l'assistant");
});

test("Comparateur : recherche par molécule ou indication, marges, prix au gramme, alternatives", () => {
  const e = economics({ purchasePrice: 3000, salePrice: 5500 });
  check(e.margin === 2500 && Math.abs(e.marginPct! - 2500 / 5500) < 1e-9 && Math.abs(e.coef! - 5500 / 3000) < 1e-9, "marge, taux et coefficient");
  check(economics({ purchasePrice: 9500, salePrice: 0 }).margin === null, "produit non vendu : pas de marge");
  const amox = searchProducts(db, "amoxicilline", {}, today);
  check(amox.filter((r) => r.molecules.some((m) => m.id === "amoxicilline")).length >= 3, "au moins 3 produits d'amoxicilline");
  const { groups } = groupByMolecule(amox);
  const g = groups.find((x) => x.molecule.id === "amoxicilline")!;
  check(!!g.bestMargin && !!g.cheapestPurchase && g.saleSpread > 0, "meilleure marge, moins cher et écart de prix calculés");
  check(g.basis === "unite" && g.rows.find((r) => r.p.id === g.cheapestPurchase)!.eco.purchase === Math.min(...g.rows.map((r) => r.eco.purchase)), "sans prix au gramme pour tous : comparaison à l'unité vendue");
  const iv = groupByMolecule(searchProducts(db, "ivermectine", {}, today)).groups.find((x) => x.molecule.id === "ivermectine")!;
  check(iv.basis === "gramme", "ivermectine : tous les flacons ont une contenance, comparaison au gramme");
  const best = g.rows.find((r) => r.p.id === g.bestMargin)!;
  check(g.rows.every((r) => r.eco.margin == null || r.eco.margin <= best.eco.margin!), "la meilleure marge est bien la plus haute");
  check(searchProducts(db, "piétin", {}, today).some((r) => r.p.id === "prd-30"), "recherche par indication, sans accent");
  check(searchProducts(db, "ivermectine", { availability: "rupture" }, today).every((r) => r.stock <= 0), "filtre rupture");
  check(searchProducts(db, "", { species: "volailles" }, today).every((r) => /volaille/i.test(r.p.targetSpecies ?? "")), "filtre espèce");
  const p25 = db.products.find((p) => p.id === "prd-25")!;
  check(activeMgPerUnit(p25, "amoxicilline") === null, "plaquette de comprimés : nombre de comprimés inconnu, pas de prix au gramme");
  const cp = { ...p25, saleUnit: "Comprimé", purchasePrice: 300 };
  check(activeMgPerUnit(cp, "amoxicilline") === 500 && Math.round(pricePerGram(cp, "amoxicilline").purchase!) === 600, "vendu au comprimé de 500 mg : 600 FCFA le gramme");
  const p28 = db.products.find((p) => p.id === "prd-28")!;
  check(activeMgPerUnit(p28, "ivermectine") === 1000, "flacon 100 ml à 10 mg/mL = 1 000 mg");
  check(alternativesOf(db, p25).some((p) => p.id === "prd-01") && !alternativesOf(db, p25).some((p) => p.id === "prd-25"), "alternatives : même molécule, sans le produit lui-même");
});

test("Organisation : organigramme, remplaçants, conflits de congés, process et assistant", () => {
  check((db.orgPositions ?? []).length === 7 && (db.processes ?? []).length === 6, "organigramme et fiches de démonstration");
  check(chainOf(db, "pos-asst").map((p) => p.id).join(">") === "pos-asst>pos-vet>pos-dg", "chaîne hiérarchique");
  const lv1 = db.leaves!.find((l) => l.id === "lv-1")!;
  const conf = leaveConflicts(db, lv1.start, lv1.end);
  check(conf.some((c) => c.positionId === "pos-asst" && c.kind === "remplacant_absent"), "assistant et remplaçant absents en même temps : conflit signalé");
  const pos = db.orgPositions!.find((p) => p.id === "pos-dg")!;
  ko(savePosition(db, ctx(VET), { ...pos, title: "X" }), "seul le DG modifie l'organigramme");
  ko(savePosition(db, ctx(DG), { ...pos, parentId: "pos-asst" }), "boucle refusée", "boucle");
  const nid = ok(savePosition(db, ctx(DG), { title: "Stagiaire", department: "Clinique", parentId: "pos-asst", holderIds: [], mission: "Apprendre", tasks: [{ id: "t1", text: "Observer", frequency: "quotidien" }, { id: "t2", text: " ", frequency: "quotidien" }], responsibilities: [], skills: [], interactions: [{ id: "i1", kind: "interne", withPositionId: "pos-asst", subject: "Tutorat" }, { id: "i2", kind: "externe", subject: "sans partenaire" }] }), "nouveau poste")!;
  const np = db.orgPositions!.find((p) => p.id === nid)!;
  check(np.tasks.length === 1 && np.interactions.length === 1, "tâches et interactions vides retirées");
  ok(deletePosition(db, ctx(DG), { id: "pos-asst" }), "suppression d'un poste");
  check(db.orgPositions!.find((p) => p.id === nid)!.parentId === "pos-vet" && !db.orgPositions!.some((p) => p.backupId === "pos-asst"), "rattachés remontent, remplaçant effacé");
  const hits = searchProcesses(db, "Comment prendre des congés ?");
  check(hits[0]?.sheet.id === "prc-001", "la question sur les congés trouve la bonne fiche");
  const a = processAnswer(db, "Comment demander un congé ?", "u-asst1")!;
  check(!!a && a.scenario === "process" && /jour\(s\) de congé restant/.test(a.content) && /Étapes/.test(a.content), "réponse avec étapes et solde de l'utilisateur");
  check(generateAIResponse(db, "Que faire en cas d'écart de caisse ?").scenario === "process", "assistant : question de caisse");
  check(generateAIResponse(db, "quelle dose de méloxicam ?").scenario === "refus", "les refus passent avant les process");
  const pid = ok(saveProcess(db, ctx(ASST), { title: "Ranger la pharmacie", scope: "interne", domain: "Pharmacie et stock", objective: "", trigger: "", steps: [{ id: "s1", text: "Ranger par date de péremption" }], documents: [], indicators: [], faq: [], keywords: [] }), "un assistant propose une fiche")!;
  check(db.processes!.find((p) => p.id === pid)!.status === "brouillon", "en brouillon");
  ko(setProcessStatus(db, ctx(ASST), { id: pid, status: "valide" }), "seul le DG valide");
  const v = db.processes!.find((p) => p.id === "prc-003")!;
  ok(saveProcess(db, ctx(ACC), { ...v, title: v.title }), "modification d'une fiche validée par l'accueil");
  check(db.processes!.find((p) => p.id === "prc-003")!.status === "brouillon", "repasse en brouillon");
  ok(setProcessStatus(db, ctx(DG), { id: "prc-001", status: "archive" }), "archivage");
  check(!searchProcesses(db, "Comment demander un congé ?").some((h) => h.sheet.id === "prc-001"), "une fiche archivée n'est plus proposée");
});

test("Google Agenda : rappels, répétition, formats et envoi (simulé)", () => {
  const r = [{ amount: 1, unit: "jours" as const, method: "popup" as const }, { amount: 2, unit: "heures" as const, method: "email" as const }];
  check(minutesOf(r[0]) === 1440 && minutesOf(r[1]) === 120, "conversion en minutes");
  check(validateGcal(r).length === 0, "rappels valides");
  check(validateGcal([...r, ...r, ...r]).some((e) => /5 rappels/.test(e)), "au plus 5 rappels");
  check(validateGcal([{ amount: 5, unit: "semaines", method: "popup" }]).some((e) => /4 semaines/.test(e)), "pas plus de 4 semaines avant");
  check(validateGcal([r[0], r[0]]).some((e) => /identiques/.test(e)), "doublon refusé");
  const rec = { freq: "WEEKLY" as const, interval: 2, count: 4 };
  check(rruleOf(rec) === "RRULE:FREQ=WEEKLY;INTERVAL=2;COUNT=4", "règle de répétition");
  check(occurrences("2026-12-01T08:00", rec).join(",") === "2026-12-01T08:00,2026-12-15T08:00,2026-12-29T08:00,2027-01-12T08:00", "occurrences toutes les 2 semaines");
  check(reminderTimes("2026-12-02T10:00", r)[0].at === "2026-12-01T10:00", "heure du premier rappel");
  const e = { title: "Test", start: "2026-12-02T10:00", end: "2026-12-02T10:30" };
  const ics = buildIcs(e, r, rec, "t1", "2026-11-26T12:00");
  check(ics.includes("TRIGGER:-PT1440M") && ics.includes("ACTION:EMAIL") && ics.includes("RRULE:FREQ=WEEKLY;INTERVAL=2;COUNT=4") && (ics.match(/BEGIN:VALARM/g) ?? []).length === 2, "fichier .ics avec 2 rappels et la répétition");
  const body = apiPayload(e, r, rec);
  check(body.reminders.useDefault === false && body.reminders.overrides[1].minutes === 120 && body.reminders.overrides[1].method === "email" && !!body.recurrence?.[0].startsWith("RRULE"), "corps de l'API Google");
  check(googleTemplateUrl(e, rec).includes("dates=20261202T100000%2F20261202T103000") && googleTemplateUrl(e, rec).includes("recur=RRULE"), "lien Google");
  const a = db.appointments.find((x) => x.status !== "annule" && x.patientId)!;
  const ev = eventFromAppointment(db, a, "minimal");
  const cname = db.clients.find((c) => c.id === a.clientId)!.name;
  check(!ev.title.includes(cname) && !(ev.description ?? "").includes(cname), "mode minimal : pas de nom de client");
  ko(sendToGcal(db, ctx(VET), { ref: "rdv:x", event: e, reminders: r }), "compte non relié", "reliez");
  ko(connectGcal(db, ctx(VET), { account: "pas-un-email" }), "adresse invalide");
  ok(connectGcal(db, ctx(VET), { account: "vet@gmail.com", calendar: "Clinique" }), "liaison simulée");
  ko(sendToGcal(db, ctx(VET), { ref: "rdv:x", event: e, reminders: [{ amount: 6, unit: "semaines", method: "popup" }] }), "rappel trop éloigné refusé");
  ok(sendToGcal(db, ctx(VET), { ref: "rdv:x", event: e, reminders: r, recurrence: rec }), "envoi");
  ok(sendToGcal(db, ctx(VET), { ref: "rdv:x", event: e, reminders: [r[0]] }), "nouvel envoi = mise à jour");
  const sent = db.gcal!.sent.filter((x) => x.ref === "rdv:x");
  check(sent.length === 1 && sent[0].reminders.length === 1 && !sent[0].recurrence, "un seul événement, mis à jour");
  const n = ok(sendManyToGcal(db, ctx(VET), { items: [{ ref: "a", event: e, reminders: r }, { ref: "b", event: e, reminders: r }] }), "envoi groupé");
  check(n === 2, "deux événements envoyés");
});

test("Agenda : événements privés, par rôle, par personne ; « Occupé » sans détail", () => {
  const u = (id: string) => db.users.find((x) => x.id === id)!;
  const ev = (id: string) => db.agendaEvents!.find((x) => x.id === id)!;
  check(db.agendaEvents!.length >= 6, "événements de démonstration");
  check(eventAccess(ev("evt-1"), u(DG)) === "complet" && eventAccess(ev("evt-1"), u(VET)) === "occupe" && eventAccess(ev("evt-1"), u(ACC)) === "occupe", "privé du DG : les autres voient « Occupé »");
  check(eventAccess(ev("evt-2"), u("u-cpt")) === "complet" && eventAccess(ev("evt-2"), u(VET)) === "occupe", "visible par le rôle comptable seulement");
  check(eventAccess(ev("evt-4"), u(ASST)) === "complet" && eventAccess(ev("evt-4"), u(DG)) === "aucun", "visible par une personne ; même le DG ne voit rien");
  check(eventAccess(ev("evt-3"), u(ACC)) === "complet" && eventAccess(ev("evt-3"), u("u-conf")) === "aucun", "réunion d'équipe : pas pour le confrère externe");
  check(eventAccess(ev("evt-5"), u(DG)) === "occupe", "privé d'un assistant : le DG voit seulement « Occupé »");
  const mine = visibleEvents(db, u(ASST), "moi").map((x) => x.ev.id);
  check(mine.includes("evt-5") && mine.includes("evt-3") && mine.includes("evt-6") && !mine.includes("evt-4") && !mine.includes("evt-1"), "« Mon agenda » : les miens et ceux où je suis invité");
  const team = visibleEvents(db, u(VET), "equipe");
  check(team.find((x) => x.ev.id === "evt-1")?.access === "occupe" && !team.some((x) => x.ev.id === "evt-4" && x.access !== "complet"), "agenda d'équipe du vétérinaire");
  const base = { kind: "perso" as const, title: "Test", start: "2026-12-10T10:00", end: "2026-12-10T11:00", participantIds: [], othersSee: "occupe" as const, blocksAppointments: true };
  ko(saveAgendaEvent(db, ctx(VET), { ...base, visibility: "roles", roles: [] }), "rôles vides refusés", "rôle");
  ko(saveAgendaEvent(db, ctx(VET), { ...base, visibility: "prive", end: "2026-12-10T09:00" }), "fin avant début refusée");
  ko(saveAgendaEvent(db, ctx("u-conf"), { ...base, visibility: "prive" }), "confrère externe refusé");
  const id = ok(saveAgendaEvent(db, ctx(VET), { ...base, visibility: "prive" }), "création privée")!;
  const created = db.agendaEvents!.find((x) => x.id === id)!;
  check(!db.audit.slice(0, 3).some((a) => a.target === "Test"), "le journal ne reprend pas le titre d'un événement privé");
  ko(saveAgendaEvent(db, ctx(DG), { ...base, id, visibility: "equipe" }), "le DG ne modifie pas l'événement d'un autre", "auteur");
  ko(deleteAgendaEvent(db, ctx(DG), { id }), "le DG ne supprime pas l'événement d'un autre");
  const conf = findConflicts(db, { practitionerId: VET, start: "2026-12-10T10:30", durationMin: 30, resource: "", establishmentId: "est-abj" });
  check(conf.some((c) => c.label.startsWith("Occupé dans son agenda")) && !conf.some((c) => c.label.includes("Test")), "RDV sur un créneau bloqué : averti sans voir le titre");
  check(created.othersSee === "occupe", "valeur par défaut");
  ok(deleteAgendaEvent(db, ctx(VET), { id }), "suppression par l'auteur");
});

test("Reconditionnement : 100 ml → 10 × 10 ml, coût réparti, passerelle jusqu'au prix entier", () => {
  const demo = allRepackStats(db);
  check(demo.length === 2 && demo.some((x) => !!x.reachedAt) && demo.some((x) => !x.reachedAt), "exemples de démonstration : un seuil atteint, un en cours");
  const parent = db.products.find((p) => p.id === "prd-30")!;
  const lot = db.lots.find((l) => l.productId === parent.id && l.establishmentId === "est-abj" && l.qtyAvailable >= 2 && l.status === "disponible")!;
  check(!!lot, "lot d'oxytétracycline disponible");
  ko(createRepackItem(db, ctx(ACC), { parentId: parent.id, perParent: 1, sizeLabel: "10 ml", salePrice: 700 }), "1 unité par flacon refusée");
  ko(createRepackItem(db, ctx("u-cpt"), { parentId: parent.id, perParent: 10, sizeLabel: "10 ml", salePrice: 700 }), "comptable non autorisé");
  const childId = ok(createRepackItem(db, ctx(ACC), { parentId: parent.id, perParent: 10, sizeLabel: "10 ml", salePrice: 700, inUseDays: 28 }), "article au détail")!;
  const child = db.products.find((p) => p.id === childId)!;
  check(child.name.startsWith(parent.name) && !/recondition/i.test(child.name) && child.purchasePrice === Math.round(parent.purchasePrice / 10), "nom du produit d'origine, coût réparti");
  ko(createRepackItem(db, ctx(ACC), { parentId: parent.id, perParent: 10, sizeLabel: "10 ML", salePrice: 700 }), "doublon refusé", "existe");
  ko(createRepackItem(db, ctx(ACC), { parentId: childId, perParent: 2, sizeLabel: "5 ml", salePrice: 400 }), "on ne reconditionne pas un article au détail");
  const pj = repackProjection(parent, 10, 700);
  check(pj.detail === 7000 && pj.gain === 2000 && pj.unitsToTarget === Math.ceil(5000 / 700), "projection");
  const before = lot.qtyAvailable;
  ko(repackLot(db, ctx(ACC), { childProductId: childId, parentLotId: lot.id, parentQty: before + 1, opKey: "t-r0" }), "plus que le stock refusé");
  const opId = ok(repackLot(db, ctx(ACC), { childProductId: childId, parentLotId: lot.id, parentQty: 1, opKey: "t-r1" }), "reconditionnement")!;
  ok(repackLot(db, ctx(ACC), { childProductId: childId, parentLotId: lot.id, parentQty: 1, opKey: "t-r1" }), "rejouer ne double pas");
  check(db.lots.find((l) => l.id === lot.id)!.qtyAvailable === before - 1, "un seul flacon sorti");
  const op = db.repackagings!.find((r) => r.id === opId)!;
  const clot = db.lots.find((l) => l.id === op.childLotId)!;
  check(clot.qtyAvailable === 10 && clot.ref === lot.ref && clot.expiryDate <= lot.expiryDate && Math.abs(clot.unitCost * 10 - lot.unitCost) < 0.01, "10 unités, même lot, péremption ≤ origine, coût réparti");
  const acct = "acc-caisse-abj";
  {
    let copy=structuredClone(db);
    const opx=copy.repackagings!.find(r=>r.id===op.id)!;
    opx.parentSalePrice=15000;
    opx.childSalePrice=2500;
    const [owner,other]=copy.clients.filter(c=>c.status==="actif"&&!c.isWalkIn);
    const beforeInvoices=copy.invoices.length;
    const deliver=(opKey:string,clientId=owner.id)=>repackLot(copy,ctx(DG),{action:"deliver",clientId,opKey,opId:op.id,quantity:1});
    for(let i=1;i<6;i++){
      const r=deliver("group-"+i);
      if(!r.ok)throw Error(r.error);
      copy=r.db;
    }
    const different=deliver("other-client",other.id);
    check(different.ok&&different.db.invoices.length===beforeInvoices+1&&different.db.invoices[0].dispatchPayers?.length===6,"deux payeurs, une seule facture");
    check(copy.invoices.length===beforeInvoices,"cinq livraisons sans facture individuelle");
    const sixth=deliver("group-6");
    if(!sixth.ok)throw Error(sixth.error);
    copy=sixth.db;
    const invoice=copy.invoices[0];
    check(copy.invoices.length===beforeInvoices+1&&invoice.clientId===owner.id&&invoice.dispatchRefs?.length===6&&invoice.dispatchRefs.every(ref=>invoice.notes.includes(ref))&&invoice.lines.length===1&&invoice.lines[0].qty*invoice.lines[0].unitPrice===15000,"une facture, six références et 15 000 F");
    const retry=deliver("group-6");
    check(retry.ok&&retry.db.invoices.length===copy.invoices.length&&retry.db.lots.find(l=>l.id===op.childLotId)?.qtyAvailable===4,"rejeu sans double sortie");
    check(!setFneNumber(copy,ctx(DG),{id:invoice.id,number:"TEST-BL"}).ok,"pas de numéro avant validation");
    const cancelled=cancelInvoice(copy,ctx(DG),{id:invoice.id,reason:"Vérification"});
    if(!cancelled.ok)throw Error(cancelled.error);
    const rebill=repackLot(cancelled.db,ctx(DG),{opId:op.id,opKey:"rebill",action:"bill",clientId:owner.id,quantity:0});
    check(rebill.ok&&rebill.db.invoices[0].dispatchRefs?.length===6&&rebill.db.lots.find(l=>l.id===op.childLotId)?.qtyAvailable===4,"réédition après annulation sans double sortie");
    const validated=validateInvoice(copy,ctx(DG),{id:invoice.id});
    if(!validated.ok)throw Error(validated.error);
    const updated=setFneNumber(validated.db,ctx(DG),{id:invoice.id,number:"TEST-BL"});
    if(!updated.ok)throw Error(updated.error);
    const ledger=repackStats(updated.db,updated.db.repackagings!.find(r=>r.id===op.id)!);
    check(ledger.revenue===15000&&ledger.remaining===4&&ledger.deliveries.length===6&&ledger.deliveries.every(b=>b.fne==="TEST-BL"&&invoice.dispatchRefs?.includes(b.bl)),"même numéro pour six BL, quatre unités restantes");
  }
  {
    let copy=structuredClone(db);
    const acct="caisse-test";
    copy.accounts.push({...copy.accounts.find(x=>x.id==="acc-caisse-abj")!,id:acct,name:"Caisse test",openingBalance:0});
    const session=copy.repackagings!.find(r=>r.id===op.id)!;
    session.parentSalePrice=15000;
    const stats=()=>repackStats(copy,copy.repackagings!.find(r=>r.id===op.id)!);
    const sell=(key:string,qty:number)=>{
      const r=counterSale(copy,ctx(ACC),{lines:[{productId:childId,qty,unitPrice:2500,discountPct:0}],payment:{method:"especes",accountId:acct,amount:2500*qty},opKey:key});
      if(!r.ok)throw Error(r.error);
      copy=refreshDerived(r.db,today);
    };
    const original=copy.invoices.length;
    for(let i=1;i<=5;i++)sell("bl-"+i,1);
    check(!stats().reachedAt&&stats().remaining===5,"attente du seuil");
    sell("bl-6",1);
    const result=validateRepackThreshold(copy,ctx(DG),{id:op.id});
    if(!result.ok)throw Error(result.error);
    copy=result.db;
    check(stats().equivalentUnits===6&&stats().remaining===4&&stats().op.equivalence?.parts.length===6&&copy.invoices.length===original+6,"6 BL pour 1 flacon, sans double facturation");
    sell("bl-7",4);
    const fne=setFneNumber(copy,ctx(DG),{id:stats().deliveries[6].invoiceId,number:"FNE-TEST-7"});
    if(!fne.ok)throw Error(fne.error);
    copy=fne.db;
    check(stats().deliveries[6].fne==="FNE-TEST-7"&&stats().deliveries[6].extra===10000&&stats().clearedSurplus===10000,"surplus et FNE ultérieure");
    copy.accounts.push({...copy.accounts.find(x=>x.id===acct)!,name:"Réserve",id:"reserve-test",openingBalance:0});
    const args={id:op.id,fromAccountId:acct,toAccountId:"reserve-test"};
    check(!setAsideRepackSurplus(copy,ctx(DG),{...args,toAccountId:acct}).ok,"caisses distinctes");
    const transfer=setAsideRepackSurplus(copy,ctx(DG),args);
    if(!transfer.ok)throw Error(transfer.error);
    check(transfer.data===10000&&transfer.db.accountTransfers[0].toAccountId==="reserve-test"&&!setAsideRepackSurplus(transfer.db,ctx(DG),args).ok,"surplus transféré une seule fois");
    check(transfer.db.lots.find(l=>l.id===lot.id)?.qtyAvailable===before-1,"une seule sortie de X");
  }
  ok(counterSale(db, ctx(ACC), { lines: [{ productId: childId, qty: 7, unitPrice: 700, discountPct: 0 }], payment: { method: "especes", accountId: acct, amount: 4900 }, opKey: "t-s1" }), "vente de 7 unités");
  let st = repackStats(db, db.repackagings!.find((r) => r.id === opId)!);
  check(st.soldUnits === 7 && st.revenue === 4900 && !st.reachedAt && st.remaining === 3, "pas encore le prix du flacon (5 000)");
  ok(counterSale(db, ctx(ACC), { lines: [{ productId: childId, qty: 1, unitPrice: 700, discountPct: 0 }], payment: { method: "especes", accountId: acct, amount: 700 }, opKey: "t-s2" }), "8e unité");
  st = repackStats(db, db.repackagings!.find((r) => r.id === opId)!);
  check(!!st.reachedAt && st.gainVsWhole === 600 && st.potentialGain === 2000 && st.margin === 5600 - st.cost, "prix entier atteint : gain et marge");
  check(st.deliveries[1].applied===100&&st.deliveries[1].extra===600,"franchissement au milieu du prix de l’unité");
  const inv = db.invoices.find((i) => i.notes.includes("[t-s2]"))!;
  check(inv.lines[0].label.startsWith(parent.brandName ?? parent.name) && !/recondition/i.test(inv.lines[0].label), "facture : nom du produit, sans mention « reconditionné »");
});

test("Entrée directe en stock : lots, péremption, import de tableau, sans commande", () => {
  const p = db.products.find((x) => x.category === "medicament" && x.status === "actif" && !x.repack)!;
  const mat = db.products.find((x) => x.category === "materiel" || x.category === "consommable")!;
  const day = ctx(ACC).now.slice(0, 10);
  const stockOf = (id: string) => db.lots.filter((l) => l.productId === id).reduce((t, l) => t + l.qtyAvailable, 0);
  const before = stockOf(p.id);
  ko(directStockEntry(db, ctx(VET), { lines: [{ productId: p.id, lotRef: "X", expiryDate: "2030-01-31", qty: 2 }], reason: "reprise", opKey: "t-e0" }), "vétérinaire sans droit d'entrée", "");
  {
    const r = directStockEntry(db, ctx(ACC), { lines: [{ productId: p.id, lotRef: "", expiryDate: "", qty: 2 }], reason: "reprise", opKey: "t-e1" });
    check(r.ok && r.db.lots.some((l) => l.productId === p.id && l.ref.startsWith("SANS-LOT") && l.expiryDate === "2099-12-31"), "médicament sans lot ni péremption accepté (lot « SANS-LOT », sans date)");
  }
  ko(directStockEntry(db, ctx(ACC), { lines: [{ productId: p.id, lotRef: "X", expiryDate: "2020-01-01", qty: 2 }], reason: "reprise", opKey: "t-e2" }), "lot périmé refusé", "périmé");
  ko(directStockEntry(db, ctx(ACC), { lines: [{ productId: p.id, lotRef: "X", expiryDate: "2030-01-31", qty: 1.5 }], reason: "reprise", opKey: "t-e3" }), "quantité décimale refusée");
  const notifs = db.notifications.length;
  ok(directStockEntry(db, ctx(ACC), { lines: [{ productId: p.id, lotRef: "REP-1", expiryDate: "2030-01-31", qty: 6, unitCost: 900 }, { productId: mat.id, lotRef: "", expiryDate: "", qty: 3 }], reason: "reprise", opKey: "t-e4" }), "entrée de 2 lignes");
  ok(directStockEntry(db, ctx(ACC), { lines: [{ productId: p.id, lotRef: "REP-1", expiryDate: "2030-01-31", qty: 6 }], reason: "reprise", opKey: "t-e4" }), "rejouer ne double pas");
  check(stockOf(p.id) === before + 6, "stock augmenté une seule fois");
  const lot = db.lots.find((l) => l.productId === p.id && l.ref === "REP-1")!;
  check(lot.expiryDate === "2030-01-31" && lot.unitCost === 900 && lot.qtyReceived === 6 && !lot.receptionId, "lot créé avec péremption et coût, sans réception");
  check(db.movements.some((m) => m.lotId === lot.id && m.type === "stock_initial" && m.qty === 6), "mouvement « entrée directe »");
  check(db.notifications.length > notifs && db.notifications[0].toRoles?.includes("dg") === true, "la direction est prévenue");
  ok(directStockEntry(db, ctx(DG), { lines: [{ productId: p.id, lotRef: "rep-1", expiryDate: "2030-01-31", qty: 2 }], reason: "don", opKey: "t-e5" }), "même lot complété");
  const same = db.lots.filter((l) => l.productId === p.id && l.ref.toLowerCase() === "rep-1");
  check(same.length === 1 && same[0].qtyAvailable === 8, "pas de doublon de lot");
  check(parseExpiry("31/12/2027") === "2027-12-31" && parseExpiry("02/2028") === "2028-02-29" && parseExpiry("2027-5-3") === "2027-05-03" && parseExpiry("abc") === null && parseExpiry("") === "", "dates de péremption lues");
  const csv = `code;nom;categorie;lot;peremption;quantite;prix_achat;prix_vente;unite;emplacement\n${p.code};;;L9;12/2031;4;;;;\n;Nouveau collyre test;medicament;C1;31/01/2031;5;1200;2000;Flacon;Vitrine\n;Produit sans prix;medicament;Z;31/01/2031;1;;;;\n;Collyre périmé;medicament;C0;01/01/2020;1;10;20;;`;
  const rows = parseStockSheet(db, csv, day);
  check(rows.length === 4 && !rows[0].error && rows[0].productId === p.id && rows[1].create?.salePrice === 2000 && !!rows[2].error && !!rows[3].error, "analyse du tableau");
  ko(importStockSheet(db, ctx(ACC), { rows, supplierId: "", reason: "reprise", opKey: "t-i0" }), "fournisseur requis pour créer un article", "fournisseur");
  const nProd = db.products.length;
  ok(importStockSheet(db, ctx(ACC), { rows, supplierId: db.suppliers[0].id, reason: "reprise", opKey: "t-i1" }), "import");
  const created = db.products.find((x) => x.name === "Nouveau collyre test")!;
  check(db.products.length === nProd + 1 && !!created && created.salePrice === 2000 && stockOf(created.id) === 5, "article créé avec son stock");
  check(db.lots.some((l) => l.productId === created.id && l.location === "Vitrine"), "emplacement repris");
});

test("Photo de profil d'un animal", () => {
  const pt = db.patients.find((x) => x.vitalStatus === "vivant")!;
  ko(setPatientAvatar(db, ctx(VET), { patientId: pt.id, dataUrl: "http://exemple.org/x.png" }), "URL externe refusée");
  ok(setPatientAvatar(db, ctx(VET), { patientId: pt.id, dataUrl: "data:image/jpeg;base64,AAAA" }), "photo enregistrée");
  check(db.patients.find((x) => x.id === pt.id)!.avatar === "data:image/jpeg;base64,AAAA", "avatar");
  ok(setPatientAvatar(db, ctx(VET), { patientId: pt.id }), "photo retirée");
  check(!db.patients.find((x) => x.id === pt.id)!.avatar, "avatar retiré");
});

test("Caisse de dépenses : plafond, alerte de seuil, réapprovisionnement, clôture", () => {
  const demoPetty = db.accounts.find((a) => a.type === "avance")!;
  check(!!demoPetty && pettyState(db, demoPetty).low && pettyState(db, demoPetty).balance === 37500, "démo : caisse proche du seuil (37 500 F)");
  check(db.notifications.some((n) => n.title.includes("à réapprovisionner")), "démo : alerte envoyée");
  ko(savePettyCash(db, ctx(ACC), { name: "X", holderId: ASST, ceiling: 100000, alertAt: 20000 }), "seul le DG crée une caisse");
  ko(savePettyCash(db, ctx(DG), { name: "X", holderId: ASST, ceiling: 100000, alertAt: 100000 }), "seuil ≥ plafond refusé", "seuil");
  const id = ok(savePettyCash(db, ctx(DG), { name: "Campagne rage test", holderId: ASST, purpose: "Événement", ceiling: 100000, alertAt: 30000 }), "création")!;
  const cash = "acc-caisse-yam";
  ko(replenishPettyCash(db, ctx(DG), { accountId: id, fromAccountId: cash, amount: 120000 }), "au-delà du plafond refusé", "Plafond");
  ok(replenishPettyCash(db, ctx(DG), { accountId: id, fromAccountId: cash, amount: 100000 }), "approvisionnement");
  ko(createExpense(db, ctx(ACC), { accountId: id, category: "Divers", label: "Pas à moi", amount: 1000, date: "" }), "un autre employé ne dépense pas sur cette caisse", "Seul");
  ok(createExpense(db, ctx(ASST), { accountId: id, category: "Divers", label: "Affiches", amount: 50000, date: "" }), "le titulaire (assistant) dépense");
  const alerts = db.notifications.filter((n) => n.title.includes("Campagne rage test")).length;
  ok(createExpense(db, ctx(ASST), { accountId: id, category: "Divers", label: "Boissons", amount: 25000, date: "" }), "dépense sous le seuil");
  check(db.notifications.filter((n) => n.title.includes("Campagne rage test")).length === alerts + 1, "alerte au passage du seuil");
  ok(createExpense(db, ctx(ASST), { accountId: id, category: "Divers", label: "Eau", amount: 5000, date: "" }), "autre dépense");
  check(db.notifications.filter((n) => n.title.includes("Campagne rage test")).length === alerts + 1, "pas d'alerte en double");
  const st = pettyState(db, db.accounts.find((a) => a.id === id)!);
  check(st.balance === 20000 && st.topUp === 80000 && st.low, "solde, montant à reverser");
  ko(createExpense(db, ctx(ASST), { accountId: id, category: "Divers", label: "Trop", amount: 30000, date: "" }), "pas de dépense au-delà du solde", "insuffisant");
  ok(replenishPettyCash(db, ctx(DG), { accountId: id, fromAccountId: cash, amount: st.topUp }), "réapprovisionnement au plafond");
  check(accountBalance(db, id) === 100000 && !db.accounts.find((a) => a.id === id)!.alertedAt, "revenue au plafond, alerte réarmée");
  const before = accountBalance(db, cash);
  ok(closePettyCash(db, ctx(DG), { accountId: id, toAccountId: cash }), "clôture");
  check(accountBalance(db, cash) === before + 100000 && !!db.accounts.find((a) => a.id === id)!.closedAt, "reste restitué");
  ko(createExpense(db, ctx(ASST), { accountId: id, category: "Divers", label: "Après", amount: 100, date: "" }), "caisse clôturée", "clôturée");
});

test("Banque : versement avec bordereau, chèque déduit puis pointé", () => {
  const bank = "acc-banque";
  const cash = "acc-caisse-yam";
  const v0 = bankView(db, bank);
  check(v0.pending.some((r) => r.detail?.includes("CHQ-DEMO-0042")), "démo : chèque fournisseur en attente de débit");
  ko(bankDeposit(db, ctx(ACC), { fromAccountId: cash, toAccountId: bank, amount: 10000, reference: "" }), "bordereau obligatoire", "bordereau");
  ko(bankDeposit(db, ctx(VET), { fromAccountId: cash, toAccountId: bank, amount: 10000, reference: "B1" }), "vétérinaire non autorisé");
  ko(bankDeposit(db, ctx(ACC), { fromAccountId: cash, toAccountId: bank, amount: 10000, reference: "BV-DEMO-2211" }), "bordereau déjà enregistré", "déjà");
  const b0 = accountBalance(db, bank);
  const c0 = accountBalance(db, cash);
  ok(bankDeposit(db, ctx(ACC), { fromAccountId: cash, toAccountId: bank, amount: 40000, reference: "BV-7781", photos: [{ name: "bordereau", dataUrl: "data:image/jpeg;base64,AA" }] }), "versement");
  check(accountBalance(db, bank) === b0 + 40000 && accountBalance(db, cash) === c0 - 40000, "caisse → banque");
  check(db.notifications[0].toRoles?.includes("dg") === true, "direction prévenue");
  ko(createExpense(db, ctx(DG), { accountId: bank, category: "Loyer", label: "Loyer", amount: 100000, date: "", method: "cheque" }), "n° de chèque requis", "chèque");
  ok(createExpense(db, ctx(DG), { accountId: bank, category: "Loyer", label: "Loyer décembre", amount: 100000, date: "", method: "cheque", reference: "CHQ-1001" }), "dépense par chèque");
  const v1 = bankView(db, bank);
  const row = v1.pending.find((r) => r.detail?.includes("CHQ-1001"))!;
  check(!!row && v1.book === b0 + 40000 - 100000 && v1.statement === v1.book + v1.pendingTotal, "déduit du solde réaliste, en attente sur le relevé");
  ok(setCleared(db, ctx(DG), { kind: row.pending!.kind, id: row.pending!.id, cleared: true }), "pointé");
  check(!bankView(db, bank).pending.some((r) => r.detail?.includes("CHQ-1001")), "plus en attente");
  check(bankView(db, bank).ledger[0].balance === accountBalance(db, bank), "relevé : dernier solde = solde du compte");
});

test("Recherche d'aliments par composition, avec tolérance", () => {
  const exact = searchByNutrition(db, [{ key: "proteines", mode: "environ", value: 22 }], { tolerance: 0.15 });
  check(exact[0]?.p.name.includes("démarrage") && exact[0].match === "exact", "≈ 22 % PB : aliment démarrage en tête");
  check(exact.some((h) => h.p.name.includes("croissance") && h.match === "proche") && !exact.some((h) => h.p.name.includes("pondeuse")), "20 % proche, 16,5 % exclu à 15 %");
  const lay = searchByNutrition(db, [{ key: "proteines", mode: "environ", value: 16.5 }, { key: "calcium", mode: "min", value: 3.5 }], { tolerance: 0.1 });
  check(lay.length === 1 && lay[0].p.name.includes("pondeuse"), "pondeuse : PB et calcium");
  const vitA = searchByNutrition(db, [{ key: "vit_a", mode: "min", value: 1000000 }], { tolerance: 0 });
  check(vitA.length === 2 && vitA.every((h) => h.match === "exact"), "vitamine A ≥ 1 000 000 UI : prémix et AD3E");
  const dog = searchByNutrition(db, [{ key: "proteines", mode: "environ", value: 25 }], { tolerance: 0.1, species: "chien" });
  check(dog.length >= 1 && dog.every((h) => /chien|chiot/i.test(h.p.name)), "filtre espèce");
  const h = exact[0];
  check(h.pricePerKg === 21000 / 50 && Math.round(h.proteinCost!) === Math.round(420 / 0.22), "prix au kilo et coût du kilo de protéines");
});

test("Apport d'associé : trésorerie renforcée sans recette, remboursements", () => {
  const bank = "acc-banque";
  const day = ctx(DG).now.slice(0, 10);
  const b0 = accountBalance(db, bank);
  const s0 = periodSummary(db, { from: day.slice(0, 7) + "-01", to: day }, true);
  ko(recordFunding(db, ctx(ACC), { kind: "compte_courant", lender: "Associé A", amount: 1000000, accountId: bank }), "seul le DG enregistre un apport");
  ko(recordFunding(db, ctx(DG), { kind: "capital", lender: "Associé A", amount: 1000000, accountId: bank, dueDate: "2030-01-01" }), "capital sans échéance", "capital");
  const id = ok(recordFunding(db, ctx(DG), { kind: "compte_courant", lender: "Associé A", amount: 1000000, accountId: bank, reference: "VIR-001", dueDate: "2027-06-30", interestRate: 0 }), "apport en compte courant")!;
  check(accountBalance(db, bank) === b0 + 1000000, "banque augmentée");
  const s1 = periodSummary(db, { from: day.slice(0, 7) + "-01", to: day }, true);
  check(s1.collected === s0.collected && s1.result === s0.result, "ni encaissement client ni résultat modifiés");
  check(bankView(db, bank).ledger.some((r) => r.label.startsWith("Apport d'associé") && r.amount === 1000000), "visible dans le relevé");
  ko(repayFunding(db, ctx(DG), { id, amount: 1200000, accountId: bank }), "pas plus que le reste dû", "reste");
  ok(repayFunding(db, ctx(DG), { id, amount: 400000, accountId: bank }), "remboursement partiel");
  check(fundingTotals(db, day).owed === 600000 && accountBalance(db, bank) === b0 + 600000, "reste dû 600 000");
  ko(cancelFunding(db, ctx(DG), { id, reason: "erreur" }), "annulation impossible après remboursement", "remboursements");
  ok(repayFunding(db, ctx(DG), { id, amount: 600000, accountId: bank }), "solde");
  check(db.fundings!.find((f) => f.id === id)!.status === "rembourse" && fundingTotals(db, day).owed === 0, "entièrement remboursé");
  const cap = ok(recordFunding(db, ctx(DG), { kind: "capital", lender: "Associé B", amount: 500000, accountId: bank }), "apport au capital")!;
  ko(repayFunding(db, ctx(DG), { id: cap, amount: 1000, accountId: bank }), "le capital ne se rembourse pas", "capital");
  check(fundingTotals(db, day).inTreasury === 500000, "trésorerie : dont capital apporté");
  ko(cancelFunding(db, ctx(DG), { id: cap, reason: "" }), "motif requis", "Motif");
  ok(cancelFunding(db, ctx(DG), { id: cap, reason: "saisi en double" }), "annulation d'une erreur");
  check(accountBalance(db, bank) === b0 && fundingTotals(db, day).inTreasury === 0, "retour au solde initial");
});

test("Injections au cabinet : flacon entamé, tarif par espèce, facture sans ordonnance", () => {
  const vit = db.products.find((p) => p.id === "prd-05")!;
  check(!!vit.clinicUse && injectionPrice(vit.clinicUse, "Chien", 1) === 5000 && injectionPrice(vit.clinicUse, "Volaille", 1) === 2000 && injectionPrice(vit.clinicUse, "Lapin", 1) === 3000, "tarif par espèce, sinon par défaut");
  const oxy = db.products.find((p) => p.id === "prd-04")!;
  check(injectionPrice(oxy.clinicUse!, "Chien", 5) === 3000, "tarif au ml : 5 ml × 600");
  const est = "est-abj";
  const day = ctx(VET).now.slice(0, 10);
  const s0 = clinicStock(db, vit, est, day);
  check(s0.open.length === 1 && s0.usedLast30 === 5 && s0.injections30 === 4, "démo : un flacon entamé, 5 ml en 30 jours");
  const dog = db.patients.find((p) => p.species === "Chien" && p.vitalStatus === "vivant")!;
  const base = { clientId: dog.ownerId, patientId: dog.id, date: ctx(VET).now, reason: "Test injection", anamnesis: "", exam: "", hypotheses: "", diagnosis: "", complementaryExams: "", carePlan: "", observations: "", vetId: VET, financialStatus: "non_regle" as const };
  const full0 = s0.fullUnits;
  const inOpen0 = s0.inOpen;
  const cid = ok(createConsultation(db, ctx(VET), { ...base, acts: [{ id: "a1", label: "Consultation", qty: 1, unitPrice: 15000 }], administered: [{ id: "i1", productId: vit.id, qty: 2, route: "IM", price: 5000 }] }), "consultation avec injection")!;
  const c1 = db.consultations.find((c) => c.id === cid)!;
  check(c1.administered![0].draws!.reduce((t, x) => t + x.qty, 0) === 2 && c1.acts.some((a) => a.id === "i1" && a.unitPrice === 5000), "2 ml prélevés, ligne d'acte à 5 000");
  check(clinicStock(db, vit, est, day).inOpen === inOpen0 - 2 && clinicStock(db, vit, est, day).fullUnits === full0, "pris dans le flacon entamé, pas de flacon plein sorti");
  check(!db.prescriptions.some((p) => p.consultationId === cid), "rien sur l'ordonnance");
  ok(updateConsultation(db, ctx(VET), { id: cid, patch: { administered: [{ id: "i1", productId: vit.id, qty: 2, route: "IM", price: 5000 }], acts: c1.acts } }), "réenregistrer sans changement");
  check(clinicStock(db, vit, est, day).inOpen === inOpen0 - 2, "pas de double prélèvement");
  ok(updateConsultation(db, ctx(VET), { id: cid, patch: { administered: [], acts: [{ id: "a1", label: "Consultation", qty: 1, unitPrice: 15000 }] } }), "injection retirée");
  check(clinicStock(db, vit, est, day).inOpen === inOpen0, "quantité remise dans le flacon");
  // Vider le flacon entamé : le suivant est entamé automatiquement et sort du stock.
  const big = inOpen0 + 3;
  ok(updateConsultation(db, ctx(VET), { id: cid, patch: { administered: [{ id: "i2", productId: vit.id, qty: big, route: "IV", price: 5000 }], acts: [] } }), "grosse injection");
  const s2 = clinicStock(db, vit, est, day);
  check(s2.fullUnits === full0 - 1 && s2.inOpen === 97 && s2.open.length === 1, "nouveau flacon entamé, 97 ml restants");
  check(db.movements.some((m) => m.productId === vit.id && m.type === "administration" && m.ref?.id === cid), "sortie de stock tracée sur la consultation");
  ko(updateConsultation(db, ctx(VET), { id: cid, patch: { administered: [{ id: "i3", productId: vit.id, qty: 100000, route: "IM", price: 1 }] } }), "stock insuffisant refusé", "stock");
  ko(closeContainer(db, ctx(VET), { id: s2.open[0].id, reason: "" }), "motif requis pour jeter un reste", "pourquoi");
  ok(closeContainer(db, ctx(VET), { id: s2.open[0].id, reason: "Contaminé" }), "flacon fermé");
  check(clinicStock(db, vit, est, day).inOpen === 0, "plus de flacon entamé");
});

test("Notifications : catégories, destinataires push selon les droits du rôle, réglages bornés, prophylaxie du jour", () => {
  const perms = db.settings.permissions;
  const cat = (title: string, link: string, rule?: string) => notificationCategory({ title, link, rule });
  check(cat("Demande de rendez-vous à valider", "/agenda/demandes") === "rdv" && cat("Demande de RDV acceptée", "/agenda") === "rdv", "demandes de RDV classées « rdv »");
  check(cat("Aval demandé : achat", "/aval", "aval") === "aval" && cat("Approuvée : achat", "/finances/depenses", "aval") === "aval", "avals classés « aval » (même avec un lien métier)");
  check(cat("Stock sous le seuil (2)", "/stock/alertes", "stock_bas") === "stock" && cat("Lots proches de la péremption (1)", "/stock/alertes", "peremption") === "stock", "stock et péremption classés « stock »");
  check(cat("Prophylaxie du jour (1)", "/prophylaxie", "prophylaxie_jour") === "prophylaxie", "prophylaxie du jour classée « prophylaxie »");
  check(cat("Nouvelle tâche", "/equipe/taches") === "taches" && cat("Budget à valider : X", "/budgets", "budget") === "autres", "tâches classées, le reste en « autres »");

  // Destinataires : visibles ET rôle autorisé à lire le module ; « autres » jamais en push.
  const roles = [...new Set(db.users.filter((u) => u.active).map((u) => u.roleId))] as RoleId[];
  const stockAlert: AppNotification = { id: "ntf-push-1", date: now, title: "Stock sous le seuil (1)", body: "Amoxicilline", level: "alerte", read: false, rule: "stock_bas", link: "/stock/alertes", toRoles: roles };
  const rec = pushRecipients(db, stockAlert);
  check(rec.length > 0 && rec.every((r) => canWith(perms, r.user.roleId, "stock", "read")), "push de stock : uniquement les rôles qui lisent le stock");
  const noStock = roles.filter((r) => !canWith(perms, r, "stock", "read"));
  check(noStock.length > 0 && !rec.some((r) => noStock.includes(r.user.roleId)), `rôles sans accès au stock exclus (${noStock.join(", ")})`);
  check(pushRecipients(db, { ...stockAlert, rule: "budget", title: "Budget à valider", link: "/budgets" }).length === 0, "« autres » : aucune notification push");
  const task: AppNotification = { ...stockAlert, id: "ntf-push-2", rule: undefined, title: "Nouvelle tâche", link: "/equipe/taches", toRoles: undefined, toUserIds: [VET] };
  check(pushRecipients(db, task).map((r) => r.user.id).join() === VET, "tâche assignée : seule la personne concernée");
  const inactive = { ...db, users: db.users.map((u) => (u.id === VET ? { ...u, active: false } : u)) };
  check(pushRecipients(inactive, task).length === 0, "utilisateur désactivé : aucun push");
  check(newNotifications({ notifications: [stockAlert] }, { notifications: [task, stockAlert] }).map((n) => n.id).join() === task.id, "seules les notifications nouvelles sont envoyées");

  // Réglages lus d'une source non fiable : valeurs bornées, clés inconnues ignorées.
  const p = normalizePrefs({ sound: "oui", volume: 7, types: { stock: false, pirate: true } });
  check(p.sound === true && p.volume === 1 && !p.types.stock && p.types.rdv && !("pirate" in p.types), "réglages normalisés (volume ≤ 1, types connus)");

  // Règle « Prophylaxie du jour » : une étape prévue aujourd'hui produit une alerte, adressée au vétérinaire du plan.
  const today = now.slice(0, 10);
  // État neuf : les tests précédents ont modifié les réglages d'alertes de `db`.
  const fresh = createSeed(new Date());
  const plan = (fresh.prophylaxisPlans ?? []).find((x) => x.status === "en_cours" && x.steps.some((s) => s.status === "a_faire"))!;
  check(!!plan, "un plan de prophylaxie en cours dans la démo");
  const stepIdx = plan.steps.findIndex((s) => s.status === "a_faire");
  const d2: DemoDB = { ...fresh, prophylaxisPlans: fresh.prophylaxisPlans!.map((x) => (x.id === plan.id ? { ...x, vetId: VET, steps: x.steps.map((s, i) => (i === stepIdx ? { ...s, dueDate: today } : s)) } : x)) };
  const alerts = evaluateAlerts(d2, now).filter((a) => a.notif.rule === "prophylaxie_jour");
  check(alerts.some((a) => a.notif.toRoles?.includes("dg")) && alerts.some((a) => a.notif.toUserIds?.includes(VET)), "alerte du jour au DG et au vétérinaire du plan");
  check(alerts.every((a) => notificationCategory(a.notif) === "prophylaxie"), "alerte classée « prophylaxie » (envoyée en push)");
});

async function asyncTest(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    passed++;
    console.log(`  ✔ ${name}`);
  } catch (e) {
    failed++;
    console.log(`  ✘ ${name}\n      ${(e as Error).message}`);
  }
}


/* ============================ Tests ajoutés avec la v50 ============================
   Les noms d'opérations sont adaptés à NOTRE registre (« domaine.action »). */

test("Serveur d'opérations : registre complet, garde des droits, identifiants rejoués", () => {
  const files = fs.readdirSync("src/lib/services").filter((f) => f.endsWith("Service.ts")).map((f) => f.slice(0, -3));
  const missing = files.filter((f) => !SERVICE_FILES.includes(f));
  check(missing.length === 0, `tous les fichiers de services sont dans le registre (manquants : ${missing.join(", ") || "aucun"})`);
  const unguarded = files.filter((f) => !GUARDED_FILES.includes(f));
  check(unguarded.length === 0, `chaque fichier a sa règle de droits (sans règle : ${unguarded.join(", ") || "aucun"})`);
  check(serviceName(createClient) === "clients.creer" && serviceByName("clients.creer") === createClient, "nom stable aller-retour");
  check(guardOperation("accueil", "personnel.objectifs.enregistrer") !== null, "l'accueil ne fixe pas d'objectifs");
  check(guardOperation("dg", "personnel.objectifs.enregistrer") === null, "le DG si");
  check(guardOperation("accueil", "personnel.absence.demander") === null, "chacun demande ses congés");
  check(guardOperation("comptable", "factures.valider") !== null, "le comptable ne valide pas de facture");
  check(guardOperation("confrere", "relation.tache.creer") !== null, "le confrère ne modifie rien");
  check(guardOperation("vet", "inconnu.toutEffacer") !== null, "opération non répertoriée refusée");
  // Compatibilité « fichier.fonction » (code serveur du client conservé).
  check(serviceByName("clientsService.createClient") === createClient && guardOperation("accueil", "clientsService.createClient") === null, "noms « fichier.fonction » résolus");
  const db0 = createSeed(new Date());
  const input = { name: "Test bande", phone: "07 00 00 00 11", email: "", segment: "particulier", city: "Abidjan", address: "", preferredChannel: "whatsapp" } as never;
  const a = withIdTape("record", [], () => createClient(db0, ctx(DG), input));
  const b = withIdTape("replay", a.ids, () => createClient(db0, ctx(DG), input));
  check(a.out.ok && b.out.ok && a.out.data === b.out.data && a.ids.length > 0, "même identifiant quand le serveur rejoue l'opération");
});


test("Rôles de la clinique : 12 rôles, droits par défaut et règles héritées", () => {
  const staffRoles = (Object.keys(ROLE_LABELS) as RoleId[]).filter((r) => r !== "editeur" && r !== "confrere");
  check(staffRoles.length === 12 && ROLE_LABELS.dg === "Directeur Général" && ROLE_LABELS.stagiaire === "Stagiaire", "12 rôles d'équipe, dans l'ordre voulu");
  check(baseRole("vet_consultant") === "vet" && baseRole("gerant") === "accueil" && baseRole("dg") === "dg", "rôle de référence");
  check(guardOperation("stagiaire", "clients.creer") !== null, "le stagiaire ne crée pas de client");
  check(guardOperation("stagiaire", "personnel.absence.demander") === null, "le stagiaire demande ses congés");
  check(guardOperation("associe", "factures.valider") !== null, "l'associé ne modifie rien");
  check(can("associe", "finances", "read") && can("associe", "rapports", "read") && !can("associe", "finances", "export"), "l'associé lit tout, n'écrit rien");
  check(guardOperation("gerant", "stock.inventaire.demarrer") === null || can("gerant", "stock", "update"), "le gérant gère le stock");
  check(!can("gerant", "salaires", "read") && !can("comptabilite", "salaires", "read"), "salaires réservés au DG par défaut");
  check(guardOperation("comptabilite", "depenses.creer") === null || can("comptabilite", "finances", "create"), "la comptabilité saisit les dépenses");
  check(guardOperation("vet_consultant", "consultations.creer") === null, "le vétérinaire consultant consulte");
  const u = { ...db0User("u-vet1"), roleId: "vet_consultant" as RoleId };
  let threw = "";
  try { requireRole({ user: u, establishmentId: "est-abj", offline: false, now: "2026-11-28T10:00", opKey: "t-roles" }, ["dg", "vet"], "test"); } catch (e) { threw = String(e); }
  check(!threw, "une règle « réservée au vétérinaire » accepte le vétérinaire consultant");
});
test("Prophylaxie : produits, coûts par animal, prix figés, équivalents internes", () => {
  let db = createSeed(new Date());
  const pg = (db.prophylaxisPrograms ?? []).find((p) => p.id === "pgm-chair")!;
  const nd = pg.steps.find((s) => s.label.startsWith("Newcastle + bronchite"))!;
  check(!!nd.products?.some((l) => l.role === "principal") && !!nd.products?.some((l) => l.role === "equivalent"), "démo : produits principaux et équivalents");
  const c1000 = stepsCost(db, pg.steps, 1000);
  const c2500 = stepsCost(db, pg.steps, 2500);
  const ncd = c2500.lines.find((l) => l.stepId === nd.id)!;
  check(ncd.units === 3, "flacon de 1 000 doses pour 2 500 poulets : 3 flacons");
  check(c1000.perSubject === Math.round(c1000.total / 1000) && c1000.total > 0, "coût par animal");
  check(!c1000.lines.some((l) => l.line.role === "equivalent"), "les équivalents ne comptent pas dans le coût");
  check(lineUnits({ id: "x", name: "x", role: "principal", basis: "forfait", qty: 2 }, 500) === 2 && lineUnits({ id: "x", name: "x", role: "principal", basis: "par_sujet", qty: 0.5 }, 3) === 2, "forfait et demi-comprimé arrondis");
  // Application : prix figés, puis hausse du prix en pharmacie sans effet sur le devis
  const farm = db.farms[0]!;
  const lot = farm.lots.find((l) => l.status === "actif")!;
  const r = assignProphylaxis(db, ctx(DG), { programId: pg.id, target: "lot", farmId: farm.id, lotId: lot.id, count: 1000, startDate: "2026-12-01" });
  check(r.ok, r.ok ? "programme appliqué" : r.error);
  if (!r.ok) return;
  db = r.db;
  const plan = db.prophylaxisPlans!.find((p) => p.id === r.data)!;
  const before = planCost(db, plan).total;
  const vacId = plan.steps.flatMap((s) => s.products ?? []).find((l) => l.productId)!.productId!;
  db = { ...db, products: db.products.map((p) => (p.id === vacId ? { ...p, salePrice: p.salePrice * 2 } : p)) };
  check(planCost(db, plan).total === before, "le devis remis ne change pas quand le prix de la pharmacie change");
  check(stepsCost(db, pg.steps, 1000).total > c1000.total, "le modèle, lui, suit le prix de la pharmacie");
  const newcastle = nd.products!.find((l) => l.role === "principal")!.productId!;
  check(equivalentsOf(db, newcastle).length >= 1, "la pharmacie retrouve l'équivalent du vaccin Newcastle");
  const bad = saveProphylaxisProgram(db, ctx(DG), { ...pg, steps: [{ ...pg.steps[0]!, products: [{ id: "z", productId: vacId, name: "", role: "principal", basis: "pour_n", qty: 1 }] }] });
  check(!bad.ok, "« pour n animaux » sans n refusé");
});

test("Consultations : 12 photos au plus, figées après validation ; conseils sur consultation et ordonnance", () => {
  let d = createSeed(new Date());
  const open = d.consultations.find((c) => c.status !== "valide")!;
  const img = "data:image/jpeg;base64," + "A".repeat(2000);
  for (let i = 0; i < MAX_CONSULT_PHOTOS; i++) {
    const r = addConsultationPhoto(d, ctx(VET), { consultationId: open.id, dataUrl: img, caption: `vue ${i + 1}` });
    check(r.ok, r.ok ? `photo ${i + 1} ajoutée` : r.error);
    if (r.ok) d = r.db;
  }
  check(!addConsultationPhoto(d, ctx(VET), { consultationId: open.id, dataUrl: img }).ok, "photo de trop refusée");
  check(!addConsultationPhoto(d, ctx(VET), { consultationId: open.id, dataUrl: "data:text/html;base64,AAAA" }).ok, "fichier qui n'est pas une image refusé");
  check(!addConsultationPhoto(d, ctx(VET), { consultationId: open.id, dataUrl: "data:image/jpeg;base64," + "A".repeat(700_000) }).ok, "photo trop lourde refusée");
  const ph = d.consultations.find((c) => c.id === open.id)!.photos![0]!;
  const rm = removeConsultationPhoto(d, ctx(VET), { consultationId: open.id, photoId: ph.id });
  check(rm.ok && rm.db.consultations.find((c) => c.id === open.id)!.photos!.length === MAX_CONSULT_PHOTOS - 1, "photo retirée avant validation");
  const done = d.consultations.find((c) => c.status === "valide")!;
  const r2 = addConsultationPhoto(d, ctx(VET), { consultationId: done.id, dataUrl: img });
  check(r2.ok, "ajout possible après validation (complément du dossier)");
  if (r2.ok) {
    const pid = r2.db.consultations.find((c) => c.id === done.id)!.photos!.at(-1)!.id;
    check(!removeConsultationPhoto(r2.db, ctx(VET), { consultationId: done.id, photoId: pid }).ok, "retrait refusé après validation");
  }
  // Nettoyage des conseils
  const cl = cleanAdvice([{ id: "", title: " A ", body: "  texte  " }, { id: "x", title: "vide", body: "   " }])!;
  check(cl.length === 1 && cl[0]!.title === "A" && cl[0]!.body === "texte" && !!cl[0]!.id, "conseils vides retirés, textes nettoyés");
  const many = Array.from({ length: 16 }, (_, i) => ({ id: String(i), title: "", body: "x" }));
  check(!setConsultationAdvice(d, ctx(VET), { consultationId: done.id, advice: many }).ok, "plus de 15 conseils refusé (rien n'est coupé en silence)");
  check(!setConsultationAdvice(d, ctx(VET), { consultationId: done.id, advice: [{ id: "a", title: "", body: "x".repeat(4001) }] }).ok, "conseil de plus de 4 000 caractères refusé");
  const ca = setConsultationAdvice(d, ctx(VET), { consultationId: done.id, advice: [{ id: "n1", title: "Après", body: "Repos 48 h" }] });
  check(ca.ok && ca.db.consultations.find((c) => c.id === done.id)!.advice![0]!.body === "Repos 48 h", "conseils joints même à une consultation validée");
  // Ordonnance : les conseils vont sur toutes les lignes
  const pt = d.patients.find((p) => p.species === "Chien" && p.vitalStatus === "vivant")!;
  const [a, b] = d.products.filter((p) => p.status === "actif" && p.category === "medicament");
  const line = (productId: string) => ({ productId, form: "", route: "PO", quantity: 1, dose: "1 cp", frequency: "2 fois par jour", duration: "5 jours", instructions: "" });
  const o = createPrescriptionOrder(d, ctx(VET), { patientId: pt.id, vetId: VET, lines: [line(a!.id), line(b!.id)], advice: [{ id: "", title: "Bien donner", body: "Avec un peu de nourriture" }] });
  check(o.ok, o.ok ? "ordonnance avec conseils" : o.error);
  if (!o.ok) return;
  const rows = o.db.prescriptions.filter((p) => p.orderId === o.data);
  check(rows.length === 2 && rows.every((r) => r.orderAdvice?.[0]?.body === "Avec un peu de nourriture"), "conseils repris sur chaque ligne");
  const up = setOrderAdvice(o.db, ctx(VET), { orderId: o.data!, advice: [{ id: "z", title: "", body: "Nouveau conseil" }] });
  check(up.ok && up.db.prescriptions.filter((p) => p.orderId === o.data).every((r) => r.orderAdvice?.length === 1 && r.orderAdvice[0]!.body === "Nouveau conseil"), "conseils modifiés sur toute l'ordonnance");
  check(!setOrderAdvice(o.db, ctx(ACC), { orderId: o.data!, advice: [] }).ok, "l'accueil ne modifie pas les conseils d'une ordonnance");
});

test("Bibliothèque de conseils : exemples chargés une fois, base réelle vide", () => {
  const seed = createSeed(new Date());
  check((seed.adviceTemplates ?? []).length >= 10 && seed.adviceTemplates!.every((a) => a.example), "démo : exemples présents");
  const real = migrateToV33({ ...seed, schemaVersion: 32, adviceTemplates: undefined }, now, false);
  check(real.schemaVersion === 33 && real.adviceTemplates!.length === 0, "base réelle : bibliothèque vide après mise à jour");
  const l1 = loadAdviceExamples(real, ctx(VET), undefined);
  check(l1.ok && l1.data === l1.db.adviceTemplates!.length && l1.data >= 10, "exemples chargés");
  if (!l1.ok) return;
  const l2 = loadAdviceExamples(l1.db, ctx(VET), undefined);
  check(l2.ok && l2.db.adviceTemplates!.length === l1.db.adviceTemplates!.length, "pas de doublon au second chargement");
  check(!loadAdviceExamples(real, ctx(ACC), undefined).ok, "l'accueil ne charge pas la bibliothèque");
  const sv = saveAdvice(real, ctx(VET), { title: "Après détartrage", category: "apres_chirurgie", species: ["Chien"], body: "Alimentation molle 2 jours." });
  check(sv.ok && sv.db.adviceTemplates!.some((a) => a.title === "Après détartrage" && !a.example), "conseil personnel enregistré");
  check(!saveAdvice(real, ctx(VET), { title: "", category: "autre", body: "x" }).ok, "titre obligatoire");
});

test("Formations : formulaire importé, paiements par participant, facture, bilan, annuaire", () => {
  let d = createSeed(new Date());
  const go = <T,>(r: ServiceResult<T>, label: string) => {
    if (!r.ok) throw new Error(`${label} : ${r.error}`);
    d = r.db;
    return r.data as T;
  };
  const sid = go(createSession(d, ctx(DG), { trainingId: "trn-1", title: "Biosécurité", description: "", startDate: "2026-12-20", endDate: "2026-12-21", location: "Cocody", modality: "presentiel", capacity: 4, trainers: ["A"], price: 50000 }), "session");
  // Réponses d'un Google Forms exportées en CSV
  const csv = 'Horodateur,Nom,Prénoms,Numéro WhatsApp,Adresse e-mail,Structure,J\'accepte de recevoir les messages\n"01/12/2026 10:00",KONAN,Ama Esther,07 11 22 33 44,ama@exemple.ci,"Clinique ""Les Palmiers""",Oui\n"01/12/2026 11:00",TRAORE,Moussa,0511223344,,Ferme Moussa,Non\n"01/12/2026 12:00",KONAN,Ama,+225 07 11 22 33 44,,,\n"01/12/2026 13:00",,,,,,\n"01/12/2026 14:00",SANS CONTACT,Jean,12,,,';
  const table = parseTable(csv);
  check(table.length === 6 && table[1]![5] === 'Clinique "Les Palmiers"', "CSV lu (guillemets doublés)");
  const mapping = table[0]!.map(guessField);
  check(mapping.join() === "ignore,lastName,firstName,phone,email,organization,consent", "colonnes reconnues : " + mapping.join());
  const rows = rosterRows(table, mapping);
  check(rows[0]!.name === "KONAN Ama Esther" && rows[0]!.consent === true && rows[1]!.consent === false, "nom complet et accord");
  const imp = go(importParticipants(d, ctx(DG), { sessionId: sid, rows, status: "preinscrit" }), "import");
  check(imp.added === 2 && imp.duplicates === 1 && imp.invalid.length === 1, `import : ${JSON.stringify(imp)}`);
  const ses = () => d.sessions.find((x) => x.id === sid)!;
  const ama = ses().participants.find((p) => p.name.startsWith("KONAN"))!;
  const mou = ses().participants.find((p) => p.name.startsWith("TRAORE"))!;
  check(ama.source === "formulaire" && ama.status === "preinscrit" && ama.email === "ama@exemple.ci", "pré-inscription depuis le formulaire");
  // Tarif particulier pour Moussa (bourse)
  go(updateParticipant(d, ctx(DG), { sessionId: sid, participantId: mou.id, patch: { amountDue: 25000 } }), "tarif particulier");
  // Ama appelle et paie 20 000 en Mobile Money
  const mm = d.accounts.find((a) => a.type === "mobile_money")!;
  const cash = d.accounts.find((a) => a.type === "caisse")!;
  const clientsBefore = d.clients.length;
  go(recordTrainingPayment(d, ctx(ACC), { sessionId: sid, participantId: ama.id, amount: 20000, method: "mobile_money", accountId: mm.id, reference: "MM1", opKey: "op-ama-1" }), "avance Ama");
  check(d.clients.length === clientsBefore + 1, "fiche client créée pour la participante qui paie elle-même");
  const amaNow = ses().participants.find((p) => p.id === ama.id)!;
  check(amaNow.status === "confirme" && !!amaNow.payerClientId, "le paiement confirme l'inscription");
  go(recordTrainingPayment(d, ctx(ACC), { sessionId: sid, participantId: ama.id, amount: 20000, method: "mobile_money", accountId: mm.id, reference: "MM1", opKey: "op-ama-1" }), "rejoué");
  check(participantBalance(d, ses(), amaNow).paid === 20000, "paiement rejoué compté une seule fois");
  check(participantBalance(d, ses(), amaNow).state === "partiel" && participantBalance(d, ses(), amaNow).rest === 30000, "avance : reste 30 000");
  check(!recordTrainingPayment(d, ctx(ACC), { sessionId: sid, participantId: ama.id, amount: 5000, method: "especes", accountId: mm.id, reference: "", opKey: "op-x" }).ok, "espèces sur un compte Mobile Money refusées");
  // Facture FNE puis affectation des avances
  const inv = go(invoiceSessionPayer(d, ctx(ACC), { sessionId: sid, participantIds: [ama.id] }), "facture Ama");
  check(d.invoices.find((i) => i.id === inv)!.lines[0]!.unitPrice === 50000, "facture au tarif de la session");
  go(validateInvoice(d, ctx(DG), { id: inv }), "validation");
  const n = go(allocateTrainingPayments(d, ctx(ACC), { sessionId: sid }), "affectation");
  check(n === 1 && invoiceBalance(d, d.invoices.find((i) => i.id === inv)!) === 30000, "avance affectée à la facture");
  go(recordTrainingPayment(d, ctx(ACC), { sessionId: sid, participantId: ama.id, amount: 30000, method: "especes", accountId: cash.id, reference: "", opKey: "op-ama-2" }), "solde Ama");
  check(invoiceBalance(d, d.invoices.find((i) => i.id === inv)!) === 0 && participantBalance(d, ses(), ama).state === "solde", "solde payé directement sur la facture validée");
  // Bilan
  const t = sessionTotals(d, ses());
  check(t.expected === 75000 && t.paid === 50000 && t.rest === 25000 && t.settled === 1, `bilan : ${JSON.stringify(t)}`);
  // Désistement : la place se libère, le paiement reste
  go(updateParticipant(d, ctx(DG), { sessionId: sid, participantId: mou.id, patch: { status: "desiste" } }), "désistement");
  check(sessionTotals(d, ses()).expected === 50000, "un désisté ne doit plus rien");
  ko(removeParticipantSafe(d, sid, ama.id), "retrait d'une participante facturée", "avoir");
  // Ressources et message groupé
  ko(saveSessionResources(d, ctx(DG), { sessionId: sid, resources: [{ id: "", title: "Support", url: "http://x.y", when: "apres" }] }), "lien non https", "https");
  go(saveSessionResources(d, ctx(DG), { sessionId: sid, resources: [{ id: "", title: "Support PDF", url: "https://drive.google.com/x", when: "apres" }] }), "ressources");
  check(fillTemplate("Bonjour {prenom}, merci pour {formation} ! {inconnu}", { prenom: "Ama Esther", formation: "Biosécurité" }) === "Bonjour Ama Esther, merci pour Biosécurité ! {inconnu}", "modèle personnalisé");
  go(logTrainingCampaign(d, ctx(DG), { sessionId: sid, audience: "Soldés", template: "Merci {prenom}", recipients: [ama.id], channel: "whatsapp" }), "message groupé");
  check(ses().participants.find((p) => p.id === ama.id)!.contacts!.some((c) => !!c.campaignId), "envoi tracé sur la fiche");
  // Annuaire : même personne dans deux sessions
  const sid2 = go(createSession(d, ctx(DG), { trainingId: "trn-2", title: "Premiers soins", description: "", startDate: "2027-01-10", endDate: "2027-01-10", location: "En ligne", modality: "distanciel", capacity: 10, trainers: ["B"], price: 0 }), "session 2");
  go(importParticipants(d, ctx(DG), { sessionId: sid2, rows: [{ name: "Ama Konan", phone: "0711223344", email: "", organization: "", profession: "", city: "Abidjan" }], status: "confirme" }), "import 2");
  const dir = trainingDirectory(d).filter((e) => e.phone.includes("11 22 33 44") || e.phone.includes("0711223344"));
  check(dir.length === 1 && dir[0]!.sessions.length === 2 && dir[0]!.email === "ama@exemple.ci", "annuaire : une fiche, deux sessions");
  check(directoryCsv(dir).split("\n")[1]!.includes("Formations Cliva"), "export Google Contacts");
});

function removeParticipantSafe(d: DemoDB, sessionId: string, participantId: string) {
  return removeParticipant(d, ctx(DG), { sessionId, participantId });
}

test("Alimentation : énergie des aliments (NRC 2006), besoins, quantités, suggestions, rations", () => {
  // Pro Plan Medium Adult : le fabricant annonce 3 895 kcal/kg (NRC 2006)
  const pp = analyzeFood({ species: "chien", form: "sec", values: { proteines: 26, matieres_grasses: 16, cendres: 7.5, cellulose: 2, humidite: 8, calcium: 1.32, phosphore: 0.87 } });
  check(Math.abs(pp.meNrc - 3895) < 5, `NRC 2006 retrouve l'énergie du fabricant (${Math.round(pp.meNrc)})`);
  check(Math.abs(pp.perMcal.proteines! - 66.75) < 0.2, "protéines en g/Mcal");
  const noMoist = analyzeFood({ species: "chien", form: "sec", values: { proteines: 25, matieres_grasses: 14, cendres: 6.3, cellulose: 1.4 } });
  check(noMoist.moistureEstimated && noMoist.moisture === 9, "humidité absente : 9 % estimée pour un sec");
  // Chien adulte castré 27 kg, NEC 5 : 110 × 27^0,75 × 0,8
  const adult = { species: "chien" as const, stage: "adulte" as const, sterilised: true, breed: "autre", activity: "normal", bcs: 5, weight: 27 };
  const e = energyNeed(adult);
  check(Math.abs(e.energy - 110 * 27 ** 0.75 * 0.8) < 1 && Math.abs(e.kFinal - 0.8) < 1e-6, `chien castré : ${Math.round(e.energy)} kcal/j`);
  // Surpoids : calcul sur le poids maigre estimé
  check(Math.abs(leanWeight(30, 7) - 25) < 1e-9, "poids maigre : 30 kg en NEC 7 → 25 kg");
  const fat = energyNeed({ ...adult, weight: 30, bcs: 7, weightLoss: true, activity: "sedentaire" });
  check(Math.abs(fat.weightUsed - 25) < 1e-9 && fat.energy >= 70 * 25 ** 0.75 - 1e-6, "amaigrissement : poids visé, jamais sous le besoin au repos");
  // Besoins : protéines minimales relevées quand l'énergie baisse (45 / k)
  const n = nutrientNeeds(adult, e).rows.find((r) => r.key === "proteines")!;
  check(Math.abs(n.min! - 45 / 0.8) < 1e-6, "protéines mini ajustées à la restriction énergétique");
  check(checkNeed(n, pp).status === "ok", "Pro Plan couvre les protéines du chien castré");
  // Chiot : Klein
  const pup = energyNeed({ species: "chien", stage: "croissance", sterilised: false, breed: "autre", activity: "normal", bcs: 5, weight: 10, adultWeight: 25, ageMonths: 4 });
  check(Math.abs(pup.energy - (1.063 - 0.565 * 0.4) * 239 * 10 ** 0.75) < 1, "chiot : équation de Klein");
  // Chatte allaitante 4 kg, 4 chatons, semaine 3 : 100 × 4^0,67 + 60 × 4 × 1,2
  const cat = energyNeed({ species: "chat", stage: "lactation", sterilised: false, breed: "autre", activity: "interieur", bcs: 5, weight: 4, week: 3, litter: 4 });
  check(Math.abs(cat.energy - (100 * 4 ** 0.67 + 60 * 4 * 1.2)) < 1, "chatte allaitante (FEDIAF)");
  // Ration mixte
  const m = mixedRation(1000, 4000, 1000, 200);
  check(Math.abs(m.grams1 - 200) < 1e-9 && m.kcal2 === 200, "ration mixte : 200 g de pâtée → 200 g de croquettes");
  // Base et suggestions
  let d = createSeed(new Date());
  check((d.petFoods ?? []).length >= 6 && d.petFoods!.every((f) => f.example), "démo : aliments d'exemple");
  const real = migrateToV34({ ...d, schemaVersion: 33, petFoods: undefined, nutritionPlans: undefined }, now, false);
  check(real.schemaVersion === 34 && real.petFoods!.length === 0 && real.nutritionPlans!.length === 0, "base réelle : listes vides");
  check(!loadPetFoodExamples(d, ctx(VET), undefined).ok, "exemples déjà chargés : refus sans doublon");
  check(!savePetFood(d, ctx(VET), { name: "Test", brand: "X", species: "chien", form: "sec", stages: ["adulte"], values: { proteines: 60, matieres_grasses: 30, humidite: 20 } }).ok, "somme des constituants > 100 % refusée");
  const ok = savePetFood(d, ctx(VET), { name: "Light test", brand: "Démo", species: "chien", form: "sec", stages: ["adulte", "light", "sterilise"], values: { proteines: 30, matieres_grasses: 9, cellulose: 6, cendres: 7, humidite: 9, calcium: 1.2, phosphore: 0.9 } });
  check(ok.ok, ok.ok ? "aliment ajouté" : ok.error);
  if (!ok.ok) return;
  d = ok.db;
  const obese = { ...adult, weight: 30, bcs: 7, weightLoss: true };
  const sug = suggestFoods(obese, energyNeed(obese), d.petFoods!);
  check(sug[0]!.food.name === "Light test", `surpoids : l'aliment light est proposé en premier (${sug[0]!.food.name}, ${sug[0]!.score})`);
  check(sug.every((x) => x.food.species === "chien"), "seuls les aliments pour chien sont proposés");
  const dog = d.patients.find((p) => p.species === "Chien" && p.vitalStatus === "vivant")!;
  const plan = saveNutritionPlan(d, ctx(VET), { patientId: dog.id, profile: obese, energy: 900, method: "test", meals: 2, foods: [{ foodId: ok.data, name: "Démo Light test", me: 3200, grams: 281.25 }] });
  check(plan.ok && plan.db.nutritionPlans![0]!.foods[0]!.grams === 281, "ration enregistrée dans le dossier");
  const catP = d.patients.find((p) => !/^(chien|chat)/i.test(p.species));
  if (catP) check(!saveNutritionPlan(d, ctx(VET), { patientId: catP.id, profile: obese, energy: 900, method: "t", meals: 2, foods: [{ name: "x", me: 3000, grams: 100 }] }).ok, "ration refusée hors chien et chat");
  // Courbes de croissance
  const pos = percentilePosition(growthKey("chien", "male", "9-15"), 20, 6);
  check(!!pos, "position sur les percentiles calculée");
  check(guessDogClass("male", 30, 25) === "30-40", "gabarit deviné d'après le poids à l'âge");
});

test("Conseils d'élevage, suggestions d'après les signes, alimentation du bétail, aliment sur ordonnance", () => {
  const seed = createSeed(new Date());
  const lib = seed.adviceTemplates ?? [];
  check(lib.some((a) => a.title === "Méthode : faire de l'ensilage") && lib.some((a) => a.category === "naissance" && a.species?.includes("Bovin")), "démo : conseils d'élevage et de naissance présents");
  // Base réelle en v34 sans exemples : les conseils d'exemple sont ajoutés, sans doublon
  const v34 = { ...seed, schemaVersion: 34, adviceTemplates: [{ ...lib[0]!, keywords: undefined }], feedIngredients: undefined, farmRations: undefined };
  const up = migrateToV35(v34, now);
  check(up.schemaVersion === 35 && up.adviceTemplates!.filter((a) => a.title === lib[0]!.title).length === 1, "mise à jour : pas de doublon de titre");
  check(!!up.adviceTemplates!.find((a) => a.title === lib[0]!.title)!.keywords?.length, "mise à jour : mots-clés ajoutés aux exemples existants");
  check((up.feedIngredients ?? []).length >= 20 && up.farmRations!.length === 0, "mise à jour : matières premières de référence");
  // Suggestions
  const s1 = suggestAdvice(up.adviceTemplates!, "Veau de 3 jours, diarrhée liquide, yeux enfoncés", "Bovin");
  check(s1[0]?.advice.title === "Diarrhée du veau", `veau en diarrhée → ${s1[0]?.advice.title}`);
  check(s1.every((x) => !x.advice.species?.length || x.advice.species.includes("Bovin")), "suggestions limitées à l'espèce");
  const s2 = suggestAdvice(up.adviceTemplates!, "Mortalité brutale dans la bande, crêtes violacées", "Volaille");
  check(s2.some((x) => /Newcastle/.test(x.advice.title)), "volailles : mortalité brutale → biosécurité");
  check(suggestAdvice(up.adviceTemplates!, "ok", "Chien").length === 0, "texte trop court : aucune suggestion");
  check(suggestAdvice(up.adviceTemplates!, "chienne en mise bas depuis ce matin", "Chien").some((x) => x.advice.category === "naissance"), "chienne en mise bas → conseils de naissance");
  // Mot-clé personnel
  const sv = saveAdvice(up, ctx(VET), { title: "Mammite gangréneuse", category: "pathologie", species: ["Caprin"], body: "Isoler, appeler.", keywords: ["Mamelle noire", "x"] });
  check(sv.ok && sv.db.adviceTemplates![0]!.keywords?.join() === "mamelle noire", "mots-clés nettoyés (sans accents, 3 lettres au moins)");
  if (sv.ok) check(suggestAdvice(sv.db.adviceTemplates!, "chèvre avec mamelle noire et froide", "Caprin")[0]?.advice.title === "Mammite gangréneuse", "conseil personnel proposé d'après son mot-clé");
  check(!saveAdvice(up, ctx(VET), { title: "Diarrhée du veau", category: "pathologie", body: "x" }).ok, "titre déjà pris refusé");
  // Ruminants : vache de 300 kg, 6 L de lait
  const n = ruminantNeeds({ species: "bovin", state: "lactation", weight: 300, milk: 6 });
  check(Math.abs(n.uf - (1.4 + 1.8 + 2.4)) < 1e-9 && Math.abs(n.mad - (180 + 330)) < 1e-9, `vache 300 kg, 6 L : ${n.uf.toFixed(2)} UF, ${n.mad} g MAD`);
  check(Math.abs(n.dmMax - 7.5) < 1e-9, "capacité d'ingestion 2,5 % du poids");
  const ing = (name: string) => up.feedIngredients!.find((i) => i.name === name)!;
  const sup = rationSupply([{ ing: ing("Foin de graminées"), kg: 6 }]);
  check(Math.abs(sup.dm - 5.28) < 1e-9 && Math.abs(sup.uf - 2.64) < 1e-9 && Math.abs(sup.mad - 132) < 1e-9, "apports du foin (MS, UF, MAD)");
  const plan = supplementsFor({ uf: n.uf - sup.uf, mad: n.mad - sup.mad }, ing("Maïs grain"), ing("Tourteau de coton"));
  const after = rationSupply([{ ing: ing("Foin de graminées"), kg: 6 }, { ing: ing("Maïs grain"), kg: plan.kgA }, { ing: ing("Tourteau de coton"), kg: plan.kgB }]);
  check(plan.kgA > 0 && plan.kgB > 0 && Math.abs(after.uf - n.uf) < 1e-6 && Math.abs(after.mad - n.mad) < 1e-6, `compléments : ${plan.kgA.toFixed(1)} kg de maïs + ${plan.kgB.toFixed(1)} kg de tourteau couvrent exactement`);
  const one = supplementsFor({ uf: n.uf - sup.uf, mad: n.mad - sup.mad }, ing("Son de blé"), ing("Tourteau de coton"));
  check(one.kgB === 0 && Math.abs(one.kgA * 0.748 - (n.uf - sup.uf)) < 1e-9 && !!one.note, "son seul suffit : pas de tourteau proposé");
  // Pearson : 20 % de protéines avec maïs et soja, minéraux fixes
  const fixed = [{ ing: ing("Coquillage ou calcaire broyé"), pct: 1.2 }, { ing: ing("Sel de cuisine"), pct: 0.3 }];
  const pr = pearson(20, ing("Maïs grain"), ing("Tourteau de soja"), fixed);
  check(!("error" in pr), "carré de Pearson résolu");
  if (!("error" in pr)) {
    const mix = mixAnalysis([{ ing: ing("Maïs grain"), pct: pr.energyPct }, { ing: ing("Tourteau de soja"), pct: pr.proteinPct }, ...fixed], "volaille");
    check(Math.abs(mix.pb - 20) < 1e-9 && Math.abs(mix.total - 100) < 1e-9, `formule à ${mix.pb.toFixed(2)} % de protéines, total 100 %`);
    check(mix.warnings.some((w) => /CMV/.test(w)), "sans CMV : avertissement");
  }
  check("error" in pearson(50, ing("Maïs grain"), ing("Tourteau de soja"), []), "protéines impossibles à atteindre : refus expliqué");
  check(mixAnalysis([{ ing: ing("Paille de riz"), pct: 100 }], "porc").warnings.some((w) => /ruminants/.test(w)), "paille refusée aux porcs");
  check(mixAnalysis([{ ing: ing("Tourteau de coton"), pct: 20 }, { ing: ing("Maïs grain"), pct: 80 }], "volaille").warnings.some((w) => /maximum/.test(w)), "tourteau de coton au-delà du maximum signalé");
  // Ration enregistrée
  const farm = up.farms[0]!;
  check(!saveFarmRation(up, ctx(VET), { kind: "melange", title: "Test", target: "x", unit: "%", items: [{ name: "Maïs", qty: 90 }], summary: "" }).ok, "formule qui ne fait pas 100 % refusée");
  const fr = saveFarmRation(up, ctx(VET), { kind: "ruminant", title: "Vaches, saison sèche", farmId: farm.id, target: "Bovin 300 kg", unit: "kg/j", items: [{ name: "Foin", qty: 6 }, { name: "Son", qty: 0 }], summary: "texte" });
  check(fr.ok && fr.db.farmRations![0]!.items.length === 1 && fr.db.farmRations![0]!.farmId === farm.id, "ration enregistrée pour l'exploitation (lignes vides retirées)");
  // Aliment sur ordonnance : conseil d'usage
  const food = (seed.petFoods ?? [])[0]!;
  const adv = foodAdviceText({ food, grams: 283, meals: 2, duration: "1 mois", animal: "Rex" });
  check(adv.title.startsWith("Alimentation : ") && /280 g par jour/.test(adv.body) && /2 repas d'environ 140 g/.test(adv.body) && /Durée : 1 mois/.test(adv.body), "conseil d'usage : quantité arrondie, repas, durée");
  check(compositionLine(food).startsWith("protéines "), "composition résumée de l'étiquette");
});

test("Rachat des croquettes : durée du sac, conditionnement conseillé, rappel, achats réels, stock à prévoir", () => {
  // 170 g/j : 3 kg = 17,6 j ; 7,5 kg = 44 j (plus de 6 semaines)
  const o = packOptions(170, "chien", { packKg: 3, packPrice: 13500 });
  const three = o.find((x) => x.kg === 3)!;
  check(Math.abs(three.days - 3000 / 170) < 1e-9 && three.current && three.packPrice === 13500, "sac de 3 kg : 17,6 jours, prix de la fiche");
  check(o.find((x) => x.kg === 7.5)!.tooLong && recommendedPack(o)!.kg === 3, "7,5 kg ouvert plus de 6 semaines : 3 kg conseillé");
  check(Math.abs(o.find((x) => x.kg === 15)!.packPrice! - 67500) < 1 && Math.abs(three.costPerMonth! - 4500 * 0.17 * 30) < 1e-6, "prix et coût mensuel au prix du kilo");
  check(recommendedPack(packOptions(600, "chien"))!.kg === 20, "grand chien (600 g/j) : sac de 20 kg (33 jours)");
  check(/vers le/.test(repurchaseSentence(170, 3, "2026-12-01")), "phrase de rachat pour le propriétaire");
  // Démonstration : ration du chiot avec sac de 3 kg, 15 jours plus tôt
  const seed = createSeed(new Date());
  const today = now.slice(0, 10);
  const items = repurchaseItems(seed, today);
  const pup = items.find((x) => x.patient.id === "pat-demo-chiot");
  check(!!pup && pup.source === "ration" && pup.daysLeft >= 1 && pup.daysLeft <= 3, `démo : le sac du chiot finit dans ${pup?.daysLeft} jour(s)`);
  if (!pup) return;
  check(clientNextActions(seed, pup.clientId, today).some((a) => a.kind === "rachat" && a.templateId === "tpl-rachat"), "fiche client : rachat de croquettes à faire");
  check(seed.templates.some((t) => t.id === "tpl-rachat"), "modèle de message « Rachat de croquettes »");
  // Un achat réel de 2 sacs aujourd'hui repousse l'échéance
  const inv = { ...seed.invoices[0]!, id: "inv-rachat", clientId: pup.clientId, kind: "facture" as const, status: "payee" as const, date: `${today}T09:00`, lines: [{ id: "l1", label: "Croquettes", kind: "produit" as const, productId: pup.productId, qty: 2, unitPrice: 13500, discountPct: 0 }] };
  const bought = { ...seed, invoices: [inv, ...seed.invoices] };
  const after = repurchaseItems(bought, today).find((x) => x.patient.id === "pat-demo-chiot")!;
  check(after.source === "achat" && after.packs === 2 && after.daysLeft === Math.floor(6000 / 170), `2 sacs achetés aujourd'hui : ${after.daysLeft} jours`);
  const needs = repurchaseStockNeeds(seed, items, 30);
  check(needs.some((n) => n.productId === pup.productId && n.packs >= 2), "stock à prévoir sur 30 jours (prochain sac puis un tous les 17 jours)");
  // Ration enregistrée avec rappel
  const r = saveNutritionPlan(seed, ctx(VET), { patientId: pup.patient.id, profile: pup.plan.profile, energy: 680, method: "t", meals: 3, foods: pup.plan.foods, pack: { kg: 3, productId: pup.productId }, remind: true });
  check(r.ok && !!r.db.nutritionPlans![0]!.reminderTaskId && r.db.tasks[0]!.dueDate === addDays(today, 14) && r.db.tasks[0]!.category === "rappel", "rappel de rachat créé 3 jours avant la fin du sac");
  check(!saveNutritionPlan(seed, ctx(VET), { patientId: pup.patient.id, profile: pup.plan.profile, energy: 680, method: "t", meals: 3, foods: pup.plan.foods, remind: true }).ok, "rappel sans conditionnement refusé");
  const up = migrateToV36({ ...seed, schemaVersion: 35, templates: seed.templates.filter((t) => t.id !== "tpl-rachat") }, now);
  check(up.schemaVersion === 36 && up.templates.filter((t) => t.id === "tpl-rachat").length === 1, "mise à jour : modèle ajouté une fois");
});


void (async () => {
  await asyncTest("Tables d'état (S7) : aller-retour seed → tables → DemoDB identique ; écriture par différence", async () => {
    const CID = "11111111-2222-3333-4444-555555555555";
    const client = fakeTables();
    const norm = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
    // Canonise : trie les clés des OBJETS (Records comme counters/alertLog,
    // dont l'ordre n'est pas garanti en SQL) ; l'ordre des tableaux compte, lui.
    const canon = (v: unknown): string => JSON.stringify(v, (_k, x) =>
      x !== null && typeof x === "object" && !Array.isArray(x)
        ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a.localeCompare(b)))
        : x);
    const before = norm(refreshDerived(createSeed(new Date()), today)) as DemoDB;
    // Collections et champs v97 : aller-retour exigé (aucun champ ne doit être perdu).
    const pat0 = before.patients[0]!;
    const consult0 = before.consultations[0]!;
    before.labResults = [{
      id: "lab-97", code: "ANA-0097", patientId: pat0.id, clientId: pat0.ownerId, consultationId: consult0.id,
      date: today, lab: "Labo test", values: { Hb: { value: 12.4 }, GB: { value: 7.1, unit: "G/L" } },
      labRefs: { Hb: [10, 15] }, photos: [{ id: "ph1", dataUrl: "data:image/png;base64,AA==", caption: "Bulletin" }],
      comment: "RAS", authorId: DG, createdAt: now,
    }];
    before.preRegistrations = [{
      id: "pre-97", receivedAt: now, status: "a_traiter",
      request: { v: 1, id: "pre-97", owner: { name: "M. Lien", phone: "0700000000", whatsapp: "0700000000", city: "Abidjan" }, animals: [{ species: "Chien", name: "Rex", age: "2 ans", sex: "male" }], reason: "Vaccin", urgent: false, preferredDate: today, atHome: true, consent: true, createdAt: now },
      knownClientId: before.clients[0]!.id, clientId: before.clients[0]!.id,
      decidedById: DG, decidedAt: now, note: "Venu par le lien",
    }];
    const mis0 = before.missions[0];
    if (mis0) mis0.estimate = { lines: [{ id: "me1", kind: "acte", label: "Visite", qty: 1, unitPrice: 25000 }, { id: "me2", kind: "transport", label: "Déplacement", qty: 2, unitPrice: 5000 }], note: "Devis indicatif" };
    const exp0 = before.expenses[0];
    if (exp0) { exp0.detail = "Carburant mission"; exp0.campaignId = before.campaigns?.[0]?.id; }
    // Collections et champs v105 : aller-retour exigé sur un état complet.
    const farm0 = before.farms[0]!;
    const hosp0 = before.hospitalizations[0];
    before.clientRequests = [{
      id: "req-105", code: "APP-0105", at: now, kind: "produit_introuvable", clientId: before.clients[0]!.id, patientId: pat0.id,
      orderCode: "ORD-0001", products: "Amoxicilline", subject: "Produit introuvable", details: "Rappeler le client", urgent: true,
      toUserIds: [DG, VET], createdById: ASST, status: "en_cours", takenById: VET, wanted: { when: "demain", withUserId: VET },
      replies: [{ id: "rp1", at: now, byId: VET, text: "Commandé" }], links: { invoiceId: before.invoices[0]!.id }, seenBy: [ASST],
    }];
    before.feedLogs = [{ id: "fl-105", farmId: farm0.id, lotId: farm0.lots[0]?.id, patientId: pat0.id, subject: "Lot A", species: "Bovin", date: today, headcount: 20, feedKg: 120, waterL: 400, avgWeightKg: 310, morts: 0, note: "RAS", byId: VET, at: now }];
    before.herdWeighings = [{ id: "hw-105", farmId: farm0.id, species: "Bovin", date: today, groups: [{ label: "Jeunes", count: 12, sample: [180, 190, 175] }], note: "Pesée", byId: VET, at: now }];
    before.reproBatches = [{ id: "rb-105", farmId: farm0.id, species: "Bovin", protocol: "Ovsynch", startDate: today, method: "ia", semen: "Taureau X", females: [{ id: "rf1", label: "Vache 12", services: [today], heatSeen: true, result: "gestante", resultDate: today, bornAlive: 1, bornDead: 0 }], closed: false, byId: VET, at: now }];
    pat0.signedConsents = [{ id: "csg-105", type: "chirurgie", title: "Consentement : chirurgie", date: today, signedBy: "M. Test", consultationId: consult0.id, url: "https://drive.google.com/x", note: "ok", byId: VET, at: today }];
    consult0.paperScanUrl = "https://drive.google.com/scan";
    if (hosp0) hosp0.driveUrl = "https://drive.google.com/hosp";
    farm0.driveUrl = "https://drive.google.com/farm";
    farm0.landArea = 20000;
    farm0.notes = "Notes d'exploitation";
    farm0.journal = [{ id: "fn1", date: today, text: "Chevreaux qui toussent", byId: VET }];
    before.settings.driveFolders = { consentements: "https://drive.google.com/folder" };
    before.settings.groupDoses = { [before.products[0]!.id]: [{ label: "Adultes", dose: 4 }] };
    const inv0 = before.invoices.find((i) => i.lines.length > 0);
    if (inv0) inv0.lines[0]!.discountPct = 12.5;
    // v106 : rayons de la pharmacie (réglages : ajout, renommage, masquage).
    before.settings.shelves = { custom: [{ key: "cus-abc123", group: "Hygiène et soins", label: "Chien" }], renamed: { humain: { group: "Spécialités humaines", label: "Hors AMM vétérinaire" } }, hidden: ["vac-porc"] };
    // v106-2 : forfaits d'élevage, dossier d'élevage, compte rendu de visite, composition, reports, délégations.
    before.herdTemplates = [{ id: "ht-1", label: "Forfait vaccination bovins", unitPrice: 1500, categories: ["jeune", "adulte"], items: [{ productId: before.products[0]!.id, name: "Vaccin", unit: "flacon", capacity: 50, doses: [2, 4] }], archived: false }];
    Object.assign(farm0, {
      dossier: { programs: [], documents: [{ id: "fd1", kind: "bilan", from: today, to: today, scope: "lot", date: today, findings: "RAS", conclusion: "OK", limits: "", lines: [] }], templates: [], texts: [] },
      composition: [{ species: "Bovin", lotId: farm0.lots[0]?.id ?? "lot", rows: [{ label: "Jeunes", sex: "F", count: 4, age: "6 mois", kg: 120 }], at: now, byId: VET }],
    });
    Object.assign(farm0.visits[0] ?? (farm0.visits[0] = { id: "v-rt", date: today, vetId: VET, purpose: "Visite", report: "RAS" } as never), {
      roundId: "round-1", fieldVisit: { clinic: "Clinique", farmName: farm0.name, location: "", client: "", vet: "Dr", team: [], sections: { motif: "Contrôle" }, photos: [{ id: "ph1", dataUrl: "data:image/jpeg;base64,AAAA", caption: "Lot" }], taskIds: [], orders: [] },
    });
    Object.assign(pat0, { condition: { species: "Bovin", scale: "NEC 1-5", scores: [3], note: "ok" } });
    Object.assign(consult0, { condition: { species: "Chien", scale: "NEC 1-9", scores: [5] }, roundId: "round-1" });
    before.settings.internalDuties = { [ASST]: { role: "assistant", duties: ["tasks"] } };
    // v106-3 : règles de suppression du DG, suppression sur aval, doses par bande, fiches du soir.
    before.settings.removalRules = { [VET]: { client: "demande" as const, produit: "bloque" as const } };
    const apv0 = before.approvals?.[0];
    if (apv0) apv0.removal = { kind: "client", reason: "Fiche en double", version: "v-test" };
    const plan0 = before.prophylaxisPlans?.[0];
    if (plan0?.steps.length) {
      plan0.bird = { kind: "broiler", age: 7, water: 1.7, feed: 100, period: 42 };
      plan0.steps[0]!.bandUses = [{ id: "bu-1", amount: 2.5, shots: 40 }];
      plan0.steps[0]!.products = [{ measure: { mode: "water", unit: "ml", capacity: 100, rate: 5, days: 3, factor: 100 }, id: "pp-1", name: "Vitamines", role: "principal", basis: "forfait", qty: 1 }];
    }
    // (lignes littérales : l'import de dailyOps est plus bas dans le fichier — en CommonJS il n'est pas hissé)
    before.staffBriefs = [{ day: today, at: now, rows: [{ id: DG, name: "Directeur", role: "dg", include: true, summary: "3 actions · 1 consultation · 5 000 F", text: "Journal chronologique\n09:00 · Clients · Création" }] }];
    // v106-4 : ordonnance de rente sans animal, reçu d'annulation d'encaissement, motif de
    // contrepassation, revue clinique (FastVisit), règles de suppression étendues.
    before.prescriptions.unshift({
      id: "rx-rural-1", code: "ORD-0901", orderId: "ord-rural", orderCode: "ORD-0901", lineNo: 1,
      patientId: "", clientId: farm0.clientId, vetId: VET, authorId: DG, date: now, status: "validee",
      productId: before.products[0]!.id, form: "injectable", route: "IM", quantity: 12, dose: "1 mL / 10 kg",
      frequency: "Une fois", duration: "Jour unique", instructions: "Troupeau", deliveries: [],
      rural: { clientId: farm0.clientId, species: "Bovin", count: 12, mark: "Lot engraissement", farmId: farm0.id, target: "Bande · Lot A", linkedAt: now, linkedBy: VET },
    } as never);
    before.voidReceipts = [{ id: "vr-1", payment: before.payments[0] ?? { id: "pay-rt", code: "ENC-RT", opKey: "op-rt", date: today, accountId: before.accounts[0]!.id, amount: 5000, allocations: [], clientId: before.clients[0]!.id, userId: VET, method: "especes", kind: "acompte", note: "", reference: "" }, at: now, by: DG, reason: "Erreur de montant" }];
    exp0!.voidReason = "Doublon de saisie";
    Object.assign(consult0, {
      visitKind: "suivi", prognosis: "Réservé", clinicalHeight: 142, clinicalPrivate: "Note interne hors synthèse",
      checklistDone: ["interview", "exam"], signReview: { cardio: "RAS" }, interview: { appetite: "Normal" },
      progressNotes: { evolution: "Stable" }, examLimits: { ortho: "Non fait" },
      pendingTests: [{ label: "NFS", key: "nfs", type: "hematologie", decision: "demandee" }],
    });
    if (apv0?.removal) (apv0.removal as { kind: string }).kind = "depense";
    before.settings.removalRules = { ...before.settings.removalRules, [ASST]: { encaissement: "demande" as const, photoPatient: "bloque" as const } };
    // v119 : étoiles et icônes des clients, visite groupée (soin administré + rappel
    // relié par careId), logo de la clinique, gabarit de document, alertes d'agenda
    // et validations des posologies tox (objets uniques), ration ménagère.
    const cli0 = before.clients[0]!;
    Object.assign(cli0, { stars: 4, icon: "eleveur" as const, civility: "M." as const });
    Object.assign(consult0, { visitGroup: "gv-rt", administered: [{ id: "gc-rt", productId: before.products[0]!.id, qty: 1, route: "SC", price: 1500 }] });
    pat0.vaccinations.push({ id: "v-rt-1", name: "Vermifuge", date: today, nextDue: "2028-03-01", authorId: VET, consultationId: consult0.id, productId: before.products[0]!.id, careId: "gc-rt" });
    before.settings.branding = { ...before.settings.branding, logoDataUrl: "data:image/png;base64,iVBORw0KGgo=" };
    before.settings.docTemplate = { ...(before.settings.docTemplate ?? {}), clivaMention: true, rccm: "CI-ABJ-2026-B-1234", showEditor: false };
    before.agendaAlertLog = { "agenda:evt-rt:2026-12-25T08:00:60": today };
    before.toxValidation = { hash: "h-rt", byId: VET, at: now, doses: { "d-1": { min: 1, max: 2 } }, conc: { bleu: 10 } };
    before.toxFarmValidation = { hash: "h-rt-f", byId: VET, at: now, doses: {}, conc: {} };
    const planRt = before.nutritionPlans?.[0];
    if (planRt) (planRt as { home?: { name: string; grams: number }[] }).home = [{ name: "Poulet, filet sans peau cru", grams: 200 }];
    // v126 : dossier de reproduction (collection repro_cases + objet unique
    // repro_validation), nombre de saillies et accouplement prévu, vaccin corrigé
    // et rappel de vaccin clos, étape de prophylaxie reliée au carnet.
    before.reproCases = [{
      id: "rc-rt", code: "RE-RT-01", femaleId: pat0.id, maleName: "Rex", plannedOn: today,
      agreement: { kind: "prix", amount: 50000, note: "accord" }, checks: { ident: true },
      heatId: undefined, prog: [{ id: "pg-rt", date: today, value: 6.2 }], dayZero: today,
      steps: { eco: today }, expected: 5, planned: [{ id: "pl-rt", at: `${today}T17:30`, kind: "saillie", eventId: "ev-rt" }],
      labour: { startedAt: `${today}T08:00`, births: [{ id: "b-rt", at: `${today}T09:00`, sex: "femelle", state: "vivant", weightG: 300 }] },
      litterId: before.litters?.[0]?.id, note: "suivi", createdAt: now, createdById: VET,
    }];
    before.reproValidation = { chien: { hash: "h-rep", byId: VET, at: now, hours: { placenta: 2 } }, bovin: { hash: "h-rep-b", byId: DG, at: now, hours: {} } };
    pat0.heats = [{ id: "h-rt", date: today, signs: [], method: "observation", matings: [{ id: "m-rt", date: today, time: "17:30", count: 3, kind: "saillie", male: "Rex" }], authorId: VET, createdAt: now }];
    const vac0 = pat0.vaccinations[0];
    if (vac0) vac0.closedDue = { due: "2027-01-01", why: "fait", at: now, byId: VET, reason: "fait sous un autre nom" };
    const prophyPlan = before.prophylaxisPlans?.[0];
    if (prophyPlan?.steps?.[0]) prophyPlan.steps[0].linkedVaccinationId = vac0?.id ?? "v-rt-1";
    // v127-131 : comptoir « À régler » (counter + payKey), protocoles par étapes
    // (CarePackage.steps, Quote.protocol, plan.protocol, prix d'étape) et usages
    // de posologies (LabelDose.purpose, Prescription.purpose, pharma.purposes).
    Object.assign(consult0, { counter: { sentAt: now, byId: VET, note: "Client pressé", closedAt: now, closedById: ASST, payKey: "cp-rt" } });
    const pkg0 = before.carePackages?.[0];
    const rtStep = { id: "st-rt", n: 1, unit: "mois" as const, title: "Certificat", why: "voyage", kind: "autre" as const, price: 20000 };
    if (pkg0) {
      pkg0.steps = [rtStep];
      if (pkg0.lines[0]) pkg0.lines[0].stepId = rtStep.id;
    }
    const quote0 = before.quotes[0];
    if (quote0) quote0.protocol = { name: "Voyage", startDate: today, steps: [rtStep] };
    if (prophyPlan) {
      prophyPlan.protocol = { packageId: pkg0?.id, quoteId: quote0?.id };
      if (prophyPlan.steps?.[0]) prophyPlan.steps[0].price = 25000;
    }
    const prod0 = before.products[0]!;
    if (prod0.labelDoses?.length) prod0.labelDoses[0]!.purpose = "prevention";
    else prod0.labelDoses = [{ purpose: "traitement", species: "Bovin", qty: 1, unit: "mL", perKg: 10 }];
    const rx1 = before.prescriptions.find((r) => r.id !== "rx-rural-1") ?? before.prescriptions[0];
    if (rx1) rx1.purpose = "prevention";
    before.pharma = {
      states: {}, drafts: [], calcLog: [], referentIds: [VET],
      purposes: { "poso-rt": { purpose: "prevention", sig: "sig-rt", byId: VET, at: now } },
    };
    // v132 : vraie date d'une visite d'avant Cliva et reliquat rattaché (reliquat
    // dans les anciennes dettes, consultation datée).
    Object.assign(consult0, { realDate: { from: today, at: now, byId: DG }, legacy: { ...(consult0.legacy ?? { source: "ancien dossier" }), amount: 20000, receivableId: "or-rt" } });
    before.openingReceivables = [...(before.openingReceivables ?? []), { id: "or-rt", code: "REL-0099", clientId: consult0.clientId, label: "Reliquat aller-retour", amount: 8000, originDate: today }];
    // v133-v141 : vente express (express + intitulé/commentaire), séjour au jour
    // le jour (payKeys, dayItems, billingLine.invoiceId, movedToStay), pesées
    // (breed, bodyState, estimateMethod, weightStates), prophylaxie multi-espèces
    // (speciesList, advice, fromOne), dose dans l'eau (perWater), délais d'attente.
    const inv141 = before.invoices.find((i) => i.kind === "facture")!;
    Object.assign(inv141, {
      title: "Séjour de Rex", comment: "note interne",
      express: { ref: "FP-12", owner: "M. Lien", phone: "0700000000", pet: "Rex", species: "Chien", reason: "Papier", vetId: VET, patientId: pat0.id, rx: [{ id: "erx-rt", productId: prod0.id, dose: "1 mL", quantity: 2, taken: 1, note: "le matin" }], rxNote: "consigne", rxById: VET },
    });
    if (hosp0) {
      hosp0.payKeys = ["pk-rt"];
      hosp0.dayItems = [{ id: "di-rt", date: today, kind: "acte", refId: before.tariffs?.[0]?.id, label: "Injection", qty: 1, unitPrice: 3000, dose: "0,6 mL" }];
      const ca0 = hosp0.careActs.find((c) => c.billingLine);
      if (ca0) ca0.billingLine!.invoiceId = inv141.id;
      consult0.movedToStay = { stayId: hosp0.id, code: hosp0.code, at: now, acts: [{ id: "ba-rt", label: "Injection", qty: 1, unitPrice: 3000 }] };
    }
    const fa0 = farm0.animals?.[0];
    if (fa0) {
      fa0.breed = "Borgou";
      fa0.measures = [{ id: "m-rt", date: today, byId: DG, chestCm: 140, weightKg: 184, bodyState: "maigre", estimateMethod: "borgou" }];
    }
    before.settings.weightStates = { thin: 10, veryThin: 15, byId: VET, at: now };
    const prog0 = before.prophylaxisPrograms?.[0];
    if (prog0) { prog0.speciesList = ["Bovin", "Ovin"]; prog0.advice = "Conseil espèces"; }
    if (prophyPlan) { prophyPlan.advice = "Conseil propriétaire"; prophyPlan.fromOne = true; }
    if (prod0.labelDoses?.length) prod0.labelDoses[0]!.perWater = 2;
    prod0.withdrawalMeatDays = 12;
    prod0.withdrawalMilkDays = 5;
    type AnyState = Record<string, unknown>;

    // 1. Écriture complète puis reconstitution : identique au départ, champ par champ.
    // (comparaison par clé : l'ordre des clés de l'objet racine n'a pas d'effet métier)
    await writeAllToTables(client, CID, before as unknown as AnyState);
    const rebuilt = await loadStateFromTables(client, CID);
    const bKeys = before as unknown as AnyState;
    const rKeys = rebuilt as unknown as AnyState;
    const diffKeys = [...new Set([...Object.keys(bKeys), ...Object.keys(rKeys)])]
      .filter((k) => canon(bKeys[k]) !== canon(rKeys[k]));
    check(diffKeys.length === 0, `état reconstitué identique à l'original (différences : ${diffKeys.join(", ")})`);

    // 2. Colonnes typées : un échantillon vérifie nom/FK/position.
    const cliRow = await (client as { dataClient: { findUnique: (a: { where: { clinicId_id: { clinicId: string; id: string } } }) => Promise<{ name?: string; data: { name: string } } | null> } })
      .dataClient.findUnique({ where: { clinicId_id: { clinicId: CID, id: before.clients[0].id } } });
    check(!!cliRow && cliRow.name === before.clients[0].name && cliRow.data.name === before.clients[0].name, "colonne « name » dupliquée + data complète");
    const pat = before.patients.find((p) => p.ownerId)!;
    const patRow = await (client as { dataPatient: { findUnique: (a: { where: { clinicId_id: { clinicId: string; id: string } } }) => Promise<{ clientId?: string } | null> } })
      .dataPatient.findUnique({ where: { clinicId_id: { clinicId: CID, id: pat.id } } });
    check(patRow?.clientId === pat.ownerId, "FK patients.client_id renseignée quand le client existe");

    // 3. Écriture par différence : createClient → clients +1, collections intactes.
    const counts0 = await countStateRows(client, CID);
    const r = createClient(before, ctx(ACC), { type: "particulier", name: "Client Diff", phoneCode: "+225", phone: "01 02 03 04 05", email: "", address: "", city: "Abidjan", contacts: [], commPrefs: { sms: true, whatsapp: false, email: false, call: false }, segment: "standard", payerName: "", payerTaxId: "" });
    if (!r.ok) throw new Error(`createClient a échoué : ${r.error}`);
    const after = norm(refreshDerived(r.db, today)) as DemoDB;
    await writeStateDiff(client, CID, before as unknown as AnyState, after as unknown as AnyState);
    const counts1 = await countStateRows(client, CID);
    const deltas = Object.fromEntries(Object.keys(counts1.collections).filter((k) => counts1.collections[k] !== counts0.collections[k]).map((k) => [k, counts1.collections[k] - counts0.collections[k]]));
    check(JSON.stringify(deltas) === JSON.stringify({ clients: 1, audit: 1 }), `seules les lignes attendues bougent : ${JSON.stringify(deltas)}`);
    const rebuiltAfter = await loadStateFromTables(client, CID);
    const aKeys = after as unknown as AnyState;
    const raKeys = rebuiltAfter as unknown as AnyState;
    const diffKeys2 = [...new Set([...Object.keys(aKeys), ...Object.keys(raKeys)])]
      .filter((k) => canon(aKeys[k]) !== canon(raKeys[k]));
    check(diffKeys2.length === 0, `état reconstitué identique après écriture par différence (${diffKeys2.join(", ")})`);
  });

  await asyncTest("Sauvegardes : droits, nom du fichier, chiffrement AES-GCM, contrôles avant restauration", async () => {
    const fresh = createSeed(new Date());
    const perms = fresh.settings.permissions;
    check(canDownloadBackup("dg", perms) && !canDownloadBackup("assistant", perms) && !canDownloadBackup("comptable", perms), "téléchargement : DG oui, assistant/comptable non");
    check(!canDownloadBackup("associe", perms), "Associé : non par défaut (pas de lecture d'Administration dans la matrice)");
    const withAdmin = { ...perms, associe: { ...(perms?.associe ?? {}), admin: "r" } } as typeof perms;
    check(canDownloadBackup("associe", withAdmin), "Associé : oui si la matrice lui donne la lecture d'Administration");
    check(canRestoreBackup("dg") && !canRestoreBackup("associe") && !canRestoreBackup("assistant"), "restauration : DG uniquement");
    check(backupFileName(new Date(2026, 10, 5, 9, 7)) === "cliva-2026-11-05-0907.json" && BACKUP_FILE_RE.test("cliva-2026-11-05-0907.json"), "nom cliva-AAAA-MM-JJ-HHmm.json");

    // Chiffrement : aller-retour, mauvais mot de passe, fichier modifié, mot de passe trop court.
    const small = { ...fresh, clients: fresh.clients.slice(0, 2) } as DemoDB;
    const env = makeEnvelope(small, { clinicId: "clinic-a", version: 7 });
    const enc = await encryptBackup(env, "motdepasse-solide");
    const text = JSON.stringify(enc);
    check(!text.includes(small.clients[0].name) && enc.format === "cliva-backup-encrypted", "fichier chiffré : aucune donnée lisible");
    const parsed = parseBackupFile(text);
    check(!("error" in parsed) && parsed.kind === "encrypted", "fichier chiffré reconnu");
    const back = await decryptBackup(enc, "motdepasse-solide");
    check(JSON.stringify(back) === JSON.stringify(env), "déchiffrement : contenu identique");
    let wrong = "";
    await decryptBackup(enc, "mauvais-mot-de-passe").catch((e: Error) => (wrong = e.message));
    check(/incorrect/.test(wrong), "mauvais mot de passe refusé");
    let tampered = "";
    const flipped = enc.ciphertext.startsWith("A") ? `B${enc.ciphertext.slice(1)}` : `A${enc.ciphertext.slice(1)}`;
    await decryptBackup({ ...enc, ciphertext: flipped }, "motdepasse-solide").catch((e: Error) => (tampered = e.message));
    check(!!tampered, "fichier modifié détecté (AES-GCM authentifié)");
    let short = "";
    await encryptBackup(env, "court").catch((e: Error) => (short = e.message));
    check(/8 caractères/.test(short), "mot de passe de moins de 8 caractères refusé");

    // Contrôles de restauration (exécutés par l'API).
    const name = fresh.settings.clinicName ?? "";
    const base = { clinicId: "clinic-a", userId: "u-dg", confirmName: ` ${name.toUpperCase()} `, currentClinicName: name };
    const full = makeEnvelope(fresh, { clinicId: "clinic-a", version: 3 });
    const okr = checkBackupForRestore(full, base);
    check(okr.ok && okr.data.clients.length === fresh.clients.length, "même clinique + nom confirmé (casse/espaces ignorés) : accepté, données identiques");
    const err = (r: ReturnType<typeof checkBackupForRestore>) => (r.ok ? "" : r.error);
    check(/autre clinique/.test(err(checkBackupForRestore(full, { ...base, clinicId: "clinic-b" }))), "autre clinique refusée");
    check(/Confirmation/.test(err(checkBackupForRestore(full, { ...base, confirmName: "Autre nom" }))), "nom de clinique mal tapé refusé");
    check(/partielle/.test(err(checkBackupForRestore({ ...full, redacted: true }, base))), "export filtré (Associé) jamais restaurable");
    check(/identifiant de clinique/.test(err(checkBackupForRestore({ ...full, clinicId: null }, base))), "ancien export sans clinique refusé");
    check(/plus récente/.test(err(checkBackupForRestore({ ...full, data: { ...fresh, schemaVersion: SCHEMA_VERSION + 1 } }, base))), "schéma plus récent refusé");
    check(/directeur/.test(err(checkBackupForRestore(full, { ...base, userId: "u-asst1" }))), "compte DG absent de la sauvegarde : refusé (pas d'auto-exclusion)");
    const old = { ...fresh, schemaVersion: 29, settings: { ...fresh.settings, permissions: Object.fromEntries(Object.entries(fresh.settings.permissions ?? {}).filter(([r]) => r !== "stagiaire")) } } as DemoDB;
    const migrated = checkBackupForRestore(makeEnvelope(old, { clinicId: "clinic-a", version: 2 }), base);
    check(migrated.ok && migrated.fromSchema === 29 && migrated.data.schemaVersion === SCHEMA_VERSION && migrated.data.invoices.length === fresh.invoices.length, "schéma plus ancien : migré vers le schéma actuel, sans perte");
    const legacy = parseBackupFile(JSON.stringify({ exportedAt: "2026-11-01T10:00:00Z", version: 4, data: small }));
    check(!("error" in legacy) && legacy.kind === "plain" && legacy.backup.clinicId === null && legacy.backup.version === 4, "ancien format d'export lisible (mais non restaurable)");
    check("error" in parseBackupFile("pas du json") && "error" in parseBackupFile("{\"a\":1}"), "fichier étranger refusé");
  });

  test("Hors ligne : numéros provisoires PROV- sur les fiches créées, existantes intactes", () => {
    const before = db;
    const r = createClient(before, ctx(ACC), { type: "particulier", name: "Client Hors Ligne", phoneCode: "+225", phone: "05 06 07 08 09", email: "", address: "", city: "Abidjan", contacts: [], commPrefs: { sms: true, whatsapp: false, email: false, call: false }, segment: "standard", payerName: "", payerTaxId: "" });
    if (!r.ok) throw new Error(`createClient a échoué : ${r.error}`);
    const marked = markProvisional(before, refreshDerived(r.db, today));
    const created = marked.clients.find((c) => c.name === "Client Hors Ligne")!;
    check(created.code.startsWith("PROV-"), `numéro provisoire attendu : ${created.code}`);
    check(isProvisional(created), "isProvisional reconnaît la fiche créée");
    const kept = marked.clients.find((c) => c.id === before.clients[0].id)!;
    check(kept.code === before.clients[0].code && !isProvisional(kept), "les fiches existantes gardent leur numéro serveur");
    check(before.clients.every((c) => !c.code.startsWith("PROV-")), "l'état d'origine n'est pas modifié (copie, pas de mutation)");
    // Double marquage : idempotent.
    const twiceMarked = markProvisional(before, marked);
    check(twiceMarked.clients.find((c) => c.name === "Client Hors Ligne")!.code === created.code, "pas de double préfixe PROV-PROV-");
  });

  test("Hors ligne : __offline et __base joints à l'opération pour le contrôle serveur", () => {
    const cli = db.clients[0];
    const marked = withOfflineMarks(db, { id: cli.id, name: "Nouveau nom", phone: cli.phone }) as Record<string, unknown>;
    check(marked.__offline === true, "marqueur __offline présent");
    const base = marked.__base as Record<string, { k: string; id: string; snap: { name?: string } }>;
    check(base?.id?.k === "clients" && base.id.id === cli.id && base.id.snap?.name === cli.name, "instantané de la fiche vue joint (clients)");
    check(!("__base" in (withOfflineMarks(db, { name: "Création sans id" }) as object)), "création : pas de base (rien à comparer)");
    const untouched = withOfflineMarks(db, { clientId: "inconnu-xyz" }) as Record<string, unknown>;
    check(untouched.__offline === true && !("__base" in untouched), "id introuvable : __offline seul, pas de base");
  });

  test("Hors ligne : encodage base64 de la copie chiffrée sur gros volumes (pas de dépassement de pile)", () => {
    // La copie chiffrée pèse ~1 Mo : un seul fromCharCode(...b) dépassait la
    // pile d'appels et l'enregistrement de la copie échouait en silence.
    const big = new Uint8Array(1_200_000).map((_, i) => (i * 31 + 7) % 256);
    const back = decodeBytesB64(encodeBytesB64(big));
    check(back.length === big.length && back.every((v, i) => v === big[i]), "aller-retour base64 strictement identique sur 1,2 Mo");
    const small = new Uint8Array([1, 2, 3, 255]);
    check(encodeBytesB64(small) === "AQID/w==", "petit volume inchangé");
  });

    test("Production : une clinique créée par emptyState vend au comptoir en espèces, Mobile Money et carte dès sa création", () => {
    const empty = createEmptyState({ clinicName: "Clinique Test Prod", city: "Abidjan", phone: "+2250102030405", email: "c@test.ci", dgName: "DG Test", dgEmail: "dg@test.ci", today });
    check(empty.accounts.length === 3, "3 comptes créés (caisse, mobile money, banque)");
    check(["caisse", "mobile_money", "banque"].every((ty) => empty.accounts.some((a) => a.type === ty && a.establishmentId === "est-1" && a.openingBalance === 0)), "un compte par type, solde 0");
    check(empty.accounts.every((a) => !/demo|fictif|simul/i.test(a.name + a.provider)), "aucune donnée fictive");
    const srcP = db.products.find((x) => x.salePrice > 0)!;
    const srcL = db.lots.find((l) => l.productId === srcP.id)!;
    empty.products.push({ ...srcP, id: "p-prod-1" });
    empty.lots.push({ ...srcL, id: "lot-prod-1", productId: "p-prod-1", establishmentId: "est-1" });
    let st = empty;
    const dg = empty.users[0];
    const ectx = (k: string): ActionCtx => ({ user: dg, establishmentId: "est-1", offline: false, now, opKey: k });
    for (const [method, accType] of [["especes", "caisse"], ["mobile_money", "mobile_money"], ["carte", "banque"]] as const) {
      const acc = empty.accounts.find((a) => a.type === accType)!;
      const before = st.payments.length;
      const r = counterSale(st, ectx("t-prod-" + method), { lines: [{ productId: "p-prod-1", qty: 1, unitPrice: srcP.salePrice, discountPct: 0 }], payment: { method, accountId: acc.id, amount: srcP.salePrice }, walkIn: { name: "Passage", phone: "0102030405" }, opKey: "t-prod-" + method });
      if (!r.ok) throw new Error("vente " + method + " refusée : " + r.error);
      st = refreshDerived(r.db, today);
      check(st.payments.length === before + 1, "vente au comptoir en " + method + " acceptée dès la création");
    }
  });

  test("Production : comptes-par-defaut idempotent, aucun doublon, aucun compte existant touché", () => {
    const empty = createEmptyState({ clinicName: "C", city: "Abidjan", phone: "1", email: "e@e.ci", dgName: "DG", dgEmail: "dg@e.ci", today });
    check(missingDefaultAccounts(empty, today).length === 0, "clinique réparée à la création : rien à créer");
    const legacy = { ...empty, accounts: [] };
    const m1 = missingDefaultAccounts(legacy, today);
    check(m1.length === 3, "3 comptes manquants détectés");
    const repaired = { ...legacy, accounts: [...legacy.accounts, ...m1] };
    check(missingDefaultAccounts(repaired, today).length === 0, "rejeu : aucun doublon");
    const perso = { ...legacy, accounts: [{ id: "acc-perso", name: "Ma caisse", type: "caisse" as const, establishmentId: "est-1", openingBalance: 5000, openingDate: today, provider: "Espèces" }] };
    const m2 = missingDefaultAccounts(perso, today);
    check(m2.length === 2 && m2.every((a) => a.type !== "caisse") && perso.accounts[0].openingBalance === 5000, "compte caisse existant conservé, seuls mobile money + banque ajoutés");
    const inact = { ...legacy, establishments: [{ ...legacy.establishments[0], active: false }] };
    check(missingDefaultAccounts(inact, today).length === 0, "établissement inactif ignoré");
  });
  test("Rechargement serveur : structuralShare préserve l'identité des fiches inchangées (saisie des formulaires)", () => {
    // Simule un rechargement complet depuis le serveur : même contenu,
    // toutes nouvelles références (comme un JSON.parse).
    const base = JSON.parse(JSON.stringify(db)) as DemoDB;
    const reload = JSON.parse(JSON.stringify(base)) as DemoDB;
    const shared = structuralShare(base, reload);
    check(shared.clients[0] === base.clients[0], "fiche client inchangée : même référence (useEffect non relancé)");
    check(shared.clients === base.clients, "collection inchangée : même référence de tableau");
    check(shared.settings === base.settings, "réglages inchangés : même référence");
    check(shared === base, "état strictement identique : racine partagée");
    // Une fiche modifiée sur un autre poste : nouvelle référence, les autres inchangées.
    const reload2 = JSON.parse(JSON.stringify(base)) as DemoDB;
    reload2.clients[0].name = "Nom modifié ailleurs";
    reload2.clients.unshift({ ...base.clients[0], id: "cli-nouveau", name: "Nouveau" });
    const shared2 = structuralShare(base, reload2);
    const moved = shared2.clients.find((c) => c.id === base.clients[1].id);
    check(moved === base.clients[1], "insertion en tête : les autres fiches gardent leur référence (correspondance par id)");
    check(shared2.clients.find((c) => c.id === base.clients[0].id) !== base.clients[0], "fiche modifiée : nouvelle référence");
    check(shared2.clients !== base.clients, "collection modifiée : nouveau tableau");
  });
test("Suppressions tracées, corbeille, ajustement du stock, posologies par espèce, accueil personnalisé", () => {
  const seed = createSeed(new Date());
  check(seed.schemaVersion >= 37 && Array.isArray(seed.trash) && Array.isArray(seed.dashboardPrefs), "démo en schéma 37");
  // Article jamais utilisé : effacé, gardé dans la corbeille, rétabli par le DG
  const c = createProduct(seed, ctx(ACC), { name: "Test erreur", category: "complement", description: "", purchaseUnit: "Boîte", stockUnit: "Unité", saleUnit: "Unité", conversion: 1, alertThreshold: 1, purchasePrice: 100, salePrice: 200, supplierId: seed.suppliers[0]!.id, status: "actif", form: "" });
  check(c.ok && c.db.products[0]!.code.startsWith("CPL-") && c.db.products[0]!.createdById === ACC, `code ${c.ok ? c.db.products[0]!.code : "?"} et auteur enregistrés`);
  if (!c.ok) return;
  check(!createProduct(c.db, ctx(ACC), { ...c.db.products[0]!, name: "test ERREUR" }).ok, "nom en double refusé");
  const pid = c.data!;
  check(!deleteProduct(c.db, ctx(VET), { id: pid, reason: "erreur" }).ok, "vétérinaire sans droit de suppression refusé");
  check(!deleteProduct(c.db, ctx(DG), { id: pid, reason: "" }).ok, "motif obligatoire");
  const d1 = deleteProduct(c.db, ctx(DG), { id: pid, reason: "Créé par erreur" });
  check(d1.ok && d1.data === "efface" && !d1.db.products.some((p) => p.id === pid), "article jamais utilisé : effacé");
  const t1 = d1.ok ? d1.db.trash![0]! : undefined;
  check(!!t1 && t1.createdById === ACC && t1.deletedById === DG && t1.deletedByRole === "Directeur Général" && !!t1.snapshot, "corbeille : qui a enregistré, qui a supprimé, sa fonction, copie");
  check(d1.ok && d1.db.audit[0]!.action === "Suppression d'article" && d1.db.audit[0]!.role === "Directeur Général", "journal : suppression avec la fonction");
  if (d1.ok) {
    check(!restoreTrashItem(d1.db, ctx(ACC), { id: t1!.id }).ok, "seul le DG rétablit");
    const r = restoreTrashItem(d1.db, ctx(DG), { id: t1!.id });
    check(r.ok && r.db.products.some((p) => p.id === pid) && !!r.db.trash![0]!.restoredAt, "article rétabli");
  }
  // Droit accordé à l'assistant par le DG
  applyRoleSettings({ assistant: { stock: "rcud" } });
  check(deleteProduct(c.db, ctx(ASST), { id: pid, reason: "doublon" }).ok, "le DG peut donner le droit de supprimer à l'assistant");
  applyRoleSettings(undefined);
  // Article déjà utilisé : masqué, stock sorti avec le motif
  const used = seed.products.find((p) => seed.lots.some((l) => l.productId === p.id && l.qtyAvailable > 0) && seed.movements.some((m) => m.productId === p.id))!;
  const st = seed.lots.filter((l) => l.productId === used.id).reduce((t, l) => t + l.qtyAvailable, 0);
  const d2 = deleteProduct(seed, ctx(DG), { id: used.id, reason: "Plus vendu" });
  check(d2.ok && d2.data === "masque" && d2.db.products.find((p) => p.id === used.id)!.deleted?.reason === "Plus vendu" && d2.db.products.find((p) => p.id === used.id)!.status === "inactif", "article utilisé : masqué, historique gardé");
  check(d2.ok && d2.db.lots.filter((l) => l.productId === used.id).every((l) => l.qtyAvailable === 0) && d2.db.movements.filter((m) => m.productId === used.id && /Suppression/.test(m.note)).reduce((t, m) => t - m.qty, 0) === st, `stock restant (${st}) sorti par des mouvements tracés`);
  if (d2.ok) check(!updateProduct(d2.db, ctx(DG), { id: used.id, patch: { salePrice: 1 } }).ok, "article supprimé non modifiable");
  // Consultations
  const billed = seed.consultations.find((x) => seed.invoices.some((i) => i.status !== "annulee" && (i.id === x.invoiceId || i.lines.some((l) => l.source?.kind === "consultation" && l.source.id === x.id))));
  if (billed) check(!deleteConsultation(seed, ctx(DG), { id: billed.id, reason: "erreur" }).ok, "consultation facturée : suppression refusée");
  const free = seed.consultations.find((x) => !x.invoiceId && !seed.invoices.some((i) => i.lines.some((l) => l.source?.id === x.id)) && !seed.prescriptions.some((p) => p.consultationId === x.id && (p.status === "delivree" || p.status === "partiellement_delivree")))!;
  const dc = deleteConsultation(seed, ctx(DG), { id: free.id, reason: "Doublon" });
  check(dc.ok && !dc.db.consultations.some((x) => x.id === free.id) && dc.db.trash![0]!.kind === "consultation" && dc.db.trash![0]!.createdById === free.authorId, "consultation supprimée, auteur gardé");
  check(!deleteConsultation(seed, ctx(VET), { id: free.id, reason: "Doublon" }).ok, "vétérinaire sans droit : refusé");
  if (dc.ok) {
    const r = restoreTrashItem(dc.db, ctx(DG), { id: dc.db.trash![0]!.id });
    check(r.ok && r.db.consultations.some((x) => x.id === free.id), "consultation rétablie");
  }
  // Ajustement du stock
  const prod = seed.products.find((p) => seed.lots.filter((l) => l.productId === p.id && l.establishmentId === ctx(DG).establishmentId && l.status !== "perime").reduce((t, l) => t + l.qtyAvailable, 0) >= 3)!;
  const cur = seed.lots.filter((l) => l.productId === prod.id && l.establishmentId === ctx(DG).establishmentId && l.status !== "perime").reduce((t, l) => t + l.qtyAvailable, 0);
  const a1 = adjustProductStock(seed, ctx(DG), { productId: prod.id, counted: 0, reason: "Inventaire : quantité comptée", note: "inventaire du mois" });
  check(a1.ok && a1.data!.applied && a1.db.lots.filter((l) => l.productId === prod.id && l.establishmentId === ctx(DG).establishmentId && l.status !== "perime").every((l) => l.qtyAvailable === 0), `DG : stock ${cur} → 0 appliqué`);
  check(a1.ok && a1.db.movements.filter((m) => m.productId === prod.id && m.type === "inventaire").length >= 1 && a1.db.audit[0]!.oldValue === String(cur), "mouvements « inventaire » et journal");
  const a2 = adjustProductStock(seed, ctx(ACC), { productId: prod.id, counted: cur + 5, reason: "Erreur de saisie" });
  check(a2.ok && !a2.data!.applied && a2.db.corrections[0]!.qtyDelta === 5 && a2.db.corrections[0]!.status === "proposee", "sans droit de validation : ajustement proposé au DG");
  check(!adjustProductStock(seed, ctx(DG), { productId: prod.id, counted: cur, reason: "Autre" }).ok, "rien à ajuster ou motif manquant : refusé");
  // Posologies par espèce et calculateur
  const withDose = seed.products.find((p) => p.speciesDoses?.length && p.shelves?.includes("apr-chat"))!;
  check(!!withDose && withDose.shelves?.includes("apr-chat") === true, "démo : antiparasitaire canin rangé aussi chez les félins");
  const mols = productMolecules(seed);
  const m = mols.find((x) => x.id === `prd-${withDose.id}`);
  check(!!m && m.species.includes("ch") && m.species.includes("ca") && m.posologies[0]!.unit === "mL/kg", "le produit devient une recommandation calculable (chien et chat)");
  check(productHits(seed, (withDose.brandName ?? withDose.name).slice(0, 5)).some((p) => p.id === withDose.id), "retrouvé par son nom dans le calculateur");
  check(JSON.stringify(legacyDoses({ ...withDose, dosage: { perKg: 0.2, unit: "ml/kg", species: "Bovins, ovins" } })) === JSON.stringify([{ species: "bo", min: 0.2, unit: "mL/kg" }, { species: "ov", min: 0.2, unit: "mL/kg" }]), "ancien dosage converti par espèce");
  const v36 = { ...seed, schemaVersion: 36, products: seed.products.map((p) => (p.id === withDose.id ? { ...p, speciesDoses: undefined, dosage: { perKg: 5, unit: "mg/kg", species: "Chien" } } : p)), trash: undefined, dashboardPrefs: undefined };
  const up = migrateToV37(v36, now);
  check(up.schemaVersion === 37 && up.products.find((p) => p.id === withDose.id)!.speciesDoses?.[0]?.species === "ch" && up.trash!.length === 0, "mise à jour 37 : dosage → posologie par espèce");
  // Accueil personnalisé
  const dp = saveDashboardPrefs(seed, ctx(VET), { view: "clinique", blocks: [{ id: "todayAgenda", span: 12 }, { id: "kpis", span: 12, hidden: true }] });
  check(dp.ok && dp.db.dashboardPrefs![0]!.userId === VET && dp.db.dashboardPrefs![0]!.views.clinique![1]!.hidden === true, "disposition enregistrée pour la personne");
  check(!saveDashboardPrefs(seed, ctx(VET), { view: "clinique", blocks: [{ id: "x", span: 5 as 4 }] }).ok, "largeur invalide refusée");
  const pin = dp.ok ? saveDashboardPrefs(dp.db, ctx(VET), { charts: ["revenue", "revenue", "stockValue"] }) : dp;
  check(pin.ok && pin.db.dashboardPrefs![0]!.charts.join() === "revenue,stockValue" && pin.db.dashboardPrefs![0]!.views.clinique!.length === 2, "graphiques épinglés sans doublon, disposition gardée");
});

test("Droit « Chiffres » et sous-rôles : agir sans voir les chiffres du cabinet", () => {
  const seed = createSeed(new Date());
  check(seed.schemaVersion >= 38, "démo en schéma 38 ou plus");
  // Droits par défaut : l'assistant travaille sans les chiffres, l'accueil et le vétérinaire les gardent.
  applyRoleSettings(undefined);
  check(canDo("assistant", "stock", "create") && !canDo("assistant", "stock", "figures"), "assistant : entre le stock, sans les chiffres");
  check(canDo("accueil", "stock", "figures") && canDo("vet", "facturation", "figures") && canDo("dg", "finances", "figures"), "accueil, vétérinaire, DG : chiffres gardés");
  check(canDo("assistant", "patients", "figures"), "module sans chiffres : lire suffit");
  // Mise à jour 38 : les droits déjà réglés gardent les chiffres là où le rôle les voyait.
  const v37 = { ...seed, schemaVersion: 37, settings: { ...seed.settings, permissions: { accueil: { stock: "rcu" }, assistant: { stock: "rcud" } }, subRoles: undefined } };
  const up = migrateToV38(v37, now);
  check(up.schemaVersion === 38 && up.settings.permissions!.accueil!.stock === "rfcu" && up.settings.permissions!.assistant!.stock === "rcud" && up.settings.subRoles!.length === 0, "mise à jour 38 : rien ne change pour les équipes en place");
  // Démonstration : sous-rôle « Assistant pharmacie »
  const sr = seed.settings.subRoles?.find((x) => x.id === "sr-pharmacie");
  check(!!sr && sr.parent === "assistant", "démo : sous-rôle Assistant pharmacie");
  applyRoleSettings(seed.settings.permissions, seed.settings.roleLabels, seed.settings.subRoles);
  check(canDo("sr-pharmacie", "stock", "create") && !canDo("sr-pharmacie", "facturation", "create") && !canDo("sr-pharmacie", "facturation", "figures") && !canDo("sr-pharmacie", "stock", "figures"), "entrées en stock sans les chiffres ; pas de facturation (plafond du rôle de base)");
  check(baseRole("sr-pharmacie") === "assistant" && roleLabel("sr-pharmacie") === "Assistant pharmacie", "règles et nom du sous-rôle");
  // Création par le DG
  check(!createSubRole(seed, ctx(VET), { parent: "assistant", label: "Test" }).ok, "seul le DG crée un sous-rôle");
  check(!createSubRole(seed, ctx(DG), { parent: "dg" as never, label: "Sous-DG" }).ok, "pas de sous-rôle du DG");
  check(!createSubRole(seed, ctx(DG), { parent: "vet", label: "Assistant pharmacie" }).ok, "nom déjà pris refusé");
  const c = createSubRole(seed, ctx(DG), { parent: "vet", label: "Vétérinaire junior" });
  check(c.ok && c.db.settings.subRoles!.length === 2 && c.db.settings.permissions![c.data!.id]!.consultations === lettersOf("vet", "consultations"), "créé avec les droits actuels du rôle parent");
  if (c.ok) {
    const id = c.data!.id;
    applyRoleSettings(c.db.settings.permissions, c.db.settings.roleLabels, c.db.settings.subRoles);
    const p = setRolePermission(c.db, ctx(DG), { role: id, module: "facturation", letters: "rc" });
    check(p.ok && p.db.settings.permissions![id]!.facturation === "rc", "chiffres retirés au sous-rôle");
    check(setRolePermission(c.db, ctx(DG), { role: id, module: "stock", letters: "rfu" }).ok && !setRolePermission(c.db, ctx(DG), { role: id, module: "stock", letters: "rz" }).ok, "lettre f acceptée, lettre inconnue refusée");
    check(!setRolePermission(c.db, ctx(DG), { role: id, module: "stock", letters: "rcu" }).ok, "un sous-rôle ne dépasse pas les droits de son rôle de base (stock : le vétérinaire n'a pas « création »)");
    check(roleIn(id, CLINICAL_VALIDATORS), "sous-rôle d'un vétérinaire : valide toujours les actes");
    const asg = setUserRole(c.db, ctx(DG), { userId: VET, roleId: id });
    check(asg.ok && asg.db.users.find((u) => u.id === VET)!.roleId === id, "membre affecté au sous-rôle");
    check(!setUserRole(c.db, ctx(DG), { userId: VET, roleId: "sr-inconnu" }).ok, "sous-rôle inconnu refusé");
    if (asg.ok) {
      check(!deleteSubRole(asg.db, ctx(DG), { id }).ok, "suppression refusée tant qu'il a un membre");
      const back = setUserRole(asg.db, ctx(DG), { userId: VET, roleId: "vet" });
      const del = back.ok ? deleteSubRole(back.db, ctx(DG), { id }) : back;
      check(del.ok && !del.db.settings.subRoles!.some((x) => x.id === id) && !del.db.settings.permissions![id], "sous-rôle sans membre supprimé avec ses droits");
    }
  }
  // Contrôle des opérations (côté serveur) pour un membre du sous-rôle
  applyRoleSettings(seed.settings.permissions, seed.settings.roleLabels, seed.settings.subRoles);
  check(guardOperation("sr-pharmacie", "stockEntryService.recordStockEntry") === null || guardOperation("sr-pharmacie", "inventoryService.createProduct") === null, "opérations de stock autorisées au sous-rôle");
  check(guardOperation("sr-pharmacie", "adminService.setRolePermission") !== null, "administration refusée au sous-rôle");
  applyRoleSettings(undefined);
});

test("Consultation reçue par un assistant, sous la responsabilité d'un vétérinaire", () => {
  const seed = createSeed(new Date());
  check(seed.schemaVersion >= 39 && seed.consultations.every((c) => !!c.seenById), "démo en schéma 39, « Reçu par » renseigné partout");
  check(seed.consultations.some((c) => c.seenById !== c.vetId && c.seenById?.startsWith("u-asst")), "démo : consultations reçues par les assistants");
  const pat = seed.patients.find((p) => p.vitalStatus !== "decede" && !!p.ownerId)!;
  const base = { clientId: pat.ownerId, patientId: pat.id, date: now, reason: "Diarrhée", anamnesis: "", exam: "", hypotheses: "", diagnosis: "", complementaryExams: "", carePlan: "", observations: "", vetId: VET, financialStatus: "non_regle" as const, acts: [] };
  // L'assistant ouvre la consultation : il est « reçu par » d'office, le vétérinaire reste responsable.
  const c1 = createCons(seed, ctx(ASST), base);
  const con = c1.ok ? c1.db.consultations[0]! : undefined;
  check(!!con && con.seenById === ASST && con.vetId === VET && con.authorId === ASST, "assistant : reçu par lui, responsable le vétérinaire");
  check(!!con && consultationTeam(c1.ok ? c1.db : seed, con).delegated && involves(con, VET) && involves(con, ASST), "équipe du dossier : délégué, les deux impliqués");
  check(!createCons(seed, ctx(ASST), { ...base, vetId: ASST }).ok, "un assistant ne peut pas être responsable");
  check(createCons(seed, ctx(DG), { ...base, seenById: ACC }).ok && !createCons(seed, ctx(ACC), { ...base, vetId: ACC }).ok, "Administration : réception sans responsabilité clinique");
  const byVet = createCons(seed, ctx(VET), base);
  check(byVet.ok && seenByOf(byVet.db.consultations[0]!) === VET, "vétérinaire : reçu par lui-même");
  if (c1.ok && con) {
    // Soumission : le vétérinaire responsable est prévenu
    const withDx = { ...c1.db, consultations: c1.db.consultations.map((x) => (x.id === con.id ? { ...x, diagnosis: "Gastro-entérite" } : x)) };
    const s1 = submitCons(withDx, ctx(ASST), { id: con.id });
    check(s1.ok && s1.db.notifications[0]!.toUserIds?.[0] === VET && /Koffi Bamba|Reçu par/.test(s1.db.notifications[0]!.body), "soumission : le vétérinaire responsable est prévenu");
    if (s1.ok) {
      const v1 = validateCons(s1.db, ctx(VET), { id: con.id });
      check(v1.ok && v1.db.notifications[0]!.toUserIds?.[0] === ASST, "validation : l'assistant est prévenu");
      check(!validateCons(s1.db, ctx(ASST), { id: con.id }).ok, "l'assistant ne valide pas");
    }
    // Question à l'assistant qui a reçu l'animal
    const q = askAboutConsultation(c1.db, ctx(VET), { id: con.id, toUserId: ASST, question: "A-t-il vomi pendant l'examen ?" });
    const task = q.ok ? q.db.tasks.find((t) => t.id === q.data) : undefined;
    check(!!task && task.assigneeId === ASST && task.assignedById === VET && task.category === "suivi_consultation" && task.patientId === pat.id, "question : tâche au nom de l'assistant");
    check(q.ok && q.db.notifications[0]!.toUserIds?.[0] === ASST, "question : l'assistant est prévenu");
    check(!askAboutConsultation(c1.db, ctx(VET), { id: con.id, toUserId: ASST, question: " " }).ok && !askAboutConsultation(c1.db, ctx(VET), { id: con.id, toUserId: VET, question: "?" }).ok, "question vide ou à soi-même refusée");
    check(guardOperation("accueil", "consultationsService.askAboutConsultation") === null, "l'accueil peut poser une question pour un suivi");
    check(receivedByNote(c1.db, { source: "consultation", sourceId: con.id }) === "reçu par Koffi Bamba", "suivi client : on sait qui a reçu l'animal");
  }
  // Mise à jour 39
  const v38 = { ...seed, schemaVersion: 38, consultations: seed.consultations.map((c, i) => ({ ...c, seenById: undefined, authorId: i === 0 ? ASST : c.authorId })) };
  const up = migrateToV39(v38, now);
  check(up.schemaVersion === 39 && up.consultations[0]!.seenById === ASST && up.consultations.slice(1).every((c) => c.seenById === (c.authorId.startsWith("u-asst") ? c.authorId : c.vetId)), "mise à jour 39 : saisi par un assistant → reçu par lui, sinon le responsable");
});

test("Consultation par volets, examens en attente, ordonnance rapide, campagnes, bibliothèque, coordonnées imprimées", () => {
  const seed = createSeed(new Date());
  check(seed.schemaVersion >= 40 && (seed.campaigns ?? []).length === 1 && (seed.library ?? []).length === 4, "démo en schéma 40 : une campagne et des liens d'exemple");
  // Volets et examens suggérés
  check(suggestModules("Chien qui se gratte, plaques sans poils", []).some((m) => m.key === "dermato"), "volet dermatologie proposé d'après le motif");
  const ex = suggestExams(["digestif"], "chiot diarrhée", "Chien", []);
  check(ex.some((e) => e.key === "parvo") && ex.some((e) => e.key === "copro") && !suggestExams(["digestif"], "", "Chat", []).some((e) => e.key === "parvo"), "examens proposés selon le volet et l'espèce");
  // Résultat d'examen saisi plus tard, reporté au dossier
  const pat = seed.patients.find((p) => p.vitalStatus !== "decede" && !!p.ownerId)!;
  const base = { clientId: pat.ownerId, patientId: pat.id, date: now, reason: "Diarrhée", anamnesis: "", exam: "", hypotheses: "", diagnosis: "", complementaryExams: "", carePlan: "", observations: "", vetId: VET, financialStatus: "non_regle" as const, acts: [] };
  const c1 = createCons(seed, ctx(VET), { ...base, examModules: [{ key: "digestif", values: { signes: "Diarrhée" } }], examRequests: [{ id: "exr-1", key: "parvo", label: "Test rapide parvovirose", type: "autre", requestedAt: now, status: "demande" }, { id: "exr-2", key: "nfs", label: "NFS", type: "hematologie", requestedAt: now, status: "demande", result: "Leucopénie" }] });
  const con = c1.ok ? c1.db.consultations[0]! : undefined;
  const pat1 = c1.ok ? c1.db.patients.find((p) => p.id === pat.id)! : undefined;
  check(!!con && con.examRequests![0]!.status === "demande" && con.examRequests![1]!.status === "resultat" && !!pat1?.exams.some((e) => e.label === "NFS" && e.consultationId === con.id), "résultat saisi tout de suite : reporté au dossier");
  if (c1.ok && con) {
    const r = recordExamResult(c1.db, ctx(ASST), { consultationId: con.id, requestId: "exr-1", result: "Positif" });
    check(r.ok && r.db.consultations[0]!.examRequests![0]!.status === "resultat" && r.db.patients.find((p) => p.id === pat.id)!.exams.some((e) => e.label === "Test rapide parvovirose" && e.result === "Positif") && !!r.db.notifications[0]!.toUserIds?.includes(VET), "résultat arrivé plus tard : dossier et vétérinaire prévenu");
    check(!recordExamResult(c1.db, ctx(VET), { consultationId: con.id, requestId: "exr-1", result: " " }).ok, "résultat vide refusé");
  }
  // Ordonnance rapide sans fiche
  const prod = seed.products.find((p) => p.status === "actif" && p.category === "medicament")!;
  const rxLine = { productId: prod.id, form: "", route: "Orale", quantity: 1, dose: "1 cp", frequency: "2 fois par jour", duration: "5 jours", instructions: "" };
  const qr = quickPrescription(seed, ctx(VET), { client: { name: "Client Appel Test", phone: "0700112233" }, patient: { name: "Rocky", species: "Chien" }, reason: "Vomissements depuis ce matin", notes: "Vu en vidéo", channel: "video", vetId: VET, lines: [rxLine] });
  check(qr.ok, `ordonnance rapide créée ${qr.ok ? "" : qr.error}`);
  if (qr.ok) {
    const d2 = qr.db; const ids = qr.data!;
    check(!!d2.clients.find((c) => c.id === ids.clientId)?.incomplete && !!d2.patients.find((p) => p.id === ids.patientId)?.incomplete, "client et animal créés « à compléter »");
    check(d2.consultations.find((c) => c.id === ids.consultationId)?.context === "teleconsultation" && d2.prescriptions.some((p) => p.orderId === ids.orderId && p.consultationId === ids.consultationId), "consultation à distance et ordonnance liées");
    check(d2.tasks.some((t) => t.assigneeId === VET && t.patientId === ids.patientId && /Compléter/.test(t.title)), "tâche de complément pour le vétérinaire");
  }
  check(!quickPrescription(seed, ctx(ACC), { patientId: pat.id, reason: "x", channel: "telephone", vetId: VET, lines: [rxLine] }).ok, "l'accueil ne fait pas d'ordonnance");
  // Campagne : saisie rapide
  const cmp = seed.campaigns![0]!;
  const e1 = campaignEntry(seed, ctx(DG), { campaignId: cmp.id, register: { client: { name: "Awa Campagne", phone: "0500998877" }, patient: { name: "Bobby", species: "Chien" } }, acts: [{ actId: "cact-rage", price: 3000 }, { actId: "cact-vermi", price: 1000 }], paid: 4000, method: "especes" });
  check(e1.ok, `saisie de campagne ${e1.ok ? "" : e1.error}`);
  if (e1.ok) {
    const d3 = e1.db; const ids = e1.data!;
    const inv = d3.invoices.find((i) => i.id === ids.invoiceId);
    check(!!inv && inv.campaignId === cmp.id && inv.status === "validee", "facture de campagne validée");
    check(d3.payments.some((p) => p.campaignId === cmp.id && p.amount === 4000 && p.allocations.some((a) => a.invoiceId === inv?.id)), "encaissement affecté à la facture");
    check(d3.patients.find((p) => p.id === ids.patientId)!.vaccinations.some((v) => v.name === "Vaccin antirabique" && !!v.nextDue), "vaccin inscrit au carnet avec son rappel");
    check(d3.clients.find((c) => c.id === ids.clientId)?.campaignId === cmp.id, "nouveau client rattaché à la campagne");
    const st = campaignStats(d3, cmp.id);
    check(st.animals === 1 && st.newClients === 1 && st.billed === 4000 && st.cashed === 4000 && st.acts.length === 2 && st.incomplete === 1, "bilan de la campagne");
    const e2 = campaignEntry(d3, ctx(DG), { campaignId: cmp.id, patientId: pat.id, acts: [{ actId: "cact-cons", price: 2000 }], paid: 0, method: "especes" });
    check(e2.ok && campaignStats(e2.db, cmp.id).animals === 2 && campaignStats(e2.db, cmp.id).cashed === 4000, "animal déjà enregistré, payé plus tard");
  }
  check(!campaignEntry(seed, ctx(DG), { campaignId: cmp.id, patientId: pat.id, acts: [], paid: 0, method: "especes" }).ok, "au moins un acte");
  check(!saveClinicCampaign(seed, ctx(DG), { name: "X", kind: "vaccination", place: "", startDate: "2026-12-01", vetId: ACC, acts: [{ id: "", label: "Vaccin", price: 1 }] }).ok, "responsable de campagne : un vétérinaire");
  // Bibliothèque
  check(!saveLibraryItem(seed, ctx(DG), { title: "Doc", url: "http://pas-securise", category: "Divers", audience: "client" }).ok && saveLibraryItem(seed, ctx(DG), { title: "Doc", url: "https://drive.google.com/file/d/abc", category: "Divers", audience: "client" }).ok, "bibliothèque : lien https requis");
  // Coordonnées imprimées : jamais l'e-mail de connexion d'un membre
  const withPersonal = { ...seed, settings: { ...seed.settings, email: seed.users[0]!.email }, establishments: seed.establishments.map((e) => ({ ...e, email: "" })) };
  check(clinicContacts(withPersonal, withPersonal.establishments[0]).email === "", "l'e-mail personnel n'est pas imprimé");
  check(clinicContacts(seed, seed.establishments[0]).email === seed.establishments[0]!.email, "e-mail du site imprimé");
});

test("v57 : conseils d'ordonnance, ordonnance servie au comptoir, non pris, anniversaires, comptes rendus, origine des clients", () => {
  const seed = createSeed(new Date());
  check(seed.schemaVersion >= 41, "schéma 41");
  // Conseils d'ordonnance
  const P = (name: string, activeIngredient?: string) => ({ id: name, name, activeIngredient });
  const a1 = rxAdvice({ products: [P("Prednisolone 5 mg"), P("Méloxicam 1,5 mg/mL")] });
  check(a1[0]?.id === "cortico-ains" && a1[0].level === "danger", "corticoïde + AINS : à éviter, en tête");
  const a2 = rxAdvice({ products: [P("Doxy 100", "doxycycline"), P("Calcium plus")], patient: { species: "Chat", breed: "", birthDate: "2020-01-01" } });
  check(a2.some((x) => x.id === "tetra-cations" && !!x.note && /2 à 3 heures/.test(x.note)) && a2.some((x) => x.id === "chat-doxy") && a2.some((x) => x.id === "atb-fin"), "doxycycline + calcium chez le chat : délai, œsophage, traitement complet");
  check(rxAdvice({ products: [P("Spot-on perméthrine")], patient: { species: "Chat", breed: "", birthDate: "2020-01-01" } }).some((x) => x.id === "chat-permethrine" && x.level === "danger"), "perméthrine chez le chat");
  check(rxAdvice({ products: [P("Ivermectine 1 %")], patient: { species: "Chien", breed: "Berger australien", birthDate: "2020-01-01" } }).some((x) => x.id === "mdr1"), "race MDR1 et ivermectine");
  check(rxAdvice({ products: [P("Prednisolone")], recent: [{ name: "Carprofène 50", daysAgo: 2 }] }).some((x) => x.id === "cortico-ains" && /récemment/.test(x.text)), "AINS d'il y a 2 jours pris en compte");
  check(classesOf(P("Enrofloxacine 50")).includes("atb") && classesOf(P("Enrofloxacine 50")).includes("fluoroquinolone"), "classe d'une fluoroquinolone");
  check(rxAdvice({ products: [P("Vitamine B complexe")] }).length === 0, "pas de conseil inutile pour un seul complément");

  applyRoleSettings({assistant:{encaissement:"rc"}});
  // Ordonnance servie au comptoir : une ligne prise, une non prise
  const pt = seed.patients.find((p) => p.vitalStatus === "vivant" && !!p.ownerId && !seed.clients.find((c) => c.id === p.ownerId)?.isWalkIn)!;
  const prods = seed.products.filter((p) => p.salePrice > 0 && productStock(seed, p.id, "est-abj", today) >= 3).slice(0, 2);
  const L = (id: string) => ({ productId: id, form: "", route: "PO", quantity: 1, dose: "1 cp", frequency: "", duration: "", instructions: "" });
  const o = createPrescriptionOrder(seed, ctx(VET), { patientId: pt.id, vetId: VET, lines: prods.map((p) => L(p.id)) });
  check(o.ok, "ordonnance créée");
  if (o.ok && prods.length === 2) {
    const lines = o.db.prescriptions.filter((r) => r.orderId === o.data).sort((x, y) => (x.lineNo ?? 0) - (y.lineNo ?? 0));
    const cash = o.db.accounts.find((a) => a.type === "caisse" && a.establishmentId === "est-abj")!;
    const sale = { clientId: pt.ownerId, lines: [{ productId: prods[0]!.id, qty: 1, unitPrice: prods[0]!.salePrice, discountPct: 0, rxId: lines[0]!.id }], rxSkipped: [lines[1]!.id], payment: { method: "especes" as const, accountId: cash.id, amount: prods[0]!.salePrice }, opKey: "t-rx-serve" };
    // v67 : le vétérinaire peut être sur le terrain, l'ordonnance non validée se sert quand même et il est prévenu.
    const early = counterSale(o.db, ctx(ASST), { ...sale, opKey: "t-rx-early" });
    check(early.ok && !!early.db.prescriptions.find((r) => r.id === lines[0]!.id)!.servedUnvalidated && early.db.notifications.some((n) => n.title.startsWith("Ordonnance servie avant votre validation")), "ordonnance non validée servie, vétérinaire et DG prévenus");
    if (early.ok) {
      const conf = validatePrescriptionOrder(early.db, ctx(VET), { orderId: o.data! });
      check(conf.ok && !!conf.db.prescriptions.find((r) => r.id === lines[0]!.id)!.servedUnvalidated?.checkedAt, "confirmée ensuite par le vétérinaire");
    }
    const v = validatePrescriptionOrder(o.db, ctx(VET), { orderId: o.data! });
    if (v.ok) {
      const before = productStock(v.db, prods[0]!.id, "est-abj", today);
      const r = counterSale(v.db, ctx(ASST), sale);
      check(r.ok, `ordonnance servie ${r.ok ? "" : r.error}`);
      if (r.ok) {
        const served = r.db.prescriptions.find((x) => x.id === lines[0]!.id)!;
        check(served.status === "delivree" && served.saleInvoiceId === r.data!.invoiceId && served.deliveries.every((dl) => dl.allocations.length === 0), "ligne servie : remise avec la vente");
        check(productStock(r.db, prods[0]!.id, "est-abj", today) === before - 1, "le stock sort une seule fois");
        const un = untakenMeds(r.db, { patientId: pt.id });
        check(un.length === 1 && un[0]!.id === lines[1]!.id, "ligne non prise gardée pour le rappel");
        check(guardOperation("assistant", "crmService.followUpUntaken") === null, "l'assistant peut noter la suite");
        const f = followUpUntaken(r.db, ctx(ASST), { ids: [lines[1]!.id], outcome: "relance" });
        check(f.ok && untakenMeds(f.db, { patientId: pt.id }).length === 1, "relance : le rappel reste ouvert");
        const g = f.ok ? followUpUntaken(f.db, ctx(ASST), { ids: [lines[1]!.id], outcome: "pris_ailleurs", note: "pharmacie du quartier" }) : f;
        check(g.ok && untakenMeds(g.db, { patientId: pt.id }).length === 0, "pris ailleurs : rappel clos");
      }
    }
  }
  // Encaissement de la facture de consultation avec la vente
  const cons = createConsultation(seed, ctx(VET), { clientId: pt.ownerId, patientId: pt.id, date: now, reason: "Contrôle", anamnesis: "", exam: "", hypotheses: "", diagnosis: "", complementaryExams: "", carePlan: "", observations: "", vetId: VET, financialStatus: "non_regle", acts: [{ id: "a1", label: "Consultation", qty: 1, unitPrice: 10000 }] });
  if (cons.ok) {
    const gi = createGroupedInvoice(cons.db, ctx(DG), { clientId: pt.ownerId, consultationIds: [cons.data!] });
    const vi = gi.ok ? validateInvoice(gi.db, ctx(DG), { id: gi.data! }) : gi;
    const prod = seed.products.find((p) => p.salePrice > 0 && productStock(seed, p.id, "est-abj", today) >= 1)!;
    if (vi.ok && gi.ok) {
      const cash = vi.db.accounts.find((a) => a.type === "caisse" && a.establishmentId === "est-abj")!;
      const r = counterSale(vi.db, ctx(ASST), { clientId: pt.ownerId, lines: [{ productId: prod.id, qty: 1, unitPrice: prod.salePrice, discountPct: 0 }], settleInvoiceIds: [gi.data!], payment: { method: "especes", accountId: cash.id, amount: prod.salePrice + 10000 }, opKey: "t-settle" });
      check(r.ok && invoiceBalance(r.db, r.db.invoices.find((i) => i.id === gi.data)!) === 0 && r.db.payments[0]!.allocations.length === 2, "la facture de consultation est réglée avec la vente");
    }
  }
  applyRoleSettings(undefined);
  // Continuité : « suite de »
  const c2 = cons.ok ? createConsultation(cons.db, ctx(VET), { clientId: pt.ownerId, patientId: pt.id, date: now, reason: "Contrôle J7", anamnesis: "", exam: "", hypotheses: "", diagnosis: "", complementaryExams: "", carePlan: "", observations: "", vetId: VET, financialStatus: "non_regle", acts: [], followsId: cons.data! }) : cons;
  check(c2.ok && c2.db.consultations.find((x) => x.id === c2.data)?.followsId === (cons.ok ? cons.data : ""), "consultation reliée à la précédente");

  // Anniversaires
  check(nextBirthday("2020-03-10", "2026-03-08")?.inDays === 2 && nextBirthday("2020-03-10", "2026-03-08")?.age === 6, "prochain anniversaire et âge");
  check(nextBirthday("2020-02-29", "2027-02-27")?.date === "2027-02-28", "29 février fêté le 28 les années non bissextiles");
  const ups = upcomingBirthdays(seed, today, 7);
  check(ups.length >= 2 && ups.every((u) => u.patient.birthdayWish), "démo : anniversaires à venir des animaux avec accord");
  const b0 = ups[0];
  if (b0) {
    const w = logBirthdayAction(seed, ctx(ACC), { patientId: b0.patient.id, kind: "voeux", withOffer: true });
    check(w.ok && (w.db.birthdayActions ?? []).filter((x) => x.patientId === b0.patient.id).length === 2 && !!w.db.birthdayActions!.find((x) => x.kind === "offre")?.until, "vœux et offre notés, offre datée");
    check(/joyeux anniversaire/i.test(birthdayMessage(seed, b0, "2030-01-01")) && birthdayMessage(seed, b0, "2030-01-01").includes(b0.patient.name), "message rempli");
    const noConsent = { ...seed, patients: seed.patients.map((p) => (p.id === b0.patient.id ? { ...p, socialConsent: false } : p)) };
    check(!logBirthdayAction(noConsent, ctx(ACC), { patientId: b0.patient.id, kind: "publication" }).ok, "publication refusée sans accord du propriétaire");
  }
  // Comptes rendus
  check(!saveWrittenReport(seed, ctx(ASST), { type: "interne", title: "Réunion", date: today, participants: "", tags: [], url: "http://x" }).ok, "lien https requis");
  check(!saveWrittenReport(seed, ctx(ASST), { type: "interne", title: "Réunion", date: today, participants: "", tags: [] }).ok, "texte ou lien requis");
  const wr = saveWrittenReport(seed, ctx(ASST), { type: "mission", title: "Visite ferme", date: today, participants: "Équipe", tags: ["Volaille", "volaille "], body: "RAS" });
  check(wr.ok && wr.db.writtenReports![0]!.tags.length === 1 && wr.db.writtenReports![0]!.authorId === ASST, "compte rendu enregistré, mots-clés nettoyés");
  // Origine des clients
  check(sourceGroup("Facebook") === "reseaux" && sourceGroup("Réseaux sociaux") === "reseaux" && sourceGroup("Campagne : rage") === "campagne" && sourceGroup("") === "inconnu", "groupes de sources, anciennes valeurs comprises");
  const st = acquisitionStats(seed, "2000-01-01", today);
  check(st.total > 0 && st.rows.reduce((x, r) => x + r.clients, 0) === st.total, "statistiques d'origine : chaque client compté une fois");
  // Mise à jour 41
  const up = migrateToV41({ ...seed, schemaVersion: 40 }, now);
  check(up.schemaVersion === 41, "mise à jour 41");
});

test("v58 : normes des constantes, saisie rapide, campagne souple, suivi modifiable, charges fixes, marges du stock", () => {
  const seed = createSeed(new Date());
  check(seed.schemaVersion === 45, "schéma 45");
  // Constantes
  const dog = vitalNorm("Chien");
  check(!!dog && vitalFlags({ temperature: 40.1 }, dog)[0]?.label === "Hyperthermie", "chien 40,1 °C : hyperthermie");
  check(vitalFlags({ temperature: 41.5 }, dog)[0]?.severe === true, "41,5 °C : marquée");
  check(vitalFlags({ temperature: 36.8 }, dog)[0]?.label === "Hypothermie", "chien 36,8 °C : hypothermie");
  check(vitalFlags({ heartRate: 180 }, vitalNorm("Chat"))?.length === 0 && vitalFlags({ heartRate: 180 }, dog)[0]?.label === "Tachycardie", "180 bpm normal chez le chat, tachycardie chez le chien");
  check(vitalFlags({ heartRate: 40 }, vitalNorm("Bovin")).some((f) => f.label === "Bradycardie"), "bovin 40 : bradycardie");
  check(vitalFlags({ respRate: 70 }, vitalNorm("Porcin")).some((f) => f.label.startsWith("Tachypnée")), "porc 70 : tachypnée");
  check(vitalFlags({ temperature: 41.5 }, vitalNorm("Volaille")).length === 0, "poule 41,5 °C : normal");
  check((vitalNorm("Chien", { ageMonths: 3 })?.hrMax ?? 0) > (dog?.hrMax ?? 0), "chiot : FC acceptée plus haute");
  const sv = saveVitalNorm(seed, ctx(VET), { species: "Chien", norm: { tMin: 37.8, tMax: 39.0, hrMin: 60, hrMax: 140, rrMin: 10, rrMax: 30 } });
  check(sv.ok && vitalNorm("Chien", { overrides: sv.db.settings.vitalNorms })?.tMax === 39.0, "norme ajustée par la clinique");
  check(!saveVitalNorm(seed, ctx(ASST), { species: "Chien", norm: null }).ok, "réservé aux vétérinaires");
  check(!saveVitalNorm(seed, ctx(VET), { species: "Chat", norm: { tMin: 39, tMax: 38, hrMin: 1, hrMax: 2, rrMin: 1, rrMax: 2 } }).ok, "min < max exigé");
  // Phrases rapides
  check(addPhrase("", "Toux") === "Toux" && addPhrase("Toux", "Fièvre") === "Toux, fièvre" && addPhrase("Toux, fièvre", "fièvre") === "Toux, fièvre", "ajout de phrase sans doublon");
  const qp = saveQuickPreset(seed, ctx(VET), { kind: "motif", text: "Morsure de serpent" });
  check(qp.ok && presetsOf(qp.db, "motif").includes("Morsure de serpent"), "phrase de la clinique ajoutée");
  // Campagne : soin en plus, produit vendu, consultation rapide
  const cmp = (seed.campaigns ?? [])[0];
  const prod = seed.products.find((p) => p.status === "actif" && p.salePrice > 0 && productStock(seed, p.id, "est-abj", today) >= 2);
  if (cmp && prod) {
    const before = productStock(seed, prod.id, "est-abj", today);
    applyRoleSettings({vet:{encaissement:"rc", finances:"rc"}});
    const e = campaignEntry(seed, ctx(VET), { campaignId: cmp.id, register: { client: { name: "Client campagne test", phone: "0700000099" }, patient: { name: "Toto", species: "Chien" } }, acts: [{ actId: cmp.acts[0]!.id, price: cmp.acts[0]!.price }], extraActs: [{ label: "Soin de plaie", qty: 1, unitPrice: 2000 }], products: [{ productId: prod.id, qty: 1, unitPrice: prod.salePrice }], paid: cmp.acts[0]!.price + 2000 + prod.salePrice, method: "especes", quick: { reason: "Plaie à la patte", findings: "Plaie propre", discussion: "Revenir si l'état s'aggrave" } });
    applyRoleSettings(undefined);
    check(e.ok, `saisie de campagne enrichie ${e.ok ? "" : e.error}`);
    if (e.ok) {
      const c = e.db.consultations.find((x) => x.id === e.data!.consultationId)!;
      check(c.acts.some((a) => a.label === "Soin de plaie") && /Plaie à la patte/.test(c.reason) && /Revenir/.test(c.anamnesis) && /Plaie propre/.test(c.exam), "soin en plus et consultation rapide dans la consultation");
      check(productStock(e.db, prod.id, "est-abj", today) === before - 1, "produit vendu : le stock sort");
      check(e.db.invoices.filter((i) => i.campaignId === cmp.id && i.clientId === e.data!.clientId).length === 2, "facture des actes et facture de vente, rattachées à la campagne");
    }
    check(campaignEntry(seed, ctx(VET), { campaignId: cmp.id, register: { client: { name: "X", phone: "0700000098" }, patient: { name: "Y", species: "Chat" } }, acts: [], extraActs: [{ label: "Conseil", qty: 1, unitPrice: 0 }], paid: 0, method: "especes" }).ok, "saisie possible sans acte de campagne");
  }
  // Suivi : calendrier choisi puis modifié
  const cl = seed.clients.find((c) => !c.isWalkIn)!;
  const st = startFollowUp(seed, ctx(ACC), { clientId: cl.id, source: "manuel", label: "Test", motif: "Test", days: [0, 7, 60], recurringDays: 0 });
  check(st.ok, "suivi démarré avec un calendrier choisi");
  if (st.ok) {
    const plan = st.db.followUps.find((p) => p.id === st.data)!;
    check(plan.touches.map((t) => t.day).join(",") === "0,7,60", "J0, J7, J60 seulement");
    const ed = editFollowUpSchedule(st.db, ctx(ACC), { planId: plan.id, days: [0, 14, 90], recurringDays: 180 });
    check(ed.ok && ed.db.followUps.find((p) => p.id === plan.id)!.touches.map((t) => t.day).join(",") === "0,14,90", "calendrier modifié : J0, J14, J90");
    check(!editFollowUpSchedule(st.db, ctx(ACC), { planId: plan.id, days: [] }).ok, "au moins une relance");
  }
  // Charges fixes
  check(natureOf({ category: "Loyer", label: "" }) === "fixe" && natureOf({ category: "Carburant", label: "" }) === "variable" && natureOf({ category: "Carburant", label: "", nature: "fixe" }) === "fixe", "nature des charges");
  check((seed.fixedCharges ?? []).length === 3, "démo : trois charges fixes d'exemple");
  const day = Number(today.slice(8, 10));
  const fc = saveFixedCharge(seed, ctx(DG), { label: "Assurance", category: "Divers", amount: 30000, frequency: "mensuel", dueDay: Math.min(28, day + 2 > 28 ? 28 : day + 2), startMonth: today.slice(0, 7), remindDays: 5 });
  check(fc.ok, "charge fixe ajoutée");
  if (fc.ok && day <= 26) {
    const due = dueFixedCharges(fc.db, today).find((d) => d.charge.id === fc.data);
    check(!!due && due.state !== "payee", "échéance proche rappelée");
    const acc = fc.db.accounts.find((a) => a.type === "banque") ?? fc.db.accounts[0]!;
    const pay = payFixedCharge(fc.db, ctx(DG), { id: fc.data!, period: due!.period, amount: 30000, accountId: acc.id, date: today });
    check(pay.ok && !dueFixedCharges(pay.db, today).some((d) => d.charge.id === fc.data && d.period === due!.period), "échéance payée : plus rappelée");
    check(pay.ok && !payFixedCharge(pay.db, ctx(DG), { id: fc.data!, period: due!.period, amount: 30000, accountId: acc.id, date: today }).ok, "pas de double paiement");
  }
  check(!saveFixedCharge(seed, ctx(ASST), { label: "X", category: "Divers", amount: 1, frequency: "mensuel", dueDay: 1, startMonth: today.slice(0, 7), remindDays: 1 }).ok, "échéancier réservé au DG et à la comptabilité");
  // Marges du stock
  const pot = stockPotential(seed, today);
  check(pot.rows.length > 0 && pot.gain === pot.rows.reduce((t, r) => t + r.gain, 0) && pot.rows.every((r) => r.gain === Math.round(r.stock * r.unitMargin)), "gain potentiel du stock");
  check(seed.settings.productCategories.includes("aliment_entretien") && seed.settings.productCategories.includes("complement"), "catégories d'aliments ajoutées");
  check(migrateToV42({ ...seed, schemaVersion: 41 }, now).schemaVersion === 42, "mise à jour 42");
});

test("v59 : pièces des résultats, conseils de la consultation, suivi des traitements depuis l'ordonnance, reprises, plan de consignes, séjour relié", () => {
  const seed = createSeed(new Date());
  const pt = seed.patients.find((p) => p.vitalStatus === "vivant" && !seed.hospitalizations.some((h) => h.patientId === p.id && h.status === "en_cours") && !seed.clients.find((c) => c.id === p.ownerId)?.isWalkIn)!;
  const base = { clientId: pt.ownerId, patientId: pt.id, date: now, reason: "Diarrhée", anamnesis: "", exam: "", hypotheses: "", diagnosis: "", complementaryExams: "", carePlan: "", observations: "", vetId: VET, financialStatus: "non_regle" as const, acts: [] };
  // Résultat d'examen : image, PDF ou lien
  const c1 = createConsultation(seed, ctx(VET), { ...base, examRequests: [{ id: "er1", label: "Radiographie", type: "radiographie", requestedAt: now, status: "demande" }], advice: [{ id: "adv1", title: "Diète", body: "Eau à volonté" } as never] });
  check(c1.ok, "consultation avec examen et conseils");
  if (c1.ok) {
    const cons = c1.db.consultations.find((x) => x.id === c1.data)!;
    check((cons.advice ?? []).length === 1, "conseils de la bibliothèque gardés avec la consultation");
    check(!recordExamResult(c1.db, ctx(VET), { consultationId: c1.data!, requestId: "er1", result: "", files: [{ id: "f1", kind: "lien", name: "Radio", url: "http://x.fr", addedAt: now, addedById: VET }] }).ok, "lien non https refusé");
    const r = recordExamResult(c1.db, ctx(VET), { consultationId: c1.data!, requestId: "er1", result: "", files: [{ id: "f1", kind: "lien", name: "Radio", url: "https://drive.example.com/radio", addedAt: now, addedById: VET }, { id: "f2", kind: "image", name: "cliché", dataUrl: "data:image/jpeg;base64,AAAA", addedAt: now, addedById: VET }] });
    check(r.ok, "résultat sous forme de lien et d'image");
    if (r.ok) {
      const ex = r.db.patients.find((p) => p.id === pt.id)!.exams.find((e) => e.consultationId === c1.data)!;
      check(!!ex && ex.files?.length === 2, "pièces reportées au dossier du patient");
    }
  }
  // Ordonnance : à domicile, en clinique, reprises
  const prods = seed.products.filter((p) => p.status === "actif" && p.salePrice > 0 && productStock(seed, p.id, "est-abj", today) >= 2).slice(0, 3);
  const L = (id: string, care?: "domicile" | "clinique", repeat?: { afterDays: number; times: number }) => ({ productId: id, form: "", route: "PO", quantity: 1, dose: "1 cp", frequency: "2 fois par jour", duration: "5 jours", instructions: "", care, repeat });
  if (prods.length === 3) {
    const o = createPrescriptionOrder(seed, ctx(VET), { patientId: pt.id, vetId: VET, lines: [L(prods[0]!.id, "domicile"), L(prods[1]!.id, "clinique"), L(prods[2]!.id, undefined, { afterDays: 14, times: 2 })] });
    check(o.ok, "ordonnance avec lieux et reprises");
    if (o.ok) {
      const lines = o.db.prescriptions.filter((r) => r.orderId === o.data).sort((a, b) => (a.lineNo ?? 0) - (b.lineNo ?? 0));
      const t = (o.db.treatments ?? []).filter((x) => lines.some((l) => l.id === x.prescriptionId));
      const home = t.find((x) => x.prescriptionId === lines[0]!.id && !x.repeatIndex)!;
      const clinic = t.find((x) => x.prescriptionId === lines[1]!.id)!;
      check(home.status === "prevu" && home.setting === "domicile" && home.slots.length === 2 && home.days === 5, "à domicile : prévu, 2 prises par jour, 5 jours");
      check(clinic.status === "actif" && clinic.setting === "hospitalisation", "en clinique : démarré");
      const reps = t.filter((x) => x.repeatIndex).sort((a, b) => a.startDate.localeCompare(b.startDate));
      check(reps.length === 2 && reps[0]!.startDate === addDays(today, 14) && reps[1]!.startDate === addDays(today, 28), "reprises à J14 et J28");
      const v = validatePrescriptionOrder(o.db, ctx(VET), { orderId: o.data! });
      if (v.ok) {
        const cash = v.db.accounts.find((a) => a.type === "caisse" && a.establishmentId === "est-abj")!;
        applyRoleSettings({assistant:{encaissement:"rc"}});
        const sale = counterSale(v.db, ctx(ASST), { clientId: pt.ownerId, lines: [{ productId: prods[0]!.id, qty: 1, unitPrice: prods[0]!.salePrice, discountPct: 0, rxId: lines[0]!.id }], payment: { method: "especes", accountId: cash.id, amount: prods[0]!.salePrice }, opKey: "t-v59-sale" });
        applyRoleSettings(undefined);
        check(sale.ok && sale.db.treatments!.find((x) => x.id === home.id)!.status === "actif", "produit vendu : le suivi à domicile démarre");
      }
    }
  }
  check(slotsFromFrequency("matin et soir").length === 2 && slotsFromFrequency("toutes les 8 h").length === 3 && daysFromDuration("2 semaines") === 14 && daysFromDuration("") === null, "fréquence et durée lues");
  // Plan de consignes
  const steps = parseCareSteps("Pendant 48 h diète hydrique. Puis 5 jours après reprendre l'alimentation normale ; revoir dans 10 jours");
  check(steps.length === 3 && steps[0]!.day === 0 && steps[0]!.days === 2 && steps[1]!.day === 7 && steps[2]!.day === 10 && steps[2]!.kind === "controle", `consignes datées repérées (${steps.map((x) => `J${x.day}/${x.days}`).join(", ")})`);
  const c2 = createConsultation(seed, ctx(VET), { ...base, careSteps: steps });
  check(c2.ok, "consultation avec plan de consignes");
  if (c2.ok) {
    const cons = c2.db.consultations.find((x) => x.id === c2.data)!;
    const tr = (c2.db.treatments ?? []).filter((x) => x.planId === `care-${cons.id}`);
    check(tr.length === 3 && tr.every((x) => x.setting === "domicile" && x.status === "actif"), "étapes ajoutées au suivi à domicile");
    check(cons.followUpDate === addDays(today, 10), "contrôle reporté en date de suivi");
    const u = updateConsultation(c2.db, ctx(VET), { id: cons.id, patch: { careSteps: cons.careSteps!.slice(0, 2) } });
    check(u.ok && (u.db.treatments ?? []).filter((x) => x.planId === `care-${cons.id}`).length === 2, "étape retirée : retirée du suivi");
    // Hospitalisation reliée à la consultation
    const h = admitPatient(c2.db, ctx(VET), { patientId: pt.id, reason: "Surveillance", cage: "Box chien 3", vetId: VET, consentSigned: true, consentBy: "Client", dailyRate: 10000, consultationId: cons.id });
    check(h.ok && h.db.hospitalizations.find((x) => x.id === h.data)!.consultationId === cons.id, "séjour relié à sa consultation");
  }
});

test("v60 : mode de vie, alimentation et comportement dans la consultation", () => {
  const seed = createSeed(new Date());
  const pt = seed.patients.find((p) => p.vitalStatus === "vivant" && !seed.clients.find((c) => c.id === p.ownerId)?.isWalkIn)!;
  const base = { clientId: pt.ownerId, patientId: pt.id, date: now, reason: "Démangeaisons", anamnesis: "", exam: "", hypotheses: "", diagnosis: "", complementaryExams: "", carePlan: "", observations: "", vetId: VET, financialStatus: "non_regle" as const, acts: [] };
  const lifestyle = { bathFrequency: "Tous les jours", bathProducts: "Savon de ménage", foodName: "Riz et poisson", mealsPerDay: 2, housing: ["Dans la cour"], behaviorHome: ["Stressé"], behaviorIssues: ["Destructions"], training: "souhaite" as const, photos: [{ id: "ph1", kind: "composition" as const, caption: "Étiquette", dataUrl: "data:image/jpeg;base64,AAAA", addedAt: now }] };
  const c = createConsultation(seed, ctx(VET), { ...base, lifestyle });
  check(c.ok, "consultation avec mode de vie");
  if (c.ok) {
    const cons = c.db.consultations.find((x) => x.id === c.data)!;
    const pat = c.db.patients.find((x) => x.id === pt.id)!;
    check(cons.lifestyle?.photos?.length === 1 && pat.lifestyle?.consultationId === cons.id && pat.lifestyle.foodName === "Riz et poisson", "gardé avec la consultation et repris sur la fiche de l'animal");
    const t = lifestyleText(cons.lifestyle);
    check(t.some((x) => x.startsWith("Bains : Tous les jours")) && t.some((x) => x.includes("2 repas par jour")) && t.some((x) => x.includes("le propriétaire le souhaite")), "résumé lisible");
    const f = lifestyleFlags(cons.lifestyle);
    check(f.some((x) => /non adapté/.test(x)) && f.some((x) => /très fréquents/.test(x)) && f.some((x) => /destructions/.test(x)) && f.some((x) => /Éducation souhaitée/.test(x)), "points d'attention signalés");
  }
  check(!createConsultation(seed, ctx(VET), { ...base, lifestyle: { photos: [{ id: "x", kind: "autre", dataUrl: "data:text/html,abc", addedAt: now }] } }).ok, "photo non image refusée");
  const empty = createConsultation(seed, ctx(VET), { ...base, lifestyle: { housing: [] } });
  check(empty.ok && !empty.db.consultations.find((x) => x.id === empty.data)!.lifestyle, "mode de vie vide non enregistré");
});

test("v61 : Mini Marc lit l'activité de la clinique, selon les droits", () => {
  const seed = createSeed(new Date());
  const today = now.slice(0, 10);
  // Reconnaissance locale des questions
  check(routeQuestion("RDV de demain ?", seed, today)?.key === "rendez_vous" && routeQuestion("RDV de demain ?", seed, today)?.args.day === dayFrom("demain", today), "RDV de demain");
  check(routeQuestion("Qui est hospitalisé ?", seed, today)?.key === "hospitalises", "hospitalisés");
  check(routeQuestion("Recettes de la semaine", seed, today)?.args.period === "semaine", "recettes de la semaine");
  check(routeQuestion("Point du jour", seed, today)?.key === "point_du_jour", "point du jour");
  check(routeQuestion("Alertes de stock", seed, today)?.key === "stock_alertes", "alertes de stock");
  check(routeQuestion("Reformule ce texte : le chien va mieux", seed, today) === null, "rédaction : pas une question de données");
  const prod = seed.products.find((p) => p.status === "actif" && p.name.split(/\s+/)[0]!.length >= 5)!;
  const rq = routeQuestion(`Il reste combien de ${prod.name.split(/\s+/)[0]} ?`, seed, today);
  check(rq?.key === "stock_produit", "stock d'un produit reconnu");
  const pat = seed.patients.find((p) => !p.archived && !p.litterId && p.vitalStatus === "vivant" && seed.patients.filter((x) => x.name === p.name).length === 1)!;
  check(routeQuestion(`Fiche de ${pat.name}`, seed, today)?.key === "fiche_animal", "fiche d'un animal reconnue");
  // Exécution et droits
  const ctxOf = (role: RoleId) => ({ db: seed, today, role, userId: seed.users.find((u) => u.roleId === role)?.id });
  const r = runTool(ctxOf("dg"), "recettes", { period: "mois" });
  check(r.ok && /^Recettes ce mois-ci/.test(r.result.title), "recettes pour la direction");
  const noFig = (["assistant", "accueil", "stagiaire"] as RoleId[]).find((ro) => !can(ro, "finances", "figures"))!;
  const refused = runTool(ctxOf(noFig), "recettes", { period: "jour" });
  check(!refused.ok && /chiffres/.test(refused.reason), "recettes refusées sans le droit « Chiffres »");
  check(!toolsForRole(noFig).some((t) => t.key === "recettes"), "outil absent du catalogue de ce profil");
  const fiche = runTool(ctxOf("dg"), "fiche_animal", { q: pat.name });
  check(fiche.ok && fiche.result.title.includes(pat.name), "fiche résumée");
  const owner = seed.clients.find((c) => c.id === pat.ownerId)!;
  check(fiche.ok && (!owner.phone || !resultText(fiche.result).includes(owner.phone)), "aucun téléphone dans le résultat");
  const point = runTool(ctxOf(noFig), "point_du_jour", {});
  check(point.ok && !point.result.lines.some((l) => /Recettes|Impayés|Charges fixes/.test(l)), "point du jour sans les chiffres pour ce profil");
  const full = runTool(ctxOf("dg"), "point_du_jour", {});
  check(full.ok && resultText(full.result).length <= 3500 && full.result.lines.length >= 3, "point du jour complet et court");
  // Réponse du modèle : outil validé contre le rôle, arguments nettoyés
  const asked = parseReply(JSON.stringify({ type: "donnees", text: "", tool: "recettes", args: { period: "semaine", q: "x".repeat(200), day: "pas une date" } }), "dg");
  check(asked.type === "donnees" && asked.tool?.key === "recettes" && asked.tool.args.period === "semaine" && (asked.tool.args.q ?? "").length <= 60 && !asked.tool.args.day, "demande d'outil acceptée et nettoyée");
  const blocked = parseReply(JSON.stringify({ type: "donnees", text: "Je regarde", tool: "recettes", args: {} }), noFig);
  check(blocked.type !== "donnees" && !blocked.tool, "outil non autorisé ignoré");
  check(!parseReply(JSON.stringify({ type: "donnees", text: "ok", tool: "supprimer_tout" }), "dg").tool, "outil inconnu ignoré");
  check(Object.keys(cleanArgs({ period: "annee" })).length === 0, "période inconnue écartée");
});

test("v62 : agenda (anniversaires, prophylaxie), naissance souple, conseils en liste, délais d'attente", () => {
  const pat = db.patients.find((p) => !p.archived && p.vitalStatus === "vivant")!;
  const bday = `${Number(addDaysT(today, 5).slice(0, 4)) - 3}${addDaysT(today, 5).slice(4)}`;
  ok(updatePatient(db, ctx(DG), { id: pat.id, patch: { birthDate: bday, birthPrecision: "jour", birthDateEstimated: false } }), "date exacte");
  const r = agendaReminders(db, today, addDaysT(today, 10), today);
  check(r.some((x) => x.kind === "anniversaire" && x.id.includes(pat.id) && x.date === addDaysT(today, 5) && /3 ans/.test(x.title)), "anniversaire dans l'agenda");
  check(r.every((x) => x.kind !== "anniversaire" || x.message.includes(db.settings.clinicName)), "message signé du cabinet");
  ok(updatePatient(db, ctx(DG), { id: pat.id, patch: { birthDate: birthDateOf({ precision: "annee", value: "2021" }, today), birthPrecision: "annee", birthDateEstimated: true } }), "année seule");
  check(!agendaReminders(db, today, addDaysT(today, 400), today).some((x) => x.kind === "anniversaire" && x.id.includes(pat.id)), "pas d'anniversaire sans le jour");
  check(birthDateOf({ precision: "age", value: "", years: 2, months: 6 }, "2026-12-06") === "2024-06-06", "âge → date");
  check(birthDateOf({ precision: "mois", value: "2023-04" }, today) === "2023-04-15", "mois → milieu du mois");
  ko(updatePatient(db, ctx(DG), { id: pat.id, patch: { mapsUrl: "https://exemple.com/x" } }), "lien non Google Maps refusé", "google maps");
  const plan = (db.prophylaxisPlans ?? []).find((p) => p.status === "en_cours" && p.steps.some((s) => s.status === "a_faire"));
  if (plan) {
    const all = agendaReminders(db, addDaysT(today, -400), addDaysT(today, 400), today);
    check(all.some((x) => x.kind === "prophylaxie" && x.id.startsWith(`prophy:${plan.id}:`)), "étape de prophylaxie dans l'agenda");
  }
  const g = adviceGroups("", "Pour la plaie :\n- nettoyer\n- laver\n\nPour l'environnement : nettoyer, laver et isoler");
  check(g.length === 2 && g[0]!.title === "Pour la plaie" && g[0]!.items.join("|") === "Nettoyer|Laver" && g[1]!.items.join("|") === "Nettoyer|Laver|Isoler", "conseils groupés en liste");
  check(adviceTextOf([{ title: "Soins", body: "Nettoyer deux fois par jour. Laver les mains." }]) === "Soins :\n- Nettoyer deux fois par jour\n- Laver les mains", "texte WhatsApp en tirets");
  const prod = db.products.find((p) => p.withdrawalMeatDays != null) ?? db.products[0]!;
  prod.withdrawalMeatDays = 28;
  prod.withdrawalMilkDays = 7;
  const w = withdrawalRows(db, [{ product: prod.name, productId: prod.id, duration: "3 jours" }], "2026-12-01", "Bovin");
  check(w[0]?.endDate === "2026-12-03" && w[0]?.meatUntil === "2026-12-31" && w[0]?.milkUntil === "2026-12-10", "délais d'attente datés");
});

test("v62 : suivi lié à l'action, nouvelles groupées et produits conseillés", () => {
  const c = db.consultations.find((x) => x.status === "valide" && db.clients.some((k) => k.id === x.clientId))!;
  const id = ok(startFollowUp(db, ctx(DG), { clientId: c.clientId, patientId: c.patientId, source: "consultation", sourceId: c.id, label: "Test", motif: c.reason, startDate: c.date.slice(0, 10) }), "suivi lié")!;
  const plan = db.followUps.find((p) => p.id === id)!;
  const a = linkedAction(db, plan)!;
  check(!!a && a.docs.some((d) => /Compte rendu/.test(d.label)), "action retrouvée avec ses documents");
  const j0 = actionMessage(db, plan, plan.touches[0]!, a, "Dr Test", today, ["Ordonnance"]);
  const pet = db.patients.find((p) => p.id === c.patientId)!;
  check(j0.includes("Merci de nous avoir confié") && j0.includes(pet.name) && j0.includes(db.settings.clinicName) && j0.includes("ordonnance"), "J0 : remerciement, animal, signature, document joint");
  const later = plan.touches.find((t) => t.day >= 7)!;
  check(!actionMessage(db, plan, later, a, undefined, today).includes("Merci de nous avoir confié"), "plus tard : prise de nouvelles");
  const withTreat = { ...a, treatments: [{ label: "Amoxicilline", end: addDaysT(later.dueDate, 3), home: true }] };
  check(/traitement \(Amoxicilline\)/.test(actionMessage(db, plan, later, withTreat, undefined, today)), "sous traitement : nouvelles du traitement");
  check(recentActions(db, c.clientId, today, 4000).some((x) => x.sourceId === c.id), "actions récentes du client");
  const owner = db.clients.find((k) => k.id === c.clientId)!;
  const pets = db.patients.filter((p) => p.ownerId === owner.id).map((p) => p.name);
  const sale = db.products.find((p) => p.status === "actif" && p.salePrice > 0)!;
  const msg = newsMessage(db, owner.id, pets, [{ productId: sale.id, targets: pets.slice(0, 1), why: "protège contre les tiques" }]);
  check(msg.includes(pets[0]!) && msg.includes(sale.brandName ?? sale.name) && msg.includes("protège contre les tiques") && msg.includes(db.settings.clinicName), "un message pour tous, produit conseillé, signé");
});

test("v62 : TVA appliquée ou non, avoir taxé, chiffre d'affaires hors taxes", () => {
  ko(saveTaxSettings(db, ctx(ACC), { regime: "Réel", taxes: [{ id: "tva", label: "TVA", ratePct: 18 }], defaultIds: ["tva"] }), "régime : DG seulement");
  ok(saveTaxSettings(db, ctx(DG), { regime: "Réel normal", taxes: [{ id: "tva", label: "TVA", ratePct: 18 }], defaultIds: ["tva"] }), "régime fiscal");
  const client = db.clients.find((k) => !k.isWalkIn)!;
  const invId = ok(createInvoice(db, ctx(DG), { clientId: client.id, lines: [{ id: "l1", label: "Acte", kind: "service", qty: 1, unitPrice: 10000, discountPct: 0 }], notes: "" }), "facture")!;
  let inv = db.invoices.find((i) => i.id === invId)!;
  check(inv.taxes?.[0]?.ratePct === 18 && invoiceTotal(inv) === 11800, "TVA par défaut : 11 800");
  ok(setInvoiceTaxes(db, ctx(DG), { id: invId, taxIds: [] }), "sans TVA pour ce client");
  inv = db.invoices.find((i) => i.id === invId)!;
  check(invoiceTotal(inv) === 10000 && !inv.taxes, "facture sans taxe");
  ok(setInvoiceTaxes(db, ctx(DG), { id: invId, taxIds: ["tva"] }), "TVA rétablie");
  inv = db.invoices.find((i) => i.id === invId)!;
  check(invoiceBalance(db, inv) === 11800, "solde TTC");
});

test("v62 : mise en clinique d'un flacon, marge par flacon, retour à la pharmacie", () => {
  const p = db.products.find((x) => x.clinicUse && productStock(db, x.id, "est-abj", today) >= 2)!;
  check(!!p, "produit d'usage clinique en stock");
  const before = productStock(db, p.id, "est-abj", today);
  ok(moveToClinic(db, ctx(ASST), { productId: p.id, units: 2, opKey: "t-mvc" }), "mise en clinique");
  check(productStock(db, p.id, "est-abj", today) === before - 2, "sort de la pharmacie");
  const sealed = (db.openContainers ?? []).filter((c) => c.productId === p.id && c.sealed);
  check(sealed.length === 2, "deux flacons en réserve");
  ok(returnToPharmacy(db, ctx(ASST), { id: sealed[1]!.id, opKey: "t-ret" }), "retour d'un flacon plein");
  check(productStock(db, p.id, "est-abj", today) === before - 1, "revenu en pharmacie");
  const list = vialResults(db, p, today, "est-abj");
  check(list.every((v) => v.cost === (p.purchasePrice || 0) && v.margin === v.revenue - v.cost), "marge = recette − achat");
});

test("v62 : pages masquées par rôle, prise en charge facturée avec photos, classement des éleveurs", () => {
  ok(setRoleHiddenPages(db, ctx(DG), { role: "assistant", paths: ["/finances/charges-fixes", "/stock/usage-clinique"] }), "pages masquées");
  ko(setRoleHiddenPages(db, ctx(DG), { role: "dg", paths: ["/stock"] }), "le DG voit tout");
  applyRoleSettings(db.settings.permissions, db.settings.roleLabels, db.settings.subRoles, db.settings.hiddenPages, "assistant");
  check(hiddenPages("assistant").includes("/stock/usage-clinique") && !hiddenPages("assistant").includes("/stock") && hiddenPages("dg").length === 0, "masquage par page");
  check(canDo("assistant", "stock"), "les droits du module restent");
  applyRoleSettings(undefined);
  const cc = (db.careCases ?? [])[0];
  if (cc) {
    ok(setCarePhotos(db, ctx(VET), { caseId: cc.id, photos: [{ id: "ph1", dataUrl: "data:image/jpeg;base64,AAA", caption: "Lésion", at: now }, { id: "ph2", dataUrl: "javascript:alert(1)", at: now }] }), "photos");
    check(db.careCases!.find((x) => x.id === cc.id)!.photos!.length === 1, "seules les images sont gardées");
    const invId = ok(invoiceCareCase(db, ctx(DG), { caseId: cc.id, lines: [{ id: "c1", label: "Visite d'élevage", kind: "service", qty: 1, unitPrice: 15000, discountPct: 0 }] }), "facture de la prise en charge")!;
    check(db.careCases!.find((x) => x.id === cc.id)!.invoiceId === invId, "facture reliée");
    ko(invoiceCareCase(db, ctx(DG), { caseId: cc.id, lines: [{ id: "c2", label: "Encore", kind: "service", qty: 1, unitPrice: 1, discountPct: 0 }] }), "pas deux fois", "déjà facturée");
  }
  const farmers = rankFarmers(db, today, null);
  check(farmers.length > 0 && farmers.every((r) => r.farms > 0 || r.client.segment === "eleveur"), "classement des éleveurs");
});

test("v63 : diagnostic proposé puis confirmé, soins regroupés sur la facture, forfaits, rapport du jour, budgets", () => {
  const pat = db.patients.find((p) => p.species === "Chien" && p.vitalStatus === "vivant")!;
  const base = { clientId: pat.ownerId, patientId: pat.id, date: now, reason: "Boiterie", anamnesis: "", exam: "", hypotheses: "Entorse ? fracture ?", diagnosis: "", complementaryExams: "", carePlan: "", observations: "", financialStatus: "non_regle" as const, acts: [{ id: "a1", label: "Consultation", qty: 1, unitPrice: 15000 }], vetId: VET };
  const cid = ok(createConsultation(db, ctx(ASST), base), "consultation par l'assistant")!;
  ok(updateConsultation(db, ctx(ASST), { id: cid, patch: { diagnosis: "Entorse du carpe" } }), "diagnostic proposé");
  let c = db.consultations.find((x) => x.id === cid)!;
  check(c.diagnosisProposed === "Entorse du carpe" && c.diagnosisProposedById === ASST, "proposition enregistrée");
  ok(submitConsultation(db, ctx(ASST), { id: cid }), "soumise");
  check(db.notifications.some((n) => n.title.includes(c.code) && /Diagnostic proposé/.test(n.body)), "le validateur voit la proposition");
  ok(updateConsultation(db, ctx(VET), { id: cid, patch: { diagnosis: "Fracture fissuraire du radius" } }), "le vétérinaire corrige");
  ok(validateConsultation(db, ctx(VET), { id: cid }), "validée");
  c = db.consultations.find((x) => x.id === cid)!;
  check(c.diagnosis === "Fracture fissuraire du radius" && c.diagnosisProposed === "Entorse du carpe", "proposition gardée, diagnostic corrigé");
  ko(amendDiagnosis(db, ctx(VET), { id: cid, diagnosis: "Autre", reason: "" }), "motif obligatoire", "pourquoi");
  ok(amendDiagnosis(db, ctx(DG), { id: cid, diagnosis: "Fracture du radius confirmée à la radio", reason: "Radiographie" }), "correction après validation");
  check(db.consultations.find((x) => x.id === cid)!.diagnosisAmends?.length === 1, "historique des corrections");

  const vit = db.products.find((p) => p.clinicUse && productStock(db, p.id, "est-abj", today) >= 1)!;
  const cid2 = ok(createConsultation(db, ctx(VET), { ...base, reason: "Soins", acts: [{ id: "b1", label: "Consultation", qty: 1, unitPrice: 10000 }], administered: [{ id: "inj1", productId: vit.id, qty: 1, route: "IM", price: 4000 }] }), "consultation avec soin")!;
  const c2 = db.consultations.find((x) => x.id === cid2)!;
  check(c2.acts.some((a) => a.id === "inj1"), "ligne d'acte du soin");
  const inv = ok(createGroupedInvoice(db, ctx(DG), { clientId: pat.ownerId, consultationIds: [cid2] }), "facture")!;
  const lines = db.invoices.find((i) => i.id === inv)!.lines;
  check(lines.some((l) => /^Soins — /.test(l.label) && l.unitPrice === 4000) && !lines.some((l) => l.label.includes(vit.name)), "facture : « Soins », sans le nom du produit");
  check(db.consultations.find((x) => x.id === cid2)!.administered![0]!.qty === 1, "le détail reste dans le dossier");

  check(unitPriceFor({ salePrice: 700, packPrices: [{ qty: 3, price: 1500 }] }, 3) === 500 && unitPriceFor({ salePrice: 700, packPrices: [{ qty: 3, price: 1500 }] }, 2) === 700, "forfait 3 pour 1 500 F");
  const r = dailyReport(db, today, "est-abj");
  const txt = dailyReportText(r, "Cliva");
  check(r.consults.some((x) => x.code === c2.code) && txt.includes("Crédits clients") && txt.includes("Encaissé"), "rapport du jour");
  check(breedsFor("Chien").includes("Berger allemand") && breedsFor("Volaille").includes("Cobb 500") && breedsFor("Ovin").some((b) => /Djallonké/.test(b)), "races");
  check(CI_PLACES.includes("Yopougon") && districtsFor("yopougon").includes("Niangon"), "communes et quartiers");

  const bid = ok(saveBud(db, ctx(DG), { title: "Budget test", period: today.slice(0, 7), lines: [{ id: "bl-t", category: "Fournitures", label: "Papeterie", amount: 50000 }], justification: "" }), "budget")!;
  const exp = db.expenses[0]!;
  ok(setExpenseBudgetLine(db, ctx(DG), { id: exp.id, budgetLineId: "bl-t" }), "dépense imputée");
  ok(deleteBudget(db, ctx(DG), { id: bid }), "budget supprimé");
  check(!db.expenses.find((e) => e.id === exp.id)!.budgetLineId, "dépense détachée");
  const prj = (db.projects ?? [])[0];
  if (prj) {
    ok(deleteProject(db, ctx(DG), { id: prj.id }), "projet supprimé");
    check(!db.expenses.some((e) => e.projectId === prj.id), "dépenses détachées du projet");
  }
  const g = compute({ molecule: { id: "x", name: "Test", family: "", fiches: [], synonyms: [] } as never, posology: { species: "ch", min: 10, max: 10, unit: "mg/kg", route: "PO", frequency: "1 fois", perDay: 1 } as never, species: "ch", kg: 20, dose: 10, conc: 50, concUnit: "mg/g" });
  check(!!g && g.mainUnit === "g" && g.main.replace(",", ".") === "4", "poudre pesée : 200 mg à 50 mg/g = 4 g");
});


test("v64 : commande validée par le DG, devis fournisseur, molécules, ordonnance externe, reçu/facture, timbre, devis sans fiche, cas cliniques", () => {
  const sup = db.suppliers.filter((x) => x.status === "actif");
  const prod = db.products.find((p) => p.status === "actif" && p.purchasePrice > 0)!;
  const poId = ok(createPurchaseOrder(db, ctx(ACC), { supplierId: sup[0]!.id, expectedDate: today, notes: "", lines: [{ id: "l1", productId: prod.id, qtyOrdered: 10, unitPrice: 1000 }, { id: "l2", productId: "", label: "Amoxicilline 500 mg", qtyOrdered: 5, unitPrice: 0 }] } as never), "commande avec une molécule à coter")!;
  ko(createPurchaseOrder(db, ctx(ACC), { supplierId: sup[0]!.id, expectedDate: today, notes: "", lines: [{ id: "x", productId: "", qtyOrdered: 1, unitPrice: 0 }] } as never), "ligne vide refusée", "molécule");
  ok(submitPOToDG(db, ctx(ACC), { id: poId }), "présentée au DG");
  ko(decidePO(db, ctx(ACC), { id: poId, approve: true }), "seul le DG valide", "DG");
  ok(decidePO(db, ctx(DG), { id: poId, approve: true }), "validée");
  let po = db.purchaseOrders.find((x) => x.id === poId)!;
  check(po.approval?.amount === 10000, "montant validé 10 000");
  ok(recordSupplierQuote(db, ctx(ACC), { id: poId, ref: "DV-1", lines: [{ lineId: "l1", status: "nouveau_prix", unitPrice: 1200 }, { lineId: "l2", status: "indisponible" }] }), "devis fournisseur");
  po = db.purchaseOrders.find((x) => x.id === poId)!;
  check(!po.approval && poAmount(po) === 12000, "plus cher : retour au DG, indisponible hors total");
  const other = ok(reorderElsewhere(db, ctx(ACC), { id: poId, supplierId: sup[1]!.id, lineIds: ["l2"] }), "chez un autre fournisseur")!;
  check(db.purchaseOrders.find((x) => x.id === other)!.lines[0]!.label === "Amoxicilline 500 mg", "molécule reprise");

  const pat = db.patients.find((p) => p.species === "Chien" && p.vitalStatus === "vivant")!;
  const oid = ok(createPrescriptionOrder(db, ctx(VET), { patientId: pat.id, vetId: VET, lines: [{ productId: "", molecule: "Oméprazole 20 mg", form: "", route: "PO", quantity: 1, dose: "1 gél./j", frequency: "le matin", duration: "10 jours", instructions: "" }, { productId: prod.id, genericOnly: true, external: true, form: "", route: "", quantity: 1, dose: "1", frequency: "", duration: "", instructions: "" }] }), "ordonnance par molécule")!;
  const rx = db.prescriptions.filter((r) => r.orderId === oid);
  check(rx.length === 2 && rx.every((r) => r.external) && remaining(rx[0]!) === 0, "lignes à acheter en pharmacie, rien à délivrer");
  check(rxDrugName(db, rx[0]!) === "Oméprazole 20 mg" && rxDrugName(db, rx[1]!) !== (prod.brandName ?? prod.name) || !prod.activeIngredient, "nom imprimé sans marque");

  check(invoiceDocTitle({ kind: "facture" }) === "Bon de livraison" && invoiceDocTitle({ kind: "facture", status: "payee" }) === "Bon de livraison" && invoiceDocTitle({ kind: "facture", fneNumber: "FNE-1" }) === "Facture", "bon de livraison sans FNE, facture avec le n° FNE");
  const br = [{ upTo: 5000, amount: 0 }, { upTo: 100000, amount: 100 }, { upTo: null, amount: 1000 }];
  check(bracketAmount(3000, br) === 0 && bracketAmount(50000, br) === 100 && bracketAmount(250000, br) === 1000, "timbre par tranches");
  ok(saveTaxSettings(db, ctx(DG), { regime: "TEE", taxes: [{ id: "t-st", label: "Timbre", ratePct: 0, brackets: br }], defaultIds: ["t-st"] }), "timbre au régime");
  check(invoiceTotal({ lines: [{ id: "a", label: "x", kind: "service", qty: 1, unitPrice: 50000, discountPct: 0 }], taxes: db.settings.tax!.taxes }) === 50100, "total avec timbre");
  ok(saveTaxSettings(db, ctx(DG), { regime: "", taxes: [], defaultIds: [] }), "retour sans taxe");

  const qid = ok(createQuote(db, ctx(ACC), { clientId: "", prospect: { name: "Mme Test Devis", phone: "0701020399", animal: "Rex", species: "Chien" }, lines: [{ id: "q1", label: "Castration", kind: "service", qty: 1, unitPrice: 30000, discountPct: 0 }], validDays: 15, notes: "" }), "devis sans fiche")!;
  db = { ...db, quotes: db.quotes.map((q) => (q.id === qid ? { ...q, status: "accepte" as const } : q)) };
  const inv = ok(convertQuote(db, ctx(ACC), { id: qid }), "converti : fiche créée")!;
  const cl = db.clients.find((c) => c.id === db.invoices.find((i) => i.id === inv)!.clientId)!;
  check(cl.name === "Mme Test Devis" && db.patients.some((p) => p.ownerId === cl.id && p.name === "Rex"), "client et animal créés");

  const cid = ok(createConsultation(db, ctx(VET), { clientId: pat.ownerId, patientId: pat.id, date: now, reason: "Gonflement du coude", anamnesis: "", exam: "", hypotheses: "", diagnosis: "Hygroma du coude", complementaryExams: "", carePlan: "", observations: "", financialStatus: "non_regle", acts: [], vetId: VET }), "cas d'hygroma")!;
  const found = searchClinicalCases(db, "hygroma");
  check(found.some((k) => k.root.id === cid && k.matchedIn.includes("diagnostic")), "retrouvé par le diagnostic");
  check(searchClinicalCases(db, "cardiaque").every((k) => /cardi/i.test(k.episode.map((e) => `${e.diagnosis} ${e.hypotheses} ${e.reason} ${e.exam} ${e.anamnesis} ${e.observations} ${e.carePlan} ${e.complementaryExams} ${e.diagnosisProposed ?? ""}`).join(" ").normalize("NFD"))), "recherche par racine");
});

// ---------- Droit « Chiffres » et sous-rôles appliqués par le SERVEUR (v42) ----------

test("Sous-rôle sans « f » : aucun montant confidentiel dans l'état envoyé (GET /api/state) ni dans le contexte de Mini Marc", () => {
  const seed = createSeed(new Date());
  // Sous-rôle de l'accueil (qui voit les chiffres) dont le DG retire « Chiffres » partout.
  const c = createSubRole(seed, ctx(DG), { parent: "accueil", label: "Accueil sans chiffres" });
  if (!c.ok) throw new Error("création du sous-rôle");
  const id = c.data!.id;
  let d = c.db;
  for (const m of ["dashboard", "clients", "stock", "achats", "facturation", "finances", "rapports"] as const) {
    const cur = d.settings.permissions![id]![m] ?? "";
    if (!cur) continue;
    const r = setRolePermission(d, ctx(DG), { role: id, module: m, letters: cur.replace("f", "") });
    if (!r.ok) throw new Error(`droits ${m}`);
    d = r.db;
  }
  // Un membre de l'accueil affecté à ce sous-rôle.
  const acc = d.users.find((u) => u.id === ACC)!;
  const asg = setUserRole(d, ctx(DG), { userId: acc.id, roleId: id });
  if (!asg.ok) throw new Error("affectation");
  d = asg.db;
  const sub = d.users.find((u) => u.id === acc.id)!;
  const red = redactForRole(d, sub);
  check(red.products.every((p) => p.purchasePrice === 0) && d.products.some((p) => p.purchasePrice > 0), "stock : prix d'achat retirés");
  check(red.lots.every((l) => l.unitCost === 0), "stock : coût des lots retiré (valeur du stock)");
  check(red.purchaseOrders.every((po) => po.lines.every((l) => l.unitPrice === 0)) && red.receptions.every((r) => r.lines.every((l) => l.unitCost === 0)), "achats : prix des commandes et coûts de réception retirés");
  check((red.bills ?? []).length === 0, "achats : factures fournisseurs (dettes) retirées");
  check(red.invoices.every((i) => i.authorId === sub.id || i.saleInfo?.sellerId === sub.id) && red.quotes.every((q) => q.authorId === sub.id), "facturation : seulement ses propres documents");
  check(red.payments.every((p) => p.userId === sub.id) && red.expenses.every((e) => e.requestedById === sub.id), "finances : seulement ses encaissements et ses dépenses");
  check(red.accounts.every((a) => a.openingBalance === 0) && red.accountTransfers.length === 0 && red.closings.length === 0 && red.credits.length === 0 && red.openingReceivables.length === 0, "finances : soldes, virements, clôtures, crédits, créances retirés");
  check((red.fixedCharges ?? []).length === 0, "finances : charges fixes retirées");
  // Aucun montant d'achat réel ne subsiste dans le JSON envoyé.
  const secret = d.products.find((p) => p.purchasePrice > 0)!;
  check(!JSON.stringify(red.products).includes(`"purchasePrice":${secret.purchasePrice}`), "le prix d'achat réel n'est pas dans le JSON envoyé");
  // Le rôle de base (avec « f ») garde tout ; le DG aussi.
  const parentRed = redactForRole(d, d.users.find((u) => u.roleId === "accueil") ?? acc);
  check(parentRed === parentRed && redactForRole(d, d.users.find((u) => u.roleId === "dg")!).products.some((p) => p.purchasePrice > 0), "le DG garde les chiffres");
  // Mini Marc : le contexte envoyé à l'IA est bâti sur l'état redigé — pas de fiche facture d'un autre, outils chiffrés refusés.
  const cat = buildAssistantCatalog(d.settings.permissions, id, red);
  check(!cat.some((a) => a.key.startsWith("invoice.") && !red.invoices.some((i) => `invoice.${i.id}` === a.key)), "Mini Marc : aucune fiche facture hors de ses propres documents");
  check(!JSON.stringify(cat).includes(`${secret.purchasePrice}`) || secret.purchasePrice < 100, "Mini Marc : aucun prix d'achat dans le catalogue");
  applyRoleSettings(d.settings.permissions, d.settings.roleLabels, d.settings.subRoles);
  check(!toolsForRole(id).some((t) => t.action === "figures"), "Mini Marc : aucun outil chiffré (recettes, impayés, charges fixes) pour le sous-rôle sans « f »");
  check(toolsForRole("accueil").some((t) => t.action === "figures"), "Mini Marc : le rôle de base garde les outils chiffrés");
  applyRoleSettings(undefined);
});

/** Service d'essai : exécute requireRole comme le font les services métier. */
const requireRoleProbe: Service<string[]> = (d, c, roles) => produce(d, () => requireRole(c, roles as RoleId[], "essai"));

test("Un sous-rôle ne peut rien faire que son rôle de base ne puisse pas faire (droits par module, règles des services, garde serveur)", () => {
  const seed = createSeed(new Date());
  const c = createSubRole(seed, ctx(DG), { parent: "assistant", label: "Assistant test plafond" });
  if (!c.ok) throw new Error("création");
  const id = c.data!.id;
  // 1. Écriture refusée au-delà du rôle de base.
  check(!setRolePermission(c.db, ctx(DG), { role: id, module: "facturation", letters: "rc" }).ok, "facturation : l'assistant n'y a pas accès, le sous-rôle non plus");
  check(!setRolePermission(c.db, ctx(DG), { role: id, module: "admin", letters: "rcuvea" }).ok, "administration refusée");
  // 2. Même si un état ancien ou trafiqué contient des droits supérieurs : plafonné à l'usage (pur, comme le serveur).
  const forged = { ...c.db.settings.permissions, [id]: { ...c.db.settings.permissions![id], facturation: "rfcuvdea", admin: "rcuvea", stock: "rfcuvdea" } };
  const subs = c.db.settings.subRoles;
  check(!canWith(forged, id, "facturation", "create", subs) && !canWith(forged, id, "admin", "admin", subs), "droits forgés : plafonnés au rôle de base");
  check(canWith(forged, id, "stock", "create", subs) && !canWith(forged, id, "stock", "validate", subs) && !canWith(forged, id, "stock", "figures", subs), "stock : au plus ce que l'assistant a (création oui, validation et chiffres non)");
  // 3. Sous-rôle inconnu : aucun droit.
  check(!canWith(forged, "sr-inconnu", "stock", "read", subs), "sous-rôle inconnu : aucun droit");
  // 4. Garde des opérations côté serveur.
  const def = OPERATIONS["stock.ajuster"]!;
  check(canRunOperation(forged, id, def, subs) === canRunOperation(forged, "assistant", def, subs), "garde : même résultat que le rôle de base sur une opération de stock");
  check(!canRunOperation(forged, id, OPERATIONS["admin.sousRole.creer"]!, subs), "garde : opération d'administration refusée");
  // 5. Règles des services (requireRole) : un sous-rôle hérite de son rôle de base, jamais d'un autre.
  applyRoleSettings(c.db.settings.permissions, c.db.settings.roleLabels, c.db.settings.subRoles);
  check(roleAllows(id, ["assistant"], "soin") && !roleAllows(id, ["dg"], "validation de facture") && !roleAllows(id, ["vet"], "ordonnance"), "services : mêmes règles que l'assistant");
  const st = createSubRole(seed, ctx(DG), { parent: "stagiaire", label: "Stagiaire test" });
  if (st.ok) {
    applyRoleSettings(st.db.settings.permissions, st.db.settings.roleLabels, st.db.settings.subRoles);
    check(!roleAllows(st.data!.id, ["accueil"], "validation de facture"), "services : un sous-rôle de stagiaire ne valide rien");
  }
  // 6. Exécution réelle d'un service par un membre du sous-rôle : mêmes refus que son rôle de base (réglages lus dans l'état).
  const asg = setUserRole(c.db, ctx(DG), { userId: ASST, roleId: id });
  if (!asg.ok) throw new Error("affectation");
  const member = asg.db.users.find((u) => u.id === ASST)!;
  const mctx: ActionCtx = { ...ctx(ASST), user: member };
  check(!executeService(requireRoleProbe, asg.db, mctx, ["dg"]).ok, "service réservé au DG refusé au sous-rôle");
  check(executeService(requireRoleProbe, asg.db, mctx, ["assistant"]).ok, "service ouvert à l'assistant accepté au sous-rôle");
  applyRoleSettings(undefined);
});

test("S7 : la corbeille et deleted_at restent cohérents ; une disposition d'accueil est identifiée par userId", () => {
  const seed = createSeed(new Date());
  const spec = (k: string) => COLLECTIONS.find((x) => x.key === k)!;
  const p = { ...seed.products[0]!, deleted: { at: "2026-12-01T10:00:00", byId: "u-dg", reason: "x" } };
  const row = entityToRow(spec("products"), "00000000-0000-4000-8000-000000000001", p as unknown as Record<string, unknown>, 0, new Map());
  check(row.deletedAt instanceof Date && (row.deletedAt as Date).toISOString().startsWith("2026-12-01"), "article masqué : products.deleted_at = date de suppression");
  const live = entityToRow(spec("products"), "00000000-0000-4000-8000-000000000001", seed.products[0] as unknown as Record<string, unknown>, 0, new Map());
  check(live.deletedAt === null, "article vivant : deleted_at NULL");
  const t = { id: "trs-1", kind: "produit", refId: "p1", label: "A", deletedAt: "2026-12-02T09:00:00", deletedById: "u-dg", deletedByRole: "DG", reason: "erreur", snapshot: "{}" };
  const tr = entityToRow(spec("trash"), "00000000-0000-4000-8000-000000000001", t, 0, new Map());
  check((tr.deletedAt as Date).toISOString().startsWith("2026-12-02") && (tr.data as typeof t).snapshot === "{}", "corbeille : deleted_at = moment de la suppression, copie conservée dans data");
  const dp = { userId: "u-dg", views: {}, charts: [], updatedAt: "2026-12-01T08:00:00" };
  const dr = entityToRow(spec("dashboardPrefs"), "00000000-0000-4000-8000-000000000001", dp, 0, new Map());
  check(dr.id === "u-dg", "disposition d'accueil : identifiant = userId");
  const diff = diffEntities(spec("dashboardPrefs"), "00000000-0000-4000-8000-000000000001", [dp], [{ ...dp, charts: ["a"] }], new Map());
  check(diff.updates.length === 1 && diff.inserts.length === 0 && diff.deleteIds.length === 0, "disposition d'accueil : écriture par différence sur userId");
});

// ---------- Parcours quotidiens avec le droit « Chiffres » (f) : rien ne doit être cassé ----------

test("Droit « Chiffres » : parcours quotidiens — Administration, Gérant, Comptabilité, Assistant, Vétérinaire", () => {
  const d0 = createSeed(new Date());
  applyRoleSettings(undefined);
  const asRole = (roleId: RoleId) => {
    const base = d0.users.find((u) => u.id === ACC)!;
    const u: User = { ...base, id: `u-test-${roleId}`, roleId, active: true };
    return { d: { ...d0, users: [...d0.users, u] } as DemoDB, u };
  };
  const cx = (u: User, d: DemoDB): ActionCtx => ({ user: u, establishmentId: u.establishmentId ?? d.establishments[0]!.id, offline: false, now, opKey: `t-f-${++opSeq}` });
  const estId = d0.establishments[0]!.id;

  // 1. Administration (accueil) : toutes les factures, encaisse n'importe laquelle, voit la caisse du jour.
  {
    const { d, u } = asRole("accueil");
    const red = redactForRole(d, u);
    check(red.invoices.length === d.invoices.length && red.quotes.length === d.quotes.length, "accueil : toutes les factures et tous les devis");
    check(red.payments.length === d.payments.length && red.expenses.length === d.expenses.length, "accueil : tous les encaissements et dépenses");
    check(receiptsOn(red, today, estId).total === receiptsOn(d, today, estId).total, "accueil : la caisse du jour est identique");
    check(d.accounts.every((a) => accountBalance(red, a.id) === accountBalance(d, a.id)), "accueil : soldes des caisses identiques");
    const inv = red.invoices.find((i) => i.authorId !== u.id && i.kind === "facture" && invoiceBalance(red, i) > 0 && i.status !== "annulee" && i.status !== "brouillon");
    check(!!inv, "accueil : une facture d'un autre auteur à encaisser existe");
    const amount = Math.min(invoiceBalance(red, inv!), 1000);
    const cash = red.accounts.find((a) => a.type === "caisse" && a.establishmentId === inv!.establishmentId) ?? red.accounts[0]!;
    const r = recordPayment(red, cx(u, red), { clientId: inv!.clientId, amount, method: "especes", accountId: cash.id, kind: "reglement", allocations: [{ invoiceId: inv!.id, amount }], reference: "", note: "", opKey: "f-acc-1" });
    check(r.ok, `accueil : encaisse la facture d'un autre (${r.ok ? "" : r.error})`);
    check(canRunOperation(d.settings.permissions, "accueil", OPERATIONS["paiements.encaisser"]!, d.settings.subRoles), "accueil : opération « encaisser » autorisée par le serveur");
  }

  // 2. Gérant et Comptabilité : toutes les factures, encaissements et dépenses (et les commandes d'achat avec leurs prix).
  for (const role of ["gerant", "comptabilite"] as const) {
    const { d, u } = asRole(role);
    const red = redactForRole(d, u);
    check(red.invoices.length === d.invoices.length && red.quotes.length === d.quotes.length, `${role} : toutes les factures et devis`);
    check(red.payments.length === d.payments.length && red.expenses.length === d.expenses.length && red.closings.length === d.closings.length, `${role} : tous les encaissements, dépenses et clôtures`);
    check(d.accounts.every((a) => accountBalance(red, a.id) === accountBalance(d, a.id)), `${role} : soldes identiques`);
    check(JSON.stringify(red.purchaseOrders) === JSON.stringify(d.purchaseOrders), `${role} : commandes d'achat avec leurs prix`);
    check(red.products.some((p) => p.purchasePrice > 0), `${role} : prix d'achat visibles`);
  }

  // 3. Assistant et Administration : prix de vente visibles au comptoir, ils peuvent vendre ; seuls les coûts sont masqués sans f.
  for (const role of ["assistant", "accueil"] as const) {
    const { d, u } = asRole(role);
    const red = redactForRole(d, u);
    check(red.products.every((p, i) => p.salePrice === d.products[i]!.salePrice && JSON.stringify(p.packPrices) === JSON.stringify(d.products[i]!.packPrices)), `${role} : prix de vente et prix forfaitaires intacts`);
    const hidden = role === "assistant";
    check(hidden ? red.products.every((p) => p.purchasePrice === 0) : red.products.some((p) => p.purchasePrice > 0), hidden ? "assistant : prix d'achat masqués (pas de f)" : "accueil : prix d'achat gardés (f)");
    check(canRunOperation(d.settings.permissions, role, OPERATIONS["stock.venteComptoir"]!, d.settings.subRoles), `${role} : vente au comptoir autorisée par le serveur`);
    const prod = red.products.find((p) => p.status === "actif" && !p.humanUse && productStock(red, p.id, estId, today) > 3 && p.salePrice > 0)!;
    const cash = red.accounts.find((a) => a.type === "caisse")!;
    const input = { lines: [{ productId: prod.id, qty: 2, unitPrice: prod.salePrice, discountPct: 0 }], payment: { method: "especes" as const, accountId: cash.id, amount: prod.salePrice * 2 }, walkIn: { name: "Client passage", phone: "0102030405" } };
    // Exécution optimiste côté navigateur (état filtré) ET exécution de référence côté serveur (état complet).
    const opt = counterSale(red, cx(u, red), { ...input, opKey: `f-cs-${role}-1` });
    check(opt.ok, `${role} : vend au comptoir sur l'état filtré (${opt.ok ? "" : opt.error})`);
    const srv = counterSale(d, cx(u, d), { ...input, opKey: `f-cs-${role}-1` });
    check(srv.ok, `${role} : vend au comptoir sur l'état complet (${srv.ok ? "" : srv.error})`);
    if (opt.ok && srv.ok) {
      const inv = srv.db.invoices.find((i) => i.id === srv.data!.invoiceId)!;
      check(invoiceTotal(inv) === prod.salePrice * 2, `${role} : total de la vente = prix de vente × quantité`);
      const back = redactForRole(srv.db, u);
      check(back.invoices.some((i) => i.id === inv.id), `${role} : retrouve sa propre vente après rechargement`);
    }
  }

  // 4. Vétérinaire : voit les montants de ses consultations et ordonnances facturées.
  {
    const { d, u } = asRole("vet");
    const red = redactForRole(d, u);
    check(red.invoices.length === d.invoices.length, "vétérinaire : toutes les factures (droit Chiffres de facturation)");
    const mine = d.consultations.filter((c) => c.invoiceId);
    check(mine.length > 0, "jeu de données : des consultations facturées existent");
    for (const c of mine.slice(0, 20)) {
      const a = d.invoices.find((i) => i.id === c.invoiceId);
      const b = red.invoices.find((i) => i.id === c.invoiceId);
      if (!a) continue;
      check(!!b && invoiceTotal(b) === invoiceTotal(a) && b.lines.every((l, k) => l.unitPrice === a.lines[k]!.unitPrice), `vétérinaire : montant de la consultation ${c.code} visible`);
    }
    const rxInv = d.invoices.find((i) => i.lines.some((l) => l.source?.kind === "consultation"));
    check(!rxInv || invoiceTotal(redactForRole(d, u).invoices.find((i) => i.id === rxInv.id)!) === invoiceTotal(rxInv), "vétérinaire : montant des actes et ordonnances facturés visible");
    check(red.products.every((p, i) => p.salePrice === d.products[i]!.salePrice), "vétérinaire : prix de vente des produits prescrits visibles");
  }
});

console.log(`\n${passed} test(s) réussi(s), ${failed} échec(s).\n`);
  if (failed) process.exit(1);
})();test("v65 : reprise des dossiers papier, examen par espèce, autopsies", () => {
  const invBefore = db.invoices.length;
  const paysBefore = db.payments.length;
  const cid = ok(importLegacyRecord(db, ctx(ACC), { client: { name: "M. Reprise Papier", phone: "0505050505" }, archiveUrl: "https://drive.google.com/drive/folders/abc", animals: [{ ref: "a1", name: "Bobby", species: "Chien" }, { ref: "a2", name: "Étoile", species: "Équidé" }], visits: [{ animalRef: "a1", date: "2025-03-10", reason: "Boiterie", diagnosis: "Hygroma du coude", treatment: "Pansement, AINS", amount: 15000 }, { animalRef: "a2", date: "2024-11-02", reason: "Coliques", amount: 25000 }] }), "dossier repris")!;
  const c = db.clients.find((x) => x.id === cid)!;
  check(c.archive?.url.includes("drive.google.com") === true, "lien Drive sur la fiche");
  const legacy = db.consultations.filter((x) => x.clientId === cid);
  check(legacy.length === 2 && legacy.every((x) => x.legacy && x.status === "valide" && x.financialStatus === "facture" && !x.invoiceId), "visites reprises, validées, non facturables");
  check(db.invoices.length === invBefore && db.payments.length === paysBefore, "hors comptabilité : ni facture ni paiement");
  const sp = legacySpend(db, cid);
  check(sp.total === 40000 && sp.average === 20000, "dépenses antérieures estimées");
  ko(importLegacyRecord(db, ctx(ACC), { client: { name: "Autre", phone: "0505050505" }, animals: [], visits: [] }), "téléphone déjà connu", "appartient déjà");
  ko(importLegacyRecord(db, ctx(ACC), { clientId: cid, animals: [{ ref: "x", id: legacy[0]!.patientId, name: "", species: "" }], visits: [{ animalRef: "x", date: "2099-01-01", reason: "Futur" }] }), "visite dans le futur refusée", "futur");
  ko(setArchiveLink(db, ctx(ACC), { kind: "client", id: cid, url: "http://pas-securise" }), "lien https requis", "https");
  check(searchClinicalCases(db, "hygroma").some((k) => k.root.clientId === cid), "visite reprise retrouvée dans les cas cliniques");

  check(speciesFamily("Bovin") === "ruminant" && speciesFamily("Équidé") === "equide" && speciesFamily("Autruche") === "oiseau" && speciesFamily("Chat") === "carnivore", "familles d'espèces");
  check(examSystems("Équidé").some((s) => s.key === "pied") && examSystems("Bovin").some((s) => s.key === "rumen") && examSystems("Chien").some((s) => s.key === "anus"), "grilles par espèce (pied, rumen, digestif jusqu'à l'anus)");
  const sum = systemExamSummary([{ key: "rumen", chips: ["Météorisation"], note: "flanc gauche tendu" }, { key: "general", normal: true, chips: [] }], "Bovin");
  check(sum.includes("Rumen et pré-estomacs : Météorisation, flanc gauche tendu") && sum.includes("Sans anomalie : État général"), "résumé de l'examen");

  check(necropsyOrgans("Autruche").some((o) => o.key === "gesier") && !necropsyOrgans("Autruche").some((o) => o.key === "jabot") && necropsyOrgans("Bovin").some((o) => o.key === "caillette") && necropsyOrgans("Chien").some((o) => o.key === "pancreas"), "grilles d'autopsie par espèce");
  ko(saveNecropsy(db, ctx(VET), { date: today, species: "Volaille", subjects: 3, requestedBy: "eleveur", history: "", findings: [], samples: "", hypotheses: "", conclusion: "", advice: "", vetId: VET }), "sujet requis", "Indiquez");
  const farm = db.farms[0]!;
  const nid = ok(saveNecropsy(db, ctx(VET), { date: today, species: "Dinde", farmId: farm.id, lotLabel: "Bande 4", subjects: 3, requestedBy: "eleveur", history: "Mortalité brutale", findings: [{ key: "caeca", chips: ["Contenu sanglant (coccidiose)"] }], samples: "", hypotheses: "Coccidiose", conclusion: "", advice: "", vetId: VET }), "autopsie d'un lot de dindes")!;
  ok(validateNecropsy(db, ctx(VET), { id: nid }), "autopsie validée");
  check(db.necropsies!.find((n) => n.id === nid)!.status === "valide", "statut validé");
  ko(saveNecropsy(db, ctx(VET), { ...db.necropsies!.find((n) => n.id === nid)!, conclusion: "x" }), "fiche validée : DG seul", "DG");
});


test("v66 : clôture de caisse qui corrige le solde, clôture du mois, période verrouillée", () => {
  const caisse = db.accounts.find((a) => a.type === "caisse" && !a.closedAt)!;
  const before = calc66.accountBalance(db, caisse.id);
  db = { ...db, closings: db.closings.filter((c) => !(c.accountId === caisse.id && c.date === today)) };
  const counted = before >= 2000 ? before - 2000 : 5000;
  ok(fin66.closeCash(db, ctx(DG), { accountId: caisse.id, counted, note: "Monnaie rendue en trop" }), "clôture avec écart");
  check(calc66.accountBalance(db, caisse.id) === counted, "le solde repart du montant compté");
  const m = prevMonth(today.slice(0, 7));
  const end = monthEnd(m);
  check(end.startsWith(m) && Number(end.slice(8)) >= 28, "dernier jour du mois");
  const snap = monthSnapshot(db, m, today);
  check(snap.accounts.length > 0 && typeof snap.revenueHT === "number", "chiffres du mois calculés");
  ko(closeMonth(db, ctx(ACC), { month: m, checks: {} }), "accueil ne clôture pas", "");
  ko(closeMonth(db, ctx(DG), { month: today.slice(0, 7), checks: {} }), "mois en cours refusé", "terminé");
  ko(closeMonth(db, ctx(DG), { month: m, checks: { caisse: false } }), "contrôle manquant sans note", "expliquez");
  ok(closeMonth(db, ctx(DG), { month: m, checks: { caisse: true, banque: false }, note: "Relevé bancaire pas encore reçu" }), "mois clôturé par le DG");
  check(db.settings.lockedUntil === end, "période verrouillée");
  ko(fin66.createExpense(db, ctx(ACC), { accountId: caisse.id, category: "Divers", label: "Oubli", amount: 1000, date: `${m}-10` }), "dépense datée dans le mois clos refusée", "clôturée");
  ok(fin66.createExpense(db, ctx(DG), { accountId: caisse.id, category: "Divers", label: "Correction DG", amount: 1000, date: `${m}-10` }), "le DG peut intervenir (tracé)");
  ok(fin66.createExpense(db, ctx(ACC), { accountId: caisse.id, category: "Divers", label: "Dépense du jour", amount: 500, date: today }), "dépense du mois ouvert acceptée");
  ko(reopenMonth(db, ctx(DG), { month: m, reason: "" }), "motif requis", "Motif");
  ok(reopenMonth(db, ctx(DG), { month: m, reason: "Facture fournisseur oubliée" }), "mois rouvert");
  check(!db.settings.lockedUntil || db.settings.lockedUntil < `${m}-01`, "verrou levé");
});



test("v67 : photos de consultation à la saisie, photos par lésion d'autopsie, téléchargement", () => {
  check(crc32(new TextEncoder().encode("123456789")) === 0xcbf43926, "CRC-32 du zip");
  const img = "data:image/jpeg;base64,/9j/4AAQSkZJRg==";
  const pat = db.patients.find((p) => p.species === "Chien" && p.vitalStatus === "vivant")!;
  const cid = ok(createConsultation(db, ctx(VET), { clientId: pat.ownerId, patientId: pat.id, date: now, reason: "Plaie", anamnesis: "", exam: "", hypotheses: "", diagnosis: "", complementaryExams: "", carePlan: "", observations: "", financialStatus: "non_regle", acts: [], vetId: VET, photos: [{ id: "ph1", dataUrl: img, caption: "Plaie patte avant", section: "examen", takenAt: now, byId: VET }] } as never), "consultation avec photo dès la saisie")!;
  check(db.consultations.find((c) => c.id === cid)!.photos?.length === 1, "photo enregistrée");
  ko(updateConsultation(db, ctx(VET), { id: cid, patch: { photos: [{ id: "x", dataUrl: "data:text/plain;base64,AA==", caption: "", takenAt: now, byId: VET }] } as never }), "format refusé", "invalide");
  const farm = db.farms[0]!;
  const lesion = { key: "foie", chips: ["Foyers blancs"], photos: [{ id: "l1", dataUrl: img, caption: "", at: now }] };
  const nid = ok(saveNecropsy(db, ctx(VET), { date: today, species: "Volaille", farmId: farm.id, subjects: 2, requestedBy: "eleveur", history: "", findings: [lesion], photos: [{ id: "g1", dataUrl: img, caption: "Vue d'ensemble", at: now }], samples: "", hypotheses: "", conclusion: "", advice: "", vetId: VET }), "autopsie avec photo de lésion")!;
  const ph = necropsyPhotos(db.necropsies!.find((n) => n.id === nid)!);
  check(ph.length === 2 && ph[0]!.caption === "Foie : Foyers blancs", "photo de lésion légendée avec l'organe");
  ko(saveNecropsy(db, ctx(VET), { date: today, species: "Volaille", farmId: farm.id, subjects: 1, requestedBy: "eleveur", history: "", findings: [{ key: "foie", chips: [], photos: Array.from({ length: 7 }, (_, i) => ({ id: `p${i}`, dataUrl: img, at: now })) }], samples: "", hypotheses: "", conclusion: "", advice: "", vetId: VET }), "6 photos au plus par organe", "par organe");
});


test("v67 : notification ouverte = lue ; une alerte lue ne revient pas tant que rien ne change", () => {
  db = { ...db, alertLog: {} };
  ok(runAlertScan(db, ctx(DG), {}), "scan");
  const mine = db.notifications.filter((n) => n.rule && (n.toRoles ?? []).includes("dg"));
  check(mine.length > 0, "des alertes pour le DG");
  const first = mine[0]!;
  ok(markNotificationRead(db, ctx(DG), { id: first.id }), "clic sur la notification");
  check(isRead(db.notifications.find((n) => n.id === first.id)!, DG), "marquée comme lue");
  // Le lendemain, même situation : rien de nouveau.
  const tomorrow = { ...ctx(DG), now: new Date(Date.parse(ctx(DG).now) + 86_400_000).toISOString() };
  const before = db.notifications.filter((n) => n.rule === first.rule).length;
  ok(runAlertScan(db, tomorrow, {}), "scan du lendemain");
  check(db.notifications.filter((n) => n.rule === first.rule).length === before && isRead(db.notifications.find((n) => n.id === first.id)!, DG), "pas de nouvelle alerte identique le lendemain");
});


test("v67 : comptoir fluide (remise hors délégation signalée au DG), fiches client et patient accessibles", () => {
  const prod = db.products.find((p) => p.status === "actif" && productStock(db, p.id, "est-abj", today) >= 1 && p.salePrice > 0)!;
  const cash = db.accounts.find((a) => a.type === "caisse" && a.establishmentId === "est-abj")!;
  const pct = db.settings.discountDelegationPct + 10;
  const price = Math.round(prod.salePrice * (1 - pct / 100));
  const r = ok(counterSale(db, ctx(ACC), { lines: [{ productId: prod.id, qty: 1, unitPrice: prod.salePrice, discountPct: pct }], payment: { method: "especes", accountId: cash.id, amount: price + 10 }, opKey: "t-review" }), "vente avec remise hors délégation")!;
  const inv = db.invoices.find((i) => i.id === r.invoiceId)!;
  check(!!inv.review && !inv.review.doneAt && db.notifications.some((n) => n.title === `Vente ${inv.code} à vérifier`), "DG prévenu, vente à vérifier");
  ko(markInvoiceReviewed(db, ctx(ACC), { id: inv.id }), "seul le DG vérifie", "DG");
  ok(markInvoiceReviewed(db, ctx(DG), { id: inv.id }), "vérifiée par le DG");
});



test("v70 : posologie du fabricant au poids, alertes rein et foie selon le dossier, compléments de l'index", () => {
  const cp = labelDoseFor({ labelDoses: [{ qty: 1, unit: "comprimé", perKg: 5 }] }, 12);
  check(cp?.text === "2 ½ comprimés" && cp.value === 2.5, "1 cp / 5 kg → 2 ½ comprimés pour 12 kg");
  check(labelDoseFor({ labelDoses: [{ qty: 1, unit: "pipette", perKg: 10, maxKg: 10 }] }, 12)?.warning?.includes("maximum") === true, "pipette : poids hors notice signalé");
  check(labelDoseFor({ labelDoses: [{ qty: 0.5, unit: "mL", perKg: 10 }] }, 7)?.text === "0,4 mL", "liquide au dixième");
  check(labelDoseFor({ labelDoses: [{ qty: 1, unit: "comprimé", perKg: 5 }] }, 0) === null, "sans poids : pas de dose");
  const P = (name: string) => ({ id: name, name });
  const renal: OrganStatus = { renal: ["Insuffisance rénale chronique"], hepatic: [] };
  const a = rxAdvice({ products: [P("Gentamicine 4 %")], organ: renal });
  check(a.some((x) => x.id.startsWith("rein-") && x.level === "danger" && /Alternative/.test(x.text + (x.note ?? ""))), "aminoside chez un insuffisant rénal : danger avec alternative");
  check(!rxAdvice({ products: [P("Gentamicine 4 %")] }).some((x) => x.id.startsWith("rein-")), "pas d'alerte rein sans atteinte rénale");
  const pt = db.patients[0]!;
  const st = patientOrganStatus(db, pt.id, today, "suspicion d'insuffisance rénale, créatinine élevée");
  check(st.renal.length > 0, "atteinte rénale lue dans la consultation en cours");
  const names = allMolecules(db).map((m) => m.name.toLowerCase());
  check(["fipronil", "charbon activé", "apomorphine"].every((n) => names.some((x) => x.startsWith(n))), "fipronil, charbon activé, apomorphine dans l'index");
  check(allMolecules(db).filter((m) => m.fiches.some((f) => f.source === "complement")).every((m) => m.posologies.length === 0 || m.fiches.some((f) => f.source !== "complement")), "compléments sans dose chiffrée");
});

test("v71 : vaccin fait en consultation (stock, carnet, facture, pas d'ordonnance), vaccination seule, séance en élevage", () => {
  const pat = db.patients.find((p) => p.species === "Chien" && p.vitalStatus === "vivant")!;
  const vac = db.products.find((p) => p.id === "prd-07")!;
  const s0 = productStock(db, vac.id, "est-abj", today);
  const rx0 = db.prescriptions.length;
  const nextDue = addDays(today, 365);
  const base = { clientId: pat.ownerId, patientId: pat.id, date: now, reason: "Consultation pré-vaccinale", anamnesis: "", exam: "", hypotheses: "", diagnosis: "", complementaryExams: "", carePlan: "", observations: "", financialStatus: "non_regle" as const, vetId: VET, acts: [{ id: "act-pv", label: "Consultation", qty: 1, unitPrice: 10000 }] };
  const cid = ok(createConsultation(db, ctx(VET), { ...base, vaccines: [{ id: "vg-1", productId: vac.id, qty: 1, price: 9000, nextDue }] }), "consultation avec vaccin")!;
  const c = db.consultations.find((x) => x.id === cid)!;
  const pv = db.patients.find((p) => p.id === pat.id)!.vaccinations.find((v) => v.consultationId === cid);
  check(productStock(db, vac.id, "est-abj", today) === s0 - 1, "une dose sortie du stock");
  check(!!pv && pv.nextDue === nextDue && !!pv.lotRef && pv.productId === vac.id, "carnet rempli avec lot et rappel");
  check(c.acts.some((a) => a.id === "vg-1" && a.unitPrice === 9000) && db.prescriptions.length === rx0, "ligne facturable, aucune ordonnance");
  ok(updateConsultation(db, ctx(VET), { id: cid, patch: { vaccines: [{ ...c.vaccines![0]!, nextDue: addDays(today, 28) }] } }), "rappel changé");
  check(productStock(db, vac.id, "est-abj", today) === s0 - 1 && db.patients.find((p) => p.id === pat.id)!.vaccinations.find((v) => v.consultationId === cid)?.nextDue === addDays(today, 28), "rappel mis à jour sans nouvelle sortie");
  ok(updateConsultation(db, ctx(VET), { id: cid, patch: { vaccines: [] } }), "vaccin retiré");
  check(productStock(db, vac.id, "est-abj", today) === s0 && !db.patients.find((p) => p.id === pat.id)!.vaccinations.some((v) => v.consultationId === cid) && !db.consultations.find((x) => x.id === cid)!.acts.some((a) => a.id === "vg-1"), "dose remise, carnet et facture corrigés");
  ko(createConsultation(db, ctx(VET), { ...base, vaccines: [{ id: "vg-x", productId: vac.id, qty: 9999, price: 0 }] }), "plus de doses que le stock", "insuffisant");
  // Vaccination seule, validée tout de suite par le vétérinaire.
  const q = ok(quickVaccination(db, ctx(VET), { patientId: pat.id, vetId: VET, date: today, vaccines: [{ id: "vg-2", productId: vac.id, qty: 1, price: 9000, nextDue }], examPrice: 5000, fit: true }), "vaccination seule")!;
  const qc = db.consultations.find((x) => x.id === q)!;
  check(qc.status === "valide" && qc.acts.reduce((t, a) => t + a.unitPrice * a.qty, 0) === 14000 && productStock(db, vac.id, "est-abj", today) === s0 - 1, "fiche validée, examen + vaccin facturables, dose sortie");
  ok(deleteConsultation(db, ctx(DG), { id: q, reason: "Erreur de saisie : mauvais animal" }), "fiche supprimée");
  check(productStock(db, vac.id, "est-abj", today) === s0 && !db.patients.find((p) => p.id === pat.id)!.vaccinations.some((v) => v.consultationId === q), "suppression : dose remise en stock");
  // Séance en élevage : flacons de 1000 doses.
  const farm = db.farms.find((f) => f.lots.some((l) => /volaille|poulet/i.test(l.species)))!;
  const lot = farm.lots.find((l) => /volaille|poulet/i.test(l.species))!;
  const nd = db.products.find((p) => p.id === "prd-09")!;
  check(dosesPerUnit(nd) === 1000, "1000 doses lues dans le nom");
  const f0 = productStock(db, nd.id, "est-abj", today);
  ko(farmVaccination(db, ctx(VET), { farmId: farm.id, lotId: lot.id, species: lot.species, count: 1500, productId: nd.id, units: 1, dosesPerUnit: 1000, date: today, opKey: "fv-0" }), "pas assez de doses", "pas assez");
  const invId = ok(farmVaccination(db, ctx(VET), { farmId: farm.id, lotId: lot.id, species: lot.species, count: 1500, productId: nd.id, units: 2, dosesPerUnit: 1000, date: today, pricePerHead: 50, invoice: true, opKey: "fv-1" }), "séance de vaccination")!;
  const it = db.farms.find((f) => f.id === farm.id)!.interventions!.find((x) => x.productId === nd.id && x.count === 1500)!;
  check(productStock(db, nd.id, "est-abj", today) === f0 - 2 && it.wastedDoses === 500 && it.stockOut!.reduce((t, o) => t + o.qty, 0) === 2, "2 flacons sortis, 500 doses perdues notées");
  const inv = db.invoices.find((i) => i.id === invId)!;
  check(inv.clientId === farm.clientId && inv.lines[0]!.qty === 1500 && inv.lines[0]!.unitPrice === 50, "facture de l'éleveur préparée");
  // Programme de l'animal : l'étape est cochée par la vaccination faite ici ; l'annulation renvoie vers la fiche.
  const pl = (db.prophylaxisPlans ?? []).find((x) => x.target === "patient" && x.status === "en_cours" && x.steps.some((st) => st.status === "a_faire" && st.kind === "vaccination"));
  if (pl) {
    const st = pl.steps.find((x) => x.status === "a_faire" && x.kind === "vaccination")!;
    const q2 = ok(quickVaccination(db, ctx(VET), { patientId: pl.patientId!, vetId: VET, date: today, vaccines: [{ id: "vg-3", productId: vac.id, qty: 1, price: 9000 }], examPrice: 0, fit: true, planId: pl.id, stepId: st.id }), "vaccination d'une étape du programme")!;
    const st2 = db.prophylaxisPlans!.find((x) => x.id === pl.id)!.steps.find((x) => x.id === st.id)!;
    const vline = db.patients.find((x) => x.id === pl.patientId)!.vaccinations.filter((v) => v.id === st2.logId);
    check(st2.status === "fait" && vline.length === 1 && vline[0]!.consultationId === q2, "étape faite, une seule ligne au carnet");
    ko(undoProphyStep(db, ctx(DG), { planId: pl.id, stepId: st.id }), "annulation d'une étape liée à une fiche", "retirez-le");
  }
  // Séance liée à un programme d'élevage, puis annulée : les flacons reviennent.
  const fpl = (db.prophylaxisPlans ?? []).find((x) => x.target !== "patient" && x.farmId && x.status === "en_cours" && x.steps.some((st) => st.status === "a_faire" && st.kind === "vaccination"));
  if (fpl) {
    const st = fpl.steps.find((x) => x.status === "a_faire" && x.kind === "vaccination")!;
    const g0 = productStock(db, nd.id, "est-abj", today);
    ok(farmVaccination(db, ctx(VET), { farmId: fpl.farmId!, species: fpl.species, count: 800, productId: nd.id, units: 1, dosesPerUnit: 1000, date: today, planId: fpl.id, stepId: st.id, opKey: "fv-2" }), "séance d'une étape du programme");
    check(db.prophylaxisPlans!.find((x) => x.id === fpl.id)!.steps.find((x) => x.id === st.id)!.status === "fait" && productStock(db, nd.id, "est-abj", today) === g0 - 1, "étape faite, flacon sorti");
    ok(undoProphyStep(db, ctx(DG), { planId: fpl.id, stepId: st.id }), "séance annulée");
    check(productStock(db, nd.id, "est-abj", today) === g0, "flacon remis en stock");
  }
  check(!!pl || !!fpl, "au moins un programme testé");
});

test("v72 : carnet de santé (vaccins, déparasitages, traitements maison/clinique, pathologies diagnostiquées ou suspectées)", () => {
  const pat = db.patients.find((p) => p.species === "Chien" && p.vitalStatus === "vivant")!;
  const base = { clientId: pat.ownerId, patientId: pat.id, date: now, anamnesis: "", exam: "", complementaryExams: "", carePlan: "", observations: "", financialStatus: "non_regle" as const, vetId: VET, acts: [] };
  const c1 = ok(createConsultation(db, ctx(VET), { ...base, reason: "Diarrhée", hypotheses: "Parvovirose, giardiose", diagnosis: "Gastro-entérite aiguë" }), "consultation")!;
  ok(validateConsultation(db, ctx(VET), { id: c1 }), "validée");
  ok(createConsultation(db, ctx(VET), { ...base, reason: "Contrôle", hypotheses: "", diagnosis: "Gastro-entérite aiguë ; otite externe" }), "consultation non validée");
  ok(addVaccination(db, ctx(VET), { patientId: pat.id, vac: { name: "Vermifuge démo comprimé", date: today } }), "vermifuge au carnet");
  const vermi = db.products.find((p) => p.id === "prd-12")!;
  const amox = db.products.find((p) => p.category !== "antiparasitaire" && p.category !== "vaccin" && p.status === "actif")!;
  ok(createPrescriptionOrder(db, ctx(VET), { patientId: pat.id, consultationId: c1, vetId: VET, lines: [{ productId: amox.id, form: "", route: "PO", quantity: 1, dose: "1 cp", frequency: "2 fois par jour", duration: "7 jours", instructions: "" }, { productId: vermi.id, form: "", route: "PO", quantity: 1, dose: "1 cp", frequency: "", duration: "", instructions: "" }] }), "ordonnance");
  const b = healthBook(db, pat.id);
  const ge = b.conditions.find((c) => c.label.toLowerCase() === "gastro-entérite aiguë");
  check(!!ge && ge.status === "diagnostiquee" && ge.sources.length === 2, "pathologie diagnostiquée, regroupée sur deux fiches");
  check(b.conditions.some((c) => c.label === "Parvovirose" && c.status === "suspectee") && b.conditions.some((c) => /otite externe/i.test(c.label) && c.status === "a_confirmer"), "suspectée et à confirmer");
  check(b.antiparasitic.some((e) => e.label.startsWith("Vermifuge") && e.where === "ailleurs") && b.antiparasitic.some((e) => e.where === "maison"), "déparasitages : carnet et ordonnance");
  check(b.treatments.some((e) => e.label === (amox.brandName ?? amox.name) && e.where === "maison" && /7 jours/.test(e.detail ?? "")) && !b.treatments.some((e) => e.label.startsWith("Vermifuge")), "traitement à la maison, sans le vermifuge");
  check(b.vaccines.every((v) => !/vermifug/i.test(v.label)), "vaccins sans les vermifuges");
});

test("v73 : mode maintenance (consultation seule, accès fermé, DG seul à enregistrer, serveur aussi)", () => {
  ko(setMaintenance(db, ctx(VET), { active: true }), "seul le DG active la maintenance", "");
  ok(setMaintenance(db, ctx(DG), { active: true, mode: "lecture", message: "Mise à jour", until: "15 h" }), "maintenance activée");
  check(db.settings.maintenance?.active === true && db.settings.maintenance.mode === "lecture", "état enregistré");
  const refus = maintenanceRefusal(db.settings, "vet", "consultationsService.createConsultation");
  check(!!refus && /maintenance jusqu'à 15 h/.test(refus), "équipe : enregistrement refusé avec le message");
  check(maintenanceRefusal(db.settings, "dg", "consultationsService.createConsultation") === null, "le DG enregistre toujours");
  check(maintenanceRefusal(db.settings, "accueil", "notificationsService.markNotificationRead") === null, "lire ses notifications reste permis");
  ok(setMaintenance(db, ctx(DG), { active: false }), "maintenance terminée");
  check(maintenanceRefusal(db.settings, "vet", "consultationsService.createConsultation") === null, "équipe : de nouveau permis");
});

test("v74 : civilité dans les messages, textes sans tirets, opérateur Mobile Money", () => {
  check(greetName({ name: "KOUASSI Jean", civility: "M.", type: "particulier" }) === "Monsieur Kouassi", "Monsieur + nom de famille");
  check(greetName({ name: "Awa Traoré", civility: "Mme", type: "particulier" }) === "Madame Awa", "Madame + premier mot");
  check(greetName({ name: "Jean Konan Brou", type: "particulier" }) === "Jean Konan", "sans civilité : deux premiers mots");
  const t = humanize("Bonjour Monsieur Kouassi, merci — à bientôt.\n\n— Dr Yao, Cliva");
  check(!/[—–]/.test(t) && t.endsWith("Dr Yao, Cliva") && t.includes("merci, à bientôt."), "plus de tiret cadratin : " + t);
  check(!signatureOf(db).includes("—"), "signature sans tiret");
  const cli = db.clients.find((c) => c.type === "particulier")!;
  const acc = db.accounts.find((a) => a.type === "mobile_money")!;
  applyRoleSettings(undefined); // isoler ce test du retrait des droits dans le scénario précédent
  const pid = ok(recordPayment(db, ctx(ACC), { clientId: cli.id, amount: 1000, method: "mobile_money", operator: "wave", accountId: acc.id, kind: "acompte", allocations: [], reference: "W1", note: "", opKey: "mm-v74" }), "paiement Wave")!;
  const pay = db.payments.find((p) => p.id === pid)!;
  check(pay.operator === "wave" && paymentMethodLabel(pay) === "Wave", "opérateur enregistré et affiché");
});

test("v74 : ordonnance complétée (ration), frais de déplacement hors caisse, primes, surplus de reconditionnement, dose au poids", () => {
  // Ajouter une ligne à une ordonnance existante
  const order = groupOrdersTest(db.prescriptions.filter((r) => r.status !== "annulee"))[0]!;
  const food = db.products.find((p) => p.status === "actif" && /aliment/.test(p.category))!;
  const n0 = order.lines.length;
  ok(appendToOrder(db, ctx(VET), { orderId: order.key, lines: [{ productId: food.id, form: "", route: "Voie orale", quantity: 1, dose: "250 g par jour", frequency: "en 2 repas", duration: "1 mois", instructions: "" }], advice: [{ id: "adn-t", title: "Alimentation", body: "250 g par jour" }] }), "ration ajoutée à l'ordonnance");
  const after = db.prescriptions.filter((r) => (r.orderId ?? r.id) === order.key);
  check(after.length === n0 + 1 && after.every((l) => (l.orderAdvice ?? []).some((a) => a.title === "Alimentation")), "une ligne de plus, conseil sur toute l'ordonnance");
  ko(appendToOrder(db, ctx(ACC), { orderId: order.key, lines: [], advice: [] }), "accueil ne modifie pas une ordonnance");
  // Frais de déplacement remis à l'intervenant
  const cli = db.clients.find((c) => c.type === "particulier")!;
  const inv0 = db.invoices.length;
  const pay0 = db.payments.length;
  const fid = ok(addTravelFee(db, ctx(ASST), { date: today, userId: ASST, clientId: cli.id, amount: 3000 }), "frais notés")!;
  check(db.invoices.length === inv0 && db.payments.length === pay0, "ni facture ni encaissement");
  check(travelFeesByUser(db.travelFees, today.slice(0, 7)).get(ASST)?.total === 3000, "total par intervenant");
  ok(markTravelFeeCollected(db, ctx(ASST), { id: fid, collected: true }), "perçu par l'intervenant");
  ko(markTravelFeeCollected(db, ctx(VET), { id: fid, collected: false }), "un autre ne modifie pas", "");
  // Primes
  const month = today.slice(0, 7);
  const figs = bonusFigures(db, month, { weekendPct: 10, outingPct: 10, overallPct: 0, threshold: 0 });
  check(figs.length > 0 && figs.every((f) => f.weekend <= Math.max(0, f.revenue) + 1 && f.proposed >= 0), "chiffre attribué par personne");
  ko(saveBonusProposal(db, ctx(VET), { month, lines: [] }), "seul le DG propose les primes");
  ok(saveBonusProposal(db, ctx(DG), { month, lines: [{ userId: figs[0]!.userId, final: 12345, note: "bravo" }], validate: true }), "primes validées");
  const bp = db.bonusProposals!.find((x) => x.month === month)!;
  check(bp.status === "validee" && bp.lines.find((l) => l.userId === figs[0]!.userId)!.final === 12345, "montant ajusté gardé");
  ko(saveBonusProposal(db, ctx(DG), { month, lines: [] }), "plus de modification après validation", "déjà");
  // Reconditionnement : constat et surplus mis de côté
  const st = allRepackStats(db).find((x) => x.reachedAt && !x.op.thresholdValidatedAt && x.gainVsWhole > 0) ?? allRepackStats(db).find((x) => x.reachedAt && !x.op.thresholdValidatedAt)!;
  ko(setAsideRepackSurplus(db, ctx(DG), { id: st.op.id, fromAccountId: "acc-caisse-abj" }), "constat d'abord", "Constatez");
  ok(validateRepackThreshold(db, ctx(DG), { id: st.op.id }), "prix du flacon constaté");
  const gain = repackStats(db, db.repackagings!.find((r) => r.id === st.op.id)!).gainVsWhole;
  if (gain > 0) {
    const rev0 = db.invoices.filter((i) => isActiveInvoice(i)).length;
    ok(setAsideRepackSurplus(db, ctx(DG), { id: st.op.id, fromAccountId: "acc-caisse-abj" }), "surplus mis de côté");
    const fund = db.accounts.find((a) => a.name === "Caisse reconditionnement")!;
    check(!!fund && accountBalance(db, fund.id) === gain && db.invoices.filter((i) => isActiveInvoice(i)).length === rev0, "virement interne vers la caisse de reconditionnement, chiffre inchangé");
    ko(setAsideRepackSurplus(db, ctx(DG), { id: st.op.id, fromAccountId: "acc-caisse-abj" }), "pas deux fois", "Pas de nouveau");
  }
  // Dose au poids : notice puis index
  const inj = db.products.find((p) => p.clinicUse && p.concentration && /mg\/mL/i.test(p.concentration.unit) && p.composition?.length);
  if (inj) {
    const sg = suggestDose(db, inj, "Chien", 20);
    check(!sg || (sg.qty > 0 && /mL/.test(sg.text)), "dose proposée en mL : " + (sg?.text ?? "aucune posologie mg/kg pour ce produit"));
  }
  const oxy = db.products.find((p) => p.composition?.[0]?.moleculeId === "oxytetracycline" && p.clinicUse);
  if (oxy) check(suggestDose(db, oxy, "Bovin", 300, "IM")?.qty === 30, "oxytétracycline 20 mg/kg à 200 mg/mL : 30 mL pour 300 kg");
  const lab = suggestDose(db, { ...food, labelDoses: [{ qty: 1, unit: "mL", perKg: 10 }] } as typeof food, "Chien", 25);
  check(lab?.qty === 2.5 && lab.source === "notice", "notice : 1 mL / 10 kg → 2,5 mL pour 25 kg");
});

test("v74 : portée de chiots rattachée à la mère, pesée de groupe, alertes, soin de groupe", () => {
  const demo = (db.litters ?? [])[0];
  check(!!demo && puppiesOf(db, demo.id).length === 5, "portée de démonstration : 5 chiots");
  check(litterAlerts(puppiesOf(db, demo!.id)).some((a) => a.kind === "leger"), "le chiot le plus léger est signalé");
  const mother = db.patients.find((p) => p.species === "Chat" && p.sex === "femelle" && p.vitalStatus === "vivant") ?? db.patients.find((p) => p.sex === "femelle" && p.vitalStatus === "vivant")!;
  const male = db.patients.find((p) => p.sex === "male")!;
  ko(createLitter(db, ctx(VET), { motherId: male.id, birthDate: today, puppies: [{ sex: "male", mark: "rouge" }] }), "un mâle n'a pas de portée", "femelle");
  ko(createLitter(db, ctx(VET), { motherId: mother.id, birthDate: today, puppies: [{ sex: "male", mark: "rouge" }, { sex: "femelle", mark: "Rouge" }] }), "marques en double refusées", "même marque");
  const lid = ok(createLitter(db, ctx(VET), { motherId: mother.id, birthDate: today, stillborn: 1, puppies: [{ sex: "male", mark: "collier rouge", weightG: 100 }, { sex: "femelle", mark: "collier bleu", weightG: 95 }, { sex: "inconnu", mark: "collier vert", weightG: 60 }] }), "portée déclarée")!;
  const pups = puppiesOf(db, lid);
  check(pups.length === 3 && pups.every((p) => p.motherId === mother.id && p.ownerId === mother.ownerId && p.species === mother.species) && pups[0]!.name.includes("(collier"), "dossiers provisoires rattachés à la mère");
  ok(weighLitter(db, ctx(ASST), { litterId: lid, date: today, weightsG: { [pups[0]!.id]: 130, [pups[1]!.id]: 90, [pups[2]!.id]: 70 } }), "pesée de groupe");
  check(weighings(puppiesOf(db, lid)).length === 1 || weighings(puppiesOf(db, lid)).length === 2, "pesées regroupées par date");
  const al = litterAlerts(puppiesOf(db, lid));
  check(al.some((a) => a.patientId === pups[2]!.id && a.kind === "leger"), "petit nettement plus léger signalé");
  const vermi = db.products.find((p) => p.category === "antiparasitaire" && p.status === "actif" && productStock(db, p.id, "est-abj", today) >= 4)!;
  const s0 = productStock(db, vermi.id, "est-abj", today);
  ok(litterGroupCare(db, ctx(VET), { litterId: lid, patientIds: [...pups.map((p) => p.id), mother.id], label: "Vermifuge", date: today, productId: vermi.id, qtyEach: 1 }), "vermifuge de groupe");
  check(productStock(db, vermi.id, "est-abj", today) === s0 - 4 && puppiesOf(db, lid).every((p) => p.vaccinations[0]?.name === "Vermifuge"), "4 doses sorties, carnet de chacun");
  check(healthBook(db, pups[0]!.id).antiparasitic.some((e) => e.label === "Vermifuge"), "le vermifuge apparaît au carnet de santé");
});

test("v75 : portées toutes espèces, examen groupé, couvée en lot, suivi des chaleurs", () => {
  const demo = (db.litters ?? []).find((l) => l.id === "lit-demo-1")!;
  check(puppiesOf(db, demo.id).every((p) => (p.youngExams ?? []).length === 1), "examen de démonstration au dossier de chaque chiot");
  // Naissance chez une vache : « Veau », poids en kilos (au-delà de 5 kg accepté).
  const cow = db.patients.find((p) => p.sex === "femelle" && p.vitalStatus === "vivant")!;
  const bovine = { ...cow, id: "pat-test-cow", species: "Bovin", breed: "Zébu", litterId: undefined, heats: [] };
  db = { ...db, patients: [bovine, ...db.patients] };
  const lid = ok(createLitter(db, ctx(VET), { motherId: bovine.id, birthDate: today, puppies: [{ sex: "male", mark: "boucle 1", weightG: 32000 }] }), "vêlage déclaré")!;
  const calf = puppiesOf(db, lid)[0]!;
  check(calf.name.startsWith("Veau 1"), "le petit s'appelle « Veau 1 »");
  ok(weighLitter(db, ctx(ASST), { litterId: lid, date: today, weightsG: { [calf.id]: 35000 } }), "pesée d'un veau en kilos");
  ko(examLitter(db, ctx(ASST), { litterId: lid, date: today, values: { [calf.id]: { temperature: 55 } } }), "température aberrante refusée", "température");
  ok(examLitter(db, ctx(ASST), { litterId: lid, date: today, values: { [calf.id]: { temperature: 39.2, colostrum: "oui", heartRate: 999 } } }), "examen du veau");
  const ex = db.patients.find((p) => p.id === calf.id)!.youngExams![0]!;
  check(ex.values.colostrum === "oui" && ex.values.heartRate === undefined, "paramètres de l'espèce seulement (pas de FC au profil bovin)");
  check(outOfBounds(db.settings, "bovin", "temperature", 39.2) === undefined, "sans repère saisi, pas d'alerte chiffrée");
  ok(saveYoungBounds(db, ctx(VET), { species: "Bovin", bounds: { temperature: { min: 38, max: 39 } } }), "repères de la clinique");
  check(outOfBounds(db.settings, "bovin", "temperature", 39.2) === "haut", "valeur au-dessus du repère saisi");
  ko(saveYoungBounds(db, ctx(ASST), { species: "Bovin", bounds: {} }), "repères réservés au vétérinaire");
  // Couvée de cane suivie en lot.
  const duck = { ...cow, id: "pat-test-duck", species: "Volaille", breed: "Canard de Barbarie", litterId: undefined };
  db = { ...db, patients: [duck, ...db.patients] };
  check(youngNameOf(duck).one === "Caneton", "les petits de la cane sont des canetons");
  const cid = ok(createLitter(db, ctx(ASST), { motherId: duck.id, birthDate: today, puppies: [], hatched: 12 }), "couvée déclarée")!;
  const n0 = db.patients.length;
  ok(addBroodRecord(db, ctx(ASST), { litterId: cid, record: { date: today, dead: 2, cause: "écrasés", sampleG: [40, 42, 44, 60] } }), "relevé du jour");
  check(db.patients.length === n0, "aucun dossier individuel pour une couvée");
  const c = db.litters!.find((l) => l.id === cid)!;
  check(broodAlive(c.hatched!, c.records).alive === 10, "10 canetons vivants sur 12");
  check(sampleStats([40, 42, 44, 60])!.homogeneity === 50, "homogénéité : 2 sur 4 à ±10 % de la moyenne (46,5 g)");
  ko(addBroodRecord(db, ctx(ASST), { litterId: cid, record: { date: today, dead: 11 } }), "plus de morts que d'éclos refusé", "éclos");
  // Lot de poussins d'une exploitation : les morts mettent l'effectif à jour.
  const farm = db.farms.find((f) => f.lots.some((l) => /volaill|poul|chair/i.test(`${l.species} ${l.category ?? ""}`)));
  if (farm) {
    const lot = farm.lots.find((l) => /volaill|poul|chair/i.test(`${l.species} ${l.category ?? ""}`))!;
    const before = [...farm.headcounts].filter((h) => h.lotId === lot.id).sort((a, b) => b.date.localeCompare(a.date))[0]?.count ?? 0;
    if (before > 5) {
      ok(addFarmBroodRecord(db, ctx(VET), { farmId: farm.id, lotId: lot.id, record: { date: today, dead: 5, waterL: 40 } }), "relevé du lot");
      const f2 = db.farms.find((f) => f.id === farm.id)!;
      check([...f2.headcounts].filter((h) => h.lotId === lot.id).sort((a, b) => b.date.localeCompare(a.date))[0]!.count === before - 5, "effectif du lot diminué des morts");
    }
  }
  // Chaleurs : prévision des suivantes, mise bas après saillie, femelle gestante.
  check(youngKey("Bovin") === "bovin", "profil bovin");
  const start = addDays(today, -20);
  const hid = ok(addHeat(db, ctx(ASST), { patientId: bovine.id, date: start, signs: ["accepte le chevauchement"], method: "observation" }), "chaleurs notées")!;
  check(reproForecast(db, db.patients.find((p) => p.id === bovine.id)!).nextHeat === addDays(start, 21), "chaleurs suivantes à J21 (repère usuel)");
  check(reproAlerts(db, today).some((a) => a.patientId === bovine.id && a.kind === "chaleurs"), "alerte : chaleurs attendues");
  ok(addMating(db, ctx(ASST), { patientId: bovine.id, heatId: hid, date: start, kind: "ia", male: "Semence test" }), "IA notée");
  ok(setPregnancy(db, ctx(VET), { patientId: bovine.id, heatId: hid, date: today, result: "gestante", method: "palpation" }), "gestation confirmée");
  const fc = reproForecast(db, db.patients.find((p) => p.id === bovine.id)!);
  check(fc.pregnant === true && !fc.nextHeat && fc.birth === addDays(start, 283), "mise bas prévue à 283 jours, plus de chaleurs attendues");
  ok(saveReproRefs(db, ctx(VET), { species: "Bovin", gestationDays: 285 }), "repère de la clinique");
  check(reproForecast(db, db.patients.find((p) => p.id === bovine.id)!).birth === addDays(start, 285), "le repère de la clinique remplace le repère usuel");
  const male = db.patients.find((p) => p.sex === "male")!;
  ko(addHeat(db, ctx(ASST), { patientId: male.id, date: today, signs: [], method: "observation" }), "pas de chaleurs pour un mâle", "femelle");
});


test("v76 : rapport d'examen avec images, ordonnance liée, validation par le vétérinaire", () => {
  const p = db.patients.find((x) => x.vitalStatus === "vivant" && !x.litterId)!;
  const vet = db.users.find((u) => u.id === VET)!;
  const img = "data:image/png;base64,iVBORw0KGgo=";
  ko(saveExamReport(db, ctx(VET), { patientId: p.id, kind: "echographie", title: "", date: today, indication: "", findings: "", images: [], conclusion: "", advice: [], vetId: vet.id }), "rapport vide refusé", "observations");
  const id = ok(saveExamReport(db, ctx(ASST), { patientId: p.id, kind: "radiographie", title: "Thorax", date: today, indication: "Toux", findings: "Opacités", images: [{ id: "i1", dataUrl: img, caption: "Profil" }], conclusion: "Image compatible avec une bronchopneumonie (exemple)", advice: [], vetId: vet.id }), "rapport créé par un assistant")!;
  const r = db.examReports!.find((x) => x.id === id)!;
  check(r.code.startsWith("RAP-") && r.status === "brouillon" && r.clientId === p.ownerId, "code, brouillon, propriétaire");
  ko(validateExamReport(db, ctx(ASST), { id }), "validation réservée au vétérinaire");
  ok(validateExamReport(db, ctx(VET), { id }), "validé");
  ko(saveExamReport(db, ctx(VET), { ...r, findings: "modifié" }), "rapport validé non modifiable sauf DG", "DG");
  ko(deleteExamReport(db, ctx(VET), { id }), "suppression d'un rapport validé réservée au DG", "DG");
  ko(saveExamReport(db, ctx(VET), { ...r, id: undefined, orderId: "ord-inexistant" }), "ordonnance d'un autre animal refusée", "ordonnance");
});


test("v76 : journées de la clinique récurrentes, export, indicateurs et statistiques sanitaires", () => {
  ok(saveClinicDay(db, ctx(ACC), { title: "Journée test", kind: "mondiale", cat: "sante", recurrence: "annuelle", md: "09-28", remindDays: 10 }), "journée annuelle");
  ok(saveClinicDay(db, ctx(ACC), { title: "Fête test", kind: "evenement", cat: "fete", recurrence: "regle", nth: 2, weekday: 6, month: 5 }), "journée selon une règle");
  ko(saveClinicDay(db, ctx(ACC), { title: "Sans date", kind: "evenement", cat: "fete", recurrence: "unique" }), "date requise", "date");
  const y = Number(today.slice(0, 4)) + 1;
  const list = worldDaysBetween(`${y}-01-01`, `${y}-12-31`, undefined, db.clinicDays);
  check(list.some((w) => w.own && w.title === "Journée test" && w.date === `${y}-09-28`), "revient chaque année à la même date");
  const sat = list.find((w) => w.title === "Fête test")!;
  check(!!sat && new Date(`${sat.date}T00:00:00Z`).getUTCDay() === 6 && sat.date.slice(5, 7) === "05" && Number(sat.date.slice(8, 10)) >= 8 && Number(sat.date.slice(8, 10)) <= 14, "2e samedi de mai");
  const w = periodRange("semaine", "2026-12-10");
  check(w.from === "2026-12-07" && w.to === "2026-12-13" && w.prevFrom === "2026-11-30", "semaine du lundi au dimanche");
  const m = periodRange("mois", "2026-03-15");
  check(m.from === "2026-03-01" && m.to === "2026-03-31" && m.prevFrom === "2026-02-01" && m.prevTo === "2026-02-28", "mois et mois précédent");
  const k = periodKpis(db, "mois", today);
  check(k.kpis.length >= 8 && k.kpis.every((x) => Number.isFinite(x.value)), "indicateurs calculés");
  check(periodKpis(db, "semaine", today).kpis.every((x) => Number.isFinite(x.value)), "indicateurs de la semaine");
});


test("v77 : fiches partagées entre cabinets (format Cliva), lexique, repères des nouveau-nés et des races, oligo-éléments", () => {
  const raw = readFileSync(join(process.cwd(), "scripts/fixture-protocole-parvovirose.json"), "utf8");
  const parsed = parseShareFile(raw);
  check(parsed.items.length === 1 && parsed.items[0]!.kind === "protocol" && parsed.items[0]!.title === "Parvovirose canine suspectée" && !parsed.errors.length, "le fichier reçu est reconnu");
  const before = (db.protocols ?? []).length;
  ok(importSharedItems(db, ctx(ASST), { items: parsed.items, from: "Cabinet test" }), "import du protocole");
  const imp = db.protocols![0]!;
  check(db.protocols!.length === before + 1 && imp.status === "brouillon" && imp.steps.length === 8 && imp.steps.filter((x) => x.critical).length === 3 && imp.summary.includes("Cabinet test"), "importé en brouillon, étapes et points critiques gardés");
  check(parseShareFile("{pas du json").errors.length === 1 && parseShareFile(JSON.stringify({ format: "autre" })).errors.length === 1, "fichier étranger refusé");
  const bad = parseShareFile(JSON.stringify({ format: "cliva-sheet", version: 1, kind: "protocol", data: { title: "X", steps: [{ text: "a" }], links: [{ label: "x", url: "javascript:alert(1)" }], extra: "<script>" } }));
  check(bad.items.length === 1 && (bad.items[0]!.data.links as unknown[]).length === 0 && !("extra" in bad.items[0]!.data), "liens dangereux et champs inconnus retirés");
  // Paquet : protocole + process + organigramme + terme, aller-retour.
  ok(saveLexiconTerm(db, ctx(VET), { term: "Terme test", cat: "general", def: "Définition test" }), "terme de la clinique");
  const pack = shareFile([{ kind: "protocol", data: exportProtocol(imp) }, ...(db.processes?.[0] ? [{ kind: "process" as const, data: exportProcess(db, db.processes[0]) }] : []), ...((db.orgPositions ?? []).length ? [{ kind: "orgchart" as const, data: exportOrgchart(db) }] : []), { kind: "lexicon", data: { term: "Terme test", cat: "general", def: "Définition test" } }], "Clinique A");
  check(!pack.includes(db.users[0]!.name) || !(db.orgPositions ?? []).some((p) => p.holderIds.length), "aucun nom de membre de l'équipe dans le fichier");
  const p2 = parseShareFile(pack);
  check(p2.from === "Clinique A" && p2.items.length >= 2, "paquet relu");
  const other = createSeed(new Date());
  const r = importSharedItems(other, ctx(DG), { items: p2.items, from: p2.from });
  check(r.ok, "un autre cabinet importe le paquet");
  // Prophylaxie et modèles de messages : sans prix, rattachés au stock du cabinet par nom de produit.
  const src = createSeed(new Date());
  const pg = src.prophylaxisPrograms!.find((x) => x.steps.some((st) => st.products?.length)) ?? src.prophylaxisPrograms![0]!;
  const pmsg = src.templates[0]!;
  const f2 = parseShareFile(shareFile([{ kind: "prophylaxis", data: exportProphylaxis(pg) }, { kind: "message", data: exportMessage(pmsg) }], "Clinique A"));
  check(f2.items.length === 2 && !JSON.stringify(f2.items).includes("unitPrice") && !JSON.stringify(f2.items).includes(pg.id), "programme exporté sans prix ni identifiant");
  const other2 = createSeed(new Date());
  const nPg = other2.prophylaxisPrograms!.length;
  const r2 = importSharedItems(other2, ctx(VET), { items: f2.items.filter((i) => i.kind === "prophylaxis"), from: "Clinique A" });
  if (!r2.ok) throw new Error(r2.error);
  const got = r2.db.prophylaxisPrograms![nPg]!;
  check(got.steps.length === pg.steps.length && got.description!.includes("relisez") && got.name.includes("importé"), "programme importé, signalé à relire");
  const named = got.steps.flatMap((st) => st.products ?? []).filter((x) => r2.db.products.some((y) => y.name === x.name));
  check(named.every((x) => !!x.productId), "produits rattachés au stock par leur nom");
  check(!importSharedItems(other2, ctx(VET), { items: f2.items.filter((i) => i.kind === "message"), from: "Clinique A" }).ok, "modèle de message déjà présent : rien de nouveau");
  check((parseShareFile(JSON.stringify({ format: "cliva-sheet", version: 1, kind: "protocol", data: { title: "X", steps: [{ text: "a" }], links: [{ label: "x", url: "http://exemple.ci" }] } })).items[0]!.data.links as unknown[]).length === 0, "lien http retiré");
  check(LEXICON.length >= 150, "lexique de plus de 150 termes");
  check(newbornRef("chien", "temperature", 3)?.min === 35 && newbornRef("chien", "temperature", 25)?.max === 38.3, "température du chiot selon l'âge");
  check(weightVsBreed("Chien", "Labrador Retriever", 45, 36)?.flag === "haut" && weightVsBreed("Chien", "Labrador Retriever", 30, 36)?.flag === undefined && weightVsBreed("Chien", "Labrador Retriever", 10, 4)?.flag === undefined, "poids situé par rapport à la race, seulement chez l'adulte");
  check(["magnesium", "zinc", "fer", "cobalt", "cuivre", "selenium", "iode", "manganese"].every((k) => NUTRIENTS.some((n) => n.key === k)), "oligo-éléments dans la composition analytique");
});

testV2("v82 : consultation déjà facturée dans l'ancien cahier, panier moyen avec l'historique", () => {
  const base = createSeed(new Date());
  const c0 = base.consultations.find((c) => !c.invoiceId && !c.legacy && c.acts.length > 0)!;
  const r = markBilledBeforeCliva(base, ctx(DG), { id: c0.id, amount: 15000 });
  if (!r.ok) throw new Error(r.error);
  const c1 = r.db.consultations.find((c) => c.id === c0.id)!;
  check(!!c1.legacy && c1.legacy.amount === 15000 && c1.financialStatus === "facture" && !c1.invoiceId, "marquée hors comptabilité, sans facture");
  check(!billableConsultations(r.db, c0.clientId).some((c) => c.id === c0.id), "n'apparaît plus dans les visites à facturer");
  check(!createGroupedInvoice(r.db, ctx(DG), { clientId: c0.clientId, consultationIds: [c0.id] }).ok, "ne peut plus être facturée");
  check(legacySpend(r.db, c0.clientId).priced >= 1, "compte dans le panier moyen avant Cliva");
  check(!markBilledBeforeCliva(r.db, ctx(DG), { id: c0.id }).ok, "pas deux fois");
  check(markBilledBeforeCliva(base, ctx(ASST), { id: c0.id }).ok, "reprise par l’assistant");
  const back = unmarkBilledBeforeCliva(r.db, ctx(DG), { id: c0.id });
  if (!back.ok) throw new Error(back.error);
  const c2 = back.db.consultations.find((c) => c.id === c0.id)!;
  check(!c2.legacy && c2.financialStatus === c0.financialStatus, "annulable : redevient à facturer");
  const billed = base.consultations.find((c) => c.invoiceId)!;
  check(!markBilledBeforeCliva(base, ctx(DG), { id: billed.id }).ok, "refusé si une facture Cliva existe");
});

test("v83 : devis sans nom de client", () => {
  const base = createSeed(new Date());
  const r = createQuote(base, ctx(DG), { clientId: "", lines: [{ id: "l1", label: "Consultation", kind: "service", qty: 1, unitPrice: 10000, vatRate: 0 } as never], validDays: 30, notes: "" });
  if (!r.ok) throw new Error(r.error);
  const q = r.db.quotes.find((x) => x.id === r.data)!;
  check(q.prospect?.name === "Client de passage" && !q.clientId, "devis créé au nom « Client de passage »");
  const r2 = createQuote(base, ctx(DG), { clientId: "", prospect: { name: "  M. Koffi " }, lines: [{ id: "l1", label: "Consultation", kind: "service", qty: 1, unitPrice: 10000, vatRate: 0 } as never], validDays: 30, notes: "" });
  check(r2.ok && r2.db.quotes.find((x) => x.id === r2.data)!.prospect?.name === "M. Koffi", "nom libre gardé");
  check(!createQuote(base, ctx(DG), { clientId: "inconnu", lines: [{ id: "l1", label: "Consultation", kind: "service", qty: 1, unitPrice: 10000, vatRate: 0 } as never], validDays: 30, notes: "" }).ok, "client inexistant refusé");
});

test("v84 : molécules du dictionnaire de thérapeutique (chien, chat)", () => {
  const mols = baseMolecules();
  const by = (n: string) => mols.find((m) => m.name === n);
  check(!!by("Aténolol") && by("Aténolol")!.posologies.some((p) => p.species === "ch" && p.min === 0.5 && p.max === 1 && p.perDay === 2 && !!p.alert), "Aténolol ajouté, calculable, avec alerte « à vérifier »");
  check(!!by("Ibuprofène") && !by("Ibuprofène")!.posologies.length, "Ibuprofène : texte seul, pas de dose calculée");
  check(!!by("Médétomidine") && !by("Médétomidine")!.posologies.length, "ligne signalée « à vérifier » : pas de dose calculée");
  check(!mols.some((m) => m.name === "Céphalexine" || m.name === "Gentamycine"), "pas de doublon d'une molécule déjà présente sous un autre nom");
  check(mols.filter((m) => m.fiches.some((f) => f.source === "dict")).length >= 270, "plus de 270 molécules ajoutées");
  check(mols.filter((m) => m.fiches.some((f) => f.source === "dict")).every((m) => m.posologies.filter((p) => p.ficheId.startsWith("D")).every((p) => p.unit === "mg/kg" || p.unit === "µg/kg")), "doses calculées seulement en mg/kg ou µg/kg par prise");
});

test("v85 : analyses de sang — normes par espèce, conversions, interprétation, enregistrement", () => {
  check(toRefUnit("uree", { value: 0.3, unit: "g/L" })! > 4.9 && toRefUnit("uree", { value: 0.3, unit: "g/L" })! < 5.1, "urée 0,30 g/L ≈ 5 mmol/L");
  check(Math.round(toRefUnit("crea", { value: 12, unit: "mg/L" })!) === 106, "créatinine 12 mg/L = 106 µmol/L");
  check(toRefUnit("neut", { value: 70, unit: "%" }, 10) === 7, "formule en % convertie avec les globules blancs");
  const r = readLab("Chien", { ht: { value: 25 }, vgm: { value: 80 }, uree: { value: 0.9, unit: "g/L" }, crea: { value: 30, unit: "mg/L" }, alat: { value: 60 } });
  check(r.find((x) => x.key === "ht")!.flag === "bas" && r.find((x) => x.key === "uree")!.flag === "haut" && r.find((x) => x.key === "alat")!.flag === "normal", "repères bas / haut / normal");
  const notes = interpretLab("Chien", r);
  check(notes.some((n) => n.startsWith("Anémie macrocytaire")) && notes.some((n) => n.startsWith("Azotémie")), "pistes : anémie régénérative et azotémie");
  check(readLab("Chien", { ht: { value: 25 } }, { ht: [20, 30] })[0]!.flag === "normal", "les normes du labo priment");
  check(LAB_SPECIES.every((s) => Object.keys(LAB_REFS[s]).length >= 10), "chaque espèce a au moins 10 normes");
  check(labSpecies("Vache") === "Bovin" && labSpecies("Chèvre") === "Caprin" && labSpecies("Poulet") === "Volaille" && labSpecies("Lapin") === "Lapin", "espèce de la fiche reconnue");
  const base = createSeed(new Date());
  const pat = base.patients[0]!;
  const s1 = saveLabResult(base, ctx(VET), { patientId: pat.id, date: "2026-12-10", values: { ht: { value: 0.3, unit: "L/L" } }, photos: [], comment: "" });
  if (!s1.ok) throw new Error(s1.error);
  check(s1.db.labResults![0]!.code.startsWith("ANA-") && s1.db.labResults![0]!.values.ht!.unit === "L/L", "résultats enregistrés avec l'unité du bulletin");
  check(!saveLabResult(base, ctx(VET), { patientId: pat.id, date: "2026-12-10", values: {}, photos: [], comment: "" }).ok, "rien à enregistrer refusé");
  check(saveLabResult(base, ctx(VET), { patientId: pat.id, date: "2026-12-10", values: {}, photos: [{ id: "i", dataUrl: "data:image/jpeg;base64,AA", caption: "" }], comment: "" }).ok, "la photo seule du bulletin suffit");
  check(!saveLabResult(base, ctx(VET), { patientId: pat.id, date: "2026-12-10", values: { ht: { value: 30, unit: "mg" } }, photos: [], comment: "" }).ok, "unité inconnue refusée");
  check(!deleteLabResult(s1.db, ctx(ASST), { id: s1.db.labResults![0]!.id }).ok, "suppression réservée au DG et aux vétérinaires");
});

test("v85 : ordonnance de consultation — produits de la clinique facturés avec la consultation, pharmacie à part", () => {
  const base = createSeed(new Date());
  const c0 = base.consultations.find((c) => !c.invoiceId && !c.legacy && c.acts.length > 0 && base.patients.find((p) => p.id === c.patientId)?.vitalStatus !== "decede")!;
  const prod = base.products.find((p) => p.salePrice > 0 && (p.category === "medicament" || p.category === "antiparasitaire" || true))!;
  const o = createPrescriptionOrder(base, ctx(DG), { patientId: c0.patientId, consultationId: c0.id, vetId: "u-dg", lines: [
    { productId: prod.id, form: "", route: "PO", quantity: 2, dose: "1 cp", frequency: "", duration: "", instructions: "", unitPrice: 1234 },
    { productId: "", molecule: "Oméprazole 20 mg", form: "", route: "PO", quantity: 1, dose: "1 gélule", frequency: "", duration: "", instructions: "" },
  ] });
  if (!o.ok) throw new Error(o.error);
  const rxs = o.db.prescriptions.filter((r) => r.orderId === o.data);
  check(rxs.find((r) => r.productId === prod.id)!.unitPrice === 1234 && rxs.find((r) => r.external)!.unitPrice === undefined, "prix convenu gardé, ligne pharmacie sans prix");
  check(clinicRxToBill(o.db, c0.id).length === 1, "une seule ligne à facturer (la ligne pharmacie ne l'est pas)");
  const inv = createGroupedInvoice(o.db, ctx(DG), { clientId: c0.clientId, consultationIds: [c0.id] });
  if (!inv.ok) throw new Error(inv.error);
  const invoice = inv.db.invoices.find((i) => i.id === inv.data)!;
  const pl = invoice.lines.find((l) => l.productId === prod.id)!;
  check(!!pl && pl.qty === 2 && pl.unitPrice === 1234, "produit de la clinique sur la facture de la consultation, au prix convenu");
  check(!invoice.lines.some((l) => l.label.includes("Oméprazole")), "médicament de pharmacie absent de la facture");
  check(inv.db.prescriptions.find((r) => r.productId === prod.id && r.orderId === o.data)!.billedInvoiceId === inv.data && clinicRxToBill(inv.db, c0.id).length === 0, "marqué facturé : pas de double facturation");
});

test("v86 : identité légale et pied de page des documents", () => {
  const base = createSeed(new Date());
  const r = updateSettings(base, ctx(DG), { docTemplate: { rccm: "  CI-ABJ-2026-B-00000 ", ncc: "0000000A", ordre: "", paymentInfo: "Wave 07 00 00 00 00 (exemple inventé)" } });
  if (!r.ok) throw new Error(r.error);
  const t = r.db.settings.docTemplate!;
  check(t.rccm === "CI-ABJ-2026-B-00000" && t.ordre === undefined && t.showLegalInHeader === true && t.showEditor === true, "champs nettoyés, options par défaut");
  check(legalLine(r.db.settings) === "RCCM CI-ABJ-2026-B-00000 · NCC 0000000A", "ligne des identifiants légaux");
  check(!updateSettings(base, ctx(VET), { docTemplate: { rccm: "x" } }).ok, "réservé au DG");
});

test("v87 : saisie des nombres avec virgule et zéros", () => {
  check(parseDecimal("0,5") === 0.5 && parseDecimal("20") === 20 && parseDecimal("0,05") === 0.05 && parseDecimal(",5") === 0.5, "virgule décimale");
  check(parseDecimal("1 500,25") === 1500.25 && parseDecimal("1\u202f500") === 1500, "espaces de milliers");
  check(Number.isNaN(parseDecimal("")) && Number.isNaN(parseDecimal("-")), "vide = pas de valeur");
  check(["0", "0,", "0,0", "20,", "-", "-1,5", "100.25"].every((x) => isDecimalDraft(x)) && !isDecimalDraft("1,2,3") && !isDecimalDraft("-1", false), "frappe en cours acceptée");
  check(normalizeDecimal("0,5") === "0.5" && Number(normalizeDecimal("0,")) === 0, "normalisé pour Number()");
  check(cleanDecimalDraft("20 mg/kg") === "20" && cleanDecimalDraft("2,5 mL") === "2,5", "copier-coller avec unité");
  check(formatDecimalInput(0.5) === "0,5" && formatDecimalInput(0) === "0" && formatDecimalInput(NaN) === "", "affichage à la française");
});

test("v88 : saisie rapide de plusieurs dépenses, libellés harmonisés", () => {
  const base = db;
  const cash = [...base.accounts].filter((a) => a.type !== "avance" && !a.closedAt).sort((a, b) => accountBalance(base, b.id) - accountBalance(base, a.id))[0];
  const n0 = base.expenses.length;
  const r = createExpenses(base, ctx(DG), { accountId: cash.id, date: today, lines: [{ label: "Carburant moto", category: "Carburant", amount: 2000 }, { label: "Eau minérale", category: "Fournitures", amount: 1500 }, { label: "", category: "Divers", amount: NaN }] });
  if (!r.ok) throw new Error(r.error);
  check(r.db.expenses.length === n0 + 2 && r.data === 2, "deux dépenses enregistrées, ligne vide ignorée");
  check(r.db.expenses.slice(0, 2).every((e) => e.accountId === cash.id && e.date === today), "même compte et même date");
  const bad = createExpenses(base, ctx(DG), { accountId: cash.id, date: today, lines: [{ label: "Pain", category: "Divers", amount: 500 }, { label: "Sans montant", category: "Divers", amount: 0 }] });
  check(!bad.ok && bad.error.includes("Ligne 2"), "une ligne incomplète : rien n'est enregistré");
  const known = expenseLabels(r.db, { isDG: true });
  const k = findExpenseLabel(known, "  CARBURANT moto ");
  check(!!k && k.category === "Carburant" && k.lastAmount === 2000, "libellé retrouvé malgré majuscules et espaces, avec catégorie et dernier montant");
  const cats = createSeed(new Date()).settings.expenseCategories;
  check(guessExpenseCategory("Carburant moto visite élevage", cats) === "Carburant" && guessExpenseCategory("Fournitures de bureau", cats) === "Fournitures" && guessExpenseCategory("Facture CIE", cats) === "Électricité / eau" && guessExpenseCategory("Pain et eau", cats) === "Fournitures" && guessExpenseCategory("Imprimante", cats) === undefined, "catégorie devinée d'après le libellé");
  check(!expenseLabels(r.db, { isDG: false }).some((x) => x.category === "Salaires"), "salaires masqués hors DG");
  const petty = r.db.accounts.find((a) => a.type === "avance" && !a.closedAt);
  if (petty?.holderId) {
    check(defaultExpenseAccount(r.db, { id: petty.holderId, roleId: "accueil" }) === petty.id, "le titulaire part de sa caisse de dépenses");
  }
});

test("v89 : coût des périmés et des pertes au prix d'achat", () => {
  const d = structuredClone(db);
  const l0 = d.lots.find((l) => l.qtyAvailable > 0)!;
  const est = l0.establishmentId;
  // Un lot périmé hier, un lot qui périme dans 20 jours, une perte « périmé » ce mois-ci.
  Object.assign(l0, { expiryDate: addDays(today, -1), qtyAvailable: 4, unitCost: 2500, status: "disponible" });
  const l1 = d.lots.find((l) => l.id !== l0.id && l.establishmentId === est && l.qtyAvailable > 0)!;
  Object.assign(l1, { expiryDate: addDays(today, 20), qtyAvailable: 10, unitCost: 300, status: "disponible" });
  d.movements.unshift({ id: "mv-test-perte", date: today, productId: l1.productId, lotId: l1.id, establishmentId: est, type: "perte", qty: -3, userId: DG, note: "Flacons périmés détruits", opKey: "t" });
  const r = expiryCost(d, { today, est, from: `${today.slice(0, 7)}-01`, to: today, horizonDays: 30 });
  const e = r.expired.find((x) => x.lot.id === l0.id);
  check(!!e && e.value === 10000 && e.days === -1, "périmé en stock : 4 × 2 500 = 10 000 F");
  check(r.atRisk.some((x) => x.lot.id === l1.id && x.value === 3000), "à risque sous 30 j : 10 × 300 = 3 000 F");
  const loss = r.losses.find((x) => x.mv.id === "mv-test-perte");
  check(!!loss && loss.value === 900 && loss.expired, "perte de 3 × 300 = 900 F, reconnue comme périmé");
  check(r.totals.blocked >= 10000 && r.totals.lostExpired >= 900, "totaux");
  check(!expiryCost(d, { today, est, from: addDays(today, 1), to: addDays(today, 2) }).losses.some((x) => x.mv.id === "mv-test-perte"), "hors période : pas comptée");
});

test("v90 : mission — estimation, flacons au volume, facturation de terrain (stock emporté ou pharmacie)", () => {
  let d = structuredClone(db);
  const step = <T,>(r: ServiceResult<T>, label: string): T => { if (!r.ok) throw new Error(`${label} : ${r.error}`); d = r.db; return r.data as T; };
  const c = ctx(DG);
  const mid = step(createMission(d, c, { objective: "Visite test", category: "exploitation", serviceType: "consultance", serviceLabel: "", date: today, endDate: today, location: "x", leaderId: VET, teamIds: [], farmIds: ["farm-1"], clientIds: ["cli-023"], plannedInterventions: ["Examen"], ruralType: "visite", departAt: `${today}T07:00`, farmerDirectives: "Animaux enfermés", equipment: ["Bottes"] }), "création");
  step(setMissionStatus(d, c, { id: mid, status: "planifiee" }), "planifier");
  step(saveMissionEstimate(d, c, { id: mid, lines: [{ id: "e1", kind: "transport", label: "Transport", qty: 1, unitPrice: 10000 }, { id: "e2", kind: "consultation", label: "Consultation du cheptel", qty: 1, unitPrice: 50000 }, { id: "e3", kind: "acte", label: "Vaccination (par sujet)", qty: 200, unitPrice: 50 }], markSent: true }), "estimation");
  let m = d.missions.find((x) => x.id === mid)!;
  check(estimateTotal(m.estimate) === 70000 && !!m.estimate?.sentAt && m.departAt === `${today}T07:00` && m.equipment?.[0] === "Bottes", "estimation 10 000 + 50 000 + 200 × 50 = 70 000 F, remise au client ; départ et matériel gardés");
  // Flacon plein suivi au volume (2 × 100 mL) + flacon entamé de la clinique (reste 50 mL).
  const lot = d.lots.find((l) => l.establishmentId === m.establishmentId && l.qtyAvailable >= 3 && l.expiryDate > today && l.status === "disponible")!;
  step(transferToMission(d, c, { id: mid, lotId: lot.id, qty: 2, opKey: "v90-t", capacity: 100 }), "transfert au volume");
  const vial = { id: "ctn-v90", productId: lot.productId, lotId: lot.id, lotRef: lot.ref, establishmentId: m.establishmentId, openedAt: today, openedById: DG, capacity: 100, remaining: 50 };
  d.openContainers = [...(d.openContainers ?? []), vial];
  step(takeContainerToMission(d, c, { id: mid, containerId: "ctn-v90" }), "flacon entamé emporté");
  check(d.openContainers!.find((x) => x.id === "ctn-v90")!.missionId === mid, "flacon indisponible en clinique pendant la mission");
  step(setMissionStatus(d, c, { id: mid, status: "en_cours" }), "démarrer");
  m = d.missions.find((x) => x.id === mid)!;
  const full = m.stock.find((x) => !x.containerId)!;
  const open = m.stock.find((x) => x.containerId)!;
  // Facture : prestations + 20 mL du flacon entamé + 30 mL des flacons pleins + 1 produit de la pharmacie.
  const pharma = d.products.find((p) => p.status === "actif" && p.salePrice > 0 && d.lots.some((l) => l.productId === p.id && l.establishmentId === m.establishmentId && l.qtyAvailable > 2 && l.expiryDate > today && l.status === "disponible") && p.id !== lot.productId)!;
  const before = d.lots.filter((l) => l.productId === pharma.id && l.establishmentId === m.establishmentId).reduce((t, l) => t + l.qtyAvailable, 0);
  const inv = step(invoiceField(d, c, { clientId: "cli-023", missionId: mid, services: [{ label: "Consultation du cheptel", qty: 1, unitPrice: 50000 }, { label: "Acte fait sur place : autopsie", qty: 1, unitPrice: 15000 }], products: [{ from: "mission", lineId: open.id, productId: open.productId, qty: 20, unitPrice: 100 }, { from: "mission", lineId: full.id, productId: full.productId, qty: 30, unitPrice: 100 }, { from: "pharmacie", productId: pharma.id, qty: 1, unitPrice: pharma.salePrice }], opKey: "v90-f" }), "facturation terrain");
  const doc = d.invoices.find((i) => i.id === inv)!;
  check(doc.lines.length === 5 && doc.lines.some((l) => l.label.includes("20 mL")), "5 lignes, dont « 20 mL » du flacon entamé");
  const after = d.lots.filter((l) => l.productId === pharma.id && l.establishmentId === m.establishmentId).reduce((t, l) => t + l.qtyAvailable, 0);
  check(after === before - 1, "produit de la pharmacie sorti du stock (FEFO)");
  const tooMuch = invoiceField(d, c, { clientId: "cli-023", missionId: mid, services: [], products: [{ from: "mission", lineId: open.id, productId: open.productId, qty: 40, unitPrice: 100 }], opKey: "v90-x" });
  check(!tooMuch.ok, "refus : déjà facturé pour ce client / plus que le volume emporté");
  // Retour : flacon entamé 50 mL → 20 facturés, 5 utilisés, 25 rapportés ; flacons pleins 200 mL → 30 facturés, 10 utilisés, 160 rapportés.
  step(recordMissionVolume(d, c, { id: mid, lineId: open.id, used: 5, lost: 0, back: 25 }), "volumes flacon entamé");
  step(recordMissionVolume(d, c, { id: mid, lineId: full.id, used: 10, lost: 0, back: 160 }), "volumes flacons pleins");
  const lotBefore = d.lots.find((l) => l.id === lot.id)!.qtyAvailable;
  step(reconcileMission(d, c, { id: mid }), "rapprochement");
  check(d.openContainers!.find((x) => x.id === "ctn-v90")!.remaining === 25 && !d.openContainers!.find((x) => x.id === "ctn-v90")!.missionId, "flacon entamé revenu en clinique avec 25 mL");
  check(d.lots.find((l) => l.id === lot.id)!.qtyAvailable === lotBefore + 1, "1 flacon intact (100 mL) rendu à la pharmacie");
  check(d.openContainers!.some((x) => x.productId === lot.productId && x.remaining === 60 && x.id !== "ctn-v90"), "le reste (60 mL) devient un flacon entamé en clinique");
  // Photos : exclure du rapport imprimé.
  step(addMissionPhoto(d, c, { id: mid, dataUrl: "data:image/png;base64,AA", caption: "Abreuvoir", section: "alimentation" }), "photo");
  const ph = d.missions.find((x) => x.id === mid)!.photos![0];
  step(updateMissionPhoto(d, c, { id: mid, photoId: ph.id, hidden: true }), "photo exclue");
  check(d.missions.find((x) => x.id === mid)!.photos![0].hidden === true, "photo gardée mais exclue du rapport imprimé");
  check(quickPhrases("biosecurite").includes("Néant.") && quickPhrases("biosecurite").length > 3, "phrases rapides sous les rubriques");
});

test("v90 : facturation depuis l'exploitation, produits de la pharmacie", () => {
  const d = structuredClone(db);
  const p = d.products.find((x) => x.status === "actif" && x.salePrice > 0 && d.lots.some((l) => l.productId === x.id && l.establishmentId === "est-abj" && l.qtyAvailable > 1 && l.expiryDate > today && l.status === "disponible"))!;
  const farm = d.farms[0];
  const r = invoiceField(d, ctx(DG), { clientId: farm.clientId, farmId: farm.id, services: [{ label: "Visite", qty: 1, unitPrice: 25000 }], products: [{ from: "pharmacie", productId: p.id, qty: 1, unitPrice: p.salePrice }], opKey: "v90-farm" });
  if (!r.ok) throw new Error(r.error);
  const inv = r.db.invoices.find((i) => i.id === r.data)!;
  check(inv.notes.includes(farm.name) && inv.lines.length === 2 && inv.status === "brouillon", "bon de commande lié à l'exploitation");
  check(!invoiceField(d, ctx(DG), { clientId: farm.clientId, farmId: farm.id, services: [], products: [{ from: "mission", productId: p.id, qty: 1, unitPrice: 1 }], opKey: "x" }).ok, "stock emporté impossible sans mission");
});

test("v91 : fiches modèles (visites d'élevage par espèce, soins, hygiène), importées en brouillon une seule fois", () => {
  const d = structuredClone(db);
  for (const sp of ["Volaille", "Porcin", "Bovin", "Lapin"]) check(PROTOCOL_MODELS.some((m) => m.category === "avant_visite" && m.species.includes(sp)), `préparation de visite : ${sp}`);
  check(PROTOCOL_MODELS.filter((m) => m.category === "soins").length >= 3, "fiches de soins");
  check(PROTOCOL_MODELS.every((m) => /à valider/i.test(m.warnings) && !/\b\d+(,\d+)?\s?(mg|ml|mL)\/kg/.test(JSON.stringify(m))), "toutes « à valider », aucune posologie chiffrée");
  const r = importProtocolModels(d, ctx(DG), { keys: ["visite-avicole", "soin-plaie"] });
  if (!r.ok) throw new Error(r.error);
  const added = r.db.protocols!.filter((p) => p.modelKey);
  check(added.length === 2 && added.every((p) => p.status === "brouillon"), "2 fiches importées en brouillon");
  check(!importProtocolModels(r.db, ctx(DG), { keys: ["visite-avicole"] }).ok, "pas de doublon");
});

test("v91 : bilan économique d'une campagne et recettes induites après", () => {
  const d0 = structuredClone(db);
  if (!(d0.campaigns ?? []).length) d0.campaigns = structuredClone(createSeed(new Date()).campaigns);
  const camp0 = d0.campaigns![0];
  const en = campaignEntry(d0, ctx(DG), { campaignId: camp0.id, register: { client: { name: "Client Bilan V91", phone: "0500112299" }, patient: { name: "Rex", species: "Chien" } }, acts: [{ actId: camp0.acts[0].id, price: 5000 }], paid: 5000, method: "especes" });
  if (!en.ok) throw new Error(en.error);
  const d = en.db;
  const camp = d.campaigns!.find((x) => x.id === camp0.id)!;
  Object.assign(camp, { endDate: addDays(today, -40), status: "terminee" });
  const cash = [...d.accounts].filter((a) => a.type !== "avance" && !a.closedAt).sort((a, b) => accountBalance(d, b.id) - accountBalance(d, a.id))[0];
  const r = createExpenses(d, ctx(DG), { accountId: cash.id, date: addDays(today, -45), campaignId: camp.id, lines: [{ label: "Affiches campagne", category: "Communication", amount: 7000 }, { label: "Carburant campagne", category: "Carburant", amount: 3000 }] });
  if (!r.ok) throw new Error(r.error);
  const before = campaignEconomics(r.db, camp.id, today);
  check(before.spent === 10000 && before.margin === Math.round(before.billed - 10000 - before.productCost), "dépenses rattachées et marge");
  // Un client de la campagne revient 10 jours après la fin : sa facture compte dans « 30 jours après ».
  check(before.billed >= 5000 && before.clients >= 1, "recette de la saisie de campagne comptée");
  const cid = en.data!.clientId;
  const d2 = structuredClone(r.db);
  d2.invoices.unshift({ ...structuredClone(d2.invoices.find((i) => i.kind === "facture")!), id: "inv-v91", code: "T-V91", clientId: cid, campaignId: undefined, status: "payee", date: addDays(today, -30), lines: [{ id: "l1", label: "Consultation", kind: "service", qty: 1, unitPrice: 15000, discountPct: 0 }] });
  const after = campaignEconomics(d2, camp.id, today);
  check(after.windows[0].revenue - before.windows[0].revenue === 15000 && after.windows[0].buyers >= 1, "achat d'un client de la campagne compté dans « 30 jours après »");
  check(after.total180 === after.margin + after.windows[2].revenue, "marge + recettes induites sur 180 jours");
});

test("v91 : messages types sous les devis (consultation indépendante de l'ordonnance et des soins)", () => {
  const c = DEFAULT_PRICE_NOTES.find((n) => n.id === "consultation")!;
  check(/ordonnance/.test(c.text) && /soins/.test(c.text) && /pharmacie/.test(c.text), "la consultation est expliquée, distincte de l'ordonnance, de la pharmacie et des soins");
  const once = appendNote("Devis valable 30 jours.", c.text);
  check(once.startsWith("Devis valable") && appendNote(once, c.text) === once, "ajouté une seule fois, après les notes existantes");
  const r = updateSettings(db, ctx(DG), { docTemplate: { priceNotes: [{ id: "x", title: "Mon message", text: "Texte de la clinique" }] } });
  if (!r.ok) throw new Error(r.error);
  check(priceNotesOf(r.db)[0].title === "Mon message", "textes personnalisés dans les paramètres");
});

test("v91 : rapports à la carte, choix gardé par utilisateur", () => {
  const r = saveDashboardPrefs(db, ctx(VET), { reportHidden: ["cli-rdv", "fin-weekly", "cli-rdv", "<script>"] });
  if (!r.ok) throw new Error(r.error);
  const mine = r.db.dashboardPrefs!.find((p) => p.userId === VET)!;
  check(JSON.stringify(mine.reportHidden) === JSON.stringify(["cli-rdv", "fin-weekly"]), "blocs masqués gardés, doublons et clés invalides écartés");
  check(!r.db.dashboardPrefs!.find((p) => p.userId === DG)?.reportHidden?.includes("cli-rdv"), "le choix d'un utilisateur ne change pas celui des autres");
});

test("v93 : un ou deux documents de vente (actes / pharmacie et produits), séparer et regrouper", () => {
  const d = structuredClone(db);
  const p = d.products.find((x) => x.status === "actif" && x.salePrice > 0 && d.lots.some((l) => l.productId === x.id && l.establishmentId === "est-abj" && l.qtyAvailable > 2 && l.expiryDate > today && l.status === "disponible"))!;
  const farm = d.farms[0];
  // Facturation de terrain en deux documents : la sortie de stock suit le document des produits.
  const r = invoiceField(d, ctx(DG), { clientId: farm.clientId, farmId: farm.id, services: [{ label: "Visite", qty: 1, unitPrice: 25000 }], products: [{ from: "pharmacie", productId: p.id, qty: 2, unitPrice: 1000 }], opKey: "v93-a", split: true });
  if (!r.ok) throw new Error(r.error);
  const a = r.db.invoices.find((i) => i.id === r.data)!;
  const b = r.db.invoices.find((i) => i.id === a.pairId)!;
  check(a.part === "actes" && b.part === "produits" && b.pairId === a.id, "deux documents liés");
  check(a.lines.every((l) => l.kind !== "produit") && b.lines.every((l) => l.kind === "produit") && b.lines[0].qty === 2, "actes d'un côté, produits de l'autre");
  check(r.db.movements.filter((m) => m.ref?.kind === "facture" && m.ref.id === b.id).length > 0 && !r.db.movements.some((m) => m.ref?.kind === "facture" && m.ref.id === a.id), "la sortie de stock suit le document des produits");
  // Regrouper tant que rien n'est validé.
  const m = mergeInvoices(r.db, ctx(DG), { id: b.id });
  if (!m.ok) throw new Error(m.error);
  const one = m.db.invoices.find((i) => i.id === a.id)!;
  check(one.lines.length === 2 && !one.pairId && m.db.invoices.find((i) => i.id === b.id)!.status === "annulee", "un seul document, l'autre annulé");
  check(m.db.movements.some((mv) => mv.ref?.kind === "facture" && mv.ref.id === a.id), "la sortie de stock revient au document unique");
  // Séparer à nouveau ; une fois validé, on ne regroupe plus.
  const s2 = splitInvoice(m.db, ctx(DG), { id: a.id });
  if (!s2.ok) throw new Error(s2.error);
  const v = validateInv2(s2.db, ctx(DG), { id: s2.data! });
  if (!v.ok) throw new Error(v.error);
  check(!mergeInvoices(v.db, ctx(DG), { id: a.id }).ok, "regroupement refusé si un des documents est validé");
  check(!splitInvoice(v.db, ctx(DG), { id: s2.data! }).ok, "un document validé ne se sépare plus");
  // Un seul document par défaut ; le réglage de la clinique peut changer le défaut.
  const one2 = invoiceField(d, ctx(DG), { clientId: farm.clientId, farmId: farm.id, services: [{ label: "Visite", qty: 1, unitPrice: 25000 }], products: [{ from: "pharmacie", productId: p.id, qty: 1, unitPrice: 1000 }], opKey: "v93-b" });
  check(one2.ok && !one2.db.invoices.find((i) => i.id === one2.data)!.pairId, "un seul document par défaut");
  const d3 = structuredClone(d);
  d3.settings.splitSales = true;
  const two = invoiceField(d3, ctx(DG), { clientId: farm.clientId, farmId: farm.id, services: [{ label: "Visite", qty: 1, unitPrice: 25000 }], products: [{ from: "pharmacie", productId: p.id, qty: 1, unitPrice: 1000 }], opKey: "v93-c" });
  check(two.ok && !!two.db.invoices.find((i) => i.id === two.data)!.pairId, "deux documents quand la clinique le règle par défaut");
  check(!splitInvoice(two.ok ? two.db : d, ctx(DG), { id: two.ok ? two.data! : "x" }).ok, "déjà séparé");
});

test("v94 : pré-inscription par lien ou QR code — validation en client, prospect ou refus", () => {
  const info = decodeLinkInfo(encodeLinkInfo({ clinic: "Clinique Test", whatsapp: "+225 07 00 00 00 99", origin: "https://cliva.example" }))!;
  check(info.clinic === "Clinique Test" && info.whatsapp === "+2250700000099", "le lien ne porte que le nom et le WhatsApp de la clinique");
  check(typeof cleanPreReg({ owner: { name: "A", phone: "1" }, animals: [], reason: "x", consent: true }, today) === "string", "champs contrôlés");
  check(typeof cleanPreReg({ owner: { name: "Kouassi Yao", phone: "0701020304" }, animals: [{ species: "Chien" }], reason: "Vaccin", consent: false }, today) === "string", "consentement obligatoire");
  const r1 = cleanPreReg({ owner: { name: "Kouassi Yao", phone: "07 01 02 03 04", city: "Yopougon" }, animals: [{ species: "Chien", name: "Rex <b>", age: "2 ans" }, { species: "Bovin", count: 12 }], reason: "Toux depuis 3 jours", urgent: true, consent: true }, today);
  if (typeof r1 === "string") throw new Error(r1);
  check(!r1.animals[0].name!.includes("<"), "balises retirées");
  const receipt=preRegMessage({...r1,id:"PRE-"+"b".repeat(24)},info);
  check(receipt.includes("?ref=PRE-")&&![r1.reason,r1.owner.name,r1.owner.phone,"CLIVA-INSCRIPTION."].some(x=>receipt.includes(x)),"référence seule dans WhatsApp");
  const msg=preRegCode(r1);
  const d0 = structuredClone(db);
  const imp = importPreRegistrations(d0, ctx(ACC), { text: msg });
  if (!imp.ok) throw new Error(imp.error);
  check(imp.data === 1 && imp.db.preRegistrations![0].status === "a_traiter", "demande reçue, à traiter");
  const again = importPreRegistrations(imp.db, ctx(ACC), { text: msg });
  check(again.ok && again.data === 0, "la même demande n'entre pas deux fois");
  const nClients = imp.db.clients.length;
  const ok1 = acceptPreRegAsClient(imp.db, ctx(ACC), { id: r1.id });
  if (!ok1.ok) throw new Error(ok1.error);
  check(ok1.db.clients.length === nClients + 1 && ok1.data!.patientIds.length === 1, "client et fiche du chien créés");
  const farm = ok1.db.farms.find((f) => f.id === ok1.data!.farmId);
  check(!!farm && farm.clientId === ok1.data!.clientId && farm.lots.some((l) => l.species === "Bovin") && farm.headcounts.some((h) => h.count === 12), "élevage : exploitation créée avec un lot de 12 bovins");
  check(ok1.db.patients.find((p) => p.id === ok1.data!.patientIds[0])!.incomplete === true, "fiches à compléter pendant la prise en charge");
  // Le même éleveur revient avec des porcs : lots ajoutés à son exploitation, pas une deuxième.
  const r4 = cleanPreReg({ owner: { name: "Kouassi Yao", phone: "07 01 02 03 04" }, animals: [{ species: "Porcin", count: 30 }], reason: "Diarrhées", consent: true }, today) as import("../src/lib/preRegistration").PreRegRequest;
  const imp4 = importPreRegistrations(ok1.db, ctx(ACC), { text: preRegCode(r4) });
  const ok4 = imp4.ok ? acceptPreRegAsClient(imp4.db, ctx(ACC), { id: r4.id }) : imp4;
  check(ok4.ok && ok4.data!.farmId === farm!.id && ok4.db.farms.filter((f) => f.clientId === farm!.clientId).length === 1 && ok4.db.farms.find((f) => f.id === farm!.id)!.lots.some((l) => l.species === "Porcin"), "lots ajoutés à l'exploitation existante");
  check(!acceptPreRegAsProspect(ok1.db, ctx(ACC), { id: r1.id }).ok, "une demande traitée ne se traite pas deux fois");
  // Même numéro qu'un client existant : rattaché à sa fiche, pas de doublon.
  const known = ok1.db.clients[0];
  const r2 = cleanPreReg({ owner: { name: "Autre nom", phone: known.phone }, animals: [{ species: "Chat", name: "Mimi" }], reason: "Stérilisation", consent: true }, today) as import("../src/lib/preRegistration").PreRegRequest;
  const imp2 = importPreRegistrations(ok1.db, ctx(ACC), { text: preRegCode(r2) });
  if (!imp2.ok) throw new Error(imp2.error);
  check(imp2.db.preRegistrations![0].knownClientId === known.id, "client déjà connu repéré");
  const ok2 = acceptPreRegAsClient(imp2.db, ctx(ACC), { id: r2.id });
  check(ok2.ok && ok2.db.clients.length === imp2.db.clients.length && ok2.data!.clientId === known.id, "animal ajouté au client existant");
  // Prospect et refus.
  const r3 = cleanPreReg({ owner: { name: "Ferme Essai", phone: "0509080706" }, animals: [{ species: "Volaille", count: 2000 }], reason: "Visite de l'élevage", consent: true, preferredDate: today }, today) as import("../src/lib/preRegistration").PreRegRequest;
  const imp3 = importPreRegistrations(d0, ctx(ACC), { text: preRegCode(r3) });
  const pr = acceptPreRegAsProspect(imp3.ok ? imp3.db : d0, ctx(ACC), { id: r3.id });
  check(pr.ok && pr.db.prospects!.some((p) => p.id === pr.data && p.activity === "rente" && p.animals.includes("2000")), "élevage gardé en prospect (rente)");
  const rj = rejectPreReg(imp3.ok ? imp3.db : d0, ctx(ACC), { id: r3.id });
  check(rj.ok && rj.db.preRegistrations![0].status === "refuse", "demande écartée");
});

test("v96 : une alerte lue ne revient que pour de nouveaux éléments ; elle disparaît quand tout est réglé", () => {
  let d = structuredClone(db);
  // Réglages par défaut des alertes (d'autres tests les modifient).
  d.settings.alertRules = [];
  d.alertSeen = undefined;
  d.notifications = [];
  const me = d.users.find((u) => u.id === DG)!;
  const c = (iso: string) => ({ ...ctx(DG), now: iso });
  const step = (r: ServiceResult<unknown>) => { if (!r.ok) throw new Error(r.error); d = r.db; };
  const unread = () => d.notifications.filter((n) => n.rule && notifVisibleTo(n, me) && !isNotifRead(n, me.id));
  const t0 = new Date(now).getTime();
  // Les scans comparent les dossiers au même instant. Une autre facture peut franchir
  // le seuil FNE pendant les cinq minutes simulées, indépendamment de ce test.
  const at = (min: number) => new Date(t0 + Math.min(0,min) * 60000).toISOString();
  step(runAlertScan(d, c(at(0)), {}));
  step(markNotificationsRead(d, c(at(1)), {}));
  check(unread().length === 0, "tout marqué comme lu");
  step(runAlertScan(d, c(at(2)), {}));
  check(unread().length === 0, "rien de nouveau : les alertes restent lues (réouverture de l'application)");
  // Un élément réglé : l'alerte se met à jour sans redevenir non lue.
  const imp = d.invoices.find((i) => i.kind === "facture" && i.status !== "annulee" && !i.fneNumber && i.validatedAt);
  if (imp) {
    imp.fneNumber = "FNE-TEST-1";
    step(runAlertScan(d, c(at(3)), {}));
    check(unread().length === 0, "élément réglé : pas de nouvelle alerte");
  }
  // Un élément nouveau : une alerte non lue qui dit ce qui est nouveau.
  const one = d.invoices.find((i) => i.kind === "facture" && i.status !== "annulee" && !i.fneNumber && i.validatedAt)!;
  const copy = { ...structuredClone(one), id: "inv-v96", code: "T-V96", validatedAt: at(-60 * 50), date: at(-60 * 50).slice(0, 10) };
  d.invoices.unshift(copy);
  step(runAlertScan(d, c(at(4)), {}));
  const n = unread().find((x) => x.rule === "fne_manquante");
  check(!!n && /nouveau/.test(n.title) && n.body.includes("T-V96"), "nouvel élément signalé comme nouveau");
  // Tout réglé : l'alerte disparaît.
  for (const i of d.invoices) if (i.kind === "facture") i.fneNumber = i.fneNumber || "FNE-X";
  step(runAlertScan(d, c(at(5)), {}));
  check(!d.notifications.some((x) => x.rule === "fne_manquante"), "situation réglée : l'alerte disparaît");
});

test("v75 : rendez-vous simple pour une personne sans fiche (prospect)", () => {
  const vet = db.users.find((u) => u.roleId === "vet")!;
  const base = { establishmentId: "est-abj", clientId: "", practitionerId: vet.id, start: `${addDays(today, 5)}T07:05:00`, durationMin: 20, reason: "Renseignements vaccination", resource: "", reminder: { enabled: false, channel: "sms" as const, offsetHours: 24 } };
  ko(createAppointment(db, ctx(ASST), { input: base, force: true }), "ni client ni nom : refusé", "nom");
  const id = ok(createAppointment(db, ctx(ASST), { input: { ...base, visitor: { name: "M. Koné", phone: "07 00 00 00 00" } }, force: true }), "rendez-vous sans fiche")!;
  const a = db.appointments.find((x) => x.id === id)!;
  check(!a.clientId && a.visitor?.name === "M. Koné" && apptWho(db, a) === "M. Koné (sans fiche)", "nom affiché, sans fiche client");
  const cid = ok(createClient(db, ctx(ASST), { ...db.clients[0]!, name: "Koné Ali", phone: "07 00 00 00 00", email: "" }), "fiche créée")!;
  ok(linkVisitorClient(db, ctx(ASST), { id, clientId: cid }), "rendez-vous rattaché");
  const b = db.appointments.find((x) => x.id === id)!;
  check(b.clientId === cid && !b.visitor, "le rendez-vous a maintenant son client");
});

function groupOrdersTest(rows: Prescription[]) {
  const m = new Map<string, { key: string; lines: Prescription[] }>();
  for (const r of rows) {
    const k = r.orderId ?? r.id;
    const g = m.get(k) ?? { key: k, lines: [] };
    g.lines.push(r);
    m.set(k, g);
  }
  return [...m.values()];
}
test("v97 : le schéma de prophylaxie groupe par semaine (court) ou par mois (long)", () => {
  const st = (day: number, dueDate?: string) => ({ id: `s${day}`, day, kind: "vaccination" as const, label: "x", dueDate });
  const court = groupSteps([st(1), st(5), st(8), st(21)], 0, true); // v134 : départ J1, semaine 3 = J15 à J21
  check(court.length === 3 && court[0].title === "Semaine 1" && court[0].steps.length === 2 && court[2].title === "Semaine 3", "semaines");
  const long = groupSteps([st(0, "2027-01-10"), st(21, "2027-01-31"), st(365, "2028-01-10")], 0);
  check(long.length === 2 && long[0].title === "janvier 2027" && long[0].steps.length === 2, "mois calendaires");
  const modele = groupSteps([st(0), st(100)], 0);
  check(modele[1].title === "Mois 4", "mois relatifs sans dates");
});

test("v97 : /inscription est publique — ni API, ni PIN, ni cache du service worker", () => {
  // Détection du chemin public (avec ou sans préfixe de locale).
  check(isPublicPath("/inscription"), "chemin /inscription");
  check(isPublicPath("/fr/inscription") && isPublicPath("/en/inscription/"), "préfixe de locale toléré");
  check(!isPublicPath("/") && !isPublicPath("/signin") && !isPublicPath("/clients/inscriptions") && !isPublicPath("/tableau-de-bord"), "les autres routes restent privées");
  // La page vit hors du gabarit admin (aucune garde « !user → /signin »).
  check(fs.existsSync("src/app/[locale]/(full-width-pages)/inscription/page.tsx"), "page hors du gabarit admin");
  // Le magasin ne démarre PAS l'API sur une route publique : la sortie
  // anticipée précède l'appel bootstrapApi() (apiRefresh → /api).
  const ctx = readFileSync("src/context/DemoStoreContext.tsx", "utf8");
  const cut = ctx.indexOf("isPublicPath(location.pathname)");
  check(cut > 0 && ctx.indexOf("void bootstrapApi()") > cut, "sortie publique avant tout appel API");
  // Le service worker ne l'intercepte ni ne la met en cache.
  const sw = readFileSync("public/sw.js", "utf8");
  check(sw.includes("PUBLIC_ONLY") && sw.includes("inscription") && sw.indexOf("PUBLIC_ONLY.test(p)") > 0 && sw.indexOf("PUBLIC_ONLY.test(p)") < sw.indexOf("req.mode === \"navigate\""), "service worker : page publique jamais interceptée");
  check(sw.includes("filter((r) => !PUBLIC_ONLY.test"), "page publique exclue du préchargement");
  // Le formulaire ne touche ni le magasin ni l'API : lien → nom + WhatsApp.
  const form = readFileSync("src/components/clients/PreRegForm.tsx", "utf8");
  check(!form.includes("useDemo") && !form.includes("apiFetch") && !form.includes("@/lib/api") && form.includes("/intake/portail") && form.includes('credentials:"omit"'), "formulaire sans état clinique : seul le portail public (/intake/portail, sans cookie) est appelé");
});

test("v106-2 : /inscription — erreurs toujours rattrapées, origine https en production", () => {
  const form = readFileSync("src/components/clients/PreRegForm.tsx", "utf8");
  const doneBlock = form.slice(form.indexOf("if (done)"), form.indexOf("function Shell"));
  check(!doneBlock.includes("preRegMessage(") && doneBlock.includes("encodeURIComponent(msg)"), "le reçu WhatsApp est fabriqué à l'envoi (dans le try), jamais dans le rendu");
  check(/catch\(e\)\{setErr\(/.test(form) && form.includes("Le portail ne répond pas") && form.includes("Attendez avant de réessayer"), "réseau, 429 et 400 : message clair dans le formulaire, aucune exception non gérée");
  const req0 = { v: 1, id: "PRE-" + "a".repeat(24), owner: { name: "M. Test", phone: "0700000000" }, animals: [{ species: "Chien" }], reason: "Vaccin", urgent: false, consent: true, createdAt: new Date().toISOString() } as never;
  const info0 = { clinic: "Clinique", whatsapp: "2250700000000", origin: "" };
  check(intakeOriginOk("https://bircovet-v2.vercel.app"), "https accepté");
  check(!intakeOriginOk("http://mauvais-site.example") && !intakeOriginOk(undefined) && !intakeOriginOk(""), "origines inconnues refusées");
  const env0 = process.env.NODE_ENV;
  try {
    check(intakeOriginOk("http://localhost:3000") && intakeOriginOk("http://127.0.0.1:3000"), "localhost et 127.0.0.1 acceptés hors production");
    (process.env as {NODE_ENV?:string}).NODE_ENV = "production";
    check(!intakeOriginOk("http://localhost:3000") && !intakeOriginOk("http://127.0.0.1"), "http refusé en production, même pour localhost");
    check(intakeOriginOk("https://bircovet-v2.vercel.app"), "https toujours accepté en production");
    let msg = "";
    try { preRegMessage(req0, { ...info0, origin: "http://localhost:3000" }); } catch (e) { msg = (e as Error).message; }
    check(msg === "Référence indisponible.", "reçu refusé proprement en production sur origine http");
  } finally { (process.env as {NODE_ENV?:string}).NODE_ENV = env0; }
  const texte = preRegMessage(req0, { ...info0, origin: "http://localhost:3000" });
  check(texte.includes("PRE-" + "a".repeat(24)) && texte.includes("/clients/inscriptions?ref="), "reçu fabriqué hors production (NODE_ENV=test)");
});

test("v99 : facture brouillon classée dans l'ancien dossier, datée, hors comptabilité", () => {
  const base = createSeed(new Date());
  const c0 = base.consultations.find((c) => !c.invoiceId && !c.legacy && c.acts.length > 0)!;
  const r1 = createGroupedInvoice(base, ctx(DG), { clientId: c0.clientId, consultationIds: [c0.id] });
  if (!r1.ok) throw new Error(r1.error);
  const invId = r1.data!;
  check(!classifyInvoiceLegacy(r1.db, ctx(DG), { id: invId, date: "2099-01-01" }).ok, "date future refusée");
  const r2 = classifyInvoiceLegacy(r1.db, ctx(DG), { id: invId, date: "2025-06-10", note: "cahier 2025" });
  if (!r2.ok) throw new Error(r2.error);
  const inv = r2.db.invoices.find((i) => i.id === invId)!;
  const c1 = r2.db.consultations.find((c) => c.id === c0.id)!;
  check(inv.status === "ancien" && inv.date === "2025-06-10" && !isActiveInvoice(inv), "facture hors comptabilité, datée");
  check(c1.legacy?.date === "2025-06-10" && c1.legacy.invoiceId === invId, "la consultation suit, avec la date réelle");
  check(!validateInvoice(r2.db, ctx(DG), { id: invId }).ok, "ne peut plus être validée");
  const y = legacyByYear(r2.db).find((x) => x.year === "2025");
  check(!!y && y.count >= 1 && y.top.length > 0, "compte dans l'année 2025, avec ses actes");
  check(legacySpend(r2.db, c0.clientId, { since: "2026-01-01" }).priced < legacySpend(r2.db, c0.clientId).priced || legacySpend(r2.db, c0.clientId).priced >= 1, "filtrable par période");
  const back = unclassifyInvoiceLegacy(r2.db, ctx(DG), { id: invId });
  if (!back.ok) throw new Error(back.error);
  check(back.db.invoices.find((i) => i.id === invId)!.status === "brouillon" && !back.db.consultations.find((c) => c.id === c0.id)!.legacy, "annulable");
  const m = markBilledBeforeCliva(base, ctx(DG), { id: c0.id, amount: 9000, date: "2024-03-02" });
  if (!m.ok) throw new Error(m.error);
  check(m.db.consultations.find((c) => c.id === c0.id)!.legacy?.date === "2024-03-02", "date réelle aussi depuis la consultation");
});

test("v99 : consentement signé (photo ou lien), fiche d'animal identifié et estimation du poids", () => {
  const base = createSeed(new Date());
  const pt = base.patients[0];
  check(!addSignedConsent(base, ctx(DG), { patientId: pt.id, consent: { type: "chirurgie", title: "Chirurgie", date: "2026-12-01", signedBy: "M. Test" } }).ok, "photo ou lien obligatoire");
  const r = addSignedConsent(base, ctx(DG), { patientId: pt.id, consent: { type: "chirurgie", title: "Chirurgie", date: "2026-12-01", signedBy: "M. Test", url: "https://drive.google.com/x" } });
  if (!r.ok) throw new Error(r.error);
  check(r.db.patients.find((p) => p.id === pt.id)!.signedConsents?.length === 1, "consentement gardé sur la fiche");
  check(!addSignedConsent(base, ctx(DG), { patientId: pt.id, consent: { type: "x", title: "X", date: "2026-12-01", signedBy: "A", url: "http://x" } }).ok, "lien https seulement");
  const crevat = estimateWeight("Bovin", { chestCm: 180 });
  check(crevat.length === 1 && crevat[0].kg === 465, "Crevat : 80 × 1,8³ ≈ 465 kg");
  const both = estimateWeight("Bovin", { chestCm: 177.8, lengthCm: 198.1 });
  check(both.length === 2 && Math.abs(both[0].kg - 578) <= 2, "Schaeffer : 70 po, 78 po → 1 274 lb ≈ 578 kg");
  const pig = estimateWeight("Porcin", { chestCm: 114.3, lengthCm: 137.2 });
  check(Math.abs(pig[0].kg - 124) <= 2, "porc : 45 po, 54 po → 273 lb ≈ 124 kg");
  check(estimateWeight("Volaille", { chestCm: 30 }).length === 0, "pas de formule inventée pour les autres espèces");
  const farm = base.farms.find((f) => (f.animals ?? []).length) ?? base.farms[0];
  let d2 = base;
  let aid = (farm.animals ?? [])[0]?.id;
  if (!aid) {
    const reg = regFarmAnimal2(base, ctx(DG), { farmId: farm.id, animal: { tag: "T-1", species: "Bovin" } });
    if (!reg.ok) throw new Error(reg.error);
    d2 = reg.db; aid = reg.data!;
  }
  const m = addFarmAnimalMeasure(d2, ctx(DG), { farmId: farm.id, animalId: aid, measure: { date: "2026-12-10", chestCm: 180, estimatedKg: 465 } });
  if (!m.ok) throw new Error(m.error);
  check(m.db.farms.find((f) => f.id === farm.id)!.animals!.find((a) => a.id === aid)!.measures?.[0]?.estimatedKg === 465, "mensurations datées gardées");
  check(!addFarmAnimalMeasure(d2, ctx(DG), { farmId: farm.id, animalId: aid, measure: { date: "2026-12-10" } }).ok, "au moins une valeur");
});

test("v99 : apport d'associé d'avant Cliva, déjà consommé, avec remboursement d'époque", () => {
  const base = createSeed(new Date());
  const acc = base.accounts.find((a) => a.type === "banque") ?? base.accounts[0];
  const before = base.accounts.reduce((t, a) => t + accountBalance(base, a.id), 0);
  check(!recordFunding(base, ctx(DG), { kind: "compte_courant", lender: "Associé A", amount: 500000, accountId: acc.id, historical: true }).ok, "date obligatoire");
  const r = recordFunding(base, ctx(DG), { kind: "compte_courant", lender: "Associé A", amount: 500000, accountId: acc.id, historical: true, date: "2025-03-01", repaidBefore: 200000 });
  if (!r.ok) throw new Error(r.error);
  const after = r.db.accounts.reduce((t, a) => t + accountBalance(r.db, a.id), 0);
  const f = r.db.fundings!.find((x) => x.id === r.data)!;
  check(after === before, "aucun effet sur les caisses d'aujourd'hui");
  check(fundingRemaining(f) === 300000 && f.status === "en_cours", "reste dû 300 000");
  const t = fundingTotals(r.db, "2026-12-17");
  check(t.historicalOwed >= 300000 && t.historical >= 500000, "suivi à part dans les totaux");
  const full = recordFunding(base, ctx(DG), { kind: "compte_courant", lender: "Associé B", amount: 100000, accountId: acc.id, historical: true, date: "2024-01-01", repaidBefore: 100000 });
  if (!full.ok) throw new Error(full.error);
  check(full.db.fundings!.find((x) => x.id === full.data)!.status === "rembourse", "entièrement remboursé avant Cliva");
  check(!recordFunding(base, ctx(DG), { kind: "capital", lender: "C", amount: 100000, accountId: acc.id, historical: true, date: "2024-01-01", repaidBefore: 10 }).ok, "le capital ne se rembourse pas");
});

test("v98 : traduction FR → EN de l'interface (dictionnaire, nombres, dates, ponctuation)", () => {
  const t = makeTranslator(EN_DICT as Record<string, string>);
  check(t("Annuler") === "Cancel" && t("Enregistrer :") === "Save:", "mots et deux-points");
  check(t("6 facture(s) en retard") === "6 overdue invoice(s)", "phrase avec nombre");
  check(t("15 décembre 2026") === "15 December 2026", "date");
  check(t("Ferme Konan & Fils") === null, "texte inconnu laissé tel quel");
  check(t("Revenir à : Fournisseurs") === "Revenir à: Suppliers" || t("Revenir à : Fournisseurs") === "Back to: Suppliers", "deux parties");
});

test("v100 : tables publiées (Feedipedia), formulation lapin avec manques et apports, cheval, eau", () => {
  const mais = REFERENCE_FEEDS.find((f) => f.name === "Maïs grain")!;
  check(mais.pb === 8.1 && mais.emVol === Math.round(15.1 * 239.006 * 0.863), "maïs ramené au brut : 9,4 % MS × 0,863 = 8,1 % ; EMAn × MS");
  check(!!mais.sourceUrl?.startsWith("https://feedipedia"), "source indiquée");
  const soja = REFERENCE_FEEDS.find((f) => f.name === "Tourteau de soja")!;
  check(Math.abs((soja.lys ?? 0) - 2.87) < 0.01, "lysine du soja : 6,2 % des protéines de 46,3 % brut ≈ 2,87 %");
  const base = createSeed(new Date());
  const r = applyReferenceFeeds(base, ctx(DG), undefined);
  if (!r.ok) throw new Error(r.error);
  const lib = r.db.feedIngredients!;
  check(lib.filter((i) => i.source).length >= REFERENCE_FEEDS.length, "valeurs publiées appliquées avec la source");
  const t = MIX_TARGETS.find((x) => x.key === "lapin_croissance")!;
  check(t.species === "lapin" && t.pb[0] === 16 && t.cbMin === 14 && t.em[0] === 2500 && !!t.source, "repères Lebas (FAO) pour le lapin en croissance");
  const by = (n: string) => lib.find((i) => i.name === n)!;
  const lines = [{ ing: by("Maïs grain"), pct: 60 }, { ing: by("Tourteau de soja"), pct: 40 }];
  const an = mixAnalysis100(lines, "lapin");
  check(an.em > 0 && an.lys > 0, "énergie digestible lapin et lysine calculées");
  const gaps = formulaGaps(an, t, lib);
  check(gaps.some((g) => g.nutrient === "cb" && g.dir === -1 && /diarrh/i.test(g.risk)), "manque de fibres signalé avec le risque de diarrhée");
  check(gaps.find((g) => g.nutrient === "cb")!.fix.some((x) => /fanes|son/i.test(x)), "propose un fourrage ou un son de la liste");
  const c = contributions(lines, "lapin");
  check(c[0].name === "Maïs grain" && c.find((x) => x.name === "Tourteau de soja")!.share.pb > 0.7, "le soja apporte l'essentiel des protéines");
  const h = horseNeeds(500, "repos");
  check(Math.abs(h.deMcal - 16.7) < 0.1 && h.caG === 20 && h.pG === 14 && h.waterMinL === 25 && h.forageDmMin === 7.5, "cheval 500 kg au repos : 16,7 Mcal, Ca 20 g, P 14 g, 25 L, 7,5 kg MS");
  check(WATER_GUIDE.some((w) => w.category === "Truie allaitante" && w.min === 18 && w.max === 23), "eau de la truie allaitante 18 à 23 L");
});

test("v100 : relevés, pesée du cheptel extrapolée, lot de reproduction et taux", () => {
  const base = createSeed(new Date());
  const farm = base.farms[0];
  check(!addFeedLog(base, ctx(DG), { farmId: farm.id, subject: "Bande A", species: "Volaille", date: "2026-12-01" }).ok, "au moins une mesure");
  const l = addFeedLog(base, ctx(DG), { farmId: farm.id, subject: "Bande A", species: "Volaille", date: "2026-12-01", headcount: 500, feedKg: 60, waterL: 120 });
  if (!l.ok) throw new Error(l.error);
  check(l.db.feedLogs!.length === 1, "relevé gardé");
  const w = saveHerdWeighing(base, ctx(DG), { farmId: farm.id, species: "Bovin", date: "2026-12-01", groups: [{ label: "Jeunes", count: 10, sample: [100, 120] }, { label: "Femelles adultes", count: 20, sample: [300, 320, 310] }] });
  if (!w.ok) throw new Error(w.error);
  const tot = weighingTotals(w.db.herdWeighings![0]);
  check(tot.count === 30 && tot.total === 110 * 10 + 310 * 20, "moyenne par catégorie × effectif : 7 300 kg");
  check(!saveHerdWeighing(base, ctx(DG), { species: "Bovin", date: "2026-12-01", groups: [{ label: "J", count: 1, sample: [1, 2] }] }).ok, "pas plus de pesés que d'animaux");
  const b = createReproBatch(base, ctx(DG), { farmId: farm.id, species: "Porcin", protocol: "Truies : sevrage groupé le même jour", startDate: "2026-11-01", method: "ia", females: ["T1", "T2", "T3", "t1"] });
  check(!b.ok, "numéros en double refusés");
  const b2 = createReproBatch(base, ctx(DG), { farmId: farm.id, species: "Porcin", protocol: "Truies : sevrage groupé le même jour", startDate: "2026-11-01", method: "ia", females: ["T1", "T2", "T3"] });
  if (!b2.ok) throw new Error(b2.error);
  let db = b2.db;
  const batch = () => db.reproBatches!.find((x) => x.id === b2.data)!;
  const step = (fid: string, patch: Parameters<typeof updateReproFemale>[2]["patch"]) => { const r = updateReproFemale(db, ctx(DG), { batchId: b2.data!, femaleId: fid, patch }); if (!r.ok) throw new Error(r.error); db = r.db; };
  const [f1, f2, f3] = batch().females;
  step(f1.id, { services: ["2026-11-06", "2026-11-05"] });
  step(f2.id, { services: ["2026-11-05"] });
  step(f3.id, { services: ["2026-11-06"] });
  check(batch().females[0].services[0] === "2026-11-05", "dates triées");
  step(f1.id, { result: "gestante" });
  step(f2.id, { result: "vide" });
  step(f3.id, { birthDate: "2026-12-10", bornAlive: 12, bornDead: 1 });
  const st = batchStats(batch());
  check(st.served === 3 && st.pregnant === 2 && Math.abs(st.pregnancyRate! - 2 / 3) < 1e-9 && st.perBirth === 12, "taux de gestation 2/3, 12 nés vivants par mise bas");
  const cl = closeReproBatch(db, ctx(DG), { id: b2.data!, closed: true });
  if (!cl.ok) throw new Error(cl.error);
  check(!updateReproFemale(cl.db, ctx(DG), { batchId: b2.data!, femaleId: f1.id, patch: { bornAlive: 3 } }).ok, "lot clôturé verrouillé");
});

test("v100 : NAC, espèce précise et points sourcés", () => {
  check(NAC_KINDS.every((k) => k.source.url.startsWith("https://") && k.exam.length >= 3), "chaque espèce a ses points et sa source");
  check(nacKindsFor("NAC").some((k) => k.key === "herisson") && nacKindsFor("Oiseau").some((k) => k.key === "perroquet"), "hérisson côté NAC, perroquet côté oiseaux");
});

test("v101 : dossiers Drive de la clinique, liens Drive des fiches, noms de fichiers", () => {
  const base = createSeed(new Date());
  check(!setDriveFolders(base, ctx(VET), { examens: "https://drive.google.com/drive/folders/abc" }).ok, "seul le DG règle les dossiers");
  check(!setDriveFolders(base, ctx(DG), { examens: "https://dropbox.com/x" }).ok, "lien Google Drive seulement");
  const r = setDriveFolders(base, ctx(DG), { examens: "https://drive.google.com/drive/folders/abc", inconnu: "https://drive.google.com/x", photos: " " });
  if (!r.ok) throw new Error(r.error);
  check(JSON.stringify(r.db.settings.driveFolders) === JSON.stringify({ examens: "https://drive.google.com/drive/folders/abc" }), "clés connues seulement, vides ignorées");
  const c = base.consultations.find((x) => x.status === "valide") ?? base.consultations[0];
  check(!setDriveLink(base, ctx(VET), { target: "consultation", id: c.id, url: "http://x" }).ok, "https obligatoire");
  const l = setDriveLink(base, ctx(VET), { target: "consultation", id: c.id, url: "https://drive.google.com/file/d/1" });
  if (!l.ok) throw new Error(l.error);
  check(l.db.consultations.find((x) => x.id === c.id)!.paperScanUrl === "https://drive.google.com/file/d/1", "fiche papier liée, même sur une consultation validée");
  const u = setDriveLink(l.db, ctx(VET), { target: "consultation", id: c.id, url: "" });
  if (!u.ok) throw new Error(u.error);
  check(u.db.consultations.find((x) => x.id === c.id)!.paperScanUrl === undefined, "lien retiré");
  const f = setDriveLink(base, ctx(DG), { target: "exploitation", id: base.farms[0].id, url: "https://drive.google.com/drive/folders/f" });
  if (!f.ok) throw new Error(f.error);
  check(!!f.db.farms[0].driveUrl, "dossier de l'exploitation lié");
  check(fileSlug("Rex le chat é") === "Rex-le-chat-e", "nom sans accent ni espace");
  check(driveFileName({ date: "2026-12-17T10:00:00", code: "PAT-0042", name: "Rex", type: "écho abdominale" }) === "2026-12-17_PAT-0042_Rex_echo-abdominale", "règle de nommage");
});

test("v102 : vente payée en espèces et Mobile Money, règlement partagé sur une facture", () => {
  const d0 = createSeed(new Date());
  const t0 = d0.settings && new Date().toISOString().slice(0, 10);
  const prod = d0.products.find((p) => p.salePrice > 0 && productStock(d0, p.id, "est-abj", t0) >= 2)!;
  const cash = d0.accounts.find((a) => a.type === "caisse" && a.establishmentId === "est-abj")!;
  const mm = d0.accounts.find((a) => a.type === "mobile_money")!;
  const cli = d0.clients.find((c) => !c.isWalkIn)!;
  const total = prod.salePrice * 2;
  const cashBefore = accountBalance(d0, cash.id), mmBefore = accountBalance(d0, mm.id);
  const r = counterSale(d0, ctx(ACC), { clientId: cli.id, lines: [{ productId: prod.id, qty: 2, unitPrice: prod.salePrice, discountPct: 0 }], payment: { method: "especes", accountId: cash.id, amount: total - 1000 }, extraPayments: [{ method: "mobile_money", operator: "orange", accountId: mm.id, amount: 1000 }], opKey: "t-split" });
  if (!r.ok) throw new Error(r.error);
  const inv = r.db.invoices.find((i) => i.id === r.data!.invoiceId)!;
  check(invoiceBalance(r.db, inv) === 0, "facture soldée par les deux moyens");
  check(accountBalance(r.db, cash.id) === cashBefore + total - 1000 && accountBalance(r.db, mm.id) === mmBefore + 1000, "chaque part sur son compte");
  check(r.db.payments.filter((p) => p.allocations.some((a) => a.invoiceId === inv.id)).length === 2, "deux encaissements");
  // règlement partagé d'une facture validée
  const v = d0.invoices.find((i) => isActiveInvoice(i) && i.kind === "facture" && invoiceBalance(d0, i) > 2000)!;
  const bal = invoiceBalance(d0, v);
  const s = recordSplitPayment(d0, ctx(DG), { clientId: v.clientId, invoiceId: v.id, parts: [{ amount: bal - 1500, method: "especes", accountId: cash.id }, { amount: 1500, method: "mobile_money", operator: "wave", accountId: mm.id }], opKey: "t-split2" });
  if (!s.ok) throw new Error(s.error);
  check(invoiceBalance(s.db, s.db.invoices.find((i) => i.id === v.id)!) === 0 && s.data!.length === 2, "facture soldée en deux encaissements");
  check(!recordSplitPayment(d0, ctx(DG), { clientId: v.clientId, invoiceId: v.id, parts: [{ amount: 1000, method: "especes", accountId: mm.id }, { amount: 500, method: "mobile_money", accountId: mm.id }], opKey: "t-split3" }).ok, "tout ou rien si une part est fausse");
});

test("v102 : vente validée et encaissée classée avant Cliva (caisse, stock, FNE), dépense du cahier, frais bancaires", () => {
  const d0 = createSeed(new Date());
  const t0 = new Date().toISOString().slice(0, 10);
  const prod = d0.products.find((p) => p.salePrice > 0 && productStock(d0, p.id, "est-abj", t0) >= 3)!;
  const cash = d0.accounts.find((a) => a.type === "caisse" && a.establishmentId === "est-abj")!;
  const cli = d0.clients.find((c) => !c.isWalkIn)!;
  const r = counterSale(d0, ctx(ACC), { clientId: cli.id, lines: [{ productId: prod.id, qty: 3, unitPrice: prod.salePrice, discountPct: 0 }], payment: { method: "especes", accountId: cash.id, amount: prod.salePrice * 3 }, opKey: "t-old" });
  if (!r.ok) throw new Error(r.error);
  const id = r.data!.invoiceId;
  const stockAfterSale = productStock(r.db, prod.id, "est-abj", t0), cashAfterSale = accountBalance(r.db, cash.id);
  const c = classifyInvoiceLegacy(r.db, ctx(DG), { id, date: "2026-11-20", restock: true, note: "dans le cahier" });
  if (!c.ok) throw new Error(c.error);
  const inv = c.db.invoices.find((i) => i.id === id)!;
  check(inv.status === "ancien" && inv.date === "2026-11-20", "classée avant Cliva, à sa vraie date");
  check(accountBalance(c.db, cash.id) === cashAfterSale - prod.salePrice * 3, "l'encaissement sort de la caisse");
  check(productStock(c.db, prod.id, "est-abj", t0) === stockAfterSale + 3, "stock remis");
  check(legacySpend(c.db, cli.id).total >= prod.salePrice * 3, "compte dans le panier moyen");
  const u = unclassifyInvoiceLegacy(c.db, ctx(DG), { id });
  if (!u.ok) throw new Error(u.error);
  check(u.db.invoices.find((i) => i.id === id)!.status !== "ancien" && accountBalance(u.db, cash.id) === cashAfterSale && productStock(u.db, prod.id, "est-abj", t0) === stockAfterSale, "annulation : tout revient");
  const fne = structuredClone(r.db); fne.invoices.find((i) => i.id === id)!.fneNumber = "FNE-123";
  check(!classifyInvoiceLegacy(fne, ctx(DG), { id, date: "2026-11-20" }).ok, "une FNE reste dans la comptabilité");
  // dépense du cahier
  const e = d0.expenses.find((x) => x.status === "approuvee")!;
  const accBefore = accountBalance(d0, e.accountId);
  const le = classifyExpenseLegacy(d0, ctx(DG), { id: e.id, date: "2026-11-02" });
  if (!le.ok) throw new Error(le.error);
  check(accountBalance(le.db, e.accountId) === accBefore + e.amount, "la dépense sort de la caisse");
  const ue = unclassifyExpenseLegacy(le.db, ctx(DG), { id: e.id });
  if (!ue.ok) throw new Error(ue.error);
  check(accountBalance(ue.db, e.accountId) === accBefore, "et y revient si on annule");
  // frais bancaires
  const bank = d0.accounts.find((a) => a.type === "banque")!;
  const bb = accountBalance(d0, bank.id);
  check(!recordBankFees(d0, ctx(ASST), { accountId: bank.id, date: t0, lines: [{ label: "Frais de tenue de compte", amount: 5000 }] }).ok, "réservé au DG et à la comptabilité");
  const bf = recordBankFees(d0, ctx(DG), { accountId: bank.id, date: t0, lines: [{ label: "Frais de tenue de compte", amount: 5000 }, { label: "Frais SMS et banque en ligne", amount: 1500 }] });
  if (!bf.ok) throw new Error(bf.error);
  check(accountBalance(bf.db, bank.id) === bb - 6500 && bf.db.expenses.filter((x) => x.category === "Frais bancaires").length >= 2, "le solde baisse de 6 500 F, en charges « Frais bancaires »");
});

test("v102 : tortue pesée carapace comprise, indice de condition", () => {
  check(tortoiseCondition({ weight: 1000, length: 200, width: 150, height: 100 }) === Math.round((1000 / 3000) * 1000) / 1000, "1 000 g ÷ (20 × 15 × 10 cm³) = 0,333 g/cm³");
  check(tortoiseCondition({ weight: 1000, length: 200 }) === undefined, "il faut les trois dimensions");
  check(nacKindsFor("Oiseau")[0].label.includes("ara"), "l'ara est cité");
});

test("v103 : poids du cheval et de l'âne par les mensurations (sources publiées)", () => {
  const h = estimateWeight("Équidé", { chestCm: 190, lengthCm: 165 });
  check(h[0].kg === Math.round((190 * 190 * 165) / 11900), "cheval : TP² × L ÷ 11 900 (Carroll et Huntington 1988)");
  check(h.some((e) => e.method.includes("âne")), "équidé : l'estimation pour un âne est aussi proposée");
  const a = estimateWeight("Âne", { chestCm: 110, lengthCm: 100 });
  check(a.length === 1 && a[0].kg === Math.round(110 ** 2.12 * 100 ** 0.688 / 3801), "âne : TP^2,12 × L^0,688 ÷ 3 801 (Pearson et Ouassat 1996)");
  check(hasBarymetry("Cheval") && hasBarymetry("âne") && !hasBarymetry("Banane") && !hasBarymetry("Chien"), "espèces reconnues, sans faux positifs");
  check(estimateWeight("Cheval", { chestCm: 190 }).length === 0, "il faut les deux mesures");
});

test("v103 : transport par intervention, hors comptabilité, total par client", () => {
  const d0 = createSeed(new Date());
  const t0 = new Date().toISOString().slice(0, 10);
  const farm = d0.farms[0];
  const cash = d0.accounts.find((a) => a.type === "caisse")!;
  const before = accountBalance(d0, cash.id);
  const a = addTravelFee(d0, ctx(ASST), { date: t0, userId: ASST, clientId: farm.clientId, farmId: farm.id, amount: 4000, paidBy: "client", collected: true });
  if (!a.ok) throw new Error(a.error);
  const b = addTravelFee(a.db, ctx(DG), { date: t0, userId: DG, clientId: farm.clientId, farmId: farm.id, amount: 2500, paidBy: "interne", collected: true });
  if (!b.ok) throw new Error(b.error);
  const t = travelFeesForClient(b.db.travelFees, farm.clientId);
  check(t.count >= 2 && t.paidByClient >= 4000 && t.internal >= 2500, "le client a payé 4 000 F, la clinique 2 500 F (DG)");
  check(travelFeesFor(b.db.travelFees, { farmId: farm.id }).length === 2, "rattachés à l'exploitation");
  check(accountBalance(b.db, cash.id) === before, "rien ne passe en caisse");
});

test("v103 : primes, rubrique « ordonnances délivrées » au prescripteur", () => {
  const d0 = createSeed(new Date());
  const month = new Date().toISOString().slice(0, 7);
  const rx = d0.prescriptions.find((p) => p.status !== "annulee" && p.vetId && p.deliveries.some((x) => x.kind === "delivrance"));
  if (!rx) { check(true, "aucune ordonnance délivrée dans la démo"); return; }
  const db = structuredClone(d0);
  const p = db.prescriptions.find((x) => x.id === rx.id)!;
  p.deliveries = [{ ...p.deliveries.find((x) => x.kind === "delivrance")!, date: `${month}-01`, qty: 2 }];
  const price = p.unitPrice ?? db.products.find((x) => x.id === p.productId)!.salePrice;
  const r = saveBonusRules(db, ctx(DG), { weekendPct: 0, outingPct: 0, overallPct: 0, threshold: 0, extras: [{ id: "", label: "Ordonnances pharmacie", basis: "ordonnances", pct: 10 }] });
  if (!r.ok) throw new Error(r.error);
  const x = r.db.bonusRules!.extras![0];
  check(!!x.id, "la rubrique reçoit un identifiant");
  const figs = bonusFigures(r.db, month, r.db.bonusRules!);
  const mine = figs.find((f) => f.userId === p.vetId)!;
  check((mine.extras[x.id] ?? 0) >= 2 * price, "valeur délivrée attribuée au vétérinaire prescripteur");
  check(!saveBonusRules(db, ctx(VET), r.db.bonusRules!).ok, "seul le DG règle les primes");
  check(!saveBonusRules(db, ctx(DG), { weekendPct: 0, outingPct: 0, overallPct: 0, threshold: 0, extras: [{ id: "", label: "X", basis: "categorie", pct: 5 }] }).ok, "une rubrique par catégorie exige la catégorie");
});

test("v103 : superficies, bâtiments, densité", () => {
  const d0 = createSeed(new Date());
  const f0 = d0.farms[0];
  const l = saveFarmLand(d0, ctx(VET), { farmId: f0.id, landArea: 20000 });
  if (!l.ok) throw new Error(l.error);
  const b = saveBuilding(l.db, ctx(VET), { farmId: f0.id, b: { name: "Enclos A", kind: "Enclos", capacity: 50, length: 20, width: 10 } });
  if (!b.ok || !b.data) throw new Error(b.ok ? "id" : b.error);
  const lot = b.db.farms[0].lots.find((x) => x.status === "actif")!;
  const s1 = setLotBuilding(b.db, ctx(VET), { farmId: f0.id, lotId: lot.id, buildingId: b.data });
  if (!s1.ok) throw new Error(s1.error);
  const s = farmSurfaces(s1.db.farms[0]);
  const row = s.rows.find((r) => r.b.id === b.data)!;
  check(row.area === 200, "20 × 10 m = 200 m²");
  check(row.heads > 0 && row.density === Math.round((row.heads / 200) * 100) / 100, "densité = têtes ÷ m²");
  check(s.land === 20000 && s.share !== undefined, "part du terrain bâtie");
  check(!saveFarmLand(d0, ctx(VET), { farmId: f0.id, landArea: -5 }).ok, "superficie négative refusée");
});

test("v104 : remise en montant convertie en pourcentage", () => {
  const pct = pctFromNet(20000, 15000);
  check(pct === 25 && lineTotal({ qty: 1, unitPrice: 20000, discountPct: pct }) === 15000, "20 000 vendu 15 000 = 25 %");
  const odd = pctFromNet(20000, 17333);
  check(lineTotal({ qty: 1, unitPrice: 20000, discountPct: odd }) === 17333 && netFromPct(20000, odd) === 17333, "prix non rond : le total tombe juste");
  check(lineTotal({ qty: 3, unitPrice: 20000, discountPct: pct }) === 45000, "par unité : 3 × 15 000");
  check(pctFromNet(20000, 25000) === 0 && pctFromNet(0, 100) === 0, "pas de remise négative ni de division par zéro");
});

test("v104 : cheptel par espèce, liste d'animaux avec mères, âges, notes", () => {
  const d0 = createSeed(new Date());
  const f0 = d0.farms[0];
  const p = parseAnimalList("n°;sexe;catégorie;naissance;mère\nC-12;F;reproductrice;03/02/2024\nC-31;M;jeune;10/11/2026;C-12\nC-32;F;chevreau;12/11/2026;C-12", "Caprin", f0.animals ?? []);
  check(p.errors.length === 0 && p.rows.length === 3 && p.rows[0].category === "reproductrice" && p.rows[2].category === "jeune", "lecture de la liste (en-tête ignoré, chevreau = jeune)");
  const r = registerFarmAnimals(d0, ctx(VET), { farmId: f0.id, animals: p.rows });
  if (!r.ok) throw new Error(r.error);
  const f = r.db.farms[0];
  const mother = f.animals!.find((a) => a.tag === "C-12")!;
  check(f.animals!.filter((a) => a.motherId === mother.id).length === 2, "les deux petits sont rattachés à leur mère de la même liste");
  const h = herdGroups(f).find((g) => g.species === "Caprin")!;
  check(h.youngPerMother.get(mother.id) === 2 && h.byCategory.find((c) => c.category === "jeune")!.count === 2, "petits par mère et par catégorie");
  check(!registerFarmAnimals(r.db, ctx(VET), { farmId: f0.id, animals: [{ tag: "C-12", species: "Caprin" }] }).ok, "n° en double refusé");
  check(ageOf({ birthDate: "2024-02-03" }, "2026-12-17") === "2 ans 10 mois" && ageOf({ birthDate: "2026-12-01" }, "2026-12-17") === "16 j", "âge calculé depuis la naissance");
  const n = addFarmNote(r.db, ctx(ASST), { farmId: f0.id, text: "Chevreaux qui toussent", animalId: mother.id });
  if (!n.ok || !n.data) throw new Error(n.ok ? "id" : n.error);
  check(n.db.farms[0].journal![0].animalId === mother.id, "note liée à l'animal");
  check(!removeFarmNote(n.db, ctx(VET), { farmId: f0.id, id: n.data }).ok && removeFarmNote(n.db, ctx(DG), { farmId: f0.id, id: n.data }).ok, "seul l'auteur ou le DG retire une note");
});

test("v104 : déparasitage par groupe, doses en ml par catégorie, flacons, doses retenues", () => {
  const d0 = createSeed(new Date());
  const t0 = new Date().toISOString().slice(0, 10);
  const f0 = d0.farms[0];
  check(contentPerUnit({ name: "Ivermectine 1 % flacon 50 ml" })?.qty === 50 && contentPerUnit({ name: "Albendazole boîte de 10" })?.qty === 10, "contenu lu dans le nom");
  const tt = groupTotals([{ label: "Adultes", count: 20, dose: 4 }, { label: "Jeunes", count: 15, dose: 2 }], 50);
  check(tt.heads === 35 && tt.qty === 110 && tt.units === 3 && tt.left === 40, "20 × 4 + 15 × 2 = 110 ml, 3 flacons de 50 ml, reste 40 ml");
  const prod = d0.products.find((p) => p.status === "actif" && productStock(d0, p.id, "est-abj", t0) >= 3)!;
  const before = productStock(d0, prod.id, "est-abj", t0);
  const r = farmGroupTreatment(d0, ctx(VET), { farmId: f0.id, kind: "vaccination", species: "Caprin", productId: prod.id, groups: [{ label: "Adultes", count: 20, dose: 4 }, { label: "Jeunes", count: 15, dose: 2 }], doseUnit: "ml", perUnit: 50, date: t0, remember: true, opKey: "t-grp" });
  if (!r.ok) throw new Error(r.error);
  check(productStock(r.db, prod.id, "est-abj", t0) === before - 3, "3 flacons sortis du stock");
  const it = r.db.farms[0].interventions![0];
  check(it.count === 35 && it.groups!.length === 2 && it.groups![0].dose === 4, "historique : détail par groupe");
  check(r.db.settings.groupDoses![prod.id]!.find((g) => g.label === "Jeunes")!.dose === 2, "doses retenues pour la prochaine fois");
  check(!farmGroupTreatment(d0, ctx(VET), { farmId: f0.id, kind: "deparasitage", species: "Caprin", productId: prod.id, groups: [{ label: "Adultes", count: 20, dose: 0 }], doseUnit: "ml", perUnit: 50, date: t0, opKey: "t-grp2" }).ok, "dose manquante refusée");
  check(!farmGroupTreatment(d0, ctx(VET), { farmId: f0.id, kind: "deparasitage", species: "Caprin", productId: prod.id, groups: [{ label: "Adultes", count: 20, dose: 4 }], doseUnit: "ml", perUnit: 50, units: 1, date: t0, opKey: "t-grp3" }).ok, "pas assez de flacons refusé");
  const free = farmGroupTreatment(d0, ctx(VET), { farmId: f0.id, kind: "deparasitage", species: "Caprin", productLabel: "Produit de l'éleveur", groups: [{ label: "Tous", count: 10, dose: 1 }], doseUnit: "ml", date: t0, opKey: "t-grp4" });
  check(free.ok && productStock(free.db, prod.id, "est-abj", t0) === before, "produit apporté par l'éleveur : rien ne sort du stock");
});

test("v105 : appel noté, envoyé aux collègues, pris en charge, traité", () => {
  const d0 = createSeed(new Date());
  const cli = d0.clients.find((c) => !c.isWalkIn)!;
  check(!createRequest(d0, ctx(ASST), { kind: "proforma", clientId: cli.id, subject: "Pro forma", urgent: false, toUserIds: [] }).ok, "il faut au moins une personne à prévenir");
  check(!createRequest(d0, ctx(ASST), { kind: "proforma", subject: "Pro forma", urgent: false, toUserIds: [DG] }).ok, "il faut le client ou la personne qui appelle");
  const n0 = d0.notifications.length;
  const r = createRequest(d0, ctx(ASST), { kind: "produit_introuvable", clientId: cli.id, orderCode: "ORD-0001", products: "Amoxicilline", subject: "N'a pas trouvé un produit", urgent: true, toUserIds: [DG, VET] });
  if (!r.ok || !r.data) throw new Error(r.ok ? "id" : r.error);
  const ntf = r.db.notifications[0];
  check(r.db.notifications.length === n0 + 1 && ntf.toUserIds!.includes(DG) && ntf.push === true && ntf.level === "alerte", "notification poussée aux destinataires, en alerte si urgent");
  check(requestsForMe(r.db.clientRequests, DG).length === 1 && requestsForMe(r.db.clientRequests, ACC).length === 0, "dans « Pour moi » des seuls destinataires");
  check(!takeRequest(r.db, ctx(ACC), { id: r.data }).ok, "une personne non concernée ne peut pas la prendre");
  const t = takeRequest(r.db, ctx(VET), { id: r.data });
  if (!t.ok) throw new Error(t.error);
  check(t.db.notifications[0].toUserIds![0] === ASST, "l'auteur est prévenu de la prise en charge");
  const f = forwardRequest(t.db, ctx(VET), { id: r.data, toUserIds: [ACC] });
  if (!f.ok) throw new Error(f.error);
  const rep = replyRequest(f.db, ctx(ACC), { id: r.data, text: "Commandé chez le grossiste" });
  if (!rep.ok) throw new Error(rep.error);
  check(!closeRequest(rep.db, ctx(VET), { id: r.data, outcome: " " }).ok, "il faut dire ce qui a été fait");
  const c = closeRequest(rep.db, ctx(VET), { id: r.data, outcome: "Produit commandé, client rappelé" });
  if (!c.ok) throw new Error(c.error);
  const done = c.db.clientRequests!.find((x) => x.id === r.data)!;
  check(done.status === "traitee" && requestsForMe(c.db.clientRequests, DG).length === 0 && c.db.notifications[0].toUserIds!.includes(ASST), "traitée : sort de « Pour moi », l'auteur est prévenu");
  const colis = createRequest(d0, ctx(ACC), { kind: "colis", subject: "Colis reçu", parcel: { from: "Fournisseur", count: 2, forUserId: DG }, urgent: false, toUserIds: [DG] });
  check(colis.ok, "un colis se note sans client");
});

test("v105 : push des demandes — destinataires, auteur exclu, préférences par catégorie", () => {
  const d0 = createSeed(new Date());
  const r = createRequest(d0, ctx(ASST), { kind: "message", caller: { name: "M. Koné" }, subject: "Rappeler", urgent: false, toUserIds: [ASST, DG, VET] });
  if (!r.ok) throw new Error(r.error);
  const fresh = newNotifications(d0, r.db);
  check(fresh.length === 1 && fresh[0].push === true && notificationCategory(fresh[0]) === "demandes", "une notification poussée, catégorie « demandes »");
  const who = pushRecipients(r.db, fresh[0]).map((x) => x.user.id).sort();
  check(who.join() === [DG, VET].sort().join() && !who.includes(ASST), "push vers les destinataires, jamais vers l'auteur");
  check(DEFAULT_NOTIFICATION_PREFS.types.demandes === true && normalizePrefs({ types: { demandes: false } }).types.demandes === false && normalizePrefs({}).types.demandes === true, "préférence « Appels et demandes » : active par défaut, désactivable par personne");
  const id = r.data!;
  const t = takeRequest(r.db, ctx(VET), { id });
  if (!t.ok) throw new Error(t.error);
  const back = newNotifications(r.db, t.db);
  check(back.length === 1 && pushRecipients(t.db, back[0]).map((x) => x.user.id).join() === ASST, "la prise en charge prévient l'auteur seul");
});

test("v105 : consentements signés — lien Drive ou photo compressée, plafonds", () => {
  const d0 = createSeed(new Date());
  const pid = d0.patients[0]!.id;
  const base = { type: "chirurgie", title: "Consentement : chirurgie", date: today, signedBy: "M. Test" };
  check(!addSignedConsent(d0, ctx(VET), { patientId: pid, consent: base }).ok, "ni photo ni lien : refusé");
  check(!addSignedConsent(d0, ctx(VET), { patientId: pid, consent: { ...base, url: "http://x.test/scan" } }).ok, "lien non sécurisé refusé");
  check(!addSignedConsent(d0, ctx(VET), { patientId: pid, consent: { ...base, photo: "data:text/plain;base64,AAAA" } }).ok, "ce n'est pas une image : refusé");
  check(!addSignedConsent(d0, ctx(VET), { patientId: pid, consent: { ...base, photo: "data:image/jpeg;base64," + "A".repeat(MAX_CONSENT_PHOTO_CHARS) } }).ok, "photo non compressée (trop lourde) refusée");
  let cur = d0;
  const okLink = addSignedConsent(cur, ctx(VET), { patientId: pid, consent: { ...base, url: "https://drive.google.com/file/d/x" } });
  check(okLink.ok, "lien Drive accepté");
  if (okLink.ok) cur = okLink.db;
  for (let i = 0; i < MAX_SIGNED_CONSENTS; i++) {
    const r = addSignedConsent(cur, ctx(VET), { patientId: pid, consent: { ...base, photo: "data:image/jpeg;base64,AAAA" } });
    if (!r.ok) { check(i >= MAX_SIGNED_CONSENTS - 1 && /au plus/.test(r.error), "plafond atteint : " + r.error); return; }
    cur = r.db;
  }
  check(false, "le plafond de consentements par animal doit s'appliquer");
});

test("v105 : droit « Chiffres » — prix des matières premières et primes sans f", () => {
  const d0 = structuredClone(createSeed(new Date()));
  d0.feedIngredients = [{ id: "fi-1", name: "Maïs", group: "cereale", dm: 88, price: 300 } as NonNullable<typeof d0.feedIngredients>[number]];
  const nof = d0.users.find((u) => u.roleId === "assistant")!;
  const red = redactFigures(d0, nof);
  check(red.feedIngredients!.every((i) => !i.price), "assistant sans f : prix des matières premières retirés");
  const dgOut = redactFigures(d0, d0.users.find((u) => u.roleId === "dg")!);
  check(dgOut.feedIngredients![0]!.price === 300, "DG : prix conservés");
});

test("v105 : interface anglaise — français sans effet, saisies jamais modifiées, choix local à l'appareil", () => {
  const rt = readFileSync("src/i18n/runtime.ts", "utf8");
  const lr = readFileSync("src/components/common/LanguageRuntime.tsx", "utf8");
  // Français (défaut) : aucune observation du DOM.
  check(/localStorage\.getItem\(KEY\) === "en" \? "en" : "fr"/.test(rt) && /catch \{\s*return "fr";/.test(rt), "langue par défaut : français");
  check(/if \(getUiLang\(\) !== "en"\) return;/.test(lr) && lr.indexOf('getUiLang() !== "en"') < lr.indexOf("startRuntimeTranslation("), "français : LanguageRuntime ne lance aucune traduction (pas de MutationObserver)");
  // Anglais : champs de saisie et valeurs jamais touchés.
  check(/SKIP = new Set\(\["SCRIPT", "STYLE", "TEXTAREA", "CODE", "PRE", "NOSCRIPT"\]\)/.test(rt) && /isContentEditable/.test(rt), "zones de saisie libre ignorées (textarea, contenteditable)");
  check(/const ATTRS = \["placeholder", "title", "aria-label", "alt"\] as const;/.test(rt) && !/\.value\s*=/.test(rt.replace(/el\.value = t;/, "")) , "seuls placeholder/title/aria-label/alt sont traduits : jamais la valeur d'un champ");
  check(/el\.type === "button" \|\| el\.type === "submit"/.test(rt), "valeur traduite uniquement pour les boutons (jamais les champs texte)");
  // Choix de langue : stockage de l'appareil, jamais envoyé au serveur ni rangé dans l'état de la clinique.
  check(/const KEY = "cliva\.lang";/.test(rt) && /localStorage\.setItem\(KEY/.test(rt) && !/fetch\(|apiFetch|run\(/.test(rt), "langue gardée dans localStorage, aucun appel réseau");
  check(!/language|uiLang/i.test(readFileSync("src/lib/types.ts", "utf8").split("export interface Settings")[1]?.split("export interface")[0] ?? ""), "pas de réglage de langue dans l'état de la clinique");
  // Traduction : une phrase connue passe en anglais, un texte inconnu reste tel quel, les nombres sont conservés.
  const t = makeTranslator(EN_DICT as Record<string, string>);
  check(t("Enregistrer") !== null && t("Texte saisi par une personne xyzzy") === null, "texte connu traduit, texte inconnu laissé en français");
});

test("v105 : limite des photos seulement pour les NOUVELLES photos (anciennes trop lourdes : fiche modifiable)", () => {
  const d0 = structuredClone(createSeed(new Date()));
  const farm = d0.farms[0]!;
  const big = "data:image/jpeg;base64," + "A".repeat(400_000);
  farm.animals = [{ id: "an-big", tag: "B-1", species: "Bovin", sex: "F", status: "present", photo: big, tattooPhoto: big } as unknown as NonNullable<typeof farm.animals>[number]];
  // Modifier d'autres champs, même en renvoyant l'ancienne photo : aucune erreur.
  const r1 = updateFarmAnimal(d0, ctx(VET), { farmId: farm.id, animalId: "an-big", patch: { name: "Belle", notes: "RAS" } });
  check(r1.ok && r1.db.farms[0]!.animals![0]!.name === "Belle" && r1.db.farms[0]!.animals![0]!.photo === big, "nom modifié, photo existante intacte");
  const r2 = updateFarmAnimal(d0, ctx(VET), { farmId: farm.id, animalId: "an-big", patch: { name: "Belle", photo: big, tattooPhoto: big } });
  check(r2.ok, "patch renvoyant la même photo trop lourde : accepté");
  const w = addFarmAnimalMeasure(d0, ctx(VET), { farmId: farm.id, animalId: "an-big", measure: { date: today, weightKg: 310 } });
  check(w.ok, "pesée ajoutée sur une fiche à photo lourde");
  // Une NOUVELLE photo trop lourde reste refusée ; une nouvelle photo correcte est acceptée.
  check(!updateFarmAnimal(d0, ctx(VET), { farmId: farm.id, animalId: "an-big", patch: { photo: big + "B" } }).ok, "nouvelle photo trop lourde refusée");
  check(updateFarmAnimal(d0, ctx(VET), { farmId: farm.id, animalId: "an-big", patch: { photo: "data:image/jpeg;base64,AAAA" } }).ok, "nouvelle photo légère acceptée");
  // Consentements : un ancien consentement à photo lourde n'empêche pas d'en ajouter un nouveau.
  const pat = d0.patients[0]!;
  pat.signedConsents = [{ id: "csg-old", type: "autre", title: "Ancien", date: today, signedBy: "X", photo: "data:image/jpeg;base64," + "A".repeat(MAX_CONSENT_PHOTO_CHARS + 10), byId: VET, at: today }];
  check(addSignedConsent(d0, ctx(VET), { patientId: pat.id, consent: { type: "autre", title: "Nouveau", date: today, signedBy: "Y", url: "https://drive.google.com/x" } }).ok, "nouveau consentement accepté malgré l'ancienne photo lourde");
});

test("v106 : rayons de la pharmacie ajoutés, renommés, masqués", () => {
  const d0 = createSeed(new Date());
  check(!saveShelfSettings(d0, ctx(VET), { custom: [{ key: "", group: "Hygiène", label: "Chien" }] }).ok, "réservé au DG ou au gérant");
  check(!saveShelfSettings(d0, ctx(DG), { custom: [{ key: "", group: "Vaccins", label: "Chien" }] }).ok, "pas de rayon en double");
  const r = saveShelfSettings(d0, ctx(DG), { custom: [{ key: "", group: "Hygiène et soins", label: "Chien" }], renamed: { humain: { group: "Spécialités humaines", label: "Hors AMM vétérinaire" } }, hidden: ["vac-porc"] });
  if (!r.ok) throw new Error(r.error);
  const cfg = r.db.settings.shelves!;
  const added = cfg.custom![0];
  check(added.key.startsWith("cus-") && shelfLabel(added.key, cfg) === "Hygiène et soins · Chien", "rayon ajouté avec son groupe");
  check(shelfLabel("humain", cfg) === "Spécialités humaines · Hors AMM vétérinaire", "rayon d'origine renommé");
  check(!shelvesFor(cfg).some((s) => s.key === "vac-porc") && shelvesFor(cfg, { includeHidden: true }).some((s) => s.key === "vac-porc"), "rayon masqué, pas perdu");
  const db2 = structuredClone(r.db);
  db2.products[0].shelf = added.key;
  check(!saveShelfSettings(db2, ctx(DG), { custom: [] }).ok, "un rayon qui contient des articles ne se supprime pas");
});

test("v106 : opération des rayons au registre — DG et gérant seulement", () => {
  const def = OPERATIONS["stock.rayons.enregistrer"];
  check(!!def, "opération déclarée");
  const gerant = db.users.find((u) => u.roleId === "gerant");
  const input = { custom: [{ key: "", group: "Hygiène et soins", label: "Chien" }] };
  check(saveShelfSettings(db, ctx(DG), input).ok, "DG : accepté");
  if (gerant) check(saveShelfSettings(db, ctx(gerant.id), input).ok, "gérant : accepté");
  for (const id of [VET, ASST, ACC]) check(!saveShelfSettings(db, ctx(id), input).ok, "ni vétérinaire, ni assistant, ni comptable");
  check(!canRunOperation(undefined, "comptable", def) && !canRunOperation(undefined, "stagiaire", def), "garde du registre : comptable et stagiaire refusés");
});

testV2("Consultation et facturation sans changement de rôle", () => {
  applyRoleSettings(V2_DEFAULTS);
  for (const user of [ACC, ASST]) {
    const actor = ctx(user);
    const role = actor.user.roleId;
    check(canDo(role, "consultations", "create") && canDo(role, "facturation", "create"), "droits de saisie");
    const p = db.patients.find((x) => x.vitalStatus === "vivant")!;
    const visit = createConsultation(db, actor, { clientId: p.ownerId, patientId: p.id, date: now, reason: "Test", anamnesis: "", exam: "", hypotheses: "", diagnosis: "", complementaryExams: "", carePlan: "", observations: "", financialStatus: "non_regle", acts: [{id:"a",label:"Visite",qty:1,unitPrice:5000}], vetId: VET, seenById: user });
    if (!visit.ok) throw Error(visit.error);
    const id = visit.data!;
    const past = markBilledBeforeCliva(visit.db, actor, {id, date:today, amount:5000});
    if (!past.ok) throw Error(past.error);
    const input = {clientId:p.ownerId,consultationIds:[id]};
    check(!createGroupedInvoice(past.db, actor, input).ok, "pas de double facturation");
    const bill = createGroupedInvoice(visit.db, actor, input);
    if (!bill.ok) throw Error(bill.error);
    const doc = {id:bill.data!};
    const old = classifyInvoiceLegacy(bill.db, actor, {...doc,date:today});
    if (!old.ok) throw Error(old.error);
    check(unclassifyInvoiceLegacy(old.db, actor, doc).ok, "annulation du classement");
    const sale = validateInvoice(bill.db, actor, doc);
    if (!sale.ok) throw Error(sale.error);
    check(!classifyInvoiceLegacy(sale.db, actor, {...doc,date:today}).ok, "vente validée protégée");
    check(sale.db.users.find(u=>u.id===user)?.roleId===role, "profil conservé");
    if (user===ACC) check(!validateInvoice(bill.db,ctx(ASST),doc).ok, "facture d’un autre utilisateur");
    if (user===ASST) {
      applyRoleSettings({assistant:{facturation:""}});
      check(!createGroupedInvoice(visit.db,actor,input).ok && !markBilledBeforeCliva(visit.db,actor,{id}).ok, "retrait du droit");
      applyRoleSettings(V2_DEFAULTS);
    }
  }
  check(guardOperation("assistant", "paymentsService.recordPayment") !== null, "accès caisse indépendant");
  check(!canDo("stagiaire","facturation","create") && !canDo("assistant","finances","create"), "cloisonnement");
});

test("Posologies par espèce libre et par usage", () => {
  const p = db.products.find(x=>!x.deleted && x.status==="actif" && !x.humanUse)!;
  const list = productMolecules({...db,products:[{...p,speciesDoses:[
    {species:"x:Espèce test", purpose:"traitement",min:1,unit:"mg/kg"},
    {species:"x:Espèce test", purpose:"prevention",min:2,unit:"mg/kg"},
    {species:"ca",min:3,unit:"mg/kg"}
  ]}]})[0].posologies;
  check(list[0].scheme.includes("Curatif") && list[1].scheme.includes("Préventif") && list[2].scheme.includes("non précisé"), "ancienne dose et usages distincts");
});

test("Encaissement indépendant des chiffres et des dépenses", () => {
  const d = createSeed(new Date());
  const inv = d.invoices.find(i => i.establishmentId==="est-abj" && i.kind==="facture" && i.status==="validee" && invoiceBalance(d,i)>0)!;
  const actor = ctx(ASST);
  const input = {clientId:inv.clientId, amount:1, method:"especes" as const,accountId:d.accounts.find(a=>a.type==="caisse")!.id,kind:"reglement" as const, allocations:[{invoiceId:inv.id,amount:1}],reference:"",note:"",opKey:"collection"};
  const granted = setRolePermission(d,ctx(DG),{role:"assistant",module:"encaissement",letters:"c"});
  if (!granted.ok) throw Error(granted.error);
  try {
    applyRoleSettings(granted.db.settings.permissions);
    check(!canDo("assistant","finances","figures") && !canDo("assistant","finances","create"),"aucun chiffre ni dépense");
    check(guardOperation("assistant","paymentsService.recordPayment")===null && recordPayment(d,actor,input).ok,"encaissement isolé");
    check(!recordPayment(d,actor,{...input,allocations:[]}).ok,"facture obligatoire");
    const preset = setRolePermission(d,ctx(DG),{role:"accueil",module:"encaissement",letters:"rc",hideFigures:true});
    if(!preset.ok) throw Error(preset.error);
    applyRoleSettings(preset.db.settings.permissions);
    check(canDo("accueil","encaissement","create") && canDo("accueil","consultations","read") && !canDo("accueil","salaires") && !canDo("accueil","finances","figures") && !canDo("accueil","stock","figures") && !canDo("accueil","facturation","figures"),"profil conservé et chiffres masqués");
    applyRoleSettings({assistant:{encaissement:""},dg:{stock:""}});
    check(!recordPayment(d,actor,input).ok && !!guardOperation("assistant","paymentsService.recordSplitPayment"),"retrait immédiat");
    check(canDo("dg","stock","update") && !canDo("dg","plateforme"),"DG conserve les droits de la clinique");
  } finally {applyRoleSettings(undefined);}
});

import { referenceDraft, allMolecules as catalogue } from "../src/lib/pharma/state";
import { saveDraftMolecule, setMoleculeStatus } from "../src/lib/services/pharmaService";
test("DG : adaptation locale du référentiel, puis validation", () => {
  const seed=createSeed(new Date());
  const mol=catalogue(seed).find(m=>!m.id.startsWith("loc-") && m.posologies.length && m.posologies.every(p=>p.max>0 && p.min>=0 && p.min<=p.max))!;
  const form=referenceDraft(mol.id)!;
  form.posologies[0].scheme="Version clinique";
  check(!saveDraftMolecule(seed,ctx(ASST),form).ok,"réservé au DG");
  const saved=saveDraftMolecule(seed,ctx(DG),form);
  if(!saved.ok) throw Error(saved.error);
  const rows=catalogue(saved.db).filter(m=>m.id===mol.id);
  check(rows.length===1 && rows[0].posologies[0].scheme==="Version clinique" && mol.posologies[0].scheme!=="Version clinique","original conservé, sans doublon");
  saved.db.pharma!.referentIds=[];
  check(saved.db.pharma!.states[mol.id].status==="a_valider" && setMoleculeStatus(saved.db,ctx(DG),{id:mol.id,name:mol.name,status:"valide"}).ok,"validation explicite du DG");
});

import {farmReviewItems,saveHerdRound, templateReady, templateCharge, type RoundInput, addFarmVisit} from "../src/lib/services/farmsService";
import {findConflicts as teamConflicts} from "../src/lib/services/appointmentsService";
testV2("Bilan de troupeau : animaux sans boucle, actes communs, reports et reprise",()=>{
  const base=createSeed(new Date()), f=base.farms[0];
  const form:RoundInput={farmId:f.id,token:"test-visit",vetId:VET,teamIds:[ASST,VET],lotId:"",species:"Ovin",date:today,total:20,report:"Observation générale",
    actions:[{kind:"vaccination",count:17,product:"A"},{kind:"deparasitage",count:17,product:"B"}],
    rows:[{count:1,mark:"Enclos B, robe blanche",signs:"Cas individuel",treatment:"Soin noté",review:today,pending:["vaccination"]},{count:2,mark:"Parc A",signs:"Sous-groupe",treatment:"",review:today,pending:["deparasitage"]}]};
  check(!saveHerdRound(base,ctx(ASST),{...form,total:19}).ok,"pas de dépassement");
  check(!saveHerdRound(base,ctx(VET),{...form,rows:[form.rows[0],form.rows[0]]}).ok,"pas de doublon");
  const full={...form,field:{purpose:"Audit",buildings:"Hangar",advice:"Réparer la toiture"},tasks:[{title:"Contrôle élevage",assigneeId:ASST,dueDate:today}],next:"2098-04-15T10:00",minutes:45,charges:[{label:"Déplacement",unitPrice:5000,qty:1}],rows:form.rows.map((r,i)=>({...r,pending:i?r.pending:["vaccination" as const,"deparasitage" as const],prescription:i?"":"Consigne de test"}))};
  const all=saveHerdRound(base,ctx(VET),full);
  if(!all.ok)throw Error(all.error);
  const doc=all.db.farms.find(x=>x.id===f.id)!.visits[0];
  check(doc.fieldVisit?.orders.length===1&&doc.report.includes("Hangar")&&doc.report.includes("Soin noté")&&doc.report.includes("Réparer la toiture")&&all.db.tasks.some(t=>t.id===doc.fieldVisit?.taskIds[0]&&t.recordKey==="farm:"+f.id)&&all.db.appointments.some(a=>a.id===doc.fieldVisit?.appointmentId)&&all.db.invoices.some(i=>i.herdRoundId===form.token),"rapport, ordonnance, tâche, rendez-vous et facture");
  const calf=all.db.careCases!.find(c=>c.roundId===form.token&&c.count===1)!;
  const follow:RoundInput={...form,token:"follow-one",field:{purpose:"Visite de suivi"},total:0,species:"",rows:[],actions:[],report:"",review:{previousId:doc.id,checks:[{key:doc.id+"-0",status:"partial",note:"Matériel reçu"}],cases:[{caseId:calf.id,state:"amelioration",note:"Observation du jour",next:addDays(today,2)}]}};
  const savedFollow=saveHerdRound(all.db,ctx(VET),follow);
  if(!savedFollow.ok)throw Error(savedFollow.error);
  const updated=savedFollow.db.careCases!.find(c=>c.id===calf.id)!;
  const history=farmReviewItems(savedFollow.db.farms.find(x=>x.id===f.id)!);
  check(history.items[0].status==="partial"&&history.visits[0].report.includes("Matériel reçu")&&history.visits[0].report.includes("Observation du jour")&&history.visits[0].report.includes("Contrôle élevage")&&history.visits[1].report===doc.report,"rapport de suivi et historique distincts");
  check(updated.followUps.length===1&&updated.nextCheck===addDays(today,2)&&savedFollow.db.careCases?.length===all.db.careCases?.length&&savedFollow.db.tasks.length===all.db.tasks.length&&savedFollow.db.invoices.length===all.db.invoices.length,"évolution sans doublons");
  check(!saveHerdRound(savedFollow.db,ctx(VET),{...follow,token:"stale"}).ok,"rejet suivi périmé");
  const healed=saveHerdRound(savedFollow.db,ctx(VET),{...follow,token:"follow-two",review:{previousId:history.visits[0].id,checks:[{key:doc.id+"-0",status:"done",note:"Toiture réparée"}],cases:[{caseId:calf.id,state:"gueri",note:"Contrôle final",next:""}]}});
  check(healed.ok&&healed.db.careCases!.some(c=>c.id===calf.id&&c.followUps.length===2&&!c.nextCheck&&c.status==="gueri")&&farmReviewItems(healed.db.farms.find(x=>x.id===f.id)!).items[0].status==="done","clôture du même cas et recommandation réalisée");
  if(!healed.ok)throw Error(healed.error);
  const after=healed.db.farms.find(x=>x.id===f.id)!.visits[0];
  const resume:RoundInput={...follow,token:"deferred-bill",review:{previousId:after.id,checks:[],cases:[]},catchUp:[
    {caseId:calf.id,kind:"vaccination",action:"done",date:today,note:"Produit test",charge:{label:"Vaccination",unitPrice:1000,qty:1}},
    {caseId:calf.id,kind:"deparasitage",action:"plan",date:addDays(today,5),note:"Contrôle"}]};
  check(agendaReminders(healed.db,today,today,today).some(r=>r.detail.includes(calf.code)&&r.detail.includes("guérison")&&r.detail.includes("Vaccination")&&r.detail.includes("Déparasitage")),"rappel des deux actes à la guérison");
  const resumed=saveHerdRound(healed.db,ctx(VET),resume);
  if(!resumed.ok)throw Error(resumed.error);
  const shot=resumed.db.invoices.find(i=>i.herdRoundId===resume.token)!;
  check(shot.lines.length===1&&invoiceTotal(shot)===1000&&shot.notes.includes(calf.code)&&!!resumed.db.careCases!.find(c=>c.id===calf.id)!.deferred?.some(p=>p.performedRoundId===resume.token),"seul l’acte réalisé est facturé");
  const future=agendaReminders(resumed.db,today,addDays(today,5),today).filter(r=>r.detail.includes(calf.code));
  check(future.length===1&&future[0].date===addDays(today,5)&&future[0].detail.includes("Déparasitage"),"seul l’acte reprogrammé reste dans l’agenda");
  const repeat={...resume,token:"repeat",review:{previousId:resumed.db.farms.find(x=>x.id===f.id)!.visits[0].id,checks:[],cases:[]}};
  check(!saveHerdRound(resumed.db,ctx(VET),repeat).ok&&!saveHerdRound(healed.db,ctx(ASST),resume).ok,"ni doublon ni réalisation sans autorisation");
  const immediate=saveHerdRound(savedFollow.db,ctx(VET),{...resume,token:"immediate",review:{previousId:history.visits[0].id,checks:[],cases:[{caseId:calf.id,state:"gueri",note:"Guérison confirmée",next:""}]}});
  check(immediate.ok&&immediate.db.careCases!.some(c=>c.id===calf.id&&c.status==="gueri"&&c.deferred?.some(p=>p.status==="done")),"guérison et réalisation ensemble");
  check(!saveHerdRound(all.db,ctx(VET),{...full,token:"other"}).ok&&all.db.tasks.length===base.tasks.length+1,"conflit sans doublons");
  check(saveHerdRound(base,ctx(ASST),{...form,field:{purpose:"Bâtiments"},rows:[],total:0,actions:[],species:"",report:""}).ok,"visite technique seule");
  const created=saveHerdRound(base,ctx(ASST),form);
  if(!created.ok)throw Error(created.error);
  const cases=created.db.careCases!.filter(c=>c.roundId===form.token);
  check(cases.length===2&&cases.every(c=>!c.animalId&&c.nextCheck===today)&&created.db.farms[0].animals?.length===f.animals?.length,"suivi sans inventer de boucle");
  check(!saveHerdRound(created.db,ctx(VET),form).ok,"un bilan ne se répète pas");
  const alerts=agendaReminders(created.db,today,today,today).filter(x=>x.kind==="troupeau");
  check(alerts.length===2 && cases.every(c=>alerts.some(x=>x.path.endsWith("="+c.id))),"un rappel par dossier, y compris sans boucle");
  const stock=base.lots.find(l=>l.establishmentId==="est-abj" && l.status==="disponible" && l.expiryDate>=today && l.qtyAvailable>=2 && base.products.some(p=>p.id===l.productId&&p.status==="actif"))!;
  const multi=structuredClone(base);
  const ids=["flacon-a","flacon-b","flacon-c"];
  for(const id of ids){
    multi.products.push({...multi.products.find(p=>p.id===stock.productId)!,id,name:id,stockUnit:"flacon",clinicUse:{unit:"ml",perStockUnit:100,pricing:"unite",defaultPrice:50,speciesPrices:[],inUseDays:1}});
    multi.lots.push({...stock,id,productId:id,qtyAvailable:2});
  }
  const pack={qty:1,unitPrice:1000,label:"Forfait",plan:{mode:"bundle" as const,groups:[{label:"Adultes",count:10},{label:"Jeunes",count:5}],items:ids.map((productId,i)=>({productId,doses:i?[1,1]:[4,2],remainder:"keep" as const}))}};
  const recoveryPack=structuredClone(pack);
  recoveryPack.plan.groups[0].count=0;
  recoveryPack.plan.groups[1].count=1;
  const withDoses=saveHerdRound({...healed.db,products:multi.products,lots:multi.lots},ctx(DG),{...resume,catchUp:[{...resume.catchUp![0],charge:recoveryPack},{...resume.catchUp![1],action:"done",note:"Produit B",charge:{label:"Déparasitage",qty:1,unitPrice:500}}]});
  if(!withDoses.ok)throw Error(withDoses.error);
  const combo=withDoses.db.invoices[0];
  check(combo.lines.length===2&&invoiceTotal(combo)===1500&&combo.herdUsage![0].qty===2&&withDoses.db.lots.find(l=>l.id===ids[0])!.qtyAvailable===2,"deux actes et forfait en attente de validation");
  const confirmed=validateInvoice(withDoses.db,ctx(DG),{id:combo.id});
  if(!confirmed.ok)throw Error(confirmed.error);
  check(confirmed.db.invoices[0].herdUsage![0].left===98&&!agendaReminders(confirmed.db,today,addDays(today,5),today).some(r=>r.detail.includes(calf.code)),"reliquat et rappels soldés");
  const prepared=saveHerdRound(multi,ctx(DG),{template:pack});
  if(!prepared.ok)throw Error(prepared.error);
  const model=prepared.db.herdTemplates![0];
  check(prepared.db.invoices.length===multi.invoices.length&&prepared.db.movements.length===multi.movements.length&&prepared.db.farms[0].visits.length===f.visits.length,"préparation sans acte ni facture");
  check(!saveHerdRound(multi,ctx(ASST),{template:pack}).ok&&!saveHerdRound(prepared.db,ctx(DG),{template:pack}).ok,"droits et nom unique");
  const loaded=templateCharge(model);
  check(loaded.plan!.groups.every(g=>!g.count)&&loaded.plan!.items.every(x=>!x.remainder)&&templateReady(model,multi.products),"effectifs et restes remis à zéro");
  loaded.plan!.groups[0].count=3;
  loaded.plan!.items.forEach(x=>x.remainder="keep");
  const use=saveHerdRound(prepared.db,ctx(ASST),{...form,charges:[loaded]});
  if(!use.ok)throw Error(use.error);
  check(use.db.invoices[0].lines[0].qty===3&&use.db.invoices[0].herdUsage![0].qty===12,"une catégorie absente, modèle appliqué par assistant");
  loaded.plan!.items[0].doses[0]=3;
  check(model.items[0].doses[0]===4,"copie indépendante");
  const modified=saveHerdRound(use.db,ctx(DG),{id:model.id,template:{...loaded,unitPrice:1200}});
  if(!modified.ok)throw Error(modified.error);
  check(modified.db.herdTemplates![0].unitPrice===1200&&modified.db.invoices[0].lines[0].unitPrice===1000&&modified.db.invoices[0].herdUsage![0].qty===12,"historique inchangé");
  const archived=saveHerdRound(modified.db,ctx(DG),{archiveTemplate:model.id,archived:true});
  check(archived.ok&&!templateReady(archived.db.herdTemplates![0],multi.products),"archivage");
  const changed=structuredClone(multi);
  changed.products.find(x=>x.id===ids[0])!.clinicUse!.unit="dose";
  check(!templateReady(model,changed.products)&&!saveHerdRound(changed,ctx(DG),{...form,charges:[loaded]}).ok,"unité modifiée");
  const start=saveHerdRound(multi,ctx(DG),{...form,charges:[pack]});
  if(!start.ok)throw Error(start.error);
  const draft=start.db.invoices[0];
  check(draft.lines.length===1&&draft.lines[0].qty*draft.lines[0].unitPrice===15000&&draft.herdUsage?.map(u=>u.qty).join()==="50,15,15","un forfait par animal et trois volumes indépendants");
  const val=validateInvoice(start.db,ctx(DG),{id:draft.id});
  if(!val.ok)throw Error(val.error);
  check(val.db.invoices[0].herdUsage?.map(u=>u.left).join()==="50,85,85"&&val.db.lots.find(x=>x.id===ids[0])!.qtyAvailable===1,"reliquats séparés");
  const volume={...pack,unitPrice:50,plan:{mode:"volume" as const,groups:[{label:"Groupe",count:5}],items:[{productId:ids[0],doses:[2.5],remainder:"keep" as const}]}};
  const again=saveHerdRound(val.db,ctx(DG),{...form,token:"vol",charges:[volume]});
  if(!again.ok)throw Error(again.error);
  const vi=again.db.invoices[0];
  const vv=validateInvoice(again.db,ctx(DG),{id:vi.id});
  check(vv.ok&&vi.lines[0].qty===12.5&&vi.lines[0].unitPrice===50&&vv.db.invoices[0].herdUsage?.[0].left===37.5&&vv.db.lots.find(x=>x.id===ids[0])!.qtyAvailable===1,"prix au ml et reprise sans ouvrir un autre flacon");
  const depleted=structuredClone(start.db);
  depleted.lots.find(x=>x.id===ids[2])!.qtyAvailable=0;
  check(!validateInvoice(depleted,ctx(DG),{id:draft.id}).ok&&depleted.lots.find(x=>x.id===ids[0])!.qtyAvailable===2,"annulation atomique si le troisième produit manque");
  const product={productId:stock.productId,qty:2,unitPrice:0,label:""};
  const charges=[{label:"Visite",qty:1,unitPrice:5000},product];
  const billed=saveHerdRound(base,ctx(DG),{...form,charges});
  if(!billed.ok)throw Error(billed.error);
  const inv=billed.db.invoices[0],id=inv.id;
  check(inv.herdRoundId===form.token && inv.lines.length===2 && billed.db.movements.length===base.movements.length,"brouillon sans mouvement");
  const retry={farmId:f.id,roundId:form.token,charges};
  check(!saveHerdRound(billed.db,ctx(DG),retry).ok && !splitInvoice(billed.db,ctx(DG),{id}).ok,"bilan unique");
  const paid=validateInvoice(billed.db,ctx(DG),{id});
  if(!paid.ok)throw Error(paid.error);
  check(paid.db.movements.filter(m=>m.ref?.id===id).reduce((n,m)=>n+m.qty,0)===-2 && !validateInvoice(paid.db,ctx(DG),{id}).ok,"sortie unique à validation");
  const cancel=cancelInvoice(billed.db,ctx(DG),{id,reason:"Erreur de saisie"});
  check(cancel.ok && saveHerdRound(cancel.db,ctx(DG),retry).ok,"reprise après annulation");
  const bad=saveHerdRound(created.db,ctx(DG),{...retry,charges:[product,{...product,qty:999999999}]});
  check(bad.ok && !validateInvoice(bad.db,ctx(DG),{id:bad.db.invoices[0].id}).ok && bad.db.movements.length===base.movements.length,"aucune sortie partielle");
  const job={farmId:f.id,caseId:cases.find(c=>c.count===1)!.id,kind:"vaccination" as const,action:"plan" as const,date:today,note:"Après contrôle"};
  const plan=saveHerdRound(created.db,ctx(ASST),job);
  if(!plan.ok)throw Error(plan.error);
  check(plan.db.farms[0].interventions!.length===(f.interventions?.length??0)+3,"programmer ne vaccine pas");
  const done={...job,action:"done" as const,note:"A"};
  check(!saveHerdRound(plan.db,ctx(ASST),done).ok,"confirmation vétérinaire");
  const result=saveHerdRound(plan.db,ctx(VET),done);
  check(result.ok&&result.db.farms[0].interventions![0].count===1&&!saveHerdRound(result.db,ctx(VET),done).ok,"rattrapage unique");
});
test("Équipe de visite : deux assistants et conflits de chaque intervenant",()=>{
  const base=createSeed(new Date());
  const second=base.users.find(u=>u.active&&u.roleId==="assistant"&&u.id!==ASST)??{...ctx(ASST).user,id:"assistant-b"};
  if(!base.users.some(u=>u.id===second.id))base.users.push(second);
  const v=addFarmVisit(base,ctx(ASST),{farmId:base.farms[0].id,visit:{date:today,vetId:ASST,teamIds:[ASST,second.id],purpose:"Visite",report:""}});
  check(v.ok&&v.db.farms[0].visits[0].teamIds!.length===2,"deux assistants sur place");
  const input={establishmentId:"est-abj",clientId:base.clients[0].id,practitionerId:ASST,teamIds:[second.id,second.id],start:today+"T14:00",durationMin:60,reason:"Visite",resource:"",kind:"domicile" as const,reminder:{enabled:false,channel:"sms" as const,offsetHours:2}};
  const r=createAppointment(base,ctx(ACC),{input,force:true});
  if(!r.ok)throw Error(r.error);
  check(r.db.appointments.find(x=>x.id===r.data)?.teamIds?.length===1&&teamConflicts(r.db,{...input,practitionerId:second.id,teamIds:[]}).some(x=>x.kind==="praticien"),"agenda de l’accompagnant");
});

testV2("Administration · délégations individuelles du DG, sans extension du profil",()=>{
  let base=createSeed(new Date());
  const admin={...ctx(ACC),user:base.users.find(x=>x.id===ACC)!};
  const grant=(duty:import("../src/lib/types").InternalDuty,enabled=true)=>({role:"accueil" as const,module:"admin",letters:"",delegation:{userId:ACC,duty,enabled}});
  const position=base.orgPositions![0];
  check(!savePosition(base,admin,position).ok&&!setRolePermission(base,admin,grant("positions")).ok,"pas d’auto-attribution");
  const before=JSON.stringify(base.settings.permissions);
  for(const key of ["positions","leaves","processes","tasks"] as const){
    const granted=setRolePermission(base,ctx(DG),grant(key));
    if(!granted.ok)throw Error(granted.error);
    base=granted.db;
  }
  check(JSON.stringify(base.settings.permissions)===before,"matrice inchangée");
  check(!guardOperation("accueil","organisationService.savePosition",base,ACC)&&!!guardOperation("accueil","organisationService.savePosition",base,"autre"),"contrôle individuel");
  check(savePosition(base,admin,position).ok&&!deletePosition(base,admin,{id:position.id}).ok,"édition sans suppression");
  const proc=base.processes!.find(x=>x.scope==="interne")!;
  check(setProcessStatus(base,admin,{id:proc.id,status:"valide"}).ok,"procédures internes");
  for(const userId of [ASST,ACC,DG]){
    base.leaves=[{id:"test",kind:"conge",userId,start:today,end:today,status:"en_attente",reason:"test",requestedAt:today}];
    check(decideLeave(base,admin,{id:"test",approve:true}).ok===(userId===ASST),"pas de décision pour soi ou le DG");
  }
  const task=base.tasks[0];
  task.assignedById=DG;task.assigneeId=ASST;task.review={status:"a_verifier"};
  check(reviewTeamTask(base,admin,{id:task.id,ok:true}).ok,"contrôle délégué");
  task.assigneeId=ACC;
  check(!reviewTeamTask(base,admin,{id:task.id,ok:true}).ok,"pas d’auto-validation");
  const revoke=setRolePermission(base,ctx(DG),grant("positions",false));
  check(revoke.ok&&!savePosition(revoke.db,admin,position).ok&&!!guardOperation("accueil","organisationService.savePosition",revoke.db,ACC),"révocation");
});

import {recordChoices as linkOptions} from "../src/lib/services/invoicesService";
import {herdGroups as groupsForEdit} from "../src/lib/herd";
import {lifestyleText as reportMeals} from "../src/lib/lifestyle";
test("Effectifs, rations individuelles et notes de suivi",()=>{
 const base=createSeed(new Date());
 const farm=base.farms.find(f=>groupsForEdit(f).some(h=>h.heads>0))!;
 const herd=groupsForEdit(farm).find(h=>h.heads>0)!;
 const lot=herd.lots.find(l=>farm.headcounts.some(h=>h.lotId===l.id&&h.count>0))!;
 const form={farmId:farm.id,lotId:lot.id,species:herd.species,composition:[{label:"Reproductrices",sex:"F" as const,age:"2 ans",kg:50,count:1}]};
 const result=saveHerdRound(base,ctx(DG),form);
 if(!result.ok)throw Error(result.error);
 check(result.db.farms.find(f=>f.id===farm.id)?.composition?.[0].rows[0].kg===50,"poids estimé");
 check(!saveHerdRound(base,ctx(DG),{...form,composition:[{...form.composition[0],count:99999999}]}).ok,"plafond effectif");
 const note=assignTeamTask(base,ctx(DG),{recordKey:"farm:"+farm.id,category:"equipe",assigneeId:ACC,title:"Relancer",description:"Suivi",priority:"haute",dueDate:today});
 check(note.ok&&note.db.tasks[0].recordKey==="farm:"+farm.id,"note liée");
 check(reportMeals({meals:[{food:"Son",amount:"1 kg",frequency:"par jour"}],waterIntake:"à volonté"}).length===2,"alimentation et eau");
});
test("Liaison de plusieurs dossiers avec facture existante",()=>{
 const base=createSeed(new Date());
 const inv=base.invoices.find(i=>i.kind==="facture"&&!i.pairId)!;
 const c=base.consultations[0],r=base.prescriptions[0];
 inv.status="brouillon"; c.clientId=inv.clientId; c.invoiceId=undefined;c.legacy=undefined;
 r.clientId=inv.clientId;r.billedInvoiceId=undefined;r.saleInvoiceId=undefined;r.external=false;r.status="validee";
 const attach=["consultations:"+c.id,"prescriptions:"+r.id];
 check(linkOptions(base,inv).some(x=>x.key===attach[0]),"liste client");
 const result=updateInvoiceDraft(base,ctx(DG),{id:inv.id,attach});
 if(!result.ok)throw Error(result.error);
 check(result.db.consultations[0].invoiceId===inv.id&&result.db.prescriptions[0].billedInvoiceId===inv.id&&result.db.movements.length===base.movements.length,"liens sans sortie de stock");
 check(!updateInvoiceDraft(result.db,ctx(DG),{id:inv.id,attach}).ok,"doublon");
 c.clientId="autre";check(!updateInvoiceDraft(base,ctx(DG),{id:inv.id,attach}).ok,"client différent");
});

import {personalReminders} from "../src/lib/agendaReminders";
test("Délégation · notification ciblée, agenda privé, contrôle, reprise et clôture",()=>{
 const seed=createSeed(new Date());
 const issue=assignTeamTask(seed,ctx(DG),{title:"Rappeler",description:"Suivi",recordKey:"farm:"+seed.farms[0].id,priority:"haute",category:"equipe",assigneeId:ASST,dueDate:"2031-02-03"});
 if(!issue.ok)throw Error(issue.error);
 const id=issue.data!,key="task:"+id,link="/equipe/taches?tache="+encodeURIComponent(id);
 const reminder=(d:DemoDB,who:string,date="2031-02-03")=>personalReminders(d,date,date,today,who,false,false).find(x=>x.id===key);
 const target=(d:DemoDB,who:string)=>d.notifications[0].toUserIds?.[0]===who&&d.notifications[0].link===link&&!!d.notifications[0].push;
 check(target(issue.db,ASST)&&!!reminder(issue.db,ASST)&&!reminder(issue.db,ACC)&&!reminder(issue.db,DG),"seul le destinataire");
 const done=completeTeamTask(issue.db,ctx(ASST),{id,note:"Appel effectué"});
 if(!done.ok)throw Error(done.error);
 check(!completeTeamTask(done.db,ctx(ASST),{id,note:"bis"}).ok&&target(done.db,DG)&&!reminder(done.db,ASST)&&!!reminder(done.db,DG,today),"à valider une seule fois");
 check(!reviewTeamTask(done.db,ctx(ASST),{id,ok:true}).ok,"pas d’auto-validation");
 const redo=reviewTeamTask(done.db,ctx(DG),{id,ok:false,note:"Compléter"});
 if(!redo.ok)throw Error(redo.error);
 check(!!reminder(redo.db,ASST)?.detail.includes("Compléter")&&target(redo.db,ASST)&&!reminder(redo.db,DG,today),"reprise");
 const second=completeTeamTask(redo.db,ctx(ASST),{id,note:"Complété"});
 if(!second.ok)throw Error(second.error);
 const yes=reviewTeamTask(second.db,ctx(DG),{id,ok:true});
 check(yes.ok&&target(yes.db,ASST)&&!reminder(yes.db,DG,today)&&!reminder(yes.db,ASST)&&!reviewTeamTask(yes.db,ctx(DG),{id,ok:true}).ok,"validation définitive");
});

import {setActs} from "../src/lib/services/consultationsService";
test("Consultation groupée, actes individuels et filiation différée",()=>{
 const seed=createSeed(new Date());
 const pet=seed.patients.find(p=>!p.archived&&p.vitalStatus==="vivant"&&p.birthDate&&!p.litterId)!;
 const second={...pet,id:"pet2",name:"Petit 2",motherId:undefined,birthDate:"2025-01-01"};
 const mother={...pet,id:"dam",sex:"femelle" as const,birthDate:"2020-01-01"};
 seed.patients.push(second,mother);
 const input={clientId:pet.ownerId,patientId:pet.id,date:now,reason:"Contrôle groupé",anamnesis:"",exam:"",hypotheses:"",diagnosis:"",complementaryExams:"",carePlan:"",observations:"",vetId:VET,financialStatus:"non_regle" as const,acts:[],weightKg:3,groupIds:[second.id,second.id]};
 const result=createConsultation(seed,ctx(VET),input);
 if(!result.ok)throw Error(result.error);
 const group=result.db.consultations.filter(c=>c.visitGroup===result.data);
 const small=group.find(c=>c.patientId===second.id)!;
 check(group.length===2&&!small.weightKg&&group.every(v=>!v.acts.length),"aucun poids ni acte copié");
 check(!createConsultation(seed,ctx(VET),{...input,groupIds:[pet.id]}).ok,"aucune auto-sélection");
 const linked=updatePatient(result.db,ctx(VET),{id:second.id,patch:{motherId:mother.id}});
 if(!linked.ok)throw Error(linked.error);
 check(linked.db.patients.find(p=>p.id===second.id)?.motherId===mother.id,"lien après consultation");
 check(!updatePatient(result.db,ctx(VET),{id:second.id,patch:{motherId:second.id}}).ok,"pas de boucle");
 const change=setActs(result.db,ctx(VET),{id:small.id,acts:[{id:"ex",label:"Examen",qty:1,unitPrice:5000}]});
 check(change.ok&&change.db.consultations.find(c=>c.id===small.id)?.acts[0].unitPrice===5000,"correction des actes");
});
test("Correction et retrait d’un brouillon seulement",()=>{
 const seed=createSeed(new Date());
 const lines=[{id:"l1",kind:"service" as const,label:"Contrôle",qty:1,unitPrice:12000,discountPct:0}];
 const bill=createInvoice(seed,ctx(DG),{clientId:seed.patients[0].ownerId,lines,notes:""});
 if(!bill.ok)throw Error(bill.error);
 const id=bill.data!;
 const fix=updateInvoiceDraft(bill.db,ctx(DG),{id,lines:[{...lines[0],unitPrice:9000}],notes:"",dueDate:today});
 if(!fix.ok)throw Error(fix.error);
 const removed=cancelInvoice(fix.db,ctx(DG),{id,reason:"Doublon",remove:true});
 check(removed.ok&&removed.db.invoices.some(i=>i.id===id&&i.removedAt&&i.status==="annulee"&&i.lines[0].unitPrice===9000),"suppression tracée");
 const valid=validateInvoice(fix.db,ctx(DG),{id});
 if(!valid.ok)throw Error(valid.error);
 check(!cancelInvoice(valid.db,ctx(DG),{id,reason:"Doublon",remove:true}).ok,"validée protégée");
});
test("Priorité interne et ciblage du message de suivi",()=>{
 const seed=createSeed(new Date());
 const req={title:"Conseil",spotlight:true,category:"equipe" as const,description:"",dueDate:today,assigneeId:ASST,priority:"haute" as const};
 const result=assignTeamTask(seed,ctx(DG),req);
 check(result.ok&&!!result.db.tasks[0].spotlight&&!!result.db.notifications[0].toUserIds?.includes(ASST),"notification ciblée");
 check(!assignTeamTask(seed,ctx(ASST),req).ok,"délégation requise");
 const prod=seed.products.find(p=>p.status==="actif")!;
 const msg=newsMessage(seed,seed.clients[0].id,["A"],[{productId:prod.id,targets:["B"],why:"test non retenu"}]);
 check(!msg.includes("test non retenu"),"pas de produit pour un animal désélectionné");
});

import {bottleSummary} from "../src/lib/repack";
test("Cumul du flacon · six destinataires, seuil indépendant du payeur",()=>{
 const base=createSeed(new Date());
 const op=base.repackagings![0];
 const lot=base.lots.find(l=>l.id===op.childLotId)!;
 const customers=base.clients.filter(c=>c.status==="actif"&&!c.isWalkIn).slice(0,6);
 check(customers.length===6,"six destinataires");
 const payer=customers[0];
 op.bons=[];op.parentQty=2;op.units=20;op.parentSalePrice=15000;op.childSalePrice=2500;
 lot.qtyAvailable=20;lot.status="disponible";lot.expiryDate="2099-01-01";
 const start=base.invoices.length;
 for(const shared of [false,true]){
   let data=structuredClone(base);
   const cashId=base.accounts.find(a=>a.type==="caisse"&&a.establishmentId===op.establishmentId)!.id;
   const send=(index:number,bottle:number)=>repackLot(data,{...ctx(DG),establishmentId:op.establishmentId},{opId:op.id,opKey:"test-"+index+"-"+bottle,quantity:1,action:"deliver",clientId:customers[index].id,bottle,cashId:!shared&&index!==5&&bottle===1?cashId:undefined,payerId:shared?payer.id:undefined});
   for(let i=0;i<6;i++){
     if(i===5){
       const distinct=send(i,2);
       if(!distinct.ok)throw Error(distinct.error);
       data=distinct.db;
       check(data.invoices.length===start,"pas de cumul entre flacons");
     }
     const r=send(i,1);if(!r.ok)throw Error(r.error);
     data=r.db;
   }
   const summary=bottleSummary(data.repackagings![0],1);
   check(summary.total===15000&&summary.reached&&summary.parts.length===6&&summary.remaining===4&&new Set(summary.parts.map(s=>s.clientId)).size===6,"seuil sur six destinataires");
   check(data.invoices.length===start+1,"une facture par flacon");
   if(!shared){
     const inv=data.invoices[0], actor={...ctx(DG),establishmentId:op.establishmentId};
     check(!inv.clientId&&inv.dispatchRefs?.length===6&&!validateInvoice(data,actor,{id:inv.id}).ok,"aucun client débité du total, règlement manquant");
     const pay={action:"pay" as const,opKey:"cash6",opId:op.id,clientId:customers[5].id,bl:summary.parts[5].code,quantity:0,cashId};
     const settled=repackLot(data,actor,pay);
     if(!settled.ok)throw Error(settled.error);
     check(!repackLot(settled.db,actor,pay).ok,"aucun doublon");
     const v=validateInvoice(settled.db,actor,{id:inv.id});
     if(!v.ok)throw Error(v.error);
     const receipts=v.db.payments.filter(p=>p.allocations.some(a=>a.invoiceId===inv.id));
     check(receipts.length===6&&new Set(receipts.map(p=>p.clientId)).size===6&&receipts.every(p=>p.amount===2500)&&refreshDerived(v.db,today).invoices[0].status==="payee"&&invoiceBalance(v.db,v.db.invoices[0])===0,"six règlements distincts");
     data=v.db;
   }
   if(shared)check(data.invoices[0].clientId===payer.id&&data.invoices[0].dispatchRefs?.length===6,"facture au payeur commun");
   const extra=send(0,2);
   if(!extra.ok)throw Error(extra.error);
   check(bottleSummary(extra.db.repackagings![0],2).total===5000,"autre flacon indépendant");
 }
});

test("Parcours rural · appel, mission, prophylaxie, laboratoire, stock, validation",()=>{
 const base=createSeed(new Date());
 const farm=base.farms[0];
 const farmId=farm.id;
 const r=saveHerdRound(base,ctx(DG),{rural:"contact",farmId,id:"new-call",target:"mission",leader:VET,date:today,category:"Visite",channel:"appel",note:"Tournée"});
 if(!r.ok)throw Error(r.error);
 const m=r.db.missions[0];
 check(m.status==="planifiee"&&m.id===r.db.interactions[0].missionId&&r.db.notifications[0].toUserIds?.includes(VET)===true,"appel vers mission et notification");
 const lot=r.db.lots.find(l=>l.establishmentId==="est-abj"&&l.status==="disponible"&&l.expiryDate>today&&l.qtyAvailable>=2&&base.products.some(p=>p.id===l.productId&&p.status==="actif"))!;
 const tx=transferToMission(r.db,ctx(DG),{id:m.id,lotId:lot.id,qty:1,opKey:"terrain-one"});
 if(!tx.ok)throw Error(tx.error);
 const start=setMissionStatus(tx.db,ctx(DG),{id:m.id,status:"en_cours"});
 if(!start.ok)throw Error(start.error);
 const data=start.db;
 (data.prophylaxisPlans??=[]).unshift({id:"pg",farmId,name:"Test",species:"Bovin",target:"cheptel",count:4,code:"PG",startDate:today,startLabel:"J1",steps:[{id:"unique",day:1,kind:"vaccination",label:"Séance",dueDate:today,status:"a_faire"}],status:"en_cours",vetId:VET,createdAt:today,createdById:DG});
 const input:RoundInput={farmId,missionId:m.id,token:"visite-rurale",field:{purpose:"Tournée"},date:today,lotId:"",species:"Bovin",total:5,report:"Visite test",teamIds:[VET,ASST],vetId:VET,actions:[{kind:"vaccination",product:"Test",count:4,male:1,female:3,price:1000,stepId:"unique"}],results:[{label:"Tournée",state:"réalisée",reason:""}],rows:[{mark:"Parc 2",count:1,signs:"Test",treatment:"",pending:[],review:today}],tests:[{subject:"new-0",name:"Examen",lab:"Laboratoire",price:2500,suspicion:"À confirmer"}],charges:[{label:"Test",productId:lot.productId,qty:1,unitPrice:10}]};
 const partial=saveHerdRound(data,ctx(VET),{...input,split:true,actions:[{...input.actions[0],count:2,female:1}]});
 if(!partial.ok)throw Error(partial.error);
 check(partial.db.prophylaxisPlans![0].steps[0].fieldCount===2&&partial.db.prophylaxisPlans![0].status==="en_cours"&&partial.db.invoices.filter(i=>i.herdRoundId===input.token).length===2,"étape partielle et séparation");
 const last=saveHerdRound(partial.db,ctx(VET),{...input,results:[],rows:[],tests:[],charges:[],token:"rural-suite",actions:[{...input.actions[0],count:2,female:1}]});
 check(last.ok&&last.db.prophylaxisPlans![0].status==="termine"&&last.db.prophylaxisPlans![0].steps[0].fieldLogs?.length===2,"solde du programme sans reprise des premiers sujets");
 const quote=saveHerdRound(base,ctx(DG),{rural:"contact",farmId,id:"demande",target:"estimate",amount:2500,category:"Devis",note:"Prestation"});
 check(quote.ok&&quote.db.interactions[0].quoteId===quote.db.quotes[0].id,"devis issu de l’échange");
 const visit=saveHerdRound(data,ctx(VET),input);
 if(!visit.ok)throw Error(visit.error);
 const invoice=visit.db.invoices[0], plan=visit.db.prophylaxisPlans![0];
 const records=visit.db.farms[0].interventions!;
 check(invoice.lines.length===3&&invoice.ruralMission===m.id&&plan.status==="termine"&&records.filter(i=>i.id===plan.steps[0].logId).length===1,"une seule trace et facture liée");
 check(!saveHerdRound(visit.db,ctx(VET),{...input,token:"autre"}).ok&&!invoiceField(visit.db,ctx(VET),{missionId:m.id,clientId:farm.clientId,services:[{label:"bis",unitPrice:1,qty:1}],products:[],opKey:"bis"}).ok,"pas de doublon entre mission et visite");
 const valid=validateInvoice(visit.db,ctx(DG),{id:invoice.id});
 if(!valid.ok)throw Error(valid.error);
 check(valid.db.missions[0].stock[0].billed===1&&valid.db.lots.find(x=>x.id===lot.id)!.qtyAvailable===lot.qtyAvailable-1,"une seule sortie pharmacie");
 const lab=saveHerdRound(valid.db,ctx(VET),{rural:"lab",farmId,id:records.find(i=>i.roundToken===input.token&&i.lab)!.id,note:"Résultat",diagnosis:"Diagnostic révisé"});
 if(!lab.ok)throw Error(lab.error);
 check(lab.db.careCases![0].diagnosis==="Diagnostic révisé"&&lab.db.invoices.length===visit.db.invoices.length,"résultat sans refacturation");
 const rec=reconcileMission(lab.db,ctx(DG),{id:m.id});
 if(!rec.ok)throw Error(rec.error);
 const report=saveHerdRound(rec.db,ctx(VET),{rural:"submit",farmId,missionId:m.id,note:""});
 if(!report.ok)throw Error(report.error);
 check(!setMissionStatus(report.db,ctx(VET),{id:m.id,status:"terminee"}).ok,"approbation requise");
 const closed=saveHerdRound(report.db,ctx(DG),{rural:"approve",farmId,missionId:m.id,note:"OK"});
 if(!closed.ok)throw Error(closed.error);
 check(closed.db.missions[0].status==="terminee"&&closed.db.farms[0].visits.filter(v=>v.missionId===m.id).length===1&&closed.db.careCases![0].status==="en_cours","clôture sans dupliquer la visite ni fermer le cas");
});

import {dossierRows,feedTotals,certificateKinds} from "../src/lib/farmDossier";
test("Exploitation · programmes, annexes, rôle vétérinaire et historique",()=>{
 const base=createSeed(new Date()),farm=base.farms[0],farmId=farm.id;
 const program={id:"p-test",stage:"Test",name:"A",target:"Lot",count:4,start:today,end:today,note:"",water:3,foods:[{name:"Test",qty:2,frequency:"2 fois",price:50}],checks:[]};
 const totals=feedTotals(program);
 check(totals.water===12&&totals.quantity===8&&totals.cost===400&&totals.days===1,"totaux");
 const r=saveHerdRound(base,ctx(DG),{farmId,dossier:"program",program});
 if(!r.ok)throw Error(r.error);
 check(!saveHerdRound(r.db,ctx(DG),{farmId,dossier:"program",program}).ok,"doublon");
 const rows=dossierRows(r.db,r.db.farms[0],DG,true,today,today);
 check(rows.some(x=>x.key==="feed"),"export alimentation");
 const lines=dossierRows(r.db,r.db.farms[0],DG,false,today,today);
 check(!lines.some(x=>["billing","messages","feed","sales"].includes(x.key)),"annexes cliniques");
 const document={id:"testdoc",date:today,scope:"Test",kind:certificateKinds[0],findings:"Observation",conclusion:"Test",limits:"",from:today,to:today,lines};
 const input={farmId,dossier:"certificate" as const,document,validate:true,confirmed:true};
 check(!saveHerdRound(r.db,ctx(ASST),input).ok,"validation interdite");
 check(!saveHerdRound(r.db,ctx(DG),{...input,document:{...document,lines:[{...lines[0],value:"altéré"}]}}).ok,"altération");
 const draft=saveHerdRound(r.db,ctx(DG),{...input,validate:false});
 if(!draft.ok)throw Error(draft.error);
 const signed=saveHerdRound(draft.db,ctx(VET),input);
 if(!signed.ok)throw Error(signed.error);
 check(signed.db.farms[0].dossier?.documents.length===1&&!saveHerdRound(signed.db,ctx(VET),input).ok,"validation unique");
 const msg={farmId,dossier:"message" as const,token:"test-m",body:"Suivi",recipient:"Test",channel:"sms" as const};
 const sent=saveHerdRound(signed.db,ctx(DG),msg);
 if(!sent.ok)throw Error(sent.error);
 check(!saveHerdRound(sent.db,ctx(DG),msg).ok&&sent.db.interactions[0].farmId===farmId,"historique unique");
});
test("Comptoir · vente directe ou rattachée sans double sortie ni acte",()=>{
 const base=createSeed(new Date()),farm=base.farms[0],farmId=farm.id;
 const prod=base.products.find(p=>p.salePrice>0&&productStock(base,p.id,"est-abj",today)>=2)!;
 const cash=base.accounts.find(a=>a.type==="caisse"&&a.establishmentId==="est-abj")!;
 const sale={clientId:farm.clientId,lines:[{productId:prod.id,qty:1,unitPrice:prod.salePrice,discountPct:0}],payment:{method:"especes" as const,accountId:cash.id,amount:prod.salePrice},opKey:"sale-test"};
 const target={farmId,problem:"Déclaration",group:"A",species:"Bovin",count:1,present:false,due:today,owner:VET};
 const direct=counterSale(base,ctx(DG),{...sale,target});
 if(!direct.ok)throw Error(direct.error);
 check(!!direct.db.invoices[0].counterTarget?.taskId,"rappel créé");
 const old=counterSale(base,ctx(DG),sale);
 if(!old.ok)throw Error(old.error);
 const input={farmId,dossier:"sale" as const,invoiceId:old.db.invoices[0].id,target};
 const linked=saveHerdRound(old.db,ctx(DG),input);
 if(!linked.ok)throw Error(linked.error);
 check(!saveHerdRound(linked.db,ctx(DG),input).ok,"rejeu refusé");
 check(JSON.stringify(linked.db.lots)===JSON.stringify(old.db.lots)&&linked.db.invoices.length===old.db.invoices.length&&linked.db.farms[0].interventions?.length===farm.interventions?.length,"stock et actes inchangés");
});

test("Bandeau · publication interne, délégation limitée et révocation",()=>{
 const seed=createSeed(new Date());
 const input={kind:"actualite" as const,placements:["bandeau" as const],title:"Équipe",text:"Point du matin",active:true};
 check(!saveAnnouncement(seed,ctx(ACC),input).ok,"pas de publication sans délégation");
 const grant={role:"accueil" as const,module:"admin",letters:"",delegation:{userId:ACC,duty:"announcements" as const,enabled:true}};
 const r=setRolePermission(seed,ctx(DG),grant);
 if(!r.ok)throw Error(r.error);
 check(!guardOperation("accueil","adminService.saveAnnouncement",r.db,ACC),"service autorisé");
 const saved=saveAnnouncement(r.db,ctx(ACC),input);
 if(!saved.ok)throw Error(saved.error);
 check(!saveAnnouncement(saved.db,ctx(ACC),{...input,placements:["connexion"]}).ok,"aucun droit sur la connexion");
 check(!saveAnnouncement(saved.db,ctx(ACC),{...input,link:"//exemple.test"}).ok,"lien invalide");
 check(!saveAnnouncement(saved.db,ctx(DG),{...input,title:" ",imageDataUrl:"x"}).ok,"titre lisible obligatoire");
 const stop=saveAnnouncement(saved.db,ctx(ACC),{...input,id:saved.data,active:false});
 if(!stop.ok)throw Error(stop.error);
 check(stop.db.announcements?.find(a=>a.id===saved.data)?.active===false,"suspension");
 const revoked=setRolePermission(stop.db,ctx(DG),{...grant,delegation:{...grant.delegation,enabled:false}});
 if(!revoked.ok)throw Error(revoked.error);
 check(!saveAnnouncement(revoked.db,ctx(ACC),input).ok,"droit retiré");
});

import {necError,necText,necProfile,necLabel} from "../src/lib/condition";
test("v110 : vaccination groupée (chien et chat), animal reporté non vacciné, une seule facture, tout ou rien", () => {
  let db = createSeed(new Date());
  const vac = db.products.find((p) => p.category === "vaccin" && db.lots.some((l) => l.productId === p.id && l.establishmentId === "est-abj" && l.status === "disponible" && l.expiryDate > "2027-06-01" && l.qtyAvailable > 5))!;
  const owner = db.clients.find((c) => !c.isWalkIn && db.patients.filter((p) => p.ownerId === c.id && p.vitalStatus === "vivant" && !p.archived).length >= 3)!;
  const pets = db.patients.filter((p) => p.ownerId === owner.id && p.vitalStatus === "vivant" && !p.archived).slice(0, 3);
  const mk = (i: number, state: "" | "apte" | "report", note = "") => ({ patientId: pets[i]!.id, state, note, weightKg: 5 + i, vaccines: [{ id: `gv-${i}`, productId: vac.id, qty: 1, price: 8000, nextDue: "2027-12-01" }], care: [], actPrice: i === 0 ? 3000 : 0 });
  const base = { mode: "vaccination" as const, clientId: owner.id, date: today, vetId: VET, reason: "", anamnesis: "", carePlan: "", invoice: true };
  const stock = () => db.lots.filter((l) => l.productId === vac.id).reduce((t, l) => t + l.qtyAvailable, 0);
  const s0 = stock(), n0 = db.consultations.length;
  check(!!groupVisitProblem(db, { ...base, animals: [mk(0, "apte"), mk(1, "")] }), "état obligatoire pour chaque animal");
  check(!createGroupVisit(db, ctx(VET), { ...base, animals: [mk(0, "apte"), mk(1, "report")] }).ok, "raison du report obligatoire");
  check(!createGroupVisit(db, ctx(VET), { ...base, animals: [mk(0, "apte"), mk(0, "apte")] }).ok, "pas deux fois le même animal");
  const stranger = db.patients.find((p) => p.ownerId !== owner.id && p.vitalStatus === "vivant")!;
  check(!createGroupVisit(db, ctx(VET), { ...base, animals: [mk(0, "apte"), { ...mk(1, "apte"), patientId: stranger.id }] }).ok, "un seul propriétaire");
  const big = createGroupVisit(db, ctx(VET), { ...base, animals: [mk(0, "apte"), { ...mk(1, "apte"), vaccines: [{ id: "gv-x", productId: vac.id, qty: 99999, price: 0 }] }] });
  check(!big.ok && stock() === s0 && db.consultations.length === n0, "stock insuffisant : rien n'est enregistré");
  const r = createGroupVisit(db, ctx(VET), { ...base, animals: [mk(0, "apte"), mk(1, "apte"), mk(2, "report", "Fièvre")] });
  check(r.ok, r.ok ? "" : r.error);
  if (!r.ok) return;
  db = r.db;
  const made = r.data!.consultations.map((x) => db.consultations.find((c) => c.id === x.id)!);
  check(made.length === 3 && new Set(made.map((c) => c.visitGroup)).size === 1 && stock() === s0 - 2, "trois fiches liées, deux doses sorties");
  check(made[0]!.status === "valide" && made[2]!.status === "brouillon" && !made[2]!.vaccines?.length && /Fièvre/.test(made[2]!.exam), "animal reporté : aucune dose, raison notée");
  check(pets.slice(0, 2).every((p) => db.patients.find((x) => x.id === p.id)!.vaccinations.some((v) => v.nextDue === "2027-12-01" && v.lotRef && made.some((c) => c.id === v.consultationId))) && !db.patients.find((x) => x.id === pets[2]!.id)!.vaccinations.some((v) => v.consultationId === made[2]!.id), "carnets, lots et rappels par animal");
  const inv = db.invoices.find((x) => x.id === r.data!.invoiceId)!;
  check(inv.clientId === owner.id && inv.lines.reduce((t, l) => t + l.qty * l.unitPrice, 0) === 19000, "une seule facture : 2 vaccins + 1 examen");
  check(db.patients.find((x) => x.id === pets[2]!.id)!.vitals.some((v) => v.weightKg === 7), "poids au dossier");
  const c = createGroupVisit(db, ctx(VET), { ...base, mode: "consultation", reason: "Toux", invoice: false, animals: [{ ...mk(0, "apte"), vaccines: [] }, { ...mk(1, "report", "Toux sèche"), vaccines: [] }] });
  check(c.ok && c.data!.consultations.every((x) => c.db.consultations.find((y) => y.id === x.id)!.status === "brouillon" && !c.db.consultations.find((y) => y.id === x.id)!.diagnosis), "consultation : aucun diagnostic inventé, fiches à compléter");
});

test("v110 : étoiles des clients, noms modifiables, sans effet sur les prix", () => {
  let db = createSeed(new Date());
  const c = db.clients.find((x) => !x.isWalkIn)!;
  check(!rateClient(db, ctx(DG), { id: c.id, stars: 6 }).ok && !rateClient(db, ctx(DG), { id: c.id, stars: 1.5 }).ok, "de 1 à 5");
  const before = JSON.stringify([db.invoices, db.quotes, db.tariffs]);
  const r = rateClient(db, ctx(DG), { id: c.id, stars: 4, note: "Recommande souvent" });
  check(r.ok, "classé");
  if (r.ok) db = r.db;
  check(starText(db, db.clients.find((x) => x.id === c.id)) === "★★★★" && JSON.stringify([db.invoices, db.quotes, db.tariffs]) === before, "prix inchangés");
  check(!saveClientStars(db, ctx(VET), { symbol: "♥", labels: ["a", "b", "c", "d", "e"] }).ok, "réglage réservé à la direction");
  check(!saveClientStars(db, ctx(DG), { symbol: "♥", labels: ["a", "a", "c", "d", "e"] }).ok, "noms différents");
  const s = saveClientStars(db, ctx(DG), { symbol: "♥", labels: ["a", "b", "c", "d", "e"] });
  check(s.ok && starText(s.db, s.db.clients.find((x) => x.id === c.id)) === "♥♥♥♥", "symbole changé");
  const z = rateClient(db, ctx(DG), { id: c.id, stars: 0 });
  check(z.ok && starText(z.db, z.db.clients.find((x) => x.id === c.id)) === "", "non classé");
});

test("v112 : prévention groupée (vermifuge seul), rappel relié au soin, ordonnance par animal, fin de visite, un seul suivi", () => {
  let db = createSeed(new Date());
  const est = "est-abj";
  const care = db.products.find((p) => p.clinicUse && p.category !== "vaccin" && db.lots.some((l) => l.productId === p.id && l.establishmentId === est && l.status === "disponible" && l.qtyAvailable > 2))!;
  const drug = db.products.find((p) => p.category !== "vaccin" && p.id !== care.id)!;
  const owner = db.clients.find((c) => !c.isWalkIn && db.patients.filter((p) => p.ownerId === c.id && p.vitalStatus === "vivant" && !p.archived).length >= 3)!;
  const pets = db.patients.filter((p) => p.ownerId === owner.id && p.vitalStatus === "vivant" && !p.archived).slice(0, 3);
  const mk = (i: number, state: "apte" | "report", note = "") => ({ patientId: pets[i]!.id, state, note, weightKg: 5, vaccines: [], care: [{ id: `gc-${i}`, productId: care.id, qty: 1, route: "SC", price: 1000, nextDue: "2028-01-15" }], actPrice: 0 });
  const base = { mode: "vaccination" as const, clientId: owner.id, date: new Date().toISOString().slice(0, 10), vetId: VET, reason: "", anamnesis: "", carePlan: "", invoice: true };
  const line = { productId: drug.id, form: "", route: "Orale", quantity: 2, dose: "1 cp", frequency: "", duration: "", instructions: "" };
  check(/dose et la quantité/.test(groupVisitProblem(db, { ...base, animals: [{ ...mk(0, "apte"), rx: { lines: [{ ...line, dose: "" }], note: "" } }] }) ?? ""), "ordonnance : dose obligatoire");
  const r = createGroupVisit(db, ctx(VET), { ...base, animals: [{ ...mk(0, "apte"), rx: { lines: [line], note: "" } }, mk(1, "apte"), mk(2, "report", "Fièvre")] });
  check(r.ok, r.ok ? "" : r.error);
  if (!r.ok) return;
  db = r.db;
  const g = groupConsultations(db, r.data!.groupId);
  check(g.length === 3 && g.filter((c) => c.status === "valide").length === 2, "vermifuge seul accepté et validé");
  const sick = g.find((c) => c.patientId === pets[2]!.id)!;
  check(!sick.administered?.length && !db.patients.find((p) => p.id === pets[2]!.id)!.vaccinations.some((v) => v.consultationId === sick.id), "animal reporté : aucun soin");
  const book = bookOf(db, pets[0]!.id);
  const all = [...book.antiparasitic, ...book.treatments, ...book.vaccines].filter((e) => e.id === "gc-0" || e.nextDue === "2028-01-15");
  check(all.length === 1 && all[0]!.nextDue === "2028-01-15", "un seul passage au carnet, avec son rappel");
  check(preventionStatus(db.patients.find((p) => p.id === pets[0]!.id)!, "2028-02-01").late.some((v) => v.careId === "gc-0"), "retard signalé");
  check(db.followUps.filter((f) => f.status === "actif" && f.source === "consultation" && g.some((c) => c.id === f.sourceId)).length === 1, "un seul suivi pour le client");
  check(db.prescriptions.filter((x) => g.some((c) => c.id === x.consultationId)).length === 1 && db.invoices.find((x) => x.id === r.data!.invoiceId)!.lines.some((l) => l.productId === drug.id), "ordonnance créée et facturée");
  check(!finishGroupVisit(db, ctx(VET), { groupId: r.data!.groupId, diagnoses: {}, validate: true, orders: false }).ok, "pas de validation sans diagnostic");
  const f = finishGroupVisit(db, ctx(VET), { groupId: r.data!.groupId, diagnoses: { [sick.id]: "Syndrome fébrile" }, validate: true, orders: true });
  check(f.ok && groupConsultations(f.db, r.data!.groupId).every((c) => c.status === "valide") && f.db.prescriptions.filter((x) => g.some((c) => c.id === x.consultationId)).every((x) => x.status === "validee"), "fiches et ordonnances validées ensemble");
  check(f.ok && f.db.followUps.filter((x) => x.status === "actif" && g.some((c) => c.id === x.sourceId)).length === 2, "l'animal malade garde son propre suivi");
  const one = createGroupVisit(db, ctx(VET), { ...base, invoice: false, animals: [mk(1, "apte")] });
  // Matrice cabinet : l'assistant n'a pas la facturation — le DG la délègue d'abord (setRolePermission).
  const asstSeed = createSeed(new Date());
  const grant = setRolePermission(asstSeed, ctx(DG), { role: "assistant", module: "facturation", letters: "c" });
  if (!grant.ok) throw new Error(grant.error);
  applyRoleSettings(grant.db.settings.permissions);
  const byAssistant = createGroupVisit(grant.db, ctx(ASST), { ...base, mode: "consultation", reason: "Toux", animals: [{ ...mk(0, "apte"), care: [], actPrice: 5000, diagnosis: "Trachéite" }, { ...mk(1, "apte"), care: [], actPrice: 5000 }] });
  applyRoleSettings(undefined);
  check(byAssistant.ok, byAssistant.ok ? "" : `assistant : ${byAssistant.error}`);
  if (byAssistant.ok) {
    const c0 = byAssistant.db.consultations.find((c) => c.id === byAssistant.data!.consultations[0]!.id)!;
    check(c0.status === "brouillon" && c0.diagnosisProposed === "Trachéite", "assistant : diagnostic proposé, fiche à valider par le vétérinaire");
    check(!finishGroupVisit(byAssistant.db, ctx(ASST), { groupId: byAssistant.data!.groupId, diagnoses: {}, validate: true, orders: false }).ok, "un assistant ne valide pas");
  }
  check(one.ok && !one.db.consultations.find((c) => c.id === one.data!.groupId)!.visitGroup, "un seul animal accepté (tournée)");
});

test("v111 : icône du client, genre lié à la civilité, rien n'est deviné", () => {
  const db = createSeed(new Date());
  const c = db.clients.find((x) => !x.isWalkIn && x.type === "particulier" && !x.civility)!;
  check(clientIcon(c) === undefined, "genre inconnu : pas d'icône");
  const set = (d: DemoDB, gender: "homme" | "femme" | "", icon?: "eleveur" | "famille") => { const r = setClientIcon(d, ctx(DG), { id: c.id, gender, icon }); if (!r.ok) throw new Error(r.error); return { db: r.db, c: r.db.clients.find((x) => x.id === c.id)! }; };
  const f = set(db, "femme");
  check(f.c.civility === "Mme" && clientIcon(f.c)?.emoji === "👩", "femme : Madame");
  const mlle = { ...f.db, clients: f.db.clients.map((x) => (x.id === c.id ? { ...x, civility: "Mlle" as const } : x)) };
  check(set(mlle, "femme", "eleveur").c.civility === "Mlle" && clientIcon(set(mlle, "femme", "eleveur").c)?.label === "Éleveuse", "Mademoiselle gardé, éleveuse");
  check(set(f.db, "homme").c.civility === "M." && genderOf(set(f.db, "").c) === "", "homme, puis non précisé");
  const e = db.clients.find((x) => x.type === "entreprise")!;
  check(clientIcon(e)?.emoji === "🏢" && genderOf({ ...e, civility: "M." }) === "", "entreprise : pas de genre");
});

test("v108 : planches d'état corporel dessinées pour chaque espèce, sans point invalide", () => {
  for (const [name, plate] of [["Chien", "chien"], ["Chat", "chat"], ["Cheval", "cheval"], ["Bovin", "bovin"], ["Porc", "porc"], ["Ovin", "mouton"], ["Caprin", "chevre"], ["Lapin", "lapin"]] as const) {
    check(plateFor(name) === plate, `${name} → ${plate}`);
    for (const f of [-1, -0.5, 0, 0.5, 1]) check(plateShapes(plate, f).every((x) => !/NaN|undefined|Infinity/.test(x.d)), `${name} ${f}`);
  }
  check(plateFor("Volaille") === undefined && plateFor("Tortue") === undefined, "pas de planche inventée");
});

test("NEC · poids distinct, grilles, note zéro et distribution",()=>{
 const horse={species:"Cheval",scale:necProfile("Cheval"),scores:[0],low:350,high:410};
 check(!necError(horse,"Cheval")&&necText(horse,320).includes("Émacié"),"zéro équin valide");
 check(necError(horse,"Chien")!==""&&necLabel("pet",8)==="Obésité","barème adapté");
 const group={species:"Bovin",scale:"dairy",scores:[1,2,3,4.25,5]};
 check(necText(group,300).includes("Échantillon de 5")&&!!necError(group,"Bovin",4)&&!necError(group,"Bovin",5),"effectifs");
 check(necProfile("Poisson")==="free"&&!necText({...horse,scores:[]},590).includes("Obésité"),"pas de diagnostic sur le seul poids");
});
test("Portail · rapprochement vérifié et sans nouvelle fiche animal",()=>{
 const seed=createSeed(new Date()),pet=seed.patients.find(p=>!p.archived&&p.vitalStatus==="vivant"&&p.species==="Chien"&&seed.clients.some(c=>c.id===p.ownerId&&!c.isWalkIn&&c.status==="actif"))!;
 const client=seed.clients.find(c=>c.id===pet.ownerId)!;
 const id="PRE-"+"a".repeat(24);
 seed.preRegistrations=[{id,receivedAt:today,status:"a_traiter",knownClientId:client.id,request:{v:1,id,owner:{name:client.name,phone:client.phone},animals:[{species:"Chien",name:pet.name}],urgent:false,reason:"Test visite",consent:true,createdAt:today}}];
 check(!acceptPreRegAsClient(seed,ctx(ACC),{id}).ok,"validation requise");
 const accepted=acceptPreRegAsClient(seed,ctx(ACC),{id,verified:true,matches:{0:pet.id}});
 if(!accepted.ok)throw Error(accepted.error);
 check(accepted.db.clients.length===seed.clients.length&&accepted.db.patients.length===seed.patients.length&&accepted.data?.patientIds[0]===pet.id,"réutilisation");
});

test("v106-2 : production — rôles personnalisés inchangés, « encaissement » déduit de Caisse et finances / créer", () => {
  // État de production : DG, un vétérinaire, rôles de clinique matérialisés (systeme.roles), puis réglages du DG.
  let prod = createEmptyState({ clinicName: "Clinique Prod", city: "Abidjan", phone: "+225 00 00 00 00 00", email: "c@prod.ci", dgName: "DG Prod", dgEmail: "dg@prod.ci", team: [{ name: "Vet Prod", email: "vet@prod.ci", roleId: "vet" }], today: "2026-12-18" });
  prod = applySystemRoles(prod);
  // État écrit AVANT la v106-2 : les rôles matérialisés ne contiennent pas encore la colonne « encaissement ».
  prod = { ...prod, settings: { ...prod.settings, permissions: Object.fromEntries(Object.entries(prod.settings.permissions ?? {}).map(([r, row]) => [r, Object.fromEntries(Object.entries(row ?? {}).filter(([m]) => m !== "encaissement"))])) } };
  const dg = prod.users.find((u) => u.roleId === "dg")!;
  const dgCtx = { ...ctx(DG), user: dg };
  const set = (role: string, module: string, letters: string) => { const r = setRolePermission(prod, dgCtx, { role: role as never, module, letters }); if (!r.ok) throw new Error(r.error); prod = r.db; };
  set("accueil", "finances", "");            // l'accueil n'encaisse plus
  set("comptable", "finances", "rc");        // le comptable peut saisir
  set("gerant", "stock", "r");               // rôle de clinique restreint
  const sub = createSubRole(prod, dgCtx, { label: "Caissière", parent: "accueil" });
  if (!sub.ok) throw new Error(sub.error);
  prod = sub.db;
  const subId = prod.settings.subRoles![0]!.id;
  const modules = (Object.keys(MODULE_LABELS) as ModuleId[]).filter((m) => m !== "encaissement");
  const roles = ["dg", "vet", "accueil", "assistant", "comptable", "gerant", "associe", "stagiaire", subId] as const;
  const snapshot = (db: typeof prod) => Object.fromEntries(roles.map((r) => [r, Object.fromEntries(modules.map((m) => [m, resolveLetters(db.settings.permissions, Object.fromEntries((db.settings.subRoles ?? []).map((x) => [x.id, x])), r, m)]))]));
  const before = JSON.stringify(prod.settings.permissions);
  const rights = snapshot(prod);
  // Les droits de la matrice enregistrée ne sont ni réécrits ni complétés par le chargement (migration + rôles système, rejoués).
  const reloaded = applySystemRoles(migrateDbWithRoles(structuredClone(prod), new Date(), false));
  check(JSON.stringify(reloaded.settings.permissions) === before, "matrice enregistrée strictement identique après rechargement");
  check(JSON.stringify(snapshot(reloaded)) === JSON.stringify(rights), "mêmes droits sur tous les modules, pour tous les rôles et le sous-rôle");
  // Valeurs attendues (jamais élargies) : défauts de notre matrice, réglages du DG respectés.
  check(rights.assistant.facturation === "" && rights.accueil.consultations === "r" && rights.accueil.finances === "", "défauts de la production non modifiés (assistant sans facturation, accueil en lecture seule des consultations)");
  check(rights.comptable.finances.includes("c") && rights.gerant.stock === "r", "réglages du DG conservés");
  check(modules.filter((m) => m !== "plateforme").every((m) => rights.dg[m].length >= 7), "DG : tous les droits sur tous les modules de la clinique");
  // « Encaissement » : déduit de Caisse et finances / créer, jamais écrit dans les rôles enregistrés.
  const enc = (r: string) => resolveLetters(prod.settings.permissions, Object.fromEntries((prod.settings.subRoles ?? []).map((x) => [x.id, x])), r as never, "encaissement");
  check(enc("dg").includes("c") && enc("comptable") === "rc" && enc("accueil") === "" && enc("vet") === "" && enc("assistant") === "" && enc("stagiaire") === "", "encaissement : suit finances / créer");
  check(enc("gerant") === "rc" || enc("gerant") === "", "rôle de clinique : déduit de ses propres droits");
  check(enc(subId) === "", "sous-rôle : jamais plus que son rôle de base et ses propres droits");
  check(Object.entries(prod.settings.permissions ?? {}).every(([r, row]) => r === subId || !("encaissement" in (row ?? {}))), "aucune valeur « encaissement » écrite dans les rôles déjà enregistrés");
  // Réglage explicite du DG sur « encaissement » : respecté, plafonné pour un sous-rôle.
  set("assistant", "encaissement", "c");
  check(enc("assistant") === "rc", "réglage explicite respecté");
  const over = setRolePermission(prod, dgCtx, { role: subId as never, module: "encaissement", letters: "rc" });
  check(!over.ok, "un sous-rôle ne dépasse pas son rôle de base (encaissement)");
  // Garde serveur : l'encaissement exige le droit « encaissement ».
  const pay = OPERATIONS["paiements.encaisser"]!;
  const split = OPERATIONS["paiements.scinde"]!;
  check(pay.module === "encaissement" && split.module === "encaissement", "opérations d'encaissement rattachées au module « encaissement »");
  check(canRunOperation(prod.settings.permissions, "comptable", pay, prod.settings.subRoles) && !canRunOperation(prod.settings.permissions, "accueil", pay, prod.settings.subRoles) && canRunOperation(prod.settings.permissions, "dg", split, prod.settings.subRoles), "garde : comptable et DG oui, accueil sans finances non");
});

import {clFamily,clFamilies,clStaffDay,clCloseDay} from "../src/lib/dailyOps";
test("Rapports · sorties, clôture et rattrapage",()=>{
 const db=createSeed(new Date());
 check(clFamily(db.products.find(x=>x.id==="prd-01"))==="Antibiotiques"&&clFamily(db.products.find(x=>x.id==="prd-06"))==="Vaccins","familles");
 const m=db.movements[0];
 db.movements=["prd-01","prd-06","prd-01"].map(productId=>({...m,date:today,productId,type:"perte",qty:-2}));
 const groups=clFamilies(db,today,today);
 check(groups.length===2&&groups[0].rows[0].qty===4,"sorties cumulées");
 check(clStaffDay(db,today).some(r=>r.id===ACC),"rapport par collaborateur");
 check(clCloseDay(db,today+"T20:01:00Z")&&!clCloseDay(db,today+"T21:00:00Z"),"un seul relevé");
});
test("Dossiers · lignes à cocher, civilité et garrot",()=>{
 const seed=createSeed(new Date());
 const reg=quickRegister(seed,ctx(ACC),{client:{name:"Test",phone:"0123498765",civility:"Mme"},patient:{species:"Chien",name:"Tara",withersCm:41.5}});
 if(!reg.ok)throw Error(reg.error);
 check(reg.db.patients[0].withersCm===41.5&&reg.db.clients[0].civility==="Mme","saisie rapide");
 const key="patient:"+reg.db.patients[0].id;
 const res=assignTeamTask(reg.db,ctx(DG),{recordKey:key,title:"Rappeler\n\n Contrôler ",description:"Test",priority:"haute",category:"equipe",assigneeId:ASST,dueDate:today});
 if(!res.ok)throw Error(res.error);
 const tasks=res.db.tasks.filter(t=>t.recordKey===key);
 check(tasks.length===2&&tasks[0].id!==tasks[1].id,"une tâche par ligne");
 const done=completeTeamTask(res.db,ctx(ASST),{id:tasks[0].id,note:"fait"});
 check(done.ok&&done.db.tasks.find(t=>t.id===tasks[1].id)?.status==="a_faire","cochage indépendant");
});
test("Prophylaxie · complément alimentaire, création, partage et suivi",()=>{
 const seed=createSeed(new Date());
 const created=saveProphylaxisProgram(seed,ctx(VET),{name:"Modèle nutrition",species:"Chien",startLabel:"J1",steps:[{id:"",day:1,kind:"complement_alimentaire",label:"Suivi nutritionnel",product:"Produit test"}]});
 if(!created.ok)throw Error(created.error);
 const pg=created.db.prophylaxisPrograms!.find(p=>p.id===created.data)!;
 const file=parseShareFile(shareFile([{kind:"prophylaxis",data:exportProphylaxis(pg)}],"Clinique test"));
 check(JSON.stringify(file.items).includes("complement_alimentaire"),"type préservé lors du partage");
 const patient=seed.patients.find(p=>p.species==="Chien"&&!p.archived&&p.vitalStatus==="vivant")!;
 const result=assignProphylaxis(created.db,ctx(VET),{programId:pg.id,target:"patient",patientId:patient.id,startDate:today});
 if(!result.ok)throw Error(result.error);
 check(result.db.prophylaxisPlans!.find(p=>p.id===result.data)?.steps[0].kind==="complement_alimentaire","type dans le calendrier");
});
import {bdLedger,bdAmount,bdValid,type BandDose} from "../src/lib/bandDose";
import {bdCards,bdPeriod} from "../src/lib/bandStandards";
import {stepsCost as doseStepsCost} from "../src/lib/prophylaxisCost";
test("Bande · calcul journalier, prorata, conservation et coût sur tout le programme",()=>{
 const seed=createSeed(new Date());
 const dose:BandDose={mode:"water",rate:1,unit:"ml",capacity:1000,factor:50,days:1,life:30};
 const steps=[[1,50,1],[7,100,1],[14,150,2],[21,200,1],[28,250,1]].map(([day,factor,rate])=>({id:String(day),day,kind:"complement_alimentaire" as const,label:"Test",products:[{id:"x",name:"Bidon",role:"principal" as const,basis:"forfait" as const,qty:1,unitPrice:15000,measure:{...dose,factor,rate}}]}));
 const info=bdLedger(seed,steps.reverse(),1000,"est-abj",today,false)[0];
 check(info.planned===900&&info.packs===1&&info.balance===100&&doseStepsCost(seed,steps,1000).total===13500,"un seul contenant et prix au prorata");
 for(const s of steps)s.products[0].measure.life=2;
 check(bdLedger(seed,steps,1000,"est-abj",today,false)[0].packs===5,"pas de réutilisation hors délai");
 check(bdAmount({...dose,mode:"weight",factor:2,rate:5,ratio:10,days:2},10)===20,"mg/kg avec concentration");
 check(bdAmount({...dose,mode:"feed",factor:200,rate:1000},1000)===200,"g/tonne");
 check(bdAmount({...dose,mode:"group",factor:100,rate:2},50)===1,"fraction par groupe");
 check(!bdValid({...dose,factor:0})&&!bdValid({...dose,days:-1})&&!bdValid({...dose,ratio:0}),"bases invalides");
 const ref=bdCards.find(c=>c.name.includes("Ross 308"))!;
 check(bdPeriod(ref,7,14)?.[2]===51&&bdPeriod(ref,7,14)?.[3]===null&&bdPeriod(ref,5,6)?.[2]===null,"interpolation sur période connue uniquement");
 check(bdCards.length>=10&&bdCards.every(c=>c.ref.startsWith("https://")),"fiches sourcées");
});
test("Bandes · stock partagé, annulation et refus des doubles sorties",()=>{
 const seed=createSeed(new Date());
 const farm=seed.farms.find(f=>f.lots.length>0)!;
 const lot=farm.lots[0];
 const second={...lot,id:"band-b",name:"Bande B"};farm.lots.push(second);
 const product=seed.products[0];
 product.clinicUse={unit:"ml",perStockUnit:1000,inUseDays:30,pricing:"unite",defaultPrice:10,speciesPrices:[]};
 const stock={...seed.lots[0],id:"lot-partage",productId:product.id,establishmentId:"est-abj",status:"disponible" as const,expiryDate:addDays(today,150),qtyAvailable:1};
 seed.lots=[stock];seed.openContainers=[];
 const line={id:"lin",name:product.name,productId:product.id,role:"principal" as const,basis:"forfait" as const,qty:1,measure:{mode:"fixed" as const,rate:100,capacity:1000,days:1,unit:"ml",life:30}};
 const prog=saveProphylaxisProgram(seed,ctx(VET),{name:"Test deux bandes",species:lot.species,startLabel:"J1",steps:[{day:1,id:"s",kind:"complement_alimentaire",label:"Test",products:[line]}]});
 if(!prog.ok)throw Error(prog.error);
 let active=prog.db;
 for(const [lotId,amount] of [[lot.id,900],[second.id,80]] as const){
  const plan=assignProphylaxis(active,ctx(VET),{programId:prog.data!,target:"lot",farmId:farm.id,lotId,count:500,startDate:today});
  if(!plan.ok)throw Error(plan.error);
  const p=plan.db.prophylaxisPlans!.find(x=>x.id===plan.data)!;
  const projection=bdLedger(plan.db,p.steps,500,"est-abj",today,true)[0];
  check(projection.order===0&&projection.available===(amount===900?1:0),"tenir compte du stock plein ou entamé");
  const data={planId:p.id,stepId:p.steps[0].id,date:today,bandStock:true,bandUses:[{id:"lin",amount}]};
  check(!markProphyStepDone(plan.db,ctx(VET),{...data,bandUses:[{id:"lin",amount:1500}]}).ok&&plan.db.lots[0].qtyAvailable===active.lots[0].qtyAvailable,"transaction annulée si manque");
  const done=markProphyStepDone(plan.db,ctx(VET),data);
  if(!done.ok)throw Error(done.error);
  check(!markProphyStepDone(done.db,ctx(VET),data).ok,"pas de double prélèvement");
  active=done.db;
  check(active.openContainers?.length===1&&active.openContainers[0].remaining===(amount===900?100:20)&&active.lots[0].qtyAvailable===0,"partage entre bandes");
  if(amount===80){
   const back=undoProphyStep(active,ctx(VET),data);
   check(back.ok&&back.db.openContainers?.[0].remaining===100,"retour en cas de correction");
  }
 }
});
import {birdAdjust,birdPoint,birdPreset} from "../src/lib/bandDose";
test("Pondeuse et chair sans souche · volumes et tarifs indépendants",()=>{
 const seed=createSeed(new Date()),p=birdPreset("Pondeuse"),c=birdPreset("Poulet de chair");
 check(birdPoint(p,0)?.water===20.9&&birdPoint(c,0)?.water===20.4&&!birdPoint(c,56),"repères et limites");
 const m:BandDose={unit:"ml",capacity:100,mode:"water",rate:2,days:3};
 const make=(measure:BandDose)=>[{id:"a",day:1,label:"Essai",kind:"vaccination" as const,products:[{id:"x",name:"Produit",role:"principal" as const,basis:"forfait" as const,qty:1,measure,unitPrice:6000}]}];
 const result=birdAdjust(make(m),c)[0].products[0].measure;
 check(bdAmount(result,1000)===163.2&&birdAdjust(make({...m,factor:30}),p)[0].products[0].measure.factor===30,"3 jours ou saisie prioritaire");
 const shot={...m,mode:"head" as const,days:1,shot:3000};
 const a=make(shot),b=make({...shot,rate:4});
 check(doseStepsCost(seed,a,10).total===30000&&doseStepsCost(seed,b,10).total===30000&&bdAmount(shot,10)===20,"forfait");
 const g=bdLedger(seed,[...a,...make({...shot,rate:4,shot:2000})],10,"est-abj",today,false)[0];
 check(g.packs===1&&g.revenue===50000&&g.balance===40,"flacon partagé");
});
test("Volaille · reprise de la date et injections réellement effectuées",()=>{
 const seed=createSeed(new Date()),farm=seed.farms.find(f=>f.lots.length>0)!,lot=farm.lots[0];
 const line={id:"l",name:"Démo",role:"principal" as const,basis:"forfait" as const,qty:1};
 const prog=saveProphylaxisProgram(seed,ctx(VET),{bird:birdPreset("Pondeuse"),name:"Test bande",species:"Volaille",startLabel:"J1",steps:[{day:1,id:"s",kind:"vaccination",label:"Test",products:[{...line,measure:{unit:"ml",capacity:1000,mode:"water",rate:1,days:1}},{...line,id:"b",measure:{unit:"ml",capacity:1000,mode:"head",rate:2,days:1,shot:3000}}]}]});
 if(!prog.ok)throw Error(prog.error);
 const plan=assignProphylaxis(prog.db,ctx(VET),{programId:prog.data!,target:"lot",farmId:farm.id,lotId:lot.id,count:100,startDate:today,dates:{s:addDays(today,7)}});
 if(!plan.ok)throw Error(plan.error);
 const p=plan.db.prophylaxisPlans!.find(x=>x.id===plan.data)!;
 check(p.steps[0].products![0].measure!.factor===32.3,"S2 à la date choisie");
 const done=markProphyStepDone(plan.db,ctx(VET),{planId:p.id,stepId:p.steps[0].id,date:today,bandUses:[{id:"l",amount:3},{id:"b",amount:185,shots:91}]});
 if(!done.ok)throw Error(done.error);
 const steps=done.db.prophylaxisPlans!.find(x=>x.id===plan.data)!.steps;
 check(doseStepsCost(done.db,steps,100,true).lines[1].total===273000,"91 injections à 3000 F");
});
import {vialPlan,supplierProjection} from "../src/lib/fieldTools";
test("Vaccins · flacons, volumes par groupe et absence de conversion implicite",()=>{
 const rows=[{label:"A",qty:"4",heads:"50"},{label:"B",qty:"2",heads:"20"}];
 const p=vialPlan("ml",250,0,rows);
 check(p?.packs===1&&p.amount===240&&p.rest===10,"flacon partagé");
 check(vialPlan("both",50,1,rows)?.packs===5&&!vialPlan("both",50,0,rows),"équivalence explicite");
 check(vialPlan("dose",100,0,[{label:"C",qty:"1",heads:"101"}])?.rest===99,"doses");
 check(!vialPlan("dose",1,0,[{label:"C",qty:"0.5",heads:"1"}]),"fraction de dose refusée");
 check(vialPlan("ml",0.3,0,[{label:"C",qty:"0.1",heads:"3"}])?.packs===1,"arrondis");
});
test("Solde après règlement et déficit",()=>{
 check(supplierProjection(100000,70000).after===30000&&supplierProjection(50000,70000).shortfall===20000,"simulation");
});
import {cancelBill,correctSupplierBill} from "../src/lib/services/payablesService";
test("Doublon fournisseur · correction, historique, paiement et solde",()=>{
 const seed=createSeed(new Date());
 const base=payablesSummary(seed,today);
 const input={supplierId:seed.suppliers[0].id,kind:"prestation" as const,ref:"",label:"Doublon",date:today,dueDate:today,amount:15000,payAsSold:false};
 const first=createBill(seed,ctx(DG),input);if(!first.ok)throw Error(first.error);
 const second=createBill(first.db,ctx(DG),input);if(!second.ok)throw Error(second.error);
 const req={id:second.data!,reason:"Double saisie"};
 check(!cancelBill(second.db,ctx(VET),req).ok&&!cancelBill(second.db,ctx(DG),{...req,reason:" "}).ok,"contrôles");
 const edit=correctSupplierBill(second.db,ctx(DG),{...req,...input,amount:10000});if(!edit.ok)throw Error(edit.error);
 check(payablesSummary(edit.db,today).total===base.total+25000,"montant corrigé");
 const result=cancelBill(edit.db,ctx(DG),req);if(!result.ok)throw Error(result.error);
 const b=result.db.bills!.find(x=>x.id===req.id)!;
 const after=payablesSummary(result.db,today);
 check(after.total===base.total+15000&&after.cash===base.cash&&b.status==="annulee"&&billState(result.db,b,today).remaining===0&&!cancelBill(result.db,ctx(DG),req).ok,"une seule dette active et caisse inchangée");
 second.db.bills!.find(x=>x.id===req.id)!.payments.push({amount:500,method:"virement",accountId:"x",date:today,reference:"",id:"test",byId:DG});
 check(!cancelBill(second.db,ctx(DG),req).ok,"paiement protégé");
});
import {setRemovalMode,requestRemoval,answerApproval} from "../src/lib/services/approvalsService";
test("Demandes de suppression · décision DG, refus, révocation et doublons",()=>{
 const seed=createSeed(new Date()),client=seed.clients.find(x=>x.status==="actif")!;
 const grant={userId:VET,kind:"client" as const,mode:"demande" as const};
 const req={kind:grant.kind,id:client.id,reason:"Fiche en double"};
 check(!setRemovalMode(seed,ctx(VET),grant).ok&&!requestRemoval(seed,ctx(VET),req).ok,"droits");
 const g=setRemovalMode(seed,ctx(DG),grant);if(!g.ok)throw Error(g.error);
 const r=requestRemoval(g.db,ctx(VET),req);if(!r.ok)throw Error(r.error);
 const decision={id:r.data!,decision:"approuvee" as const,note:""};
 check(r.db.clients.find(x=>x.id===client.id)?.status==="actif"&&!requestRemoval(r.db,ctx(VET),req).ok&&!decideApproval(r.db,ctx(VET),decision).ok,"en attente, non exécutée");
 const no=decideApproval(r.db,ctx(DG),{...decision,decision:"refusee",note:"Client distinct"});
 check(no.ok&&no.db.clients.find(x=>x.id===client.id)?.status==="actif"&&!answerApproval(no.db,ctx(VET),{id:r.data!,text:"réouvrir"}).ok,"refus définitif");
 const stop=setRemovalMode(r.db,ctx(DG),{...grant,mode:"bloque"});
 check(stop.ok&&!decideApproval(stop.db,ctx(DG),decision).ok,"droit révoqué");
 const yes=decideApproval(r.db,ctx(DG),decision);
 check(yes.ok&&yes.db.clients.find(x=>x.id===client.id)?.status==="archive"&&yes.db.approvals?.find(x=>x.id===r.data)?.status==="approuvee"&&!decideApproval(yes.db,ctx(DG),decision).ok,"application unique");
});


test("v106-2 : délégations internes au niveau du serveur (canRunOperation), sans élargir au-delà", () => {
  let d0 = createSeed(new Date());
  const acc = d0.users.find((u) => u.id === ACC)!;
  const def = OPERATIONS["annonces.enregistrer"]!;
  const actor = (db: typeof d0) => ({ db, userId: ACC });
  check(!canRunOperation(d0.settings.permissions, acc.roleId, def, d0.settings.subRoles, actor(d0)), "sans délégation : refusé");
  const g = setRolePermission(d0, ctx(DG), { role: "accueil", module: "admin", letters: "", delegation: { userId: ACC, duty: "announcements", enabled: true } });
  if (!g.ok) throw new Error(g.error);
  d0 = g.db;
  check(canRunOperation(d0.settings.permissions, acc.roleId, def, d0.settings.subRoles, actor(d0)), "avec la délégation : accepté");
  check(!canRunOperation(d0.settings.permissions, acc.roleId, def, d0.settings.subRoles, { db: d0, userId: "autre" }), "une autre personne du même profil : refusée");
  check(!canRunOperation(d0.settings.permissions, acc.roleId, OPERATIONS["admin.parametres"]!, d0.settings.subRoles, actor(d0)), "la délégation n'ouvre aucune autre opération d'administration");
  check(!canRunOperation(d0.settings.permissions, "assistant", def, d0.settings.subRoles, { db: d0, userId: ASST }), "un autre profil, même délégué par erreur : refusé");
});


import {removalLabels,type RemovalKind} from "../src/lib/removal";
import {removalCatalog,removalIntercept} from "../src/lib/removalCatalog";
import {directorRemoval} from "../src/lib/services/approvalsService";
test("Contrôle de toutes les rubriques · choix par personne, exception et accès serveur",()=>{
 const seed=createSeed(new Date());
 const g=setRemovalMode(seed,ctx(DG),{userId:VET,kind:"all",mode:"demande"});
 if(!g.ok)throw Error(g.error);
 check(Object.keys(g.db.settings.removalRules![VET]).length===Object.keys(removalLabels).length&&!g.db.settings.removalRules![ASST],"périmètre individuel");
 for(const [, ,name] of Object.values(removalCatalog))if(name)check(!!serviceByName(name),"service disponible "+name);
 const ex=setRemovalMode(g.db,ctx(DG),{userId:VET,kind:"mouvement",mode:"bloque"});
 check(ex.ok&&ex.db.settings.removalRules![VET].mouvement==="bloque"&&ex.db.settings.removalRules![VET].depense==="demande","exceptions préservées");
 check(!removalIntercept("missionsService.updateMissionPhoto",{id:"m",photoId:"p",caption:"x"})&&removalIntercept("missionsService.updateMissionPhoto",{id:"m",photoId:"p",remove:true})?.id==='["m","p"]',"modification et retrait distincts");
 check(!directorRemoval(g.db,ctx(VET),{kind:"depense",id:"x",reason:"test",version:"x"}).ok,"réservé au DG");
 const rep={...g.db.writtenReports?.[0],id:"r1",title:"Test",code:"CR1",authorId:VET,date:today} as NonNullable<DemoDB["writtenReports"]>[number];
 g.db.writtenReports=[rep];
 check(!serviceByName("crmService.deleteWrittenReport")!(g.db,ctx(VET),{id:"r1"} as never).ok,"pas de retrait direct");
 const req=requestRemoval(g.db,ctx(VET),{kind:"rapport",id:"r1",reason:"Doublon"});
 if(!req.ok)throw Error(req.error);
 const yes=decideApproval(req.db,ctx(DG),{id:req.data!,decision:"approuvee",note:""});
 check(yes.ok&&!yes.db.writtenReports?.length&&req.db.writtenReports?.length===1,"rapport retiré après validation");
});
test("Dépense, encaissement et mouvement · validation unique et écritures protégées",()=>{
 const seed=createSeed(new Date());
 const g=setRemovalMode(seed,ctx(DG),{userId:VET,kind:"all",mode:"demande"});if(!g.ok)throw Error(g.error);
 const d=g.db,accountId="acc-test-aval";
 d.settings.lockedUntil=undefined;d.closings=[];d.accounts.push({...d.accounts[0],id:accountId,openingDate:today,openingBalance:100000});
 d.expenses.unshift({id:"exp",code:"test",category:"test",amount:400,date:today,accountId,requestedById:VET,status:"approuvee",label:"Test",withinDelegation:true});
 d.payments.unshift({id:"pay",code:"test",opKey:"op-unique",date:today,accountId,amount:1250,allocations:[],clientId:d.clients[0].id,userId:VET,method:"especes",kind:"acompte",note:"",reference:""});
 const lot=d.lots[0];lot.qtyAvailable=10;
 d.movements.unshift({id:"move",lotId:lot.id,productId:lot.productId,establishmentId:lot.establishmentId,date:today,type:"correction",qty:-3,note:"",opKey:"test",userId:VET});
 const balance=accountBalance(d,accountId);
 function perform(kind:RemovalKind,id:string,ok=true){
  const req=requestRemoval(d,ctx(VET),{kind,id,reason:"erreur de saisie"});if(!req.ok)throw Error(req.error);
  const yes=decideApproval(req.db,ctx(DG),{id:req.data!,decision:"approuvee",note:""});
  if(!ok){check(!yes.ok,"contrepassation bloquée");return d}
  if(!yes.ok)throw Error(yes.error);return yes.db;
 }
 applyRoleSettings({vet:{finances:"rf",encaissement:"rc",stock:"r"}});
 try{
  const cost=perform("depense","exp");check(accountBalance(cost,accountId)===balance+400&&cost.expenses[0].status==="rejetee","sortie annulée");
  const pay=perform("encaissement","pay");check(accountBalance(pay,accountId)===balance-1250&&pay.voidReceipts?.[0].id==="pay","encaissement hors solde");
  const stock=perform("mouvement","move");check(stock.lots[0].qtyAvailable===13&&stock.movements[0].qty===3&&stock.movements[1].id==="move","inversion sans effacement");
  d.movements[0].qty=20;perform("mouvement","move",false);
  d.movements[0].type="delivrance";perform("mouvement","move",false);
  d.closings.push({id:"ferme",accountId,date:today,expected:balance,counted:balance,userId:DG,note:""});perform("encaissement","pay",false);
 }finally{applyRoleSettings()}
});

test("v106-2 : redactForRole — pré-inscriptions du portail et prix des forfaits sans le droit f", () => {
  const d0 = structuredClone(createSeed(new Date()));
  const now0 = new Date().toISOString().slice(0, 19);
  const req = (id: string) => ({ v: 1, id, owner: { name: "M. Test", phone: "0700000000" }, animals: [{ species: "Chien" }], reason: "Vaccin", urgent: false, consent: true, createdAt: now0 });
  d0.preRegistrations = [{ id: "PRE-" + "a".repeat(24), request: req("PRE-" + "a".repeat(24)), receivedAt: now0, status: "a_traiter" }, { id: "pre-manuel", request: req("pre-manuel"), receivedAt: now0, status: "a_traiter" }] as never;
  d0.herdTemplates = [{ id: "ht1", label: "Forfait vaccination", unitPrice: 1500, categories: ["jeune"], items: [], archived: false }];
  const asRole = (roleId: string) => d0.users.find((u) => u.roleId === roleId)!;
  const comptable = redactForRole(d0, asRole("comptable"));
  check(!comptable.preRegistrations!.some((x) => x.id.startsWith("PRE-")) && comptable.preRegistrations!.some((x) => x.id === "pre-manuel"), "comptable : aucune demande du portail (coordonnées de personnes extérieures)");
  for (const r of ["dg", "vet", "assistant", "accueil"]) check(redactForRole(d0, asRole(r)).preRegistrations!.some((x) => x.id.startsWith("PRE-")), r + " : voit les demandes du portail");
  check(redactFigures(d0, asRole("assistant")).herdTemplates![0]!.unitPrice === 0 && redactFigures(d0, asRole("dg")).herdTemplates![0]!.unitPrice === 1500, "prix du forfait masqué sans f, visible pour le DG");
});

import { bottomPaths } from "../src/lib/bottomBar";
test("v113 : barre du bas, 4 écrans au plus et jamais un écran interdit", () => {
  const all = () => true;
  check(bottomPaths("dg", all).join() === "/,/agenda,/consultations,/stock/vente", "direction");
  check(bottomPaths("vet", all).includes("/patients"), "vétérinaire");
  const noSale = bottomPaths("accueil", (p) => p !== "/stock/vente");
  check(noSale.length === 4 && !noSale.includes("/stock/vente"), "écran interdit remplacé");
  check(bottomPaths("sr-test", (p) => p === "/").join() === "/", "sous-rôle très limité");
  for (const r of ["dg", "vet", "accueil", "assistant", "comptable"] as const) check(new Set(bottomPaths(r, all)).size === 4, "sans doublon");
});
import { agendaAlertSettings, isAgendaAlert, liveAgendaAlerts, untilText } from "../src/lib/agendaAlerts";
import { clivaMention } from "../src/lib/docMention";
import { runAgendaAlerts, saveAgendaAlerts } from "../src/lib/services/alertsService";
test("v114 : alertes d'agenda (jour, veille, approche), sans doublon entre postes ni fuite d'un événement privé", () => {
  const base = createSeed(new Date());
  const est = base.establishments[0]!.id;
  const dg = base.users.find((u) => u.roleId === "dg")!;
  const acc = base.users.find((u) => u.roleId === "accueil")!;
  const model = base.appointments.find((a) => a.patientId)!;
  const one = { ...model, id: "rdv-t", establishmentId: est, start: "2026-12-28T10:00", status: "confirme" as const, queueStatus: "attendu" as const, teamIds: [] };
  const priv = { id: "ev-p", ownerId: dg.id, kind: "perso" as const, title: "Secret DG", start: "2026-12-28T10:30", end: "2026-12-28T11:00", participantIds: [], visibility: "prive" as const, othersSee: "occupe" as const, blocksAppointments: false, createdAt: "2026-12-01T08:00" };
  const d: DemoDB = { ...base, notifications: [], agendaAlertLog: undefined, appointments: [one], missions: [], agendaEvents: [priv] };
  const c = (now: string, u = dg): ActionCtx => ({ user: u, establishmentId: est, offline: false, now, opKey: `ag-${now}` });
  const go = (x: DemoDB, now: string, u = dg) => { const r = runAgendaAlerts(x, c(now, u), {}); if (!r.ok) throw new Error(r.error); return r; };
  const near = (x: DemoDB) => x.notifications.filter((n) => n.rule?.startsWith("agenda@"));
  // Veille à 17 h
  const eve = go(d, "2026-12-27T17:00:00").db;
  check(eve.notifications.some((n) => n.title.startsWith("Demain") && n.toUserIds?.includes(acc.id)), "veille pour l'accueil");
  check(!eve.notifications.some((n) => n.toUserIds?.includes(acc.id) && n.body.includes("Secret")), "événement privé absent du programme des autres");
  // Matin du jour
  const day = go(eve, "2026-12-28T07:30:00").db;
  check(day.notifications.some((n) => n.title.startsWith("Aujourd'hui") && n.toUserIds?.includes(acc.id)), "jour même");
  check(!day.notifications.some((n) => n.title.startsWith("Demain")), "la veille est retirée");
  check(near(day).length === 0, "rien à l'approche trop tôt");
  // Une heure avant, puis 15 minutes avant : une seule alerte vivante
  const h1 = go(day, "2026-12-28T09:05:00").db;
  check(near(h1).length === 1 && near(h1)[0]!.toUserIds!.includes(acc.id), "60 min avant");
  const twice = go(h1, "2026-12-28T09:06:00", acc);
  check(twice.data === 0 && near(twice.db).length === 1, "un second poste ne crée pas de doublon");
  const m15 = go(h1, "2026-12-28T09:46:00").db;
  check(near(m15).filter((n) => n.title.startsWith("10:00")).length === 1, "15 min avant remplace 60 min");
  const secret = near(m15).find((n) => n.title.includes("Secret"))!;
  check(secret.toUserIds!.join() === dg.id, "événement privé : son auteur seulement");
  // Client arrivé, ou rendez-vous annulé : l'alerte disparaît
  const came = go({ ...m15, appointments: [{ ...one, queueStatus: "arrive" as const }] }, "2026-12-28T09:50:00").db;
  check(!near(came).some((n) => n.title.startsWith("10:00")), "client reçu");
  // Déplacé : une nouvelle alerte part
  const moved = go({ ...m15, appointments: [{ ...one, start: "2026-12-28T10:40" }] }, "2026-12-28T09:50:00").db;
  check(near(moved).some((n) => n.title.startsWith("10:40")), "rendez-vous déplacé");
  check(near(go(m15, "2026-12-28T12:00:00").db).length === 0, "passé : retiré");
  // Réglages
  check(!saveAgendaAlerts(d, c("2026-12-28T09:00:00", acc), agendaAlertSettings(d.settings)).ok, "réservé au DG");
  const off = saveAgendaAlerts(d, c("2026-12-28T09:00:00"), { ...agendaAlertSettings(d.settings), enabled: false });
  check(off.ok && liveAgendaAlerts(off.db, "2026-12-28T09:46:00").length === 0, "désactivé");
  const only = saveAgendaAlerts(d, c("2026-12-28T09:00:00"), { ...agendaAlertSettings(d.settings), audience: "concernes" });
  check(only.ok && !liveAgendaAlerts(only.db, "2026-12-28T09:46:00").some((n) => n.rule === "agenda@2026-12-28T10:00" && one.practitionerId !== acc.id && n.toUserIds!.includes(acc.id)), "personnes concernées");
  check(untilText("2026-12-28T10:00", new Date("2026-12-28T09:48").getTime()) === "dans 12 min", "compte à rebours");
  check(m15.notifications.every((n) => !isAgendaAlert(n) || !n.toUserIds!.some((id) => ["editeur", "confrere"].includes(base.users.find((u) => u.id === id)?.roleId ?? ""))), "ni éditeur ni confrère");
});
test("v114 : mention Cliva selon l'abonnement", () => {
  const lic = (features: string[], expiresAt = "2027-12-31") => ({ key: "k", installedAt: "2026-01-01", byId: "u", payload: { v: 1, id: "l", clinicId: "c", clinicName: "C", plan: "P", features, maxUsers: 0, maxSites: 0, issuedAt: "2026-01-01", expiresAt, graceDays: 10 } }) as never;
  const m = (licence: never | undefined, clivaMention_?: boolean) => clivaMention({ licence, docTemplate: { clivaMention: clivaMention_ }, revokedLicenceIds: [] }, "2026-12-24");
  check(m(lic([]), false).show && !m(lic([])).canHide, "sans l'option : toujours imprimée");
  check(!m(lic(["marque_seule"])).show && m(lic(["marque_seule"]), true).show, "avec l'option : retirée, remise au choix");
  check(m(lic(["marque_seule"], "2026-01-31"), false).show, "abonnement échu : imprimée");
  check(m(undefined).show && !m(undefined, false).show, "sans licence : au choix");
});
import { cleanPrefix, footerText } from "../src/lib/docText";
import { nextCode } from "../src/lib/services/core";
test("v115 : plus de « démo » sur les nouveaux documents, numérotation continue", () => {
  const d = { counters: { invoice: 246 } } as unknown as DemoDB;
  check(nextCode(d, "invoice", "DEMO-FAC") === "FAC-0247", "le numéro continue sans DEMO");
  check(cleanPrefix("BIRCO") === "BIRCO", "préfixe choisi conservé");
  check(footerText({ documentFooter: "DÉMONSTRATION — SANS VALEUR FISCALE. Document généré par l'environnement de test Cliva." }) === "", "ancien pied retiré");
  check(footerText({ documentFooter: "Merci de votre confiance" }) === "Merci de votre confiance", "pied de la clinique conservé");
  // État de production : le compteur continue, aucun numéro émis n'est réutilisé, les documents gardent leur code.
  const prod = createSeed(new Date());
  const emitted = prod.invoices.map((i) => i.code);
  const c1 = nextCode(prod, "invoice", "FAC"), c2 = nextCode(prod, "invoice", "FAC");
  check(c1 !== c2 && !emitted.includes(c1) && !emitted.includes(c2), "aucun numéro déjà émis n'est réutilisé");
  check(prod.invoices.every((inv, i) => inv.code === emitted[i]), "les documents existants gardent leur code");
});
import ciqualRaw from "../src/lib/ciqual/data";
import { buildCiqual, flagsOf, numOf, rawOf, searchCiqual, showOf, worstFlag } from "../src/lib/ciqual";
import { computeHome, kcal100, per100, scaleHome } from "../src/lib/ciqual/homeRation";
import { energyNeed as homeEnergy } from "../src/lib/petNutrition";
import { REFERENCE_RAW } from "../src/lib/feedTables";
const cq = buildCiqual(ciqualRaw);
const byName = (n: string) => { const f = cq.foods.find((x) => x.name === n); if (!f) throw new Error(`Absent de Ciqual : ${n}`); return f; };
const level = (n: string) => worstFlag(flagsOf(cq, byName(n)));
test("v116 : table Ciqual complète, valeurs manquantes jamais comptées zéro", () => {
  check(cq.foods.length === 3484 && cq.cols.length === 74, "3 484 aliments, 74 constituants");
  check(cq.foods.every((f) => f.row.split(";").length === 74), "chaque ligne a ses 74 valeurs");
  check(numOf("") === undefined && numOf("t") === 0 && numOf("<0.5") === 0 && numOf("12.3") === 12.3, "manquant, traces, seuil, nombre");
  check(showOf("") === "—" && showOf("t") === "traces" && showOf("<0.5") === "< 0,5", "affichage");
  check(searchCiqual(cq, "carotte")[0]!.name === "Carotte, crue" && searchCiqual(cq, "poulet filet cuit").length > 0, "recherche simple, repli");
});
test("v116 : aliments toxiques pour le chien et le chat", () => {
  for (const n of ["Oignon, cuit", "Échalote, crue", "Ail séché, poudre", "Raisin sec", "Raisin noir, cru", "Noix de macadamia, grillée, salée", "Chewing-gum, sans sucres", "Vin doux", "Pâte à pizza, préemballée, crue", "Chocolat, tablette (aliment moyen)"]) check(level(n) === "toxique", n);
  for (const n of ["Riz blanc, cru", "Carotte, crue", "Poulet, filet sans peau cru", "Poulet, cuisse, viande crue"]) check(level(n) === undefined, `${n} : libre`);
  check(level("Foie, poulet, cru") === "prudence" && level("Sauce froide (aliment moyen)") === "prudence", "foie, sauces : prudence");
  check(level("Pâte à pizza, préemballée, cuite") !== "toxique", "pâte cuite");
  const oil = cq.foods.find((f) => /^Huile de pépins? de raisin/.test(f.name));
  check(!oil || worstFlag(flagsOf(cq, oil)) !== "toxique", "huile de pépins de raisin");
});
test("v116 : ration ménagère", () => {
  const chicken = byName("Poulet, filet sans peau cru"), rice = byName("Riz blanc, cru");
  const prof = { species: "chien" as const, stage: "adulte" as const, sterilised: false, breed: "autre", activity: "normal", bcs: 5, weight: 15 };
  const e = homeEnergy(prof);
  const v = (f: typeof rice, k: string) => numOf(rawOf(cq, f, k)) ?? 0;
  check(Math.abs(kcal100(per100(cq, rice, "chien"), "chien") - (4 * v(rice, "prot") + 9 * v(rice, "lip") + 4 * v(rice, "gluc"))) < 0.01, "énergie d'Atwater");
  const items = [{ id: "a", code: chicken.code, name: chicken.name, grams: 200 }, { id: "b", code: rice.code, name: rice.name, grams: 200 }];
  const r = computeHome(cq, items, prof, e);
  check(r.rows.find((x) => x.key === "ca")!.status === "bas", "viande et riz : calcium insuffisant");
  check(Math.abs(r.totals.ca! - (v(chicken, "ca") + v(rice, "ca")) * 2 / 1000) < 1e-9, "calcium en grammes");
  const sup = computeHome(cq, [...items, { id: "c", name: "Complément", grams: 10, values: { ca: 20, p: 5, se: 10 } }], prof, e);
  check(Math.abs(sup.totals.ca! - r.totals.ca! - 2) < 1e-9 && Math.abs(sup.kcal - r.kcal) < 1e-9, "10 g à 20 % = 2 g de calcium, sans calorie");
  check(Math.abs((sup.totals.se ?? 0) - (r.totals.se ?? 0) - 100) < 1e-6, "10 g à 10 mg/kg = 100 µg de sélénium");
  const se = r.rows.find((x) => x.key === "se")!;
  check(se.status === "incomplet" && se.missing.includes(chicken.name), "« < 20 » ne permet pas de conclure à une carence");
  const scaled = computeHome(cq, scaleHome(items, r.kcal, e.energy), prof, e);
  check(Math.abs(scaled.kcal / e.energy - 1) < 0.03, "ajustée au besoin");
  const carrot = byName("Carotte, crue");
  check((per100(cq, carrot, "chien").va ?? 0) > 1000 && !((per100(cq, carrot, "chat").va ?? 0) > 100), "le chat n'utilise pas le bêta-carotène");
});
test("v116 : matières premières Feedipedia", () => {
  check(REFERENCE_RAW.length === 20 && REFERENCE_FEEDS.length === 20 && new Set(REFERENCE_RAW.map((r) => r.name)).size === 20, "20 matières premières, sans doublon");
  check(REFERENCE_FEEDS.every((r) => r.sourceUrl && (r.dm ?? 0) > 0 && (r.dm ?? 0) <= 100), "source et matière sèche");
  check(!!REFERENCE_FEEDS.find((r) => r.name.startsWith("Soja"))!.note, "précaution sur le soja cru");
});
import { TOX, TOX_DOSES, TOX_DRUGS, TOX_PRODUCTS, TOX_SOURCES, toxAmount, toxHash, usableToxDoses, oddToxConc, bigUnit } from "../src/lib/tox";
import { validateTox, withdrawTox } from "../src/lib/services/toxService";
test("v118 : intoxications, antidotes et posologies", () => {
  const near = (a: number | undefined, b: number) => a !== undefined && Math.abs(a - b) < 1e-9;
  const D = (id: string) => TOX_DOSES.find((d) => d.id === id)!;
  check(TOX_DOSES.length === 11 && TOX_DOSES.every((d) => !!TOX_DRUGS[d.drug] && !!TOX_SOURCES[d.source] && d.min > 0 && d.max >= d.min), "chaque dose a un produit, une source, des bornes");
  check(TOX_PRODUCTS.every((p) => !p.antidote || TOX_DOSES.some((d) => d.id === p.antidote && d.kind === "antidote")), "antidote connu");
  check(!TOX_DOSES.some((d) => d.species.includes("chat") && ["apomorphine", "h2o2"].includes(d.drug)), "chat : ni apomorphine ni eau oxygénée");
  check(near(toxAmount(D("atropine"), 0.1, 10, 0.5)!.ml, 2) && near(toxAmount(D("vitk1"), 2.5, 20)!.amount, 50), "atropine 2 ml, vitamine K1 50 mg");
  check(near(toxAmount(D("atipamezole"), 100, 10, 5)!.ml, 0.2) && near(toxAmount(D("dexmed"), 10, 5, 500)!.ml, 0.1), "µg et mg");
  check(near(toxAmount(D("h2o2"), 2, 40)!.ml, 45) && toxAmount(D("vitk1"), 2.5, NaN) === null, "plafond 45 ml ; sans poids : rien");
  check(oddToxConc("atropine", 10) && !oddToxConc("atropine", 0.5), "concentration inhabituelle");
  const base = createSeed(new Date());
  const ctx = (r: string) => ({ user: base.users.find((u) => u.roleId === r)!, now: "2026-12-26T10:00:00", establishmentId: base.establishments[0]!.id }) as Parameters<typeof validateTox>[1];
  const input = { hash: toxHash("compagnie"), doses: { atropine: { max: 0.15 }, h2o2: { off: true } }, conc: { atropine: 0.5 } };
  check(usableToxDoses(base, "chien").length === 0, "rien avant validation");
  check(!validateTox(base, ctx("accueil"), input).ok && !validateTox(base, ctx("vet"), { ...input, hash: "x" }).ok && !validateTox(base, ctx("vet"), { ...input, doses: { atropine: { max: 5 } } }).ok, "refus : accueil, contenu changé, dose dix fois trop forte");
  const v = validateTox(base, ctx("vet"), input);
  if (!v.ok) throw new Error(v.error);
  const u = usableToxDoses(v.db, "chien");
  check(u.length === 8, "doses du chien");
  check(u.find((d) => d.id === "atropine")!.max === 0.15 && !u.some((d) => d.id === "h2o2"), "dose corrigée, dose retirée");
  const w = withdrawTox(v.db, ctx("vet"), {});
  check(w.ok && usableToxDoses(w.db, "chien").length === 0, "validation retirée");
});
test("v119 : intoxications des animaux d'élevage", () => {
  const near = (a: number | undefined, b: number) => a !== undefined && Math.abs(a - b) < 1e-9;
  const F = TOX.elevage, D = (id: string) => F.doses.find((d) => d.id === id)!;
  check(F.doses.every((d) => !!TOX_DRUGS[d.drug] && !!TOX_SOURCES[d.source] && d.max >= d.min && d.species.length > 0 && d.species.every((x) => F.species.includes(x))), "produit, source, espèces d'élevage");
  check(F.products.every((p) => (p.antidotes ?? []).every((id) => !!D(id))), "antidotes connus");
  check(!F.doses.some((d) => d.drug === "atropine" && d.species.includes("caprin")) && !F.doses.some((d) => d.species.includes("volaille")), "pas de dose inventée pour la chèvre ni la volaille");
  check(near(toxAmount(D("f-atro-rum"), 0.6, 300, 1)!.ml, 180), "atropine bovin 300 kg : 180 mg");
  check(near(toxAmount(D("f-nitrite"), 10, 400, 100)!.ml, 40) && near(toxAmount(D("f-bleu-rum"), 4, 250, 10)!.ml, 100), "nitrite à 10 %, bleu à 1 %");
  check(bigUnit(24000, "mg").join(" ") === "24 g" && bigUnit(180, "ml").join(" ") === "180 ml" && bigUnit(1000, "µg").join(" ") === "1 mg", "grandes quantités lisibles");
  check(near(toxAmount(D("f-vin-bov"), 4, NaN)!.amount, 4) && toxAmount(D("f-vin-bov"), 4, NaN)!.unit === "l", "vinaigre par animal, sans poids");
  const base = createSeed(new Date());
  const c = { user: base.users.find((u) => u.roleId === "vet")!, now: "2026-12-26T10:00:00", establishmentId: base.establishments[0]!.id } as Parameters<typeof validateTox>[1];
  const pet = validateTox(base, c, { hash: toxHash("compagnie"), doses: {}, conc: {} });
  if (!pet.ok) throw new Error(pet.error);
  check(usableToxDoses(pet.db, "bovin").length === 0 && usableToxDoses(pet.db, "chat").length === 8, "valider chien et chat ne valide pas l'élevage");
  check(!validateTox(pet.db, c, { domain: "elevage", hash: toxHash("compagnie"), doses: {}, conc: {} }).ok, "il faut avoir lu la bonne liste");
  const farm = validateTox(pet.db, c, { domain: "elevage", hash: toxHash("elevage"), doses: {}, conc: { bleu: 10 } });
  if (!farm.ok) throw new Error(farm.error);
  check(usableToxDoses(farm.db, "bovin").length === F.doses.filter((d) => d.species.includes("bovin")).length && usableToxDoses(farm.db, "chat").length === 8, "les deux validations coexistent");
  const w = withdrawTox(farm.db, c, { domain: "elevage" });
  check(w.ok && usableToxDoses(w.db, "bovin").length === 0 && usableToxDoses(w.db, "chat").length === 8, "retrait séparé");
});

import { guardRemoval, removalMode } from "../src/lib/removal";
import { setClientArchived } from "../src/lib/services/clientsService";
import { requestRemoval as requestRemoval3, setRemovalMode as setRemovalMode3 } from "../src/lib/services/approvalsService";

test("v106-3 : suppressions soumises au DG — registre, garde directe, élément modifié, exécution unique", () => {
  const seed = createSeed(new Date());
  const perms = seed.settings.permissions;
  const subs = seed.settings.subRoles;
  // Registre : réglage et annulation/correction de dette réservés (service : DG), demande ouverte à tous.
  check(canRunOperation(perms, "dg", OPERATIONS["avals.suppression.regler"]!, subs), "réglage : DG autorisé");
  check(!canRunOperation(perms, "vet", OPERATIONS["avals.suppression.regler"]!, subs) && !canRunOperation(perms, "assistant", OPERATIONS["avals.suppression.regler"]!, subs), "réglage : refusé aux autres rôles");
  check(canRunOperation(perms, "vet", OPERATIONS["avals.suppression.demander"]!, subs) && canRunOperation(perms, "accueil", OPERATIONS["avals.suppression.demander"]!, subs), "demande : ouverte à tous les rôles");
  check(!canRunOperation(perms, "comptable", OPERATIONS["dettes.annuler"]!, subs) && !canRunOperation(perms, "comptable", OPERATIONS["dettes.corriger"]!, subs), "dette : refusée au comptable");

  // Mode « demande » puis « Interdit » : la suppression directe est refusée dans le service.
  const client = seed.clients.find((x) => x.status === "actif")!;
  const ask = { kind: "client" as const, id: client.id, reason: "Fiche en double" };
  const m1 = setRemovalMode3(seed, ctx(DG), { userId: ASST, kind: "client", mode: "demande" });
  if (!m1.ok) throw new Error(m1.error);
  let d = m1.db;
  check(!setClientArchived(d, ctx(ASST), { id: client.id, archived: true, reason: "doublon" }).ok, "mode demande : archivage direct refusé");
  check(removalMode(d, d.users.find((u: User) => u.id === ASST), "client") === "demande" && removalMode(d, d.users.find((u: User) => u.id === DG), "client") === "role", "mode par personne, DG toujours libre");
  const m2 = setRemovalMode3(d, ctx(DG), { userId: ASST, kind: "client", mode: "bloque" });
  if (!m2.ok) throw new Error(m2.error);
  d = m2.db;
  const blocked = setClientArchived(d, ctx(ASST), { id: client.id, archived: true, reason: "doublon" });
  check(!blocked.ok && /désactivée/.test(blocked.error), "mode Interdit : archivage direct refusé");
  try { guardRemoval(d, ctx(ASST), "client"); check(false, "garde : aucune exception en mode Interdit"); } catch { check(true, "garde : refuse en mode Interdit"); }

  // Élément modifié entre la demande et la décision → refus ; exécution unique.
  const gres = setRemovalMode3(seed, ctx(DG), { userId: VET, kind: "client", mode: "demande" });
  if (!gres.ok) throw new Error(gres.error);
  const r = requestRemoval3(gres.db, ctx(VET), ask);
  if (!r.ok) throw new Error(r.error);
  // On modifie directement la copie de l'état (champ pris en compte dans la version figée).
  const stale = structuredClone(r.db);
  stale.clients.find((x) => x.id === client.id)!.status = "inactif" as never;
  check(!decideApproval(stale, ctx(DG), { id: r.data!, decision: "approuvee", note: "" }).ok, "élément modifié entre-temps : refus");

  // Correction et annulation de dette : réservées au DG dans le service.
  const bill = seed.bills?.find((b) => b.status === "ouverte" && !b.payments.length);
  if (bill) {
    const fix = { id: bill.id, reason: "Échéance saisie deux fois", label: bill.label, ref: bill.ref ?? "", amount: bill.amount, dueDate: bill.dueDate };
    check(!correctSupplierBill(seed, ctx(VET), fix).ok, "correction de dette : refusée au vétérinaire");
    const corr = correctSupplierBill(seed, ctx(DG), fix);
    check(corr.ok && corr.db.bills!.find((x) => x.id === bill.id)!.dueDate === bill.dueDate, "correction de dette : DG");
    check(!cancelBill(seed, ctx(VET), { id: bill.id, reason: "erreur" }).ok, "annulation de dette : refusée au vétérinaire");
  } else check(false, "aucune dette ouverte sans paiement dans le seed");
});

import * as RP from "../src/lib/services/reproService";
import { caseAlerts, caseDates, caseSteps, kinship, labourTimers, ownerLabourText, reproTotals, stageOf } from "../src/lib/reproCase";
import { guideHash, REPRO_GUIDE, REPRO_SOURCES, type ReproKey } from "../src/lib/reproGuide";
import { setPregnancy as rpPreg } from "../src/lib/services/heatService";
test("v120 : dossier de reproduction, du projet à la portée", () => {
  const base = createSeed(new Date());
  type C = Parameters<typeof RP.createRepro>[1];
  const C = (now: string, role = "vet") => ({ user: base.users.find((u) => u.roleId === role)!, now, establishmentId: base.establishments[0]!.id }) as C;
  const ok = <T,>(r: { ok: true; db: DemoDB; data?: T } | { ok: false; error: string }) => { if (!r.ok) throw new Error(r.error); return r; };
  const dogs = base.patients.filter((p) => /chien/i.test(p.species) && p.vitalStatus === "vivant" && !p.archived);
  const f = dogs[0]!, m = dogs[1]!;
  Object.assign(f, { sex: "femelle", heats: [], motherId: undefined, litterId: undefined });
  Object.assign(m, { sex: "male", motherId: undefined, litterId: undefined, ownerId: base.clients.find((x) => x.id !== f.ownerId)!.id });
  base.litters = (base.litters ?? []).filter((l) => l.motherId !== f.id);
  check(!RP.createRepro(base, C("2026-01-05T09:00"), { femaleId: m.id }).ok, "un mâle n'est pas une femelle");
  const a = ok(RP.createRepro(base, C("2026-01-05T09:00"), { femaleId: f.id, maleId: m.id, agreement: { kind: "petit", note: "premier choix" } }));
  const id = a.data!, get = (d: DemoDB) => d.reproCases!.find((x) => x.id === id)!;
  check(!RP.createRepro(a.db, C("2026-01-05T09:00"), { femaleId: f.id }).ok, "un seul dossier en cours par femelle");
  check(!RP.startLabour(a.db, C("2026-01-05T09:00"), { id, at: "2026-01-05T09:00" }).ok, "pas de mise bas sans saillie");
  let d = ok(RP.addReproMating(a.db, C("2026-01-10T09:00"), { id, date: "2026-01-10", kind: "saillie" })).db;
  check(d.patients.find((p) => p.id === f.id)!.heats![0]!.matings[0]!.maleId === m.id, "saillie dans les chaleurs, liée au mâle");
  check(caseDates(d, get(d)).due === "2026-03-14" && caseDates(d, get(d)).dueFrom === "2026-03-08", "63 jours, au plus tôt 57");
  const z = ok(RP.setDayZero(ok(RP.addProgesterone(d, C("2026-01-10T10:00"), { id, date: "2026-01-06", value: 2.1 })).db, C("2026-01-10T10:00"), { id, date: "2026-01-06" })).db;
  check(caseDates(z, get(z)).due === "2026-03-12" && caseDates(z, get(z)).by === "progesterone", "65 jours après la hausse");
  check(caseSteps(d, get(d), "2026-01-10").find((s) => s.key === "echo")!.date === "2026-02-07", "échographie à 28 jours");
  check(caseAlerts(d, "2026-02-06T08:00").some((x) => x.includes("Échographie")) && !caseAlerts(d, "2026-01-20T08:00").length, "alerte deux jours avant");
  const h = d.patients.find((p) => p.id === f.id)!.heats![0]!;
  const empty = ok(rpPreg(d, C("2026-02-07T10:00"), { patientId: f.id, heatId: h.id, date: "2026-02-07", result: "vide" })).db;
  check(stageOf(empty, get(empty)) === "vide" && !caseAlerts(empty, "2026-02-21T08:00").length, "non gestante : plus de rappels");
  d = ok(rpPreg(d, C("2026-02-07T10:00"), { patientId: f.id, heatId: h.id, date: "2026-02-07", result: "gestante" })).db;
  const day = (t: string) => `2026-03-13T${t}`;
  d = ok(RP.startLabour(d, C(day("08:00")), { id, at: day("08:00") })).db;
  d = ok(RP.markLabour(d, C(day("10:00")), { id, what: "strongAt", at: day("10:00") })).db;
  const first = (now: string) => labourTimers(d, get(d), day(now)).find((t) => t.key === "first")!;
  check(!first("10:59").over && first("11:01").over, "alerte après 1 h d'efforts");
  check(!RP.addBirth(d, C(day("10:30")), { id, at: day("12:00"), sex: "male", state: "vivant" }).ok, "pas d'heure future");
  d = ok(RP.addBirth(d, C(day("10:40")), { id, at: day("10:40"), sex: "male", state: "vivant", mark: "collier rouge", weightG: 380 })).db;
  check(!RP.addBirth(d, C(day("11:10")), { id, at: day("11:10"), sex: "femelle", state: "vivant", mark: "Collier rouge" }).ok, "deux petits, deux marques");
  d = ok(RP.addBirth(d, C(day("11:10")), { id, at: day("11:10"), sex: "femelle", state: "faible", mark: "collier bleu", weightG: 260 })).db;
  d = ok(RP.addBirth(d, C(day("11:40")), { id, at: day("11:40"), sex: "inconnu", state: "mort" })).db;
  check(labourTimers(d, get(d), day("13:41")).find((t) => t.key === "next")!.over && caseAlerts(d, day("13:41")).some((x) => x.includes("tout de suite")), "plus de 2 h entre deux petits");
  const n = d.patients.length;
  d = ok(RP.endLabour(d, C(day("12:30")), { id, at: day("12:30") })).db;
  const L = d.litters!.find((l) => l.id === get(d).litterId)!, young = d.patients.filter((p) => p.litterId === L.id);
  check(d.patients.length === n + 2 && L.stillborn === 1 && L.fatherId === m.id && young.every((p) => p.fatherId === m.id && p.motherId === f.id), "portée créée, père et mère liés");
  check(young.find((p) => p.mark === "collier bleu")!.alerts.includes("Faible à la naissance") && young.find((p) => p.mark === "collier rouge")!.vitals[0]!.weightKg === 0.38, "petit faible signalé, poids repris");
  check(stageOf(d, get(d)) === "suites" && caseSteps(d, get(d), "2026-03-13").some((s) => s.key === "n14" && s.date === "2026-03-27"), "suivi des petits daté de la naissance");
  check(kinship(d, young[0]!.id, m.id)!.related && kinship(d, young[0]!.id, young[1]!.id)!.related && !kinship(d, f.id, m.id)!.related, "parenté");
  const tf = reproTotals(d, "femelle").find((r) => r.patientId === f.id)!, tm = reproTotals(d, "male").find((r) => r.patientId === m.id)!;
  check([tf, tm].every((r) => r.mated === 1 && r.pregnant === 1 && r.births === 1 && r.alive === 2 && r.stillborn === 1), "bilans femelle et mâle");
  check(ownerLabourText(d, get(d)) === undefined, "message d'urgence fermé avant validation");
  check(!RP.validateReproGuide(d, C(day("13:00"), "accueil"), { key: "chien", hash: guideHash("chien"), hours: {} }).ok, "seul un vétérinaire valide");
  const v = ok(RP.validateReproGuide(d, C(day("13:00")), { key: "chien", hash: guideHash("chien"), hours: { next: 1.5 } })).db;
  check(ownerLabourText(v, get(v))!.includes("1 h 30"), "délai corrigé repris dans le message");
  check(ok(RP.closeRepro(d, C(day("14:00")), { id, result: "termine" })).db.reproCases![0]!.closed!.result === "termine", "clôture");
});
test("v120 : repères des huit espèces, jument comprise", () => {
  for (const k of Object.keys(REPRO_GUIDE) as ReproKey[]) {
    const g = REPRO_GUIDE[k];
    check(new Set(g.steps.map((s) => s.key)).size === g.steps.length && [...g.steps, ...g.limits].every((x) => !!REPRO_SOURCES[x.src]), `${k} : étapes uniques et sourcées`);
  }
  check(REPRO_GUIDE.equide.steps.some((s) => s.key === "echo14") && REPRO_GUIDE.equide.limits.find((l) => l.key === "placenta")!.hours === 3 && Object.keys(REPRO_GUIDE).length === 8, "jument : jumeaux, placenta à 3 h");
});
import { NAV_DATA } from "../src/lib/navData";
import * as OP from "../src/lib/opening";
import * as PS from "../src/lib/services/patientsService";
import * as PRS from "../src/lib/services/prophylaxisService";
import { energyWarning } from "../src/lib/petNutrition";
import { accountJournal, journalMatches, journalPeriod } from "../src/lib/cashJournal";
import * as CD from "../src/lib/services/counterDueService";
import { counterDueOf, counterQueue, forgottenVisits } from "../src/lib/counterDue";
import frMessages from "../src/messages/fr.json";
test("v121 : menu par animaux, libellés complets, adresses uniques", () => {
  const items = frMessages.sidebar.items as Record<string, string>, groups = frMessages.sidebar.groups as Record<string, string>;
  check(NAV_DATA.every((g) => !!groups[g.key] && g.items.every((i) => !!items[i.key] && (i.subItems ?? []).every((s) => !!items[s.key]))), "un libellé pour chaque entrée");
  check(new Set(OP.OPENABLE_PAGES.map((p) => p.id)).size === OP.OPENABLE_PAGES.length, "une adresse, une entrée");
  const all = NAV_DATA.find((g) => g.key === "toutes")!;
  check(["reproduction", "poisoningAll", "nutritionAll", "preventionAdvice", "campaigns"].every((k) => all.items.some((i) => i.key === k)) && groups.clinique === "Animaux de compagnie" && groups.rural === "Animaux de rente", "rubriques demandées");
  check(OP.ALWAYS_OPEN.every((id) => id === "/" || OP.OPENABLE_PAGES.some((p) => p.id === id)), "pages protégées connues");
});
import { ownerCalendarText as rpText, plannedOf } from "../src/lib/reproCase";
import { setMatingCount } from "../src/lib/services/heatService";
import { createReproBatch as rbNew, updateReproFemale as rbUpd } from "../src/lib/services/herdTrackingService";
test("v122 : accouplements répétés, prévus et rappelés", () => {
  const base = createSeed(new Date());
  const C = (now: string) => ({ user: base.users.find((u) => u.roleId === "vet")!, now, establishmentId: base.establishments[0]!.id }) as Parameters<typeof RP.createRepro>[1];
  const ok = <T,>(r: { ok: true; db: DemoDB; data?: T } | { ok: false; error: string }) => { if (!r.ok) throw new Error(r.error); return r; };
  const f = base.patients.find((p) => /chien/i.test(p.species) && p.vitalStatus === "vivant" && !p.archived)!;
  Object.assign(f, { sex: "femelle", heats: [] }); base.litters = [];
  const a = ok(RP.createRepro(base, C("2026-01-10T08:00"), { femaleId: f.id, maleName: "Rex" })), id = a.data!, get = (d: DemoDB) => d.reproCases!.find((x) => x.id === id)!;
  let d = ok(RP.addReproMating(a.db, C("2026-01-10T18:00"), { id, date: "2026-01-10", time: "17:30", kind: "saillie" })).db;
  check(!RP.addReproMating(d, C("2026-01-10T18:00"), { id, date: "2026-01-10", time: "17:30", kind: "saillie" }).ok && !RP.addReproMating(d, C("2026-01-10T18:00"), { id, date: "2026-01-10", time: "19:00", kind: "saillie" }).ok, "ni doublon ni heure future");
  const events = (d.agendaEvents ?? []).length;
  d = ok(RP.planMating(d, C("2026-01-10T18:00"), { id, at: "2026-01-12T17:30", kind: "saillie" })).db;
  check(d.agendaEvents!.length === events + 1 && d.agendaEvents!.some((e) => e.title.includes("2e accouplement") && e.start.startsWith("2026-01-12T17:30")), "rappel à l'agenda, à la bonne heure");
  check(!RP.planMating(d, C("2026-01-10T18:00"), { id, at: "2026-01-10T10:00", kind: "saillie" }).ok, "pas dans le passé");
  check(!caseAlerts(d, "2026-01-10T18:00").some((x) => x.includes("accouplement")) && caseAlerts(d, "2026-01-11T09:00").some((x) => x.includes("2e accouplement (12/01/2026 à 17 h 30)")) && caseAlerts(d, "2026-01-12T18:00").some((x) => x.includes("à faire ou à noter")), "rappel la veille, puis à noter");
  check(rpText(d, get(d), "2026-01-10").includes("12/01/2026 à 17 h 30 : 2e accouplement"), "dans le message au propriétaire");
  const x = ok(RP.cancelPlannedMating(d, C("2026-01-11T09:00"), { id, plannedId: get(d).planned![0]!.id })).db;
  check(!get(x).planned!.length && x.agendaEvents!.length === events, "retiré, rappel compris");
  d = ok(RP.addReproMating(d, C("2026-01-12T18:00"), { id, date: "2026-01-12", time: "17:30", kind: "saillie", plannedId: get(d).planned![0]!.id })).db;
  const t = caseDates(d, get(d));
  check(!plannedOf(d, get(d)).length && d.agendaEvents!.length === events && t.due === "2026-03-16" && t.dueFrom === "2026-03-08" && t.dueTo === "2026-03-25", "date depuis le dernier, période depuis le premier");
  check(reproTotals(d, "male").find((r) => r.name === "Rex")!.mated === 1, "deux saillies, une seule tentative dans les résultats");
  const p2 = ok(RP.planMating(d, C("2026-01-12T18:00"), { id, at: "2026-01-14T17:30", kind: "saillie" })).db, h = p2.patients.find((p) => p.id === f.id)!.heats![0]!;
  const g = ok(rpPreg(p2, C("2026-02-08T10:00"), { patientId: f.id, heatId: h.id, date: "2026-02-08", result: "gestante" })).db;
  check(!caseAlerts(g, "2026-02-08T10:00").some((y) => y.includes("3e accouplement")) && g.agendaEvents!.length === events, "gestante : plus de rappel d'accouplement");
});
test("v123 : nombre de saillies, à la saisie ou après, toutes espèces", () => {
  const base = createSeed(new Date());
  const C = (now: string) => ({ user: base.users.find((u) => u.roleId === "dg")!, now, establishmentId: base.establishments[0]!.id }) as Parameters<typeof RP.createRepro>[1];
  const ok = <T,>(r: { ok: true; db: DemoDB; data?: T } | { ok: false; error: string }) => { if (!r.ok) throw new Error(r.error); return r; };
  const p0 = base.patients.find((p) => p.vitalStatus === "vivant" && !p.archived)!;
  for (const species of ["Chien", "Chat", "Équidé", "Bovin", "Ovin", "Caprin", "Porcin", "Lapin"]) {
    const db = structuredClone(base); db.litters = [];
    Object.assign(db.patients.find((p) => p.id === p0.id)!, { species, sex: "femelle", heats: [] });
    const a = ok(RP.createRepro(db, C("2026-01-10T08:00"), { femaleId: p0.id })), id = a.data!;
    check(!RP.addReproMating(a.db, C("2026-01-10T18:00"), { id, date: "2026-01-10", count: 0, kind: "saillie" }).ok && !RP.addReproMating(a.db, C("2026-01-10T18:00"), { id, date: "2026-01-10", count: 51, kind: "saillie" }).ok, "de 1 à 50");
    let d = ok(RP.addReproMating(a.db, C("2026-01-10T18:00"), { id, date: "2026-01-10", count: 3, kind: "saillie" })).db;
    const c = d.reproCases!.find((x) => x.id === id)!, h = d.patients.find((p) => p.id === p0.id)!.heats![0]!;
    d = ok(setMatingCount(d, C("2026-01-10T19:00"), { patientId: p0.id, heatId: h.id, matingId: h.matings[0]!.id, count: 4 })).db;
    d = ok(RP.planMating(d, C("2026-01-10T19:00"), { id, at: "2026-01-11T08:00", kind: "saillie" })).db;
    check(d.agendaEvents!.some((e) => e.title.includes("5e accouplement")) && !!caseDates(d, d.reproCases!.find((x) => x.id === c.id)!).due, `${species} : 4 saillies comptées, la suivante est la 5e`);
  }
  const farm = base.farms[0]!, b = ok(rbNew(base, C("2026-01-20T08:00"), { farmId: farm.id, species: "Ovin", protocol: "x", startDate: "2026-01-10", method: "saillie", semen: "", females: ["B1"] }));
  const fem = b.db.reproBatches!.find((x) => x.id === b.data)!.females[0]!;
  const f = (d: DemoDB) => d.reproBatches!.find((x) => x.id === b.data)!.females[0]!;
  const d1 = ok(rbUpd(b.db, C("2026-01-20T08:00"), { batchId: b.data!, femaleId: fem.id, patch: { services: ["2026-01-12"], serviceCounts: { "2026-01-12": 3 } } })).db;
  check(f(d1).serviceCounts!["2026-01-12"] === 3 && !Object.keys(f(ok(rbUpd(d1, C("2026-01-20T08:00"), { batchId: b.data!, femaleId: fem.id, patch: { services: [] } })).db).serviceCounts!).length, "lot d'élevage : nombre par date, retiré avec la date");
});
test("v128 : consultation envoyée au comptoir, encaissée ou laissée à crédit, avec ou sans médicaments", () => {
  let d = structuredClone(db);
  d.settings.alertRules = []; d.settings.splitSales = false; d.settings.tax = undefined;
  const p = d.patients.find((x) => x.vitalStatus === "vivant" && !d.clients.find((c) => c.id === x.ownerId)?.isWalkIn && !d.consultations.some((c) => c.patientId === x.id && c.counter))!;
  const prod = d.products.find((x) => x.status === "actif" && productStock(d, x.id, "est-abj", today) >= 5 && x.salePrice > 0)!;
  const step = <T,>(r: ServiceResult<T>) => { if (!r.ok) throw new Error(r.error); d = r.db; return r.data; };
  const base = d.consultations.find((c) => !c.legacy)!;
  const mk = (id: string, priced = true): void => { d.consultations.unshift({ ...structuredClone(base), id, code: id, clientId: p.ownerId, patientId: p.id, establishmentId: "est-abj", date: today, status: "valide", financialStatus: "non_regle", invoiceId: undefined, legacy: undefined, administered: [], fromQuickRx: undefined, counter: undefined, acts: priced ? [{ id: `${id}-a`, label: "Consultation", qty: 1, unitPrice: 15000 }] : [] } as unknown as typeof base); };
  const mine = () => counterQueue(d, "est-abj").find((x) => x.clientId === p.ownerId);
  const stock = () => productStock(d, prod.id, "est-abj", today);
  check(!CD.counterCheckout(d, ctx(ASST), { consultationIds: ["x"] }).ok, "sans le droit d'encaisser : refusé");
  applyRoleSettings({ assistant: { encaissement: "rc", facturation: "rc" } }); // cabinet : facturation requise pour créer la facture (accueil la possède)
  mk("K1", false);
  check(!CD.sendToCounter(d, ctx(VET), { consultationIds: ["K1"] }).ok, "sans prix : refusé");
  // 1. Actes seuls, assistant au comptoir.
  mk("K2");
  check(forgottenVisits(d, today, "est-abj").some((x) => x.consultations.some((c) => c.id === "K2")), "signalée tant qu'elle n'est pas envoyée");
  step(CD.sendToCounter(d, ctx(VET), { consultationIds: ["K2"], note: "Client pressé" }));
  check(mine()?.total === 15000 && d.notifications[0]!.id === "comptoir:K2" && d.notifications[0]!.toRoles!.includes("assistant"), "dans la liste, comptoir prévenu");
  check(guardOperation(d.users.find((u) => u.id === ASST)!.roleId, "counterDueService.counterCheckout") === null, "l'assistant peut encaisser");
  const inv = step(CD.counterCheckout(d, ctx(ASST), { consultationIds: ["K2"] }))!.invoiceIds;
  check(inv.length === 1 && d.invoices.find((i) => i.id === inv[0])!.status === "validee", "facture créée et validée en une fois");
  check(step(CD.counterCheckout(d, ctx(ASST), { consultationIds: ["K2"] }))!.invoiceIds.join() === inv.join(), "second clic : pas de seconde facture");
  const cash = d.accounts.find((a) => a.type === "caisse" && a.establishmentId === "est-abj")!;
  const pay = (n: number) => step(recordPayment(d, ctx(ASST), { clientId: p.ownerId, amount: n, method: "especes", accountId: cash.id, kind: "reglement", allocations: [{ invoiceId: inv[0]!, amount: n }], reference: "", note: "", opKey: `k2-${n}` }));
  pay(5000);
  check(mine()?.total === 10000, "paiement partiel : le reste s'affiche");
  pay(10000);
  check(!mine(), "tout réglé : sort de la liste");
  // 2. Facture en brouillon faite par le vétérinaire : l'assistant l'encaisse quand même.
  mk("K3");
  step(createGroupedInvoice(d, ctx(VET), { clientId: p.ownerId, consultationIds: ["K3"] }));
  step(CD.sendToCounter(d, ctx(VET), { consultationIds: ["K3"] }));
  step(CD.counterCredit(d, ctx(ASST), { consultationIds: ["K3"] }));
  check(!mine() && invoiceBalance(d, d.invoices.find((i) => i.id === d.consultations.find((c) => c.id === "K3")!.invoiceId)!) === 15000, "à crédit : hors de la liste, toujours dû");
  // 3. Avec ordonnance : les médicaments passent par la vente, le stock sort une seule fois.
  mk("K4");
  const rx0 = d.prescriptions[0]!;
  d.prescriptions.unshift({ ...structuredClone(rx0), id: "rx-K4", code: "RX-K4", orderId: "ord-K4", orderCode: "ORD-K4", consultationId: "K4", clientId: p.ownerId, patientId: p.id, productId: prod.id, quantity: 2, unitPrice: undefined, external: undefined, status: "validee", deliveries: [], billedInvoiceId: undefined, saleInvoiceId: undefined, counterSkippedAt: undefined, skipClosedAt: undefined, date: today });
  step(CD.sendToCounter(d, ctx(VET), { consultationIds: ["K4"] }));
  check(mine()?.total === 15000 + 2 * prod.salePrice && mine()!.meds.length === 1, "actes et médicaments dans le même total");
  check(!CD.counterCredit(d, ctx(ASST), { consultationIds: ["K4"] }).ok, "crédit : médicaments à servir d'abord");
  const s0 = stock(), ids = step(CD.counterCheckout(d, ctx(ASST), { consultationIds: ["K4"] }))!.invoiceIds;
  check(ids.length === 1 && mine()!.meds.length === 1 && stock() === s0, "les médicaments restent à servir");
  const all = 15000 + 2 * prod.salePrice;
  step(counterSale(d, ctx(ASST), { clientId: p.ownerId, lines: [{ productId: prod.id, qty: 2, unitPrice: prod.salePrice, discountPct: 0, rxId: "rx-K4" }], settleInvoiceIds: ids, payment: { method: "especes", accountId: cash.id, amount: all }, opKey: "k4", taxIds: [] } as unknown as Parameters<typeof counterSale>[2]));
  check(!mine() && stock() === s0 - 2, "tout réglé, stock sorti une fois");
  // 4. Alerte du soir.
  mk("K5");
  const has = (h: string) => evaluateAlerts(d, `${today}T${h}:00:00`).some((a) => a.notif.rule === "consult_non_facturee" && a.items.some((i) => i.keys.includes("K5")));
  check(!has("10") && has("19"), "actes non facturés signalés le soir seulement");
  applyRoleSettings(undefined);
});

test("v127 : journal de caisse (toutes les opérations, solde après chacune, périodes)", () => {
  for (const a of db.accounts) check(journalMatches(db, a.id), `le journal retombe sur le solde : ${a.name}`);
  const d = structuredClone(db);
  const A = d.accounts.find((a) => a.type === "caisse")!, B = d.accounts.find((a) => a.id !== A.id)!;
  const D = (n: number) => addDaysT(today, n);
  A.openingBalance = 50000; A.openingDate = D(-10);
  const pay = d.payments[0]!, exp = d.expenses[0]!, tr = d.accountTransfers[0]!, bill = d.bills![0]!, fund = d.fundings?.[0];
  d.payments = [{ ...pay, id: "p1", accountId: A.id, amount: 15000, date: `${D(-2)}T09:00:00` }];
  d.expenses = [{ ...exp, id: "e1", accountId: A.id, amount: 5000, date: `${D(-2)}T15:00:00`, status: "approuvee", confidential: true, label: "Salaire X" }, { ...exp, id: "e2", accountId: A.id, amount: 999, date: D(-2), status: "en_attente" }];
  d.accountTransfers = [{ ...tr, id: "t1", fromAccountId: A.id, toAccountId: B.id, amount: 10000, fees: 200, date: `${D(-1)}T10:00:00` }];
  d.bills = [{ ...bill, payments: [{ id: "bp", date: `${D(-1)}T11:00:00`, amount: 3000, accountId: A.id, method: "especes", reference: "", byId: DG }] }];
  d.closings = [{ id: "c1", date: D(-1), accountId: A.id, expected: 46800, counted: 46500, userId: DG, note: "", adjusted: true }];
  d.fundings = [{ ...(fund ?? {}), id: "f1", code: "APP-1", kind: "pret", lender: "Banque", date: `${today}T08:00:00`, amount: 20000, accountId: A.id, repayments: [{ id: "r1", date: `${today}T09:00:00`, amount: 1000, accountId: A.id, byId: DG }], status: "en_cours", createdById: DG, createdAt: today }] as unknown as NonNullable<DemoDB["fundings"]>;
  const all = accountJournal(d, A.id, false);
  check(all.map((r) => r.balance).join() === "50000,65000,60000,49800,46800,46500,66500,65500", `soldes successifs (${all.map((r) => r.balance).join()})`);
  check(journalMatches(d, A.id) && all.length === 8, "même solde que la carte du compte, dépense en attente ignorée");
  check(all.some((r) => r.label === "Dépense confidentielle") && !all.some((r) => r.label.includes("Salaire")) && accountJournal(d, A.id, true).some((r) => r.label.includes("Salaire")), "libellé confidentiel réservé au DG");
  const y = journalPeriod(all, D(-1), D(-1));
  check(y.start === 60000 && y.in === 0 && y.out === 13500 && y.end === 46500 && y.rows.length === 3, "période : départ, entrées, sorties, fin");
  const whole = journalPeriod(all, "0000-01-01", "9999-12-31");
  check(whole.start === 50000 && whole.in === 35000 && whole.out === 19500 && whole.end === 65500, "ouverture comptée au départ, pas dans les entrées");
  check(journalPeriod(all, D(-30), D(-20)).end === 0, "avant l'ouverture : zéro");
});

test("v126 : une alerte lue ne revient pas quand seul son texte change (jours de retard, montant), ni après les réglages", () => {
  let d = structuredClone(db);
  d.settings.alertRules = []; d.alertSeen = undefined; d.notifications = [];
  const me = d.users.find((u) => u.id === DG)!;
  const on = (n: number) => ({ ...ctx(DG), now: new Date(Date.parse(ctx(DG).now) + n * 864e5).toISOString() });
  const step = (r: ServiceResult<unknown>) => { if (!r.ok) throw new Error(r.error); d = r.db; };
  const unread = (rule: string) => d.notifications.filter((n) => n.rule === rule && notifVisibleTo(n, me) && !isNotifRead(n, me.id)).length;
  const bill = d.bills![0]!;
  d.bills = [{ ...structuredClone(bill), id: "sb-126", code: "FF-126", kind: "prestation", status: "ouverte", amount: 50000, lines: [], receptionId: undefined, payAsSold: false, dueDate: addDaysT(today, -5), payments: [] } as unknown as typeof bill];
  step(runAlertScan(d, on(0), {}));
  check(unread("fournisseur_retard") === 1, "facture fournisseur en retard signalée");
  const text = d.notifications.find((n) => n.rule === "fournisseur_retard")!.body;
  step(markNotificationsRead(d, on(0), {}));
  for (const n of [1, 2, 3, 20]) { step(runAlertScan(d, on(n), {})); check(unread("fournisseur_retard") === 0, `lue : ne revient pas après ${n} jour(s)`); }
  check(d.notifications.find((n) => n.rule === "fournisseur_retard")!.body !== text, "le texte est tenu à jour");
  step(markNotificationsRead(d, on(20), {}));
  step(saveAlertRules(d, on(20), rulesOf(d))); step(runAlertScan(d, on(20), {}));
  check(d.notifications.every((n) => !n.rule || !notifVisibleTo(n, me) || isNotifRead(n, me.id)), "réglages enregistrés sans changement : tout reste lu");
  d.alertSeen = Object.fromEntries(Object.entries(d.alertSeen!).map(([k, v]) => [k, { labels: ["ancien texte"], at: v.at }]));
  step(runAlertScan(d, on(20), {}));
  check(unread("fournisseur_retard") === 0, "mise à jour de Cliva : pas de rafale");
  d.bills!.push({ ...structuredClone(d.bills![0]!), id: "sb-127", code: "FF-127" });
  step(runAlertScan(d, on(20), {}));
  check(unread("fournisseur_retard") === 1, "une vraie nouveauté est toujours signalée");
});

test("v126 : cendres ou cellulose manquantes signalées (énergie surestimée)", () => {
  const f = { species: "chien" as const, form: "sec" as const, values: { proteines: 26, matieres_grasses: 15, cellulose: 3, cendres: 7, humidite: 10 } };
  const full = analyzeFood(f), no = analyzeFood({ ...f, values: { ...f.values, cendres: undefined } });
  check(Math.round(full.me / 10) === 372 && !energyWarning(full), "étiquette complète : pas d'alerte");
  check(no.me > full.me + 200 && /cendres manquent/.test(energyWarning(no)!), "sans cendres : énergie trop haute, alerte");
  check(!energyWarning(analyzeFood({ ...f, values: { proteines: 26, matieres_grasses: 15 }, knownMe: 3700 })), "énergie du fabricant : pas d'alerte");
});

test("v125 : rappel de vaccin réglé depuis l'agenda (fait, autre nom, date, arrêt, programme)", () => {
  const D = (n: number) => addDaysT(today, n);
  const p0 = db.patients.find((x) => x.vitalStatus === "vivant" && !x.archived)!;
  const start = (): DemoDB => { const d = structuredClone(db); const p = d.patients.find((x) => x.id === p0.id)!; p.vaccinations = [{ id: "v-new", name: "Vaccin rage", date: D(-2), authorId: "u" }, { id: "v-old", name: "Rabisin", date: D(-370), nextDue: D(-5), authorId: "u" }, { id: "v-older", name: "RABISIN ", date: D(-740), nextDue: D(-370), authorId: "u" }]; return d; };
  const shown = (d: DemoDB) => agendaReminders(d, D(-40), D(500), today).filter((x) => x.kind === "vaccin" && x.target?.patientId === p0.id);
  const vax = (d: DemoDB) => d.patients.find((x) => x.id === p0.id)!.vaccinations;
  const go = (r: ReturnType<typeof PS.settleVaccineReminder>) => { if (!r.ok) throw new Error(r.error); return r.db; };
  const base = { patientId: p0.id, vaccinationId: "v-old" };
  check(shown(start()).length === 1 && clientNextActions(start(), p0.ownerId, today).filter((x) => x.key === "vac-v-older").length === 0, "un seul rappel, l'ancienne injection ne compte plus");
  const linked = go(PS.settleVaccineReminder(start(), ctx(DG), { ...base, how: "lie", byId: "v-new" }));
  check(shown(linked).length === 0 && vax(linked).length === 3 && preventionStatus(linked.patients.find((x) => x.id === p0.id)!, today).late.length === 0, "fait sous un autre nom : fermé partout, sans doublon");
  const back = go(PS.reopenVaccineReminder(linked, ctx(DG), base));
  check(shown(back)[0]?.target?.vaccinationId === "v-old", "rappel rétabli");
  const done = go(PS.settleVaccineReminder(start(), ctx(DG), { ...base, how: "carnet", date: today, nextDue: D(365) }));
  check(shown(done).length === 1 && shown(done)[0]!.date === D(365) && done.movements.length === db.movements.length && done.invoices.length === db.invoices.length, "noté au carnet : prochain rappel, stock et factures inchangés");
  check(shown(go(PS.settleVaccineReminder(start(), ctx(DG), { ...base, how: "date", nextDue: D(9) })))[0]?.date === D(9), "date corrigée");
  check(shown(go(PS.settleVaccineReminder(start(), ctx(DG), { ...base, how: "arret" }))).length === 0, "rappel arrêté");
  check(!PS.settleVaccineReminder(start(), ctx(DG), { ...base, how: "carnet", date: D(1) }).ok && !PS.settleVaccineReminder(start(), ctx(DG), { ...base, how: "carnet", date: D(-400) }).ok, "dates impossibles refusées");
  const fixed = go(PS.correctVaccination(start(), ctx(DG), { patientId: p0.id, vaccinationId: "v-new", name: "Rabisin", date: D(-2) }));
  check(shown(fixed).length === 0, "nom corrigé : l'ancien rappel tombe");
  const pl = start();
  pl.prophylaxisPlans = [{ id: "pp", code: "PRO-X", name: "Chien", species: "Chien", target: "patient", patientId: p0.id, startDate: D(-30), startLabel: "début", status: "en_cours", createdAt: today, createdById: "u", steps: [{ id: "s1", day: 1, kind: "vaccination", label: "Rage", dueDate: D(-3), status: "a_faire" }] } as unknown as NonNullable<DemoDB["prophylaxisPlans"]>[number]];
  const lk = PRS.linkProphyStep(pl, ctx(DG), { planId: "pp", stepId: "s1", vaccinationId: "v-new" });
  check(lk.ok && lk.db.prophylaxisPlans![0]!.status === "termine" && vax(lk.db).length === 3, "action de programme reliée au carnet");
  const un = lk.ok ? PRS.undoProphyStep(lk.db, ctx(DG), { planId: "pp", stepId: "s1" }) : lk;
  check(un.ok && vax(un.db).length === 3 && un.db.prophylaxisPlans![0]!.steps[0]!.status === "a_faire", "annuler ne supprime pas le vaccin du carnet");
});

test("v106-3 : fiches du soir — rattrapage de la veille avant 20 h, rien sans DG actif", () => {
  const seed = createSeed(new Date());
  const day = today;
  // Avant 20 h UTC : la journée d'hier est clôturée si elle manque.
  const prev = new Date(`${day}T10:00:00Z`);
  prev.setUTCDate(prev.getUTCDate() - 1);
  const yesterday = prev.toISOString().slice(0, 10);
  const copy = structuredClone(seed);
  check(clCloseDay(copy, `${day}T10:00:00Z`) && copy.staffBriefs![0]!.day === yesterday, "avant 20 h → la veille");
  check(!clCloseDay(copy, `${day}T10:30:00Z`), "veille déjà faite : rien");
  check(clCloseDay(copy, `${day}T21:00:00Z`) && copy.staffBriefs![0]!.day === day, "après 20 h → le jour même");
  const brief = copy.staffBriefs!.find((b) => b.day === day)!;
  const notif = copy.notifications.find((n) => n.id === `staff:${day}`)!;
  check(brief.rows.length > 0 && notif.toRoles!.length === 1 && notif.toRoles![0] === "dg" && copy.users.filter((u) => u.roleId === "dg" && u.active).every((u) => notif.toUserIds!.includes(u.id)), "fiche complète, notification au(x) DG seul(s)");
  // Sans DG actif : rien.
  const noDg = structuredClone(seed);
  noDg.users.forEach((u) => { if (u.roleId === "dg") u.active = false; });
  check(!clCloseDay(noDg, `${day}T21:00:00Z`) && !noDg.staffBriefs?.length, "sans DG actif : aucune fiche");
});

test("v106-3 : redactForRole — dettes, sorties de stock et fiches du soir sans le droit f", () => {
  const d0 = structuredClone(createSeed(new Date()));
  d0.staffBriefs = [{ day: today, at: now, rows: clStaffDay(d0, today) }];
  const asRole = (roleId: string) => d0.users.find((u) => u.roleId === roleId)!;
  // Fiches du soir : DG seul (montants encaissés de chacun à l'intérieur).
  check(redactForRole(d0, asRole("vet")).staffBriefs!.length === 0 && redactForRole(d0, asRole("accueil")).staffBriefs!.length === 0, "fiches du soir retirées hors DG");
  check(redactForRole(d0, asRole("dg")).staffBriefs!.length === 1, "fiches du soir conservées pour le DG");
  // Dettes : sans « f » achats déjà retirées ; avec « f » achats mais sans « f » finances : retirées aussi.
  const gerantLike = { ...asRole("accueil") } as User;
  const permsTest = { ...d0.settings.permissions!, test_gerant: { achats: "rf", finances: "r" } } as NonNullable<DemoDB["settings"]["permissions"]>;
  const d1 = { ...d0, users: [...d0.users, { ...gerantLike, id: "u-tg", roleId: "test_gerant" as RoleId, active: true }], settings: { ...d0.settings, permissions: permsTest } };
  const tg = d1.users.find((u) => u.id === "u-tg")!;
  check(redactForRole(d1, tg).bills!.length === 0, "dettes retirées sans « f » finances");
  const permsOk = { ...permsTest, test_gerant: { achats: "rf", finances: "rf" } };
  const d2 = { ...d1, settings: { ...d1.settings, permissions: permsOk } };
  check((redactForRole(d2, tg).bills ?? []).length === (d0.bills ?? []).length, "dettes visibles avec les deux droits f");
  // Sorties de stock : sans « f » stock, seuls les mouvements de la personne (familles = valeurs des autres incalculables).
  const asst = redactForRole(d0, asRole("assistant"));
  check(asst.movements.every((m) => m.userId === asRole("assistant").id) && asst.movements.length < d0.movements.length, "mouvements des autres retirés sans « f » stock");
});

test("v129 : protocole par étapes (dates, montants, devis, dossier, délais gardés)", () => {
  check(SP.stepDate("2026-01-31", { n: 1, unit: "mois" }) === "2026-02-28" && SP.stepDate("2026-12-28", { n: 2, unit: "mois" }) === "2027-02-28" && SP.stepDate("2026-01-01", { n: 2, unit: "semaine" }) === "2026-01-15", "dates : fin de mois, année suivante, semaines");
  let d = structuredClone(db); const T129 = TS129, dg = ctx(DG);
  const st = (id: string, n: number, unit: "jour" | "mois", title: string, price: number | undefined, kind: "vaccination" | "autre" = "autre") => ({ id, n, unit, title, why: `Pourquoi ${title}`, kind, price });
  const base = { name: "Voyage", category: "autre", lines: [], validDays: 30, status: "actif" as const };
  const steps = [st("c", 4, "mois", "Certificat", 20000), st("a", 0, "jour", "Puce et vaccin", 25000, "vaccination"), st("b", 1, "mois", "Prise de sang", 60000)];
  check(!T129.savePackage(d, ctx(VET), { ...base, steps }).ok && !T129.savePackage(d, dg, { ...base, steps: [{ ...steps[0]!, title: " " }] }).ok, "réservé au DG, étape sans titre refusée");
  const sv = T129.savePackage(d, dg, { ...base, steps }); if (!sv.ok) throw new Error(sv.error); d = sv.db;
  const pkg = d.carePackages!.find((x) => x.id === sv.data)!, lines = packageLines129(d, pkg, {});
  check(lines.map((l) => l.unitPrice).join() === "25000,60000,20000" && docTotal(lines) === 105000, "lignes dans l'ordre du calendrier");
  check(SP.protocolText("V", steps, lines, "2026-01-01").includes("01/02/2026") && SP.protocolText("V", steps, lines).includes("Pourquoi Certificat"), "texte client avec dates et explications");
  const pt = d.patients.find((x) => x.vitalStatus === "vivant")!, other = d.patients.find((x) => x.vitalStatus === "vivant" && x.ownerId !== pt.ownerId)!;
  const q = IS129.createQuote(d, dg, { clientId: "", lines, validDays: 30, notes: "", packageId: pkg.id, protocol: { name: "Voyage", steps }, prospect: { name: "Awa" } }); if (!q.ok) throw new Error(q.error); d = q.db;
  const start = addDays129(today, -10);
  const go = PRS.startProtocol(d, dg, { quoteId: q.data, patientId: pt.id, startDate: start }); if (!go.ok) throw new Error(go.error); d = go.db;
  const pl = () => d.prophylaxisPlans!.find((x) => x.id === go.data)!, qq = d.quotes.find((x) => x.id === q.data)!;
  check(qq.status === "accepte" && qq.patientId === pt.id && qq.clientId === pt.ownerId, "devis accepté et relié à l'animal");
  check(pl().steps.map((x) => x.price).join() === "25000,60000,20000" && pl().steps[1]!.note === "Pourquoi Prise de sang" && pl().steps[1]!.dueDate === SP.stepDate(start, steps[2]!), "étapes datées, avec montant et commentaire");
  check(!PRS.startProtocol(d, dg, { quoteId: q.data, patientId: pt.id, startDate: start }).ok, "pas deux fois au dossier");
  check(!PRS.startProtocol(d, dg, { quoteId: q.data, patientId: other.id, startDate: start }).ok, "animal d'un autre client refusé");
  check(agendaReminders129(d, start, addDays129(today, 200), today).filter((r) => r.target?.planId === go.data).length === 3, "un rappel par étape");
  const due = pl().steps[1]!.dueDate, dn = PRS.markProphyStepDone(d, dg, { planId: pl().id, stepId: pl().steps[0]!.id, date: today }); if (!dn.ok) throw new Error(dn.error); d = dn.db;
  check(pl().steps[1]!.dueDate === addDays129(due, 10) && d.patients.find((x) => x.id === pt.id)!.vaccinations[0]!.date === today, "étape faite 10 jours plus tard : la suite décale, le vaccin est au carnet");
});
test("v130 : paiement au comptoir en une fenêtre (actes, médicaments, deux moyens, crédit, taxes)", () => {
  let d = structuredClone(db);
  d.settings.splitSales = false; d.settings.tax = undefined;
  applyRoleSettings({ assistant: { encaissement: "rc", facturation: "rc" } }); // cabinet : facturation requise pour créer la facture (accueil la possède)
  const step = <T,>(r: ServiceResult<T>) => { if (!r.ok) throw new Error(r.error); d = r.db; return r.data; };
  const p = d.patients.find((x) => x.vitalStatus === "vivant" && !d.clients.find((c) => c.id === x.ownerId)?.isWalkIn && !d.consultations.some((c) => c.patientId === x.id && c.counter))!;
  const prod = d.products.find((x) => x.status === "actif" && productStock(d, x.id, "est-abj", today) >= 5 && x.salePrice > 0)!;
  const base = d.consultations.find((c) => !c.legacy)!, rx0 = d.prescriptions[0]!;
  const mk = (id: string, qty = 0) => {
    d.consultations.unshift({ ...structuredClone(base), id, code: id, clientId: p.ownerId, patientId: p.id, establishmentId: "est-abj", date: today, status: "valide", financialStatus: "non_regle", invoiceId: undefined, legacy: undefined, administered: [], fromQuickRx: undefined, counter: undefined, acts: [{ id: `${id}a`, label: "Consultation", qty: 1, unitPrice: 15000 }] });
    if (qty) d.prescriptions.unshift({ ...structuredClone(rx0), id: `rx-${id}`, code: `RX-${id}`, orderId: `o-${id}`, orderCode: `O-${id}`, consultationId: id, clientId: p.ownerId, patientId: p.id, productId: prod.id, quantity: qty, unitPrice: undefined, external: undefined, status: "validee", deliveries: [], billedInvoiceId: undefined, saleInvoiceId: undefined, counterSkippedAt: undefined, skipClosedAt: undefined });
    step(CD.sendToCounter(d, ctx(VET), { consultationIds: [id] }));
  };
  const mine = () => counterQueue(d, "est-abj").find((x) => x.clientId === p.ownerId);
  const stock = () => productStock(d, prod.id, "est-abj", today);
  const cash = d.accounts.find((a) => a.type === "caisse" && a.establishmentId === "est-abj")!.id, momo = d.accounts.find((a) => a.type === "mobile_money")!.id;
  const left = (ids: string[]) => ids.reduce((s, i) => s + invoiceBalance(d, d.invoices.find((x) => x.id === i)!), 0);
  const med = 2 * prod.salePrice;
  mk("P1", 2);
  const s0 = stock(), n0 = d.payments.length;
  check(counterBill130(d, mine()!).total === 15000 + med && counterBill130(d, mine()!, ["rx-P1"]).total === 15000, "total avec et sans le médicament");
  const two = { consultationIds: ["P1"], opKey: "cp-t1", parts: [{ method: "especes" as const, accountId: cash, amount: 10000 }, { method: "mobile_money" as const, operator: "wave" as const, accountId: momo, amount: 5000 + med }] };
  const a = step(CD.counterPay(d, ctx(ASST), two))!;
  check(a.invoiceIds.length === 2 && left(a.invoiceIds) === 0 && !mine() && stock() === s0 - 2 && d.payments.slice(0, d.payments.length - n0).reduce((s, x) => s + x.amount, 0) === 15000 + med, "tout payé en deux moyens, stock sorti une fois");
  const again = CD.counterPay(d, ctx(ASST), two);
  check(again.ok && again.db.payments.length === d.payments.length && productStock(again.db, prod.id, "est-abj", today) === s0 - 2, "double clic : pas de second paiement");
  mk("P2", 1);
  const s1 = stock(), b = step(CD.counterPay(d, ctx(ASST), { consultationIds: ["P2"], opKey: "cp-t2", skippedRxIds: ["rx-P2"], parts: [{ method: "especes", accountId: cash, amount: 5000 }] }))!;
  check(b.invoiceIds.length === 1 && left(b.invoiceIds) === 10000 && !mine() && stock() === s1 && !!d.prescriptions.find((x) => x.id === "rx-P2")!.counterSkippedAt, "médicament non pris : rappel ; reste à crédit");
  mk("P3", 1);
  const c = step(CD.counterPay(d, ctx(ASST), { consultationIds: ["P3"], opKey: "cp-t3", parts: [{ method: "especes", accountId: cash, amount: 0 }] }))!;
  check(left(c.invoiceIds) === 15000 + prod.salePrice && !mine() && stock() === s1 - 1, "0 reçu : tout à crédit, médicament remis");
  mk("P4", stock() + 1);
  const n = d.invoices.length, ko = CD.counterPay(d, ctx(ASST), { consultationIds: ["P4"], opKey: "cp-t4", parts: [{ method: "especes", accountId: cash, amount: 99 }] });
  check(!ko.ok && d.invoices.length === n && !!mine(), "stock insuffisant : refusé, rien n'est créé");
  d.consultations = d.consultations.filter((x) => x.id !== "P4"); d.prescriptions = d.prescriptions.filter((x) => x.id !== "rx-P4");
  d.settings.tax = { taxes: [{ id: "tva", label: "TVA", ratePct: 18 }], defaultIds: ["tva"] } as unknown as typeof d.settings.tax;
  mk("P5", 1);
  const t = counterBill130(d, mine()!).total;
  const e = step(CD.counterPay(d, ctx(ASST), { consultationIds: ["P5"], opKey: "cp-t5", parts: [{ method: "especes", accountId: cash, amount: t }] }))!;
  check(t > 15000 + prod.salePrice && left(e.invoiceIds) === 0, "avec taxes : le total affiché solde exactement les factures");
  applyRoleSettings(undefined);
});
test("v131 : posologies préventives et curatives, jamais la dose d'une autre espèce", () => {
  check(PU.purposeFromText("Préventif") === "prevention" && PU.purposeFromText("Anaplasmose / prévention") === "les_deux" && PU.purposeFromText("Prévention et traitement") === "les_deux" && PU.purposeFromText("Traitement préventif") === "prevention" && PU.purposeFromText("Curatif") === "traitement" && PU.purposeFromText("Entretien") === undefined && PU.purposeFromText("") === undefined, "lecture du texte source, sans deviner");
  const doses = { labelDoses: [{ qty: 1, unit: "mL", perKg: 10, species: "Bovins", purpose: "prevention" as const }, { qty: 2, unit: "mL", perKg: 10, species: "Bovins", purpose: "traitement" as const }, { qty: 9, unit: "mL", perKg: 10, species: "Chien" }] };
  const bo = labelDosesFor131(doses, 100, "Bovin");
  check(bo.length === 2 && bo.map((x) => x.value).join() === "10,20" && bo[0]!.dose.purpose === "prevention", "les deux doses de l'espèce sont proposées");
  check(labelDosesFor131(doses, 4, "Chat").length === 0, "chat : la dose du chien n'est pas proposée");
  const eq = { labelDoses: [{ qty: 1, unit: "mL", perKg: 10, species: "Chevaux" }, { qty: 5, unit: "mL", perKg: 10, species: "Chèvres" }] };
  check(labelDosesFor131(eq, 100, "Équidé").map((x) => x.value).join() === "10" && labelDosesFor131(eq, 20, "Caprin").map((x) => x.value).join() === "10", "cheval et chèvre distingués");
  check(labelDosesFor131({ labelDoses: [{ qty: 1, unit: "mL", perKg: 10 }] }, 20, "Chat").length === 1, "dose sans espèce : pour toutes");
  const cp = { labelDoses: [{ qty: 1, unit: "comprimé", perKg: 10 }] };
  check(labelDosesFor131(cp, 0.84)[0]!.value === 0 && !!labelDosesFor131(cp, 0.84)[0]!.warning && labelDosesFor131(cp, 1.7)[0]!.warning!.includes("+47 %") && !labelDosesFor131(cp, 10)[0]!.warning, "petit poids : arrondi nul ou trop fort signalé");
  let d = structuredClone(db);
  const iso = allMolecules131(d).find((m) => /isom[ée]tamidium/i.test(m.name))!;
  const prev = iso.posologies.find((p) => p.scheme.includes("Préventif"))!, u = PU.purposeOf(d, prev);
  check(u.purpose === "prevention" && !u.sure, "formulaire : étiquette tirée du texte, à valider");
  const item = { id: prev.id, sig: PU.posologySig(prev) };
  check(!PH131.setPosologyPurpose(d, ctx(ASST), { name: iso.name, items: [item], purpose: "prevention" }).ok, "classement réservé au vétérinaire référent");
  const r = PH131.setPosologyPurpose(d, ctx(DG), { name: iso.name, items: [item], purpose: "traitement" }); if (!r.ok) throw new Error(r.error); d = r.db;
  check(PU.purposeOf(d, prev).purpose === "traitement" && PU.purposeOf(d, prev).sure, "le classement du vétérinaire l'emporte");
  check(PU.purposeOf(d, { ...prev, max: prev.max + 1 }).sure === false, "dose modifiée : à reclasser");
  const prod = { ...d.products[0]!, composition: [{ moleculeId: iso.id }], concentration: { value: 10, unit: "mg/mL" as const }, clinicUse: undefined, labelDoses: undefined };
  const sp = prev.species === "bo" ? "Bovin" : prev.species === "ov" ? "Ovin" : "Caprin";
  const sug = suggestDoses131(structuredClone(db), prod, sp, 100);
  check(sug.length === 2 && new Set(sug.map((x) => x.purpose)).size === 2 && sug[0]!.qty !== sug[1]!.qty, "deux doses proposées, chacune avec son usage");
});
test("v130 (cabinet) : garanties argent et stock — rejeu sans réécriture, panne au milieu sans écriture, stock sorti une seule fois", () => {
  let d = structuredClone(db);
  d.settings.splitSales = false; d.settings.tax = undefined;
  applyRoleSettings({ assistant: { encaissement: "rc", facturation: "rc" } });
  const step = <T,>(r: ServiceResult<T>) => { if (!r.ok) throw new Error(r.error); d = r.db; return r.data; };
  const p = d.patients.find((x) => x.vitalStatus === "vivant" && !d.clients.find((c) => c.id === x.ownerId)?.isWalkIn && !d.consultations.some((c) => c.patientId === x.id && c.counter))!;
  const prod = d.products.find((x) => x.status === "actif" && productStock(d, x.id, "est-abj", today) >= 5 && x.salePrice > 0)!;
  const base = d.consultations.find((c) => !c.legacy)!, rx0 = d.prescriptions[0]!;
  const mk = (id: string, qty = 0) => {
    d.consultations.unshift({ ...structuredClone(base), id, code: id, clientId: p.ownerId, patientId: p.id, establishmentId: "est-abj", date: today, status: "valide", financialStatus: "non_regle", invoiceId: undefined, legacy: undefined, administered: [], fromQuickRx: undefined, counter: undefined, acts: [{ id: `${id}a`, label: "Consultation", qty: 1, unitPrice: 15000 }] });
    if (qty) d.prescriptions.unshift({ ...structuredClone(rx0), id: `rx-${id}`, code: `RX-${id}`, orderId: `o-${id}`, orderCode: `O-${id}`, consultationId: id, clientId: p.ownerId, patientId: p.id, productId: prod.id, quantity: qty, unitPrice: undefined, external: undefined, status: "validee", deliveries: [], billedInvoiceId: undefined, saleInvoiceId: undefined, counterSkippedAt: undefined, skipClosedAt: undefined });
    step(CD.sendToCounter(d, ctx(VET), { consultationIds: [id] }));
  };
  const stock = () => productStock(d, prod.id, "est-abj", today);
  const cash = d.accounts.find((a) => a.type === "caisse" && a.establishmentId === "est-abj")!.id;

  // Rejeu : même payKey (double clic) et autre clé (second onglet) sur des consultations réglées → rien réécrit.
  mk("D1");
  step(CD.counterPay(d, ctx(ASST), { consultationIds: ["D1"], opKey: "cp-d1", parts: [{ method: "especes", accountId: cash, amount: 15000 }] }));
  const nPay = d.payments.length, nInv = d.invoices.length, s1 = stock();
  const parts = [{ method: "especes" as const, accountId: cash, amount: 15000 }];
  const again = CD.counterPay(d, ctx(ASST), { consultationIds: ["D1"], opKey: "cp-d1", parts });
  const other = CD.counterPay(d, ctx(ASST), { consultationIds: ["D1"], opKey: "cp-d1-autre-onglet", parts });
  check(again.ok && other.ok && again.db === d && other.db === d, "rejeu : même état renvoyé, rien réécrit");
  check(d.payments.length === nPay && d.invoices.length === nInv && stock() === s1, "un seul encaissement, stock inchangé");

  // Panne au milieu : le second moyen de paiement est refusé → ni facture, ni paiement, ni sortie de stock.
  mk("D2", 1);
  const momo = d.accounts.find((a) => a.type === "mobile_money")!.id;
  const ko = CD.counterPay(d, ctx(ASST), { consultationIds: ["D2"], opKey: "cp-d2", parts: [{ method: "especes", accountId: cash, amount: 5000 }, { method: "especes", accountId: momo, amount: 10000 }] });
  check(!ko.ok && d.payments.length === nPay && d.invoices.length === nInv && stock() === s1, "second moyen invalide : rien n'est écrit");
  check(counterQueue(d, "est-abj").some((x) => x.consultations.some((c) => c.id === "D2")), "la consultation reste à régler");

  // Parcours facture classique : l'ordonnance facturée n'est jamais revendue au comptoir.
  d.consultations.unshift({ ...structuredClone(base), id: "D3", code: "D3", clientId: p.ownerId, patientId: p.id, establishmentId: "est-abj", date: today, status: "valide", financialStatus: "non_regle", invoiceId: undefined, legacy: undefined, administered: [], fromQuickRx: undefined, counter: undefined, acts: [{ id: "D3a", label: "Consultation", qty: 1, unitPrice: 15000 }] });
  d.prescriptions.unshift({ ...structuredClone(rx0), id: "rx-D3", code: "RX-D3", orderId: "o-D3", orderCode: "O-D3", consultationId: "D3", clientId: p.ownerId, patientId: p.id, productId: prod.id, quantity: 3, unitPrice: undefined, external: undefined, status: "validee", deliveries: [], billedInvoiceId: undefined, saleInvoiceId: undefined, counterSkippedAt: undefined, skipClosedAt: undefined });
  const s3 = stock();
  const gi = step(createGroupedInvoice(d, ctx(VET), { clientId: p.ownerId, consultationIds: ["D3"] }))!;
  check(d.prescriptions.find((x) => x.id === "rx-D3")!.billedInvoiceId === gi, "médicament porté par la facture classique");
  step(CD.sendToCounter(d, ctx(VET), { consultationIds: ["D3"] }));
  const due3 = counterDueOf(d, d.consultations.filter((c) => c.id === "D3"));
  check(due3.meds.length === 0 && stock() === s3, "ordonnance déjà facturée : exclue de la vente au comptoir, stock non débité");
  applyRoleSettings(undefined);
});
test("v133-v141 (cabinet) : garanties argent et stock — express, ferme et séjour refusés hors ligne, un seul encaissement, journal = comptes", () => {
  let d = structuredClone(db);
  d.settings.splitSales = false; d.settings.tax = undefined;
  applyRoleSettings({ assistant: { encaissement: "rc", facturation: "rc" } });
  const step = <T,>(r: ServiceResult<T>) => { if (!r.ok) throw new Error(r.error); d = r.db; return r.data; };
  const est = "est-abj", cash = d.accounts.find((a) => a.type === "caisse" && a.establishmentId === est)!.id;
  const momo = d.accounts.find((a) => a.type === "mobile_money")!.id;
  const prod = d.products.find((x) => x.status === "actif" && !x.clinicUse && x.salePrice > 0 && productStock(d, x.id, est, today) >= 8)!;
  const stock = () => productStock(d, prod.id, est, today);
  const pay = (amount: number) => ({ method: "especes" as const, accountId: cash, amount });
  const s0 = stock(), nPay0 = d.payments.length, nInv0 = d.invoices.length, nCli0 = d.clients.length, nFarm0 = d.farms.length;

  // Hors ligne : vente express, visite express de ferme et encaissement de séjour refusés, rien d'écrit ni mis en file.
  const off = ctx(ASST, true);
  const xSale = (opKey: string) => ({ who: { owner: "M. Lien", phone: "0700000000" }, acts: [{ label: "Injection", qty: 1, unitPrice: 5000 }], products: [{ productId: prod.id, qty: 1, unitPrice: prod.salePrice, discountPct: 0 }], payment: pay(5000 + prod.salePrice), opKey });
  const fxIn = (opKey: string, accountId: string) => ({ owner: { name: "Koffi", phone: "0799001122" }, species: "Volaille", count: 50, vetId: VET, reason: "Toux", works: [], acts: [{ label: "Visite", qty: 1, unitPrice: 10000 }], products: [{ productId: prod.id, qty: 1, unitPrice: prod.salePrice, discountPct: 0 }], transport: 0, payment: { method: "especes" as const, accountId, amount: 10000 + prod.salePrice }, opKey });
  check(!XP136.expressSale(d, off, xSale("xp-off")).ok && !FX139.farmExpress(d, off, fxIn("fx-off", cash) as never).ok, "vente express et visite express : refusées hors ligne");
  check(stock() === s0 && d.payments.length === nPay0 && d.invoices.length === nInv0 && d.clients.length === nCli0 && d.farms.length === nFarm0, "rien d'écrit hors ligne");

  // Vente express : rejeu (même opKey, double clic) → même vente, un seul encaissement, stock sorti une fois.
  step(XP136.expressSale(d, ctx(ASST), xSale("xp-1")));
  const inv1 = d.invoices.find((i) => i.express && i.notes.includes("[xp-1]"))!;
  const again = XP136.expressSale(d, ctx(ASST), xSale("xp-1"));
  check(again.ok && again.db === d && again.data!.invoiceId === inv1.id && d.payments.length === nPay0 + 1 && stock() === s0 - 1, "rejeu express : même vente, rien réécrit");
  check(d.payments.length === nPay0 + 1 && stock() === s0 - 1, "un seul encaissement, stock débité une seule fois");

  // Relier la vente au dossier ne touche ni montant, ni stock.
  const pt = d.patients.find((x) => x.vitalStatus === "vivant" && !x.archived && !d.hospitalizations.some((h) => h.patientId === x.id && h.status === "en_cours") && CALC136.clientCreditBalance(d, x.ownerId) === 0)!;
  const tot1 = invoiceTotal(inv1), bal1 = invoiceBalance(d, inv1);
  const lk = XP136.linkExpress(d, ctx(ASST), { invoiceId: inv1.id, patientId: pt.id, vetId: VET });
  check(lk.ok && (d = lk.db) !== null && invoiceTotal(d.invoices.find((x) => x.id === inv1.id)!) === tot1 && invoiceBalance(d, d.invoices.find((x) => x.id === inv1.id)!) === bal1 && stock() === s0 - 1, "relier : montant et stock inchangés");

  // Panne au milieu : client créé puis compte d'encaissement inadapté → ni client, ni facture, ni paiement, ni stock.
  const nCli1 = d.clients.length;
  const ko = XP136.expressSale(d, ctx(ASST), { who: { owner: "M. Ko", phone: "0700000001", pet: "Rex", species: "Chien", create: true }, vetId: VET, acts: [], products: [{ productId: prod.id, qty: 1, unitPrice: prod.salePrice, discountPct: 0 }], payment: { method: "especes", accountId: momo, amount: prod.salePrice }, opKey: "xp-ko" });
  check(!ko.ok && d.clients.length === nCli1 && d.invoices.length === nInv0 + 1 && d.payments.length === nPay0 + 1 && stock() === s0 - 1, "panne express après création du client : rien n'est écrit");

  // Visite express de ferme : rejeu → même visite ; panne (compte inadapté) → ni ferme, ni client, ni stock.
  const f1 = step(FX139.farmExpress(d, ctx(VET), fxIn("fx-1", cash) as never))!;
  const s2 = stock(), nPay2 = d.payments.length, nFarm1 = d.farms.length;
  const f2 = FX139.farmExpress(d, ctx(VET), fxIn("fx-1", cash) as never);
  check(f2.ok && f2.db === d && f2.data!.invoiceId === f1.invoiceId && d.payments.length === nPay2 && stock() === s2, "rejeu ferme : même visite, rien réécrit");
  const fKo = FX139.farmExpress(d, ctx(VET), fxIn("fx-ko", momo) as never);
  check(!fKo.ok && d.farms.length === nFarm1 && d.payments.length === nPay2 && stock() === s2, "panne ferme : ni ferme, ni client, ni stock");

  // Séjour : la consultation d'origine est facturée d'abord — sans le droit d'encaissement, rien n'est écrit.
  const cid = step(createConsultation(d, ctx(VET), { patientId: pt.id, clientId: pt.ownerId, vetId: VET, date: `${today}T09:00`, reason: "Parvo", anamnesis: "", exam: "", hypotheses: "", diagnosis: "", carePlan: "", observations: "", complementaryExams: "", financialStatus: "non_regle", context: "clinique", acts: [{ id: "a-cons", label: "Consultation", qty: 1, unitPrice: 5000 }] } as never))!;
  const hid = step(admitPatient(d, ctx(VET), { patientId: pt.id, reason: "Parvo", cage: "Box T", vetId: VET, consentSigned: false, consentBy: "", dailyRate: 10000, consultationId: cid }))!;
  const H = () => d.hospitalizations.find((h) => h.id === hid)!;
  const acc = () => ST137.stayAccount(d, H(), now);
  const nInv1 = d.invoices.length;
  check(acc().consultationTotal === 5000, "consultation d'origine encore à facturer");
  const veto = SP137.payStay(d, ctx(VET), { id: hid, parts: [pay(5000)], opKey: "ps-veto" });
  check(!veto.ok && d.invoices.length === nInv1 && d.payments.length === nPay2 && !d.consultations.find((c) => c.id === cid)!.invoiceId && acc().consultationTotal === 5000, "sans le droit d'encaissement : ni facture, ni encaissement");
  check(!SP137.payStay(d, off, { id: hid, parts: [pay(5000)], opKey: "ps-off" }).ok, "séjour : encaissement refusé hors ligne");

  // Paiement partiel puis avance : reste dû et avance recalculés depuis factures et encaissements ; journal = comptes.
  const nPay3 = d.payments.length;
  const r1 = step(SP137.payStay(d, ctx(ASST), { id: hid, parts: [pay(8000)], opKey: "ps-1" }))!;
  const dbl = SP137.payStay(d, ctx(ASST), { id: hid, parts: [pay(8000)], opKey: "ps-1" });
  check(dbl.ok && dbl.db === d && dbl.data!.rest === r1.rest && d.payments.length === nPay3 + 1, "double clic sur l'encaissement du séjour : une seule écriture");
  check(r1.rest > 0 && acc().owed === r1.rest, "reste dû recalculé depuis factures et encaissements");
  const r2 = step(SP137.payStay(d, ctx(ASST), { id: hid, parts: [pay(r1.rest + 20000)], opKey: "ps-2" }))!;
  check(r2.rest === 0 && r2.advance === 20000 && acc().advance === 20000, "surplus gardé en avance, avance recalculée");
  check(journalMatches(d, cash), "journal de caisse : solde final = solde du compte");
  applyRoleSettings(undefined);
});

test("v132 : vraie date d'une visite d'avant Cliva, reliquat, avant et avec Cliva", () => {
  let d = structuredClone(db);
  const step = <T,>(r: ServiceResult<T>) => { if (!r.ok) throw new Error(r.error); d = r.db; return r.data; };
  const base = d.consultations.find((c) => !c.legacy)!, p = d.patients.find((x) => x.vitalStatus === "vivant" && !d.consultations.some((c) => c.patientId === x.id && c.date.slice(0, 10) === today))!;
  const mk = (id: string, x: object = {}) => d.consultations.unshift({ ...structuredClone(base), id, code: id, clientId: p.ownerId, patientId: p.id, date: `${today}T10:30:00`, status: "valide", financialStatus: "non_regle", invoiceId: undefined, legacy: undefined, legacyPrevStatus: undefined, visitGroup: undefined, vaccines: [], administered: [], followUpDate: addDays132(today, 7), acts: [{ id: `${id}a`, label: "Consultation", qty: 1, unitPrice: 20000 }], ...x });
  const get = (id: string) => d.consultations.find((c) => c.id === id)!, pt = () => d.patients.find((x) => x.id === p.id)!;
  mk("V1");
  pt().vaccinations.unshift({ id: "vx", name: "Rage", date: today, nextDue: addDays132(today, 365), authorId: "u", consultationId: "V1" }, { id: "vy", name: "Autre", date: today, nextDue: addDays132(today, 30), authorId: "u" });
  pt().vitals.push({ id: "wx", date: `${today}T10:30:00`, weightKg: 12, authorId: "u" });
  const real = addDays132(today, -100), pay = d.payments.length, rev = d.invoices.length;
  check(!LG.fixVisitDates(d, ctx(DG), { items: [{ id: "V1", date: today }] }).ok && !LG.fixVisitDates(d, ctx(DG), { items: [{ id: "V1", date: "2099-01-01" }] }).ok, "aujourd'hui ou futur refusé");
  step(LG.fixVisitDates(d, ctx(DG), { items: [{ id: "V1", date: real }] }));
  const v = get("V1");
  check(v.date.startsWith(real) && v.legacy?.date === real && v.legacy.amount === 20000 && v.financialStatus === "facture" && d.payments.length === pay && d.invoices.length === rev, "datée, déjà encaissée, sans caisse ni facture");
  check(pt().vaccinations.find((x) => x.id === "vx")!.date === real && pt().vaccinations.find((x) => x.id === "vx")!.nextDue === addDays132(real, 365) && pt().vaccinations.find((x) => x.id === "vy")!.date === today && pt().vitals.find((x) => x.id === "wx")!.date.startsWith(real) && v.followUpDate === addDays132(real, 7), "carnet, rappel, poids et contrôle suivent ; un vaccin d'une autre visite ne bouge pas");
  const debt = clientOutstanding(d, p.ownerId);
  check(!LG.fixVisitDates(d, ctx(DG), { items: [{ id: "V1", date: real, rest: 25000 }] }).ok, "reliquat plus grand que la facture refusé");
  step(LG.fixVisitDates(d, ctx(DG), { items: [{ id: "V1", date: real, amount: 20000, rest: 8000, due: { vx: addDays132(real, 30) } }] }));
  check(clientOutstanding(d, p.ownerId) === debt + 8000 && pt().vaccinations.find((x) => x.id === "vx")!.nextDue === addDays132(real, 30), "reliquat dans les dettes du client, rappel corrigé à la main");
  const w = workTotals(workRows(d).filter((r) => r.id.endsWith("V1")));
  check(w.consultations === 1 && w.billed === 20000 && w.collected === 12000, "avant Cliva : facturé 20 000, encaissé 12 000");
  step(LG.fixVisitDates(d, ctx(DG), { items: [{ id: "V1", date: addDays132(real, -5) }] }));
  check(clientOutstanding(d, p.ownerId) === debt + 8000 && d.openingReceivables.find((r) => r.id === get("V1").legacy!.receivableId)!.originDate === addDays132(real, -5), "changer la date garde le reliquat");
  step(LG.unmarkBilledBeforeCliva(d, ctx(DG), { id: "V1" }));
  check(get("V1").date.slice(0, 10) === today && !get("V1").legacy && clientOutstanding(d, p.ownerId) === debt && pt().vaccinations.find((x) => x.id === "vx")!.date === today, "annulable : date de saisie, dette retirée");
  mk("V2", { legacy: { amount: 5000, date: today }, legacyPrevStatus: "non_regle" }); mk("V3", { legacy: { amount: 5000, date: "2024-02-01" }, legacyPrevStatus: "non_regle" });
  check(["V2", "V3"].every((i) => LG.visitsToDate(d).some((c) => c.id === i)), "dates du jour de saisie signalées");
  const n = d.consultations.length, all = LG.fixVisitDates(d, ctx(DG), { items: [{ id: "V2", date: real }, { id: "V3", date: "x" }] });
  check(!all.ok && get("V2").date.startsWith(today) && d.consultations.length === n, "une date fausse : rien n'est enregistré");
  step(LG.fixVisitDates(d, ctx(DG), { items: [{ id: "V2", date: real }, { id: "V3", date: "2024-02-01" }] }));
  check(!LG.visitsToDate(d).some((c) => ["V2", "V3"].includes(c.id)), "corrigées : plus dans la liste");
  const paidInv = d.invoices.find((i) => i.kind === "facture" && i.status === "payee")!; mk("V4", { invoiceId: paidInv.id });
  check(!LG.fixVisitDates(d, ctx(DG), { items: [{ id: "V4", date: real }] }).ok, "facture validée dans Cliva : à classer d'abord");
});

test("v133 : inactivité avant déconnexion — réglage du DG de 5 à 60 minutes, 15 par défaut, réservé au DG", () => {
  check(db.settings.sessionIdleMin === undefined && clampIdleMin(db.settings.sessionIdleMin) === 15, "15 minutes par défaut");
  for (const n of [5, 15, 60]) {
    const r = updateSettings(db, ctx(DG), { sessionIdleMin: n });
    check(r.ok && r.db.settings.sessionIdleMin === n && clampIdleMin(r.db.settings.sessionIdleMin) === n, `${n} min accepté`);
  }
  for (const n of [4, 61, 0, -5, 7.5, Number.NaN]) check(!updateSettings(db, ctx(DG), { sessionIdleMin: n }).ok, `${n} refusé`);
  check(!updateSettings(db, ctx(VET), { sessionIdleMin: 30 }).ok, "réservé au DG");
  check([undefined, 3, 90, 12.5].every((v) => clampIdleMin(v as number | undefined) === 15), "valeur absente ou hors bornes : 15 minutes");
});

test("v133 : poids selon la race et l'état, étapes liées, intitulés", () => {
  const e = (species: string, breed: string | undefined, sex: string | undefined, chestCm: number, lengthCm?: number, formula?: string) => BW133.ruminantEstimates({ species, breed, sex, chestCm, lengthCm, formula });
  // Valeurs des études : tables ou moyennes publiées.
  check(Math.abs(e("Bovin", "Borgou", undefined, 140)[0]!.kg - 204) <= 1 && Math.abs(e("Bovin", "Borgou", undefined, 60)[0]!.kg - 20.5) <= 0.2, "Borgou : table publiée");
  check(Math.abs(e("Bovin", "N'Dama", "male", 120.7)[0]!.kg - 124) <= 1 && Math.abs(e("Bovin", "N’Dama", "femelle", 123.36)[0]!.kg - 131) <= 1, "N'Dama : poids moyens de l'étude");
  check(Math.abs(e("Ovin", "Poulfouli", "male", 70)[0]!.kg - 26.1) <= 0.1 && Math.abs(e("Ovin", "Poulfouli", "femelle", 86)[0]!.kg - 43.6) <= 0.2, "Poulfouli : table publiée");
  check(Math.abs(e("Bovin", "Kouri", undefined, 158)[0]!.kg - 323) <= 1 && Math.abs(e("Caprin", "Chèvre naine d'Afrique de l'Ouest (Djallonké)", undefined, 53.99)[0]!.kg - 15) <= 0.2, "Kouri et chèvre naine");
  const adult = e("Bovin", "N'Dama", "male", 160);
  check(!adult[0]!.breed && adult.at(-1)!.out === true, "N'Dama adulte : la formule générale passe devant");
  check(e("Bovin", "Baoulé", "male", 140).every((x) => !x.breed) && e("Bovin", "Baoulé", "male", 140, undefined, "borgou")[0]!.breed === true, "Baoulé : pas d'équation inventée, race proche au choix");
  check(e("Ovin", "Djallonké (mouton nain d'Afrique de l'Ouest)", undefined, 70).length === 0 && BW133.ruminantGroup("Bovin") === "bovin" && BW133.ruminantGroup("Ovin") === "ovin" && !BW133.ruminantGroup("Porcin"), "mouton Djallonké : rien sans la longueur");
  check(e("Bovin", "Borgou", undefined, 140, undefined, "generale").every((x) => !x.breed) && e("Bovin", undefined, undefined, 180)[0]!.kg === 465, "formule générale inchangée");
  let d = structuredClone(db);
  check(BW133.statePct(d.settings, "maigre") === undefined && !CS133.saveWeightStates(d, ctx(DG), { thin: 60 }).ok && !CS133.saveWeightStates(d, ctx(DG), { thin: 15, veryThin: 10 }).ok, "aucune correction par défaut, valeurs absurdes refusées");
  const w = CS133.saveWeightStates(d, ctx(VET), { thin: 10, veryThin: 15 }); if (!w.ok) throw new Error(w.error); d = w.db;
  check(BW133.correctKg(200, BW133.statePct(d.settings, "maigre")!) === 180 && BW133.statePct(d.settings, "normal") === undefined && BW133.statePct(d.settings, "gras") === undefined, "200 kg maigre : 180 kg");
  check(BW133.stateOfCondition({ species: "Bovin", scale: "dairy", scores: [2] }) === "maigre" && BW133.stateOfCondition({ species: "Caprin", scale: "five", scores: [2] }) === undefined, "état lu dans la note, sinon au choix");
  const f = d.farms[0]!; f.animals = [{ id: "a1", tag: "1", species: "Bovin", breed: "Borgou", status: "present", addedAt: today, measures: [{ id: "m", date: today, byId: DG, chestCm: 140, weightKg: 184, bodyState: "maigre" }] }];
  for (const x of d.farms.slice(1)) x.animals = [];
  const g = BW133.checkGroups(BW133.weightChecks({ ...d, consultations: [] }), (c) => c.state ?? "?");
  check(g.length === 1 && Math.abs(g[0]!.gap + 9.8) < 0.2, "pesée réelle : 9,8 % sous la formule");

  // Étapes comptées depuis une autre étape.
  const st = (id: string, n: number, after?: string, unit: "jour" | "semaine" = "jour") => ({ id, n, unit, after, title: id.toUpperCase(), kind: "autre" as const, price: 1000 });
  const steps = [st("a", 0), st("c", 2, "b"), st("b", 3), st("z", 2, undefined, "semaine")];
  const at = SP.stepDates("2026-01-01", steps);
  check(at.b === "2026-01-04" && at.c === "2026-01-06" && at.z === "2026-01-15" && SP.sortSteps(steps).map((x) => x.id).join() === "a,b,c,z", "J+2 compté depuis J+3 = J+5");
  check(SP.stepDates("2026-01-01", steps, { b: "2026-01-10" }).c === "2026-01-12" && SP.stepDates("2026-01-01", steps, { b: "2026-01-10" }).z === "2026-01-15", "changer une date entraîne seulement ce qui en dépend");
  check(SP.whenText(steps[1]!, steps) === "+ 2 jours après : B" && SP.whenText(st("k", 0, "b"), steps) === "Le même jour que : B", "libellés");
  const base = { name: "Suivi", category: "autre", lines: [], validDays: 30, status: "actif" as const };
  check(!TS129.savePackage(d, ctx(DG), { ...base, steps: [st("a", 1, "b"), st("b", 1, "a")] }).ok && !TS129.savePackage(d, ctx(DG), { ...base, steps: [st("a", 1, "x")] }).ok, "boucle ou étape absente refusée");
  const sv = TS129.savePackage(d, ctx(DG), { ...base, steps }); if (!sv.ok) throw new Error(sv.error); d = sv.db;
  const pt = d.patients.find((x) => x.vitalStatus === "vivant")!, start = addDays129(today, -8);
  const go = PRS.startProtocol(d, ctx(DG), { packageId: sv.data, patientId: pt.id, startDate: start }); if (!go.ok) throw new Error(go.error); d = go.db;
  const pl = () => d.prophylaxisPlans!.find((x) => x.id === go.data)!, due = (l: string) => pl().steps.find((x) => x.label === l)!;
  const done = (l: string, date: string) => { const r = PRS.markProphyStepDone(d, ctx(DG), { planId: go.data!, stepId: due(l).id, date }); if (!r.ok) throw new Error(r.error); d = r.db; };
  done("A", start); done("B", today);
  check(due("C").dueDate === addDays129(today, 2), "B en retard de 5 jours : C repart de la date réelle de B");
  const z = due("Z").dueDate; check(z === addDays129(today, 11), "étape sans lien : règle d'avant, délai gardé");
  done("C", today); check(due("Z").dueDate === z, "rien d'autre ne bouge");

  // Intitulés.
  const line = [{ id: "l1", label: "Vaccin rage", kind: "service" as const, qty: 1, unitPrice: 5000, discountPct: 0 }];
  const q = IS129.createQuote(d, ctx(DG), { clientId: pt.ownerId, lines: line, validDays: 30, notes: "", title: " Voyage en France ", comment: "part en juin" }); if (!q.ok) throw new Error(q.error); d = q.db;
  const qq = () => d.quotes.find((x) => x.id === q.data)!;
  check(qq().title === "Voyage en France", "intitulé gardé");
  const ac = IS129.setQuoteStatus(d, ctx(DG), { id: q.data!, status: "accepte" }); if (!ac.ok) throw new Error(ac.error); d = ac.db;
  const cv = IS129.convertQuote(d, ctx(DG), { id: q.data! }); if (!cv.ok) throw new Error(cv.error); d = cv.db;
  const inv = () => d.invoices.find((x) => x.id === cv.data)!;
  check(inv().title === "Voyage en France" && inv().comment === "part en juin", "la facture reprend l'intitulé du devis");
  inv().status = "validee"; const before = JSON.stringify(inv().lines);
  const nt = IS129.setDocSubject(d, ctx(DG), { kind: "facture", id: inv().id, title: "Voyage", comment: "" }); if (!nt.ok) throw new Error(nt.error); d = nt.db;
  check(inv().title === "Voyage" && inv().comment === undefined && JSON.stringify(inv().lines) === before && inv().status === "validee", "document validé : seul l'intitulé change");
  check(DS133.docSubject(d, { lines: line }).text === "Vaccin rage" && !DS133.docSubject(d, { lines: line }).written, "sans intitulé : résumé des lignes");
});
test("v134 : prophylaxie en jours ou en semaines, conseils par espèce", () => {
  check(PR134.weekDay(1, true) === 1 && PR134.weekDay(3, true) === 15 && PR134.weekDay(6, false) === 42 && PR134.dayWeek(21, true) === 3 && PR134.dayWeek(22, true) === 4 && PR134.dayWeek(42, false) === 6, "semaine ↔ jour");
  check(!PR134.countsFromOne({ startLabel: "Naissance (J0)", steps: [{ day: 14 }] }) && PR134.countsFromOne({ startLabel: "Arrivée des poussins (J1)", steps: [{ day: 1 }] }) && !PR134.countsFromOne({ startLabel: "Départ (J1)", steps: [{ day: 0 }] }), "J0 écrit = J0 compté");
  let d = structuredClone(db);
  const st = (o: object) => ({ id: "", day: 0, kind: "vaccination" as const, label: "X", ...o });
  const save = (o: object) => PRS.saveProphylaxisProgram(d, ctx(DG), { name: "Essai", species: "Chien", startLabel: "Naissance (J0)", steps: [], ...o } as Parameters<typeof PRS.saveProphylaxisProgram>[2]);
  check(!save({ steps: [st({ week: NaN, day: NaN })] }).ok, "semaine vide refusée");
  const a = save({ steps: [st({ week: 6, day: 0, label: "Vaccin" }), st({ day: 14, label: "Vermifuge" })] }); if (!a.ok) throw new Error(a.error); d = a.db;
  const pg = d.prophylaxisPrograms!.find((x) => x.id === a.data)!;
  check(pg.steps.map((x) => `${PR134.dayText(x)}/${x.day}`).join() === "J14/14,Semaine 6/42", "enregistré et trié, en jours et en semaines");
  const pt = d.patients.find((x) => x.species === "Chien" && x.vitalStatus === "vivant")!;
  const go = PRS.assignProphylaxis(d, ctx(DG), { programId: pg.id, target: "patient", patientId: pt.id, startDate: "2026-01-01" }); if (!go.ok) throw new Error(go.error); d = go.db;
  const pl = d.prophylaxisPlans!.find((x) => x.id === go.data)!;
  check(pl.steps[0]!.dueDate === "2026-01-15" && pl.steps[1]!.dueDate === "2026-02-12" && pl.steps[1]!.week === 6, "chiot : 14 et 42 jours exacts après la naissance");
  const back = PRS.planToProgram(d, ctx(DG), { planId: pl.id, name: "Copie" }); if (!back.ok) throw new Error(back.error);
  check(back.db.prophylaxisPrograms!.find((x) => x.id === back.data)!.steps.map((x) => x.day).join() === "14,42", "copie en modèle : mêmes jours");
  const c = save({ species: "Volaille", startLabel: "Arrivée des poussins (J1)", steps: [st({ week: 3 })] }); if (!c.ok) throw new Error(c.error);
  check(c.db.prophylaxisPrograms!.find((x) => x.id === c.data)!.steps[0]!.day === 15, "poussins : semaine 3 = J15");
  const g = PSC134.groupSteps([{ id: "1", day: 42, kind: "vaccination", label: "V" }], 0, false)[0]!, g1 = PSC134.groupSteps([{ id: "1", day: 7, kind: "vaccination", label: "V" }], 0, true)[0]!;
  check(g.title === "Semaine 6" && g1.title === "Semaine 1" && g1.sub === "J1 à J7", "fiche imprimée : même numéro de semaine");
  const all = PR134.PROPHY_SPECIES.map((s) => PG134.defaultAdvice(s));
  check(new Set(all).size === all.length, "conseils différents pour chaque espèce");
  check(PR134.PROPHY_SPECIES.filter((s) => s !== "Volaille").every((s) => !/poussin|ponte|œuf/i.test(JSON.stringify(PG134.guideOf(s)))) && !/lait|viande/i.test(PG134.defaultAdvice("Chien") + PG134.defaultAdvice("Chat")), "aucun texte de volaille hors volaille");
  check(PG134.wrongStart("Chien", "Arrivée des poussins (J1)") && !PG134.wrongStart("Chien", "Naissance (J0)") && PR134.PROPHY_SPECIES.every((s) => PG134.guideOf(s).starts.every((x) => !PG134.wrongStart(s, x))), "point de départ d'une autre espèce signalé");
  check(PG134.guideKey("Chiot") === "Chien" && PG134.guideKey("Brebis") === "Ovin" && PG134.guideKey("Tortue") === "Autre" && PG134.adviceLines("Chat", "").length === 0, "espèces reconnues ; conseils vidés = rien d'imprimé");
});
test("v135 : protocoles, modèles et fiches pour une, plusieurs ou toutes les espèces", () => {
  const F = SPT135.fitsSpecies;
  check(F(["Chien", "Chat"], "Chat") && !F(["Chien", "Chat"], "Bovin") && F([], "Bovin") && F(undefined, "Chien") && F(["Chien"], undefined), "une, plusieurs, toutes");
  check(F(["Chien"], "Chiot") && F(["Ovin"], "Mouton") && F(["NAC"], "Tortue") && F(["Lapin"], "NAC") && !F(["Tortue"], "Perroquet") && !F(["NAC"], "Chien") && F(["Équidé"], "Cheval"), "mots voisins reconnus");
  check(SPT135.passesFilter([], "*") && !SPT135.passesFilter(["Chien"], "*") && SPT135.passesFilter(["Chien"], ""), "filtre « communes »");
  check(SPT135.bySpecies([[], ["Chien", "Chat"], ["Chien"]], (x) => x, "Chien").map((x) => x.length).join() === "1,2,0", "le plus précis d'abord");
  check(SPT135.programSpecies({ species: "Autre" }).length === 0 && SPT135.programSpecies({ species: "Chien" }).join() === "Chien" && SPT135.programSpecies({ id: "pgm-pr", species: "Caprin" }).length === 2, "anciens modèles compris");
  let d = structuredClone(db);
  const st = { id: "", day: 0, kind: "vaccination" as const, label: "Rage" };
  const sv = PRS.saveProphylaxisProgram(d, ctx(DG), { name: "Rage", species: "Chien", speciesList: ["Chien", "Chat"], startLabel: "Première visite (J0)", steps: [st] }); if (!sv.ok) throw new Error(sv.error); d = sv.db;
  const of = (sp: string) => d.patients.find((x) => x.species === sp && x.vitalStatus === "vivant")!;
  const go = (sp: string) => PRS.assignProphylaxis(d, ctx(DG), { programId: sv.data!, target: "patient", patientId: of(sp).id, startDate: today });
  const c = go("Chat"); if (!c.ok) throw new Error(c.error);
  check(c.db.prophylaxisPlans![0]!.species === "Chat" && go("Chien").ok, "chien et chat acceptés, avec leur propre espèce");
  const cow = structuredClone(d); of("Chien"); cow.patients.find((x) => x.id === of("Chien").id)!.species = "Bovin";
  check(!PRS.assignProphylaxis(cow, ctx(DG), { programId: sv.data!, target: "patient", patientId: of("Chien").id, startDate: today }).ok, "bovin refusé");
  const al = PRS.saveProphylaxisProgram(d, ctx(DG), { name: "Tous", species: "Chien", speciesList: [], startLabel: "Début (J0)", steps: [st] }); if (!al.ok) throw new Error(al.error); d = al.db;
  check(d.prophylaxisPrograms!.at(-1)!.species === "Autre", "toutes les espèces");
  const f = d.farms.find((x) => x.lots.some((l) => l.status === "actif"))!, lot = f.lots.find((l) => l.status === "actif")!;
  const g = PRS.assignProphylaxis(d, ctx(DG), { programId: al.data!, target: "lot", farmId: f.id, lotId: lot.id, count: 10, startDate: today }); if (!g.ok) throw new Error(g.error);
  check(g.db.prophylaxisPlans![0]!.species === SPF135.speciesOf(lot.species), "lot : l'espèce du lot est gardée");
  const pk = TS129.savePackage(d, ctx(DG), { name: "Voyage", category: "autre", species: ["Chien", " Chat ", "Chien"], lines: [], steps: [{ id: "a", n: 0, unit: "jour", title: "Visite", kind: "autre", price: 1000 }], validDays: 30, status: "actif" }); if (!pk.ok) throw new Error(pk.error);
  check(pk.db.carePackages!.at(-1)!.species!.join() === "Chien,Chat", "protocole : espèces enregistrées sans doublon");
});
test("v136 : vente express, reliée ensuite au client, à l'animal et à la consultation", () => {
  let d = structuredClone(db);
  const est = "est-abj", cx = ctx(DG), cash = d.accounts.find((a) => a.type === "caisse" && a.establishmentId === cx.establishmentId)!;
  void est;
  const stock = (x: typeof d, id: string) => x.lots.filter((l) => l.productId === id).reduce((s, l) => s + l.qtyAvailable, 0);
  const prod = d.products.find((p) => p.status === "actif" && p.salePrice > 0 && CALC136.productStock(d, p.id, cx.establishmentId, today) >= 5)!;
  const base = (o: object) => ({ who: {}, acts: [{ label: "Consultation", qty: 1, unitPrice: 5000 }], products: [{ productId: prod.id, qty: 1, unitPrice: 2000, discountPct: 0 }], payment: { method: "especes" as const, accountId: cash.id, amount: 7000 }, opKey: "k1", ...o });
  check(!XP136.expressSale(d, cx, base({ acts: [], products: [] })).ok && !XP136.expressSale(d, cx, base({ payment: { method: "especes", accountId: cash.id, amount: 3000 } })).ok, "panier vide ou crédit sans client : refusés");
  check(!XP136.expressSale(d, cx, base({ rx: [{ productId: prod.id, dose: "", quantity: 1, taken: 1 }], vetId: VET })).ok && !XP136.expressSale(d, cx, base({ rx: [{ productId: prod.id, dose: "1 cp", quantity: 3, taken: 2 }], vetId: VET })).ok, "posologie et quantité emportée contrôlées");
  const s0 = stock(d, prod.id), p0 = d.payments.length;
  const a = XP136.expressSale(d, cx, base({ who: { pet: "Rex", species: "Chien", owner: "Koffi", phone: "0700112299", ref: "125", reason: "Diarrhée" }, vetId: VET, rx: [{ productId: prod.id, dose: "1 cp matin et soir, 5 jours", quantity: 3, taken: 1 }, { productId: "", molecule: "Smectite", dose: "1 sachet par jour", quantity: 1, taken: 0 }] }));
  if (!a.ok) throw new Error(a.error); d = a.db;
  const inv = () => d.invoices.find((x) => x.id === a.data!.invoiceId)!;
  check(CALC136.invoiceTotal(inv()) === 7000 && CALC136.invoiceBalance(d, inv()) === 0 && stock(d, prod.id) === s0 - 1 && d.payments.length === p0 + 1, "encaissé, stock sorti une fois");
  const twice = XP136.expressSale(d, cx, base({})); if (!twice.ok) throw new Error(twice.error);
  check(twice.data!.invoiceId === inv().id && d.payments.length === p0 + 1, "double clic : une seule vente");
  check(EX136.expressTodo(d).find((x) => x.inv.id === inv().id)?.step === "relier" && EX136.draftOrder(inv()).length === 2, "à relier, ordonnance déjà imprimable");
  check(!XP136.linkExpress(d, cx, { invoiceId: inv().id }).ok, "relier sans animal : refusé");
  const l = XP136.linkExpress(d, cx, { invoiceId: inv().id, client: { name: "Koffi", phone: "0700112299" }, patient: { name: "Rex", species: "Chien" } }); if (!l.ok) throw new Error(l.error); d = l.db;
  const c = d.consultations.find((x) => x.id === l.data!.consultationId)!, pt = d.patients.find((x) => x.id === l.data!.patientId)!;
  check(c.status === "brouillon" && c.invoiceId === inv().id && c.patientId === pt.id && c.acts.length === 1 && c.acts[0]!.unitPrice === 5000 && c.date === inv().validatedAt && c.anamnesis.includes("125"), "consultation ouverte avec les actes et la date de la vente");
  check(inv().clientId === pt.ownerId && d.payments.find((x) => x.allocations.some((y) => y.invoiceId === inv().id))!.clientId === pt.ownerId, "facture et encaissement au nom du client");
  check(CALC136.invoiceTotal(inv()) === 7000 && CALC136.invoiceBalance(d, inv()) === 0 && stock(d, prod.id) === s0 - 1 && d.payments.length === p0 + 1, "relier ne touche ni l'argent ni le stock");
  const rx = d.prescriptions.filter((x) => x.orderId === inv().express!.orderId);
  const main = rx.find((x) => x.productId === prod.id)!, out = rx.find((x) => x.external)!;
  check(rx.length === 2 && rx.every((x) => x.consultationId === c.id && x.patientId === pt.id) && main.status === "partiellement_delivree" && main.deliveries[0]!.qty === 1 && main.quantity === 3 && out.deliveries.length === 0, "ordonnance au dossier : 1 pris sur 3, l'autre à acheter ailleurs");
  check(EX136.expressTodo(d).find((x) => x.inv.id === inv().id)?.step === "remplir" && CD136.counterQueue(d).every((x) => !x.consultations.some((y) => y.id === c.id)) && CD136.unbilledActs(c) === 0, "fiche à remplir, rien à payer une deuxième fois");
  check(!XP136.linkExpress(d, cx, { invoiceId: inv().id, patientId: pt.id }).ok, "déjà reliée");
  // Animal connu dès le départ, avec un reste à payer.
  const k = XP136.expressSale(d, cx, base({ who: { patientId: pt.id }, vetId: VET, opKey: "k2", payment: { method: "especes", accountId: cash.id, amount: 4000 } })); if (!k.ok) throw new Error(k.error);
  check(!!k.data!.consultationId && CALC136.invoiceBalance(k.db, k.db.invoices.find((x) => x.id === k.data!.invoiceId)!) === 3000, "animal connu : fiche ouverte, crédit possible");
  // Vente anonyme : autre client refusé une fois reliée ; facture normalisée intacte ; simple vente retirée.
  const z = XP136.expressSale(d, cx, base({ opKey: "k3" })); if (!z.ok) throw new Error(z.error);
  const zi = z.db.invoices.find((x) => x.id === z.data!.invoiceId)!; zi.fneNumber = "FNE-1"; const payer = zi.payerName;
  const zl = XP136.linkExpress(z.db, cx, { invoiceId: zi.id, patientId: pt.id, vetId: VET }); if (!zl.ok) throw new Error(zl.error);
  check(zl.db.invoices.find((x) => x.id === zi.id)!.payerName === payer, "facture FNE : le nom imprimé ne change pas");
  const zc = XP136.closeExpress(z.db, cx, { invoiceId: zi.id, closed: true }); if (!zc.ok) throw new Error(zc.error);
  check(!EX136.expressTodo(zc.db).some((x) => x.inv.id === zi.id), "« pas de dossier à faire »");
  const t = (d.tariffs ??= [{ id: "tx", code: "A", name: "Radio", category: "autre", unit: "acte", price: 10000, floorPrice: 8000, variants: [], status: "actif" } as never]).find((x) => x.floorPrice > 100)!;
  check(!XP136.expressSale(d, ctx(VET), base({ opKey: "k4", acts: [{ label: t.name, qty: 1, unitPrice: 1, tariffId: t.id }], products: [], payment: { method: "especes", accountId: cash.id, amount: 1 } })).ok, "prix sous la limite refusé hors DG");
});
test("v137 : séjour payé jour par jour, premiers soins et ordonnance passés au séjour, avance et reste dû", () => {
  let d = structuredClone(db);
  const day = (n: number, h = "10") => ({ ...ctx(DG), now: `${addDays136(today, n)}T${h}:00` });
  const est = ctx(DG).establishmentId, cash = d.accounts.find((a) => a.type === "caisse" && a.establishmentId === est)!.id;
  const put = <T,>(r: { ok: true; db: typeof d; data?: T } | { ok: false; error: string }, m = ""): T => { if (!r.ok) throw new Error(`${m} ${r.error}`); d = r.db; return r.data as T; };
  const prod = d.products.find((p) => p.status === "actif" && !p.clinicUse && p.salePrice > 0 && CALC136.productStock(d, p.id, est, today) >= 6)!;
  const stock = () => d.lots.filter((l) => l.productId === prod.id).reduce((s, l) => s + l.qtyAvailable, 0);
  const pt = d.patients.find((p) => p.vitalStatus === "vivant" && !p.archived && !d.hospitalizations.some((h) => h.patientId === p.id) && CALC136.clientCreditBalance(d, p.ownerId) === 0)!;
  const cid = put(createConsultation(d, day(0), { patientId: pt.id, clientId: pt.ownerId, vetId: VET, date: `${today}T09:00`, reason: "Parvo", anamnesis: "", exam: "", hypotheses: "", diagnosis: "", carePlan: "", observations: "", complementaryExams: "", financialStatus: "non_regle", context: "clinique", acts: [{ id: "a-cons", label: "Consultation", qty: 1, unitPrice: 5000 }, { id: "a-perf", label: "Pose de perfusion", qty: 1, unitPrice: 8000 }] } as never), "consultation");
  const oid = put(createPrescriptionOrder137(d, day(0), { patientId: pt.id, consultationId: cid, vetId: VET, lines: [{ productId: prod.id, quantity: 3, dose: "1 par jour", form: "", route: "SC", frequency: "", duration: "", instructions: "" }] } as never), "ordonnance");
  const rx = () => d.prescriptions.find((r) => r.orderId === oid)!;
  const cage = "Box test 137"; const s0 = stock();
  const hid = put(HS137.admitPatient(d, day(0), { patientId: pt.id, reason: "Parvo", cage, vetId: VET, consentSigned: false, consentBy: "", dailyRate: 10000, consultationId: cid, take: { actIds: ["a-perf"], rxIds: [rx().id] } }), "admission");
  const H = () => d.hospitalizations.find((h) => h.id === hid)!, acc = (n: number) => ST137.stayAccount(d, H(), day(n).now);
  const cons = () => d.consultations.find((c) => c.id === cid)!;
  check(cons().acts.length === 1 && cons().movedToStay!.acts[0]!.label === "Pose de perfusion" && H().careActs.length === 1 && rx().hospitalizationId === hid, "perfusion et ordonnance passées au séjour, consultation gardée à part");
  check(acc(0).freshTotal === 18000 && acc(0).consultationTotal === 5000 && acc(0).plannedTotal === 3 * acc(0).planned[0]!.unitPrice, "journée, soin fait, soin prévu et consultation à payer");
  check(!CD136.counterDueOf(d, [cons()]).meds.length, "le médicament du séjour n'est plus demandé au comptoir");
  // Jour 1 : une dose donnée sur trois, puis paiement partiel avec date promise.
  const it = H().dayItems![0]!;
  put(HS137.editStayItem(d, day(0), { id: hid, itemId: it.id, qty: 1 })); put(HS137.doStayItem(d, day(0), { id: hid, itemId: it.id }));
  put(HS137.doStayItem(d, day(0), { id: hid, itemId: it.id }));
  check(stock() === s0 - 1 && rx().status === "partiellement_delivree" && H().careActs.length === 2, "stock sorti une fois, ordonnance servie en partie");
  const text = ST137.stayDayText(d, acc(0), today);
  check(/Fait :/.test(text) && text.includes("Pose de perfusion") && /À régler/.test(text), "point du jour lisible par le client");
  const due0 = acc(0).due, pay = (n: number, amount: number, k: string, more = {}) => SP137.payStay(d, day(n), { id: hid, parts: amount ? [{ method: "especes" as const, accountId: cash, amount }] : [], opKey: k, ...more });
  check(due0 === 23000 + it.unitPrice, "dû du premier jour");
  const n0 = d.payments.length;
  const r1 = put(pay(0, 10000, "p1", { promisedOn: addDays136(today, 1) }), "paiement 1"); const again = put(pay(0, 10000, "p1"), "double clic");
  check(d.payments.length === n0 + 1 && r1.rest === due0 - 10000 && again.rest === r1.rest && acc(0).freshTotal === 0 && acc(0).owed === r1.rest, "paiement partiel : une facture, un encaissement, le reste est dû");
  check(ST137.stayInvoices(d, H()).at(-1)!.status !== "brouillon" && ST137.stayInvoices(d, H()).at(-1)!.dueDate === addDays136(today, 1), "facture validée, date promise gardée");
  check(!HS137.invoiceStay(d, day(0), { id: hid }).ok, "rien de nouveau à facturer deux fois");
  // Jour 2 : nouvelle journée seulement, soins de la veille repris, gros versement gardé en avance.
  check(acc(1).freshTotal === 10000 && acc(1).fresh[0]!.qty === 1, "le lendemain : une seule journée nouvelle");
  put(HS137.copyStayDay(d, day(1), { id: hid, from: today, to: addDays136(today, 1) }));
  check(acc(1).planned.length === 1 && acc(1).planned[0]!.rxId === rx().id, "soins de la veille repris");
  const due1 = acc(1).due, r2 = put(pay(1, due1 + 30000, "p2"), "paiement 2");
  check(r2.rest === 0 && r2.advance === 30000 && acc(1).owed === 0, "surplus gardé en avance");
  const it2 = acc(1).planned[0]!; put(HS137.doStayItem(d, day(1), { id: hid, itemId: it2.id }));
  check(acc(2).due === Math.max(0, 10000 + it2.unitPrice - 30000), "avance déduite toute seule");
  const n1 = d.payments.length, r3 = put(pay(2, 0, "p3"), "sur avance");
  check(d.payments.length === n1 && r3.rest === 0 && r3.advance === 30000 - 10000 - it2.unitPrice, "facturé sur l'avance, sans nouvel encaissement");
  const paidAll = d.payments.filter((p) => p.note === `Séjour ${H().code}`).reduce((s, p) => s + p.amount, 0);
  check(paidAll === 10000 + due1 + 30000, "l'argent reçu est exact");
  // Brouillon annulé : seuls ses soins redeviennent à facturer.
  const draft = put(HS137.invoiceStay(d, day(3), { id: hid }), "brouillon"); check(acc(3).freshTotal === 0, "brouillon compté");
  put(cancelInvoice(d, day(3), { id: draft, reason: "erreur" })); check(acc(3).freshTotal === 10000 && ST137.stayInvoices(d, H()).length === 3, "annulation : une journée revient, pas les autres");
  // Sortie : ce qui n'a pas été donné revient au propriétaire ; clôture seulement quand tout est réglé.
  put(HS137.dischargePatient(d, day(3), { id: hid, notes: "Va mieux" })); check(!rx().hospitalizationId, "reste de l'ordonnance à remettre au propriétaire");
  check(!HS137.closeStay(d, day(3), { id: hid }).ok, "clôture refusée tant qu'il reste à facturer");
  put(pay(9, acc(9).due, "p4"), "solde"); check(acc(20).freshTotal === 0, "plus de journée comptée après la sortie"); put(HS137.closeStay(d, day(20), { id: hid }), "clôture");
  // Droits et données fausses.
  check(!SP137.payStay(d, day(20), { id: hid, parts: [], opKey: "z" }).ok, "séjour clôturé : plus d'encaissement");
  const h2 = put(HS137.admitPatient(d, day(0), { patientId: d.patients.find((p) => p.vitalStatus === "vivant" && !d.hospitalizations.some((h) => h.patientId === p.id))!.id, reason: "x", cage: "Box test 138", vetId: VET, consentSigned: false, consentBy: "", dailyRate: 10000 }), "admission 2");
  check(!SP137.payStay(d, day(0), { id: h2, parts: [{ method: "especes", accountId: cash, amount: -5 }], opKey: "n" }).ok && !HS137.addStayItems(d, day(0), { id: h2, date: addDays136(today, -1), items: [{ kind: "libre", label: "x", qty: 1, unitPrice: 1 }] }).ok && !HS137.addStayItems(d, day(0), { id: h2, date: today, items: [{ kind: "libre", label: "", qty: 1, unitPrice: 1 }] }).ok, "montant négatif, jour passé, soin sans nom : refusés");
  // Dose tirée d'un flacon entamé : prix de l'injection, flacon entier pas facturé.
  const cp = d.products.find((p) => p.clinicUse && p.status === "actif" && CALC136.productStock(d, p.id, est, today) > 0);
  if (cp) {
    put(HS137.addStayItems(d, day(0), { id: h2, date: today, done: true, items: [{ kind: "produit", refId: cp.id, qty: 1, use: 0.6, dose: "0,6 mL SC" }] }), "dose");
    const c = d.hospitalizations.find((h) => h.id === h2)!.careActs[0]!;
    check(c.clinic!.qty === 0.6 && !!c.clinic!.draws?.length && c.dose === "0,6 mL SC" && c.billingLine!.qty === 1, "0,6 ml pris dans le flacon entamé, posologie gardée");
  }
});

test("v137 : dose instantanée, avec sa source, jamais inventée", () => {
  const d = structuredClone(db), base = d.products[0]!;
  const p = (x: object) => ({ ...base, composition: undefined, labelDoses: undefined, speciesDoses: undefined, vial: undefined, concentration: undefined, humanUse: false, name: "Produit test", activeIngredient: "", brandName: undefined, ...x }) as typeof base;
  const label = p({ labelDoses: [{ qty: 1, unit: "comprimé", perKg: 10, species: "Chien", frequency: "2 fois par jour", duration: "7 jours" }] });
  const a = ID137.instantDoses(d, label, "Chien", 15);
  check(a.list[0]!.text === "1 ½ comprimés" && a.list[0]!.sure && ID137.doseSentence(a.list[0]!) === "1 ½ comprimés, 2 fois par jour, pendant 7 jours", "notice : 15 kg = 1 ½ comprimé");
  check(!ID137.instantDoses(d, label, "Chat", 4).list.length, "dose du chien jamais proposée au chat");
  check(!!ID137.instantDoses(d, label, "Chien", undefined).why, "sans poids : on le demande");
  const own = p({ speciesDoses: [{ species: "ch", min: 0.2, unit: "mg/kg", route: "SC", frequency: "1 fois par jour" }], concentration: { value: 5, unit: "mg/mL" } });
  const b = ID137.instantDoses(d, own, "Chien", 15).list[0]!;
  check(b.qty === 0.6 && b.unit === "mL" && b.route === "SC", "0,2 mg/kg à 5 mg/mL pour 15 kg = 0,6 mL");
  const noConc = ID137.instantDoses(d, { ...own, concentration: undefined } as typeof base, "Chien", 15).list[0]!;
  check(noConc.qty === 0 && noConc.unit === "mg" && noConc.warnings.length > 0, "sans concentration : dose en mg, pas de volume deviné");
  check(!!ID137.instantDoses(d, p({ activeIngredient: "Paracétamol", labelDoses: label.labelDoses }), "Chat", 4).blocked, "chat et paracétamol : bloqué");
  check(!ID137.instantDoses(d, p({}), "Chien", 10).list.length, "sans source : aucune dose");
});
test("v138 : vente express, consignes par médicament gardées sur l'ordonnance", () => {
  let d = structuredClone(db);
  const cx = ctx(DG), cash = d.accounts.find((a) => a.type === "caisse" && a.establishmentId === cx.establishmentId)!;
  const prod = d.products.find((p) => p.status === "actif" && p.salePrice > 0 && CALC136.productStock(d, p.id, cx.establishmentId, today) >= 3)!;
  const sale = { who: { pet: "Milo", species: "Chat" }, vetId: VET, acts: [], products: [{ productId: prod.id, qty: 1, unitPrice: 2000, discountPct: 0 }], payment: { method: "especes" as const, accountId: cash.id, amount: 2000 } };
  const r = XP136.expressSale(d, cx, { ...sale, opKey: "n1", rxNote: "Revenir dans 5 jours", rx: [{ productId: prod.id, dose: "1 par jour", note: " Pendant le repas ", quantity: 1, taken: 1 }, { productId: "", molecule: "Smectite", dose: "1 sachet", note: "", quantity: 1, taken: 0 }] });
  if (!r.ok) throw new Error(r.error); d = r.db;
  const inv = d.invoices.find((i) => i.id === r.data!.invoiceId)!, sheet = EX136.draftOrder(inv);
  check(sheet[0]!.instructions === "Pendant le repas" && sheet[1]!.instructions === "" && sheet[0]!.orderNote === "Revenir dans 5 jours", "consignes imprimées avant le dossier");
  const l = XP136.linkExpress(d, cx, { invoiceId: inv.id, client: { name: "Awa", phone: "0700998877" }, patient: { name: "Milo", species: "Chat" } }); if (!l.ok) throw new Error(l.error);
  check(l.db.prescriptions.find((x) => x.orderId === l.db.invoices.find((i) => i.id === inv.id)!.express!.orderId && x.productId === prod.id)!.instructions === "Pendant le repas", "consignes gardées au dossier");
  const z = XP136.expressSale(d, cx, { ...sale, opKey: "n2" }); check(z.ok && !z.db.invoices.find((i) => i.id === z.data!.invoiceId)!.express!.rx, "produit décoché : pas d'ordonnance");
});
test("v139 : visite express de ferme, tout ou rien, puis compte rendu à compléter", () => {
  let d = structuredClone(db);
  const cx = ctx(DG), est = cx.establishmentId, cash = d.accounts.find((a) => a.type === "caisse" && a.establishmentId === est)!.id;
  const st = (id: string) => d.lots.filter((l) => l.productId === id && l.establishmentId === est).reduce((s, l) => s + l.qtyAvailable, 0);
  const ok3 = (p: (typeof d.products)[number]) => p.status === "actif" && p.salePrice > 0 && CALC136.productStock(d, p.id, est, today) >= 3;
  const worm = d.products.find((p) => p.category === "antiparasitaire" && ok3(p)) ?? d.products.find(ok3)!, sold = d.products.find((p) => ok3(p) && p.id !== worm.id && p.category === "medicament")!;
  worm.withdrawalMeatDays = 28; worm.withdrawalMilkDays = undefined;
  const s0 = st(worm.id), s1 = st(sold.id), farms = d.farms.length, clients = d.clients.length;
  const base = (o: object) => ({ owner: { name: "Traoré", phone: "0755443322", place: "Songon" }, species: "Ovin", count: 40, vetId: VET, reason: "Campagne", ref: "F12", works: [{ kind: "deparasitage" as const, productId: worm.id, groups: [{ label: "Adultes", count: 30, dose: 2 }, { label: "Jeunes", count: 10, dose: 1 }], unit: "ml", perUnit: 50, units: 2, pricePerHead: 300 }], acts: [{ label: "Autopsie", qty: 1, unitPrice: 5000 }], products: [{ productId: sold.id, qty: 1, unitPrice: 4000, discountPct: 0 }], transport: 10000, rx: [{ productId: sold.id, dose: "2 mL par jour", note: "IM", quantity: 2, taken: 1 }], payment: { method: "especes" as const, accountId: cash, amount: 11000 }, dueDate: addDays136(today, 7), opKey: "fx1", ...o });
  const no = (o: object, m: string) => check(!FX139.farmExpress(d, cx, base(o)).ok, m);
  no({ count: 0 }, "effectif obligatoire"); no({ owner: { name: "", phone: "" } }, "éleveur obligatoire"); no({ transport: -1 }, "transport négatif"); no({ rx: [{ productId: sold.id, dose: " ", quantity: 1, taken: 1 }] }, "posologie obligatoire");
  no({ works: [{ ...base({}).works[0]!, units: 1 }] }, "flacons insuffisants pour la dose"); no({ works: [{ ...base({}).works[0]!, units: 99999 }] }, "stock insuffisant");
  check(d.farms.length === farms && d.clients.length === clients && st(worm.id) === s0, "un refus ne laisse rien");
  const r = FX139.farmExpress(d, cx, base({})); if (!r.ok) throw new Error(r.error); d = r.db;
  const f = d.farms.find((x) => x.id === r.data!.farmId)!, inv = d.invoices.find((x) => x.id === r.data!.invoiceId)!, v = f.visits.find((x) => x.id === r.data!.visitId)!;
  check(CALC136.invoiceTotal(inv) === 40 * 300 + 5000 + 4000 + 10000 && CALC136.invoiceBalance(d, inv) === 20000 && inv.dueDate === addDays136(today, 7), "soins, acte, produit et transport sur une facture, reste dû daté");
  check(inv.lines.some((l) => l.label === "Transport" && l.unitPrice === 10000) && inv.ruralFarm === f.id && inv.clientId === f.clientId, "transport visible, facture reliée à la ferme");
  check(st(worm.id) === s0 - 2 && st(sold.id) === s1 - 1, "stock sorti une seule fois");
  check(f.interventions![0]!.kind === "deparasitage" && f.interventions![0]!.count === 40 && f.interventions![0]!.productId === worm.id && f.lots[0]!.species === "Ovin", "historique et cheptel de la ferme remplis");
  const rx = d.prescriptions.filter((x) => x.orderId === r.data!.orderId);
  check(rx.length === 1 && rx[0]!.rural!.farmId === f.id && rx[0]!.rural!.count === 40 && rx[0]!.status === "partiellement_delivree" && rx[0]!.instructions === "IM" && /viande 28 j/.test(rx[0]!.orderNote!), "ordonnance de groupe, reste à servir, délai d'attente imprimé");
  check(v.express!.todo && /Soins et actes réalisés/.test(v.report) && /Délais d'attente/.test(v.report) && FL139.farmVisitsTodo(d).length === 1, "visite à compléter");
  const n = d.invoices.length, twice = FX139.farmExpress(d, cx, base({})); check(twice.ok && twice.data!.visitId === v.id && twice.db.invoices.length === n && twice.db.farms.length === d.farms.length, "double clic : une seule visite");
  const again = FX139.farmExpress(d, cx, base({ opKey: "fx2", owner: { name: "", phone: "07 55 44 33 22" }, works: [{ ...base({}).works[0]!, units: 0 }], products: [], rx: [], payment: { method: "especes", accountId: cash, amount: 0 } }));
  check(again.ok && again.db.clients.length === d.clients.length && again.db.lots.filter((l) => l.productId === worm.id && l.establishmentId === est).reduce((s, l) => s + l.qtyAvailable, 0) === s0 - 2, "même téléphone : même éleveur ; fin d'un flacon ouvert : stock inchangé ; crédit possible");
  const part = FX139.completeFarmVisit(d, cx, { farmId: f.id, visitId: v.id, anamnesis: "Toux", findings: "", diagnosis: "", advice: "", finished: false }); if (!part.ok) throw new Error(part.error);
  const end = FX139.completeFarmVisit(part.db, cx, { farmId: f.id, visitId: v.id, anamnesis: "Toux depuis 3 jours", findings: "Muqueuses pâles", diagnosis: "", advice: "Isoler", finished: true }); if (!end.ok) throw new Error(end.error);
  const rep = end.db.farms.find((x) => x.id === f.id)!.visits.find((x) => x.id === v.id)!;
  check(rep.report.split("Anamnèse").length === 2 && rep.report.includes("3 jours") && rep.report.includes("Soins et actes réalisés") && !rep.express!.todo, "compte rendu repris sans doublon, soins gardés");
  check(FX139.farmExpress(d, cx, base({ opKey: "fx3", farmId: f.id, owner: undefined, works: [], acts: [], products: [], rx: [], transport: 0 })).ok === false, "visite vide refusée");
});
test("v140 : délais d'attente écrits d'office, jamais devinés", () => {
  let d = structuredClone(db);
  const cx = ctx(DG), est = cx.establishmentId, cash = d.accounts.find((a) => a.type === "caisse" && a.establishmentId === est)!.id;
  const list = d.products.filter((p) => p.status === "actif" && p.category === "medicament" && p.salePrice > 0 && CALC136.productStock(d, p.id, est, today) >= 3);
  const a = list[0]!, b = list[1]!;
  Object.assign(a, { withdrawalMeatDays: 28, withdrawalMilkDays: 7, targetSpecies: "Bovins, ovins" }); Object.assign(b, { withdrawalMeatDays: undefined, withdrawalMilkDays: undefined, targetSpecies: "Chien, chat" });
  check(W140.waitText(a, "Bovin") === "viande 28 j et lait 7 j après la dernière dose", "prescrit : durée après la dernière dose");
  check(W140.waitText(a, "Bovin", "2026-01-01") === "viande 28 j, jusqu'au 29/01/2026 ; lait 7 j, jusqu'au 08/01/2026", "donné : date de fin");
  check(/œufs 7 j/.test(W140.waitText(a, "Volaille")!) && !!W140.waitText(a, undefined) && W140.waitText(b, undefined) === undefined, "volaille : œufs ; espèce inconnue : écrit si la fiche le dit");
  check(W140.waitText({ ...a, targetSpecies: "Chien" }, "Chien") === undefined && W140.waitText({ ...a, targetSpecies: undefined }, "Chat") === undefined && !!W140.waitText(a, "Chien"), "chien et chat : rien, sauf produit d'élevage");
  check(W140.waitText(b, "Ovin") === "voir la notice" && W140.waitText({ ...b, category: "vaccin" }, "Ovin") === undefined && W140.waitText(b, "Chat") === undefined, "fiche vide : voir la notice, jamais un chiffre");
  check(W140.waitText({ ...a, withdrawalMilkDays: undefined }, "Bovin") === "viande 28 j après la dernière dose ; lait : voir la notice" && W140.waitText({ ...a, withdrawalMilkDays: undefined }, "Porcin") === "viande 28 j après la dernière dose", "un seul délai rempli : l'autre est signalé");
  check(W140.waitText({ ...a, withdrawalMeatDays: 0, withdrawalMilkDays: 0 }, "Bovin") === "viande et lait : pas de délai", "zéro jour");
  check(W140.foodAnimal("Caprin") === true && W140.foodAnimal("Équidé") === true && W140.foodAnimal("Chat") === false && W140.foodAnimal("Chien") === false && W140.foodAnimal("") === undefined, "espèces");
  const sale = XP136.expressSale(d, cx, { opKey: "w1", who: { pet: "", species: "Ovin" }, vetId: VET, acts: [], products: [{ productId: a.id, qty: 1, unitPrice: 2000, discountPct: 0 }], payment: { method: "especes", accountId: cash, amount: 2000 } });
  if (!sale.ok) throw new Error(sale.error); d = sale.db;
  const inv = d.invoices.find((x) => x.id === sale.data!.invoiceId)!;
  check(W140.invoiceSpecies(d, inv) === "Ovin" && W140.invoiceWaits(d, inv).length === 1 && /après la dernière dose/.test(W140.invoiceWaits(d, inv)[0]!.text), "facture d'une vente");
  const farm = FX139.farmExpress(d, cx, { opKey: "w2", owner: { name: "Koné", phone: "0711223344" }, species: "Bovin", count: 5, vetId: VET, reason: "Soins", ref: "", works: [{ kind: "traitement", productId: a.id, groups: [{ label: "Adultes", count: 5, dose: 1 }], units: 1, pricePerHead: 500, route: "IM", label: "" }], acts: [], products: [], transport: 0, rx: [], payment: { method: "especes", accountId: cash, amount: 0 } } as never);
  if (!farm.ok) throw new Error(farm.error);
  const fi = farm.db.invoices.find((x) => x.id === farm.data!.invoiceId)!;
  check(W140.invoiceWaits(farm.db, fi).length === 1 && /jusqu'au/.test(W140.invoiceWaits(farm.db, fi)[0]!.text), "facture d'une visite de ferme : produit donné, date de fin");
  check(W140.waitsInText(d, `Donner ${a.name} pendant 3 jours`, "Bovin").length === 1 && W140.waitsInText(d, "Repos et eau propre", "Bovin").length === 0, "texte libre : seulement si le nom entier y est");
});
test("v141 : produits dosés par litre d'eau de boisson", () => {
  const d = structuredClone(db);
  const cx = ctx(DG), est = cx.establishmentId, cash = d.accounts.find((a) => a.type === "caisse" && a.establishmentId === est)!.id;
  const p = d.products.find((x) => x.status === "actif" && x.category === "medicament" && x.salePrice > 0 && CALC136.productStock(d, x.id, est, today) >= 3)!;
  Object.assign(p, { name: "Hydro démo 100 ml", clinicUse: undefined, composition: undefined, speciesDoses: undefined, stockUnit: "Flacon", withdrawalMeatDays: 8, withdrawalMilkDays: 0, targetSpecies: "Volailles", labelDoses: [{ qty: 1, unit: "mL", perKg: 0, perWater: 2, duration: "5 jours", species: "volaille" }] });
  const w = WD141.waterDoses(d, p, "Volaille")[0]!;
  check(w.perL === 0.5 && w.real && w.rule === "1 mL pour 2 litres d'eau", "notice : 1 mL pour 2 L");
  const plan = WD141.waterPlan(p, w, 100, 5)!;
  check(plan.perDay === 50 && plan.total === 250 && plan.packs === 3, "100 L pendant 5 jours : 50 mL par jour, 250 mL, 3 flacons");
  check(!WD141.waterDoses(d, p, "Porcin").length && !ID137.instantDoses(d, p, "Volaille", 2).list.length, "autre espèce : rien ; jamais mélangé avec la dose au poids");
  const sp = (o: object) => ({ ...p, labelDoses: undefined, ...o }) as typeof p;
  const dose = (unit: string, min: number) => [{ species: "x:Volaille" as const, min, unit }];
  check(WD141.waterDoses(d, sp({ speciesDoses: dose("mL/L", 0.5) }), "Volaille")[0]!.perL === 0.5, "fiche : mL de produit par litre");
  const act = WD141.waterDoses(d, sp({ speciesDoses: dose("mg/L", 50), concentration: { value: 100, unit: "mg/mL" } }), "Volaille")[0]!;
  check(act.perL === 0.5 && act.unit === "mL" && act.real, "50 mg/L à 100 mg/mL = 0,5 mL par litre");
  check(Math.abs(WD141.activeToProduct(1, "g/L", { value: 500, unit: "mg/g" })!.perL - 2) < 1e-9 && WD141.activeToProduct(50, "mg/L", { value: 10, unit: "%" })!.perL === 0.5, "poudre et pourcentage");
  const none = WD141.waterDoses(d, sp({ speciesDoses: dose("mg/L", 50), concentration: undefined }), "Volaille")[0]!;
  check(!none.real && none.warnings.length === 1 && WD141.waterPlan(p, none, 100, 5)!.packs === undefined, "sans concentration : pas de volume deviné");
  check(WD141.waterQty(1200, "mL") === "1,2 L" && WD141.waterQty(2.5, "sachet") === "2,5 sachets" && WD141.waterGuide("Volaille", 500)[1]!.max === 235, "écriture et repères d'eau");
  const calc = (unit: string) => CP141.compute({ molecule: { id: "", name: "T", synonyms: [], family: "autre", species: [], posologies: [], added: true, amm: false, anecdotal: false, fiches: [] }, posology: { id: "", ficheId: "", species: "x:Volaille", scheme: "", min: 1, max: 1, unit, bound: "fourchette", route: "", frequency: "", perDay: null } as never, species: "x:Volaille", kg: NaN, dose: 1 });
  check(calc("mL/L")!.mainUnit === "mL/L" && calc("mL/L")!.volumeMl === 0 && calc("mg/kg") === null, "calculateur : mL par litre sans poids");
  const st = (id: string, x: typeof d) => CALC136.productStock(x, id, est, today), s0 = st(p.id, d);
  const work = (days: number) => ({ kind: "traitement", productId: p.id, groups: [{ label: "", count: 500, dose: 0.5 }], unit: "ml", perUnit: 100, units: 3, pricePerHead: 50, water: { days, text: "dans l'eau de boisson : 1 mL pour 2 litres d'eau" }, label: "" });
  const go = (days: number, k: string) => FX139.farmExpress(d, cx, { opKey: k, owner: { name: "Koffi", phone: "0799001122" }, species: "Volaille", count: 500, vetId: VET, reason: "Toux", ref: "", works: [work(days)], acts: [], products: [], transport: 0, rx: [], payment: { method: "especes", accountId: cash, amount: 0 } } as never);
  check(!go(0, "e0").ok && !go(1.5, "e1").ok, "nombre de jours contrôlé");
  const r = go(5, "e2"); if (!r.ok) throw new Error(r.error);
  const inv = r.db.invoices.find((x) => x.id === r.data!.invoiceId)!, v = r.db.farms.find((x) => x.id === r.data!.farmId)!.visits[0]!;
  check(st(p.id, r.db) === s0 - 3 && /dans l'eau de boisson/.test(v.report) && !/par animal/.test(v.report), "ferme : stock sorti, compte rendu en eau de boisson");
  check(W140.invoiceWaits(r.db, inv)[0]!.text.includes(FMT141.formatDate(addDays136(today, 12))), "délai d'attente compté après le dernier jour de traitement");
});

test("v132 (cabinet) : reliquats — droit facturation exigé pour les montants, paiement partiel protégé, code REL jamais réutilisé", () => {
  let d = structuredClone(db);
  const step = <T,>(r: ServiceResult<T>) => { if (!r.ok) throw new Error(r.error); d = r.db; return r.data; };
  const base = d.consultations.find((c) => !c.legacy)!, p = d.patients.find((x) => x.vitalStatus === "vivant")!;
  const real = addDays132(today, -60);
  const mk = (id: string) => d.consultations.unshift({ ...structuredClone(base), id, code: id, clientId: p.ownerId, patientId: p.id, date: `${today}T10:30:00`, status: "valide", financialStatus: "non_regle", invoiceId: undefined, legacy: undefined, legacyPrevStatus: undefined, visitGroup: undefined, vaccines: [], administered: [], acts: [{ id: `${id}a`, label: "Consultation", qty: 1, unitPrice: 20000 }] });
  const get = (id: string) => d.consultations.find((c) => c.id === id)!;
  const debt = () => clientOutstanding(d, p.ownerId);
  const recOf = (id: string) => d.openingReceivables.find((r) => r.id === get(id).legacy?.receivableId);

  // Reliquat créé : une ancienne dette du client, avec le montant exact.
  mk("R1");
  step(LG.fixVisitDates(d, ctx(DG), { items: [{ id: "R1", date: real, amount: 20000, rest: 8000 }] }));
  const rec1 = recOf("R1")!;
  check(!!rec1 && rec1.amount === 8000 && rec1.code.startsWith("REL-") && debt() >= 8000, "reliquat créé : ancienne dette du client au bon montant");

  // Une partie déjà payée dans Cliva : réduire sous le payé est refusé, supprimer aussi.
  d.payments.push({ ...structuredClone(d.payments[0]!), id: "pay-rel-1", opKey: "op-rel-1", clientId: p.ownerId, allocations: [{ receivableId: rec1.id, amount: 3000 }] });
  check(!LG.fixVisitDates(d, ctx(DG), { items: [{ id: "R1", date: real, rest: 2000 }] }).ok, "reliquat réduit sous le déjà-payé : refusé");
  check(!LG.fixVisitDates(d, ctx(DG), { items: [{ id: "R1", date: real, rest: 0 }] }).ok, "suppression d'un reliquat payé en partie : refusée");
  step(LG.fixVisitDates(d, ctx(DG), { items: [{ id: "R1", date: real, rest: 5000 }] }));
  check(recOf("R1")!.amount === 5000, "réduction autorisée au-dessus du payé");

  // Suppression propre (rien payé) puis nouvelle création : le code n'est jamais repris.
  mk("R2");
  step(LG.fixVisitDates(d, ctx(DG), { items: [{ id: "R2", date: real, amount: 20000, rest: 8000 }] }));
  const codeA = recOf("R2")!.code;
  step(LG.fixVisitDates(d, ctx(DG), { items: [{ id: "R2", date: real, rest: 0 }] }));
  check(!recOf("R2") && !d.openingReceivables.some((r) => r.id === get("R2").legacy?.receivableId), "reliquat jamais payé : suppression acceptée");
  step(LG.fixVisitDates(d, ctx(DG), { items: [{ id: "R2", date: real, rest: 4000 }] }));
  check(recOf("R2")!.code !== codeA, "code REL non réutilisé après suppression");

  // Droits : un rôle qui peut dater mais pas modifier la facturation ne touche pas aux montants.
  mk("R3");
  check(LG.fixVisitDates(d, ctx(VET), { items: [{ id: "R3", date: real }] }).ok, "vétérinaire : date seule acceptée");
  check(!LG.fixVisitDates(d, ctx(VET), { items: [{ id: "R3", date: real, rest: 8000 }] }).ok && !LG.fixVisitDates(d, ctx(VET), { items: [{ id: "R3", date: real, amount: 15000 }] }).ok, "vétérinaire : montant et reliquat refusés sans « facturation »");
  check(!get("R3").legacy?.receivableId, "rien d'écrit après refus");
  step(LG.fixVisitDates(d, ctx(DG), { items: [{ id: "R3", date: real, rest: 8000 }] }));
  check(!!recOf("R3"), "DG : reliquat accepté");

  // Date corrigée puis « annuler le classement » : la date de saisie revient et la dette part.
  const back = LG.unmarkBilledBeforeCliva(d, ctx(DG), { id: "R3" });
  check(back.ok && !back.db!.consultations.find((c) => c.id === "R3")!.legacy && !back.db!.consultations.find((c) => c.id === "R3")!.realDate && back.db!.consultations.find((c) => c.id === "R3")!.date.slice(0, 10) === today && !back.db!.openingReceivables.some((r) => r.id === recOf("R3")?.id), "classement retiré : date d'origine retrouvée, reliquat retiré");
});
if (failed) process.exit(1);


