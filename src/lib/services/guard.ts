/**
 * Garde des opérations : qui peut lancer quelle opération, d'après la matrice des droits (et les réglages du DG).
 * Les écrans masquent déjà ce qui n'est pas permis ; le serveur d'opérations applique CETTE garde avant
 * d'exécuter quoi que ce soit, avec le rôle du compte connecté. Les règles fines (ex. « seul le DG valide »)
 * restent dans les services eux-mêmes (requireRole).
 *
 * Pour chaque fichier de services : les modules dont il faut avoir un droit d'écriture
 * (création, modification, validation ou administration) sur au moins un. « * » : toute l'équipe.
 */
import { can, type ModuleId } from "../permissions";
import type { RoleId } from "../types";

type Rule = ModuleId[] | "*";

const BY_FILE: Record<string, Rule> = {
  adminFilesService: ["admin"],
  adminService: ["admin"],
  adviceService: ["consultations", "prescriptions"],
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
  counterSaleService: ["facturation", "stock", "prescriptions"],
  documentsService: ["documents"],
  drugIndexService: ["prescriptions", "consultations", "stock"],
  equipmentService: ["stock", "admin"],
  farmsService: ["exploitations"],
  farmFeedService: ["exploitations"],
  financesService: ["finances"],
  followUpService: ["relation", "clients"],
  fundingService: ["finances"],
  gcalService: ["agenda"],
  healthService: "*",
  hospitalizationsService: ["hospitalisation"],
  inventoryService: ["stock"],
  invoicesService: ["facturation"],
  kitService: ["stock"],
  missionsService: ["missions"],
  notificationsService: "*",
  nutritionService: ["consultations", "patients"],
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
  "platformService.createLicenceLink": ["admin", "plateforme"],
  "platformService.cancelLicenceLink": ["admin", "plateforme"],
  "platformService.trackCampaign": "*",
  "adminService.trackAnnouncement": "*",
};

const WRITE = ["create", "update", "validate", "admin"] as const;

/** Message de refus, ou null si l'opération est permise à ce rôle. */
export function guardOperation(roleId: RoleId, name: string): string | null {
  const file = name.split(".")[0] ?? "";
  const rule = BY_SERVICE[name] ?? BY_FILE[file];
  if (!rule) return "Opération non répertoriée : refusée par précaution.";
  if (rule === "*") return roleId === "confrere" || roleId === "editeur" ? "Votre profil ne peut pas modifier les données de la clinique." : null;
  return rule.some((m) => WRITE.some((a) => can(roleId, m, a))) ? null : "Action non autorisée pour votre profil.";
}

export const GUARDED_FILES = Object.keys(BY_FILE);
