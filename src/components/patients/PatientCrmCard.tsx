"use client";

/** Fiche de l'animal : accords du propriétaire (anniversaire, photo sur les réseaux) et prochain anniversaire. */
import ComponentCard from "@/components/common/ComponentCard";
import { CheckField } from "@/components/form/Field";
import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { activeBirthdayOffer, ageText, nextBirthday } from "@/lib/birthdays";
import { formatDate } from "@/lib/format";
import { setBirthdayConsent } from "@/lib/services/crmService";
import type { Patient } from "@/lib/types";

export default function PatientCrmCard({ patient: p }: { patient: Patient }) {
  const { db, run, can, today } = useDemo();
  const editable = can("patients", "update") || can("relation", "update");
  const next = p.vitalStatus === "vivant" ? nextBirthday(p.birthDate, today, 0) : null;
  const offer = activeBirthdayOffer(db, p.ownerId, today);
  const done = (db.birthdayActions ?? []).filter((a) => a.patientId === p.id && next && a.year === next.year);
  return (
    <ComponentCard collapsible="open" foldKey="patientdetail-accords" title="Anniversaire et accords" summary={p.birthdayWish ? "Anniversaire souhaité" : "Accord non demandé"}>
      {next && <p className="text-sm text-gray-700 dark:text-gray-300">Prochain anniversaire : <strong>{formatDate(next.date)}</strong> ({ageText(next.age)}{next.inDays <= 30 ? `, dans ${next.inDays} j` : ""}){p.birthDateEstimated ? " · date estimée" : ""}</p>}
      <div className="flex flex-col gap-1.5">
        <CheckField label="Souhaiter son anniversaire (accord du propriétaire)" checked={!!p.birthdayWish} disabled={!editable} onChange={(x) => run(setBirthdayConsent, { patientId: p.id, birthdayWish: x })} />
        <CheckField label="Photo publiable sur les réseaux de la clinique" checked={!!p.socialConsent} disabled={!editable} onChange={(x) => run(setBirthdayConsent, { patientId: p.id, socialConsent: x })} />
      </div>
      {done.length > 0 && <p className="text-theme-xs text-gray-500">Déjà fait cette année : {done.map((a) => ({ voeux: "vœux", offre: "offre", publication: "publication", appel: "appel" })[a.kind]).join(", ")}.</p>}
      {offer && offer.patient.id === p.id && <p className="rounded-lg bg-success-50 px-2.5 py-1.5 text-theme-xs text-success-800 dark:bg-success-500/10 dark:text-success-300">Offre anniversaire en cours jusqu&apos;au {formatDate(offer.action.until!)} : {offer.settings.offer || `${offer.settings.discountPct} %`}</p>}
      {can("relation") && <Link href="/relation-client/anniversaires" className="text-theme-xs font-medium text-brand-600 hover:underline">Tous les anniversaires à venir</Link>}
    </ComponentCard>
  );
}
