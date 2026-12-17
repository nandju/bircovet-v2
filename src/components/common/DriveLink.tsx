"use client";

/**
 * v101 : le Drive de la clinique à côté de chaque champ de lien. Ouvre le bon dossier en un clic, donne le nom à
 * donner au fichier (copiable) et garde le lien du fichier sur la fiche (consultation, séjour, élevage).
 */
import { useDemo } from "@/context/DemoStoreContext";
import { useToast } from "@/context/ToastContext";
import { driveFolder } from "@/lib/driveFolders";
import { Link } from "@/i18n/navigation";
import { setDriveLink, type DriveLinkTarget } from "@/lib/services/driveService";
import { useState } from "react";

/** « Dossier Drive : Examens complémentaires ↗ » si le DG a collé son lien dans Paramètres. */
export function DriveFolderLink({ folder, url, label, className }: { folder?: string; /** Lien propre (dossier d'un élevage) prioritaire. */ url?: string; label?: string; className?: string }) {
  const { db, user } = useDemo();
  const def = folder ? driveFolder(folder) : undefined;
  const href = url || (folder ? db.settings.driveFolders?.[folder] : undefined);
  if (!href) {
    if (user?.roleId !== "dg" || !def) return null;
    return (
      <Link href="/administration/parametres" className={`text-theme-xs text-gray-400 hover:text-brand-600 hover:underline ${className ?? ""}`}>
        Lier le dossier Drive « {def.label} »
      </Link>
    );
  }
  return (
    <a data-testid="drive-folder" href={href} target="_blank" rel="noopener noreferrer" className={`inline-flex items-center gap-1 text-theme-xs font-medium text-brand-600 hover:underline ${className ?? ""}`} title={def ? `Drive : ${def.path}${def.monthly ? " / année / mois" : ""}` : undefined}>
      <svg aria-hidden viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M1.5 4.5a1 1 0 0 1 1-1h3.6l1.4 1.6h6a1 1 0 0 1 1 1v6.4a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1z" /></svg>
      Dossier Drive : {label ?? def?.label ?? "ouvrir"} ↗
    </a>
  );
}

/** Nom conseillé pour le fichier, avec un bouton pour le copier avant de renommer le scan. */
export function DriveNameHint({ name, className }: { name: string; className?: string }) {
  const toast = useToast();
  return (
    <span className={`inline-flex flex-wrap items-center gap-1 text-theme-xs text-gray-500 ${className ?? ""}`}>
      Nom du fichier :
      <code data-testid="drive-name" className="rounded bg-gray-100 px-1.5 py-0.5 text-[11px] text-gray-700 dark:bg-white/10 dark:text-gray-300">{name}</code>
      <button type="button" className="font-medium text-brand-600 hover:underline" onClick={() => { void navigator.clipboard?.writeText(name); toast.show("success", "Nom copié : collez-le en renommant le fichier dans le Drive."); }}>Copier</button>
    </span>
  );
}

/** Lien Drive d'une fiche : ouvrir, coller, modifier, retirer ; plus le dossier où ranger et le nom à donner. */
export function DriveLinkField({ target, id, value, folder, folderUrl, fileName, label, emptyText, editable = true }: { target: DriveLinkTarget; id: string; value?: string; folder?: string; folderUrl?: string; fileName?: string; label: string; emptyText?: string; editable?: boolean }) {
  const { run } = useDemo();
  const [edit, setEdit] = useState(false);
  const [url, setUrl] = useState("");
  const save = (u: string) => run(setDriveLink, { target, id, url: u }).ok && setEdit(false);
  return (
    <div data-testid={`drive-link-${target}`} className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-theme-sm font-medium text-gray-700 dark:text-gray-300">{label}</span>
        {value && !edit && (
          <>
            <a href={value} target="_blank" rel="noopener noreferrer" className="text-theme-sm font-medium text-brand-600 hover:underline">Ouvrir ↗</a>
            {editable && <button type="button" className="text-theme-xs text-gray-500 hover:text-brand-600" onClick={() => { setUrl(value); setEdit(true); }}>Modifier</button>}
            {editable && <button type="button" className="text-theme-xs text-gray-400 hover:text-error-600" onClick={() => save("")}>Retirer</button>}
          </>
        )}
        {!value && !edit && (editable ? <button type="button" className="text-theme-sm font-medium text-brand-600 hover:underline" onClick={() => { setUrl(""); setEdit(true); }}>+ Coller le lien</button> : <span className="text-theme-xs text-gray-400">{emptyText ?? "Aucun lien"}</span>)}
        {edit && (
          <span className="flex flex-1 flex-wrap items-center gap-1.5">
            <input autoFocus aria-label={label} value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), save(url))} placeholder="https://drive.google.com/…" className="h-8 min-w-64 flex-1 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700" />
            <button type="button" className="h-8 rounded-lg bg-brand-500 px-3 text-theme-xs font-medium text-white disabled:opacity-50" disabled={!url.trim()} onClick={() => save(url)}>Enregistrer</button>
            <button type="button" className="text-theme-xs text-gray-500" onClick={() => setEdit(false)}>Annuler</button>
          </span>
        )}
      </div>
      {(folder || folderUrl || fileName) && editable && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {(folder || folderUrl) && <DriveFolderLink folder={folder} url={folderUrl} />}
          {fileName && <DriveNameHint name={fileName} />}
        </div>
      )}
    </div>
  );
}
