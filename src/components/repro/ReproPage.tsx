"use client";

import Zone, { zoneOpen } from "@/components/common/Zone";
import AppModal from "@/components/common/AppModal";
import ComponentCard from "@/components/common/ComponentCard";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { CheckField, NumberField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useNow } from "@/hooks/useNow";
import { Link } from "@/i18n/navigation";
import { userName } from "@/lib/calc";
import { formatDate, normalize } from "@/lib/format";
import { caseDates, caseSteps, guideValidation, hoursText, labourTimers, reproTotals, stageOf, type ReproStage } from "@/lib/reproCase";
import { guideHash, LIMIT_LABEL, REPRO_GUIDE, REPRO_REPEAT, type LimitKey, type ReproKey, type ReproStep } from "@/lib/reproGuide";
import { validateReproGuide, withdrawReproGuide } from "@/lib/services/reproService";
import { cn } from "@/utils";
import { useState } from "react";
import { Src, StageBadge } from "./parts";
import ReproForm from "./ReproForm";

type Tab = "cours" | "fini" | "bilan" | "reperes";
const TABS: [Tab, string][] = [["cours", "En cours"], ["fini", "Terminés"], ["bilan", "Résultats"], ["reperes", "Repères"]];
const ORDER: ReproStage[] = ["mise_bas", "gestation", "saillie", "prevu", "vide", "suites", "termine", "annule"];
const DAM: Record<ReproKey, string> = { chien: "Chienne", chat: "Chatte", equide: "Jument", bovin: "Vache", ovin: "Brebis", caprin: "Chèvre", porcin: "Truie", lapin: "Lapine" };
const KEYS = Object.keys(REPRO_GUIDE) as ReproKey[];
const when = (s: ReproStep) => s.from === "m" ? `${s.day} j après la saillie` : s.from === "d" ? `${-s.day} j avant la date prévue` : s.day ? `${s.day} j après la naissance` : "Jour de la naissance";

