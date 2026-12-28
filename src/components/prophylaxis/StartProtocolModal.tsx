"use client";

import AppModal from "@/components/common/AppModal";
import { FormGrid, SelectField, TextField } from "@/components/form/Field";
import QuickRegisterModal from "@/components/patients/QuickRegisterModal";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useOptions } from "@/hooks/useOptions";
import { formatDate, formatXOF } from "@/lib/format";
import { startProtocol } from "@/lib/services/prophylaxisService";
import { sortSteps, stepAmount, stepDate, whenLabel } from "@/lib/stagedProtocol";
import { packageLines, patientProfile } from "@/lib/tariffs";
import type { Quote } from "@/lib/types";
import { useState } from "react";

/** Mettre un protocole au dossier de l'animal : les dates se calculent et les rappels se créent. */
export default function StartProtocolModal({ quote, patientId, onClose, onDone }: { quote?: Quote; patientId?: string; onClose: () => void; onDone?: (planId: string) => void }) {
  const { db, run, today } = useDemo();
  const opts = useOptions();
  const models = (db.carePackages ?? []).filter((p) => p.status === "actif" && p.steps?.length);
  const [pkgId, setPkgId] = useState(models.length === 1 ? models[0]!.id : "");
  const known = db.patients.find((x) => x.id === (patientId ?? quote?.patientId));
  const [clientId, setClientId] = useState(quote?.clientId || known?.ownerId || "");
  const [animal, setAnimal] = useState(known?.id ?? "");
  const [start, setStart] = useState(quote?.protocol?.startDate ?? today);
  const [dates, setDates] = useState<Record<string, string>>({});
  const [reg, setReg] = useState(false);
  const pt = db.patients.find((x) => x.id === animal);
  const pkg = models.find((p) => p.id === pkgId);
  const steps = quote?.protocol?.steps ?? pkg?.steps ?? [];
  const lines = quote ? quote.lines : pkg ? packageLines(db, pkg, patientProfile(db, pt)) : [];
  const ready = !!animal && steps.length > 0 && /^\d{4}-\d{2}-\d{2}$/.test(start);
  const go = () => {
    const r = run(startProtocol, { quoteId: quote?.id, packageId: quote ? undefined : pkgId, patientId: animal, startDate: start, dates });
    if (r.ok && r.data) { onClose(); onDone?.(r.data); }
  };
  if (reg) return <QuickRegisterModal isOpen prefill={quote?.prospect && { name: quote.prospect.name === "Client de passage" ? "" : quote.prospect.name, phone: quote.prospect.phone, pet: quote.prospect.animal, species: quote.prospect.species }} submitLabel="Enregistrer" onClose={() => setReg(false)} onDone={(x) => { setClientId(x.clientId); setAnimal(x.patientId); setReg(false); }} />;
  return (
    <AppModal isOpen onClose={onClose} size="lg" title="Mettre au dossier de l'animal" description="Chaque étape aura sa date et son rappel dans l'agenda."
      footer={<><Button size="sm" variant="outline" onClick={onClose}>Annuler</Button><Button size="sm" onClick={go} disabled={!ready}>Créer les dates et les rappels</Button></>}>
      <div className="space-y-4" data-testid="start-protocol">
        <FormGrid cols={2}>
          {!quote && <SelectField label="Protocole" required value={pkgId} onChange={(x) => { setPkgId(x); setDates({}); }} options={models.map((p) => ({ value: p.id, label: p.name }))} />}
          {!patientId && <SelectField label="Client" required value={clientId} onChange={(x) => { setClientId(x); setAnimal(""); }} options={opts.clients} disabled={!!quote?.clientId} />}
          {!patientId && <SelectField label="Animal" required value={animal} onChange={setAnimal} options={opts.patientsOf(clientId)} disabled={!clientId} />}
          <TextField label="Jour 0 (départ)" type="date" value={start} onChange={(x) => { setStart(x); setDates({}); }} />
        </FormGrid>
        {!patientId && !animal && <p className="text-sm text-gray-600 dark:text-gray-400">L&apos;animal n&apos;a pas encore de dossier ? <button type="button" className="font-medium text-brand-600 underline" onClick={() => setReg(true)}>Le créer maintenant</button></p>}
        {!quote && !models.length && <p className="rounded-xl bg-gray-50 p-3 text-sm text-gray-600 dark:bg-white/5 dark:text-gray-400">Aucun protocole. Le directeur les crée dans « Tarifs des actes et forfaits ».</p>}
        {steps.length > 0 && start && (
          <ul className="divide-y divide-gray-100 rounded-2xl border border-gray-200 dark:divide-gray-800 dark:border-gray-800">
            {sortSteps(steps).map((s) => {
              const d = dates[s.id] ?? stepDate(start, s), a = stepAmount(lines, s.id);
              return (
                <li key={s.id} className="flex flex-wrap items-start justify-between gap-3 p-3 text-sm">
                  <span className="min-w-0 flex-1 basis-52"><strong>{whenLabel(s)}</strong> · {s.title}{a ? <span className="text-gray-500"> · {formatXOF(a)}</span> : null}{s.why && <span className="block text-theme-xs text-gray-500">{s.why}</span>}</span>
                  <input type="date" aria-label={`Date : ${s.title}`} value={d} onChange={(e) => e.target.value && setDates({ ...dates, [s.id]: e.target.value })} className="h-10 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700" />
                </li>
              );
            })}
          </ul>
        )}
        {steps.length > 0 && <p className="text-theme-xs text-gray-500">Si une étape est faite en retard, les suivantes se décalent pour garder les délais. Dernière étape prévue : {formatDate(sortSteps(steps).map((s) => dates[s.id] ?? stepDate(start, s)).sort().at(-1)!)}.</p>}
      </div>
    </AppModal>
  );
}
