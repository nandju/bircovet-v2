"use client";

import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { canOpenPath } from "@/layout/navigation";

/** Lien vers la fiche d'un client (nom cliquable) ; texte simple si ce profil n'ouvre pas les clients. */
export function ClientLink({ id, className }: { id?: string; className?: string }) {
  const { db, can } = useDemo();
  const c = db.clients.find((x) => x.id === id);
  if (!c) return <>—</>;
  if (!canOpenPath(can, "/clients") || c.isWalkIn) return <>{c.name}</>;
  return <Link href={`/clients/${c.id}`} onClick={(e) => e.stopPropagation()} className={className ?? "font-medium text-brand-600 hover:underline dark:text-brand-400"}>{c.name}</Link>;
}

/** Lien vers la fiche d'un patient (animal). */
export function PatientLink({ id, className }: { id?: string; className?: string }) {
  const { db, can } = useDemo();
  const p = db.patients.find((x) => x.id === id);
  if (!p) return <>—</>;
  if (!canOpenPath(can, "/patients")) return <>{p.name}</>;
  return <Link href={`/patients/${p.id}`} onClick={(e) => e.stopPropagation()} className={className ?? "font-medium text-brand-600 hover:underline dark:text-brand-400"}>{p.name}</Link>;
}

/** Boutons « Fiche client », « Fiche patient », « Exploitation » en tête d'un dossier. */
export function RecordLinksBar({ clientId, patientId, farmId }: { clientId?: string; patientId?: string; farmId?: string }) {
  const { db, can } = useDemo();
  const c = db.clients.find((x) => x.id === clientId);
  const p = db.patients.find((x) => x.id === patientId);
  const f = db.farms.find((x) => x.id === farmId);
  const chip = "inline-flex items-center gap-1 rounded-full border border-brand-200 bg-brand-25 px-3 py-1 text-theme-xs font-medium text-brand-700 hover:bg-brand-50 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-300";
  const items = [
    p && canOpenPath(can, "/patients") && <Link key="p" href={`/patients/${p.id}`} className={chip}>Fiche patient : {p.name}</Link>,
    c && !c.isWalkIn && canOpenPath(can, "/clients") && <Link key="c" href={`/clients/${c.id}`} className={chip}>Fiche client : {c.name}</Link>,
    f && canOpenPath(can, "/exploitations") && <Link key="f" href={`/exploitations/${f.id}`} className={chip}>Exploitation : {f.name}</Link>,
  ].filter(Boolean);
  if (!items.length) return null;
  return <div className="mt-2 flex flex-wrap gap-2 print:hidden">{items}</div>;
}
