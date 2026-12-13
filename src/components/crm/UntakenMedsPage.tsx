"use client";

import { greetName } from "@/lib/humanText";
import { waText } from "@/lib/humanText";
import { signed } from "@/lib/messageSignature";

/**
 * Médicaments prescrits mais non pris au comptoir : le client a payé une partie de l'ordonnance seulement.
 * On le relance (WhatsApp), on note s'il l'a pris ailleurs ou abandonné, et le vétérinaire le voit à la consultation suivante.
 */
import ComponentCard from "@/components/common/ComponentCard";
import EmptyState from "@/components/common/EmptyState";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { TextAreaField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { Modal } from "@/components/ui/modal";
import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { formatDate } from "@/lib/format";
import { waNumber } from "@/lib/followup";
import { followUpUntaken, OUTCOME_LABELS, untakenMeds, type UntakenLine } from "@/lib/services/crmService";
import { useMemo, useState } from "react";

export default function UntakenMedsPage() {
  const { db } = useDemo();
  const rows = useMemo(() => untakenMeds(db), [db]);
  const groups = useMemo(() => {
    const m = new Map<string, UntakenLine[]>();
    for (const r of rows) m.set(`${r.clientId}|${r.patientId}`, [...(m.get(`${r.clientId}|${r.patientId}`) ?? []), r]);
    return [...m.values()];
  }, [rows]);
  return (
    <div className="space-y-4 md:space-y-6">
      <PageBreadcrumb pageTitle="Médicaments non pris" subtitle="Prescrits mais pas pris au comptoir : relancer le client, noter la suite" trail={[{ label: "Relation client", href: "/relation-client" }]} />
      {groups.length === 0 ? (
        <EmptyState title="Rien à relancer" description="Quand un client ne prend pas tout ce qui est sur l'ordonnance, l'assistant le décoche au comptoir : la ligne apparaît ici pour le rappel." />
      ) : (
        <ComponentCard title={`À relancer (${groups.length} animal${groups.length > 1 ? "aux" : ""})`}>
          <ul className="divide-y divide-gray-100 dark:divide-gray-800">
            {groups.map((g) => <UntakenGroup key={`${g[0].clientId}-${g[0].patientId}`} lines={g} />)}
          </ul>
        </ComponentCard>
      )}
    </div>
  );
}

/** Un animal et ses médicaments non pris, avec les actions de suivi. Réutilisé sur la fiche du patient. */
export function UntakenGroup({ lines, compact }: { lines: UntakenLine[]; compact?: boolean }) {
  const { db, run, can } = useDemo();
  const [outcome, setOutcome] = useState<keyof typeof OUTCOME_LABELS | null>(null);
  const [note, setNote] = useState("");
  const c = db.clients.find((x) => x.id === lines[0].clientId);
  const p = db.patients.find((x) => x.id === lines[0].patientId);
  const canAct = can("relation", "create") || can("relation", "update") || can("stock", "create") || can("facturation", "create");
  const text = `Bonjour ${greetName(c)}, ici ${db.settings.clinicName}. Pour ${p?.name ?? "votre animal"}, l'ordonnance du ${formatDate(lines[0].date)} prévoyait aussi : ${lines.map((l) => l.productName).join(", ")}. Il est important de suivre tout le traitement. Nous l'avons à la pharmacie ; dites-nous si vous voulez qu'on vous le prépare.`;
  const wa = c?.phone ? `https://wa.me/${waNumber(c.phoneCode, c.phone)}?text=${waText(signed(db, text))}` : "";
  const last = lines.find((l) => l.lastFollowUp)?.lastFollowUp;
  return (
    <li className="py-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          {!compact && (
            <p className="font-medium text-gray-900 dark:text-white">
              {p ? <Link href={`/patients/${p.id}`} className="hover:underline">{p.name}</Link> : "Animal"}
              {c && <> · <Link href={`/clients/${c.id}`} className="font-normal text-gray-600 hover:underline dark:text-gray-400">{c.name}</Link></>}
            </p>
          )}
          <ul className="mt-0.5 space-y-0.5 text-theme-sm text-gray-700 dark:text-gray-300">
            {lines.map((l) => (
              <li key={l.id}>
                <strong>{l.productName}</strong> × {l.remaining} · ordonnance {l.orderCode} du {formatDate(l.date)}
                {l.consultationId && <> · <Link href={`/consultations/${l.consultationId}`} className="text-brand-600 hover:underline">consultation</Link></>}
              </li>
            ))}
          </ul>
          <p className="text-theme-xs text-gray-500">Non pris le {formatDate(lines[0].skippedAt)}{last ? ` · dernier suivi : ${OUTCOME_LABELS[last.outcome as keyof typeof OUTCOME_LABELS].toLowerCase()} le ${formatDate(last.at)}${last.note ? ` (${last.note})` : ""}` : ""}</p>
        </div>
        {canAct && (
          <div className="flex flex-wrap gap-1.5">
            {wa && <a href={wa} target="_blank" rel="noreferrer" onClick={() => run(followUpUntaken, { ids: lines.map((l) => l.id), outcome: "relance" })} className="inline-flex items-center rounded-lg bg-[#25D366] px-3 py-1.5 text-theme-xs font-medium text-white hover:opacity-90">Relancer par WhatsApp</a>}
            <Link href={`/stock/vente?client=${lines[0].clientId}`} className="inline-flex items-center rounded-lg border border-gray-200 px-3 py-1.5 text-theme-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300">Servir au comptoir</Link>
            <Button size="xs" variant="ghost" onClick={() => setOutcome("pris_ailleurs")}>Pris ailleurs</Button>
            <Button size="xs" variant="ghost" onClick={() => setOutcome("abandon")}>Abandonné</Button>
          </div>
        )}
      </div>
      {outcome && (
        <Modal isOpen onClose={() => setOutcome(null)} className="max-w-md p-6">
          <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">{OUTCOME_LABELS[outcome]}</h3>
          <p className="mt-1 text-sm text-gray-500">Le rappel sera clos pour {lines.map((l) => l.productName).join(", ")}.</p>
          <div className="mt-4"><TextAreaField label="Précision (facultatif)" value={note} onChange={setNote} rows={2} placeholder="Ex. acheté à la pharmacie de son quartier ; l'animal va mieux" /></div>
          <div className="mt-5 flex justify-end gap-2">
            <Button size="sm" variant="outline" onClick={() => setOutcome(null)}>Annuler</Button>
            <Button size="sm" onClick={() => { if (run(followUpUntaken, { ids: lines.map((l) => l.id), outcome, note }).ok) { setOutcome(null); setNote(""); } }}>Enregistrer</Button>
          </div>
        </Modal>
      )}
    </li>
  );
}
