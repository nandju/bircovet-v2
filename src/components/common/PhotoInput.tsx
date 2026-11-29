"use client";

import Button from "@/components/ui/button/Button";
import { squarePhoto } from "@/utils/image";
import { useRef, useState } from "react";
import Thumb from "./Thumb";

/**
 * Prendre une photo (appareil photo du téléphone) ou en choisir une, recadrée en carré pour les miniatures.
 */
export default function PhotoInput({ value, onChange, label = "Photo", alt, fallback }: { value?: string; onChange: (dataUrl: string | undefined) => void; label?: string; alt: string; fallback?: React.ReactNode }) {
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const pick = async (f?: File) => {
    setErr("");
    if (!f) return;
    setBusy(true);
    try {
      onChange(await squarePhoto(f));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Image illisible.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-400">{label}</p>
      <div className="flex items-center gap-3">
        <Thumb src={value} alt={alt} size="lg" fallback={fallback} />
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" disabled={busy} onClick={() => camera.current?.click()}>
            Prendre une photo
          </Button>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => gallery.current?.click()}>
            Choisir une image
          </Button>
          {value && (
            <Button size="sm" variant="ghost" onClick={() => onChange(undefined)}>
              Retirer
            </Button>
          )}
        </div>
      </div>
      <input ref={camera} type="file" accept="image/*" capture="environment" className="hidden" aria-label={`${label} : prendre une photo`} onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
      <input ref={gallery} type="file" accept="image/*" className="hidden" aria-label={`${label} : choisir une image`} onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
      {err && <p className="mt-1 text-theme-xs text-error-600">{err}</p>}
    </div>
  );
}
