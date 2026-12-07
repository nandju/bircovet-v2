"use client";

import AppModal from "@/components/common/AppModal";
import { FormGrid, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { apiMode } from "@/lib/api";
import { formatDateTime, isoLocal } from "@/lib/format";
import { apiPayload, buildIcs, describeRecurrence, describeReminder, googleTemplateUrl, occurrences, reminderTimes, validateGcal, type GcalEvent } from "@/lib/gcal";
import { gcalSettingsOf, sendToGcal, sentFor } from "@/lib/services/gcalService";
import type { GcalRecurrence, GcalReminder } from "@/lib/types";
import { downloadText } from "@/utils/export";
import { useState } from "react";
import { RecurrenceEditor, ReminderEditor } from "./ReminderEditor";

/** Aperçu façon Google Agenda : l'événement, ses notifications et ses occurrences. */
export function GooglePreview({ e, reminders, rec }: { e: GcalEvent; reminders: GcalReminder[]; rec?: GcalRecurrence }) {
  const occ = occurrences(e.start, rec, 6);
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4 text-sm text-gray-800 shadow-theme-xs dark:border-gray-700 dark:bg-gray-900 dark:text-white/90">
      <p className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-wide text-gray-500"><span className="inline-block size-3 rounded-sm bg-[#4285f4]" />Aperçu dans Google Agenda</p>
      <p className="mt-2 text-base font-semibold">{e.title || "(sans titre)"}</p>
      <p className="text-theme-sm text-gray-600 dark:text-gray-400">{formatDateTime(e.start)} – {e.end.slice(11, 16)}</p>
      <p className="text-theme-sm text-gray-600 dark:text-gray-400">{describeRecurrence(rec)}</p>
      {e.location && <p className="mt-1 text-theme-sm">📍 {e.location}</p>}
      <div className="mt-3">
        <p className="text-theme-xs font-medium text-gray-500">Notifications</p>
        {reminders.length ? (
          <ul className="mt-1 space-y-0.5">
            {reminderTimes(e.start, reminders).map(({ r, at }, i) => (
              <li key={i} className="flex flex-wrap items-baseline gap-x-2 text-theme-sm">
                <span>🔔 {describeReminder(r)}</span>
                <span className="text-theme-xs text-gray-500">→ le {formatDateTime(at)}</span>
              </li>
            ))}
          </ul>
        ) : <p className="text-theme-sm text-gray-500">Aucune</p>}
      </div>
      {rec && (
        <div className="mt-3">
          <p className="text-theme-xs font-medium text-gray-500">Occurrences{rec.count > occ.length ? ` (les ${occ.length} premières sur ${rec.count})` : ""}</p>
          <ul className="mt-1 grid grid-cols-2 gap-x-3 text-theme-xs text-gray-600 dark:text-gray-400">{occ.map((d) => <li key={d}>{formatDateTime(d)}</li>)}</ul>
        </div>
      )}
      {e.description && <p className="mt-3 whitespace-pre-line border-t border-gray-100 pt-2 text-theme-xs text-gray-500 dark:border-gray-800">{e.description}</p>}
    </div>
  );
}

export interface GcalTarget {
  ref: string;
  event: GcalEvent;
  /** Répétition proposée au départ (ex. rappel annuel d'un vaccin). */
  recurrence?: GcalRecurrence;
}

/** Envoyer un événement de Cliva vers Google Agenda, avec ses rappels et sa répétition. */
export default function GcalModal({ target, onClose }: { target: GcalTarget | null; onClose: () => void }) {
  const { db, run, user } = useDemo();
  const [seen, setSeen] = useState<GcalTarget | null>(null);
  const [e, setE] = useState<GcalEvent | null>(null);
  const [rem, setRem] = useState<GcalReminder[]>([]);
  const [rec, setRec] = useState<GcalRecurrence | undefined>();
  const [tech, setTech] = useState<"" | "ics" | "api">("");
  if (target !== seen) {
    setSeen(target);
    if (target) {
      const prev = sentFor(db, target.ref, user?.id);
      setE(target.event);
      setRem(prev?.reminders ?? gcalSettingsOf(db, user?.id).defaults);
      setRec(prev?.recurrence ?? target.recurrence);
      setTech("");
    }
  }
  if (!target || !e) return null;
  const st = gcalSettingsOf(db, user?.id);
  const prev = sentFor(db, target.ref, user?.id);
  const errs = validateGcal(rem, rec);
  const ics = buildIcs(e, rem, rec, target.ref.replace(/[^a-z0-9]/gi, "-"), isoLocal());
  const send = () => {
    if (run(sendToGcal, { ref: target.ref, event: e, reminders: rem, recurrence: rec }).ok) onClose();
  };
  return (
    <AppModal
      isOpen
      onClose={onClose}
      size="xl"
      title="Ajouter à Google Agenda"
      description={prev ? `Déjà envoyé le ${formatDateTime(prev.sentAt)} : un nouvel envoi met l'événement à jour.` : "Choisissez les rappels et la répétition, puis envoyez."}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Fermer</Button>
          <Button onClick={send} disabled={errs.length > 0 || !st.connected}>{prev ? "Mettre à jour dans Google" : "Envoyer à Google Agenda"}</Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-5">
          {!st.connected && (
            <p className="rounded-xl bg-warning-50 px-3 py-2 text-theme-sm text-warning-700 dark:bg-warning-500/10 dark:text-warning-400">
              Votre compte Google n&apos;est pas encore relié. <Link href="/agenda/google" className="font-medium underline">Relier Google Agenda</Link>{apiMode ? "" : " (simulation)"}, ou utilisez le lien direct plus bas.
            </p>
          )}
          <FormGrid>
            <TextField label="Titre dans Google" value={e.title} onChange={(x) => setE({ ...e, title: x })} className="sm:col-span-2" />
            <TextField label="Début" type="datetime-local" value={e.start} onChange={(x) => setE({ ...e, start: x })} />
            <TextField label="Fin" type="datetime-local" value={e.end} onChange={(x) => setE({ ...e, end: x })} />
          </FormGrid>
          <section>
            <h4 className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">Rappels</h4>
            <ReminderEditor value={rem} onChange={setRem} />
          </section>
          <section>
            <h4 className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">Répétition</h4>
            <RecurrenceEditor value={rec} onChange={setRec} />
          </section>
          {errs.length > 0 && <ul className="rounded-xl bg-error-50 px-3 py-2 text-theme-sm text-error-700 dark:bg-error-500/10 dark:text-error-400">{errs.map((x) => <li key={x}>{x}</li>)}</ul>}
          <section className="rounded-2xl border border-gray-200 p-3 dark:border-gray-700">
            <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300">Autres façons de l&apos;ajouter</h4>
            <div className="mt-2 flex flex-wrap gap-2">
              <a href={googleTemplateUrl(e, rec)} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center rounded-lg border border-gray-300 px-3 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300">Ouvrir dans Google Agenda ↗</a>
              <Button size="sm" variant="outline" onClick={() => setTech(tech === "ics" ? "" : "ics")}>Fichier .ics (avec rappels)</Button>
              <Button size="sm" variant="ghost" onClick={() => setTech(tech === "api" ? "" : "api")}>Ce que Cliva envoie à Google</Button>
            </div>
            <p className="mt-2 text-[11px] text-gray-500">Le lien direct marche sans compte relié, mais Google y applique vos notifications par défaut : les rappels choisis ici n&apos;y passent pas. Le fichier .ics garde rappels et répétition (Apple Calendrier, Outlook ; Google peut ignorer ses rappels à l&apos;import).</p>
            {tech === "ics" && (
              <div className="mt-2">
                <textarea readOnly aria-label="Contenu du fichier .ics" className="h-40 w-full rounded-lg border border-gray-300 bg-gray-50 p-2 font-mono text-[11px] dark:border-gray-700 dark:bg-white/5" value={ics} onFocus={(x) => x.currentTarget.select()} />
                <div className="mt-1 flex gap-2">
                  <Button size="xs" variant="outline" onClick={() => downloadText("rendez-vous-cliva.ics", ics, "text/calendar")}>Télécharger</Button>
                  <Button size="xs" variant="ghost" onClick={() => void navigator.clipboard?.writeText(ics).catch(() => undefined)}>Copier</Button>
                </div>
              </div>
            )}
            {tech === "api" && <pre className="mt-2 max-h-52 overflow-auto rounded-lg bg-gray-900 p-2 text-[11px] text-gray-100">{JSON.stringify(apiPayload(e, rem, rec), null, 2)}</pre>}
          </section>
        </div>
        <GooglePreview e={e} reminders={rem} rec={rec} />
      </div>
    </AppModal>
  );
}
