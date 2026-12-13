"use client";

import RecordNotFound from "@/components/common/RecordNotFound";
import ComponentCard from "@/components/common/ComponentCard";
import EntityHistory from "@/components/common/EntityHistory";
import InfoGrid from "@/components/common/InfoGrid";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { SelectField } from "@/components/form/Field";
import Tabs from "@/components/ui/tabs/Tabs";
import { useDemo } from "@/context/DemoStoreContext";
import { addDays, daysBetween, formatXOF, formatDate } from "@/lib/format";
import { optionsOf } from "@/lib/labels";
import { toggleAttendance, updateSession } from "@/lib/services/trainingsService";
import { activeParticipants, sessionTotals } from "@/lib/trainings";
import type { TrainingSession } from "@/lib/types";
import { useState } from "react";
import { TrainingBalance, TrainingPayments } from "./TrainingMoney";
import { TrainingMessages, TrainingResources } from "./TrainingOutreach";
import TrainingParticipants from "./TrainingParticipants";
import TrainingRegistration from "./TrainingRegistration";

export default function SessionDetail({ id }: { id: string }) {
  const { db, run, can } = useDemo();
  const [tab, setTab] = useState("participants");
  const s = db.sessions.find((x) => x.id === id);
  if (!s) return <RecordNotFound what="Session" href="/formations" list="formations" />;
  const editable = can("formations", "update");
  const dates = Array.from({ length: Math.max(1, daysBetween(s.startDate, s.endDate) + 1) }, (_, i) => addDays(s.startDate, i));
  const t = sessionTotals(db, s);
  const active = activeParticipants(s);

  return (
    <div className="space-y-4 md:space-y-6">
      <PageBreadcrumb
        pageTitle={s.title}
        subtitle={`${s.code} · ${formatDate(s.startDate)}${s.endDate !== s.startDate ? ` → ${formatDate(s.endDate)}` : ""} · ${s.location}`}
        trail={[{ label: "Formations", href: "/formations" }]}
        actions={
          editable && (
            <div className="w-56">
              <SelectField label="" value={s.status} onChange={(x) => run(updateSession, { id: s.id, patch: { status: x as TrainingSession["status"] } })} options={optionsOf("session")} />
            </div>
          )
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["Inscrits", `${active.length} / ${s.capacity}`, `${t.confirmed} confirmé(s) · ${active.length - t.confirmed} pré-inscrit(s)`],
          ["Ont soldé", `${t.settled} / ${t.count}`, `tarif ${formatXOF(s.price)}`],
          ["Encaissé", formatXOF(t.paid), `sur ${formatXOF(t.expected)} attendus`],
          ["Résultat", formatXOF(t.result), t.costs ? `dépenses ${formatXOF(t.costs)}` : "aucune dépense saisie"],
        ].map(([l, v, sub]) => (
          <div key={l} className="rounded-3xl border border-gray-200/70 bg-white p-4 shadow-cliva dark:border-gray-800 dark:bg-white/3">
            <p className="text-theme-xs text-gray-500">{l}</p>
            <div className="mt-1 text-lg font-semibold tabular-nums text-gray-800 dark:text-white/90">{v}</div>
            <p className="text-theme-xs text-gray-500">{sub}</p>
          </div>
        ))}
      </div>
      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { key: "participants", label: "Participants", count: active.length },
          { key: "inscriptions", label: "Inscriptions en ligne" },
          { key: "payments", label: "Paiements et factures" },
          { key: "resources", label: "Ressources", count: (s.resources ?? []).length },
          { key: "messages", label: "Message groupé" },
          { key: "bilan", label: "Bilan" },
          { key: "presence", label: "Présences" },
          { key: "info", label: "Informations" },
          { key: "history", label: "Historique" },
        ]}
      />

      {tab === "participants" && <TrainingParticipants s={s} />}
      {tab === "inscriptions" && <TrainingRegistration s={s} />}
      {tab === "payments" && <TrainingPayments s={s} />}
      {tab === "resources" && <TrainingResources s={s} />}
      {tab === "messages" && <TrainingMessages s={s} />}
      {tab === "bilan" && <TrainingBalance s={s} />}

      {tab === "presence" && (
        <ComponentCard title="Feuille de présence">
          <div className="custom-scrollbar overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="text-theme-xs text-gray-500">
                  <th className="py-2 text-start">Participant</th>
                  {dates.map((d) => <th key={d} className="px-2 py-2 text-center">{formatDate(d)}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {active.map((x) => (
                  <tr key={x.id}>
                    <td className="py-2">{x.name}</td>
                    {dates.map((d) => (
                      <td key={d} className="px-2 py-2 text-center">
                        <input type="checkbox" checked={!!x.attendance[d]} disabled={!editable} onChange={() => run(toggleAttendance, { sessionId: s.id, participantId: x.id, date: d }, { silent: true })} className="size-4 rounded text-brand-500" aria-label={`Présence ${x.name} ${d}`} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ComponentCard>
      )}

      {tab === "info" && (
        <ComponentCard title="Informations">
          <InfoGrid items={[{ label: "Formation", value: db.trainings.find((x) => x.id === s.trainingId)?.title }, { label: "Modalité", value: s.modality }, { label: "Lieu", value: s.location }, { label: "Intervenants", value: s.trainers.join(", ") }, { label: "Description", value: s.description, wide: true }]} />
        </ComponentCard>
      )}

      {tab === "history" && (
        <ComponentCard title="Historique">
          <EntityHistory items={s.history.map((h) => ({ date: h.date, label: h.action, userId: h.userId }))} auditTargets={[s.code]} />
        </ComponentCard>
      )}
    </div>
  );
}
