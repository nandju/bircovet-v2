/**
 * Sauvegardes de la clinique — partagé navigateur et API.
 * - Format du fichier (enveloppe « cliva-backup »), nom cliva-AAAA-MM-JJ-HHmm.json.
 * - Droits : téléchargement DG (et Associé si la matrice lui donne la lecture
 *   d'Administration) ; restauration DG uniquement.
 * - Chiffrement optionnel par mot de passe : PBKDF2-SHA-256 → AES-GCM 256,
 *   le mot de passe n'est jamais stocké ni envoyé.
 * - Contrôles avant restauration (même clinique, schéma connu, migration).
 */
import { migrateDb } from "./migrations";
import { canWith } from "./permissions";
import { SCHEMA_VERSION } from "./seed";
import type { DemoDB, RoleId, Settings } from "./types";

export const BACKUP_FORMAT = "cliva-backup";
export const ENCRYPTED_FORMAT = "cliva-backup-encrypted";
/** Plus ancien schéma qu'une sauvegarde peut avoir (même borne que la démo). */
export const MIN_BACKUP_SCHEMA = 5;
const PBKDF2_ITERATIONS = 310_000;

export interface BackupEnvelope {
  format: typeof BACKUP_FORMAT;
  formatVersion: 1;
  /** Clinique d'origine (null en démonstration locale). */
  clinicId: string | null;
  clinicName: string;
  exportedAt: string;
  /** Version de l'état au moment de l'export. */
  version: number;
  schemaVersion: number;
  /** Export filtré selon le rôle (Associé) : consultable, jamais restaurable. */
  redacted?: boolean;
  data: DemoDB;
}

export interface EncryptedBackup {
  format: typeof ENCRYPTED_FORMAT;
  formatVersion: 1;
  /** En clair pour reconnaître le fichier — aucune donnée personnelle. */
  clinicName: string;
  exportedAt: string;
  kdf: { name: "PBKDF2"; hash: "SHA-256"; iterations: number; salt: string };
  cipher: { name: "AES-GCM"; iv: string };
  ciphertext: string;
}

export type ParsedBackup = { kind: "plain"; backup: BackupEnvelope } | { kind: "encrypted"; backup: EncryptedBackup };

/* ---------- Droits ---------- */

type Perms = Settings["permissions"];

/** Télécharger une sauvegarde / voir la page Sauvegardes. */
export const canDownloadBackup = (roleId: RoleId | undefined, perms: Perms | undefined) =>
  roleId === "dg" || (roleId === "associe" && canWith(perms, "associe", "admin", "read"));

/** Restaurer, voir l'historique : DG uniquement. */
export const canRestoreBackup = (roleId: RoleId | undefined) => roleId === "dg";

/* ---------- Fichier ---------- */

const pad = (n: number) => String(n).padStart(2, "0");

/** cliva-AAAA-MM-JJ-HHmm.json (heure locale de l'appareil). */
export const backupFileName = (d = new Date()) =>
  `cliva-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.json`;

/** Fichiers de sauvegarde automatique reconnus dans un dossier (pour la rotation). */
export const BACKUP_FILE_RE = /^cliva-\d{4}-\d{2}-\d{2}-\d{4}\.json$/;

export function makeEnvelope(data: DemoDB, meta: { clinicId: string | null; version: number; redacted?: boolean; exportedAt?: string }): BackupEnvelope {
  return {
    format: BACKUP_FORMAT,
    formatVersion: 1,
    clinicId: meta.clinicId,
    clinicName: data.settings?.clinicName ?? "",
    exportedAt: meta.exportedAt ?? new Date().toISOString(),
    version: meta.version,
    schemaVersion: data.schemaVersion,
    ...(meta.redacted ? { redacted: true } : {}),
    data,
  };
}

/** Lit un fichier de sauvegarde (chiffré ou non). Ancien export {exportedAt, version, data} accepté. */
export function parseBackupFile(text: string): ParsedBackup | { error: string } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { error: "Fichier illisible : ce n'est pas une sauvegarde Cliva (JSON invalide)." };
  }
  const o = (raw ?? {}) as Record<string, unknown>;
  if (o.format === ENCRYPTED_FORMAT) {
    const e = o as unknown as EncryptedBackup;
    if (!e.ciphertext || !e.kdf?.salt || !e.cipher?.iv) return { error: "Sauvegarde chiffrée incomplète." };
    return { kind: "encrypted", backup: e };
  }
  if (o.format === BACKUP_FORMAT && o.data && typeof o.data === "object") return { kind: "plain", backup: o as unknown as BackupEnvelope };
  // Ancien export (avant ce format) : pas d'identifiant de clinique.
  if (o.data && typeof o.data === "object" && typeof o.version === "number") {
    const data = o.data as DemoDB;
    return { kind: "plain", backup: { ...makeEnvelope(data, { clinicId: null, version: o.version, exportedAt: String(o.exportedAt ?? "") }) } };
  }
  // Démonstration : l'état brut exporté par l'ancienne page.
  if (typeof o.schemaVersion === "number" && Array.isArray(o.users)) return { kind: "plain", backup: makeEnvelope(o as unknown as DemoDB, { clinicId: null, version: 0 }) };
  return { error: "Ce fichier n'est pas une sauvegarde Cliva." };
}

