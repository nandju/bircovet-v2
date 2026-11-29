"use client";

import AccessDenied from "@/components/common/AccessDenied";
import DemoNotice from "@/components/common/DemoNotice";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { useDemo } from "@/context/DemoStoreContext";
import { canDownloadBackup, canRestoreBackup } from "@/lib/backup";
import { useState } from "react";
import BackupDownloadCard from "./BackupDownloadCard";
import BackupFolderCard from "./BackupFolderCard";
import BackupHistoryCard from "./BackupHistoryCard";
import BackupRestoreCard from "./BackupRestoreCard";

/** Administration → Sauvegardes : copies sur les appareils, restauration, historique. */
export default function BackupPage() {
  const { user, db, apiMode } = useDemo();
  const [reloadKey, setReloadKey] = useState(0);
  const done = () => setReloadKey((k) => k + 1);
  if (!user) return null;
  if (!canDownloadBackup(user.roleId, db.settings.permissions)) return <AccessDenied what="Sauvegardes" />;
  const dg = canRestoreBackup(user.roleId);

  return (
    <div className="space-y-4 md:space-y-6">
      <PageBreadcrumb pageTitle="Sauvegardes" trail={[{ label: "Administration", href: "/administration/preferences" }]} />
      {apiMode ? (
        <DemoNotice>Le serveur garde aussi une copie automatique chaque nuit. Les sauvegardes sur vos appareils protègent la clinique même en cas de panne du service : gardez-en au moins une récente hors de la clinique.</DemoNotice>
      ) : (
        <DemoNotice>Démonstration : la sauvegarde contient les données de ce navigateur.</DemoNotice>
      )}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 xl:gap-6">
        <BackupDownloadCard onDone={done} />
        <BackupFolderCard onDone={done} />
      </div>
      {dg && <BackupRestoreCard onDone={done} />}
      {dg && apiMode && <BackupHistoryCard reloadKey={reloadKey} />}
    </div>
  );
}
