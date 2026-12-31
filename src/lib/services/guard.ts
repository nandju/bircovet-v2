/**
 * Garde des opérations : qui peut lancer quelle opération, d'après la matrice des droits (et les réglages du DG).
 * Les écrans masquent déjà ce qui n'est pas permis ; le serveur d'opérations applique CETTE garde avant
 * d'exécuter quoi que ce soit, avec le rôle du compte connecté. Les règles fines (ex. « seul le DG valide »)
 * restent dans les services eux-mêmes (requireRole).
 *
 * Pour chaque fichier de services : les modules dont il faut avoir un droit d'écriture
 * (création, modification, validation ou administration) sur au moins un. « * » : toute l'équipe.
 */
import { dutyAllows, can, type ModuleId } from "../permissions";
import type { DemoDB, RoleId, Settings } from "../types";

type Rule = ModuleId[] | "*";

const BY_FILE: Record<string, Rule> = {
  adminFilesService: ["admin"],
  adminService: ["admin"],
  adviceService: ["consultations", "prescriptions", "exploitations"],
  agendaEventService: ["agenda"],
  aiService: ["ia"],
  alertsService: "*",
  appointmentsService: ["agenda"],
  approvalsService: "*",
  budgetsService: ["finances"],
  careService: ["patients", "exploitations", "consultations"],
  cashBoxService: ["finances"],
  clientsService: ["clients"],
  clinicUseService: ["stock", "consultations", "hospitalisation"],
  consignmentsService: ["achats", "stock"],
  consultationsService: ["consultations"],
  counterDueService: ["consultations", "facturation", "encaissement"],
  counterSaleService: ["facturation", "stock", "prescriptions"],
  expressService: ["facturation", "stock", "prescriptions"],
  documentsService: ["documents"],
  drugIndexService: ["prescriptions", "consultations", "stock"],
  equipmentService: ["stock", "admin"],
  farmsService: ["exploitations"],
  farmFeedService: ["exploitations"],
  herdTrackingService: ["exploitations"],
  trashService: ["stock", "consultations", "admin"],
  quickRxService: ["prescriptions"],
  campaignsService: ["consultations"],
  libraryService: ["documents"],
  crmService: ["relation"],
  normsService: ["consultations", "exploitations"],
  fixedChargesService: ["finances"],
  dashboardService: "*",
  financesService: ["finances"],
  followUpService: ["relation", "clients"],
  fundingService: ["finances"],
  gcalService: ["agenda"],
  healthService: "*",
  stayService: ["encaissement"],
  farmExpressService: ["exploitations"],
  hospitalizationsService: ["hospitalisation"],
  driveService: ["consultations", "hospitalisation", "exploitations", "admin"],
  inventoryService: ["stock"],
  invoicesService: ["facturation"],
  kitService: ["stock"],
  missionsService: ["missions"],
  notificationsService: "*",
  nutritionService: ["consultations", "patients"],
  toxService: ["consultations", "patients", "exploitations"],
  organisationService: ["admin"],
  patientsService: ["patients"],
  payablesService: ["achats", "finances"],
  paymentsService: ["facturation", "finances"],
  pharmaService: ["stock", "prescriptions"],
  platformService: ["plateforme"],
  prescriptionsService: ["prescriptions", "consultations"],
  projectsService: ["finances"],
  prophylaxisService: ["patients", "exploitations", "consultations"],
  protocolsService: ["consultations", "hospitalisation"],
  quickRegisterService: ["clients", "patients"],
  preRegistrationService: ["clients"],
  legacyService: ["clients", "patients"],
  consentService: ["patients"],
  closingService: ["finances"],
  licenceService: "*",
  openingService: "*",
  necropsyService: ["consultations", "exploitations"],
  groupVisitService: ["consultations"],
  vaccinationService: ["consultations", "patients", "exploitations", "stock"],
  travelFeesService: ["agenda"],
  bonusService: ["finances"],
  litterService: ["patients", "exploitations"],
  heatService: ["patients", "exploitations"],
  reproService: ["patients", "exploitations"],
  examReportService: ["consultations", "patients"],
  labResultService: ["consultations", "patients"],
  clinicDaysService: ["agenda"],
  lexiconService: "*",
  shareService: "*",
  repackService: ["stock"],
  reportsService: ["rapports"],
  staffService: ["admin"],
  stockEntryService: ["stock"],
  suppliersService: ["achats"],
  syncService: "*",
  tariffService: ["facturation"],
  tasksService: "*",
  teamService: "*",
  teamTasksService: "*",
  requestsService: "*",
  trainingsService: ["formations"],
  treasuryService: ["finances"],
  treatmentsService: ["hospitalisation", "consultations", "patients"],
  tutorialsService: "*",
};

