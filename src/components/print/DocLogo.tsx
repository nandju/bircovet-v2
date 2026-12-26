"use client";

import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { updateSettings } from "@/lib/services/adminService";
import { DEFAULT_BRANDING } from "@/lib/branding";
import { readLogo } from "@/lib/logoFile";
import { useState } from "react";

/** Logo de la clinique, en tête de tous les documents. */
export default function DocLogo({ className = "h-14 w-auto max-w-[40mm] object-contain" }: { className?: string }) {
  const { db } = useDemo();
  const src = db.settings.branding?.logoDataUrl;
  // eslint-disable-next-line @next/next/no-img-element -- logo de la clinique, local
  return src ? <img src={src} alt={`Logo ${db.settings.clinicName}`} className={className} /> : null;
}

/** Ce qui manque à l'en-tête, dit avant d'imprimer (jamais imprimé). Le DG ajoute le logo sur place. */
export function DocIdentityHint({ className = "" }: { className?: string }) {
  const { db, user, run } = useDemo();
  const [error, setError] = useState("");
  const s = db.settings;
  const noLogo = !s.branding?.logoDataUrl;
  const missing = [!s.phone?.trim() && "téléphone", !s.address?.trim() && "adresse", !(s.docTemplate?.ncc || s.docTemplate?.rccm) && "RCCM ou compte contribuable"].filter(Boolean);
  if (!noLogo && !missing.length) return null;
  const dg = user?.roleId === "dg";
  return (
    <div data-testid="doc-identity-hint" className={`flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl bg-warning-50 px-3 py-2 text-theme-sm text-warning-900 print:hidden dark:bg-warning-500/15 dark:text-warning-200 ${className}`}>
      <span className="min-w-0 flex-1">
        {noLogo && "Le logo de la clinique n'est pas encore sur vos documents. "}
        {missing.length > 0 && `À compléter : ${missing.join(", ")}.`}
        {!dg && " Demandez à la direction de compléter les paramètres."}
        {error && <strong className="block text-error-700 dark:text-error-300">{error}</strong>}
      </span>
      {dg && noLogo && (
        <label className="flex min-h-11 cursor-pointer items-center font-semibold underline">
          Ajouter le logo
          <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="sr-only" onChange={async (e) => {
            const r = await readLogo(e.target.files?.[0]);
            setError(r.error ?? "");
            if (r.dataUrl) run(updateSettings, { branding: { ...DEFAULT_BRANDING, ...s.branding, logoDataUrl: r.dataUrl } });
          }} />
        </label>
      )}
      {dg && missing.length > 0 && <Link href="/administration/parametres" className="flex min-h-11 items-center font-semibold underline">Compléter</Link>}
    </div>
  );
}
