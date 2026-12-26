import {deleteWrittenReport} from "./services/crmService";
import {deleteExamReport} from "./services/examReportService";
import {deleteLabResult} from "./services/labResultService";
import {cancelPrescription} from "./services/prescriptionsService";
import {removeSignedConsent} from "./services/consentService";
import {removeConsultationPhoto} from "./services/consultationsService";
import {removePatientPhoto} from "./services/patientsService";
import {deleteHeat} from "./services/heatService";
import {removeNutritionPlan} from "./services/nutritionService";
import {setPetFoodActive} from "./services/nutritionService";
import {dropPlannedTreatments} from "./services/treatmentsService";
import {cancelAppointment} from "./services/appointmentsService";
import {deleteAgendaEvent} from "./services/agendaEventService";
import {removeUnavailability} from "./services/appointmentsService";
import {deleteClinicDay} from "./services/clinicDaysService";
import {deleteTravelFee} from "./services/travelFeesService";
import {removeFromGcal} from "./services/gcalService";
import {setMissionStatus} from "./services/missionsService";
import {updateMissionPhoto} from "./services/missionsService";
import {deleteBuilding} from "./services/farmsService";
import {removeFarmNote} from "./services/farmsService";
import {removeFarmRation} from "./services/farmFeedService";
import {setFeedIngredientActive} from "./services/farmFeedService";
import {removeFeedLog} from "./services/herdTrackingService";
import {removeHerdWeighing} from "./services/herdTrackingService";
import {setProgramActive} from "./services/prophylaxisService";
import {cancelProphyStep} from "./services/prophylaxisService";
import {undoProphyStep} from "./services/prophylaxisService";
import {setPOStatus} from "./services/suppliersService";
import {rejectReception} from "./services/suppliersService";
import {deleteDrugIndexEntry} from "./services/drugIndexService";
import {removeDrugIndexSource} from "./services/drugIndexService";
import {deleteEquipment} from "./services/equipmentService";
import {removeCashBoxEntry} from "./services/cashBoxService";
import {deleteBudget} from "./services/budgetsService";
import {deleteFixedCharge} from "./services/fixedChargesService";
import {cancelFunding} from "./services/fundingService";
import {deleteProject} from "./services/projectsService";
import {removeExpenseProof} from "./services/projectsService";
import {setDocumentArchived} from "./services/documentsService";
import {deleteLibraryItem} from "./services/libraryService";
import {removeExternalLink} from "./services/protocolsService";
import {setAdviceActive} from "./services/adviceService";
import {deleteTemplate} from "./services/followUpService";
import {rejectPreReg} from "./services/preRegistrationService";
import {removeParticipant} from "./services/trainingsService";
import {deleteAnnouncement} from "./services/adminService";
import {deletePosition} from "./services/organisationService";
import {deleteProcess} from "./services/organisationService";
import {cancelLeave} from "./services/staffService";
import {deleteLexiconTerm} from "./services/lexiconService";
import {deleteConversation} from "./services/aiService";
import type {ActionCtx,DemoDB,ServiceResult} from "./types";
type RemovalAction=(db:DemoDB,ctx:ActionCtx,input:never)=>ServiceResult<unknown>;
export const removalActions=():Record<string,RemovalAction>=>({
 "crmService.deleteWrittenReport":deleteWrittenReport,
 "examReportService.deleteExamReport":deleteExamReport,
 "labResultService.deleteLabResult":deleteLabResult,
 "prescriptionsService.cancelPrescription":cancelPrescription,
 "consentService.removeSignedConsent":removeSignedConsent,
 "consultationsService.removeConsultationPhoto":removeConsultationPhoto,
 "patientsService.removePatientPhoto":removePatientPhoto,
 "heatService.deleteHeat":deleteHeat,
 "nutritionService.removeNutritionPlan":removeNutritionPlan,
 "nutritionService.setPetFoodActive":setPetFoodActive,
 "treatmentsService.dropPlannedTreatments":dropPlannedTreatments,
 "appointmentsService.cancelAppointment":cancelAppointment,
 "agendaEventService.deleteAgendaEvent":deleteAgendaEvent,
 "appointmentsService.removeUnavailability":removeUnavailability,
 "clinicDaysService.deleteClinicDay":deleteClinicDay,
 "travelFeesService.deleteTravelFee":deleteTravelFee,
 "gcalService.removeFromGcal":removeFromGcal,
 "missionsService.setMissionStatus":setMissionStatus,
 "missionsService.updateMissionPhoto":updateMissionPhoto,
 "farmsService.deleteBuilding":deleteBuilding,
 "farmsService.removeFarmNote":removeFarmNote,
 "farmFeedService.removeFarmRation":removeFarmRation,
 "farmFeedService.setFeedIngredientActive":setFeedIngredientActive,
 "herdTrackingService.removeFeedLog":removeFeedLog,
 "herdTrackingService.removeHerdWeighing":removeHerdWeighing,
 "prophylaxisService.setProgramActive":setProgramActive,
 "prophylaxisService.cancelProphyStep":cancelProphyStep,
 "prophylaxisService.undoProphyStep":undoProphyStep,
 "suppliersService.setPOStatus":setPOStatus,
 "suppliersService.rejectReception":rejectReception,
 "drugIndexService.deleteDrugIndexEntry":deleteDrugIndexEntry,
 "drugIndexService.removeDrugIndexSource":removeDrugIndexSource,
 "equipmentService.deleteEquipment":deleteEquipment,
 "cashBoxService.removeCashBoxEntry":removeCashBoxEntry,
 "budgetsService.deleteBudget":deleteBudget,
 "fixedChargesService.deleteFixedCharge":deleteFixedCharge,
 "fundingService.cancelFunding":cancelFunding,
 "projectsService.deleteProject":deleteProject,
 "projectsService.removeExpenseProof":removeExpenseProof,
 "documentsService.setDocumentArchived":setDocumentArchived,
 "libraryService.deleteLibraryItem":deleteLibraryItem,
 "protocolsService.removeExternalLink":removeExternalLink,
 "adviceService.setAdviceActive":setAdviceActive,
 "followUpService.deleteTemplate":deleteTemplate,
 "preRegistrationService.rejectPreReg":rejectPreReg,
 "trainingsService.removeParticipant":removeParticipant,
 "adminService.deleteAnnouncement":deleteAnnouncement,
 "organisationService.deletePosition":deletePosition,
 "organisationService.deleteProcess":deleteProcess,
 "staffService.cancelLeave":cancelLeave,
 "lexiconService.deleteLexiconTerm":deleteLexiconTerm,
 "aiService.deleteConversation":deleteConversation,
});
