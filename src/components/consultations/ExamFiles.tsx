"use client";
import { DriveFolderLink } from "@/components/common/DriveLink";

/**
 * Pièces d'un résultat d'examen : photo (prise au téléphone ou choisie), PDF du laboratoire, ou lien vers
 * l'image, le PDF ou le dossier (Google Drive, portail du laboratoire…). Un clic ouvre la pièce.
 */
import { useDemo } from "@/context/DemoStoreContext";
import { uid } from "@/lib/format";
import { linkKind } from "@/lib/protocols";
import type { ExamFile } from "@/lib/types";
import { compressImage } from "@/utils/image";
import { useRef, useState } from "react";

const MAX_PDF = 2 * 1024 * 1024;

const readAsDataUrl = (f: File) =>
  new Promise<string>((ok, ko) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => ko(r.error);
    r.readAsDataURL(f);
  });

/** Ouvre une pièce : lien direct, ou image / PDF dans un nouvel onglet. */
function openFile(f: ExamFile) {
  if (f.url) return window.open(f.url, "_blank", "noopener,noreferrer");
  if (!f.dataUrl) return;
  const w = window.open("", "_blank");
  if (!w) return;
  w.document.title = f.name;
  const safe = f.name.replace(/[<>&"]/g, "");
  w.document.body.style.margin = "0";
  w.document.body.innerHTML = f.kind === "pdf" ? `<iframe title="${safe}" src="${f.dataUrl}" style="border:0;width:100vw;height:100vh"></iframe>` : `<img alt="${safe}" src="${f.dataUrl}" style="max-width:100%;display:block;margin:auto">`;
}

export function ExamFileList({ files, onRemove }: { files: ExamFile[]; onRemove?: (id: string) => void }) {
  if (!files.length) return null;
  return (
    <ul className="mt-2 flex flex-wrap gap-2">
      {files.map((f) => (
        <li key={f.id} className="group relative">
          <button type="button" onClick={() => openFile(f)} title={`Ouvrir ${f.name}`} className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white p-1.5 pe-3 text-start text-theme-xs hover:border-brand-300 dark:border-gray-700 dark:bg-gray-900">
            {f.kind === "image" && f.dataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={f.dataUrl} alt="" className="size-10 rounded-lg object-cover" />
            ) : (
              <span className="flex size-10 items-center justify-center rounded-lg bg-gray-100 text-[10px] font-semibold text-gray-600 dark:bg-white/10 dark:text-gray-300">{f.kind === "pdf" ? "PDF" : "LIEN"}</span>
            )}
            <span className="max-w-40 truncate">
              <span className="block truncate font-medium text-gray-800 dark:text-white/90">{f.name}</span>
              <span className="text-gray-500">{f.kind === "lien" && f.url ? linkKind(f.url).label : f.kind === "pdf" ? "PDF joint" : "Image"}</span>
            </span>
          </button>
          {onRemove && (
            <button type="button" onClick={() => onRemove(f.id)} aria-label={`Retirer ${f.name}`} className="absolute -end-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-gray-800 text-[11px] text-white">×</button>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Ajouter une photo, un PDF ou un lien au résultat. */
export default function ExamFilesEditor({ files, onChange }: { files: ExamFile[]; onChange: (f: ExamFile[]) => void }) {
  const { user } = useDemo();
  const camRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const base = () => ({ id: uid("exf"), addedAt: new Date().toISOString(), addedById: user?.id ?? "" });
  const add = async (list: FileList | null) => {
    if (!list?.length) return;
    setErr("");
    setBusy(true);
    const out: ExamFile[] = [];
    for (const f of Array.from(list)) {
      try {
        if (f.type === "application/pdf") {
          if (f.size > MAX_PDF) {
            setErr(`« ${f.name} » dépasse 2 Mo : rangez-le sur le Drive et collez le lien.`);
            continue;
          }
          out.push({ ...base(), kind: "pdf", name: f.name, dataUrl: await readAsDataUrl(f) });
        } else if (f.type.startsWith("image/")) {
          out.push({ ...base(), kind: "image", name: f.name || "Photo du résultat", dataUrl: await compressImage(f, 1600, 0.75) });
        } else setErr("Formats acceptés : photo (JPG, PNG…) ou PDF.");
      } catch {
        setErr(`Lecture impossible : ${f.name}`);
      }
    }
    setBusy(false);
    if (out.length) onChange([...files, ...out].slice(0, 8));
  };
  const addLink = () => {
    const u = link.trim();
    if (!/^https:\/\/\S+$/i.test(u)) return setErr("Le lien doit commencer par https://");
    setErr("");
    onChange([...files, { ...base(), kind: "lien" as const, name: linkKind(u).label === "Lien" ? "Résultat en ligne" : linkKind(u).label, url: u }].slice(0, 8));
    setLink("");
  };
  return (
    <div className="mt-2">
      <ExamFileList files={files} onRemove={(id) => onChange(files.filter((f) => f.id !== id))} />
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <input ref={camRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { void add(e.target.files); e.target.value = ""; }} />
        <input ref={fileRef} type="file" accept="image/*,application/pdf" multiple className="hidden" onChange={(e) => { void add(e.target.files); e.target.value = ""; }} />
        <button type="button" disabled={busy || files.length >= 8} onClick={() => camRef.current?.click()} className="rounded-lg border border-gray-200 px-2.5 py-1 text-theme-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300">Prendre une photo</button>
        <button type="button" disabled={busy || files.length >= 8} onClick={() => fileRef.current?.click()} className="rounded-lg border border-gray-200 px-2.5 py-1 text-theme-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300">{busy ? "Lecture…" : "Joindre image ou PDF"}</button>
        <span className="inline-flex items-center gap-1">
          <input value={link} onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addLink())} placeholder="Lien https (Drive, laboratoire…)" aria-label="Lien vers le résultat" className="h-7 w-56 rounded-lg border border-gray-300 bg-transparent px-2 text-theme-xs dark:border-gray-700" />
          <button type="button" onClick={addLink} disabled={!link.trim()} className="text-theme-xs font-medium text-brand-600 disabled:opacity-50">Ajouter le lien</button>
        </span>
        <DriveFolderLink folder="examens" />
      </div>
      {err && <p className="mt-1 text-theme-xs text-error-600">{err}</p>}
    </div>
  );
}
