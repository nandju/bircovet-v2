"use client";

import { waText } from "@/lib/humanText";
import { signed } from "@/lib/messageSignature";

/**
 * Plan de consignes datées : Cliva repère dans les consignes (« pendant 48 h diète hydrique », « 5 jours après… »,
 * « revoir dans 10 jours ») les étapes et leur jour. Le vétérinaire garde celles qu'il veut, corrige le jour ou la durée,
 * en ajoute. À l'enregistrement, chaque étape entre dans le suivi des traitements à domicile ; le plan s'envoie au propriétaire.
 */
import { useDemo } from "@/context/DemoStoreContext";
import { careStepsMessage, parseCareSteps, stepLabel } from "@/lib/careSteps";
import { addDays, formatDate, uid } from "@/lib/format";
import { waNumber } from "@/lib/followup";
import type { CareStep } from "@/lib/types";
import { cn } from "@/utils";
import { useMemo, useState } from "react";
import DecimalInput from "@/components/form/input/DecimalInput";

export default function CareStepsPlanner({ texts, steps, onSteps, date, patientId }: { texts: string[]; steps: CareStep[]; onSteps: (s: CareStep[]) => void; date: string; patientId: string }) {
  const { db } = useDemo();
  const [manual, setManual] = useState({ day: 1, days: 1, text: "" });
  const found = useMemo(() => parseCareSteps(texts.filter(Boolean).join("\n")), [texts]);
  const fresh = found.filter((f) => !steps.some((s) => s.text.toLowerCase() === f.text.toLowerCase()));
  const pet = db.patients.find((p) => p.id === patientId);
  const owner = pet ? db.clients.find((c) => c.id === pet.ownerId) : undefined;
  const msg = steps.length && pet ? careStepsMessage(steps, date || new Date().toISOString(), pet.name, db.settings.clinicName) : "";
  const wa = msg && owner?.phone ? `https://wa.me/${waNumber(owner.phoneCode, owner.phone)}?text=${waText(signed(db, msg))}` : "";
  const upd = (id: string, patch: Partial<CareStep>) => onSteps(steps.map((s) => (s.id === id ? { ...s, ...patch } : s)).sort((a, b) => a.day - b.day));
  const day0 = (date || new Date().toISOString()).slice(0, 10);
  return (
    <div className="rounded-2xl border border-brand-100 bg-brand-25 p-3 dark:border-brand-900 dark:bg-brand-500/5">
      <p className="text-sm font-semibold text-gray-800 dark:text-white/90">Plan de suivi des consignes</p>
      <p className="text-theme-xs text-gray-500">Les étapes datées entrent dans le suivi des traitements à domicile (à cocher jour par jour) et peuvent être envoyées au propriétaire.</p>
      {fresh.length > 0 && (
        <div className="mt-2">
          <p className="text-theme-xs font-medium text-brand-800 dark:text-brand-300">Repéré dans vos consignes :</p>
          <ul className="mt-1 space-y-1">
            {fresh.map((f) => (
              <li key={f.id} className="flex flex-wrap items-center gap-2 text-theme-sm">
                <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-brand-700 dark:bg-gray-900 dark:text-brand-300">{stepLabel(f)}</span>
                <span className="text-gray-700 dark:text-gray-300">{f.text}</span>
                <button type="button" onClick={() => onSteps([...steps, f].sort((a, b) => a.day - b.day))} className="text-theme-xs font-medium text-brand-600 hover:underline">Ajouter au plan</button>
              </li>
            ))}
          </ul>
          {fresh.length > 1 && <button type="button" onClick={() => onSteps([...steps, ...fresh].sort((a, b) => a.day - b.day))} className="mt-1 text-theme-xs font-medium text-brand-600 hover:underline">Tout ajouter</button>}
        </div>
      )}
      {steps.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {steps.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-white p-2 text-theme-sm dark:bg-gray-900">
              <label className="inline-flex items-center gap-1 text-theme-xs text-gray-500">J<DecimalInput min={0} max={365} value={s.day} onChange={(e) => upd(s.id, { day: Math.max(0, Number(e.target.value) || 0) })} aria-label="Jour de l'étape" className="h-7 w-14 rounded-lg border border-gray-300 bg-transparent px-1.5 text-theme-xs dark:border-gray-700" /></label>
              <label className="inline-flex items-center gap-1 text-theme-xs text-gray-500">pendant<DecimalInput min={1} max={60} value={s.days} onChange={(e) => upd(s.id, { days: Math.max(1, Number(e.target.value) || 1) })} aria-label="Durée en jours" className="h-7 w-14 rounded-lg border border-gray-300 bg-transparent px-1.5 text-theme-xs dark:border-gray-700" />j</label>
              <span className={cn("min-w-0 flex-1", s.kind === "controle" && "font-medium")}>{s.text}</span>
              <span className="text-[11px] text-gray-500">{formatDate(addDays(day0, s.day))}</span>
              <button type="button" onClick={() => upd(s.id, { kind: s.kind === "controle" ? "consigne" : "controle" })} className={cn("rounded-full px-2 py-0.5 text-[11px]", s.kind === "controle" ? "bg-warning-50 text-warning-800" : "bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-300")}>{s.kind === "controle" ? "Contrôle" : "Consigne"}</button>
              <button type="button" onClick={() => onSteps(steps.filter((x) => x.id !== s.id))} aria-label={`Retirer ${s.text}`} className="text-theme-xs text-error-600">Retirer</button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <label className="inline-flex items-center gap-1 text-theme-xs text-gray-500">J<DecimalInput min={0} value={manual.day} onChange={(e) => setManual({ ...manual, day: Number(e.target.value) || 0 })} aria-label="Jour de la nouvelle étape" className="h-8 w-14 rounded-lg border border-gray-300 bg-transparent px-1.5 text-theme-xs dark:border-gray-700" /></label>
        <label className="inline-flex items-center gap-1 text-theme-xs text-gray-500">pendant<DecimalInput min={1} value={manual.days} onChange={(e) => setManual({ ...manual, days: Number(e.target.value) || 1 })} aria-label="Durée de la nouvelle étape" className="h-8 w-14 rounded-lg border border-gray-300 bg-transparent px-1.5 text-theme-xs dark:border-gray-700" />j</label>
        <input value={manual.text} onChange={(e) => setManual({ ...manual, text: e.target.value })} placeholder="Ex. Diète hydrique, puis petits repas" aria-label="Nouvelle étape" className="h-8 min-w-48 flex-1 rounded-lg border border-gray-300 bg-transparent px-2 text-theme-sm dark:border-gray-700" />
        <button type="button" disabled={!manual.text.trim()} onClick={() => { onSteps([...steps, { id: uid("cst"), day: manual.day, days: manual.days, text: manual.text.trim(), kind: (/revoir|contr[oô]le/i.test(manual.text) ? "controle" : "consigne") as CareStep["kind"] }].sort((a, b) => a.day - b.day)); setManual({ day: manual.day, days: 1, text: "" }); }} className="rounded-lg border border-brand-300 px-2.5 py-1.5 text-theme-xs font-medium text-brand-700 disabled:opacity-50 dark:border-brand-700 dark:text-brand-300">Ajouter une étape</button>
      </div>
      {msg && (
        <div className="mt-2 flex flex-wrap gap-2">
          {wa && <a href={wa} target="_blank" rel="noreferrer" className="inline-flex items-center rounded-lg bg-[#25D366] px-3 py-1.5 text-theme-xs font-medium text-white">Envoyer le plan par WhatsApp</a>}
          <button type="button" onClick={() => void navigator.clipboard?.writeText(msg)} className="rounded-lg border border-gray-200 px-3 py-1.5 text-theme-xs font-medium text-gray-700 dark:border-gray-700 dark:text-gray-300">Copier le plan</button>
        </div>
      )}
    </div>
  );
}
