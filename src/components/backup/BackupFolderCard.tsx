"use client";

import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useToast } from "@/context/ToastContext";
import {
  folderPermission, folderSupported, forgetBackupFolder, getBackupFolder, KEEP_AUTO_BACKUPS, pickBackupFolder, runAutoBackup, type BackupFolder,
} from "@/lib/backupClient";
import { useEffect, useState } from "react";

/** Dossier de sauvegarde automatique (Chrome / Edge sur ordinateur). */
export default function BackupFolderCard({ onDone }: { onDone: () => void }) {
  const { db, user } = useDemo();
  const toast = useToast();
  const [supported] = useState(folderSupported);
  const [dir, setDir] = useState<BackupFolder | null>(null);
  const [perm, setPerm] = useState<PermissionState | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!supported) return;
    let alive = true;
    void getBackupFolder().then(async (d) => {
      if (!alive || !d) return;
      setDir(d);
      setPerm(await folderPermission(d));
    });
    return () => {
      alive = false;
    };
  }, [supported]);

  const backupNow = async (d: BackupFolder) => {
    if (!user) return;
    const name = await runAutoBackup(d, user.id, db);
    toast.show("success", `Sauvegarde enregistrée dans « ${d.name} » : ${name}.`);
    onDone();
  };

  const choose = async () => {
    setBusy(true);
    try {
      const d = await pickBackupFolder();
      if (!d) return;
      setDir(d);
      setPerm("granted");
      await backupNow(d);
    } catch (e) {
      toast.show("error", e instanceof Error ? e.message : "Écriture impossible dans ce dossier.");
    } finally {
      setBusy(false);
    }
  };

  const regrant = async () => {
    if (!dir) return;
    setBusy(true);
    try {
      const p = await folderPermission(dir, true);
      setPerm(p);
      if (p === "granted") await backupNow(dir);
    } catch (e) {
      toast.show("error", e instanceof Error ? e.message : "Écriture impossible dans ce dossier.");
    } finally {
      setBusy(false);
    }
  };

  if (!supported) {
    return (
      <ComponentCard title="Sauvegarde automatique">
        <p className="text-theme-sm text-gray-600 dark:text-gray-400">
          La sauvegarde automatique dans un dossier est disponible sur ordinateur avec <strong>Chrome</strong> ou <strong>Edge</strong>. Sur ce navigateur (téléphone, Firefox, Safari), un rappel « Sauvegarde du jour » est proposé au directeur chaque jour.
        </p>
      </ComponentCard>
    );
  }

  return (
    <ComponentCard title="Sauvegarde automatique dans un dossier" desc={`Une sauvegarde par jour, à la première ouverture de Cliva ; les ${KEEP_AUTO_BACKUPS} dernières sont gardées.`}>
      {dir ? (
        <div className="space-y-3">
          <p className="text-theme-sm text-gray-700 dark:text-gray-300">
            Dossier : <strong>{dir.name}</strong>{" "}
            {perm === "granted" ? <span className="text-success-600 dark:text-success-400">· autorisation active</span> : <span className="text-warning-600 dark:text-warning-400">· autorisation à redonner</span>}
          </p>
          <div className="flex flex-wrap gap-2">
            {perm === "granted" ? (
              <Button size="sm" disabled={busy} onClick={() => void backupNow(dir).catch((e) => toast.show("error", e instanceof Error ? e.message : "Écriture impossible."))}>Sauvegarder maintenant dans ce dossier</Button>
            ) : (
              <Button size="sm" disabled={busy} onClick={() => void regrant()}>Redonner l&apos;autorisation</Button>
            )}
            <Button size="sm" variant="outline" disabled={busy} onClick={() => void choose()}>Changer de dossier</Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => void forgetBackupFolder().then(() => { setDir(null); setPerm(null); })}>Ne plus utiliser de dossier</Button>
          </div>
        </div>
      ) : (
        <Button disabled={busy} onClick={() => void choose()}>Choisir un dossier de sauvegarde</Button>
      )}
      <p className="text-theme-xs text-gray-500 dark:text-gray-400">
        Les sauvegardes automatiques ne sont pas chiffrées (aucun mot de passe n&apos;est enregistré) : choisissez un dossier sur un ordinateur protégé par un mot de passe de session, idéalement synchronisé (OneDrive, Google Drive…).
      </p>
    </ComponentCard>
  );
}
