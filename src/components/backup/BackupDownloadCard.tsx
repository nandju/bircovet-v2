"use client";

import ComponentCard from "@/components/common/ComponentCard";
import { CheckField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useToast } from "@/context/ToastContext";
import { DownloadIcon } from "@/icons";
import { backupFileName } from "@/lib/backup";
import { backupText, canShareFiles, downloadBackupFile, fetchBackup, shareBackupFile } from "@/lib/backupClient";
import { useState } from "react";

interface BackupDownloadCardProps {
  /** Après un téléchargement (pour rafraîchir l'historique). */
  onDone: () => void;
}

/** « Télécharger une sauvegarde maintenant », avec chiffrement optionnel par mot de passe. */
export default function BackupDownloadCard({ onDone }: BackupDownloadCardProps) {
  const { db, user } = useDemo();
  const toast = useToast();
  const [encrypt, setEncrypt] = useState(false);
  const [pwd, setPwd] = useState("");
  const [pwd2, setPwd2] = useState("");
  const [busy, setBusy] = useState(false);
  const share = canShareFiles();
  const pwdError = encrypt && pwd && pwd.length < 8 ? "8 caractères minimum." : encrypt && pwd2 && pwd !== pwd2 ? "Les deux mots de passe diffèrent." : "";
  const ready = !encrypt || (pwd.length >= 8 && pwd === pwd2);

  const run = async (how: "download" | "share") => {
    setBusy(true);
    try {
      const backup = await fetchBackup(db, { kind: "telechargement", encrypted: encrypt });
      const text = await backupText(backup, encrypt ? pwd : undefined);
      const name = backupFileName();
      if (how === "share" && (await shareBackupFile(text, name))) toast.show("success", "Sauvegarde partagée.");
      else {
        downloadBackupFile(text, name);
        toast.show("success", `Sauvegarde téléchargée : ${name}${encrypt ? " (chiffrée)" : ""}.`);
      }
      if (backup.redacted) toast.show("info", "Sauvegarde partielle (filtrée selon votre rôle) : consultable, mais pas restaurable.");
      setPwd("");
      setPwd2("");
      onDone();
    } catch (e) {
      toast.show("error", e instanceof Error ? e.message : "Sauvegarde impossible.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ComponentCard title="Télécharger une sauvegarde" desc="Copie complète de la clinique dans un fichier, sur cet appareil.">
      <p className="text-theme-sm text-gray-600 dark:text-gray-400">
        Sur ordinateur, le fichier va dans le dossier Téléchargements. Sur téléphone, dans Téléchargements (ou Fichiers), ou via le partage du système.
        {user?.roleId !== "dg" && " Votre rôle reçoit une copie filtrée (sans les données réservées à la direction)."}
      </p>
      <CheckField
        label="Chiffrer la sauvegarde avec un mot de passe"
        checked={encrypt}
        onChange={setEncrypt}
        hint="Recommandé : le fichier contient des données personnelles (clients, animaux, équipe). Le mot de passe n'est enregistré nulle part — sans lui, le fichier ne peut pas être restauré."
      />
      {encrypt && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <TextField label="Mot de passe" type="password" value={pwd} onChange={setPwd} error={pwd && pwd.length < 8 ? pwdError : undefined} />
          <TextField label="Confirmer le mot de passe" type="password" value={pwd2} onChange={setPwd2} error={pwd2 && pwd !== pwd2 ? pwdError : undefined} />
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <Button startIcon={<DownloadIcon />} disabled={busy || !ready} onClick={() => void run("download")}>
          Télécharger une sauvegarde maintenant
        </Button>
        {share && <Button variant="outline" disabled={busy || !ready} onClick={() => void run("share")}>Partager…</Button>}
      </div>
    </ComponentCard>
  );
}