export default function ReproPage() {
  const { db, today, can } = useDemo();
  const now = useNow();
  const [tab, setTab] = useState<Tab>("cours");
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const rows = (db.reproCases ?? []).map((c) => {
    const f = db.patients.find((p) => p.id === c.femaleId), stage = stageOf(db, c);
    return { c, f, male: db.patients.find((p) => p.id === c.maleId)?.name ?? c.maleName, stage, d: caseDates(db, c), next: c.closed || stage === "vide" ? undefined : caseSteps(db, c, today).find((s) => !s.done && (s.late || s.date >= today)), over: !c.closed && labourTimers(db, c, now).some((t) => t.over) };
  }).filter((r) => (tab === "fini") === !!r.c.closed).filter((r) => normalize(`${r.c.code} ${r.f?.name} ${r.male} ${r.f?.species}`).includes(normalize(q))).sort((a, b) => ORDER.indexOf(a.stage) - ORDER.indexOf(b.stage) || (a.d.due ?? "9").localeCompare(b.d.due ?? "9"));
  return (
    <div className="space-y-5">
      <PageBreadcrumb pageTitle="Reproduction" subtitle="De l'accouplement prévu au suivi des petits" trail={[{ label: "Toutes espèces", href: "/reproduction" }]} />
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex max-w-full gap-1 overflow-x-auto rounded-xl bg-gray-100 p-1 dark:bg-white/5" role="tablist">
          {TABS.filter(([k]) => k !== "bilan" || zoneOpen("z:repro-bilans")).map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cn("whitespace-nowrap rounded-lg px-3 py-1.5 text-theme-sm", tab === k ? "bg-white font-medium text-gray-900 shadow-sm dark:bg-gray-800 dark:text-white" : "text-gray-600 dark:text-gray-400")}>{l}</button>)}
        </div>
        {can("patients", "update") && <Button size="sm" variant="accent" className="ms-auto" onClick={() => setOpen(true)}>Prévoir un accouplement</Button>}
      </div>
      {(tab === "cours" || tab === "fini") && (
        <ComponentCard title={tab === "cours" ? "Dossiers en cours" : "Dossiers terminés"}>
          <input aria-label="Chercher un dossier" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher un animal ou un code" className="mb-3 h-10 w-full max-w-sm rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700" />
          {rows.length ? (
            <ul className="divide-y divide-gray-100 dark:divide-gray-800" data-testid="repro-list">
              {rows.map(({ c, f, male, stage, d, next, over }) => (
                <li key={c.id}>
                  <Link href={`/reproduction/${c.id}`} className="grid gap-1 py-3 text-theme-sm hover:bg-gray-50 sm:grid-cols-[1.3fr_auto_1.6fr] sm:items-center sm:gap-4 dark:hover:bg-white/5">
                    <span className="min-w-0"><strong className="font-semibold text-gray-900 dark:text-white">{f?.name ?? "?"}</strong>{male ? ` et ${male}` : ""}<span className="block text-theme-xs text-gray-500">{f?.species} · {c.code}</span></span>
                    <span><StageBadge stage={stage} /></span>
                    <span className="min-w-0 text-gray-600 dark:text-gray-400">
                      {d.birth ? `Naissance le ${formatDate(d.birth)}` : d.due && !c.closed && stage !== "vide" ? `Attendu vers le ${formatDate(d.due)}` : c.plannedOn && stage === "prevu" ? `Prévu le ${formatDate(c.plannedOn)}` : ""}
                      {over ? <span className="block font-medium text-error-600">Attente trop longue : ouvrez le dossier</span> : next && <span className={cn("block text-theme-xs", next.late && "font-medium text-error-600")}>{next.late ? "En retard" : "Prochaine étape"} : {next.label} ({formatDate(next.date)})</span>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className="text-theme-sm text-gray-500">{tab === "cours" ? "Aucun dossier en cours. Prévoyez un accouplement pour commencer." : "Aucun dossier terminé."}</p>}
        </ComponentCard>
      )}
      {tab === "bilan" && <Zone id="z:repro-bilans"><Totals side="femelle" /><Totals side="male" /></Zone>}
      {tab === "reperes" && <Guides />}
      {open && <ReproForm onClose={() => setOpen(false)} />}
    </div>
  );
}

function Totals({ side }: { side: "femelle" | "male" }) {
  const { db } = useDemo();
  const rows = reproTotals(db, side);
  return (
    <ComponentCard title={side === "femelle" ? "Par femelle" : "Par mâle"} desc="Réussite : femelles gestantes sur femelles contrôlées. Pertes : petits du dossier décédés depuis.">
      {rows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-theme-sm tabular-nums" data-testid={`repro-totals-${side}`}>
            <thead className="text-theme-xs text-gray-500"><tr>{[side === "femelle" ? "Femelle" : "Mâle", "Accouplements", "Réussite", "Naissances", "Nés vivants", "Morts-nés", "Pertes"].map((h, i) => <th key={h} className={cn("pb-2 font-medium", i ? "text-end" : "text-start")}>{h}</th>)}</tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.key} className="border-t border-gray-100 dark:border-gray-800">
                <td className="py-2">{r.patientId ? <Link href={`/patients/${r.patientId}`} className="font-medium text-brand-600 hover:underline">{r.name}</Link> : r.name}</td>
                <td className="text-end">{r.mated}</td><td className="text-end">{r.checked ? `${r.pregnant} sur ${r.checked}` : "sans contrôle"}</td><td className="text-end">{r.births}</td><td className="text-end">{r.alive}</td><td className="text-end">{r.stillborn}</td><td className="text-end">{r.lost}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : <p className="text-theme-sm text-gray-500">Rien à afficher pour l&apos;instant.</p>}
    </ComponentCard>
  );
}

function Guides() {
  const { db, user, run } = useDemo();
  const [k, setK] = useState<ReproKey>("chien");
  const [ask, setAsk] = useState(false);
  const g = REPRO_GUIDE[k], v = guideValidation(db, k), isVet = user?.roleId === "dg" || user?.roleId === "vet";
  return (
    <ComponentCard title="Repères par espèce" desc="Dates et délais utilisés par le calendrier et par la mise bas. Un vétérinaire de la clinique les relit et les valide."
      actions={isVet && (v ? <Button size="xs" variant="outline" onClick={() => run(withdrawReproGuide, { key: k })}>Retirer la validation</Button> : <Button size="xs" variant="accent" onClick={() => setAsk(true)}>Relire et valider</Button>)}>
      <div className="mb-3 flex flex-wrap gap-1.5">{KEYS.map((x) => <button key={x} type="button" onClick={() => setK(x)} className={cn("rounded-full border px-3 py-1 text-theme-sm", k === x ? "border-brand-500 bg-brand-50 font-medium text-brand-700" : "border-gray-300 text-gray-600 dark:border-gray-700 dark:text-gray-400")}>{DAM[x]}{guideValidation(db, x) ? " ✓" : ""}</button>)}</div>
      <p className={cn("mb-3 rounded-xl px-3 py-2 text-theme-sm", v ? "bg-success-50 text-success-700" : "bg-warning-50 text-warning-700")} data-testid="repro-guide-state">{v ? `Validé le ${formatDate(v.at.slice(0, 10))} par ${userName(db, v.byId)}.` : "Pas encore validé : les dates s'affichent « à valider » et le message d'urgence au propriétaire reste fermé."}</p>
      <ul className="divide-y divide-gray-100 text-theme-sm dark:divide-gray-800">
        {g.range && <li className="grid gap-x-4 py-2 sm:grid-cols-[12rem_1fr]"><span className="text-gray-500">Durée normale</span><span>{g.range.min} à {g.range.max} jours après la saillie<span className="block"><Src k={g.range.src} /></span></span></li>}
        <li className="grid gap-x-4 py-2 sm:grid-cols-[12rem_1fr]"><span className="text-gray-500">Répéter l&apos;accouplement</span><span>{REPRO_REPEAT[k].text}<span className="block"><Src k={REPRO_REPEAT[k].src} /></span></span></li>
        {g.steps.map((s) => <li key={s.key} className="grid gap-x-4 py-2 sm:grid-cols-[12rem_1fr]"><span className="text-gray-500">{when(s)}</span><span>{s.label}<span className="block"><Src k={s.src} /></span></span></li>)}
        {g.limits.map((l) => <li key={l.key} className="grid gap-x-4 py-2 sm:grid-cols-[12rem_1fr]"><span className="font-medium">Plus de {hoursText(v?.hours[l.key] ?? l.hours)}</span><span>{LIMIT_LABEL[l.key]} : alerte.{l.note ? ` ${l.note}` : ""}<span className="block"><Src k={l.src} /></span></span></li>)}
        {!g.limits.length && <li className="py-2 text-gray-500">Aucun délai d&apos;alerte pendant la mise bas : pas de repère publié retenu.</li>}
      </ul>
      {ask && <ValidateModal k={k} onClose={() => setAsk(false)} />}
    </ComponentCard>
  );
}

function ValidateModal({ k, onClose }: { k: ReproKey; onClose: () => void }) {
  const { run } = useDemo();
  const g = REPRO_GUIDE[k];
  const [mins, setMins] = useState<Partial<Record<LimitKey, number>>>(() => Object.fromEntries(g.limits.map((l) => [l.key, Math.round(l.hours * 60)])));
  const [read, setRead] = useState(false);
  const save = () => {
    // 20 min est stocké 0,33 h : on ne garde que ce qui a vraiment changé.
    const hours = Object.fromEntries(g.limits.filter((l) => mins[l.key] !== Math.round(l.hours * 60)).map((l) => [l.key, (mins[l.key] ?? NaN) / 60]));
    if (run(validateReproGuide, { key: k, hash: guideHash(k), hours }).ok) onClose();
  };
  return (
    <AppModal isOpen onClose={onClose} size="md" title={`Valider les repères : ${DAM[k]}`} footer={<><Button size="sm" variant="outline" onClick={onClose}>Annuler</Button><Button size="sm" variant="accent" disabled={!read} onClick={save}>Valider</Button></>}>
      <div className="space-y-3">
        {g.limits.length > 0 && <p className="text-theme-sm text-gray-600">Délais d&apos;alerte, en minutes. Corrigez-les si votre pratique diffère.</p>}
        {g.limits.map((l) => <NumberField key={l.key} label={LIMIT_LABEL[l.key]} value={mins[l.key] ?? NaN} onChange={(x) => setMins({ ...mins, [l.key]: x })} min={1} suffix="min" />)}
        <CheckField label="J'ai relu les dates, les délais et leurs sources pour cette espèce." checked={read} onChange={setRead} />
      </div>
    </AppModal>
  );
}
