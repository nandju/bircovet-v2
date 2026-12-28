"use client";

import AddToAgendaButton from "@/components/agenda/AddToAgendaButton";
import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { formatDate } from "@/lib/format";
import { baseRole } from "@/lib/permissions";
import { forecast, HEAT_METHODS, heatsOf } from "@/lib/repro";
import CountStepper from "@/components/common/CountStepper";
import { matingsText } from "@/lib/repro";
import { setMatingCount } from "@/lib/services/heatService";
import { addHeat, addMating, deleteHeat, saveReproRefs, setPregnancy } from "@/lib/services/heatService";
import type { HeatRecord, Patient } from "@/lib/types";
import { profileOf, reproRefs } from "@/lib/young";
import { cn } from "@/utils";
import { useState } from "react";

const inp = "h-9 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700 dark:bg-gray-900";
const PREG: Record<string, string> = { gestante: "Gestante", vide: "Vide", douteux: "Douteux, à refaire" };

/** Suivi des chaleurs d'une femelle : épisodes, saillies ou IA, diagnostic de gestation, dates prévues. */
export default function HeatCard({ patient }: { patient: Patient }) {
  const { db, run, today, can, user } = useDemo();
  const prof = profileOf(patient);
  const [adding, setAdding] = useState(false);
  const [h, setH] = useState({ date: today, endDate: "", signs: new Set<string>(), other: "", method: "observation" as HeatRecord["method"], result: "", note: "" });
  const [mating, setMating] = useState<{ heatId: string; date: string; time: string; count: number; kind: "saillie" | "ia"; male: string } | null>(null);
  const [preg, setPreg] = useState<{ heatId: string; date: string; result: "gestante" | "vide" | "douteux"; method: string } | null>(null);
  const [refs, setRefs] = useState<{ cycle: string; gestation: string } | null>(null);
  if (patient.sex !== "femelle" || prof.mode === "lot" || patient.vitalStatus !== "vivant") return null;
  const list = heatsOf(patient);
  const f = forecast(db, patient);
  const r = reproRefs(db.settings, prof.key);
  const canEdit = can("patients", "update");
  const isVet = !!user && ["dg", "vet"].includes(baseRole(user.roleId));
  const toggleSign = (s: string) => setH((x) => { const n = new Set(x.signs); if (n.has(s)) n.delete(s); else n.add(s); return { ...x, signs: n }; });
  const save = () => {
    const signs = [...h.signs, ...h.other.split(",").map((s) => s.trim()).filter(Boolean)];
    if (run(addHeat, { patientId: patient.id, date: h.date, endDate: h.endDate || undefined, signs, method: h.method, result: h.result, note: h.note }).ok) {
      setAdding(false);
      setH({ date: today, endDate: "", signs: new Set(), other: "", method: "observation", result: "", note: "" });
    }
  };
  const summary = f.pregnant ? "Gestante" : list[0] ? `Dernières chaleurs le ${formatDate(list[0].date)}` : "Aucun épisode";
  return (
    <ComponentCard title="Chaleurs et reproduction" collapsible="open" foldKey="patient-chaleurs" summary={summary}
      actions={canEdit && !adding && <Button size="xs" variant="accent" onClick={() => setAdding(true)}>Noter des chaleurs</Button>}>
      <div className="space-y-3" data-testid="heat-card">
        {(f.nextHeat || f.birth) && (
          <div className="flex flex-wrap gap-2">
            {f.birth && (
              <div className="flex items-center gap-2 rounded-xl border border-brand-200 bg-brand-50 px-3 py-2 text-theme-sm dark:border-brand-500/30 dark:bg-brand-500/10">
                <span>Mise bas prévue vers le <strong>{formatDate(f.birth)}</strong> <span className="text-theme-xs text-gray-500">({f.gestationDays} j après la saillie du {formatDate(f.matedOn!)})</span></span>
                <AddToAgendaButton date={f.birth} title={`Mise bas prévue : ${patient.name}`} patientId={patient.id} clientId={patient.ownerId} />
              </div>
            )}
            {f.nextHeat && (
              <div className="flex items-center gap-2 rounded-xl border border-gray-200 px-3 py-2 text-theme-sm dark:border-gray-700">
                <span>Prochaines chaleurs attendues vers le <strong>{formatDate(f.nextHeat)}</strong></span>
                <AddToAgendaButton date={f.nextHeat} title={`Chaleurs attendues : ${patient.name}`} patientId={patient.id} clientId={patient.ownerId} />
              </div>
            )}
          </div>
        )}
        {adding && (
          <div className="space-y-2 rounded-2xl border border-gray-200 p-3 dark:border-gray-800">
            <div className="flex flex-wrap gap-2 text-theme-xs text-gray-600">
              <label>Début<input type="date" value={h.date} max={today} onChange={(e) => setH({ ...h, date: e.target.value })} className={`${inp} mt-0.5 block`} /></label>
              <label>Fin (facultatif)<input type="date" value={h.endDate} max={today} onChange={(e) => setH({ ...h, endDate: e.target.value })} className={`${inp} mt-0.5 block`} /></label>
              <label>Repérées par<select value={h.method} onChange={(e) => setH({ ...h, method: e.target.value as HeatRecord["method"] })} className={`${inp} mt-0.5 block`}>{Object.entries(HEAT_METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              {h.method !== "observation" && <label className="min-w-40 flex-1">Résultat<input value={h.result} onChange={(e) => setH({ ...h, result: e.target.value })} placeholder="valeur, stade du frottis…" className={`${inp} mt-0.5 block w-full`} /></label>}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {prof.heatSigns.map((s) => <button key={s} type="button" onClick={() => toggleSign(s)} className={cn("rounded-full border px-2.5 py-0.5 text-xs", h.signs.has(s) ? "border-brand-500 bg-brand-50 text-brand-700" : "border-gray-300 text-gray-600")}>{s}</button>)}
            </div>
            <input aria-label="Autres signes" value={h.other} onChange={(e) => setH({ ...h, other: e.target.value })} placeholder="Autres signes, séparés par des virgules" className={`${inp} w-full`} />
            <input aria-label="Note" value={h.note} onChange={(e) => setH({ ...h, note: e.target.value })} placeholder="Note (facultatif)" className={`${inp} w-full`} />
            <div className="flex gap-2"><Button size="sm" variant="accent" onClick={save}>Enregistrer</Button><Button size="sm" variant="outline" onClick={() => setAdding(false)}>Annuler</Button></div>
          </div>
        )}
        {list.length ? (
          <ul className="space-y-2">
            {list.map((x) => (
              <li key={x.id} className="rounded-2xl border border-gray-200 p-3 text-theme-sm dark:border-gray-800">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="font-medium text-gray-900 dark:text-white">{formatDate(x.date)}{x.endDate ? ` au ${formatDate(x.endDate)}` : ""}</span>
                  <span className="text-theme-xs text-gray-500">{HEAT_METHODS[x.method]}{x.result ? ` : ${x.result}` : ""}</span>
                  {x.pregnancy && <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", x.pregnancy.result === "gestante" ? "bg-success-50 text-success-700" : x.pregnancy.result === "vide" ? "bg-gray-100 text-gray-700" : "bg-warning-50 text-warning-700")}>{PREG[x.pregnancy.result]} ({formatDate(x.pregnancy.date)}{x.pregnancy.method ? `, ${x.pregnancy.method}` : ""})</span>}
                  {isVet && <button type="button" className="ms-auto text-theme-xs text-error-600" onClick={() => run(deleteHeat, { patientId: patient.id, heatId: x.id })}>Supprimer</button>}
                </div>
                {x.signs.length > 0 && <p className="mt-1 text-theme-xs text-gray-600">Signes : {x.signs.join(", ")}</p>}
                {x.note && <p className="text-theme-xs text-gray-600">{x.note}</p>}
                {x.matings.length > 0 && <ul className="mt-1.5 space-y-1 text-theme-xs">{x.matings.map((m) => <li key={m.id} className="flex flex-wrap items-center gap-2"><span>{matingsText(m.count ?? 1, m.kind)} le {formatDate(m.date)}{m.time ? ` à ${m.time.replace(":", " h ")}` : ""}{m.male ? ` (${m.male})` : ""}</span>{canEdit && <CountStepper label="Nombre de saillies" value={m.count ?? 1} onChange={(count) => run(setMatingCount, { patientId: patient.id, heatId: x.id, matingId: m.id, count }, { silent: true })} />}</li>)}</ul>}
                {canEdit && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Button size="xs" variant="outline" onClick={() => setMating({ heatId: x.id, date: today, time: "", count: 1, kind: "saillie", male: "" })}>+ Saillie ou IA</Button>
                    {x.matings.length > 0 && <Button size="xs" variant="outline" onClick={() => setPreg({ heatId: x.id, date: today, result: "gestante", method: "" })}>Diagnostic de gestation</Button>}
                  </div>
                )}
                {mating?.heatId === x.id && (
                  <div className="mt-2 flex flex-wrap items-end gap-2 text-theme-xs text-gray-600">
                    <label>Date<input type="date" value={mating.date} min={x.date} max={today} onChange={(e) => setMating({ ...mating, date: e.target.value })} className={`${inp} mt-0.5 block`} /></label>
                    <label>Heure<input type="time" value={mating.time} onChange={(e) => setMating({ ...mating, time: e.target.value })} className={`${inp} mt-0.5 block`} /></label>
                    <label>Type<select value={mating.kind} onChange={(e) => setMating({ ...mating, kind: e.target.value as "saillie" | "ia" })} className={`${inp} mt-0.5 block`}><option value="saillie">Saillie</option><option value="ia">Insémination</option></select></label>
                    <span>Combien de fois<span className="mt-0.5 block"><CountStepper label="Combien de fois" value={mating.count} onChange={(count) => setMating({ ...mating, count })} /></span></span>
                    <label>Mâle ou semence<input value={mating.male} onChange={(e) => setMating({ ...mating, male: e.target.value })} className={`${inp} mt-0.5 block w-40`} /></label>
                    <Button size="xs" onClick={() => { if (run(addMating, { patientId: patient.id, heatId: x.id, date: mating.date, time: mating.time || undefined, count: mating.count, kind: mating.kind, male: mating.male }).ok) setMating(null); }}>Ajouter</Button>
                  </div>
                )}
                {preg?.heatId === x.id && (
                  <div className="mt-2 flex flex-wrap items-end gap-2 text-theme-xs text-gray-600">
                    <label>Date<input type="date" value={preg.date} max={today} onChange={(e) => setPreg({ ...preg, date: e.target.value })} className={`${inp} mt-0.5 block`} /></label>
                    <label>Résultat<select value={preg.result} onChange={(e) => setPreg({ ...preg, result: e.target.value as "gestante" | "vide" | "douteux" })} className={`${inp} mt-0.5 block`}>{Object.entries(PREG).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
                    <label>Méthode<input value={preg.method} onChange={(e) => setPreg({ ...preg, method: e.target.value })} placeholder="échographie, palpation…" className={`${inp} mt-0.5 block w-40`} /></label>
                    <Button size="xs" onClick={() => { if (run(setPregnancy, { patientId: patient.id, heatId: x.id, date: preg.date, result: preg.result, method: preg.method }).ok) setPreg(null); }}>Enregistrer</Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : !adding && <p className="text-theme-sm text-gray-500">Aucun épisode noté. Notez chaque période de chaleurs : Cliva prévoit les suivantes et la date de mise bas après une saillie.</p>}
        <div className="rounded-xl bg-gray-50 p-2.5 text-theme-xs text-gray-600 dark:bg-white/5 dark:text-gray-400">
          <p>
            Repères {r.custom ? "de la clinique" : "usuels, à valider"} : {r.cycleDays ? `cycle d'environ ${r.cycleDays} jours` : "pas de cycle à prévoir"}{r.gestationDays ? `, gestation d'environ ${r.gestationDays} jours` : ""}. {prof.cycleNote}
            {isVet && !refs && <button type="button" className="ms-1 text-brand-600 underline" onClick={() => setRefs({ cycle: r.cycleDays?.toString() ?? "", gestation: r.gestationDays?.toString() ?? "" })}>Modifier</button>}
          </p>
          {refs && (
            <div className="mt-2 flex flex-wrap items-end gap-2">
              <label>Cycle (jours)<input inputMode="numeric" value={refs.cycle} onChange={(e) => setRefs({ ...refs, cycle: e.target.value })} className="mt-0.5 block h-8 w-20 rounded-lg border border-gray-300 bg-transparent px-2 dark:border-gray-700" /></label>
              <label>Gestation (jours)<input inputMode="numeric" value={refs.gestation} onChange={(e) => setRefs({ ...refs, gestation: e.target.value })} className="mt-0.5 block h-8 w-20 rounded-lg border border-gray-300 bg-transparent px-2 dark:border-gray-700" /></label>
              <Button size="xs" onClick={() => { if (run(saveReproRefs, { species: patient.species, cycleDays: Number(refs.cycle) || undefined, gestationDays: Number(refs.gestation) || undefined }).ok) setRefs(null); }}>Enregistrer pour l&apos;espèce</Button>
              <button type="button" className="text-gray-500 underline" onClick={() => setRefs(null)}>Annuler</button>
            </div>
          )}
        </div>
      </div>
    </ComponentCard>
  );
}
