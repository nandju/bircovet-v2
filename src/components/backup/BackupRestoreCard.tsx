"use client";

import ComponentCard from "@/components/common/ComponentCard";
import { CheckField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useToast } from "@/context/ToastContext";
import { UploadIcon } from "@/icons";
import { apiMode, apiRestoreBackup } from "@/lib/api";
import { decryptBackup, parseBackupFile, type BackupEnvelope, type EncryptedBackup } from "@/lib/backup";
import { backupText, downloadBackupFile, fetchBackup, folderPermission, getBackupFolder, writeToFolder } from "@/lib/backupClient";
import { formatDateTime } from "@/lib/format";
import { deviceLabel } from "@/lib/pwa";
import { SCHEMA_VERSION } from "@/lib/seed";
import { restoreBackup } from "@/lib/services/adminService";
import { useState } from "react";

const norm = (s: string) => s.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase("fr");

/** « Restaurer une sauvegarde » — DG uniquement, confirmation par le nom de la clinique. */
export default function BackupRestoreCard({ onDone }: { onDone: () => void }) {
  const { db, run, refresh } = useDemo();
  const toast = useToast();
  const clinicName = db.settings.clinicName ?? "";
  const [fileName, setFileName] = useState("");
  const [encrypted, setEncrypted] = useState<EncryptedBackup | null>(null);
  const [pwd, setPwd] = useState("");
  const [backup, setBackup] = useState<BackupEnvelope | null>(null);
  const [typed, setTyped] = useState("");
  const [saveFirst, setSaveFirst] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const reset = () => {
    setFileName("");
    setEncrypted(null);
    setBackup(null);
    setPwd("");
    setTyped("");
    setError("");
  };

  const onFile = async (f: File) => {
    reset();
    setFileName(f.name);
    const parsed = parseBackupFile(await f.text());
    if ("error" in parsed) return setError(parsed.error);
    if (parsed.kind === "encrypted") setEncrypted(parsed.backup);
    else setBackup(parsed.backup);
  };

  const unlock = async () => {
    if (!encrypted) return;
    setBusy(true);
    setError("");
    try {
      setBackup(await decryptBackup(encrypted, pwd));
      setPwd("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Déchiffrement impossible.");
    } finally {
      setBusy(false);
    }
  };

  /** Copie de l'état actuel AVANT de le remplacer : dossier de sauvegarde si actif, sinon téléchargement. */
  const saveCurrent = async () => {
    const text = await backupText(await fetchBackup(db, { kind: "telechargement", encrypted: false }));
    const dir = await getBackupFolder();
    if (dir && (await folderPermission(dir)) === "granted") {
      const { name } = await writeToFolder(dir, text);
      return `dans « ${dir.name} » (${name})`;
    }
    downloadBackupFile(text);
    return "dans Téléchargements";
  };

  const restore = async () => {
    if (!backup) return;
    setBusy(true);
    setError("");
    try {
      if (saveFirst) toast.show("info", `État actuel sauvegardé ${await saveCurrent()}.`);
      if (apiMode) {
        const r = await apiRestoreBackup(backup, typed, deviceLabel());
        await refresh();
        toast.show("success", `Sauvegarde du ${formatDateTime(r.restoredFrom)} restaurée${r.fromSchema < SCHEMA_VERSION ? ` (mise à jour depuis le schéma ${r.fromSchema})` : ""}. Les autres postes se mettent à jour automatiquement.`);
      } else {
        run(restoreBackup, { json: JSON.stringify(backup.data) });
      }
      reset();
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Restauration impossible.");
    } finally {
      setBusy(false);
    }
  };

  const d = backup?.data;
  const confirmed = !!clinicName && norm(typed) === norm(clinicName);
  return (
    <ComponentCard title="Restaurer une sauvegarde" desc="Remplace TOUTES les données actuelles de la clinique par celles du fichier.">
      <label className="block text-theme-sm text-gray-700 dark:text-gray-300">
        Fichier de sauvegarde (.json)
        <input
          type="file"
          accept="application/json,.json"
          className="mt-1 block w-full text-theme-xs text-gray-600 file:me-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-brand-700 dark:text-gray-400 dark:file:bg-brand-500/15 dark:file:text-brand-300"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void onFile(f);
            e.target.value = "";
          }}
        />
      </label>
      {fileName && <p className="text-theme-xs text-gray-500 dark:text-gray-400">Fichier : {fileName}</p>}

      {encrypted && !backup && (
        <div className="flex flex-wrap items-end gap-2">
          <TextField label="Mot de passe de la sauvegarde" type="password" value={pwd} onChange={setPwd} className="min-w-60 flex-1" />
          <Button disabled={busy || !pwd} onClick={() => void unlock()}>Déchiffrer</Button>
        </div>
      )}

      {backup && d && (
        <div className="space-y-3">
          <div className="rounded-xl bg-gray-50 p-3 text-theme-sm text-gray-700 dark:bg-white/3 dark:text-gray-300">
            <p><strong>{backup.clinicName || "Clinique"}</strong> — sauvegarde du {backup.exportedAt ? formatDateTime(backup.exportedAt) : "?"} (schéma {d.schemaVersion})</p>
            <p className="text-theme-xs text-gray-500 dark:text-gray-400">
              {d.clients?.length ?? 0} clients · {d.patients?.length ?? 0} animaux · {d.invoices?.length ?? 0} factures · {d.users?.length ?? 0} utilisateurs
            </p>
            {backup.redacted && <p className="mt-1 text-theme-xs font-medium text-error-600 dark:text-error-400">Sauvegarde partielle (filtrée selon le rôle) : elle sera refusée.</p>}
          </div>
          <CheckField label="Sauvegarder d'abord l'état actuel sur cet appareil" checked={saveFirst} onChange={setSaveFirst} hint={apiMode ? "Le serveur garde aussi une copie « avant restauration »." : undefined} />
          <TextField label={`Pour confirmer, tapez le nom de la clinique : ${clinicName}`} value={typed} onChange={setTyped} />
          <Button variant="danger" startIcon={<UploadIcon />} disabled={busy || !confirmed || backup.redacted} onClick={() => void restore()}>
            Restaurer cette sauvegarde
          </Button>
        </div>
      )}
      {error && <p role="alert" className="text-theme-sm text-error-600 dark:text-error-400">{error}</p>}
    </ComponentCard>
  );
}
