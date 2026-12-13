"use client";

import AddToAgendaButton from "@/components/agenda/AddToAgendaButton";
import ComponentCard from "@/components/common/ComponentCard";
import { useDemo } from "@/context/DemoStoreContext";
import { addDays, formatDate } from "@/lib/format";
import type { Patient } from "@/lib/types";
import { useState } from "react";

const KINDS = ["Toilettage", "Rachat d'aliment", "Contrôle", "Déparasitage", "Vaccin", "Autre"];

/** Programmer un rappel daté pour cet animal (toilettage, rachat d'aliment…) : il apparaît dans l'agenda de l'équipe. */
export default function PatientReminderCard({ patient }: { patient: Patient }) {
  const { db, today } = useDemo();
  const [kind, setKind] = useState(KINDS[0]!);
  const [other, setOther] = useState("");
  const [date, setDate] = useState(addDays(today, 30));
  const title = `${kind === "Autre" ? other.trim() || "Rappel" : kind} : ${patient.name}`;
  const upcoming = (db.agendaEvents ?? []).filter((e) => e.patientId === patient.id && e.start.slice(0, 10) >= today).sort((a, b) => a.start.localeCompare(b.start));
  return (
    <ComponentCard title="Rappels à l'agenda" desc="Toilettage, rachat d'aliment, contrôle : la date s'ajoute à l'agenda de l'équipe" collapsible="open" foldKey="patient-rappels" summary={upcoming.length ? `${upcoming.length} à venir` : "Aucun"}>
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-theme-xs text-gray-600 dark:text-gray-400">
          Quoi
          <select value={kind} onChange={(e) => setKind(e.target.value)} className="mt-1 block h-10 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700 dark:bg-gray-900">
            {KINDS.map((k) => <option key={k}>{k}</option>)}
          </select>
        </label>
        {kind === "Autre" && (
          <label className="text-theme-xs text-gray-600 dark:text-gray-400">
            Précisez
            <input value={other} onChange={(e) => setOther(e.target.value)} className="mt-1 block h-10 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700" />
          </label>
        )}
        <label className="text-theme-xs text-gray-600 dark:text-gray-400">
          Date
          <input type="date" value={date} min={today} onChange={(e) => setDate(e.target.value)} className="mt-1 block h-10 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700" />
        </label>
        <div className="flex gap-1 pb-2 text-theme-xs">
          {[["2 sem.", 14], ["1 mois", 30], ["2 mois", 60], ["3 mois", 91]].map(([l, n]) => (
            <button key={l} type="button" onClick={() => setDate(addDays(today, n as number))} className="rounded-full border border-gray-300 px-2 py-0.5 text-gray-600 dark:border-gray-700">{l}</button>
          ))}
        </div>
        <div className="pb-2"><AddToAgendaButton date={date} title={title} patientId={patient.id} clientId={patient.ownerId} /></div>
      </div>
      {upcoming.length > 0 && (
        <ul className="mt-3 space-y-1 text-theme-sm">
          {upcoming.map((e) => <li key={e.id}><span className="text-gray-500">{formatDate(e.start.slice(0, 10))}</span> · {e.title}</li>)}
        </ul>
      )}
    </ComponentCard>
  );
}
