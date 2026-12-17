"use client";

import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { DRIVE_FOLDERS, isDriveUrl } from "@/lib/driveFolders";
import { setDriveFolders } from "@/lib/services/driveService";
import { cn } from "@/utils";
import { useState } from "react";

/** Paramètres › liens des dossiers du Drive de la clinique : chaque champ de lien de Cliva ouvre ensuite le bon dossier. */
export default function DriveFoldersCard() {
  const { db, run } = useDemo();
  const [v, setV] = useState<Record<string, string>>(() => ({ ...(db.settings.driveFolders as Record<string, string> | undefined) }));
  const filled = DRIVE_FOLDERS.filter((f) => v[f.key]?.trim()).length;
  return (
    <ComponentCard
      collapsible="open"
      foldKey="settingspage-dossiers-drive"
      title="Dossiers du Google Drive"
      desc="Collez le lien de chaque dossier (dans le Drive : clic droit › Partager › Copier le lien ; accès « Restreint »). Les dossiers sont ceux créés par le script cliva-drive-setup.gs ; la feuille « Index des dossiers » donne tous les liens."
      className="xl:col-span-2"
      actions={<span className="text-theme-xs text-gray-500">{filled} / {DRIVE_FOLDERS.length} reliés</span>}
    >
      <div data-testid="drive-folders" className="grid grid-cols-1 gap-x-6 gap-y-2 lg:grid-cols-2">
        {DRIVE_FOLDERS.map((f) => {
          const val = v[f.key] ?? "";
          const bad = !!val.trim() && !isDriveUrl(val);
          return (
            <label key={f.key} className="block">
              <span className="flex items-baseline justify-between gap-2 text-theme-sm font-medium text-gray-700 dark:text-gray-300">
                {f.label}
                <span className="truncate text-[11px] font-normal text-gray-400">{f.path}{f.monthly ? " / année / mois" : ""}</span>
              </span>
              <span className="mt-1 flex items-center gap-1.5">
                <input aria-label={`Lien Drive : ${f.label}`} value={val} onChange={(e) => setV({ ...v, [f.key]: e.target.value })} placeholder="https://drive.google.com/drive/folders/…" className={cn("h-9 w-full rounded-lg border bg-transparent px-2.5 text-sm dark:bg-gray-900", bad ? "border-error-400" : "border-gray-300 dark:border-gray-700")} />
                {val && !bad && <a href={val} target="_blank" rel="noopener noreferrer" className="shrink-0 text-theme-xs font-medium text-brand-600 hover:underline">Tester ↗</a>}
              </span>
            </label>
          );
        })}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button size="sm" onClick={() => run(setDriveFolders, v)}>Enregistrer les dossiers</Button>
        <span className="text-theme-xs text-gray-500">Le lien d&apos;un dossier rangé par mois ouvre le dossier du type : choisissez ensuite l&apos;année et le mois.</span>
      </div>
    </ComponentCard>
  );
}
