"use client";

/**
 * Anniversaires des animaux : à l'approche de la date, une série d'actions de fidélité —
 * vœux par WhatsApp, offre (remise, contrôle offert), publication de la photo si le propriétaire l'a accepté, appel.
 * Seuls les animaux dont le propriétaire a donné son accord apparaissent ; chaque action est tracée.
 */
import { waText } from "@/lib/humanText";
import ComponentCard from "@/components/common/ComponentCard";
import EmptyState from "@/components/common/EmptyState";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import Thumb from "@/components/common/Thumb";
import { speciesEmoji } from "@/components/common/SpeciesIcon";
import { CheckField, FormGrid, NumberField, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { Modal } from "@/components/ui/modal";
import { useDemo } from "@/context/DemoStoreContext";
import { useToast } from "@/context/ToastContext";
import { useOptions } from "@/hooks/useOptions";
import { Link } from "@/i18n/navigation";
import { ageText, birthdayMessage, birthdaySettings, upcomingBirthdays, type UpcomingBirthday } from "@/lib/birthdays";
import { addDays, formatDate } from "@/lib/format";
import { waNumber } from "@/lib/followup";
import { logBirthdayAction, saveBirthdaySettings } from "@/lib/services/crmService";
import type { BirthdaySettings } from "@/lib/types";
import { cn } from "@/utils";
import { useMemo, useState } from "react";

const WINDOWS = [
  { value: "7", label: "7 prochains jours" },
  { value: "14", label: "14 prochains jours" },
  { value: "30", label: "30 prochains jours" },
  { value: "60", label: "2 prochains mois" },
];

export default function BirthdaysPage() {
  const { db, run, today, can, user } = useDemo();
  const toast = useToast();
  const opts = useOptions();
  const s = birthdaySettings(db);
  const [win, setWin] = useState(String(Math.max(7, s.daysBefore)));
  const [showAll, setShowAll] = useState(false);
  const [edit, setEdit] = useState<BirthdaySettings | null>(null);
  const [post, setPost] = useState<UpcomingBirthday | null>(null);
  const [assignee, setAssignee] = useState(user?.id ?? "");
  const list = useMemo(() => upcomingBirthdays(db, today, Number(win), { all: showAll }), [db, today, win, showAll]);
  const optedIn = db.patients.filter((p) => p.birthdayWish && p.vitalStatus === "vivant" && !p.archived).length;
  const canAct = can("relation", "create") || can("relation", "update");
  const thisYear = (db.birthdayActions ?? []).filter((a) => a.at.slice(0, 4) === today.slice(0, 4));

  const wa = (b: UpcomingBirthday) => {
    const c = db.clients.find((x) => x.id === b.patient.ownerId);
    if (!c?.phone) return "";
    const until = addDays(b.date, s.validDays);
    return `https://wa.me/${waNumber(c.phoneCode, c.phone)}?text=${waText(birthdayMessage(db, b, until))}`;
  };
  const caption = (b: UpcomingBirthday) => `🎂 Joyeux anniversaire ${b.patient.name} ! ${ageText(b.age)} aujourd'hui. Merci à sa famille pour sa confiance. — ${db.settings.clinicName}`;
  const photo = (b: UpcomingBirthday) => b.patient.photos?.[0]?.dataUrl ?? b.patient.avatar;

  return (
    <div className="space-y-4 md:space-y-6">
      <PageBreadcrumb
        pageTitle="Anniversaires des animaux"
        subtitle="Vœux, offre et publication à l'approche de la date — seulement si le propriétaire l'a accepté"
        trail={[{ label: "Relation client", href: "/relation-client" }]}
        actions={can("relation", "admin") || user?.roleId === "dg" ? <Button size="sm" variant="outline" onClick={() => setEdit({ ...s })}>Réglages (offre, message)</Button> : undefined}
      />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Animaux avec accord" value={optedIn} />
        <Stat label="Anniversaires à venir" value={list.filter((b) => b.patient.birthdayWish).length} hint={WINDOWS.find((w) => w.value === win)?.label} />
        <Stat label="Vœux envoyés cette année" value={thisYear.filter((a) => a.kind === "voeux").length} />
        <Stat label="Offres données cette année" value={thisYear.filter((a) => a.kind === "offre").length} />
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <SelectField label="Période" value={win} onChange={setWin} options={WINDOWS} className="min-w-48" />
        <div className="pb-2"><CheckField label="Voir aussi les animaux sans accord (pour le demander)" checked={showAll} onChange={setShowAll} /></div>
      </div>
      <p className="rounded-xl bg-gray-50 px-3 py-2 text-theme-xs text-gray-600 dark:bg-white/5 dark:text-gray-400">
        Offre actuelle : <strong>{s.offer || `${s.discountPct} % de remise`}</strong>, valable {s.validDays} jours après l&apos;anniversaire. L&apos;accord se coche sur la fiche de l&apos;animal (« Accords du propriétaire »). Exemple de texte, à adapter dans les réglages.
      </p>

      {list.length === 0 ? (
        <EmptyState title="Aucun anniversaire sur cette période" description={optedIn ? "Élargissez la période pour voir les prochains." : "Cochez « Souhaiter l'anniversaire » sur la fiche des animaux dont le propriétaire est d'accord, avec leur date de naissance."} />
      ) : (
        <ComponentCard title={`À fêter (${list.length})`}>
          <ul className="divide-y divide-gray-100 dark:divide-gray-800">
            {list.map((b) => {
              const c = db.clients.find((x) => x.id === b.patient.ownerId);
              const link = wa(b);
              const when = b.inDays === 0 ? "Aujourd'hui" : b.inDays === 1 ? "Demain" : b.inDays < 0 ? `Il y a ${-b.inDays} j` : `Dans ${b.inDays} j`;
              const step = (kind: "appel") => run(logBirthdayAction, { patientId: b.patient.id, kind });
              return (
                <li key={b.patient.id} className="flex flex-wrap items-center gap-3 py-3">
                  <Thumb src={b.patient.avatar} alt={b.patient.name} size="md" fallback={<span className="text-xl">{speciesEmoji(b.patient.species)}</span>} />
                  <div className="min-w-0 flex-1 basis-56">
                    <p className="font-medium text-gray-900 dark:text-white">
                      <Link href={`/patients/${b.patient.id}`} className="hover:underline">{b.patient.name}</Link>
                      <span className="ms-2 text-theme-xs font-normal text-gray-500">{ageText(b.age)} le {formatDate(b.date)}</span>
                      <span className={cn("ms-2 rounded-full px-2 py-0.5 text-[11px] font-medium", b.inDays <= 0 ? "bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-300" : "bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300")}>{when}</span>
                    </p>
                    <p className="text-theme-xs text-gray-500">
                      {c ? <Link href={`/clients/${c.id}`} className="hover:underline">{c.name}</Link> : "—"} · {c?.phone || "pas de téléphone"}
                      {!b.patient.birthdayWish && <span className="ms-2 text-warning-700 dark:text-warning-400">accord non demandé</span>}
                      {b.patient.birthDateEstimated && <span className="ms-2">· date estimée</span>}
                    </p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {(["voeux", "offre", "publication", "appel"] as const).filter((k) => b.done[k]).map((k) => (
                        <span key={k} className="rounded-full bg-success-50 px-2 py-0.5 text-[11px] font-medium text-success-700 dark:bg-success-500/15 dark:text-success-300">✓ {{ voeux: "Vœux", offre: "Offre", publication: "Publication", appel: "Appel" }[k]}</span>
                      ))}
                    </div>
                  </div>
                  {canAct && b.patient.birthdayWish && (
                    <div className="flex flex-wrap gap-1.5">
                      {link ? (
                        <a href={link} target="_blank" rel="noreferrer" onClick={() => { if (!b.done.voeux) run(logBirthdayAction, { patientId: b.patient.id, kind: "voeux", withOffer: !!(s.offer || s.discountPct) }); }} className="inline-flex items-center rounded-lg bg-[#25D366] px-3 py-1.5 text-theme-xs font-medium text-white hover:opacity-90">
                          Vœux + offre par WhatsApp
                        </a>
                      ) : <span className="text-theme-xs text-gray-500">Ajoutez un téléphone au client</span>}
                      {!b.done.appel && <Button size="xs" variant="outline" onClick={() => step("appel")}>Appel fait</Button>}
                      {s.postPhoto && (b.patient.socialConsent ? (
                        <Button size="xs" variant="soft" onClick={() => setPost(b)}>{b.done.publication ? "Revoir la publication" : "Publier la photo"}</Button>
                      ) : <span className="self-center text-[11px] text-gray-500">Photo : pas d&apos;accord pour les réseaux</span>)}
                    </div>
                  )}
                  {canAct && !b.patient.birthdayWish && <Link href={`/patients/${b.patient.id}`} className="text-theme-xs font-medium text-brand-600 hover:underline">Demander l&apos;accord et cocher sur la fiche</Link>}
                </li>
              );
            })}
          </ul>
        </ComponentCard>
      )}

      {post && (
        <Modal isOpen onClose={() => setPost(null)} className="max-w-md p-6">
          <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">Publier l&apos;anniversaire de {post.patient.name}</h3>
          <p className="mt-1 text-sm text-gray-500">Le propriétaire a accepté la publication. Enregistrez la photo, copiez le texte et publiez depuis le compte de la clinique.</p>
          <div className="mt-4 space-y-3">
            {photo(post) ? (
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo(post)} alt={post.patient.name} className="size-24 rounded-xl object-cover" />
                <a href={photo(post)} download={`${post.patient.name}-anniversaire.jpg`} className="rounded-lg border border-gray-200 px-3 py-1.5 text-theme-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300">Enregistrer la photo</a>
              </div>
            ) : <p className="text-theme-xs text-warning-700">Aucune photo sur la fiche : ajoutez-en une depuis le dossier de l&apos;animal.</p>}
            <TextAreaField label="Texte proposé (exemple, à adapter)" value={caption(post)} onChange={() => {}} rows={3} />
            <Button size="sm" variant="outline" onClick={() => void navigator.clipboard?.writeText(caption(post)).then(() => toast.show("success", "Texte copié."), () => toast.show("error", "Copie impossible : sélectionnez le texte à la main."))}>Copier le texte</Button>
            {!post.done.publication && <SelectField label="Qui publie ?" value={assignee} onChange={setAssignee} options={opts.users} />}
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <Button size="sm" variant="outline" onClick={() => setPost(null)}>Fermer</Button>
            {!post.done.publication && <Button size="sm" onClick={() => { if (run(logBirthdayAction, { patientId: post.patient.id, kind: "publication", assigneeId: assignee }).ok) setPost(null); }}>Créer la tâche de publication</Button>}
          </div>
        </Modal>
      )}

      {edit && (
        <Modal isOpen onClose={() => setEdit(null)} className="max-w-lg p-6">
          <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">Réglages des anniversaires</h3>
          <div className="mt-4 space-y-3">
            <FormGrid>
              <NumberField label="Prévenir" suffix="jours avant" value={edit.daysBefore} onChange={(x) => setEdit({ ...edit, daysBefore: x })} min={0} max={60} />
              <NumberField label="Remise" suffix="%" value={edit.discountPct} onChange={(x) => setEdit({ ...edit, discountPct: x })} min={0} max={50} />
              <TextField label="Offre (en clair)" value={edit.offer} onChange={(x) => setEdit({ ...edit, offer: x })} placeholder="Ex. contrôle de santé offert" className="sm:col-span-2" />
              <NumberField label="Valable" suffix="jours après" value={edit.validDays} onChange={(x) => setEdit({ ...edit, validDays: x })} min={1} max={90} />
            </FormGrid>
            <TextAreaField label="Message de vœux" value={edit.message} onChange={(x) => setEdit({ ...edit, message: x })} rows={4} hint="Repères : {client}, {animal}, {age}, {offre}, {jusquau}, {clinique}" />
            <CheckField label="Proposer la publication de la photo (si le propriétaire l'a accepté)" checked={edit.postPhoto} onChange={(x) => setEdit({ ...edit, postPhoto: x })} />
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <Button size="sm" variant="outline" onClick={() => setEdit(null)}>Annuler</Button>
            <Button size="sm" onClick={() => { if (run(saveBirthdaySettings, edit).ok) setEdit(null); }}>Enregistrer</Button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-3 dark:border-gray-800 dark:bg-white/3">
      <p className="text-theme-xs text-gray-500">{label}</p>
      <p className="text-2xl font-semibold text-gray-900 tabular-nums dark:text-white">{value}</p>
      {hint && <p className="text-[11px] text-gray-400">{hint}</p>}
    </div>
  );
}
