"use client";
import ProphyAdvice from "./ProphyAdvice";
import { dayText, startsAtOne } from "@/lib/prophylaxis";
import {bdCharge} from "@/lib/bandDose";
import {bdInstructions} from "@/lib/bandDose";
import {BdText,BdDone,BdBird,BdSummary,bdSubmit} from "./BandTools";

import { VaccinationModal } from "@/components/patients/PatientModals";
import FarmVaccinationModal, { type FarmVaccinationPreset } from "@/components/farms/FarmVaccinationModal";
import AppModal from "@/components/common/AppModal";
import { CheckField, FormGrid, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import { PrintFrame, PrintHeader } from "@/components/print/PrintSheet";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { PlusIcon, PrinterIcon } from "@/icons";
import { clientName, userName } from "@/lib/calc";
import { formatDate, formatXOF } from "@/lib/format";
import { lineUnits, linePrice, planCost, stockOf } from "@/lib/prophylaxisCost";
import ProductLines from "./ProductLines";
import ProphySchema from "./ProphySchema";
import { PLAN_STATUS, planProgress, planTarget, PROPHY_KIND, PROPHY_KINDS, STEP_STATE, stepState } from "@/lib/prophylaxis";
import { addProphyStep, cancelProphyStep, closeProphyPlan, editProphyStep, markProphyStepDone, planToProgram, undoProphyStep } from "@/lib/services/prophylaxisService";
import type { ProphylaxisPlan, ProphyKind, ProphyPlanStep, ProphyProduct } from "@/lib/types";
import { cn } from "@/utils";
import { useState } from "react";
import GcalModal, { type GcalTarget } from "@/components/gcal/GcalModal";
import { eventFromProphyStep } from "@/lib/gcal";
import { gcalSettingsOf, sendManyToGcal, sentFor } from "@/lib/services/gcalService";
import { baseRole } from "@/lib/permissions";

type Panel = null | { mode: "done" | "edit"; step: ProphyPlanStep } | { mode: "add" } | { mode: "stop" } | { mode: "model" };

/** Fiche imprimable (A4 portrait) : le calendrier à remettre à l'éleveur ou au propriétaire. */
export function ProphySheet({ p }: { p: ProphylaxisPlan }) {
  const { db } = useDemo();
  const f = db.farms.find((x) => x.id === p.farmId);
  const pt = db.patients.find((x) => x.id === p.patientId);
  const owner = f ? clientName(db, f.clientId) : pt ? clientName(db, pt.ownerId) : "";
  const steps = p.steps.filter((s) => s.status !== "annule");
  const cost = planCost(db, p);
  const main = (x: ProphyPlanStep) => (x.products ?? []).filter((l) => l.role === "principal");
  return (
    <div className="text-[11px] leading-snug">
      <PrintHeader forClient title={`${p.protocol ? "Protocole" : "Programme de prophylaxie"} ${p.code}`} sub={<p className="font-semibold">{p.name}</p>} />
      <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1">
        <p><strong>Pour :</strong> {planTarget(db, p)}</p>
        <p><strong>{f ? "Éleveur" : "Propriétaire"} :</strong> {owner || "—"}</p>
        <p><strong>Début :</strong> {formatDate(p.startDate)} ({p.startLabel})</p>
        <p><strong>Vétérinaire :</strong> {userName(db, p.vetId)}</p>
        {f && <p><strong>Lieu :</strong> {f.location}{f.managerPhone ? ` · Responsable : ${f.managerName} ${f.managerPhone}` : ""}</p>}
      </div>
      <table className="mt-3 w-full border-collapse">
        <thead>
          <tr className="border-b border-gray-900 text-start">
            {["Date prévue", "Jour", "Action", "Produit · dose · voie", "Fait le", "Visa"].map((h) => <th key={h} className="py-1 pe-2 text-start font-semibold">{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {steps.map((s) => (
            <tr key={s.id} className="break-inside-avoid border-b border-gray-200 align-top">
              <td className="py-1.5 pe-2 font-semibold tabular-nums">{formatDate(s.dueDate)}</td>
              <td className="whitespace-nowrap py-1.5 pe-2 tabular-nums">{dayText(s)}</td>
              <td className="py-1.5 pe-2"><strong>{s.label}</strong><br />{PROPHY_KIND[s.kind].label}{s.note ? ` · ${s.note}` : ""}</td>
              <td className="py-1.5 pe-2">{[s.product ?? (main(s).map((l) => l.name).join(" + ") || undefined), bdInstructions(s), s.route].filter(Boolean).join(" · ") || "—"}</td>
              <td className="py-1.5 pe-2 tabular-nums">{s.doneDate ? formatDate(s.doneDate) : <span className="inline-block w-16 border-b border-gray-400">&nbsp;</span>}</td>
              <td className="py-1.5"><span className="inline-block w-14 border-b border-gray-400">&nbsp;</span></td>
            </tr>
          ))}
        </tbody>
      </table>
      {cost.lines.length > 0 && (
        <div className="mt-4 break-inside-avoid">
          <p className="font-semibold">Produits et coût de la prophylaxie {p.count && p.count > 1 ? `(${p.count} animaux)` : ""}</p>
          <table className="mt-1 w-full border-collapse">
            <thead>
              <tr className="border-b border-gray-900 text-start">
                {["Jour", "Action", "Produit", "Quantité", "Prix unitaire", "Montant"].map((h) => <th key={h} className="py-1 pe-2 text-start font-semibold">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {cost.lines.map((l) => (
                <tr key={l.line.id} className="border-b border-gray-200">
                  <td className="whitespace-nowrap py-1 pe-2 tabular-nums">{dayText(p.steps.find((x) => x.id === l.stepId) ?? l)}</td>
                  <td className="py-1 pe-2">{l.stepLabel}</td>
                  <td className="py-1 pe-2">{l.line.name}</td>
                  <td className="py-1 pe-2 tabular-nums">{l.line.measure&&l.line.measure.shot==null?Number((l.units*l.line.measure.capacity).toFixed(6)):l.units} {l.line.measure?.shot!=null?l.unit:l.line.measure?.unit||l.unit}</td>
                  <td className="py-1 pe-2 tabular-nums">{l.unitPrice !== undefined ? formatXOF(l.unitPrice) : "—"}{l.line.measure&&l.line.measure.shot==null?" / "+l.line.measure.capacity+" "+l.line.measure.unit:""}</td>
                  <td className="py-1 tabular-nums">{formatXOF(l.total)}</td>
                </tr>
              ))}
              <tr className="border-t border-gray-900 font-semibold">
                <td colSpan={5} className="py-1 pe-2 text-end">Coût total de la prophylaxie</td>
                <td className="py-1 tabular-nums">{formatXOF(cost.total)}</td>
              </tr>
              {cost.count > 1 && (
                <tr className="font-semibold">
                  <td colSpan={5} className="py-1 pe-2 text-end">Coût par animal</td>
                  <td className="py-1 tabular-nums">{formatXOF(cost.perSubject)}</td>
                </tr>
              )}
            </tbody>
          </table>
          <p className="mt-1 text-[10px] text-gray-600">Prix de vente de la pharmacie du cabinet à la date du programme. Quantités arrondies à l&apos;unité de vente supérieure. Les actes du vétérinaire (déplacement, injection) sont facturés à part.</p>
        </div>
      )}
      {p.note && <p className="mt-3 whitespace-pre-line"><strong>Remarques :</strong> {p.note}</p>}
      {!p.protocol && <div className="mt-4"><ProphyAdvice species={p.species} advice={p.advice} /></div>}
    </div>
  );
}

/** Version schématique de la fiche : frise et étapes illustrées, pour le propriétaire ou l'éleveur. */
export function ProphySchemaSheet({ p }: { p: ProphylaxisPlan }) {
  const { db } = useDemo();
  const f = db.farms.find((x) => x.id === p.farmId);
  const pt = db.patients.find((x) => x.id === p.patientId);
  const owner = f ? clientName(db, f.clientId) : pt ? clientName(db, pt.ownerId) : "";
  const cost = planCost(db, p);
  const steps = p.steps
    .filter((s) => s.status !== "annule")
    .map((s) => ({ id: s.id, day: s.day, week: s.week, kind: s.kind, label: s.label, product: s.product ?? ((s.products ?? []).filter((l) => l.role === "principal").map((l) => l.name).join(" + ") || undefined), dose: bdInstructions(s), route: s.route, note: s.note, dueDate: s.dueDate, done: s.status === "fait", doneDate: s.doneDate }));
  return (
    <ProphySchema
      steps={steps}
      startLabel={`${p.startLabel} · ${formatDate(p.startDate)}`}
      fromOne={p.fromOne ?? startsAtOne(p.steps)}
      header={
        <>
          <PrintHeader forClient title={p.protocol ? "Protocole" : "Programme de prophylaxie"} sub={<p className="font-semibold">{p.name} · {p.code}</p>} />
          <div className="mt-2 grid grid-cols-2 gap-x-6 gap-y-0.5 rounded-xl bg-gray-50 px-3 py-2" style={{ printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }}>
            <p><strong>Pour :</strong> {planTarget(db, p)}</p>
            <p><strong>{f ? "Éleveur" : "Propriétaire"} :</strong> {owner || "—"}</p>
            <p><strong>Départ :</strong> {formatDate(p.startDate)} ({p.startLabel})</p>
            <p><strong>Vétérinaire :</strong> {userName(db, p.vetId)}</p>
          </div>
        </>
      }
      footer={
        <div className="mt-3 break-inside-avoid space-y-1.5">
          {cost.total > 0 && <p className="rounded-xl border-2 border-gray-900 px-3 py-1.5 text-[12px]"><strong>Coût des produits : {formatXOF(cost.total)}</strong>{cost.count > 1 ? ` · soit ${formatXOF(cost.perSubject)} par animal` : ""} <span className="text-[10px] text-gray-600">(actes du vétérinaire facturés à part)</span></p>}
          {p.note && <p className="whitespace-pre-line"><strong>Remarques :</strong> {p.note}</p>}
          {!p.protocol && <ProphyAdvice species={p.species} advice={p.advice} />}
        </div>
      }
    />
  );
}

/** Choix du format d'impression : schéma (par défaut, pour le client) ou tableau. */
export function SheetModeToggle({ mode, onChange }: { mode: "schema" | "tableau"; onChange: (m: "schema" | "tableau") => void }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">Format :<span className="inline-flex overflow-hidden rounded-lg border border-gray-300 dark:border-gray-700">
      {(["schema", "tableau"] as const).map((m) => (
        <button key={m} type="button" onClick={() => onChange(m)} className={cn("px-3 py-1.5 text-sm font-medium", mode === m ? "bg-gray-900 text-white dark:bg-white dark:text-gray-900" : "text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/10")}>
          {m === "schema" ? "Schéma (client)" : "Tableau"}
        </button>
      ))}
    </span></span>
  );
}

export default function PlanDetail({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { db, run, today, user, establishment } = useDemo();
  const [panel, setPanel] = useState<Panel>(null);
  const [form, setForm] = useState<Record<string, string | boolean>>({});
  const [print, setPrint] = useState(false);
  const [sheet, setSheet] = useState<"schema" | "tableau">("schema");
  const [gcal, setGcal] = useState<GcalTarget | null>(null);
  const [lines, setLines] = useState<ProphyProduct[]>([]);
  const [vacc, setVacc] = useState<FarmVaccinationPreset | null>(null);
  const [petVacc, setPetVacc] = useState<ProphyPlanStep | null>(null);
  const p = id ? (db.prophylaxisPlans ?? []).find((x) => x.id === id) : undefined;
  if (!p) return null;
  const ptn = p.patientId ? db.patients.find((x) => x.id === p.patientId) : undefined;
  const gst = gcalSettingsOf(db, user?.id);
  const toGoogle = p.steps.filter((x) => x.status === "a_faire" && x.dueDate >= today);
  const prog = planProgress(p);
  const cost = planCost(db, p);
  const count = p.count ?? 1;
  const canFix = user?.roleId === "dg" || baseRole(user?.roleId) === "vet";
  const s = (k: string) => String(form[k] ?? "");
  const set = (k: string) => (v: string | boolean) => setForm((x) => ({ ...x, [k]: v }));
  const open = (pn: Panel) => {
    if (pn && "step" in pn) setForm(pn.mode === "done" ? { date: pn.step.dueDate <= today ? pn.step.dueDate : today, product: pn.step.product ?? "", note: "", lotRef: "" } : { dueDate: pn.step.dueDate, label: pn.step.label, kind: pn.step.kind, product: pn.step.product ?? "", dose: pn.step.dose ?? "", route: pn.step.route ?? "", note: pn.step.note ?? "", shift: true });
    else if (pn?.mode === "add") setForm({ dueDate: today, label: "", kind: "vaccination", product: "", dose: "", route: "", note: "" });
    else if (pn?.mode === "model") setForm({ name: `${p.name} (adapté)` });
    else setForm({});
    setLines(pn && "step" in pn ? (pn.step.products ?? []) : []);
    setPanel(pn);
  };
  const submit = () => {
    if (!panel) return;
    let ok = false;
    if (panel.mode === "done") ok = run(markProphyStepDone, { ...bdSubmit(panel.step,count,form),planId: p.id, stepId: panel.step.id, date: s("date"), note: s("note"), lotRef: s("lotRef"), product: s("product") }).ok;
    if (panel.mode === "edit") ok = run(editProphyStep, { planId: p.id, stepId: panel.step.id, dueDate: s("dueDate"), label: s("label"), kind: s("kind") as ProphyKind, product: s("product"), dose: s("dose"), route: s("route"), note: s("note"), products: lines, shiftFollowing: !!form.shift }).ok;
    if (panel.mode === "add") ok = run(addProphyStep, { planId: p.id, step: { dueDate: s("dueDate"), label: s("label"), kind: s("kind") as ProphyKind, product: s("product") || undefined, dose: s("dose") || undefined, route: s("route") || undefined, note: s("note") || undefined, products: lines } }).ok;
    if (panel.mode === "stop") ok = run(closeProphyPlan, { planId: p.id, note: s("note") }).ok;
    if (panel.mode === "model") ok = run(planToProgram, { planId: p.id, name: s("name") }).ok;
    if (ok) setPanel(null);
  };
  const editing = panel && panel.mode !== "stop" && panel.mode !== "model" && panel.mode !== "done";
  return (
    <>
      <AppModal
        isOpen
        onClose={onClose}
        size="xl"
        title={`${p.code} · ${p.name}`}
        description={`${planTarget(db, p)} · début le ${formatDate(p.startDate)} (${p.startLabel})`}
        footer={
          <>
            {p.status === "en_cours" && canFix && <Button variant="ghost" onClick={() => open({ mode: "stop" })}>Arrêter le programme</Button>}
            {p.status === "arrete" && canFix && <Button variant="ghost" onClick={() => run(closeProphyPlan, { planId: p.id, reopen: true })}>Reprendre le programme</Button>}
            {canFix && <Button variant="outline" onClick={() => open({ mode: "model" })}>Enregistrer comme modèle</Button>}
            {toGoogle.length > 0 && <Button variant="outline" onClick={() => run(sendManyToGcal, { items: toGoogle.map((x) => ({ ref: `prophylaxie:${p.id}:${x.id}`, event: eventFromProphyStep(db, p, x, gst.privacy), reminders: sentFor(db, `prophylaxie:${p.id}:${x.id}`, user?.id)?.reminders ?? gst.defaults })) })}>Envoyer à Google Agenda ({toGoogle.length})</Button>}
            <Button variant="outline" startIcon={<PrinterIcon />} onClick={() => setPrint(true)}>Imprimer</Button>
            {p.status !== "arrete" && <Button startIcon={<PlusIcon />} onClick={() => open({ mode: "add" })}>Ajouter une action</Button>}
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-gray-50 px-4 py-3 dark:bg-white/5">
            <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", PLAN_STATUS[p.status].tone)}>{PLAN_STATUS[p.status].label}</span>
            <span className="text-sm text-gray-700 dark:text-gray-300"><strong className="tabular-nums">{prog.done}/{prog.total}</strong> actions faites</span>
            <div className="h-2 min-w-32 flex-1 overflow-hidden rounded-full bg-gray-200 dark:bg-white/10" role="progressbar" aria-valuenow={prog.pct} aria-valuemin={0} aria-valuemax={100} aria-label="Avancement du programme"><div className="h-full rounded-full bg-brand-500" style={{ width: `${prog.pct}%` }} /></div>
            {prog.next && <span className="text-theme-sm text-gray-600 dark:text-gray-400">Prochaine : <strong>{prog.next.label}</strong> le {formatDate(prog.next.dueDate)}</span>}
          </div>
          <BdBird profile={p.bird} steps={p.steps} count={count} start={p.startDate}/><BdSummary live steps={p.steps} count={count}/>
          {cost.lines.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-6 gap-y-1 rounded-2xl border border-brand-200 bg-brand-25 px-4 py-3 text-sm text-gray-800 dark:border-brand-500/30 dark:bg-brand-500/5 dark:text-white/90">
              <span>Coût de la prophylaxie : <strong className="tabular-nums">{formatXOF(cost.total)}</strong></span>
              {count > 1 && <span>Par animal : <strong className="tabular-nums">{formatXOF(cost.perSubject)}</strong> ({count} animaux)</span>}
              <span>Reste à fournir : <strong className="tabular-nums">{formatXOF(cost.remaining)}</strong></span>
              <span className="w-full text-theme-xs text-gray-500">Prix figés le jour de l&apos;application. La fiche imprimée montre les produits principaux et ces coûts, jamais les équivalents.</span>
            </div>
          )}
          {p.note && <p className="whitespace-pre-line rounded-xl bg-yellow-50 px-3 py-2 text-theme-sm text-yellow-900 dark:bg-yellow-500/10 dark:text-yellow-200">{p.note}</p>}

          {panel && (
            <div className="space-y-3 rounded-2xl border border-brand-200 bg-brand-50/50 p-4 dark:border-brand-500/30 dark:bg-brand-500/5">
              <h4 className="text-sm font-semibold text-gray-800 dark:text-white/90">
                {panel.mode === "done" && `Noter comme fait : ${panel.step.label}`}
                {panel.mode === "edit" && `Modifier : ${panel.step.label}`}
                {panel.mode === "add" && "Nouvelle action"}
                {panel.mode === "stop" && "Arrêter le programme"}
                {panel.mode === "model" && "Enregistrer ce programme comme modèle réutilisable"}
              </h4>
              {panel.mode === "done" && panel.step.kind === "vaccination" && p.target !== "patient" && p.farmId && (
                <div className="flex flex-wrap items-center gap-2 rounded-xl bg-white px-3 py-2 text-theme-sm dark:bg-white/5">
                  <span className="text-gray-700 dark:text-gray-300">Le vaccin vient du stock du cabinet ?</span>
                  <Button size="xs" onClick={() => setVacc({ farmId: p.farmId!, lotId: p.lotId, species: p.species, count: p.count?Math.max(1,p.count-(panel.step.fieldCount??0)):undefined, productId: panel.step.productId ?? panel.step.products?.find((l) => l.role === "principal")?.productId, planId: p.id, stepId: panel.step.id, title: `Séance : ${panel.step.label}` })}>Séance avec sortie de stock</Button>
                </div>
              )}
              {panel.mode === "done" && panel.step.kind === "vaccination" && p.target === "patient" && ptn && (
                <div className="flex flex-wrap items-center gap-2 rounded-xl bg-white px-3 py-2 text-theme-sm dark:bg-white/5">
                  <span className="text-gray-700 dark:text-gray-300">Vaccin fait ici, avec un vaccin du stock ?</span>
                  <Button size="xs" onClick={() => setPetVacc(panel.step)}>Fait ici (stock + facture)</Button>
                  <span className="text-theme-xs text-gray-500">Sinon (vaccin apporté ou fait ailleurs), remplissez ci-dessous.</span>
                </div>
              )}
              {panel.mode === "done" && (
                <FormGrid cols={2}>
                  <BdDone step={panel.step} form={form} set={set} count={count}/>
                  <TextField label="Fait le" type="date" value={s("date")} onChange={set("date")} max={today} />
                  <TextField label="Produit utilisé" value={s("product")} onChange={set("product")} />
                  <TextField label="N° de lot du vaccin (facultatif)" value={s("lotRef")} onChange={set("lotRef")} />
                  <TextField label="Remarque (facultatif)" value={s("note")} onChange={set("note")} placeholder={p.target === "patient" ? "Ex. un peu fatigué après l'injection" : "Ex. 3 sujets absents"} />
                </FormGrid>
              )}
              {editing && (
                <>
                  <FormGrid cols={3}>
                    <TextField label="Date prévue" type="date" value={s("dueDate")} onChange={set("dueDate")} />
                    <SelectField label="Type" value={s("kind")} onChange={set("kind")} options={PROPHY_KINDS} />
                    <label>Action<BdText label="Action" value={s("label")} set={set("label")}/></label>
                    <TextField label="Produit" value={s("product")} onChange={set("product")} />
                    <label>Dose<BdText label="Dose" value={s("dose")} set={set("dose")}/></label>
                    <TextField label="Voie" value={s("route")} onChange={set("route")} />
                  </FormGrid>
                  <label>Remarque<BdText label="Remarque" value={s("note")} set={set("note")}/></label>
                  <div>
                    <p className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-300">Produits et coût</p>
                    <ProductLines plan={p} lines={lines} onChange={setLines} count={count} frozen />
                  </div>
                  {panel.mode === "edit" && <CheckField label="Décaler aussi les actions suivantes du même nombre de jours" checked={!!form.shift} onChange={set("shift")} hint="Utile quand une vaccination est reportée : le reste du calendrier suit." />}
                </>
              )}
              {panel.mode === "stop" && <TextAreaField label="Motif (facultatif)" rows={2} value={s("note")} onChange={set("note")} placeholder={p.target === "patient" ? "Animal décédé, déménagement, changement de programme…" : "Animaux vendus, changement de programme…"} />}
              {panel.mode === "model" && <TextField label="Nom du nouveau modèle" value={s("name")} onChange={set("name")} hint="Reprend les actions telles qu'elles sont ici, avec vos modifications, pour les prochains cas." />}
              <div className="flex flex-wrap justify-end gap-2">
                <Button size="sm" variant="outline" onClick={() => setPanel(null)}>Annuler</Button>
                <Button size="sm" onClick={submit}>{panel.mode === "done" ? "Confirmer" : panel.mode === "stop" ? "Arrêter" : "Enregistrer"}</Button>
              </div>
            </div>
          )}

          <ol className="divide-y divide-gray-100 rounded-2xl border border-gray-200 dark:divide-gray-800 dark:border-gray-800">
            {p.steps.map((x) => {
              const st = stepState(x, today);
              return (
                <li key={x.id} className={cn("flex flex-wrap items-start gap-x-3 gap-y-2 px-3 py-3 sm:flex-nowrap", st === "annule" && "opacity-60")}>
                  <div className="w-24 shrink-0">
                    <p className="text-sm font-semibold tabular-nums text-gray-800 dark:text-white/90">{formatDate(x.dueDate)}</p>
                    <p className="text-theme-xs tabular-nums text-gray-500">{dayText(x)}</p>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-1.5">
                      <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", PROPHY_KIND[x.kind].tone)}>{PROPHY_KIND[x.kind].label}</span>
                      <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", STEP_STATE[st].tone)}>{STEP_STATE[st].label}{x.doneDate ? ` le ${formatDate(x.doneDate)}` : ""}</span>
                    </p>
                    <p className="mt-1 text-sm font-medium text-gray-800 dark:text-white/90">{x.label}{x.price ? <span className="font-normal text-gray-500"> · {formatXOF(x.price)}</span> : null}</p>
                    <p className="text-theme-xs text-gray-500">{[x.product, bdInstructions(x), x.route, x.note, x.lotRef && `lot ${x.lotRef}`, x.doneNote, x.doneById && `par ${userName(db, x.doneById)}`].filter(Boolean).join(" · ")}</p>
                    {(x.products ?? []).length > 0 && st !== "annule" && (() => {
                      const prin = (x.products ?? []).filter((l) => l.role === "principal");
                      const eq = (x.products ?? []).filter((l) => l.role === "equivalent");
                      const short = x.status === "a_faire" && prin.some((l) => (stockOf(db, l, establishment?.id, today) ?? 1) < lineUnits(l, count));
                      const badge = (l: ProphyProduct) => {
                        const st2 = stockOf(db, l, establishment?.id, today);
                        if (st2 === undefined) return null;
                        const need = lineUnits(l, count);
                        return <span className={cn("ms-1 rounded-full px-1.5 py-0.5 text-[10px] font-medium", st2 >= need ? "bg-success-50 text-success-700 dark:bg-success-500/10 dark:text-success-300" : st2 > 0 ? "bg-warning-50 text-warning-700 dark:bg-warning-500/10 dark:text-warning-300" : "bg-error-50 text-error-700 dark:bg-error-500/10 dark:text-error-300")}>{st2 >= need ? `stock ${st2}` : st2 > 0 ? `stock ${st2} / ${need}` : "rupture"}</span>;
                      };
                      return (
                        <div className="mt-1.5 space-y-1 text-theme-xs">
                          {prin.map((l) => {
                            const u = l.measure?(x.bandUses?.find(b=>b.id===l.id)?.amount??lineUnits(l,count)*l.measure.capacity)/l.measure.capacity:lineUnits(l,count);
                            const pr = l.measure?.shot??linePrice(db, l, true);
                            return <p key={l.id} className="text-gray-700 dark:text-gray-300">💊 <strong>{l.name}</strong> · {l.measure?Number((u*l.measure.capacity).toFixed(6)):u} {l.measure?.unit??l.unit??"u."}{pr !== undefined ? ` · ${formatXOF(Math.round(bdCharge(l,count,u,pr,x.bandUses?.find(b=>b.id===l.id))))}` : ""}{x.status === "a_faire" && badge(l)}</p>;
                          })}
                          {eq.length > 0 && (
                            <p className={cn("rounded-lg px-2 py-1", short ? "bg-warning-50 text-warning-800 dark:bg-warning-500/10 dark:text-warning-200" : "text-gray-500")}>
                              {short ? "Produit principal insuffisant : proposer " : "Équivalents (interne) : "}
                              {eq.map((l, k) => <span key={l.id}>{k ? ", " : ""}{l.name}{linePrice(db, l, true) !== undefined ? ` (${formatXOF(linePrice(db, l, true)!)} / ${l.unit ?? "u."})` : ""}{badge(l)}</span>)}
                            </p>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                  <div className="flex w-full shrink-0 flex-wrap justify-end gap-1.5 sm:w-auto">
                    {x.status === "a_faire" && p.status !== "arrete" && (
                      <>
                        <Button size="xs" onClick={() => open({ mode: "done", step: x })}>Fait</Button>
                        <Button size="xs" variant="outline" onClick={() => open({ mode: "edit", step: x })}>Modifier / reporter</Button>
                        <Button size="xs" variant="ghost" onClick={() => run(cancelProphyStep, { planId: p.id, stepId: x.id })}>Retirer</Button>
                        <Button size="xs" variant="ghost" onClick={() => setGcal({ ref: `prophylaxie:${p.id}:${x.id}`, event: eventFromProphyStep(db, p, x, gst.privacy) })}>{sentFor(db, `prophylaxie:${p.id}:${x.id}`, user?.id) ? "Google ✓" : "Google Agenda"}</Button>
                      </>
                    )}
                    {x.status === "fait" && canFix && <Button size="xs" variant="ghost" onClick={() => run(undoProphyStep, { planId: p.id, stepId: x.id })}>Annuler la saisie</Button>}
                    {x.status === "annule" && <Button size="xs" variant="ghost" onClick={() => run(cancelProphyStep, { planId: p.id, stepId: x.id, restore: true })}>Rétablir</Button>}
                  </div>
                </li>
              );
            })}
          </ol>
          <p className="text-theme-xs text-gray-500">Une action notée « faite » rejoint l&apos;historique : interventions de l&apos;exploitation, ou carnet de vaccination de l&apos;animal.</p>
        </div>
      </AppModal>
      <GcalModal target={gcal} onClose={() => setGcal(null)} />
      <PrintFrame open={print} onClose={() => setPrint(false)} title={`Prophylaxie ${p.code}`} toolbar={<SheetModeToggle mode={sheet} onChange={setSheet} />}>
        {sheet === "schema" ? <ProphySchemaSheet p={p} /> : <ProphySheet p={p} />}
      </PrintFrame>
      {ptn && petVacc && (
        <VaccinationModal
          patient={ptn}
          isOpen
          onClose={() => setPetVacc(null)}
          onDone={() => setPanel(null)}
          preset={{ planId: p.id, stepId: petVacc.id, label: petVacc.label, productId: petVacc.productId ?? petVacc.products?.find((l) => l.role === "principal")?.productId, nextDue: p.steps.filter((x) => x.status === "a_faire" && x.kind === "vaccination" && x.id !== petVacc.id).sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0]?.dueDate }}
        />
      )}
      <FarmVaccinationModal preset={vacc} onClose={() => setVacc(null)} onDone={() => setPanel(null)} />
    </>
  );
}
