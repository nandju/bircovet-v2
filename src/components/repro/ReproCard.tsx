"use client";

import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { formatDate } from "@/lib/format";
import { caseDates, guideOf, stageOf } from "@/lib/reproCase";
import type { Patient } from "@/lib/types";
import { useState } from "react";
import { StageBadge } from "./parts";
import ReproForm from "./ReproForm";

/** Sur la fiche d'un mâle ou d'une femelle : ses dossiers de reproduction. */
export default function ReproCard({ patient }: { patient: Patient }) {
  const { db, can } = useDemo();
  const [open, setOpen] = useState(false);
  const list = (db.reproCases ?? []).filter((c) => c.femaleId === patient.id || c.maleId === patient.id);
  const fertile = (patient.sex === "femelle" || patient.sex === "male") && patient.vitalStatus === "vivant" && !!guideOf(patient);
  if (!fertile && !list.length) return null;
  const female = patient.sex !== "male" && patient.sex !== "male_castre";
  return (
    <ComponentCard title="Dossiers de reproduction" collapsible="open" foldKey="patient-repro" summary={list.length ? `${list.length} dossier(s)` : "Aucun"}
      actions={fertile && can("patients", "update") && <Button size="xs" variant="accent" onClick={() => setOpen(true)}>Prévoir un accouplement</Button>}>
      {list.length ? (
        <ul className="divide-y divide-gray-100 text-theme-sm dark:divide-gray-800" data-testid="repro-card">
          {list.map((c) => {
            const d = caseDates(db, c), other = female ? db.patients.find((p) => p.id === c.maleId)?.name ?? c.maleName ?? "mâle à choisir" : db.patients.find((p) => p.id === c.femaleId)?.name ?? "?";
            return (
              <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 first:pt-0 last:pb-0">
                <Link href={`/reproduction/${c.id}`} className="font-medium text-brand-600 hover:underline">{c.code}</Link>
                <span>avec {other}</span><StageBadge stage={stageOf(db, c)} />
                {d.birth ? <span className="text-gray-500">Naissance le {formatDate(d.birth)}</span> : d.due && !c.closed ? <span className="text-gray-500">Attendu vers le {formatDate(d.due)}</span> : null}
              </li>
            );
          })}
        </ul>
      ) : <p className="text-theme-sm text-gray-500">Aucun dossier. Prévoyez un accouplement : Cliva prépare le calendrier, suit la mise bas et crée la portée.</p>}
      {open && <ReproForm female={female ? patient.id : undefined} male={female ? undefined : patient.id} onClose={() => setOpen(false)} />}
    </ComponentCard>
  );
}
