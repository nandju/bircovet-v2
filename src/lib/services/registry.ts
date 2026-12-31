/**
 * Registre des opérations : un nom stable pour chaque service (« invoicesService.validateInvoice »).
 * C'est ce nom que l'appareil envoie au serveur d'opérations, qui exécute la MÊME fonction.
 * Les noms viennent des exports des fichiers, pas des noms de fonctions (qui changent à la minification).
 * Nouveau fichier de services : l'ajouter ici (un test vérifie qu'aucun n'est oublié).
 */
import * as adminFilesService from "./adminFilesService";
import * as adminService from "./adminService";
import * as adviceService from "./adviceService";
import * as nutritionService from "./nutritionService";
import * as toxService from "./toxService";
import * as expressService from "./expressService";
import * as counterDueService from "./counterDueService";
import * as openingService from "./openingService";
import * as reproService from "./reproService";
import * as farmFeedService from "./farmFeedService";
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
import * as consultationsService from "./consultationsService";
import * as counterSaleService from "./counterSaleService";
import * as documentsService from "./documentsService";
import * as drugIndexService from "./drugIndexService";
import * as equipmentService from "./equipmentService";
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
import * as organisationService from "./organisationService";
import * as patientsService from "./patientsService";
import * as payablesService from "./payablesService";
import * as paymentsService from "./paymentsService";
import * as pharmaService from "./pharmaService";
import * as platformService from "./platformService";
import * as prescriptionsService from "./prescriptionsService";
import * as projectsService from "./projectsService";
import * as prophylaxisService from "./prophylaxisService";
import * as protocolsService from "./protocolsService";
import * as quickRegisterService from "./quickRegisterService";
import * as preRegistrationService from "./preRegistrationService";
import * as legacyService from "./legacyService";
import * as consentService from "./consentService";
import * as closingService from "./closingService";
import * as licenceService from "./licenceService";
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

const MODULES: Record<string, Record<string, unknown>> = { farmExpressService, stayService, expressService, counterDueService, openingService, reproService, groupVisitService, adminFilesService, adminService, adviceService, agendaEventService, aiService, alertsService, appointmentsService, approvalsService, budgetsService, campaignsService, careService, cashBoxService, clientsService, clinicUseService, consignmentsService, consultationsService, counterSaleService, crmService, normsService, fixedChargesService, documentsService, drugIndexService, equipmentService, dashboardService, farmFeedService, driveService, toxService, herdTrackingService, farmsService, financesService, followUpService, fundingService, gcalService, healthService, hospitalizationsService, inventoryService, invoicesService, kitService, libraryService, missionsService, notificationsService, nutritionService, organisationService, patientsService, payablesService, paymentsService, pharmaService, platformService, prescriptionsService, projectsService, prophylaxisService, protocolsService, quickRegisterService, preRegistrationService, legacyService, consentService, necropsyService, vaccinationService, travelFeesService, bonusService, litterService, heatService, examReportService, labResultService, clinicDaysService, lexiconService, shareService, closingService, licenceService, quickRxService, repackService, reportsService, staffService, stockEntryService, suppliersService, syncService, tariffService, trashService, tasksService, teamService, teamTasksService, requestsService, trainingsService, treasuryService, treatmentsService, tutorialsService };

export const SERVICE_FILES = Object.keys(MODULES);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyService = (db: any, ctx: any, input: any) => any;
const byName = new Map<string, AnyService>();
const byFn = new Map<unknown, string>();
for (const [file, mod] of Object.entries(MODULES))
  for (const [name, v] of Object.entries(mod))
    if (typeof v === "function" && /^[a-z]/.test(name)) {
      byName.set(`${file}.${name}`, v as AnyService);
      if (!byFn.has(v)) byFn.set(v, `${file}.${name}`);
    }

/** Nom de l'opération à envoyer au serveur ; undefined si la fonction n'est pas un service enregistré. */
export const serviceName = (fn: unknown) => byFn.get(fn);
import {removalCatalog,removalIntercept} from "../removalCatalog";
import {removalMode} from "../removal";
export const serviceByName = (name: string):AnyService|undefined => {
 const fn=byName.get(name);
 if(!fn||!Object.values(removalCatalog).some(row=>row[2]===name))return fn;
 return (db,ctx,input)=>{
  const route=removalIntercept(name,input);
  if(route&&removalMode(db,ctx.user,route.kind)!=="role")return {ok:false,error:"Suppression directe non autorisée. Consultez les avals du DG."};
  return fn(db,ctx,input);
 };
};
