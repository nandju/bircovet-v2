"use client";

import { useDemo } from "@/context/DemoStoreContext";
import { formatDate } from "@/lib/format";
import { saveAgendaEvent } from "@/lib/services/agendaEventService";
import { cn } from "@/utils";

/**
 * « Ajouter à l'agenda » à côté d'une date : crée un rappel visible de l'équipe, le jour dit à 8 h.
 * Si le rappel existe déjà (même titre, même jour), le bouton l'indique.
 */
export default function AddToAgendaButton({ date, title, notes, patientId, clientId, className }: { date?: string; title: string; notes?: string; patientId?: string; clientId?: string; className?: string }) {
  const { db, run, can } = useDemo();
  if (!date || !/^\d{4}-\d{2}-\d{2}/.test(date) || !can("agenda", "create")) return null;
  const day = date.slice(0, 10);
  const done = (db.agendaEvents ?? []).some((e) => e.kind === "rappel" && e.title === title && e.start.slice(0, 10) === day);
  if (done) return <span className={cn("inline-flex items-center text-theme-xs font-medium text-success-700 dark:text-success-400", className)}>✓ Dans l&apos;agenda le {formatDate(day)}</span>;
  return (
    <button
      type="button"
      data-testid="add-to-agenda"
      onClick={() => run(saveAgendaEvent, { kind: "rappel", title, start: `${day}T08:00`, end: `${day}T08:30`, notes, participantIds: [], visibility: "equipe", othersSee: "occupe", blocksAppointments: false, patientId, clientId })}
      className={cn("inline-flex items-center gap-1 rounded-full border border-brand-200 px-2.5 py-0.5 text-theme-xs font-medium text-brand-700 hover:bg-brand-50 dark:border-brand-500/30 dark:text-brand-300", className)}
    >
      + Agenda ({formatDate(day)})
    </button>
  );
}
