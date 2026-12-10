"use client";

import AvatarInitials from "@/components/common/AvatarInitials";
import ComponentCard from "@/components/common/ComponentCard";
import { SelectField, TextAreaField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { Modal } from "@/components/ui/modal";
import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { consultationTeam } from "@/lib/consultationTeam";
import { addDays, formatDate, formatDateTime } from "@/lib/format";
import { roleLabel } from "@/lib/permissions";
import { askAboutConsultation } from "@/lib/services/consultationsService";
import type { Consultation, User } from "@/lib/types";
import { useState } from "react";

function Person({ who, label, note }: { who?: User; label: string; note?: string }) {
  if (!who) return null;
  return (
    <li className="flex items-center gap-3">
      <AvatarInitials name={who.name} size="sm" />
      <span className="min-w-0">
        <span className="block text-theme-xs text-gray-500">{label}</span>
        <span className="block truncate text-sm font-medium text-gray-800 dark:text-white/90">{who.name}</span>
        <span className="block truncate text-[11px] text-gray-500">{roleLabel(who.roleId)}{note ? ` · ${note}` : ""}</span>
      </span>
    </li>
  );
}

/**
 * Équipe du dossier : qui a reçu l'animal (souvent l'assistant), le vétérinaire responsable, la saisie et la validation.
 * « Poser une question » crée une tâche au nom de la personne choisie : on sait à qui s'adresser pour le suivi.
 */
export default function ConsultationTeamCard({ c }: { c: Consultation }) {
  const { db, run, user, today, can } = useDemo();
  const team = consultationTeam(db, c);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState({ to: "", question: "", due: "" });
  const people = [team.seenBy, team.responsible, team.author].filter((u, i, a): u is User => !!u && u.active && u.id !== user?.id && a.findIndex((x) => x?.id === u.id) === i);
  const questions = db.tasks.filter((t) => t.category === "suivi_consultation" && t.patientId === c.patientId && t.title.startsWith(`Question sur ${c.code}`));
  const canAsk = can("consultations", "create") || can("relation", "create") || can("relation", "update");
  const openAsk = () => {
    setQ({ to: people[0]?.id ?? "", question: "", due: addDays(today, 1) });
    setOpen(true);
  };
  const send = () => {
    const r = run(askAboutConsultation, { id: c.id, toUserId: q.to, question: q.question, dueDate: q.due });
    if (r.ok) setOpen(false);
  };

  return (
    <ComponentCard
      title="Équipe du dossier"
      desc={team.delegated ? "Animal reçu par un membre de l'équipe, sous la responsabilité du vétérinaire." : undefined}
      actions={canAsk && people.length > 0 && <Button size="sm" variant="outline" onClick={openAsk}>Poser une question</Button>}
    >
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Person who={team.seenBy} label="Reçu par" note={team.delegated ? "à interroger pour le suivi" : undefined} />
        {team.delegated && <Person who={team.responsible} label="Vétérinaire responsable" />}
        {team.author && team.author.id !== team.seenBy?.id && <Person who={team.author} label="Saisie par" />}
        {team.validator && <Person who={team.validator} label="Validée par" note={c.validatedAt ? formatDate(c.validatedAt) : undefined} />}
        {!team.delegated && !team.validator && c.status !== "valide" && <li className="self-center text-theme-xs text-gray-500">Vétérinaire responsable : la même personne.</li>}
      </ul>
      {questions.length > 0 && (
        <div className="mt-3 border-t border-gray-100 pt-3 dark:border-gray-800">
          <p className="text-theme-xs font-semibold uppercase tracking-wide text-gray-500">Questions sur ce dossier</p>
          <ul className="mt-1.5 space-y-1.5">
            {questions.map((t) => (
              <li key={t.id} className="text-sm">
                <span className="text-gray-800 dark:text-white/90">{t.description.split("\n")[0]}</span>
                <span className="block text-[11px] text-gray-500">
                  {db.users.find((u) => u.id === t.assignedById)?.name ?? "?"} → {db.users.find((u) => u.id === t.assigneeId)?.name ?? "?"} · {formatDateTime(t.history[0]?.date)} · {t.status === "termine" ? `réponse : ${t.result}` : "en attente de réponse"}
                </span>
              </li>
            ))}
          </ul>
          <Link href="/equipe/taches" className="mt-1.5 inline-block text-theme-xs font-medium text-brand-600 hover:underline">Répondre depuis les tâches de l&apos;équipe</Link>
        </div>
      )}
      <Modal isOpen={open} onClose={() => setOpen(false)} className="max-w-lg p-6">
        <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">Question sur {c.code}</h3>
        <p className="mt-1 text-sm text-gray-500">La personne reçoit une tâche à son nom et une notification. Sa réponse s&apos;affiche ici quand elle termine la tâche.</p>
        <div className="mt-4 space-y-3">
          <SelectField label="À" value={q.to} onChange={(to) => setQ({ ...q, to })} options={people.map((u) => ({ value: u.id, label: `${u.name} · ${u.id === team.seenBy?.id ? "a reçu l'animal" : u.id === team.responsible?.id ? "vétérinaire responsable" : "a saisi le dossier"}` }))} />
          <TextAreaField label="Question" value={q.question} onChange={(question) => setQ({ ...q, question })} rows={3} placeholder="Ex. Le chien a-t-il vomi pendant la consultation ? Quelle dose de vermifuge a été donnée ?" />
          <TextField label="Réponse attendue pour le" type="date" value={q.due} onChange={(due) => setQ({ ...q, due })} />
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button size="sm" variant="outline" onClick={() => setOpen(false)}>Annuler</Button>
          <Button size="sm" disabled={!q.to || !q.question.trim()} onClick={send}>Envoyer</Button>
        </div>
      </Modal>
    </ComponentCard>
  );
}
