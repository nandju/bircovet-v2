"use client";

import AppModal from "@/components/common/AppModal";
import { FormGrid, NumberField, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { formatDate } from "@/lib/format";
import { deleteClinicDay, saveClinicDay, type ClinicDayInput } from "@/lib/services/clinicDaysService";
import { CLINIC_DAY_KINDS, upcomingWorldDays, WORLD_DAY_CATS, type WorldDayCat } from "@/lib/worldDays";
import type { ClinicDay } from "@/lib/types";
import { useState } from "react";

const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const WEEKDAYS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const NTH = [{ value: "1", label: "1er" }, { value: "2", label: "2e" }, { value: "3", label: "3e" }, { value: "4", label: "4e" }, { value: "-1", label: "dernier" }];
const EMPTY: ClinicDayInput = { title: "", kind: "mondiale", cat: "sante", recurrence: "annuelle", md: "", days: 1, idea: "", remindDays: 7 };

export const ruleText = (c: ClinicDay) =>
  c.recurrence === "unique" ? `le ${formatDate(c.date ?? "")}` : c.recurrence === "annuelle" ? `chaque année le ${Number(c.md?.slice(3, 5))} ${MONTHS[Number(c.md?.slice(0, 2)) - 1] ?? ""}` : `chaque année, ${NTH.find((n) => n.value === String(c.nth))?.label} ${WEEKDAYS[c.weekday ?? 0]} de ${MONTHS[(c.month ?? 1) - 1]}`;

/** Journées ajoutées par la clinique (mondiales, nationales, campagnes, événements), récurrentes ou non, avec rappel. */
export default function ClinicDaysModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { db, run, today, can } = useDemo();
  const [v, setV] = useState<ClinicDayInput>({ ...EMPTY });
  const own = [...(db.clinicDays ?? [])].sort((a, b) => a.title.localeCompare(b.title, "fr"));
  const next = (c: ClinicDay) => upcomingWorldDays(today, 400, undefined, [c]).find((w) => w.own)?.date;
  const save = () => { if (run(saveClinicDay, v).ok) setV({ ...EMPTY }); };
  const edit = can("agenda", "create");
  return (
    <AppModal isOpen={open} onClose={onClose} size="xl" title="Journées et événements du calendrier" description="Ajoutez une journée mondiale ou nationale, une campagne ou un événement : elle apparaît dans l'agenda chaque année, avec un rappel pour s'y préparer">
      <div className="space-y-4" data-testid="clinic-days">
        {edit && (
          <div className="space-y-3 rounded-2xl border border-gray-200 p-3 dark:border-gray-800">
            <FormGrid>
              <TextField label="Nom" value={v.title} onChange={(x) => setV({ ...v, title: x })} placeholder="Ex. Journée mondiale contre la rage" />
              <SelectField label="C'est" value={v.kind} onChange={(x) => setV({ ...v, kind: x as ClinicDay["kind"] })} options={Object.entries(CLINIC_DAY_KINDS).map(([value, label]) => ({ value, label }))} />
              <SelectField label="Thème (couleur)" value={v.cat} onChange={(x) => setV({ ...v, cat: x as WorldDayCat })} options={Object.entries(WORLD_DAY_CATS).map(([value, c]) => ({ value, label: c.label }))} />
              <SelectField label="Récurrence" value={v.recurrence} onChange={(x) => setV({ ...v, recurrence: x as ClinicDay["recurrence"] })} options={[{ value: "annuelle", label: "Chaque année, même date" }, { value: "regle", label: "Chaque année, selon une règle (ex. 2e samedi de mai)" }, { value: "unique", label: "Une seule fois" }]} />
              {v.recurrence === "annuelle" && (
                <>
                  <NumberField label="Jour" value={Number(v.md?.slice(3, 5)) || 0} min={1} max={31} onChange={(x) => setV({ ...v, md: `${(v.md?.slice(0, 2) || "01")}-${String(x || 1).padStart(2, "0")}` })} />
                  <SelectField label="Mois" value={v.md?.slice(0, 2) || ""} onChange={(x) => setV({ ...v, md: `${x}-${v.md?.slice(3, 5) || "01"}` })} options={MONTHS.map((m, i) => ({ value: String(i + 1).padStart(2, "0"), label: m }))} />
                </>
              )}
              {v.recurrence === "regle" && (
                <>
                  <SelectField label="Quel" value={String(v.nth ?? "")} onChange={(x) => setV({ ...v, nth: Number(x) })} options={NTH} />
                  <SelectField label="Jour de la semaine" value={String(v.weekday ?? "")} onChange={(x) => setV({ ...v, weekday: Number(x) })} options={WEEKDAYS.map((w, i) => ({ value: String(i), label: w }))} />
                  <SelectField label="Mois" value={String(v.month ?? "")} onChange={(x) => setV({ ...v, month: Number(x) })} options={MONTHS.map((m, i) => ({ value: String(i + 1), label: m }))} />
                </>
              )}
              {v.recurrence === "unique" && <TextField label="Date" type="date" value={v.date ?? ""} onChange={(x) => setV({ ...v, date: x })} />}
              <NumberField label="Durée (jours)" value={v.days ?? 1} min={1} max={31} onChange={(x) => setV({ ...v, days: x || 1 })} />
              <NumberField label="Rappel (jours avant)" value={v.remindDays ?? 0} min={0} max={120} onChange={(x) => setV({ ...v, remindDays: x })} />
              <TextAreaField label="Idée de publication ou d'action (facultatif)" value={v.idea ?? ""} onChange={(x) => setV({ ...v, idea: x })} rows={2} className="sm:col-span-2" />
            </FormGrid>
            <Button size="sm" variant="accent" onClick={save} disabled={!v.title.trim()}>{v.id ? "Enregistrer" : "Ajouter au calendrier"}</Button>
          </div>
        )}
        {own.length ? (
          <ul className="divide-y divide-gray-100 rounded-2xl border border-gray-200 dark:divide-gray-800 dark:border-gray-800">
            {own.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 text-theme-sm">
                <span className={`size-2.5 rounded-full ${WORLD_DAY_CATS[c.cat].dot}`} />
                <span className="min-w-0 flex-1"><span className="font-medium">{c.title}</span> <span className="text-theme-xs text-gray-500">· {CLINIC_DAY_KINDS[c.kind]} · {ruleText(c)}{c.days && c.days > 1 ? ` · ${c.days} jours` : ""}{c.remindDays ? ` · rappel ${c.remindDays} j avant` : ""}{next(c) ? ` · prochaine : ${formatDate(next(c)!)}` : ""}</span></span>
                {edit && <><Button size="xs" variant="ghost" onClick={() => setV({ ...c })}>Modifier</Button><Button size="xs" variant="ghost" className="text-error-600" onClick={() => run(deleteClinicDay, { id: c.id })}>Retirer</Button></>}
              </li>
            ))}
          </ul>
        ) : <p className="text-theme-sm text-gray-500">Aucune journée ajoutée. Les journées mondiales courantes (rage, chien, chat, One Health…) sont déjà dans le calendrier ; ajoutez ici celles qui vous manquent.</p>}
      </div>
    </AppModal>
  );
}