/** Exceptions à la règle de leur fichier. */
const BY_SERVICE: Record<string, Rule> = {
  "staffService.requestLeave": "*",
  "staffService.cancelLeave": "*",
  "staffService.reviewObjective": "*",
  "approvalsService.decideApproval": ["admin"],
  "teamService.validateMeetingReport": ["admin"],
  "alertsService.saveAlertRules": ["admin"],
  "alertsService.saveAgendaAlerts": ["admin"],
  "platformService.createLicenceLink": ["admin", "plateforme"],
  "platformService.cancelLicenceLink": ["admin", "plateforme"],
  "platformService.trackCampaign": "*",
  "adminService.trackAnnouncement": "*",
  // Question sur un dossier : aussi pour l'accueil et la relation client (suivi des clients).
  "consultationsService.askAboutConsultation": ["consultations", "relation"],
  // Comptes rendus : toute personne qui écrit des documents ; accords du propriétaire : aussi depuis la fiche patient.
  "crmService.saveWrittenReport": ["documents", "relation", "exploitations"],
  "crmService.deleteWrittenReport": ["documents", "relation", "exploitations"],
  "crmService.setBirthdayConsent": ["patients", "relation"],
  "crmService.followUpUntaken": ["relation", "stock", "facturation"],
  // Facture d'une prise en charge en élevage : droit de facturer.
  "careService.invoiceCareCase": ["facturation"],
  "invoicesService.saveTaxSettings": ["admin"],
};

const WRITE = ["create", "update", "validate", "admin"] as const;

/** Message de refus, ou null si l'opération est permise à ce rôle. */
export function guardOperation(roleId: RoleId, name: string, db?:DemoDB, userId?:string): string | null {
  if(db&&userId&&dutyAllows(db,userId,roleId,name))return null;
  const file = name.split(".")[0] ?? "";
  if (name === "paymentsService.recordPayment" || name === "paymentsService.recordSplitPayment")
    return can(roleId, "encaissement", "create") ? null : "Encaissement non autorisé.";
  if (file === "paymentsService" && !can(roleId, "finances", "create")) return "Action financière non autorisée.";
  const rule = BY_SERVICE[name] ?? BY_FILE[file];
  if (!rule) return "Opération non répertoriée : refusée par précaution.";
  if (rule === "*") return roleId === "confrere" || roleId === "editeur" ? "Votre profil ne peut pas modifier les données de la clinique." : null;
  return rule.some((m) => WRITE.some((a) => can(roleId, m, a))) ? null : "Action non autorisée pour votre profil.";
}

export const GUARDED_FILES = Object.keys(BY_FILE);

/** Opérations permises pendant la maintenance (lire ses notifications, se déconnecter proprement). */
const DURING_MAINTENANCE = new Set(["notificationsService.markNotificationRead", "notificationsService.markNotificationsRead", "healthService.setMaintenance"]);

/** Refus pendant le mode maintenance : seul le DG enregistre (pour corriger) ; null si permis. */
export function maintenanceRefusal(settings: Pick<Settings, "maintenance"> | undefined, roleId: RoleId, name: string | undefined): string | null {
  const m = settings?.maintenance;
  if (!m?.active || roleId === "dg" || (name && DURING_MAINTENANCE.has(name))) return null;
  return `Cliva est en maintenance${m.until ? ` jusqu'à ${m.until}` : ""} : ${m.message || "les enregistrements sont suspendus"}. Vous pouvez consulter, mais rien n'est enregistré pour l'instant.`;
}
