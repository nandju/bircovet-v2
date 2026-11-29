"use client";

import AppModal from "@/components/common/AppModal";
import { FormGrid, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useRouter } from "@/i18n/navigation";
import { uid } from "@/lib/format";
import { positionsOf, PROCESS_DOMAINS } from "@/lib/organisation";
import { saveProcess, type ProcessInput } from "@/lib/services/organisationService";
import type { ProcessStep } from "@/lib/types";
import { useState } from "react";

export const EMPTY_PROCESS: ProcessInput = { title: "", scope: "interne", domain: PROCESS_DOMAINS[0], objective: "", trigger: "", steps: [], documents: [], indicators: [], faq: [], keywords: [] };

const inp = "h-10 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";
const lines = (s: string) => s.split("\n");

export default function ProcessEditor({ value, onClose }: { value: ProcessInput | null; onClose: () => void }) {
  const { db, run } = useDemo();
  const router = useRouter();
  const [v, setV] = useState<ProcessInput | null>(value);
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    setV(value ? { ...value, steps: value.steps.length ? value.steps : [{ id: uid("ps"), text: "" }] } : null);
  }
  if (!v) return null;
  const set = (patch: Partial<ProcessInput>) => setV({ ...v, ...patch });
  const pos = positionsOf(db);
  const setStep = (i: number, patch: Partial<ProcessStep>) => set({ steps: v.steps.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= v.steps.length) return;
    const a = [...v.steps];
    [a[i], a[j]] = [a[j], a[i]];
    set({ steps: a });
  };
  const save = () => {
    const r = run(saveProcess, v);
    if (r.ok) {
      onClose();
      if (!v.id && r.data) router.push(`/processus/${r.data}`);
    }
  };
  return (
    <AppModal isOpen onClose={onClose} size="xl" title={v.id ? "Modifier la fiche de process" : "Nouvelle fiche de process"} description="Qui fait quoi, dans quel ordre, avec quel outil. La direction valide la fiche avant qu'elle serve de référence." footer={<><Button variant="outline" onClick={onClose}>Annuler</Button><Button onClick={save}>Enregistrer</Button></>}>
      <div className="space-y-5">
        <FormGrid>
          <TextField label="Titre" required value={v.title} onChange={(x) => set({ title: x })} placeholder="Ex. : Demander un congé" className="sm:col-span-2" />
          <SelectField label="Type" value={v.scope} onChange={(x) => set({ scope: x as ProcessInput["scope"] })} options={[{ value: "interne", label: "Interne (au sein de l'équipe)" }, { value: "externe", label: "Externe (avec clients, fournisseurs, partenaires)" }]} />
          <SelectField label="Domaine" value={v.domain} onChange={(x) => set({ domain: x })} options={PROCESS_DOMAINS.map((d) => ({ value: d, label: d }))} />
          <SelectField label="Responsable du process" value={v.ownerPositionId ?? ""} onChange={(x) => set({ ownerPositionId: x || undefined })} options={pos.map((p) => ({ value: p.id, label: p.title }))} allowEmpty placeholder="Choisir un poste" />
          <TextField label="Déclencheur" value={v.trigger} onChange={(x) => set({ trigger: x })} placeholder="Quand ce process commence-t-il ?" />
          <TextAreaField label="Objectif" rows={2} value={v.objective} onChange={(x) => set({ objective: x })} className="sm:col-span-2" />
        </FormGrid>
        <section>
          <h4 className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">Étapes</h4>
          <ol className="space-y-2">
            {v.steps.map((s, i) => (
              <li key={s.id} className="rounded-xl border border-gray-100 p-2 dark:border-gray-800">
                <div className="flex items-start gap-2">
                  <span className="mt-2 w-5 shrink-0 text-sm font-semibold tabular-nums text-gray-500">{i + 1}.</span>
                  <textarea aria-label={`Étape ${i + 1}`} rows={2} className="w-full rounded-lg border border-gray-300 bg-transparent px-3 py-2 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90" value={s.text} onChange={(e) => setStep(i, { text: e.target.value })} placeholder="Ce qu'il faut faire" />
                </div>
                <div className="mt-2 grid grid-cols-1 gap-2 ps-7 sm:grid-cols-3">
                  <select aria-label="Qui" className={inp} value={s.positionId ?? ""} onChange={(e) => setStep(i, { positionId: e.target.value || undefined })}>
                    <option value="">La personne concernée</option>
                    {pos.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
                  </select>
                  <input aria-label="Quand" className={inp} value={s.delay ?? ""} onChange={(e) => setStep(i, { delay: e.target.value })} placeholder="Quand : sous 48 h…" />
                  <input aria-label="Outil" className={inp} value={s.tool ?? ""} onChange={(e) => setStep(i, { tool: e.target.value })} placeholder="Où dans Cliva / outil" />
                </div>
                <div className="mt-1 flex gap-1 ps-7">
                  <Button size="xs" variant="ghost" onClick={() => move(i, -1)} disabled={i === 0}>Monter</Button>
                  <Button size="xs" variant="ghost" onClick={() => move(i, 1)} disabled={i === v.steps.length - 1}>Descendre</Button>
                  <Button size="xs" variant="ghost" onClick={() => set({ steps: v.steps.filter((_, j) => j !== i) })}>Retirer</Button>
                </div>
              </li>
            ))}
          </ol>
          <Button size="sm" variant="outline" className="mt-2" onClick={() => set({ steps: [...v.steps, { id: uid("ps"), text: "" }] })}>Ajouter une étape</Button>
        </section>
        <FormGrid>
          <TextAreaField label="Documents utilisés (un par ligne)" rows={3} value={v.documents.join("\n")} onChange={(x) => set({ documents: lines(x) })} />
          <TextAreaField label="Indicateurs de suivi (un par ligne)" rows={3} value={v.indicators.join("\n")} onChange={(x) => set({ indicators: lines(x) })} />
        </FormGrid>
        <section>
          <h4 className="mb-1 text-sm font-medium text-gray-700 dark:text-gray-300">Questions fréquentes</h4>
          <p className="mb-2 text-theme-xs text-gray-500">L&apos;assistant répond avec ces réponses quand quelqu&apos;un pose une question proche (« comment… », « qui… », « combien… »).</p>
          <ul className="space-y-2">
            {v.faq.map((f, i) => (
              <li key={i} className="grid grid-cols-1 gap-2 rounded-xl border border-gray-100 p-2 sm:grid-cols-[1fr_1.4fr_auto] dark:border-gray-800">
                <input aria-label="Question" className={inp} value={f.q} onChange={(e) => set({ faq: v.faq.map((x, j) => (j === i ? { ...x, q: e.target.value } : x)) })} placeholder="Question" />
                <input aria-label="Réponse" className={inp} value={f.a} onChange={(e) => set({ faq: v.faq.map((x, j) => (j === i ? { ...x, a: e.target.value } : x)) })} placeholder="Réponse" />
                <Button size="sm" variant="ghost" onClick={() => set({ faq: v.faq.filter((_, j) => j !== i) })}>Retirer</Button>
              </li>
            ))}
          </ul>
          <Button size="sm" variant="outline" className="mt-2" onClick={() => set({ faq: [...v.faq, { q: "", a: "" }] })}>Ajouter une question</Button>
        </section>
        <TextField label="Mots-clés (séparés par des virgules)" value={v.keywords.join(", ")} onChange={(x) => set({ keywords: x.split(",").map((k) => k.trimStart()) })} placeholder="congé, absence, vacances" hint="Aident l'assistant à trouver la fiche." />
      </div>
    </AppModal>
  );
}
