// Configuration du portail de pré-inscription (UN seul cabinet). Toutes les
// variables viennent de l'environnement du serveur ; si l'une manque ou est
// mal formée, le portail est indisponible (503) SANS faire tomber l'API.
//   INTAKE_KEY        64 caractères hexadécimaux : clé HMAC des références PRE-…
//   INTAKE_ORIGIN     origine du site (https://… en production, http://localhost:3000 en local)
//   INTAKE_WHATSAPP   numéro WhatsApp du cabinet, chiffres internationaux (8 à 15)
//   INTAKE_CLINIC_ID  identifiant (UUID) du cabinet dans clinics
//   INTAKE_DAYS       durée de conservation des demandes PRE-… (30 par défaut)
import { ServiceUnavailableException } from "@nestjs/common";

export interface IntakeConfig {
  clinicId: string;
  origin: string;
  whatsapp: string;
  key: Buffer;
  days: number;
}

export const INTAKE_UNAVAILABLE = "Portail d'inscription indisponible";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HTTPS_ORIGIN = /^https:\/\/[a-z0-9.-]+(:\d+)?$/i;
const LOCAL_ORIGIN = /^http:\/\/localhost(:\d+)?$/i;

/** Configuration valide, ou null (variable absente ou invalide). */
export function readIntakeConfig(env: NodeJS.ProcessEnv = process.env): IntakeConfig | null {
  const clinicId = env.INTAKE_CLINIC_ID?.trim() ?? "";
  const origin = (env.INTAKE_ORIGIN?.trim() ?? "").replace(/\/$/, "");
  const whatsapp = env.INTAKE_WHATSAPP?.trim() ?? "";
  const rawKey = env.INTAKE_KEY?.trim() ?? "";
  const days = env.INTAKE_DAYS?.trim() ? Number(env.INTAKE_DAYS) : 30;
  if (!UUID.test(clinicId)) return null;
  if (!HTTPS_ORIGIN.test(origin) && !LOCAL_ORIGIN.test(origin)) return null;
  if (!/^\d{8,15}$/.test(whatsapp)) return null;
  if (!/^[a-f0-9]{64}$/i.test(rawKey)) return null;
  if (!Number.isSafeInteger(days) || days < 1 || days > 365) return null;
  return { clinicId, origin, whatsapp, key: Buffer.from(rawKey, "hex"), days };
}

export function requireIntakeConfig(): IntakeConfig {
  const c = readIntakeConfig();
  if (!c) throw new ServiceUnavailableException(INTAKE_UNAVAILABLE);
  return c;
}
