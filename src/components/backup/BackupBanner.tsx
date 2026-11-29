"use client";

import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useToast } from "@/context/ToastContext";
import { Link } from "@/i18n/navigation";
import { canDownloadBackup } from "@/lib/backup";
import {
  autoBackupDoneToday, backupText, downloadBackupFile, fetchBackup, folderPermission, folderSupported, getBackupFolder,
  markReminderDone, reminderDueToday, runAutoBackup, type BackupFolder,
} from "@/lib/backupClient";
import { useEffect, useRef, useState } from "react";

type BannerState = { kind: "none" } | { kind: "lost"; dir: BackupFolder } | { kind: "reminder" };

/**
 * Sauvegarde du jour, à la première ouverture de la journée :
 * - dossier choisi et autorisé (Chrome/Edge PC) → sauvegarde automatique silencieuse ;
 * - autorisation perdue → bandeau « Redonner l'autorisation » (un clic) ;
 * - ailleurs (téléphone, Firefox, Safari, dossier non choisi) → rappel au DG.
 */
export default function BackupBanner() {
  const { user, db } = useDemo();
  const toast = useToast();
  const [state, setState] = useState<BannerState>({ kind: "none" });
  const [busy, setBusy] = useState(false);
  const dbRef = useRef(db);
  useEffect(() => {
    dbRef.current = db;
  }, [db]);
  const allowed = !!user && canDownloadBackup(user.roleId, db.settings.permissions);
  const userId = user?.id;
  const isDg = user?.roleId === "dg";

  useEffect(() => {
    if (!allowed || !userId) return;
    let alive = true;
    void (async () => {
      const dir = folderSupported() ? await getBackupFolder() : null;
      if (dir) {
        if (await autoBackupDoneToday(userId)) return;
        if ((await folderPermission(dir)) === "granted") {
          try {
            const name = await runAutoBackup(dir, userId, dbRef.current);
            toast.show("success", `Sauvegarde du jour enregistrée dans « ${dir.name} » (${name}).`);
          } catch (e) {
            toast.show("warning", `Sauvegarde automatique impossible : ${e instanceof Error ? e.message : "erreur inconnue"}.`);
          }
          return;
        }
        if (alive) setState({ kind: "lost", dir });
        return;
      }
      if (isDg && reminderDueToday(userId) && alive) setState({ kind: "reminder" });
    })();
    return () => {
      alive = false;
    };
  }, [allowed, userId, isDg, toast]);

  if (state.kind === "none" || !userId) return null;

  const regrant = async (dir: BackupFolder) => {
    setBusy(true);
    try {
      if ((await folderPermission(dir, true)) !== "granted") return;
      const name = await runAutoBackup(dir, userId, dbRef.current);
      toast.show("success", `Autorisation rétablie — sauvegarde du jour enregistrée (${name}).`);
      setState({ kind: "none" });
    } catch (e) {
      toast.show("error", e instanceof Error ? e.message : "Sauvegarde impossible.");
    } finally {
      setBusy(false);
    }
  };

  const downloadToday = async () => {
    setBusy(true);
    try {
      downloadBackupFile(await backupText(await fetchBackup(dbRef.current, { kind: "telechargement", encrypted: false })));
      markReminderDone(userId);
      setState({ kind: "none" });
      toast.show("success", "Sauvegarde du jour téléchargée.");
    } catch (e) {
      toast.show("error", e instanceof Error ? e.message : "Sauvegarde impossible.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div role="status" className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-blue-light-200 bg-blue-light-50 px-4 py-3 text-theme-sm text-blue-light-800 dark:border-blue-light-500/30 dark:bg-blue-light-500/10 dark:text-blue-light-300 print:hidden">
      {state.kind === "lost" ? (
        <>
          <span className="min-w-0 flex-1">
            <strong>Sauvegarde automatique en pause :</strong> l&apos;autorisation d&apos;écrire dans le dossier « {state.dir.name} » a été perdue.
          </span>
          <Button size="sm" disabled={busy} onClick={() => void regrant(state.dir)}>Redonner l&apos;autorisation</Button>
        </>
      ) : (
        <>
          <span className="min-w-0 flex-1">
            <strong>Sauvegarde du jour :</strong> gardez une copie de la clinique sur cet appareil.{" "}
            <Link href="/administration/sauvegardes" className="font-medium underline">Options (chiffrement, dossier automatique)</Link>
          </span>
          <Button size="sm" disabled={busy} onClick={() => void downloadToday()}>Télécharger</Button>
          <Button size="sm" variant="ghost" onClick={() => { markReminderDone(userId); setState({ kind: "none" }); }}>Plus tard</Button>
        </>
      )}
    </div>
  );
}
