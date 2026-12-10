"use client";

/** Fiche de l'animal : le dernier mode de vie connu (bains, produits, alimentation, comportement), avec ses photos. */
import ComponentCard from "@/components/common/ComponentCard";
import { Link } from "@/i18n/navigation";
import { formatDate } from "@/lib/format";
import { lifestyleFlags, lifestyleText } from "@/lib/lifestyle";
import type { Patient } from "@/lib/types";

export default function PatientLifestyleCard({ patient: p }: { patient: Patient }) {
  const l = p.lifestyle;
  const lines = lifestyleText(l);
  if (!l || !lines.length) return null;
  const flags = lifestyleFlags(l);
  return (
    <ComponentCard collapsible="open" foldKey="patientdetail-modedevie" title="Mode de vie, alimentation, comportement" summary={lines[0]} desc={`Noté le ${formatDate(l.updatedAt ?? "")}`}>
      <ul className="space-y-1 text-sm text-gray-700 dark:text-gray-300">
        {lines.map((t) => <li key={t}>{t}</li>)}
      </ul>
      {!!l.photos?.length && (
        <div className="flex flex-wrap gap-2">
          {l.photos.map((ph) => (
            <figure key={ph.id} className="w-24">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ph.dataUrl} alt={ph.caption ?? "Photo"} className="h-20 w-24 rounded-lg object-cover" />
              <figcaption className="truncate text-[10px] text-gray-500">{ph.caption}</figcaption>
            </figure>
          ))}
        </div>
      )}
      {flags.length > 0 && <p className="rounded-lg bg-warning-50 px-2.5 py-1.5 text-theme-xs text-warning-800 dark:bg-warning-500/10 dark:text-warning-300">{flags.join(" · ")}</p>}
      {l.consultationId && <Link href={`/consultations/${l.consultationId}`} className="text-theme-xs font-medium text-brand-600 hover:underline">Voir la consultation</Link>}
    </ComponentCard>
  );
}
