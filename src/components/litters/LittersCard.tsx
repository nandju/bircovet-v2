"use client";

import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { formatDate } from "@/lib/format";
import { littersOf, puppiesOf } from "@/lib/litter";
import type { Patient } from "@/lib/types";
import { useState } from "react";
import { broodAlive, profileOf } from "@/lib/young";
import LitterModal from "./LitterModal";

/** Sur le dossier d'une femelle : ses portées ; sur le dossier d'un petit : sa portée et sa mère. */
export default function LittersCard({ patient }: { patient: Patient }) {
  const { db, can } = useDemo();
  const [open, setOpen] = useState(false);
  const mine = littersOf(db, patient.id);
  const own = patient.litterId ? (db.litters ?? []).find((l) => l.id === patient.litterId) : undefined;
  const female = patient.sex === "femelle" || patient.sex === "femelle_sterilisee";
  if (!female && !own) return null;
  const prof = profileOf(patient);
  const declare = prof.mode === "lot" ? "Déclarer une couvée" : prof.weightUnit === "kg" ? "Déclarer une naissance" : "Déclarer une portée";
  const exam = [...(patient.youngExams ?? [])].sort((a, b) => b.date.localeCompare(a.date))[0];
  const examLabels = Object.fromEntries(profileOf(patient).exam.map((e) => [e.key, e]));
  return (
    <ComponentCard title={own && !mine.length ? "Portée" : "Portées"} collapsible="open" foldKey="patient-portees" summary={own ? `Portée ${own.code}` : mine.length ? `${mine.length} portée(s)` : "Aucune"}
      actions={female && patient.vitalStatus === "vivant" && can("patients", "create") && <Button size="xs" variant="accent" onClick={() => setOpen(true)}>{declare}</Button>}>
      {own && (
        <p className="mb-2 text-theme-sm">
          Né(e) dans la portée <Link href={`/patients/portees/${own.id}`} className="font-medium text-brand-600 hover:underline">{own.code}</Link> du {formatDate(own.birthDate)}, mère{" "}
          <Link href={`/patients/${own.motherId}`} className="font-medium text-brand-600 hover:underline">{db.patients.find((p) => p.id === own.motherId)?.name ?? "?"}</Link>
          {patient.mark ? ` · marque : ${patient.mark}` : ""}.
        </p>
      )}
      {own && exam && (
        <p className="mb-2 text-theme-xs text-gray-600 dark:text-gray-400" data-testid="young-exam-summary">
          Dernier examen ({formatDate(exam.date.slice(0, 10))}) : {Object.entries(exam.values).map(([k, v]) => `${examLabels[k]?.label ?? k} ${v}${examLabels[k]?.unit ? ` ${examLabels[k]!.unit}` : ""}`).join(" · ")}
        </p>
      )}
      {mine.length > 0 ? (
        <ul className="space-y-1.5 text-theme-sm">
          {mine.map((l) => {
            const n = puppiesOf(db, l.id);
            const alive = l.mode === "lot" ? broodAlive(l.hatched ?? 0, l.records).alive : n.filter((p) => p.vitalStatus === "vivant").length;
            return (
              <li key={l.id}>
                <Link href={`/patients/portees/${l.id}`} className="font-medium text-brand-600 hover:underline">{l.code}</Link> · {l.mode === "lot" ? "éclosion le" : "née le"} {formatDate(l.birthDate)} · {alive} petit(s){l.status === "sevree" ? " · sevrée" : ""}
              </li>
            );
          })}
        </ul>
      ) : female && !own ? <p className="text-theme-sm text-gray-500">{prof.mode === "lot" ? "Aucune couvée suivie. Déclarez-la à l'éclosion : le lot est suivi jour par jour (morts, pesée d'échantillon, eau, aliment, chaleur)." : "Aucune portée suivie. Déclarez-la à la mise bas : chaque petit aura son dossier, sa marque, ses examens et sa courbe de poids."}</p> : null}
      {open && <LitterModal mother={patient} onClose={() => setOpen(false)} />}
    </ComponentCard>
  );
}
