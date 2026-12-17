"use client";
import { DriveFolderLink } from "@/components/common/DriveLink";

import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { formatDate } from "@/lib/format";
import { legacySpend, setArchiveLink } from "@/lib/services/legacyService";
import { useState } from "react";

/**
 * Dossier ancien : lien vers les scans (Google Drive…) du client et de l'animal, visible en haut des fiches et au début
 * d'une consultation, avec les visites reprises et les dépenses antérieures estimées (hors chiffre d'affaires).
 */
export default function ArchiveBanner({ clientId, patientId, compact }: { clientId?: string; patientId?: string; compact?: boolean }) {
  const { db, run, can } = useDemo();
  const [edit, setEdit] = useState<null | "client" | "patient">(null);
  const [url, setUrl] = useState("");
  const pt = patientId ? db.patients.find((p) => p.id === patientId) : undefined;
  const cl = db.clients.find((c) => c.id === (clientId ?? pt?.ownerId));
  if (!cl) return null;
  const links = [pt?.archive && { who: `Dossier de ${pt.name}`, ...pt.archive }, cl.archive && { who: `Dossier de ${cl.name}`, ...cl.archive }].filter(Boolean) as { who: string; url: string; note?: string; before?: string }[];
  const legacy = db.consultations.filter((c) => c.legacy && (patientId ? c.patientId === patientId : c.clientId === cl.id));
  const spend = legacySpend(db, cl.id);
  const editable = can("clients", "update");
  if (!links.length && !legacy.length) {
    if (compact || !editable) return null;
    return (
      <div className="flex flex-wrap items-center gap-2 text-theme-xs text-gray-500">
        {edit ? (
          <>
            <input autoFocus value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://drive.google.com/…" aria-label="Lien du dossier ancien" className="h-8 min-w-72 flex-1 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700" />
            <Button size="xs" onClick={() => run(setArchiveLink, { kind: edit, id: edit === "client" ? cl.id : pt!.id, url }).ok && setEdit(null)}>Enregistrer</Button>
            <Button size="xs" variant="ghost" onClick={() => setEdit(null)}>Annuler</Button>
          </>
        ) : (
          <>
            <button type="button" className="font-medium text-brand-600" onClick={() => { setUrl(""); setEdit(pt ? "patient" : "client"); }}>+ Lier le dossier papier scanné (Drive)</button>
            <DriveFolderLink folder="reprise" />
          </>
        )}
      </div>
    );
  }
  return (
    <div className="rounded-2xl border border-blue-light-200 bg-blue-light-50 px-4 py-3 text-theme-sm text-blue-light-800 dark:border-blue-light-500/30 dark:bg-blue-light-500/10 dark:text-blue-light-300">
      <p className="font-semibold">Dossier ancien (avant Cliva)</p>
      <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
        {links.map((l) => (
          <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className="font-medium underline">{l.who} : ouvrir les scans{l.note ? ` (${l.note})` : ""}</a>
        ))}
        {legacy.length > 0 && <span>{legacy.length} visite(s) reprise(s), la dernière le {formatDate(legacy.map((c) => c.date).sort().at(-1)!)}</span>}
        {!compact && !patientId && spend.total > 0 && <span>Dépenses antérieures estimées : {spend.total.toLocaleString("fr-FR")} F (moyenne {spend.average.toLocaleString("fr-FR")} F par visite, hors chiffre d&apos;affaires)</span>}
      </div>
    </div>
  );
}
