"use client";
import {RemovalGate} from "@/components/approvals/RemovalTools";

import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { userName } from "@/lib/calc";
import { formatDate } from "@/lib/format";
import { baseRole } from "@/lib/permissions";
import { deleteExamReport, EXAM_REPORT_KINDS, validateExamReport } from "@/lib/services/examReportService";
import type { ExamReport, Patient } from "@/lib/types";
import { useState } from "react";
import ClientReportModal from "./ClientReportModal";
import ExamReportModal from "./ExamReportModal";

/** Onglet « Rapports » du dossier : rapports d'examens complémentaires et rapport à remettre au propriétaire. */
export default function PatientReports({ patient }: { patient: Patient }) {
  const { db, run, can, user } = useDemo();
  const [edit, setEdit] = useState<{ report?: ExamReport } | null>(null);
  const [client, setClient] = useState<{ examReportId?: string } | null>(null);
  const list = (db.examReports ?? []).filter((r) => r.patientId === patient.id).sort((a, b) => b.date.localeCompare(a.date));
  const isVet = !!user && ["dg", "vet"].includes(baseRole(user.roleId));
  const mayWrite = can("consultations", "create") && !!user && ["dg", "vet", "assistant"].includes(baseRole(user.roleId));
  return (
    <ComponentCard title="Rapports" desc="Échographie, radiographie, autopsie… avec images commentées, ordonnance, conseils et suivi ; rapport complet à remettre au propriétaire"
      actions={<div className="flex flex-wrap gap-2">{mayWrite && <Button size="xs" variant="accent" onClick={() => setEdit({})}>Nouveau rapport d&apos;examen</Button>}<Button size="xs" variant="outline" onClick={() => setClient({})}>Rapport au propriétaire</Button></div>}>
      <div data-testid="patient-reports">
        {list.length ? (
          <ul className="divide-y divide-gray-100 rounded-2xl border border-gray-200 dark:divide-gray-800 dark:border-gray-800">
            {list.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-3">
                {r.images[0] && (
                  // eslint-disable-next-line @next/next/no-img-element -- vignette locale
                  <img src={r.images[0].dataUrl} alt="" className="size-12 rounded-lg object-cover" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-gray-900 dark:text-white">{r.code} · {r.title || EXAM_REPORT_KINDS[r.kind]}</span>
                  <span className="block text-theme-xs text-gray-500">{formatDate(r.date.slice(0, 10))} · {userName(db, r.vetId)}{r.images.length ? ` · ${r.images.length} image(s)` : ""}{r.orderId ? " · ordonnance liée" : ""}{r.consultationId ? <> · <Link href={`/consultations/${r.consultationId}`} className="text-brand-600 hover:underline">consultation</Link></> : null}</span>
                  {r.conclusion && <span className="line-clamp-1 block text-theme-xs text-gray-600 dark:text-gray-400">{r.conclusion}</span>}
                </span>
                <span className={r.status === "valide" ? "rounded-full bg-success-50 px-2 py-0.5 text-theme-xs text-success-700" : "rounded-full bg-warning-50 px-2 py-0.5 text-theme-xs text-warning-700"}>{r.status === "valide" ? "Validé" : "Brouillon"}</span>
                <span className="flex flex-wrap gap-1.5">
                  <Button size="xs" variant="outline" onClick={() => setClient({ examReportId: r.id })}>Imprimer / PDF</Button>
                  {(r.status === "brouillon" || user?.roleId === "dg") && mayWrite && <Button size="xs" variant="ghost" onClick={() => setEdit({ report: r })}>Modifier</Button>}
                  {r.status === "brouillon" && isVet && <Button size="xs" variant="soft" onClick={() => run(validateExamReport, { id: r.id })}>Valider</Button>}
                  <RemovalGate kind="examen" id={r.id}>{(r.status === "brouillon" ? isVet : user?.roleId === "dg") && <Button size="xs" variant="ghost" className="text-error-600" onClick={() => run(deleteExamReport, { id: r.id })}>Supprimer</Button>}</RemovalGate>
                </span>
              </li>
            ))}
          </ul>
        ) : <p className="text-theme-sm text-gray-500">Aucun rapport d&apos;examen. Créez-en un après une échographie, une radiographie ou une autopsie : images commentées, conclusion, ordonnance et conseils, prêts à imprimer.</p>}
      </div>
      <ExamReportModal patient={patient} open={!!edit} report={edit?.report} onClose={() => setEdit(null)} />
      <ClientReportModal patient={patient} open={!!client} examReportId={client?.examReportId} onClose={() => setClient(null)} />
    </ComponentCard>
  );
}
