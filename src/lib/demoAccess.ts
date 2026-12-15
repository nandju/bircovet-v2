/**
 * Accès d'essai à la démonstration de Cliva.
 * Le prospect remplit une demande ; l'éditeur la valide dans sa console pour une durée choisie ;
 * la console (ou le serveur de l'éditeur, qui détient la clé privée) signe un code d'accès daté.
 * La démo vérifie la signature avec la clé publique et s'ouvre jusqu'à la date de fin.
 * Aucune donnée de clinique dans le code : nom, structure et dates seulement.
 */
import { DEMO_PUBLIC_KEY, fromB64url, signPayload, toB64url, verifyPayload } from "./licence";

export interface TrialRequest {
  v: 1;
  id: string;
  name: string;
  /** Clinique ou cabinet vétérinaire, ou autre structure. */
  org: string;
  orgType: "clinique" | "cabinet" | "autre";
  city: string;
  phone: string;
  email?: string;
  message?: string;
  createdAt: string;
}

export interface TrialAccess {
  v: 1;
  kind: "essai";
  /** Identifiant de la demande validée. */
  id: string;
  name: string;
  org: string;
  from: string;
  until: string;
  issuedAt: string;
}

export const TRIAL_STORAGE = "cliva.trial.access";
export const TRIAL_DAYS = [7, 14, 30, 60] as const;

/** Clé publique pour vérifier les accès : celle fournie à la construction (production), sinon celle de démonstration. */
export function trialPublicKey(envJson?: string): JsonWebKey {
  if (envJson) {
    try {
      return JSON.parse(envJson) as JsonWebKey;
    } catch {
      /* clé de démonstration */
    }
  }
  return DEMO_PUBLIC_KEY;
}

const clean = (x: unknown, n: number) => (typeof x === "string" ? x.replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, n) : "");

/** Valide et nettoie une demande (formulaire de la démo, ou code collé dans la console). */
export function cleanTrialRequest(r: Partial<TrialRequest>, now: string): TrialRequest | string {
  const name = clean(r.name, 80);
  const org = clean(r.org, 120);
  const phone = clean(r.phone, 30);
  if (name.length < 2) return "Indiquez votre nom.";
  if (org.length < 2) return "Indiquez le nom de votre clinique ou cabinet.";
  if (phone.replace(/\D/g, "").length < 8) return "Indiquez un numéro de téléphone joignable.";
  const email = clean(r.email, 120);
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return "Adresse e-mail invalide.";
  const orgType = r.orgType === "clinique" || r.orgType === "cabinet" ? r.orgType : "autre";
  return { v: 1, id: clean(r.id, 40) || `ess-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name, org, orgType, city: clean(r.city, 60), phone, email: email || undefined, message: clean(r.message, 500) || undefined, createdAt: clean(r.createdAt, 30) || now };
}

/** Code de demande : la demande en clair (base64), à coller dans la console de l'éditeur. */
export const trialRequestCode = (r: TrialRequest) => `CLIVA-ESSAI.${toB64url(JSON.stringify(r))}`;
export function readTrialRequestCode(code: string, now: string): TrialRequest | string {
  const m = /CLIVA-ESSAI\.([A-Za-z0-9_-]+)/.exec(code.trim());
  if (!m) return "Code de demande non reconnu.";
  try {
    return cleanTrialRequest(JSON.parse(fromB64url(m[1]!)) as TrialRequest, now);
  } catch {
    return "Code de demande illisible.";
  }
}

export function trialRequestMessage(r: TrialRequest) {
  return [
    "Bonjour, je souhaite essayer Cliva.",
    `Nom : ${r.name}`,
    `${r.orgType === "clinique" ? "Clinique" : r.orgType === "cabinet" ? "Cabinet" : "Structure"} : ${r.org}${r.city ? ` (${r.city})` : ""}`,
    `Téléphone : ${r.phone}${r.email ? ` · ${r.email}` : ""}`,
    r.message ? `Message : ${r.message}` : "",
    "",
    "Code de demande (à coller dans la console Cliva) :",
    trialRequestCode(r),
  ].filter((x) => x !== "").join("\n");
}

const addDays = (d: string, n: number) => {
  const x = new Date(`${d}T00:00:00Z`);
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
};

/** Signe un accès d'essai (éditeur seulement : clé privée). */
export async function issueTrialAccess(r: Pick<TrialRequest, "id" | "name" | "org">, days: number, today: string, privateJwk: JsonWebKey, now = new Date().toISOString()): Promise<{ key: string; access: TrialAccess }> {
  const d = Math.round(days);
  if (!(d >= 1 && d <= 365)) throw new Error("Durée d'essai : de 1 à 365 jours.");
  const access: TrialAccess = { v: 1, kind: "essai", id: r.id, name: r.name, org: r.org, from: today, until: addDays(today, d), issuedAt: now };
  return { key: `CLIVA-ACCES.${await signPayload(access, privateJwk)}`, access };
}

/** Vérifie un code d'accès : signature de l'éditeur, puis dates. */
export async function checkTrialAccess(code: string, today: string, publicJwk: JsonWebKey = DEMO_PUBLIC_KEY): Promise<{ ok: true; access: TrialAccess; daysLeft: number } | { ok: false; reason: "invalide" | "expire" | "pas_commence"; access?: TrialAccess }> {
  const raw = code.trim().replace(/^CLIVA-ACCES\./, "");
  const a = await verifyPayload<TrialAccess>(raw, publicJwk);
  if (!a || a.v !== 1 || a.kind !== "essai" || !a.until || !a.from) return { ok: false, reason: "invalide" };
  if (today < a.from) return { ok: false, reason: "pas_commence", access: a };
  if (today > a.until) return { ok: false, reason: "expire", access: a };
  const daysLeft = Math.round((new Date(`${a.until}T00:00:00Z`).getTime() - new Date(`${today}T00:00:00Z`).getTime()) / 86400000);
  return { ok: true, access: a, daysLeft };
}
