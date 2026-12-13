"use client";

import { adviceText } from "@/components/advice/AdviceEditor";
import ComponentCard from "@/components/common/ComponentCard";
import { OrderGroupsList } from "@/components/prescriptions/OrdersView";
import { PrescriptionModal } from "@/components/prescriptions/PrescriptionModals";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { waNumber } from "@/lib/followup";
import { greetName, waText } from "@/lib/humanText";
import { clinicSignature } from "@/lib/messageSignature";
import { baseRole } from "@/lib/permissions";
import type { AdviceNote, Litter, Patient } from "@/lib/types";
import { profileOf } from "@/lib/young";
import { cn } from "@/utils";
import ClientReportModal from "@/components/reports/ClientReportModal";
import { useMemo, useState } from "react";

/** Ordonnance groupée au nom de la mère (mère et petits) et conseils de la portée, à imprimer ou envoyer. */
export default function LitterRxAdvice({ litter, mother, animals, young }: { litter: Litter; mother: Patient; animals: number; young: string }) {
  const { db, user, can } = useDemo();
  const prof = profileOf(mother);
  const [open, setOpen] = useState(false);
  const [report, setReport] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const sheets = useMemo(() => {
    const lib = (db.adviceTemplates ?? []).filter((a) => a.active);
    return prof.advice.map((t) => lib.find((a) => a.title.toLowerCase() === t.toLowerCase())).filter((a): a is NonNullable<typeof a> => !!a);
  }, [db.adviceTemplates, prof.advice]);
  const orders = db.prescriptions.filter((p) => p.litterId === litter.id);
  const owner = db.clients.find((c) => c.id === mother.ownerId);
  const phone = owner ? waNumber(owner.phoneCode, owner.phone) : "";
  const chosen: AdviceNote[] = sheets.filter((a) => picked.has(a.id)).map((a) => ({ id: a.id, templateId: a.id, title: a.title, body: a.body }));
  const canRx = !!user && ["dg", "vet"].includes(baseRole(user.roleId)) && can("prescriptions", "create");
  const msg = `Bonjour ${greetName(owner)}, voici nos conseils pour ${mother.name} et ses ${young} :\n\n${adviceText(chosen)}\n\n${clinicSignature(db, user?.name)}`;
  const toggle = (id: string) => setPicked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  return (
    <ComponentCard title={`Ordonnance et conseils de la ${litter.mode === "lot" ? "couvée" : "portée"}`} desc={`Une ordonnance au nom de ${mother.name}, pour elle et ses ${young} ; conseils à joindre ou à envoyer`}>
      <div className="space-y-3" data-testid="litter-rx">
        <div>
          <p className="mb-1.5 text-theme-xs font-medium text-gray-600 dark:text-gray-400">Fiches de conseils pour cette espèce (exemples à relire)</p>
          {sheets.length ? (
            <div className="flex flex-wrap gap-1.5">
              {sheets.map((a) => (
                <label key={a.id} className={cn("inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs", picked.has(a.id) ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300" : "border-gray-300 text-gray-700 dark:text-gray-300")}>
                  <input type="checkbox" className="sr-only" checked={picked.has(a.id)} onChange={() => toggle(a.id)} />
                  {a.title}
                </label>
              ))}
            </div>
          ) : <p className="text-theme-xs text-gray-500">Aucune fiche de la bibliothèque ne correspond encore à cette espèce.</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {canRx && <Button size="sm" variant="accent" onClick={() => setOpen(true)}>Ordonnance de la portée</Button>}
          <Button size="sm" variant="outline" onClick={() => setReport(true)}>Rapport au propriétaire (PDF)</Button>
          {phone && chosen.length > 0 && <a href={`https://wa.me/${phone}?text=${waText(msg)}`} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center rounded-xl border border-gray-300 px-3 text-sm font-medium hover:bg-gray-50 dark:border-gray-700">Envoyer les conseils sur WhatsApp ({chosen.length})</a>}
        </div>
        {chosen.length > 0 && canRx && <p className="text-theme-xs text-gray-500">Les fiches cochées seront jointes à l&apos;ordonnance.</p>}
        <OrderGroupsList rows={orders} emptyText="Aucune ordonnance de portée pour l'instant." />
      </div>
      <ClientReportModal patient={mother} open={report} litterId={litter.id} onClose={() => setReport(false)} />
      <PrescriptionModal isOpen={open} onClose={() => setOpen(false)} patientId={mother.id} presetAdvice={chosen}
        litter={{ id: litter.id, animals, young, note: `Ordonnance pour ${mother.name} et sa ${litter.mode === "lot" ? "couvée" : "portée"} ${litter.code} (${animals} animaux).` }} />
    </ComponentCard>
  );
}
