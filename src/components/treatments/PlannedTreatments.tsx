"use client";

/**
 * Traitements prescrits à domicile, en attente : ils démarrent seuls quand les produits sont remis (vente au comptoir
 * ou délivrance). Si le propriétaire a déjà les produits, « Démarrer » ; s'il ne les prend pas, le rappel « non pris »
 * est visible ici et dans Relation client.
 */
import { TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { Modal } from "@/components/ui/modal";
import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { formatDate } from "@/lib/format";
import { dropPlannedTreatments, startPlannedTreatments } from "@/lib/services/treatmentsService";
import type { TreatmentCourse } from "@/lib/types";
import { useState } from "react";

export default function PlannedTreatments({ list }: { list: TreatmentCourse[] }) {
  const { db, run, today, can } = useDemo();
  const [drop, setDrop] = useState<string[] | null>(null);
  const [why, setWhy] = useState("");
  const [start, setStart] = useState(today);
  const canEdit = can("hospitalisation", "update") || can("consultations", "update") || can("consultations", "create");
  const repeats = list.filter((c) => c.repeatIndex).sort((a, b) => a.startDate.localeCompare(b.startDate));
  const first = list.filter((c) => !c.repeatIndex);
  const groups = [...new Set(first.map((c) => c.planId ?? c.id))].map((k) => first.filter((c) => (c.planId ?? c.id) === k));
  return (
    <div className="space-y-3">
      <p className="text-theme-xs text-gray-500">Prescrits à domicile : le suivi démarre tout seul quand les produits sont remis au comptoir ou délivrés. Si le propriétaire les a déjà, démarrez-le ici.</p>
      <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">Date de début pour « Démarrer » <input type="date" value={start} onChange={(e) => setStart(e.target.value)} className="h-9 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700" /></label>
      {groups.map((g) => {
        const p = db.patients.find((x) => x.id === g[0]!.patientId);
        const cl = db.clients.find((x) => x.id === g[0]!.clientId);
        const cons = g[0]!.consultationId ? db.consultations.find((x) => x.id === g[0]!.consultationId) : undefined;
        return (
          <div key={g[0]!.id} className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-medium text-gray-900 dark:text-white">{p ? <Link href={`/patients/${p.id}`} className="hover:underline">{p.name}</Link> : "Animal"} · {cl?.name ?? ""}</p>
                <p className="text-theme-xs text-gray-500">Prescrit le {formatDate(g[0]!.createdAt)}{cons ? <> · <Link href={`/consultations/${cons.id}`} className="text-brand-600 hover:underline">{cons.code}</Link></> : ""}</p>
              </div>
              {canEdit && (
                <div className="flex gap-1.5">
                  <Button size="xs" onClick={() => run(startPlannedTreatments, { ids: g.map((c) => c.id), startDate: start })}>Démarrer</Button>
                  <Button size="xs" variant="ghost" onClick={() => { setDrop(g.map((c) => c.id)); setWhy(""); }}>Ne pas mettre en place</Button>
                </div>
              )}
            </div>
            <ul className="mt-2 space-y-1 text-theme-sm">
              {g.map((c) => {
                const rx = c.prescriptionId ? db.prescriptions.find((r) => r.id === c.prescriptionId) : undefined;
                const state = rx?.counterSkippedAt ? "non pris au comptoir" : rx?.status === "brouillon" || rx?.status === "a_valider" ? "ordonnance à valider" : "en attente des produits";
                return (
                  <li key={c.id} className="flex flex-wrap justify-between gap-2">
                    <span className="text-gray-800 dark:text-white/90">{c.label} <span className="text-theme-xs text-gray-500">· {c.dose} · {c.slots.join(", ")} · {c.days} j</span></span>
                    <span className={rx?.counterSkippedAt ? "text-theme-xs font-medium text-warning-700" : "text-theme-xs text-gray-500"}>{state}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
      {repeats.length > 0 && (
        <div className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/3">
          <p className="font-medium text-gray-900 dark:text-white">Reprises programmées ({repeats.length})</p>
          <p className="text-theme-xs text-gray-500">Médicaments à refaire plus tard (vermifuge, antiparasitaire…). Rappelées au propriétaire dans Relation client → Rappels.</p>
          <ul className="mt-2 divide-y divide-gray-100 dark:divide-gray-800">
            {repeats.map((c) => {
              const p = db.patients.find((x) => x.id === c.patientId);
              const late = c.startDate < today;
              return (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-theme-sm">
                  <span>
                    <span className={late ? "font-medium text-error-600" : "font-medium text-gray-800 dark:text-white/90"}>{formatDate(c.startDate)}</span> · {p?.name ?? ""} · {c.label} <span className="text-theme-xs text-gray-500">({c.dose})</span>
                    {c.consultationId && <> · <Link href={`/consultations/${c.consultationId}`} className="text-theme-xs text-brand-600 hover:underline">consultation</Link></>}
                  </span>
                  {canEdit && (
                    <span className="flex gap-1.5">
                      <Button size="xs" variant="outline" onClick={() => run(startPlannedTreatments, { ids: [c.id], startDate: c.startDate < today ? today : c.startDate })}>Mettre au suivi</Button>
                      <Button size="xs" variant="ghost" onClick={() => { setDrop([c.id]); setWhy(""); }}>Annuler</Button>
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {drop && (
        <Modal isOpen onClose={() => setDrop(null)} className="max-w-md p-6">
          <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">Ne pas mettre en place</h3>
          <div className="mt-4"><TextField label="Pourquoi" required value={why} onChange={setWhy} placeholder="Ex. le propriétaire refuse, traitement changé" /></div>
          <div className="mt-5 flex justify-end gap-2">
            <Button size="sm" variant="outline" onClick={() => setDrop(null)}>Annuler</Button>
            <Button size="sm" disabled={!why.trim()} onClick={() => { if (run(dropPlannedTreatments, { ids: drop, reason: why }).ok) setDrop(null); }}>Retirer du suivi</Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
