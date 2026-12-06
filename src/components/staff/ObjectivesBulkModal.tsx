"use client";

import AppModal from "@/components/common/AppModal";
import { FormGrid, NumberField, SelectField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { PlusIcon, TrashBinIcon } from "@/icons";
import { roleLabel } from "@/lib/permissions";
import { addDays } from "@/lib/format";
import { AUTO_METRICS, autoMetric, OBJECTIVE_TEMPLATES, WEIGHT_LABEL } from "@/lib/objectives";
import { saveObjectives } from "@/lib/services/staffService";
import { cn } from "@/utils";
import { useEffect, useState } from "react";

type Line = { title: string; metric: string; target: number; unit: string; auto?: string; weight: number };
const blank = (): Line => ({ title: "", metric: "", target: 10, unit: "", weight: 1 });

/** Fixer plusieurs objectifs, à un ou plusieurs collaborateurs, en une fois. */
export default function ObjectivesBulkModal({ isOpen, onClose, preselect }: { isOpen: boolean; onClose: () => void; preselect?: string }) {
  const { db, run, today } = useDemo();
  const staff = db.users.filter((u) => u.active && u.roleId !== "confrere");
  const q = Math.floor((Number(today.slice(5, 7)) - 1) / 3) + 1;
  const [users, setUsers] = useState<string[]>([]);
  const [period, setPeriod] = useState("");
  const [startDate, setStartDate] = useState(today);
  const [dueDate, setDueDate] = useState(addDays(today, 90));
  const [lines, setLines] = useState<Line[]>([blank()]);
  useEffect(() => {
    if (!isOpen) return;
    setUsers(preselect ? [preselect] : []);
    setPeriod(`T${q} ${today.slice(0, 4)}`);
    setStartDate(today);
    setDueDate(addDays(today, 90));
    setLines([blank()]);
  }, [isOpen, preselect, today, q]);
  const set = (i: number, x: Partial<Line>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...x } : l)));
  const filled = lines.filter((l) => l.title.trim()).length;
  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      size="xl"
      title="Fixer des objectifs"
      description="Choisissez une ou plusieurs personnes, puis ajoutez autant d'objectifs que nécessaire. Chacun reçoit tous les objectifs de la liste."
      footer={
        <>
          <span className="me-auto text-theme-sm text-gray-600 dark:text-gray-400">{users.length && filled ? `${users.length * filled} objectif(s) seront créés` : "Choisissez des personnes et des objectifs"}</span>
          <Button size="sm" variant="outline" onClick={onClose}>Annuler</Button>
          <Button size="sm" disabled={!users.length || !filled} onClick={() => run(saveObjectives, { userIds: users, period, startDate, dueDate, lines }).ok && onClose()}>Fixer les objectifs</Button>
        </>
      }
    >
      <div className="space-y-4">
        <section>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-semibold text-gray-800 dark:text-white/90">Collaborateurs</p>
            <button className="text-theme-xs font-medium text-brand-600 hover:underline dark:text-brand-400" onClick={() => setUsers(users.length === staff.length ? [] : staff.map((u) => u.id))}>{users.length === staff.length ? "Aucun" : "Toute l'équipe"}</button>
          </div>
          <div className="flex flex-wrap gap-2">
            {staff.map((u) => {
              const on = users.includes(u.id);
              return (
                <button key={u.id} type="button" aria-pressed={on} onClick={() => setUsers(on ? users.filter((x) => x !== u.id) : [...users, u.id])} className={cn("rounded-full border px-3 py-1.5 text-start text-theme-sm transition", on ? "border-brand-500 bg-brand-50 text-brand-800 dark:bg-brand-500/15 dark:text-brand-200" : "border-gray-200 text-gray-700 hover:border-gray-300 dark:border-gray-700 dark:text-gray-300")}>
                  {on ? "✓ " : ""}{u.name}
                  <span className="ms-1 text-[11px] text-gray-500">{roleLabel(u.roleId)}</span>
                </button>
              );
            })}
          </div>
        </section>
        <FormGrid cols={3}>
          <TextField label="Période" value={period} onChange={setPeriod} placeholder="T1 2027" />
          <TextField label="Début de la mesure" type="date" value={startDate} onChange={setStartDate} />
          <TextField label="Échéance" type="date" value={dueDate} onChange={setDueDate} />
        </FormGrid>
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-gray-800 dark:text-white/90">Objectifs ({filled})</p>
            <div className="flex flex-wrap items-center gap-2">
              <div className="w-64">
                <SelectField
                  label=""
                  value=""
                  onChange={(x) => {
                    const t = OBJECTIVE_TEMPLATES[Number(x)];
                    if (!t) return;
                    const line = { title: t.title, metric: t.metric, target: t.target, unit: t.unit, auto: t.auto, weight: 1 };
                    setLines((ls) => (ls.length === 1 && !ls[0]!.title.trim() ? [line] : [...ls, line]));
                  }}
                  options={OBJECTIVE_TEMPLATES.map((t, i) => ({ value: String(i), label: t.title }))}
                  placeholder="Ajouter depuis un modèle"
                />
              </div>
              <Button size="xs" variant="outline" startIcon={<PlusIcon />} onClick={() => setLines([...lines, blank()])}>Objectif libre</Button>
            </div>
          </div>
          {lines.map((l, i) => {
            const m = autoMetric(l.auto);
            return (
              <div key={i} className="rounded-2xl border border-gray-200 p-3 dark:border-gray-800">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-theme-xs font-semibold tracking-wide text-gray-500 uppercase">Objectif {i + 1}</span>
                  {lines.length > 1 && <Button size="xs" variant="ghost" title="Retirer" onClick={() => setLines(lines.filter((_, j) => j !== i))}><TrashBinIcon className="size-4" /></Button>}
                </div>
                <FormGrid cols={3}>
                  <TextField label="Objectif" required value={l.title} onChange={(x) => set(i, { title: x })} placeholder="Ex. : relancer les clients à temps" className="sm:col-span-2" />
                  <SelectField label="Importance" value={String(l.weight)} onChange={(x) => set(i, { weight: Number(x) })} options={[1, 2, 3].map((w) => ({ value: String(w), label: WEIGHT_LABEL[w]! }))} />
                  <SelectField
                    label="Mesure"
                    value={l.auto ?? ""}
                    onChange={(x) => {
                      const mm = autoMetric(x);
                      set(i, mm ? { auto: x, unit: mm.unit, metric: mm.label } : { auto: undefined });
                    }}
                    options={AUTO_METRICS.map((a) => ({ value: a.key, label: `Automatique : ${a.label}` }))}
                    allowEmpty
                    placeholder="Saisie manuelle aux points d'étape"
                    hint={m ? `Compté tout seul dans Cliva (${m.hint.toLowerCase()})` : "Le collaborateur ou vous saisissez le réalisé"}
                  />
                  <NumberField label="Cible" value={l.target} onChange={(x) => set(i, { target: x })} min={1} />
                  <TextField label="Unité" value={l.unit} onChange={(x) => set(i, { unit: x })} placeholder="relances, ventes, FCFA" />
                  {!m && <TextField label="Indicateur" value={l.metric} onChange={(x) => set(i, { metric: x })} placeholder="Ce qui est compté" className="sm:col-span-3" />}
                </FormGrid>
              </div>
            );
          })}
        </section>
      </div>
    </AppModal>
  );
}
