"use client";

import ComponentCard from "@/components/common/ComponentCard";
import { DriveFolderLink, DriveLinkField, DriveNameHint } from "@/components/common/DriveLink";
import { useDemo } from "@/context/DemoStoreContext";
import { driveFileName } from "@/lib/driveFolders";
import type { Consultation } from "@/lib/types";

/** v101 : fiche papier scannée de la consultation (lien Drive), dossiers où ranger examens et photos, noms à donner. */
export default function ConsultationDriveCard({ c }: { c: Consultation }) {
  const { db, can } = useDemo();
  const p = db.patients.find((x) => x.id === c.patientId);
  const base = { date: c.date, code: p?.code, name: p?.name };
  const editable = can("consultations", "update");
  return (
    <ComponentCard
      collapsible={c.paperScanUrl ? "open" : "closed"}
      foldKey="cons-drive"
      title="Papiers et fichiers sur le Drive"
      desc="Fiche papier scannée, résultats et photos en pleine qualité : rangés dans le Drive de la clinique, reliés ici"
      summary={c.paperScanUrl ? "Fiche papier liée" : "Aucune fiche papier liée"}
      className="print:hidden"
    >
      <div className="space-y-4">
        <DriveLinkField target="consultation" id={c.id} value={c.paperScanUrl} label="Fiche de consultation papier" folder="consultations" fileName={driveFileName({ ...base, type: "fiche-consultation" })} editable={editable} emptyText="Pas de fiche papier liée" />
        {editable && (
          <div className="space-y-1.5 border-t border-gray-100 pt-3 dark:border-gray-800">
            <p className="text-theme-sm font-medium text-gray-700 dark:text-gray-300">Autres fichiers de cette consultation</p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <DriveFolderLink folder="examens" />
              <DriveNameHint name={driveFileName({ ...base, type: "examen" })} />
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <DriveFolderLink folder="photos" />
              <DriveNameHint name={driveFileName({ ...base, type: "photo-01" })} />
            </div>
            <p className="text-[11px] text-gray-500">Le lien d&apos;un résultat se colle dans l&apos;examen (Examens complémentaires › Lien vers le résultat). Remplacez « examen » par son nom (echo-abdominale, numeration…).</p>
          </div>
        )}
      </div>
    </ComponentCard>
  );
}