/* ---------- Chiffrement (Web Crypto : navigateur et Node ≥ 20) ---------- */

const b64 = (bytes: Uint8Array) => {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
const unb64 = (s: string) => {
  const raw = atob(s);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
};

async function deriveKey(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

export async function encryptBackup(backup: BackupEnvelope, password: string): Promise<EncryptedBackup> {
  if (password.length < 8) throw new Error("Mot de passe trop court (8 caractères minimum).");
  const salt = crypto.getRandomValues(new Uint8Array(new ArrayBuffer(16)));
  const iv = crypto.getRandomValues(new Uint8Array(new ArrayBuffer(12)));
  const key = await deriveKey(password, salt, PBKDF2_ITERATIONS);
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(backup))));
  return {
    format: ENCRYPTED_FORMAT,
    formatVersion: 1,
    clinicName: backup.clinicName,
    exportedAt: backup.exportedAt,
    kdf: { name: "PBKDF2", hash: "SHA-256", iterations: PBKDF2_ITERATIONS, salt: b64(salt) },
    cipher: { name: "AES-GCM", iv: b64(iv) },
    ciphertext: b64(cipher),
  };
}

export async function decryptBackup(enc: EncryptedBackup, password: string): Promise<BackupEnvelope> {
  const key = await deriveKey(password, unb64(enc.kdf.salt), enc.kdf.iterations);
  let plain: ArrayBuffer;
  try {
    plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(enc.cipher.iv) }, key, unb64(enc.ciphertext));
  } catch {
    // AES-GCM authentifie le contenu : mauvais mot de passe OU fichier modifié.
    throw new Error("Mot de passe incorrect, ou fichier endommagé.");
  }
  const parsed = parseBackupFile(new TextDecoder().decode(plain));
  if ("error" in parsed || parsed.kind !== "plain") throw new Error("Contenu déchiffré invalide.");
  return parsed.backup;
}

/* ---------- Restauration ---------- */

export interface RestoreCheckInput {
  clinicId: string;
  /** Utilisateur qui restaure : doit exister, actif et DG dans la sauvegarde. */
  userId: string;
  /** Nom de clinique tapé pour confirmer, comparé à celui de l'état actuel. */
  confirmName: string;
  currentClinicName: string;
}

const norm = (s: string) => s.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase("fr");

/** Contrôle une sauvegarde avant restauration ; renvoie l'état prêt à écrire (migré si plus ancien). */
export function checkBackupForRestore(backup: BackupEnvelope, input: RestoreCheckInput): { ok: true; data: DemoDB; fromSchema: number } | { ok: false; error: string } {
  if (!input.currentClinicName.trim() || norm(input.confirmName) !== norm(input.currentClinicName)) return { ok: false, error: "Confirmation incorrecte : tapez exactement le nom de la clinique." };
  if (backup.format !== BACKUP_FORMAT) return { ok: false, error: "Ce fichier n'est pas une sauvegarde Cliva." };
  if (backup.redacted) return { ok: false, error: "Cette sauvegarde est partielle (export filtré selon le rôle) : elle ne peut pas être restaurée." };
  if (!backup.clinicId) return { ok: false, error: "Sauvegarde sans identifiant de clinique (ancien format) : restauration impossible en toute sécurité." };
  if (backup.clinicId !== input.clinicId) return { ok: false, error: "Cette sauvegarde appartient à une autre clinique." };
  const data = backup.data;
  const from = data?.schemaVersion;
  if (typeof from !== "number" || !Number.isInteger(from)) return { ok: false, error: "Version de schéma absente : fichier invalide." };
  if (from > SCHEMA_VERSION) return { ok: false, error: `Sauvegarde créée par une version plus récente de Cliva (schéma ${from} > ${SCHEMA_VERSION}).` };
  if (from < MIN_BACKUP_SCHEMA) return { ok: false, error: `Schéma ${from} inconnu : sauvegarde trop ancienne.` };
  for (const k of ["users", "clients", "patients", "invoices", "products"] as const) {
    if (!Array.isArray(data[k])) return { ok: false, error: `Sauvegarde incomplète (« ${k} » manquant).` };
  }
  // Mode structure (demo=false) : aucune donnée de démonstration ajoutée.
  const migrated = from < SCHEMA_VERSION ? migrateDb(data) : data;
  const me = migrated.users.find((u) => u.id === input.userId);
  if (!me || !me.active || me.roleId !== "dg") return { ok: false, error: "Votre compte de directeur n'existe pas (ou n'est pas actif) dans cette sauvegarde : restauration refusée pour ne pas vous en exclure." };
  return { ok: true, data: migrated, fromSchema: from };
}
