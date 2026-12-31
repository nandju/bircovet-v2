"use client";

import { bySpecies, fitsSpecies, programSpecies } from "@/lib/speciesTag";
import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { PlusIcon } from "@/icons";
import { useState } from "react";
import AssignModal, { type AssignPrefill } from "./AssignModal";
import StartProtocolModal from "./StartProtocolModal";
import PlanDetail from "./PlanDetail";
import PlanList from "./PlanList";

/** Programmes de prophylaxie d'un animal de compagnie (dans l'onglet vaccins du patient). */
export default function PatientProphylaxis({ patientId, species }: { patientId: string; species: string }) {
  const { db, can } = useDemo();
  const [assign, setAssign] = useState<AssignPrefill | null>(null);
  const [proto, setProto] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const plans = (db.prophylaxisPlans ?? []).filter((p) => p.patientId === patientId);
  const model = bySpecies((db.prophylaxisPrograms ?? []).filter((p) => p.active && fitsSpecies(programSpecies(p), species)), programSpecies, species)[0];
  return (
    <div className="mb-4">
      <ComponentCard
        title="Programmes et protocoles"
        desc="Le calendrier des vaccins et déparasitages prévus. Une vaccination notée « faite » s'ajoute au carnet ci-dessous."
        actions={can("patients", "update") && <span className="flex flex-wrap gap-2"><Button size="sm" variant="outline" startIcon={<PlusIcon />} onClick={() => setProto(true)}>Protocole par étapes</Button><Button size="sm" variant="outline" startIcon={<PlusIcon />} onClick={() => setAssign({ patientId, programId: model?.id })}>Appliquer un programme</Button></span>}
      >
        <PlanList plans={plans} onOpen={setOpen} empty="Aucun programme. Appliquez par exemple le modèle chiot ou chaton : les dates des vaccins et déparasitages se calculent seules." />
      </ComponentCard>
      <AssignModal prefill={assign} onClose={() => setAssign(null)} onSaved={setOpen} />
      {proto && <StartProtocolModal patientId={patientId} onClose={() => setProto(false)} onDone={setOpen} />}
      <PlanDetail id={open} onClose={() => setOpen(null)} />
    </div>
  );
}
