"use client";

import { compressImage } from "@/utils/image";
import { downloadPhoto, downloadPhotosZip } from "@/utils/photoDownload";
import type { AttachedPhoto } from "@/lib/types";
import { useRef, useState } from "react";

/**
 * Photos jointes (signes observés, exploitation…) : prise directe avec l'appareil photo du téléphone
 * ou choix dans la galerie, légende, suppression. Les images sont réduites avant enregistrement.
 */
export default function PhotoStrip({
  photos,
  onChange,
  readOnly,
  max = 8,
  label = "Photos",
  hint,
  downloadName,
}: {
  photos: AttachedPhoto[];
  onChange?: (next: AttachedPhoto[]) => void;
  readOnly?: boolean;
  max?: number;
  label?: string;
  hint?: string;
  /** Base des noms de fichiers téléchargés (ex. « AUT-0003 Rex »). */
  downloadName?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [zoom, setZoom] = useState<AttachedPhoto | null>(null);
  const add = async (files: FileList | null) => {
    if (!files?.length || !onChange) return;
    setBusy(true);
    const out = [...photos];
    for (const f of Array.from(files).slice(0, Math.max(0, max - photos.length))) {
      try {
        out.push({ id: `ph-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`, dataUrl: await compressImage(f, 1280, 0.72), caption: "", at: new Date().toISOString() });
      } catch {
        /* image illisible : ignorée */
      }
    }
    setBusy(false);
    onChange(out);
    if (input.current) input.current.value = "";
  };
  if (readOnly && !photos.length) return null;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium text-gray-700 dark:text-gray-400">{label}</span>
        {!readOnly && photos.length < max && (
          <button type="button" onClick={() => input.current?.click()} disabled={busy} className="rounded-lg border border-dashed border-brand-300 px-2.5 py-1 text-theme-xs font-medium text-brand-700 hover:bg-brand-50 disabled:opacity-50 dark:border-brand-700 dark:text-brand-300">
            {busy ? "Réduction des images…" : "+ Prendre ou ajouter une photo"}
          </button>
        )}
        {photos.length > 1 && <button type="button" onClick={() => downloadPhotosZip(photos, downloadName || label)} className="rounded-lg px-2 py-1 text-theme-xs font-medium text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/5">Tout télécharger (.zip)</button>}
        <input ref={input} type="file" accept="image/*" capture="environment" multiple className="hidden" aria-label={label} onChange={(e) => void add(e.target.files)} />
      </div>
      {hint && !readOnly && <p className="text-theme-xs text-gray-500">{hint}</p>}
      {photos.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {photos.map((ph, i) => (
            <figure key={ph.id} className="w-28">
              <button type="button" onClick={() => setZoom(ph)} className="block">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={ph.dataUrl} alt={ph.caption || `Photo ${i + 1}`} className="size-28 rounded-lg object-cover" />
              </button>
              {readOnly ? (
                <>
                  {ph.caption ? <figcaption className="mt-0.5 text-[11px] text-gray-600 dark:text-gray-400">{ph.caption}</figcaption> : null}
                  <button type="button" onClick={() => downloadPhoto(ph, downloadName || label, i)} className="text-[11px] text-brand-600 hover:underline">Télécharger</button>
                </>
              ) : (
                <>
                  <input aria-label={`Légende de la photo ${i + 1}`} value={ph.caption ?? ""} onChange={(e) => onChange?.(photos.map((x) => (x.id === ph.id ? { ...x, caption: e.target.value } : x)))} placeholder="Légende" className="mt-1 h-7 w-full rounded-md border border-gray-200 px-1.5 text-[11px] dark:border-gray-700 dark:bg-transparent dark:text-white/90" />
                  <span className="flex gap-2">
                    <button type="button" onClick={() => downloadPhoto(ph, downloadName || label, i)} className="text-[11px] text-brand-600 hover:underline">Télécharger</button>
                    <button type="button" onClick={() => onChange?.(photos.filter((x) => x.id !== ph.id))} className="text-[11px] text-error-600 hover:underline">Retirer</button>
                  </span>
                </>
              )}
            </figure>
          ))}
        </div>
      )}
      {zoom && (
        <div role="dialog" aria-modal="true" aria-label="Photo agrandie" onClick={() => setZoom(null)} className="fixed inset-0 z-[100001] flex items-center justify-center bg-black/80 p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={zoom.dataUrl} alt={zoom.caption || "Photo"} className="max-h-[90vh] max-w-full rounded-lg" />
        </div>
      )}
    </div>
  );
}

export { cleanPhotos } from "@/lib/photos";
