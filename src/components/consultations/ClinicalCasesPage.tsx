"use client";

import ComponentCard from "@/components/common/ComponentCard";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { PrescriptionModal } from "@/components/prescriptions/PrescriptionModals";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useQueryParam } from "@/hooks/useQueryFlag";
import { Link } from "@/i18n/navigation";
import { clientName, productName } from "@/lib/calc";
import { searchClinicalCases, type ClinicalCase } from "@/lib/clinicalCases";
import { formatDate } from "@/lib/format";
import { SPECIES } from "@/lib/labels";
import { rxDrugName } from "@/lib/services/prescriptionsService";
import { useEffect, useMemo, useState } from "react";

const OUTCOME = { deces: "Animal décédé", suivi: "Revu en suivi", sans_suivi: "Pas de suivi enregistré" } as const;

/** Retrouver les cas déjà traités (hygroma, leptospirose, cardiopathie…) et reprendre l'approche thérapeutique. */
export default function ClinicalCasesPage() {
  const { db, can } = useDemo();
  const initial = useQueryParam("q") ?? "";
  const [q, setQ] = useState(initial);
  const [species, setSpecies] = useState("");
  useEffect(() => setQ(initial), [initial]);
  const [reuse, setReuse] = useState<ClinicalCase | null>(null);
  const cases = useMemo(() => searchClinicalCases(db, q, { species: species || undefined }), [db, q, species]);
  const canRx = can("prescriptions", "create");
  return (
    <div className="space-y-4 md:space-y-6">
      <PageBreadcrumb pageTitle="Cas cliniques" subtitle="Ce qui a été fait pour un même problème" trail={[{ label: "Consultations", href: "/consultations" }]} />
      <ComponentCard title="Rechercher un problème">
        <div className="flex flex-wrap items-center gap-2">
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Problème, diagnostic ou signe : hygroma, leptospirose, cardiaque, otite…" aria-label="Rechercher un cas clinique" className="h-11 min-w-64 flex-1 rounded-lg border border-gray-300 bg-transparent px-4 text-sm dark:border-gray-700 dark:text-white/90" />
          <select value={species} onChange={(e) => setSpecies(e.target.value)} aria-label="Espèce" className="h-11 rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white/90">
            <option value="">Toutes espèces</option>
            {SPECIES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <p className="mt-2 text-theme-xs text-gray-500">{q.trim().length < 3 ? "Tapez au moins 3 lettres. Les diagnostics comptent plus que les hypothèses ou le motif." : `${cases.length} cas trouvé(s), les plus proches d'abord. Chaque traitement repris s'adapte à l'animal (poids, état, interactions) : il reste à relire par le vétérinaire.`}</p>
      </ComponentCard>
      <div className="space-y-3">
        {cases.map((k) => {
          const pt = db.patients.find((p) => p.id === k.root.patientId);
          const last = k.episode[k.episode.length - 1];
          const acts = k.episode.flatMap((e) => e.acts.map((a) => a.label));
          const given = k.episode.flatMap((e) => (e.administered ?? []).map((a) => `${productName(db, a.productId)} ${a.qty} (${a.route})`));
          return (
            <article key={k.root.id} className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/[0.03]">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-gray-800 dark:text-white/90">{k.episode.map((e) => e.diagnosis).filter(Boolean).at(-1) || k.root.hypotheses || k.root.reason}</p>
                  <p className="text-theme-sm text-gray-600 dark:text-gray-400">
                    {pt ? <Link href={`/patients/${pt.id}`} className="text-brand-600">{pt.name}</Link> : "—"} · {pt?.species}{pt?.breed ? ` ${pt.breed}` : ""} · {clientName(db, k.root.clientId)} · {formatDate(k.root.date)}{k.episode.length > 1 ? ` → ${formatDate(last.date)} (${k.episode.length} consultations)` : ""}
                  </p>
                  <p className="text-[11px] text-gray-500">Trouvé dans : {k.matchedIn.join(", ")} · {OUTCOME[k.outcome]}{k.hospitalizationIds.length ? " · hospitalisé" : ""}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link href={`/consultations/${k.root.id}`} className="inline-flex items-center rounded-lg border border-gray-200 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300">Ouvrir</Link>
                  {canRx && k.prescriptions.length > 0 && <Button size="sm" onClick={() => setReuse(k)}>Reprendre ce traitement</Button>}
                </div>
              </div>
              <div className="mt-3 grid grid-cols-1 gap-3 text-theme-sm md:grid-cols-2">
                <div>
                  <p className="font-medium text-gray-700 dark:text-gray-300">Traitement prescrit</p>
                  {k.prescriptions.length ? (
                    <ul className="mt-1 list-disc space-y-0.5 ps-5 text-gray-600 dark:text-gray-400">
                      {k.prescriptions.map((r) => <li key={r.id}>{rxDrugName(db, r)} : {[r.dose, r.frequency, r.duration && `pendant ${r.duration}`].filter(Boolean).join(", ")}{r.external ? " (pharmacie)" : ""}</li>)}
                    </ul>
                  ) : <p className="text-gray-500">Aucune ordonnance liée.</p>}
                </div>
                <div>
                  {(acts.length > 0 || given.length > 0) && <p className="font-medium text-gray-700 dark:text-gray-300">Actes et produits administrés</p>}
                  {acts.length > 0 && <p className="text-gray-600 dark:text-gray-400">{[...new Set(acts)].join(" · ")}</p>}
                  {given.length > 0 && <p className="text-gray-600 dark:text-gray-400">{given.join(" · ")}</p>}
                  {k.root.complementaryExams && <p className="mt-1 text-gray-600 dark:text-gray-400"><span className="font-medium">Examens :</span> {k.root.complementaryExams}</p>}
                  {last.observations && last !== k.root && <p className="mt-1 text-gray-600 dark:text-gray-400"><span className="font-medium">Dernier suivi :</span> {last.observations}</p>}
                </div>
              </div>
            </article>
          );
        })}
      </div>
      {reuse && (
        <PrescriptionModal isOpen onClose={() => setReuse(null)} patientId=""
          presetLines={reuse.prescriptions.map((r) => ({ productId: r.productId, molecule: r.molecule, external: r.external, genericOnly: r.genericOnly, form: r.form, route: r.route, quantity: r.quantity, dose: r.dose, frequency: r.frequency, duration: r.duration, instructions: r.instructions }))}
          presetAdvice={reuse.prescriptions[0]?.orderAdvice} />
      )}
    </div>
  );
}
