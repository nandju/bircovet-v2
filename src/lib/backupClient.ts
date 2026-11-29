/**
 * Sauvegardes sur l'appareil (navigateur).
 * - Téléchargement (Téléchargements du téléphone/PC) ou partage du système.
 * - PC Chrome/Edge : dossier choisi une fois (File System Access API),
 *   mémorisé dans IndexedDB ; une sauvegarde automatique par jour, 30 gardées.
 * - Chiffrement optionnel (AES-GCM) : le mot de passe n'est jamais stocké.
 */
import { apiGetBackup, apiMode } from "./api";
import { BACKUP_FILE_RE, backupFileName, encryptBackup, makeEnvelope, type BackupEnvelope } from "./backup";
import { idbDelete, idbGet, idbSet } from "./idb";
import { deviceLabel } from "./pwa";
import type { DemoDB } from "./types";

export const KEEP_AUTO_BACKUPS = 30;
const DIR_KEY = "backup.dir";
const lastAutoKey = (userId: string) => `backup.lastAuto.${userId}`;

/* ---------- Contenu ---------- */

/** Sauvegarde de la clinique : l'API en mode connecté, l'état local en démonstration. */
export async function fetchBackup(localDb: DemoDB, opts: { kind: "telechargement" | "automatique"; encrypted: boolean }): Promise<BackupEnvelope> {
  if (apiMode) return apiGetBackup({ kind: opts.kind, encrypted: opts.encrypted, device: deviceLabel() });
  return makeEnvelope(localDb, { clinicId: null, version: 0 });
}

/** Texte du fichier, chiffré si un mot de passe est donné. */
export async function backupText(backup: BackupEnvelope, password?: string): Promise<string> {
  return JSON.stringify(password ? await encryptBackup(backup, password) : backup);
}

/* ---------- Téléchargement / partage ---------- */

export function downloadBackupFile(text: string, name = backupFileName()) {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Partage du système (téléphone) si le navigateur sait partager un fichier. */
export function canShareFiles(): boolean {
  try {
    return typeof navigator !== "undefined" && !!navigator.canShare?.({ files: [new File(["{}"], "test.json", { type: "application/json" })] });
  } catch {
    return false;
  }
}

export async function shareBackupFile(text: string, name = backupFileName()): Promise<boolean> {
  const file = new File([text], name, { type: "application/json" });
  try {
    await navigator.share({ files: [file], title: "Sauvegarde Cliva" });
    return true;
  } catch {
    return false; // partage annulé
  }
}

/* ---------- Dossier de sauvegarde (Chrome / Edge sur PC) ---------- */

type PermMode = { mode: "readwrite" };
interface DirHandle {
  name: string;
  kind: "directory";
  queryPermission(d: PermMode): Promise<PermissionState>;
  requestPermission(d: PermMode): Promise<PermissionState>;
  getFileHandle(name: string, o?: { create?: boolean }): Promise<{ createWritable(): Promise<{ write(d: string): Promise<void>; close(): Promise<void> }> }>;
  removeEntry(name: string): Promise<void>;
  keys(): AsyncIterableIterator<string>;
}

export const folderSupported = () => typeof window !== "undefined" && "showDirectoryPicker" in window;

export async function pickBackupFolder(): Promise<DirHandle | null> {
  const picker = (window as unknown as { showDirectoryPicker: (o: { id: string; mode: "readwrite"; startIn: string }) => Promise<DirHandle> }).showDirectoryPicker;
  try {
    const dir = await picker({ id: "cliva-sauvegardes", mode: "readwrite", startIn: "documents" });
    await idbSet(DIR_KEY, dir);
    return dir;
  } catch {
    return null; // choix annulé
  }
}

export const getBackupFolder = () => idbGet<DirHandle>(DIR_KEY);
export const forgetBackupFolder = () => idbDelete(DIR_KEY);

/** granted | prompt | denied — « prompt » = autorisation perdue, à redonner en un clic. */
export async function folderPermission(dir: DirHandle, request = false): Promise<PermissionState> {
  try {
    const opts: PermMode = { mode: "readwrite" };
    const state = await dir.queryPermission(opts);
    return state === "granted" || !request ? state : await dir.requestPermission(opts);
  } catch {
    return "denied";
  }
}

/** Écrit le fichier puis ne garde que les 30 sauvegardes automatiques les plus récentes. */
export async function writeToFolder(dir: DirHandle, text: string, name = backupFileName()): Promise<{ name: string; removed: number }> {
  const fh = await dir.getFileHandle(name, { create: true });
  const w = await fh.createWritable();
  await w.write(text);
  await w.close();
  const names: string[] = [];
  for await (const n of dir.keys()) if (BACKUP_FILE_RE.test(n)) names.push(n);
  // Les noms cliva-AAAA-MM-JJ-HHmm se trient dans l'ordre chronologique.
  const old = names.sort().reverse().slice(KEEP_AUTO_BACKUPS);
  for (const n of old) await dir.removeEntry(n).catch(() => undefined);
  return { name, removed: old.length };
}

/* ---------- Sauvegarde du jour ---------- */

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export async function autoBackupDoneToday(userId: string) {
  return (await idbGet<string>(lastAutoKey(userId))) === today();
}

/** Sauvegarde automatique dans le dossier (non chiffrée : aucun mot de passe n'est stocké). */
export async function runAutoBackup(dir: DirHandle, userId: string, localDb: DemoDB): Promise<string> {
  const backup = await fetchBackup(localDb, { kind: "automatique", encrypted: false });
  const { name } = await writeToFolder(dir, await backupText(backup));
  await idbSet(lastAutoKey(userId), today());
  return name;
}

/** Rappel quotidien (téléphone, Firefox, Safari, ou dossier non choisi) : une fois par jour. */
const reminderKey = (userId: string) => `cliva.backup.reminder.${userId}`;
export const reminderDueToday = (userId: string) => {
  try {
    return localStorage.getItem(reminderKey(userId)) !== today();
  } catch {
    return false;
  }
};
export const markReminderDone = (userId: string) => {
  try {
    localStorage.setItem(reminderKey(userId), today());
  } catch {
    /* stockage indisponible */
  }
};

export type { DirHandle as BackupFolder };
