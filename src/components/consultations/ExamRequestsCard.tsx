"use client";

/**
 * Examens complémentaires de la consultation : ce qui a été demandé et les résultats.
 * Un résultat arrivé plus tard (laboratoire, test refait) se saisit ici, même après validation ;
 * il est reporté dans le dossier du patient et le vétérinaire responsable est prévenu.
 */
import ComponentCard from "@/components/common/ComponentCard";
import { TextAreaField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { userName } from "@/lib/calc";
import { formatDateTime } from "@/lib/format";
import { recordExamResult } from "@/lib/services/consultationsService";
import type { Consultation, ExamFile } from "@/lib/types";
import ExamFilesEditor, { ExamFileList } from "./ExamFiles";
import { cn } from "@/utils";
import { useState } from "react";

export default function ExamRequestsCard({ c }: { c: Consultation }) {
  const { db, run, can } = useDemo();
  const [edit, setEdit] = useState<{ id: string; text: string; files: ExamFile[] } | null>(null);
  const list = c.examRequests ?? [];
  if (!list.length) return null;
  const canWrite = can("consultations", "create") || can("consultations", "update");
  const waiting = list.filter((r) => r.status !== "resultat").length;
  return (
    <ComponentCard title="Examens complémentaires" desc={waiting ? `${waiting} résultat(s) attendu(s)` : "Tous les résultats sont saisis"}>
      <ul className="space-y-2">
        {list.map((r) => (
          <li key={r.id} className="rounded-2xl border border-gray-200 p-3 dark:border-gray-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium text-gray-800 dark:text-white/90">{r.label}</p>
              <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", r.status === "resultat" ? "bg-success-50 text-success-700 dark:bg-success-500/10 dark:text-success-300" : "bg-warning-50 text-warning-700 dark:bg-warning-500/10 dark:text-warning-300")}>{r.status === "resultat" ? "Résultat" : "En attente"}</span>
            </div>
            {r.result && <p className="mt-1 text-sm whitespace-pre-wrap text-gray-700 dark:text-gray-300">{r.result}</p>}
            {edit?.id !== r.id && <ExamFileList files={r.files ?? []} />}
            {r.resultAt && <p className="text-[11px] text-gray-500">Saisi le {formatDateTime(r.resultAt)} par {userName(db, r.resultById)} · reporté au dossier du patient</p>}
            {edit?.id === r.id ? (
              <div className="mt-2 space-y-2">
                <TextAreaField label="Résultat" value={edit.text} onChange={(text) => setEdit({ ...edit, text })} rows={3} placeholder="Ex. Test parvovirose positif · Leucocytes 3,2 G/L" />
                <ExamFilesEditor files={edit.files} onChange={(files) => setEdit({ ...edit, files })} />
                <div className="flex justify-end gap-2">
                  <Button size="xs" variant="outline" onClick={() => setEdit(null)}>Annuler</Button>
                  <Button size="xs" disabled={!edit.text.trim() && !edit.files.length} onClick={() => { if (run(recordExamResult, { consultationId: c.id, requestId: r.id, result: edit.text, files: edit.files }).ok) setEdit(null); }}>Enregistrer le résultat</Button>
                </div>
              </div>
            ) : (
              canWrite && (
                <button type="button" onClick={() => setEdit({ id: r.id, text: r.result ?? "", files: r.files ?? [] })} className="mt-1.5 text-theme-xs font-medium text-brand-600 hover:underline dark:text-brand-400 print:hidden">
                  {r.status === "resultat" ? "Corriger le résultat" : "Saisir le résultat"}
                </button>
              )
            )}
          </li>
        ))}
      </ul>
    </ComponentCard>
  );
}
