// Point d'entrée du paquet partagé @cliva/core.
//
// Ce fichier ne contient AUCUNE logique : il ré-exporte le code métier qui vit
// encore dans l'application front (src/lib). C'est volontaire : déplacer
// physiquement les fichiers fera l'objet d'une étape ultérieure (voir
// docs/AUDIT.md §3.5). L'API et le front importent déjà via "@cliva/core",
// donc le futur déménagement sera transparent pour eux.

export * from "../../../src/lib/types";
export { SCHEMA_VERSION, createSeed } from "../../../src/lib/seed";
// État initial de production (clinique vide, sans données de démonstration).
export { createEmptyState, defaultAccounts, missingDefaultAccounts } from "../../../src/lib/emptyState";
export type { EmptyClinicInput, ProdTeamMember } from "../../../src/lib/emptyState";
export * from "../../../src/lib/permissions";
export * from "../../../src/lib/redact";
export { isoLocal } from "../../../src/lib/format";
// Google Agenda : construction des événements (rappels, répétitions, flux iCal).
export { apiPayload, buildFeedIcs, eventFromAgendaEvent, eventFromAppointment, eventFromProphyStep, eventFromVaccineRecall } from "../../../src/lib/gcal";
export type { GcalEvent } from "../../../src/lib/gcal";
export { gcalSettingsOf, sentFor } from "../../../src/lib/services/gcalService";
// Socle d'exécution des services métier (exécution déterministe par opKey).
export { executeService, refreshDerived, ServiceError } from "../../../src/lib/services/core";
export type { Service } from "../../../src/lib/services/core";
// Registre des opérations exposables par l'API (nom → {fn, module, action}).
export { OPERATIONS, canRunOperation, serviceModuleName } from "../../../src/lib/services/registry";
// Suppressions soumises au DG (v106-4) : contrôle exécuté par /api/ops
// (sans window — l'événement « cliva-removal » ne part que du navigateur).
export { removalRefusal } from "../../../src/lib/removal";
export { extendedTarget } from "../../../src/lib/removalOps";
export type { OperationDef, AnyService } from "../../../src/lib/services/registry";
// Migration automatique des états écrits par une version plus ancienne
// (même chaîne que upgrade() du navigateur : migrateDb).
export { migrateDb, migrateDbWithRoles } from "../../../src/lib/migrations";
// Rôles de clinique : opération système idempotente (« systeme.roles »), sans numéro de schéma.
export { applySystemRoles, missingSystemRoles, SYSTEM_ROLES } from "../../../src/lib/systemRoles";

// Mini Marc : accès Gemini (clé côté serveur) + catalogue d'actions/contexte
// filtrés par les droits du rôle (état déjà passé par redactForRole).
export {
  assistantChat,
  transcribeAudio,
  rateLimit,
  AssistantError,
  isConfigured,
} from "../../../src/lib/assistant/server";
export type {
  AssistantErrorCode,
  ChatInputMessage,
  ChatReply,
  AssistantChatOptions,
} from "../../../src/lib/assistant/server";
export { buildAssistantCatalog, resolveAssistantAction } from "../../../src/lib/assistant/context";
export type { AssistantCatalogEntry } from "../../../src/lib/assistant/context";
export { ASSISTANT_MESSAGES, ASSISTANT_STATUS } from "../../../src/lib/assistant/errors";

// Notifications : catégories, réglages par personne, destinataires des push
// (mêmes droits que le front).
export {
  NOTIF_CATEGORIES,
  PUSH_CATEGORIES,
  DEFAULT_NOTIFICATION_PREFS,
  notificationCategory,
  normalizePrefs,
  roleMayReceive,
  newNotifications,
  pushRecipients,
} from "../../../src/lib/notificationPrefs";
export type { NotifCategory, NotificationPrefs } from "../../../src/lib/notificationPrefs";

// Sauvegardes : format du fichier, droits, contrôles avant restauration.
export {
  BACKUP_FORMAT,
  backupFileName,
  canDownloadBackup,
  canRestoreBackup,
  checkBackupForRestore,
  makeEnvelope,
} from "../../../src/lib/backup";
export type { BackupEnvelope } from "../../../src/lib/backup";

// Portail public de pré-inscription (module « intake » de l'API).
export { cleanPreReg } from "../../../src/lib/preRegistration";
export type { PreRegRequest } from "../../../src/lib/preRegistration";
export { phoneKey } from "../../../src/lib/clientActivity";
// Fiches du soir (v106-3) : clôture de journée exécutée par le serveur.
export { clCloseDay } from "../../../src/lib/dailyOps";
// Alertes d'agenda (v114) : calcul du delta et envoi, exécutés par le serveur.
export { agendaDelta } from "../../../src/lib/agendaAlerts";
export { runAgendaAlerts } from "../../../src/lib/services/alertsService";
