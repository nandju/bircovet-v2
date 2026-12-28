"use client";

import { lastVaccines } from "@/lib/preventionStatus";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { CheckField, SelectField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { apiGcalConnect, apiGcalCreateIcalToken, apiGcalRetry, apiGcalRevokeIcalToken, apiGcalStatus, apiMode, type GcalStatus } from "@/lib/api";
import { patientName } from "@/lib/calc";
import { addDays, formatDate, formatDateTime } from "@/lib/format";
import { describeRecurrence, describeReminder, eventFromAppointment, eventFromProphyStep, eventFromVaccineRecall, validateGcal } from "@/lib/gcal";
import { connectGcal, disconnectGcal, gcalSettingsOf, removeFromGcal, saveGcalSettings, sendManyToGcal, sentFor, type SendInput } from "@/lib/services/gcalService";
import type { GcalSettings } from "@/lib/types";
import { cn } from "@/utils";
import { useCallback, useEffect, useMemo, useState } from "react";
import GcalModal, { type GcalTarget } from "./GcalModal";
import { ReminderEditor } from "./ReminderEditor";

const card = "rounded-3xl border border-gray-200/70 bg-white p-4 shadow-cliva sm:p-5 dark:border-gray-800 dark:bg-white/3";

interface Item extends GcalTarget {
  kind: "Rendez-vous" | "Prophylaxie" | "Rappel de vaccin";
}

/** Relier Google Agenda (OAuth en mode connecté, simulation en démo), régler les rappels et suivre les envois. */
export default function GoogleAgendaPage() {
  const { db, run, user, today } = useDemo();
  const st = gcalSettingsOf(db, user?.id);
  const [account, setAccount] = useState("");
  const [calendar, setCalendar] = useState("Agenda principal");
  const [form, setForm] = useState<Omit<GcalSettings, "connected" | "account" | "connectedAt">>(() => ({ calendar: st.calendar, defaults: st.defaults, syncAppointments: st.syncAppointments, syncEvents: st.syncEvents, syncProphylaxis: st.syncProphylaxis, syncVaccines: st.syncVaccines, privacy: st.privacy }));
  const [target, setTarget] = useState<GcalTarget | null>(null);
  const errs = validateGcal(form.defaults);

  // Mode connecté : liaison OAuth et statuts d'envoi lus sur le serveur.
  // Le retour OAuth arrive en ?gcal=ok|erreur (lu côté navigateur uniquement).
  const [oauthResult, setOauthResult] = useState<string | null>(null);
  useEffect(() => {
    setOauthResult(new URLSearchParams(window.location.search).get("gcal"));
  }, []);
  const [live, setLive] = useState<GcalStatus | null>(null);
  const [icalCopied, setIcalCopied] = useState(false);
  const refresh = useCallback(() => {
    if (apiMode) apiGcalStatus().then(setLive).catch(() => {});
  }, []);
  // Relecture après chaque écriture d'état (connexion, réglages, envois) +
  // suivi léger tant qu'il reste des envois en attente.
  useEffect(() => {
    refresh();
  }, [refresh, db.gcal]);
  useEffect(() => {
    if (!live?.events.some((e) => e.status === "pending")) return;
    const t = setTimeout(refresh, 5000);
    return () => clearTimeout(t);
  }, [live, refresh]);
  const statusByRef = useMemo(() => new Map((live?.events ?? []).map((e) => [e.ref, e])), [live]);
  const connected = apiMode ? (live?.connected ?? st.connected) : st.connected;
  const icalUrl = live?.icalToken && typeof window !== "undefined" ? `${window.location.origin}/api/gcal/ical/${live.icalToken}` : null;
  const connectGoogle = async () => {
    const res = await apiGcalConnect().catch(() => null);
    if (res?.url) window.location.href = res.url;
  };

  /** Ce qui peut partir vers Google : mes rendez-vous (14 jours), actions de prophylaxie (30 jours), rappels de vaccins (60 jours). */
  const items = useMemo<Item[]>(() => {
    const out: Item[] = [];
    const in14 = addDays(today, 14);
    for (const a of db.appointments)
      if (a.practitionerId === user?.id && a.start.slice(0, 10) >= today && a.start.slice(0, 10) <= in14 && !["annule", "absent"].includes(a.status))
        out.push({ kind: "Rendez-vous", ref: `rdv:${a.id}`, event: eventFromAppointment(db, a, st.privacy) });
    const in30 = addDays(today, 30);
    for (const p of db.prophylaxisPlans ?? [])
      if (p.status === "en_cours")
        for (const s of p.steps) if (s.status === "a_faire" && s.dueDate >= today && s.dueDate <= in30) out.push({ kind: "Prophylaxie", ref: `prophylaxie:${p.id}:${s.id}`, event: eventFromProphyStep(db, p, s, st.privacy) });
    const in60 = addDays(today, 60);
    for (const pt of db.patients)
      if (!pt.archived && pt.vitalStatus === "vivant")
        for (const v of lastVaccines(pt)) if (v.nextDue && v.nextDue >= today && v.nextDue <= in60) out.push({ kind: "Rappel de vaccin", ref: `vaccin:${pt.id}:${v.id}`, event: eventFromVaccineRecall(db, pt.id, v.name, v.nextDue), recurrence: { freq: "YEARLY", interval: 1, count: 3 } });
    return out.sort((a, b) => a.event.start.localeCompare(b.event.start));
  }, [db, user, today, st.privacy]);

  const enabled = (k: Item["kind"]) => (k === "Rendez-vous" ? st.syncAppointments : k === "Prophylaxie" ? st.syncProphylaxis : st.syncVaccines);
  const pending = items.filter((i) => enabled(i.kind) && !sentFor(db, i.ref, user?.id));
  const sendAll = () => run(sendManyToGcal, { items: pending.map((i): SendInput => ({ ref: i.ref, event: i.event, reminders: st.defaults, recurrence: i.recurrence })) });
  const sent = (db.gcal?.sent ?? []).filter((e) => e.userId === user?.id);
  const test = () => setTarget({ ref: `test:${Date.now()}`, event: { title: "Test Cliva — rappel", start: `${addDays(today, 1)}T10:00`, end: `${addDays(today, 1)}T10:30`, description: "Événement de test envoyé depuis Cliva." } });

  return (
    <div className="space-y-4 md:space-y-6">
      <PageBreadcrumb pageTitle="Google Agenda" subtitle="Envoyer rendez-vous, prophylaxies et rappels de vaccins dans votre Google Agenda, avec vos rappels" trail={[{ label: "Agenda", href: "/agenda" }]} actions={<Button size="sm" onClick={test}>Tester avec un événement</Button>} />

      {!apiMode && (
        <p className="rounded-2xl bg-blue-light-50 px-4 py-3 text-theme-sm text-blue-light-700 dark:bg-blue-light-500/10 dark:text-blue-light-300">
          Démonstration : la liaison est <strong>simulée</strong>, rien n&apos;est envoyé à Google. Vous pouvez tout régler et voir le résultat ; le bouton « Ouvrir dans Google Agenda » de chaque événement, lui, ouvre vraiment Google.
        </p>
      )}
      {apiMode && oauthResult === "ok" && (
        <p className="rounded-2xl bg-success-50 px-4 py-3 text-theme-sm text-success-700 dark:bg-success-500/10 dark:text-success-400">
          Votre compte Google est relié : vos rendez-vous et événements partent désormais vers votre agenda.
        </p>
      )}
      {apiMode && oauthResult === "erreur" && (
        <p className="rounded-2xl bg-error-50 px-4 py-3 text-theme-sm text-error-700 dark:bg-error-500/10 dark:text-error-400">
          La liaison avec Google n&apos;a pas abouti (accès refusé ou délai dépassé). Réessayez ci-dessous.
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className={card}>
          <h2 className="text-base font-semibold text-gray-900 dark:text-white">Compte Google</h2>
          {apiMode && live && !live.configured ? (
            <p className="mt-2 text-theme-sm text-gray-500">La liaison Google Agenda n&apos;est <strong>pas configurée</strong> sur ce serveur (clés OAuth absentes). La gestion des rendez-vous fonctionne normalement ; seule la synchronisation vers Google est inactive.</p>
          ) : connected ? (
            <div className="mt-2 space-y-2 text-theme-sm text-gray-700 dark:text-gray-300">
              <p><span className="me-2 inline-block size-2 rounded-full bg-success-500" />Relié à <strong>{apiMode ? (live?.account ?? st.account) : st.account}</strong> · agenda « {st.calendar} »</p>
              <p className="text-theme-xs text-gray-500">Depuis le {formatDateTime(apiMode ? (live?.connectedAt ?? st.connectedAt) : st.connectedAt)} · {sent.length} événement(s) envoyé(s)</p>
              <Button size="sm" variant="outline" onClick={() => run(disconnectGcal, {})}>Détacher</Button>
            </div>
          ) : apiMode ? (
            <div className="mt-3 space-y-3">
              <p className="text-theme-sm text-gray-600 dark:text-gray-300">Cliva demande l&apos;accès <strong>uniquement à vos événements</strong> (création, modification, annulation). La connexion se fait chez Google ; vos jetons restent chiffrés sur le serveur de la clinique et jamais dans votre navigateur.</p>
              <Button onClick={connectGoogle}>Relier mon compte Google</Button>
            </div>
          ) : (
            <div className="mt-3 space-y-3">
              <TextField label="Adresse du compte Google" type="email" value={account} onChange={setAccount} placeholder="nom@gmail.com" />
              <TextField label="Agenda de destination" value={calendar} onChange={setCalendar} hint="Créez par exemple un agenda « Clinique » dans Google pour séparer le travail." />
              <Button onClick={() => run(connectGcal, { account, calendar })}>Relier Google Agenda (simulation)</Button>
            </div>
          )}
        </section>

        <section className={card}>
          <h2 className="text-base font-semibold text-gray-900 dark:text-white">Rappels par défaut</h2>
          <p className="mb-3 text-theme-xs text-gray-500">Proposés pour chaque événement envoyé ; modifiables au cas par cas.</p>
          <ReminderEditor value={form.defaults} onChange={(d) => setForm({ ...form, defaults: d })} />
          <div className="mt-4 space-y-2">
            <CheckField label="Mes rendez-vous" checked={form.syncAppointments} onChange={(x) => setForm({ ...form, syncAppointments: x })} />
            <CheckField label="Mes événements d'agenda" checked={form.syncEvents ?? true} onChange={(x) => setForm({ ...form, syncEvents: x })} />
            <CheckField label="Actions de prophylaxie des élevages et des animaux" checked={form.syncProphylaxis} onChange={(x) => setForm({ ...form, syncProphylaxis: x })} />
            <CheckField label="Rappels de vaccins des animaux de compagnie" checked={form.syncVaccines} onChange={(x) => setForm({ ...form, syncVaccines: x })} />
          </div>
          <div className="mt-3 max-w-sm">
            <SelectField label="Informations envoyées à Google" value={form.privacy} onChange={(x) => setForm({ ...form, privacy: x as GcalSettings["privacy"] })} options={[{ value: "minimal", label: "Minimum : animal et motif, sans nom du client" }, { value: "detaille", label: "Détaillé : avec le nom du client et les notes" }]} />
          </div>
          {errs.length > 0 && <p className="mt-2 text-theme-sm text-error-600">{errs[0]}</p>}
          <Button className="mt-3" disabled={errs.length > 0} onClick={() => run(saveGcalSettings, form)}>Enregistrer les réglages</Button>
        </section>
      </div>

      {apiMode && live?.configured !== false && (
        <section className={card}>
          <h2 className="text-base font-semibold text-gray-900 dark:text-white">Sans compte Google : abonnement iCal</h2>
          <p className="mt-1 text-theme-xs text-gray-500">
            Un lien privé vers votre agenda Cliva (RDV des 15 derniers jours et des 90 prochains, avec vos rappels par défaut).
            Collez-le dans « S&apos;abonner à un calendrier » de Google, Apple Calendrier ou Outlook — lecture seule, sans aucune connexion.
          </p>
          {icalUrl ? (
            <div className="mt-3 space-y-2">
              <code className="block w-full overflow-x-auto rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-[11px] text-gray-700 dark:border-gray-700 dark:bg-white/5 dark:text-gray-300">{icalUrl}</code>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => { void navigator.clipboard?.writeText(icalUrl); setIcalCopied(true); setTimeout(() => setIcalCopied(false), 2000); }}>{icalCopied ? "Copié ✓" : "Copier le lien"}</Button>
                <Button size="sm" variant="outline" onClick={async () => { await apiGcalCreateIcalToken(); refresh(); }}>Régénérer (révoque l&apos;ancien lien)</Button>
                <Button size="sm" variant="ghost" onClick={async () => { await apiGcalRevokeIcalToken(); refresh(); }}>Révoquer</Button>
              </div>
            </div>
          ) : (
            <Button className="mt-3" size="sm" variant="outline" onClick={async () => { await apiGcalCreateIcalToken(); refresh(); }}>Créer mon lien d&apos;abonnement</Button>
          )}
        </section>
      )}

      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-gray-900 dark:text-white">À envoyer</h2>
            <p className="text-theme-xs text-gray-500">Mes rendez-vous des 14 prochains jours, les prophylaxies des 30 prochains jours et les rappels de vaccins des 60 prochains jours.</p>
          </div>
          <Button size="sm" disabled={!st.connected || !pending.length} onClick={sendAll}>Tout envoyer avec mes rappels ({pending.length})</Button>
        </div>
        <ul className="mt-3 divide-y divide-gray-100 dark:divide-gray-800">
          {items.map((i) => {
            const s = sentFor(db, i.ref, user?.id);
            const g = statusByRef.get(i.ref);
            return (
              <li key={i.ref} className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5", !enabled(i.kind) && "opacity-50")}>
                <span className="w-32 shrink-0 text-theme-xs tabular-nums text-gray-500">{formatDateTime(i.event.start)}</span>
                <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] text-gray-600 dark:bg-white/10 dark:text-gray-300">{i.kind}</span>
                <span className="min-w-0 flex-1 text-sm text-gray-800 dark:text-white/90">{i.event.title}</span>
                {g?.status === "failed" ? (
                  <span className="text-theme-xs text-error-600" title={g.lastError ?? ""}>En échec</span>
                ) : g?.status === "synced" ? (
                  <span className="text-theme-xs text-success-600">Synchronisé{s ? ` · ${s.reminders.length} rappel(s)` : ""}</span>
                ) : s || g?.status === "pending" ? (
                  <span className="text-theme-xs text-warning-600">En attente{s ? ` · ${s.reminders.length} rappel(s)` : ""}</span>
                ) : null}
                <Button size="xs" variant={s || g ? "ghost" : "outline"} onClick={() => setTarget(i)}>{s || g ? "Modifier" : "Ajouter"}</Button>
              </li>
            );
          })}
          {items.length === 0 && <li className="py-6 text-center text-sm text-gray-500">Rien à venir sur ces périodes.</li>}
        </ul>
      </section>

      <section className={card}>
        <h2 className="text-base font-semibold text-gray-900 dark:text-white">Envoyés dans Google Agenda</h2>
        <ul className="mt-3 divide-y divide-gray-100 dark:divide-gray-800">
          {sent.map((e) => {
            const g = statusByRef.get(e.ref);
            return (
              <li key={e.id} className="flex flex-wrap items-start gap-x-3 gap-y-1 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-gray-800 dark:text-white/90">{e.title}</p>
                  <p className="text-theme-xs text-gray-500">{formatDateTime(e.start)} · {describeRecurrence(e.recurrence)} · envoyé le {formatDate(e.sentAt)}{e.updatedAt ? `, mis à jour le ${formatDate(e.updatedAt)}` : ""}</p>
                  <p className="mt-0.5 text-theme-xs text-gray-600 dark:text-gray-400">
                    {e.reminders.length ? e.reminders.map(describeReminder).join(" · ") : "Sans rappel"}
                    {g?.status === "synced" && <span className="ms-2 font-medium text-success-600">Synchronisé</span>}
                    {g?.status === "pending" && <span className="ms-2 font-medium text-warning-600">En attente d&apos;envoi</span>}
                    {g?.status === "failed" && <span className="ms-2 font-medium text-error-600">En échec{g.lastError ? ` — ${g.lastError}` : ""}</span>}
                  </p>
                </div>
                <div className="flex gap-1.5">
                  {g?.status === "failed" && <Button size="xs" variant="outline" onClick={async () => { await apiGcalRetry(); setTimeout(refresh, 1500); }}>Réessayer</Button>}
                  <Button size="xs" variant="outline" onClick={() => setTarget({ ref: e.ref, event: { title: e.title, start: e.start, end: e.end }, recurrence: e.recurrence })}>Modifier</Button>
                  <Button size="xs" variant="ghost" onClick={() => run(removeFromGcal, { id: e.id })}>Retirer</Button>
                </div>
              </li>
            );
          })}
          {sent.length === 0 && <li className="py-6 text-center text-sm text-gray-500">Aucun événement envoyé pour l&apos;instant.</li>}
        </ul>
        <p className="mt-2 text-[11px] text-gray-500">Animaux concernés par les rappels de vaccins : {[...new Set(items.filter((i) => i.kind === "Rappel de vaccin").map((i) => patientName(db, i.ref.split(":")[1])))].join(", ") || "aucun"}.</p>
      </section>

      <GcalModal target={target} onClose={() => setTarget(null)} />
    </div>
  );
}
