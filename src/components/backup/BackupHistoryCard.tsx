"use client";

import ComponentCard from "@/components/common/ComponentCard";
import DataTable from "@/components/tables/DataTable";
import { apiBackupHistory, type BackupHistoryEntry } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { useEffect, useState } from "react";

const KIND_LABEL: Record<BackupHistoryEntry["kind"], string> = {
  telechargement: "Téléchargement",
  automatique: "Automatique (dossier)",
  restauration: "Restauration",
};

/** Historique des sauvegardes (DG) : date, type, appareil, auteur. */
export default function BackupHistoryCard({ reloadKey }: { reloadKey: number }) {
  const [rows, setRows] = useState<BackupHistoryEntry[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    apiBackupHistory().then(
      (r) => alive && setRows(r),
      (e: unknown) => alive && setError(e instanceof Error ? e.message : "Historique indisponible."),
    );
    return () => {
      alive = false;
    };
  }, [reloadKey]);

  return (
    <ComponentCard title="Historique des sauvegardes" desc="Téléchargements, sauvegardes automatiques et restaurations — 100 dernières.">
      {error ? (
        <p className="text-theme-sm text-error-600 dark:text-error-400">{error}</p>
      ) : (
        <DataTable
          rows={rows ?? []}
          rowKey={(r) => r.id}
          dense
          emptyTitle={rows ? "Aucune sauvegarde pour l'instant" : "Chargement…"}
          emptyDescription="Les sauvegardes faites depuis les appareils apparaîtront ici."
          columns={[
            { key: "date", header: "Date", primary: true, render: (r) => formatDateTime(r.createdAt), sortValue: (r) => r.createdAt },
            { key: "kind", header: "Type", render: (r) => `${KIND_LABEL[r.kind] ?? r.kind}${r.encrypted ? " · chiffrée" : ""}` },
            { key: "device", header: "Appareil", render: (r) => r.device ?? "—" },
            { key: "user", header: "Auteur", render: (r) => r.userName },
            { key: "version", header: "Version de l'état", align: "end", hideOnMobile: true, render: (r) => r.version ?? "—" },
          ]}
          initialSort={{ key: "date", dir: "desc" }}
        />
      )}
    </ComponentCard>
  );
}
