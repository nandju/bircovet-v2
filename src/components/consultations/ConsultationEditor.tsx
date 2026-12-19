"use client";
import {ConditionField} from "@/components/common/ConditionField";
import { oralFields, GroupVisit, examAct } from "@/components/common/WorkTools";
import { VisitTeam } from "@/components/farms/HerdRound";
import NacChecklist from "./NacChecklist";
import WeightByMeasures from "./WeightByMeasures";

import { normText, weightVsBreed } from "@/lib/breedNorms";

import AddToAgendaButton from "@/components/agenda/AddToAgendaButton";
import ArchiveBanner from "@/components/clients/ArchiveBanner";
import ConsultPhotoField from "./ConsultPhotoField";
import SystemExamEditor from "./SystemExamEditor";
import { systemExamSummary } from "@/lib/systemExam";
import { CLINICAL_VALIDATORS, roleIn } from "@/lib/permissions";

import LifestyleEditor from "./LifestyleEditor";
import { lifestyleFilled, lifestyleText } from "@/lib/lifestyle";
import CareStepsPlanner from "./CareStepsPlanner";
import ExamFilesEditor from "./ExamFiles";
import AdviceEditor from "@/components/advice/AdviceEditor";
import QuickChips from "@/components/common/QuickChips";
import VitalField, { useVitalNorm } from "@/components/common/VitalField";
import { vitalAlerts } from "@/lib/vitals";
import AdministeredEditor from "./AdministeredEditor";
import VaccinesEditor from "./VaccinesEditor";
import ComponentCard from "@/components/common/ComponentCard";
import DemoNotice from "@/components/common/DemoNotice";
import { FormGrid, NumberField, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { canReceive } from "@/lib/consultationTeam";
import { roleLabel } from "@/lib/permissions";
import { useDemo } from "@/context/DemoStoreContext";
import { useOptions } from "@/hooks/useOptions";
import { PlusIcon, TrashBinIcon } from "@/icons";
import { clientName, patientName, userName } from "@/lib/calc";
import { formatDate, formatXOF, isoLocal, uid } from "@/lib/format";
import type { ConsultationInput } from "@/lib/services/consultationsService";
import { patientProfile, tariffPrice } from "@/lib/tariffs";
import { useState } from "react";
import { CONTEXT_LABELS, EXAM_CATALOG, EXAM_MODULES, examModule, moduleText, suggestExams, suggestModules } from "@/lib/consultationExam";
import type { ConsultationContext, ExamRequest, Prescription } from "@/lib/types";
import ContinuityCard from "./ContinuityCard";
import RxDraftEditor, { rxFilled, type RxDraft, rxClinicTotal } from "./RxDraftEditor";
import { cn } from "@/utils";

export const SNIPPETS: Record<string, string[]> = {
  anamnesis: ["Motif rapporté par le propriétaire : …", "Début des signes : …", "Alimentation / environnement : …", "Traitements en cours déclarés : …"],
  exam: ["État général : …", "Muqueuses : …", "Auscultation : …", "Palpation abdominale : …"],
  carePlan: ["Consignes au propriétaire : …", "Surveillance à domicile : …", "Contrôle prévu : …"],
  // Mise en observation : phrases toutes faites, à compléter ou corriger.
  watchNote: [
    "Surveiller la température matin et soir pendant 48 h",
    "Surveiller l'appétit et la prise de boisson",
    "Noter les vomissements et les selles (aspect, nombre)",
    "Surveiller la plaie : rougeur, gonflement, écoulement",
    "Garder au calme, sorties en laisse uniquement",
    "Diète hydrique 12 h puis repas légers fractionnés",
    "Collerette en permanence jusqu'au contrôle",
    "Revenir en urgence si abattement, refus de boire ou respiration difficile",
    "En attente des résultats d'analyse : rappel dès réception",
    "Hospitalisation de jour pour surveillance",
    "Contrôle dans 48 h",
  ],
};

export function emptyConsultation(clientId = "", patientId = "", vetId = "", seenById = ""): ConsultationInput {
  return {
    clientId,
    patientId,
    date: isoLocal(),
    reason: "",
    anamnesis: "",
    exam: "",
    hypotheses: "",
    diagnosis: "",
    complementaryExams: "",
    carePlan: "",
    observations: "",
    vetId,
    seenById: seenById || undefined,
    financialStatus: "non_regle",
    acts: [{ id: uid("act"), label: "Consultation", qty: 1, unitPrice: 15000 }],
  };
}

interface Props {
  value: ConsultationInput;
  onChange: (v: ConsultationInput) => void;
  lockParties?: boolean;
  actsLocked?: boolean;
  /** Ordonnance rédigée avec la consultation (vétérinaires). */
  rx?: RxDraft;
  onRx?: (r: RxDraft) => void;
  /** Lignes déjà prescrites pour cette consultation (modification). */
  existingRx?: Prescription[];
  /** Identifiant de la consultation modifiée (exclue des « suite de »). */
  selfId?: string;
}

/** Formulaire de consultation avec aide à la saisie (formules neutres) et prévisualisation du compte rendu. */
export default function ConsultationEditor({ value: v, onChange, lockParties, actsLocked, rx, onRx, existingRx, selfId }: Props) {
  const { db, user, can } = useDemo();
  const validator = !!user && roleIn(user.roleId, CLINICAL_VALIDATORS);
  const opts = useOptions();
  const [preview, setPreview] = useState(false);
  const receivers = db.users.filter(canReceive).map((u) => ({ value: u.id, label: `${u.name} · ${roleLabel(u.roleId)}` }));
  const delegated = !!v.seenById && !!v.vetId && v.seenById !== v.vetId;
  const set = <K extends keyof ConsultationInput>(k: K, x: ConsultationInput[K]) => onChange({ ...v, [k]: x });
  const snip = (k: "anamnesis" | "exam" | "carePlan" | "watchNote") => (
    <div className="mt-1.5 flex flex-wrap gap-1">
      {SNIPPETS[k].map((s) => (
        <button key={s} type="button" disabled={(v[k] ?? "").includes(s)} onClick={() => set(k, `${v[k] ? `${v[k]}\n` : ""}${s}`)} className="rounded-full border border-gray-200 px-2 py-0.5 text-[11px] text-gray-600 hover:border-brand-300 hover:text-brand-700 disabled:opacity-40 dark:border-gray-700 dark:text-gray-400">
          + {s.replace(" : …", "")}
        </button>
      ))}
    </div>
  );

  const modules = v.examModules ?? [];
  const requests = v.examRequests ?? [];
  const patient = db.patients.find((p) => p.id === v.patientId);
  const vnorm = useVitalNorm(patient?.species, patient?.birthDate);
  const text = `${v.reason} ${v.anamnesis} ${v.exam} ${(v.lifestyle?.behaviorIssues ?? []).filter((x) => !x.startsWith("Aucun")).join(" ")} ${(v.lifestyle?.behaviorHome ?? []).join(" ")}`;
  const moduleHints = suggestModules(text, modules.map((m) => m.key));
  const examHints = suggestExams(modules.map((m) => m.key), text, patient?.species, requests.map((r) => r.key ?? ""));
  const setModule = (key: string, field: string, val: string) => set("examModules", modules.map((m) => (m.key === key ? { ...m, values: { ...m.values, [field]: val } } : m)));
  const addChip = (key: string, field: string, chip: string) => {
    const cur = modules.find((m) => m.key === key)?.values[field] ?? "";
    const parts = cur.split(",").map((x) => x.trim()).filter(Boolean);
    setModule(key, field, (parts.includes(chip) ? parts.filter((x) => x !== chip) : [...parts, chip]).join(", "));
  };
  const addExam = (label: string, type: ExamRequest["type"], key?: string) => {
    const id=uid("exr"), act=examAct(db,v,id,label);
    onChange({...v,examRequests:[...requests,{id,key,label,type,requestedAt:isoLocal(),status:"demande"}],acts:actsLocked||!act?v.acts:[...v.acts,act]});
  };
  const [freeExam, setFreeExam] = useState("");
  const canRx = can("prescriptions", "create");
  const vitalsFilled = [v.weightKg, v.temperature, v.heartRate, v.respRate].filter((x) => x !== undefined).length;

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-3 xl:gap-6">
      <div className="space-y-4 xl:col-span-2 xl:space-y-6">
        <ComponentCard collapsible="closed" title="Patient et prise en charge">
          <FormGrid>
            <SelectField label="Client" required value={v.clientId} onChange={(x) => onChange({ ...v, clientId: x, patientId: "",groupIds:[] })} options={opts.clients} disabled={lockParties} />
            <SelectField label="Patient" required value={v.patientId} onChange={(x) => onChange({...v,patientId:x,groupIds:[]})} options={opts.patientsOf(v.clientId)} disabled={lockParties || !v.clientId} />
            <TextField label="Date et heure" type="datetime-local" value={v.date.slice(0, 16)} onChange={(x) => set("date", x)} />
            {!selfId && patient && <GroupVisit key={patient.id} patient={patient} ids={v.groupIds??[]} change={x=>set("groupIds",x)} />}
            <SelectField label="Cadre" value={v.context ?? "clinique"} onChange={(x) => set("context", x as ConsultationContext)} options={Object.entries(CONTEXT_LABELS).map(([value, label]) => ({ value, label }))} />
            <div className="sm:col-span-2"><TextField label="Motif" required value={v.reason} onChange={(x) => set("reason", x)} /><QuickChips kind="motif" value={v.reason} onChange={(x) => set("reason", x)} limit={8} /></div>
            <SelectField label="Reçu par" required value={v.seenById ?? v.vetId} onChange={(x) => onChange({...v,seenById:x||undefined,teamIds:v.teamIds?.filter(id=>id!==x)})} options={receivers} hint="Qui a reçu et examiné l'animal : c'est la personne à interroger pour le suivi." />
            {v.context==="domicile" && <VisitTeam lead={v.seenById ?? v.vetId} value={v.teamIds} change={x=>set("teamIds",x)} />}
            <SelectField label="Vétérinaire responsable" required value={v.vetId} onChange={(x) => set("vetId", x)} options={opts.vets} hint={delegated ? "L'assistant agit sous sa responsabilité : le vétérinaire relit et valide." : "Un assistant ne peut pas être désigné responsable."} />
          </FormGrid>
        </ComponentCard>

        <ContinuityCard patientId={v.patientId} date={v.date} followsId={v.followsId} selfId={selfId} onFollows={(id) => set("followsId", id)} />

        {v.patientId && <ArchiveBanner patientId={v.patientId} compact />}
        <ComponentCard title="1. Constantes" desc="Poids, température, fréquences : prises dès l'arrivée" collapsible="open" foldKey="cons-constantes" summary={vitalsFilled ? [v.weightKg !== undefined && `${v.weightKg} kg`, v.temperature !== undefined && `${v.temperature} °C`, v.heartRate !== undefined && `FC ${v.heartRate}`, v.respRate !== undefined && `FR ${v.respRate}`].filter(Boolean).join(" · ") : "Aucune constante saisie"}>
          <FormGrid cols={3}>
            <NumberField label="Poids" suffix="kg" value={v.weightKg ?? NaN} onChange={(x) => onChange({ ...v, weightKg: Number.isFinite(x) ? x : undefined, weightMethod: undefined })} step={0.1} hint={(() => { const r = weightVsBreed(patient?.species, patient?.breed, v.weightKg, patient?.birthDate ? (Date.parse(v.date.slice(0, 10)) - Date.parse(patient.birthDate)) / (30.44 * 864e5) : undefined); return r ? `${patient?.breed} adulte : ${normText(r.norm)}${r.flag === "bas" ? " · poids en dessous" : r.flag === "haut" ? " · poids au-dessus" : ""} (repère indicatif)` : undefined; })()} />
            <VitalField field="temperature" norm={vnorm} value={v.temperature} onChange={(x) => set("temperature", x)} />
            <VitalField field="heartRate" norm={vnorm} value={v.heartRate} onChange={(x) => set("heartRate", x)} />
            <VitalField field="respRate" norm={vnorm} value={v.respRate} onChange={(x) => set("respRate", x)} />
            <SelectField label="Muqueuses" value={v.mucous ?? ""} onChange={(x) => set("mucous", x || undefined)} options={["Roses", "Pâles", "Congestionnées", "Ictériques", "Cyanosées", "Sèches"].map((m) => ({ value: m, label: m }))} allowEmpty placeholder="—" />
            <NumberField label="TRC" suffix="s" value={v.crtSec ?? NaN} onChange={(x) => set("crtSec", Number.isFinite(x) ? x : undefined)} step={0.5} min={0} />
            <SelectField label="Pouls" value={v.pulse ?? ""} onChange={(x) => set("pulse", x || undefined)} options={["Fort et régulier", "Faible", "Filant", "Irrégulier", "Bondissant"].map((m) => ({ value: m, label: m }))} allowEmpty placeholder="—" />
            <NumberField label="Déshydratation" suffix="%" value={v.dehydrationPct ?? NaN} onChange={(x) => set("dehydrationPct", Number.isFinite(x) ? x : undefined)} min={0} max={15} />
            <ConditionField species={patient?.species||""} kg={v.weightKg} previous={patient?.vitals.at(-1)?.weightKg} value={v.condition} legacy={v.bodyCondition} change={(condition,bodyCondition)=>onChange({...v,condition,bodyCondition})}/>
            <NumberField label="Douleur (0-10)" value={v.painScore ?? NaN} onChange={(x) => set("painScore", Number.isFinite(x) ? x : undefined)} min={0} max={10} />
            <NumberField label="Glycémie" suffix="g/L" value={v.glycemia ?? NaN} onChange={(x) => set("glycemia", Number.isFinite(x) ? x : undefined)} step={0.1} min={0} />
          </FormGrid>
          <WeightByMeasures patient={patient} measures={v.measures} weightKg={v.weightKg} weightMethod={v.weightMethod} onChange={(x) => onChange({ ...v, ...x })} />
          {vitalAlerts(v, vnorm).length > 0 && <p className="rounded-lg bg-warning-50 px-3 py-2 text-theme-xs text-warning-800 dark:bg-warning-500/10 dark:text-warning-300">À noter : {vitalAlerts(v, vnorm).join(" · ")}{vnorm ? ` (norme ${vnorm.species.toLowerCase()}${vnorm.young ? ", jeune" : ""})` : ""}</p>}
        </ComponentCard>

        <ComponentCard title="2. Anamnèse et commémoratifs" desc="Ce que rapporte le propriétaire" collapsible="open" foldKey="cons-anamnese" summary={v.anamnesis ? v.anamnesis.split("\n")[0] : "Rien de noté"}>
          <div>
            <TextAreaField label="Anamnèse" value={v.anamnesis} onChange={(x) => set("anamnesis", x)} rows={3} />
            {snip("anamnesis")}
          </div>
        </ComponentCard>

        <ComponentCard title="3. Mode de vie, alimentation et comportement" desc="Bains, produits utilisés, aliment, milieu de vie, comportement, éducation" collapsible={lifestyleFilled(v.lifestyle) || patient?.lifestyle ? "open" : "closed"} foldKey="cons-modedevie" summary={lifestyleFilled(v.lifestyle) ? lifestyleText(v.lifestyle)[0] : patient?.lifestyle ? "Mode de vie connu : à reprendre" : "Non renseigné"}>
          <LifestyleEditor value={v.lifestyle} onChange={(x) => set("lifestyle", x)} patient={patient} />
        </ComponentCard>

        <ComponentCard title="4. Examen clinique" desc="Appareil par appareil selon l'espèce, puis des volets détaillés si besoin" collapsible="open" foldKey="cons-examen" summary={[(v.systemExam ?? []).length > 0 && `${(v.systemExam ?? []).filter((e) => !e.normal).length} anomalie(s) sur ${(v.systemExam ?? []).length} appareil(s)`, v.exam && "Notes", modules.length && `${modules.length} volet(s) : ${modules.map((m) => examModule(m.key)?.label).join(", ")}`].filter(Boolean).join(" · ") || "Rien de noté"}>
          <NacChecklist patient={patient} />
          <SystemExamEditor species={patient?.species} value={v.systemExam} onChange={(x) => set("systemExam", x)} />
          <ConsultPhotoField label="Photos de l'examen et des lésions" section="examen" downloadName={`Consultation ${patient?.name ?? ""} examen`} photos={v.photos} onChange={(x) => set("photos", x)} />
          <div>
            <TextAreaField label="Examen général : notes libres" value={v.exam} onChange={(x) => set("exam", x)} rows={2} />
            {snip("exam")}
          </div>
          {modules.map((m) => {
            const def = examModule(m.key);
            if (!def) return null;
            return (
              <div key={m.key} className="rounded-2xl border border-brand-200 bg-brand-25/40 p-3 dark:border-brand-800 dark:bg-brand-500/5">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-brand-800 dark:text-brand-300">Volet {def.label}</p>
                  <button type="button" onClick={() => set("examModules", modules.filter((x) => x.key !== m.key))} className="rounded-full px-2 py-1 text-theme-xs text-gray-500 hover:bg-white hover:text-error-600 dark:hover:bg-white/10">Retirer le volet</button>
                </div>
                <div className="space-y-3">
                  {oralFields(def.fields,def.key,patient?.nacKind||patient?.species).map((f) => (
                    <div key={f.key}>
                      <TextField label={f.label} value={m.values[f.key] ?? ""} onChange={(x) => setModule(m.key, f.key, x)} placeholder={f.placeholder} />
                      {f.chips && (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {f.chips.map((c) => {
                            const on = (m.values[f.key] ?? "").split(",").map((x) => x.trim()).includes(c);
                            return (
                              <button key={c} type="button" aria-pressed={on} onClick={() => addChip(m.key, f.key, c)} className={cn("rounded-full border px-2.5 py-1 text-[11px]", on ? "border-brand-500 bg-brand-500 text-white" : "border-gray-200 bg-white text-gray-600 hover:border-brand-300 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-400")}>
                                {c}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
          <div>
            <p className="mb-1.5 text-theme-xs font-medium text-gray-500">Ajouter un volet d&apos;examen</p>
            <div className="flex flex-wrap gap-1.5">
              {EXAM_MODULES.filter((m) => !modules.some((x) => x.key === m.key)).map((m) => {
                const hinted = moduleHints.some((h) => h.key === m.key);
                return (
                  <button key={m.key} type="button" onClick={() => set("examModules", [...modules, { key: m.key, values: {} }])} className={cn("rounded-full border px-3 py-1.5 text-theme-xs font-medium", hinted ? "border-brand-400 bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300" : "border-gray-200 text-gray-600 hover:border-brand-300 dark:border-gray-700 dark:text-gray-400")}>
                    + {m.label}{hinted ? " · suggéré" : ""}
                  </button>
                );
              })}
            </div>
          </div>
        </ComponentCard>

        <ComponentCard title="5. Hypothèses" desc="Ce que l'on suspecte à ce stade ; les examens complémentaires viennent ensuite" collapsible="open" foldKey="cons-hypotheses" summary={v.hypotheses || "Rien de noté"}>
          <TextAreaField label="Hypothèses" value={v.hypotheses} onChange={(x) => set("hypotheses", x)} rows={2} />
        </ComponentCard>

        <ComponentCard title="6. Examens complémentaires" desc="Demandez l'examen maintenant ; le résultat se saisit tout de suite ou quand il arrive (même après validation)" collapsible="open" foldKey="cons-examens" summary={requests.length ? `${requests.length} examen(s) · ${requests.filter((r) => r.status === "resultat" || r.result?.trim() || r.files?.length).length} résultat(s)` : "Aucun examen demandé"}>
          {examHints.length > 0 && (
            <div>
              <p className="mb-1.5 text-theme-xs font-medium text-gray-500">Proposés d&apos;après les volets et le motif</p>
              <div className="flex flex-wrap gap-1.5">
                {examHints.map((e) => (
                  <button key={e.key} type="button" onClick={() => addExam(e.label, e.type, e.key)} className="rounded-full border border-brand-300 bg-brand-25 px-3 py-1.5 text-theme-xs font-medium text-brand-700 hover:bg-brand-50 dark:border-brand-700 dark:bg-brand-500/10 dark:text-brand-300">
                    + {e.label}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="flex flex-wrap items-end gap-2">
            <SelectField label="Ajouter un examen" value="" onChange={(k) => { const e = EXAM_CATALOG.find((x) => x.key === k); if (e) addExam(e.label, e.type, e.key); }} options={EXAM_CATALOG.filter((e) => !requests.some((r) => r.key === e.key)).map((e) => ({ value: e.key, label: e.label }))} placeholder="NFS, biochimie, test rapide…" className="min-w-56 flex-1" />
            <TextField label="Autre examen" value={freeExam} onChange={setFreeExam} placeholder="Ex. PCR leptospirose" className="min-w-48 flex-1" />
            <Button size="sm" variant="outline" disabled={!freeExam.trim()} onClick={() => { addExam(freeExam.trim(), "autre"); setFreeExam(""); }}>Ajouter</Button>
          </div>
          {requests.length > 0 && (
            <ul className="space-y-2">
              {requests.map((r, i) => (
                <li key={r.id} className="rounded-2xl border border-gray-200 p-3 dark:border-gray-800">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-medium text-gray-800 dark:text-white/90">{r.label}</p>
                    <span className="flex items-center gap-2">
                      <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", r.result?.trim() || r.files?.length ? "bg-success-50 text-success-700 dark:bg-success-500/10 dark:text-success-300" : "bg-warning-50 text-warning-700 dark:bg-warning-500/10 dark:text-warning-300")}>{r.result?.trim() || r.files?.length ? "Résultat saisi" : "En attente du résultat"}</span>
                      {!r.patientExamId && <button type="button" onClick={() => onChange({...v,examRequests:requests.filter((_,j)=>j!==i),acts:actsLocked?v.acts:v.acts.filter(a=>a.id!==r.id)})} className="text-theme-xs text-gray-500 hover:text-error-600">Retirer</button>}
                    </span>
                  </div>
                  <NumberField label="Montant facturé (FCFA) · 0 si inclus" min={0} disabled={actsLocked} value={v.acts.find(a=>a.id===r.id)?.unitPrice??0} onChange={x=>onChange({...v,acts:[...v.acts.filter(a=>a.id!==r.id),...(x>0?[{...(examAct(db,v,r.id,r.label)??{id:r.id,label:r.label,qty:1}),unitPrice:x}]:[])]})} />
                  <TextAreaField label="Résultat (si disponible)" value={r.result ?? ""} onChange={(x) => set("examRequests", requests.map((y, j) => (j === i ? { ...y, result: x } : y)))} rows={2} placeholder="Ex. Test parvovirose positif · Hématocrite 28 %" className="mt-2" />
                  <ExamFilesEditor files={r.files ?? []} onChange={(files) => set("examRequests", requests.map((y, j) => (j === i ? { ...y, files } : y)))} />
                </li>
              ))}
            </ul>
          )}
          <TextAreaField label="Remarques sur les examens (facultatif)" value={v.complementaryExams} onChange={(x) => set("complementaryExams", x)} rows={2} />
          <ConsultPhotoField label="Photos des examens (radio, écho, frottis, résultats papier)" section="imagerie" downloadName={`Consultation ${patient?.name ?? ""} examens`} photos={v.photos} onChange={(x) => set("photos", x)} />
        </ComponentCard>

        <AdministeredEditor value={v} onChange={onChange} locked={actsLocked} />

        <ComponentCard title="Vaccins faits" desc="Sortis du stock, inscrits au carnet avec le lot et le rappel, facturés — jamais sur l'ordonnance" collapsible="open" foldKey="cons-vaccins" summary={(v.vaccines ?? []).length ? `${(v.vaccines ?? []).length} vaccin(s)` : "Aucun"}>
          <VaccinesEditor
            items={v.vaccines ?? []}
            species={patient?.species}
            date={v.date}
            locked={actsLocked}
            onChange={(next) => {
              // Ligne de facture de chaque vaccin (même identifiant), tenue à jour pour le total affiché.
              const prev = new Set((v.vaccines ?? []).map((x) => x.id));
              const ids = new Set(next.map((x) => x.id));
              let acts = v.acts.filter((a) => !prev.has(a.id) || ids.has(a.id));
              for (const it of next) {
                const p = db.products.find((x) => x.id === it.productId);
                const line = { id: it.id, label: `Vaccination — ${p?.brandName ?? p?.name ?? "vaccin"}`, qty: 1, unitPrice: Math.max(0, Math.round(it.price || 0)) };
                acts = acts.some((a) => a.id === it.id) ? acts.map((a) => (a.id === it.id ? line : a)) : [...acts, line];
              }
              onChange({ ...v, vaccines: next, acts });
            }}
          />
        </ComponentCard>

        <ComponentCard title="7. Diagnostic" desc={validator ? "Retenu après l'examen et les résultats ; vous pouvez corriger une proposition de l'assistant" : "Votre proposition : le vétérinaire responsable ou le DG la confirme ou la corrige en validant"} collapsible="open" foldKey="cons-diagnostic" summary={v.diagnosis || "Rien de noté"}>
          <TextAreaField label={validator ? "Diagnostic retenu" : "Diagnostic proposé (à confirmer)"} value={v.diagnosis} onChange={(x) => set("diagnosis", x)} rows={2} hint="Obligatoire pour soumettre à validation. Peut attendre les résultats d'examen." />
        </ComponentCard>

        <ComponentCard title="8. Ordonnance et mise en observation" desc="Médicaments à donner au propriétaire, et surveillance en attendant les résultats" collapsible="open" foldKey="cons-ordonnance" summary={[rx && rxFilled(rx).length ? `${rxFilled(rx).length} médicament(s)` : "", (existingRx?.length ?? 0) > 0 ? `${existingRx!.length} ligne(s) déjà prescrite(s)` : "", v.watchNote ? "Mise en observation" : ""].filter(Boolean).join(" · ") || "Rien de prescrit"}>
          {(existingRx?.length ?? 0) > 0 && (
            <div className="rounded-xl bg-gray-50 p-3 text-theme-sm dark:bg-white/5">
              <p className="font-medium text-gray-700 dark:text-gray-300">Déjà prescrit pour cette consultation</p>
              <ul className="mt-1 space-y-0.5 text-gray-600 dark:text-gray-400">
                {existingRx!.map((p) => <li key={p.id}>{p.orderCode ?? p.code} · {db.products.find((x) => x.id === p.productId)?.name ?? "?"} — {p.dose}{p.frequency ? `, ${p.frequency}` : ""}{p.duration ? `, ${p.duration}` : ""}</li>)}
              </ul>
            </div>
          )}
          {canRx && rx && onRx ? (
            <RxDraftEditor value={rx} onChange={onRx} patientId={v.patientId} contextText={[v.diagnosis, v.hypotheses, v.exam, systemExamSummary(v.systemExam, patient?.species)].filter(Boolean).join(" ")} />
          ) : (
            <TextAreaField label="Traitement proposé au vétérinaire" value={v.rxProposal ?? ""} onChange={(x) => set("rxProposal", x || undefined)} rows={3} hint="Seul un vétérinaire rédige l'ordonnance : il la reprend en relisant la consultation." placeholder="Ex. Métronidazole 25 mg/kg 2 fois par jour 5 jours, réhydratation orale…" />
          )}
          <div>
            <TextAreaField label="Mise en observation (facultatif)" value={v.watchNote ?? ""} onChange={(x) => set("watchNote", x || undefined)} rows={2} placeholder="Choisissez ci-dessous ou écrivez : surveiller la température 48 h en attendant la NFS…" />
            {snip("watchNote")}
          </div>
          <div className="rounded-2xl border border-gray-200 p-3 dark:border-gray-800">
            <p className="text-sm font-semibold text-gray-800 dark:text-white/90">Conseils au propriétaire</p>
            <p className="mb-2 text-theme-xs text-gray-500">Choisis dans la bibliothèque (compagnie et élevage), en plus des consignes de l&apos;ordonnance. Ils sont gardés avec la consultation et imprimés avec l&apos;ordonnance.</p>
            <AdviceEditor value={v.advice ?? []} onChange={(a) => set("advice", a)} species={patient?.species} context={[v.reason, v.anamnesis, v.exam, v.diagnosis, v.watchNote, ...lifestyleText(v.lifestyle)].filter(Boolean).join(" \n ")} patientId={v.patientId} />
          </div>
        </ComponentCard>

        <ComponentCard title="9. Consignes et suivi" collapsible="open" foldKey="cons-consignes" summary={v.carePlan ? v.carePlan.split("\n")[0] : v.followUpDate ? `Contrôle le ${formatDate(v.followUpDate)}` : "Rien de noté"}>
          <div>
            <TextAreaField label="Plan de soins / consignes" value={v.carePlan} onChange={(x) => set("carePlan", x)} rows={3} />
            {snip("carePlan")}
          </div>
          <TextAreaField label="Observations" value={v.observations} onChange={(x) => set("observations", x)} rows={2} />
          <div>
            <TextField label="Contrôle recommandé le" type="date" value={v.followUpDate ?? ""} onChange={(x) => set("followUpDate", x || undefined)} />
            {v.followUpDate && patient && <AddToAgendaButton className="mt-1.5" date={v.followUpDate} title={`Contrôle : ${patient.name}`} notes={v.reason} patientId={patient.id} clientId={patient.ownerId} />}
          </div>
          <CareStepsPlanner texts={[v.carePlan, v.watchNote ?? "", rx?.note ?? ""]} steps={v.careSteps ?? []} onSteps={(st) => set("careSteps", st)} date={v.date} patientId={v.patientId} />
        </ComponentCard>
      </div>
      <div className="space-y-4 xl:space-y-6">
        <ComponentCard
          collapsible="closed" title="Actes facturables"
          desc="Statut financier distinct du statut clinique"
          actions={
            !actsLocked && (
              <Button size="xs" variant="outline" startIcon={<PlusIcon />} onClick={() => set("acts", [...v.acts, { id: uid("act"), label: "", qty: 1, unitPrice: 0 }])}>
                Acte
              </Button>
            )
          }
        >
          {!actsLocked && (db.tariffs ?? []).some((t) => t.status === "actif") && (
            <SelectField
              label="Ajouter un acte du tarif"
              value=""
              onChange={(x) => {
                const t = (db.tariffs ?? []).find((y) => y.id === x);
                if (!t) return;
                const pr = patientProfile(db, db.patients.find((p) => p.id === v.patientId));
                const { price, floor, variant } = tariffPrice(t, { species: pr.species, weightKg: v.weightKg ?? pr.weightKg });
                const blank = v.acts.length === 1 && !v.acts[0].tariffId && v.acts[0].label === "Consultation" && t.category === "consultation";
                const act = { id: uid("act"), label: variant ? `${t.name} (${variant.label})` : t.name, qty: 1, unitPrice: price, tariffId: t.id, floorUnit: floor };
                set("acts", blank ? [act] : [...v.acts, act]);
              }}
              options={(db.tariffs ?? []).filter((t) => t.status === "actif").map((t) => ({ value: t.id, label: t.name }))}
              placeholder="Castration, radiographie, hospitalisation…"
              hint="Prix choisi selon l'espèce et le poids saisis ; le prix plancher reste la limite de remise."
            />
          )}
          {v.acts.map((a, i) => (
            <div key={a.id} className="grid grid-cols-[1fr_4rem_6rem_auto] items-end gap-2">
              <TextField label={i === 0 ? "Libellé" : ""} value={a.label} onChange={(x) => set("acts", v.acts.map((y, j) => (j === i ? { ...y, label: x } : y)))} disabled={actsLocked} />
              <NumberField label={i === 0 ? "Qté" : ""} value={a.qty} onChange={(x) => set("acts", v.acts.map((y, j) => (j === i ? { ...y, qty: x } : y)))} min={1} disabled={actsLocked} />
              <NumberField label={i === 0 ? "Prix" : ""} value={a.unitPrice} onChange={(x) => set("acts", v.acts.map((y, j) => (j === i ? { ...y, unitPrice: x } : y)))} min={0} step={500} disabled={actsLocked} error={a.floorUnit !== undefined && a.unitPrice < a.floorUnit ? `Plancher ${formatXOF(a.floorUnit)}` : undefined} />
              {!actsLocked && (
                <button type="button" onClick={() => set("acts", v.acts.filter((_, j) => j !== i))} className="mb-3 text-gray-400 hover:text-error-500" aria-label="Retirer">
                  <TrashBinIcon className="size-4" />
                </button>
              )}
            </div>
          ))}
          {(() => {
            const actsT = v.acts.reduce((s, a) => s + (a.qty || 0) * (a.unitPrice || 0), 0);
            const prev = (existingRx ?? []).filter((r) => r.status !== "annulee" && !r.saleInvoiceId && !r.billedInvoiceId);
            const rxT = rxClinicTotal(db, rx ? rxFilled(rx) : []) + rxClinicTotal(db, prev);
            const outside = (rx ? rxFilled(rx) : []).filter((l) => !l.productId || l.external).length + prev.filter((r) => r.external).length;
            return (
              <div className="rounded-2xl bg-gray-50 p-3 text-sm dark:bg-white/5" data-testid="consult-forecast">
                <div className="flex justify-between gap-3"><span className="text-gray-600 dark:text-gray-400">Actes</span><span className="tabular-nums">{formatXOF(actsT)}</span></div>
                <div className="flex justify-between gap-3"><span className="text-gray-600 dark:text-gray-400">Produits de l&apos;ordonnance fournis par la clinique</span><span className="tabular-nums">{formatXOF(rxT)}</span></div>
                <div className="mt-1 flex justify-between gap-3 border-t border-gray-200 pt-1.5 font-semibold text-gray-900 dark:border-gray-700 dark:text-white"><span>Total prévisionnel à facturer</span><span className="tabular-nums">{formatXOF(actsT + rxT)}</span></div>
                {outside > 0 && <p className="mt-1 text-theme-xs text-gray-500">+ {outside} médicament(s) à acheter en pharmacie par le propriétaire (non facturés ici).</p>}
              </div>
            );
          })()}
        </ComponentCard>
        <ComponentCard title="Aperçu du compte rendu" actions={<Button size="xs" variant="ghost" onClick={() => setPreview((p) => !p)}>{preview ? "Masquer" : "Afficher"}</Button>}>
          {preview ? (
            <div className="space-y-2 text-sm text-gray-700 dark:text-gray-300">
              <p className="font-semibold text-gray-800 dark:text-white/90">Compte rendu de consultation — brouillon</p>
              <p>
                {patientName(db, v.patientId)} · {clientName(db, v.clientId)} · {formatDate(v.date)}
              </p>
              <p><strong>Motif :</strong> {v.reason || "—"}</p>
              <p className="whitespace-pre-line"><strong>Examen :</strong> {[systemExamSummary(v.systemExam, patient?.species), v.exam].filter(Boolean).join("\n") || "—"}</p>
              {modules.map((m) => moduleText(m)).filter(Boolean).map((t) => <p key={t}>{t}</p>)}
              {requests.length > 0 && <p><strong>Examens complémentaires :</strong> {requests.map((r) => `${r.label}${r.result?.trim() ? ` : ${r.result.trim()}` : " (en attente)"}`).join(" ; ")}</p>}
              <p><strong>Diagnostic retenu :</strong> {v.diagnosis || "—"}</p>
              {v.watchNote && <p><strong>Mise en observation :</strong> {v.watchNote}</p>}
              <p className="whitespace-pre-wrap"><strong>Consignes :</strong> {v.carePlan || "—"}</p>
              {v.followUpDate && <p><strong>Contrôle :</strong> {formatDate(v.followUpDate)}</p>}
              <p className="text-theme-xs text-gray-500">{delegated ? `Reçu par ${userName(db, v.seenById)} · ` : ""}Responsable : {userName(db, v.vetId)} · Saisie : {user?.name}</p>
            </div>
          ) : (
            <DemoNotice>Prévisualisez le compte rendu avant soumission. Seule la validation par le vétérinaire responsable rend le dossier définitif.</DemoNotice>
          )}
        </ComponentCard>
      </div>
    </div>
  );
}
