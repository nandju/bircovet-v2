"use client";

import AppModal from "@/components/common/AppModal";
import { FormGrid, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { uid } from "@/lib/format";
import { DEPARTMENTS, FREQ_LABEL, positionsOf } from "@/lib/organisation";
import { deletePosition, savePosition, type PositionInput } from "@/lib/services/organisationService";
import type { OrgInteraction, TaskFrequency } from "@/lib/types";
import { useState } from "react";

export const EMPTY_POSITION: PositionInput = { title: "", department: "Clinique", holderIds: [], mission: "", tasks: [], responsibilities: [], skills: [], interactions: [] };

const sel = "h-10 w-full rounded-lg border border-gray-300 bg-transparent px-2 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";
const inp = "h-10 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";
const lines = (s: string) => s.split("\n");

export default function PositionEditor({ value, onClose }: { value: PositionInput | null; onClose: () => void }) {
  const { db, run, user } = useDemo();
  const [v, setV] = useState<PositionInput | null>(value);
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    setV(value);
  }
  if (!v) return null;
  const set = (patch: Partial<PositionInput>) => setV({ ...v, ...patch });
  const others = positionsOf(db).filter((p) => p.id !== v.id);
  const staff = db.users.filter((u) => u.active && u.roleId !== "editeur");
  const setTask = (i: number, patch: Partial<PositionInput["tasks"][number]>) => set({ tasks: v.tasks.map((t, j) => (j === i ? { ...t, ...patch } : t)) });
  const setInter = (i: number, patch: Partial<OrgInteraction>) => set({ interactions: v.interactions.map((t, j) => (j === i ? { ...t, ...patch } : t)) });
  const save = () => {
    if (run(savePosition, v).ok) onClose();
  };
  return (
    <AppModal
      isOpen
      onClose={onClose}
      size="xl"
      title={v.id ? "Modifier le poste" : "Nouveau poste"}
      description="La fiche de poste : rattachement, titulaires, remplaçant, mission, tâches et interactions."
      footer={
        <>
          {v.id && user?.roleId==="dg" && <Button variant="outline" className="me-auto text-error-600" onClick={() => { if (run(deletePosition, { id: v.id! }).ok) onClose(); }}>Supprimer le poste</Button>}
          <Button variant="outline" onClick={onClose}>Annuler</Button>
          <Button onClick={save}>Enregistrer</Button>
        </>
      }
    >
      <div className="space-y-5">
        <FormGrid>
          <TextField label="Intitulé du poste" required value={v.title} onChange={(x) => set({ title: x })} placeholder="Ex. : Assistant technique vétérinaire" />
          <SelectField label="Service" value={v.department} onChange={(x) => set({ department: x })} options={DEPARTMENTS.map((d) => ({ value: d.key, label: d.key }))} />
          <SelectField label="Rattaché à" value={v.parentId ?? ""} onChange={(x) => set({ parentId: x || undefined })} options={others.map((p) => ({ value: p.id, label: p.title }))} allowEmpty placeholder="Aucun (sommet de l'organigramme)" />
          <SelectField label="Remplaçant pendant les congés" value={v.backupId ?? ""} onChange={(x) => set({ backupId: x || undefined })} options={others.map((p) => ({ value: p.id, label: p.title }))} allowEmpty placeholder="Non désigné" />
        </FormGrid>
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">Titulaire(s)</legend>
          <div className="flex flex-wrap gap-2">
            {staff.map((u) => {
              const on = v.holderIds.includes(u.id);
              return (
                <label key={u.id} className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-1.5 text-sm ${on ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300" : "border-gray-200 text-gray-600 dark:border-gray-700 dark:text-gray-300"}`}>
                  <input type="checkbox" className="accent-brand-500" checked={on} onChange={() => set({ holderIds: on ? v.holderIds.filter((x) => x !== u.id) : [...v.holderIds, u.id] })} />
                  {u.name}
                </label>
              );
            })}
          </div>
        </fieldset>
        <TextAreaField label="Mission du poste" rows={2} value={v.mission} onChange={(x) => set({ mission: x })} placeholder="En une ou deux phrases : à quoi sert ce poste." />
        <section>
          <h4 className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">Tâches</h4>
          <ul className="space-y-2">
            {v.tasks.map((t, i) => (
              <li key={t.id} className="flex flex-col gap-2 sm:flex-row">
                <input aria-label={`Tâche ${i + 1}`} className={inp} value={t.text} onChange={(e) => setTask(i, { text: e.target.value })} placeholder="Ex. : clôturer la caisse le soir" />
                <select aria-label="Fréquence" className={`${sel} sm:w-44`} value={t.frequency} onChange={(e) => setTask(i, { frequency: e.target.value as TaskFrequency })}>
                  {(Object.keys(FREQ_LABEL) as TaskFrequency[]).map((f) => <option key={f} value={f}>{FREQ_LABEL[f]}</option>)}
                </select>
                <Button size="sm" variant="ghost" onClick={() => set({ tasks: v.tasks.filter((_, j) => j !== i) })}>Retirer</Button>
              </li>
            ))}
          </ul>
          <Button size="sm" variant="outline" className="mt-2" onClick={() => set({ tasks: [...v.tasks, { id: uid("tk"), text: "", frequency: "quotidien" }] })}>Ajouter une tâche</Button>
        </section>
        <FormGrid>
          <TextAreaField label="Responsabilités (une par ligne)" rows={3} value={v.responsibilities.join("\n")} onChange={(x) => set({ responsibilities: lines(x) })} />
          <TextAreaField label="Compétences attendues (une par ligne)" rows={3} value={v.skills.join("\n")} onChange={(x) => set({ skills: lines(x) })} />
        </FormGrid>
        <section>
          <h4 className="mb-1 text-sm font-medium text-gray-700 dark:text-gray-300">Interactions</h4>
          <p className="mb-2 text-theme-xs text-gray-500">Avec quels postes de la clinique, ou quels partenaires extérieurs, ce poste travaille-t-il, et pour quoi faire ?</p>
          <ul className="space-y-2">
            {v.interactions.map((it, i) => (
              <li key={it.id} className="grid grid-cols-1 gap-2 rounded-xl border border-gray-100 p-2 sm:grid-cols-[8rem_1fr_1fr_9rem_auto] dark:border-gray-800">
                <select aria-label="Type" className={sel} value={it.kind} onChange={(e) => setInter(i, { kind: e.target.value as OrgInteraction["kind"] })}>
                  <option value="interne">Interne</option>
                  <option value="externe">Externe</option>
                </select>
                {it.kind === "interne" ? (
                  <select aria-label="Poste" className={sel} value={it.withPositionId ?? ""} onChange={(e) => setInter(i, { withPositionId: e.target.value || undefined })}>
                    <option value="">Choisir un poste</option>
                    {others.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
                  </select>
                ) : (
                  <input aria-label="Partenaire" className={inp} value={it.partner ?? ""} onChange={(e) => setInter(i, { partner: e.target.value })} placeholder="Clients, fournisseurs, laboratoire…" />
                )}
                <input aria-label="Objet" className={inp} value={it.subject} onChange={(e) => setInter(i, { subject: e.target.value })} placeholder="Pour quoi faire" />
                <input aria-label="Fréquence" className={inp} value={it.frequency ?? ""} onChange={(e) => setInter(i, { frequency: e.target.value })} placeholder="Chaque jour" />
                <Button size="sm" variant="ghost" onClick={() => set({ interactions: v.interactions.filter((_, j) => j !== i) })}>Retirer</Button>
              </li>
            ))}
          </ul>
          <Button size="sm" variant="outline" className="mt-2" onClick={() => set({ interactions: [...v.interactions, { id: uid("it"), kind: "interne", subject: "" }] })}>Ajouter une interaction</Button>
        </section>
        <TextField label="Règle de congés du poste (facultatif)" value={v.leaveRule ?? ""} onChange={(x) => set({ leaveRule: x })} placeholder="Ex. : jamais en congé en même temps que l'autre assistant" />
      </div>
    </AppModal>
  );
}
