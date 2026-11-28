"use client";

import AppModal from "@/components/common/AppModal";
import { CheckField, FormGrid, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import GcalModal, { type GcalTarget } from "@/components/gcal/GcalModal";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { AGENDA_ROLES, describeVisibility, EVENT_KIND_LABEL, eventAccess, isInternal, VISIBILITY_LABEL } from "@/lib/agendaEvents";
import { userName } from "@/lib/calc";
import { formatDateTime, isoLocal } from "@/lib/format";
import { roleLabel } from "@/lib/permissions";
import { deleteAgendaEvent, leaveAgendaEvent, saveAgendaEvent, type AgendaEventInput } from "@/lib/services/agendaEventService";
import type { AgendaEvent, AgendaEventKind, AgendaVisibility, RoleId } from "@/lib/types";
import { cn } from "@/utils";
import { useState } from "react";

const blank = (start: string): AgendaEventInput => {
  const s = start || `${isoLocal().slice(0, 13)}:00`;
  const d = new Date(s);
  d.setHours(d.getHours() + 1);
  const end = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  return { kind: "perso", title: "", start: s, end, participantIds: [], visibility: "prive", othersSee: "occupe", blocksAppointments: true };
};

const ACCESS_TXT = { complet: "Voit tout", occupe: "Voit « Occupé »", aucun: "Ne voit rien" } as const;
const ACCESS_CLS = { complet: "text-success-700 dark:text-success-400", occupe: "text-warning-700 dark:text-warning-400", aucun: "text-gray-400" } as const;

/** Créer, modifier ou consulter un événement de l'agenda, et choisir qui le voit. */
export default function AgendaEventModal({ isOpen, onClose, event, defaultStart }: { isOpen: boolean; onClose: () => void; event?: AgendaEvent; defaultStart?: string }) {
  const { db, run, user } = useDemo();
  const [seen, setSeen] = useState<string | null>(null);
  const [f, setF] = useState<AgendaEventInput>(() => blank(defaultStart ?? ""));
  const [gcal, setGcal] = useState<GcalTarget | null>(null);
  const key = isOpen ? `${event?.id ?? "new"}|${defaultStart ?? ""}` : null;
  if (key !== seen) {
    setSeen(key);
    if (key) setF(event ? { ...event, participantIds: [...event.participantIds], roles: event.roles ? [...event.roles] : undefined, userIds: event.userIds ? [...event.userIds] : undefined } : blank(defaultStart ?? ""));
  }
  if (!isOpen) return gcal ? <GcalModal target={gcal} onClose={() => setGcal(null)} /> : null;

  const access = event ? eventAccess(event, user) : "complet";
  const mine = !event || event.ownerId === user?.id;
  const invited = !!event && !!user && event.participantIds.includes(user.id);
  const team = db.users.filter((u) => u.active && isInternal(u) && u.id !== (event?.ownerId ?? user?.id));
  const toggle = <T,>(list: T[] | undefined, v: T) => ((list ?? []).includes(v) ? (list ?? []).filter((x) => x !== v) : [...(list ?? []), v]);
  const preview: AgendaEvent = { id: "x", ownerId: event?.ownerId ?? user?.id ?? "", createdAt: "", ...f, othersSee: f.visibility === "equipe" ? "occupe" : f.othersSee };

  if (access === "occupe") {
    return (
      <AppModal isOpen onClose={onClose} title="Occupé" description={`${userName(db, event!.ownerId)} · ${formatDateTime(event!.start)} → ${event!.end.slice(11, 16)}`} footer={<Button variant="outline" onClick={onClose}>Fermer</Button>}>
        <p className="text-theme-sm text-gray-600 dark:text-gray-400">Ce créneau est réservé dans l&apos;agenda de {userName(db, event!.ownerId)}. Son contenu n&apos;est pas partagé avec vous.</p>
      </AppModal>
    );
  }

  if (!mine) {
    const ev = event!;
    return (
      <AppModal
        isOpen
        onClose={onClose}
        title={ev.title}
        description={`${EVENT_KIND_LABEL[ev.kind]} · par ${userName(db, ev.ownerId)}`}
        footer={
          <>
            {invited && <Button variant="ghost" onClick={() => run(leaveAgendaEvent, { id: ev.id }).ok && onClose()}>Ne plus participer</Button>}
            <Button variant="outline" onClick={() => setGcal({ ref: `evt:${ev.id}`, event: { title: ev.title, start: ev.start, end: ev.end, location: ev.location } })}>Google Agenda</Button>
            <Button variant="outline" onClick={onClose}>Fermer</Button>
          </>
        }
      >
        <dl className="space-y-2 text-theme-sm text-gray-700 dark:text-gray-300">
          <div><dt className="text-theme-xs text-gray-500">Quand</dt><dd>{formatDateTime(ev.start)} → {ev.end.slice(11, 16)}</dd></div>
          {ev.location && <div><dt className="text-theme-xs text-gray-500">Lieu</dt><dd>{ev.location}</dd></div>}
          {ev.notes && <div><dt className="text-theme-xs text-gray-500">Notes</dt><dd className="whitespace-pre-line">{ev.notes}</dd></div>}
          {ev.participantIds.length > 0 && <div><dt className="text-theme-xs text-gray-500">Invités</dt><dd>{ev.participantIds.map((id) => userName(db, id)).join(", ")}</dd></div>}
          <div><dt className="text-theme-xs text-gray-500">Visibilité</dt><dd>{describeVisibility(db, ev, roleLabel)}</dd></div>
        </dl>
        {gcal && <GcalModal target={gcal} onClose={() => setGcal(null)} />}
      </AppModal>
    );
  }

  const save = () => {
    const r = run(saveAgendaEvent, f);
    if (r.ok) onClose();
  };
  return (
    <AppModal
      isOpen
      onClose={onClose}
      size="xl"
      title={event ? "Modifier mon événement" : "Nouvel événement dans mon agenda"}
      description="Réunion, tâche, rappel ou rendez-vous personnel : vous choisissez qui le voit."
      footer={
        <>
          {event && <Button variant="ghost" onClick={() => run(deleteAgendaEvent, { id: event.id }).ok && onClose()}>Supprimer</Button>}
          {event && <Button variant="outline" onClick={() => setGcal({ ref: `evt:${event.id}`, event: { title: f.title, start: f.start, end: f.end, location: f.location } })}>Google Agenda</Button>}
          <Button variant="outline" onClick={onClose}>Annuler</Button>
          <Button onClick={save}>Enregistrer</Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_18rem]">
        <div className="space-y-4">
          <FormGrid>
            <TextField label="Titre" required value={f.title} onChange={(title) => setF({ ...f, title })} className="sm:col-span-2" />
            <SelectField label="Type" value={f.kind} onChange={(k) => setF({ ...f, kind: k as AgendaEventKind })} options={(Object.keys(EVENT_KIND_LABEL) as AgendaEventKind[]).map((k) => ({ value: k, label: EVENT_KIND_LABEL[k] }))} />
            <TextField label="Lieu" value={f.location ?? ""} onChange={(location) => setF({ ...f, location })} />
            <TextField label="Début" type="datetime-local" value={f.start} onChange={(start) => setF({ ...f, start })} />
            <TextField label="Fin" type="datetime-local" value={f.end} onChange={(end) => setF({ ...f, end })} />
          </FormGrid>
          <TextAreaField label="Notes" rows={2} value={f.notes ?? ""} onChange={(notes) => setF({ ...f, notes })} />

          <fieldset>
            <legend className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">Qui voit cet événement ?</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup">
              {(Object.keys(VISIBILITY_LABEL) as AgendaVisibility[]).map((v) => (
                <button key={v} type="button" role="radio" aria-checked={f.visibility === v} onClick={() => setF({ ...f, visibility: v })} className={cn("rounded-xl border px-3 py-2 text-sm transition", f.visibility === v ? "border-brand-500 bg-brand-50 font-medium text-brand-800 dark:bg-brand-500/15 dark:text-brand-200" : "border-gray-200 text-gray-600 hover:border-gray-300 dark:border-gray-700 dark:text-gray-300")}>
                  {VISIBILITY_LABEL[v]}
                </button>
              ))}
            </div>
            {f.visibility === "roles" && (
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
                {AGENDA_ROLES.map((r) => <CheckField key={r} label={roleLabel(r)} checked={(f.roles ?? []).includes(r)} onChange={() => setF({ ...f, roles: toggle<RoleId>(f.roles, r) })} />)}
              </div>
            )}
            {f.visibility === "personnes" && (
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
                {team.map((u) => <CheckField key={u.id} label={u.name} checked={(f.userIds ?? []).includes(u.id)} onChange={() => setF({ ...f, userIds: toggle(f.userIds, u.id) })} />)}
              </div>
            )}
            {f.visibility !== "equipe" && (
              <div className="mt-3 max-w-sm">
                <SelectField label="Ce que voient les autres" value={f.othersSee} onChange={(x) => setF({ ...f, othersSee: x as AgendaEvent["othersSee"] })} options={[{ value: "occupe", label: "Un créneau « Occupé », sans détail" }, { value: "rien", label: "Rien du tout" }]} />
              </div>
            )}
          </fieldset>

          <fieldset>
            <legend className="mb-1 text-sm font-medium text-gray-700 dark:text-gray-300">Inviter des collègues</legend>
            <p className="mb-2 text-[11px] text-gray-500">Les invités voient l&apos;événement en entier et il s&apos;affiche dans leur agenda.</p>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              {team.map((u) => <CheckField key={u.id} label={u.name} checked={f.participantIds.includes(u.id)} onChange={() => setF({ ...f, participantIds: toggle(f.participantIds, u.id) })} />)}
            </div>
          </fieldset>
          <CheckField label="Je ne suis pas disponible pour des rendez-vous pendant ce créneau" hint="L'accueil sera averti s'il place un rendez-vous dessus, sans voir le contenu de l'événement." checked={f.blocksAppointments} onChange={(blocksAppointments) => setF({ ...f, blocksAppointments })} />
        </div>

        <aside className="rounded-2xl border border-gray-200 p-3 dark:border-gray-700">
          <h4 className="text-sm font-medium text-gray-800 dark:text-white/90">Ce que verra chacun</h4>
          <p className="mb-2 text-[11px] text-gray-500">{describeVisibility(db, preview, roleLabel)}</p>
          <ul className="divide-y divide-gray-100 dark:divide-gray-800" aria-label="Aperçu de la visibilité">
            {db.users.filter((u) => u.active && u.roleId !== "editeur").map((u) => {
              const a = u.id === preview.ownerId ? "complet" : eventAccess(preview, u);
              return (
                <li key={u.id} className="flex items-baseline justify-between gap-2 py-1.5 text-theme-xs">
                  <span className="min-w-0 truncate text-gray-700 dark:text-gray-300">{u.name}<span className="block text-[10px] text-gray-400">{roleLabel(u.roleId)}</span></span>
                  <span className={cn("shrink-0 font-medium", ACCESS_CLS[a])}>{u.id === preview.ownerId ? "Vous" : ACCESS_TXT[a]}</span>
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-[10px] text-gray-500">Même la direction ne voit pas le contenu d&apos;un événement privé. Les rendez-vous clients, eux, restent visibles par toute l&apos;équipe.</p>
        </aside>
      </div>
      {gcal && <GcalModal target={gcal} onClose={() => setGcal(null)} />}
    </AppModal>
  );
}
