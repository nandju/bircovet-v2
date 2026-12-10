"use client";

/**
 * Continuité du dossier : relier la consultation à une précédente (même problème) et rappeler ce qui reste
 * de la fois d'avant — médicaments non pris au comptoir, examens en attente, mise en observation, consignes.
 */
import ComponentCard from "@/components/common/ComponentCard";
import { SelectField } from "@/components/form/Field";
import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { formatDate } from "@/lib/format";
import { untakenMeds } from "@/lib/services/crmService";
import type { Consultation, DemoDB } from "@/lib/types";

/** Chaîne des consultations liées, de la plus ancienne à la plus récente (sans boucle). */
export function consultationChain(db: DemoDB, id: string): Consultation[] {
  const byId = new Map(db.consultations.map((c) => [c.id, c]));
  const back: Consultation[] = [];
  const seen = new Set<string>();
  let cur = byId.get(id);
  while (cur && !seen.has(cur.id)) {
    seen.add(cur.id);
    back.unshift(cur);
    cur = cur.followsId ? byId.get(cur.followsId) : undefined;
  }
  // Suites : consultations qui suivent la dernière.
  let last = byId.get(id);
  while (last) {
    const next = db.consultations.filter((c) => c.followsId === last!.id && !seen.has(c.id)).sort((a, b) => a.date.localeCompare(b.date))[0];
    if (!next) break;
    seen.add(next.id);
    back.push(next);
    last = next;
  }
  return back;
}

export default function ContinuityCard({ patientId, date, followsId, selfId, onFollows }: { patientId: string; date: string; followsId?: string; selfId?: string; onFollows: (id: string | undefined) => void }) {
  const { db } = useDemo();
  if (!patientId) return null;
  const previous = db.consultations
    .filter((c) => c.patientId === patientId && c.id !== selfId && c.date.slice(0, 10) <= (date || "9999").slice(0, 10))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 12);
  const prev = followsId ? db.consultations.find((c) => c.id === followsId) : undefined;
  const untaken = untakenMeds(db, { patientId });
  const pendingExams = prev?.examRequests?.filter((e) => e.status === "demande") ?? [];
  if (!previous.length && !untaken.length) return null;
  return (
    <ComponentCard title="Suite d'une consultation précédente ?" desc="Même problème : reliez-la pour suivre l'évolution d'une visite à l'autre" collapsible={prev || untaken.length ? "open" : "closed"} foldKey="cons-continuite" summary={prev ? `Suite de ${prev.code} — ${prev.reason}` : "Nouvelle affaire"}>
      {previous.length > 0 && (
        <SelectField
          label="Suite de"
          value={followsId ?? ""}
          onChange={(x) => onFollows(x || undefined)}
          options={previous.map((c) => ({ value: c.id, label: `${formatDate(c.date)} · ${c.code} · ${c.reason}${c.diagnosis ? ` (${c.diagnosis})` : ""}` }))}
          allowEmpty
          placeholder="Non : nouveau problème"
        />
      )}
      {prev && (
        <div className="space-y-1 rounded-xl bg-gray-50 p-3 text-theme-sm dark:bg-white/5">
          <p className="font-medium text-gray-800 dark:text-white/90">
            La dernière fois ({formatDate(prev.date)}) : {prev.reason}
            <Link href={`/consultations/${prev.id}`} className="ms-2 text-theme-xs font-medium text-brand-600 hover:underline">Ouvrir</Link>
          </p>
          {prev.diagnosis && <p className="text-gray-600 dark:text-gray-400">Diagnostic : {prev.diagnosis}</p>}
          {prev.carePlan && <p className="text-gray-600 dark:text-gray-400">Plan de soins : {prev.carePlan}</p>}
          {prev.watchNote && <p className="text-gray-600 dark:text-gray-400">Mise en observation : {prev.watchNote}</p>}
          {pendingExams.length > 0 && <p className="text-warning-700 dark:text-warning-400">Examens sans résultat : {pendingExams.map((e) => e.label).join(", ")}</p>}
          {db.prescriptions.some((r) => r.consultationId === prev.id) && (
            <p className="text-gray-600 dark:text-gray-400">Ordonnance : {db.prescriptions.filter((r) => r.consultationId === prev.id).map((r) => db.products.find((p) => p.id === r.productId)?.name ?? "").join(", ")}</p>
          )}
        </div>
      )}
      {untaken.length > 0 && (
        <p className="rounded-xl border border-warning-200 bg-warning-25 px-3 py-2 text-theme-sm text-warning-800 dark:border-warning-800 dark:bg-warning-500/10 dark:text-warning-300">
          Prescrit mais non pris au comptoir : {untaken.map((u) => `${u.productName} (${formatDate(u.date)})`).join(", ")}. À demander au propriétaire : l&apos;animal a-t-il eu tout son traitement ?
        </p>
      )}
    </ComponentCard>
  );
}

/** Sur le dossier : les consultations liées (avant, après) et le bouton pour ouvrir la suivante. */
export function ConsultationChainCard({ c }: { c: Consultation }) {
  const { db, can } = useDemo();
  const chain = consultationChain(db, c.id);
  const untaken = untakenMeds(db, { patientId: c.patientId }).filter((u) => u.consultationId === c.id);
  if (chain.length < 2 && !untaken.length && !can("consultations", "create")) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-gray-200 bg-white px-4 py-3 text-theme-sm print:hidden dark:border-gray-800 dark:bg-white/3">
      {chain.length > 1 ? (
        <>
          <span className="text-gray-500">Suivi du même problème :</span>
          {chain.map((x, i) => (
            <span key={x.id} className="inline-flex items-center gap-1">
              {i > 0 && <span className="text-gray-400">→</span>}
              {x.id === c.id ? <strong className="text-gray-900 dark:text-white">{formatDate(x.date)}</strong> : <Link href={`/consultations/${x.id}`} className="text-brand-600 hover:underline">{formatDate(x.date)}</Link>}
              <span className="text-theme-xs text-gray-500">({x.reason.slice(0, 40)})</span>
            </span>
          ))}
        </>
      ) : (
        <span className="text-gray-500">Pas encore de visite de suivi liée.</span>
      )}
      {untaken.length > 0 && <span className="rounded-full bg-warning-50 px-2 py-0.5 text-theme-xs font-medium text-warning-800 dark:bg-warning-500/15 dark:text-warning-300">Non pris au comptoir : {untaken.map((u) => u.productName).join(", ")}</span>}
      {can("consultations", "create") && <Link href={`/consultations/nouvelle?suite=${c.id}`} className="ms-auto rounded-lg border border-brand-200 px-3 py-1.5 text-theme-xs font-medium text-brand-700 hover:bg-brand-25 dark:border-brand-800 dark:text-brand-300">Consultation de suivi</Link>}
    </div>
  );
}
