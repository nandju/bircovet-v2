/**
 * Ce que le serveur d'opérations prend de l'application : les mêmes règles, le même format de données.
 * Un seul point d'entrée, pour que le serveur ne dépende pas de l'organisation interne des fichiers.
 */
export { withIdTape } from "./format";
export { refreshDerived } from "./services/core";
export { serviceByName, SERVICE_FILES } from "./services/registry";
export { SCHEMA_VERSION, createSeed } from "./seed";
export { isValidDb, upgrade } from "./upgrade";
export type { ActionCtx, DemoDB, User } from "./types";
export { guardOperation, GUARDED_FILES, maintenanceRefusal } from "./services/guard";
export { applyRoleSettings } from "./permissions";
export { AssistantError, assistantChat, rateLimit, transcribeAudio, isConfigured as assistantConfigured } from "./assistant/server";
export { ASSISTANT_MESSAGES, ASSISTANT_STATUS } from "./assistant/errors";
export { resolveAction } from "./assistant/actions";
export {cleanPreReg} from "./preRegistration";
export {phoneKey} from "./clientActivity";

export {clCloseDay} from "./dailyOps";
