"use client";

import Zone, { zoneOpen } from "@/components/common/Zone";
import AppModal from "@/components/common/AppModal";
import ComponentCard from "@/components/common/ComponentCard";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { TextField } from "@/components/form/Field";
import DecimalInput from "@/components/form/input/DecimalInput";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useNow } from "@/hooks/useNow";
import { Link } from "@/i18n/navigation";
import { clientName, userName } from "@/lib/calc";
import { REPRO_REPEAT } from "@/lib/reproGuide";
import { addDays, formatDate, formatXOF } from "@/lib/format";
import { waNumber } from "@/lib/followup";
import { waText } from "@/lib/humanText";
import { addHours, matingAt, matingRank, plannedOf, whenText, caseDates, caseSteps, CHECKS, DOG_WINDOWS, guideOf, guideValidation, heatOfCase, hoursText, labourTimers, litterOfCase, ownerCalendarText, ownerLabourText, readiness, stageOf, suggestDayZero } from "@/lib/reproCase";
import CountStepper from "@/components/common/CountStepper";
import { matingsText, matingTotal } from "@/lib/repro";
import { signed } from "@/lib/messageSignature";
import { setMatingCount, setPregnancy } from "@/lib/services/heatService";
import * as S from "@/lib/services/reproService";
import type { Patient, ReproBirth, ReproCase } from "@/lib/types";
import { profileOf, youngNameOf } from "@/lib/young";
import { cn } from "@/utils";
import { useState } from "react";
import { MARKS } from "../litters/LitterModal";
import { Points, Src, StageBadge } from "./parts";
import ReproForm, { AGREEMENTS } from "./ReproForm";

const inp = "mt-0.5 block h-10 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700 dark:bg-gray-900";
const lab = "text-theme-xs text-gray-600 dark:text-gray-400";
const SEX: Record<ReproBirth["sex"], string> = { male: "Mâle", femelle: "Femelle", inconnu: "Sexe ?" };
const STATE: Record<ReproBirth["state"], string> = { vivant: "Vivant", faible: "Faible", mort: "Mort-né" };
const clock = (at: string, ref?: string) => `${at.slice(11, 16).replace(":", " h ")}${ref && at.slice(0, 10) !== ref.slice(0, 10) ? ` (${formatDate(at.slice(0, 10))})` : ""}`;

function Side({ title, p, name }: { title: string; p?: Patient; name?: string }) {
  const { db } = useDemo();
  return (
    <div className="min-w-0">
      <p className="text-theme-xs text-gray-500">{title}</p>
      {p ? <Link href={`/patients/${p.id}`} className="font-semibold text-brand-600 hover:underline">{p.name}</Link> : <p className="font-semibold">{name ?? "À choisir"}</p>}
      {p && <p className="text-theme-xs text-gray-500">{p.breed || p.species} · {clientName(db, p.ownerId)}</p>}
    </div>
  );
}

export default function ReproCasePage({ id }: { id: string }) {
  const { db, run, can, user } = useDemo();
  const c = (db.reproCases ?? []).find((x) => x.id === id);
  const [edit, setEdit] = useState(false);
  const [stop, setStop] = useState<string | null>(null);
  if (!c) return <div className="space-y-5"><PageBreadcrumb pageTitle="Dossier de reproduction" trail={[{ label: "Reproduction", href: "/reproduction" }]} /><p className="text-theme-sm text-gray-500">Dossier introuvable.</p></div>;
  const f = db.patients.find((p) => p.id === c.femaleId), m = db.patients.find((p) => p.id === c.maleId);
  const stage = stageOf(db, c), d = caseDates(db, c), g = guideOf(f), litter = litterOfCase(db, c, d.matedOn);
  const write = can("patients", "update") && !c.closed;
  const isVet = user?.roleId === "dg" || user?.roleId === "vet";
  const before = stage === "prevu" || stage === "saillie";
  return (
    <div className="space-y-5" data-testid="repro-case">
      <PageBreadcrumb pageTitle={`${f?.name ?? "?"}${m || c.maleName ? ` et ${m?.name ?? c.maleName}` : ""}`} subtitle={`Dossier de reproduction ${c.code}`} trail={[{ label: "Reproduction", href: "/reproduction" }]} />
      <ComponentCard title="En bref" actions={<div className="flex flex-wrap gap-2">
        {write && stage !== "mise_bas" && stage !== "suites" && <Button size="xs" variant="outline" onClick={() => setEdit(true)}>Modifier</Button>}
        {write && (stage === "suites" || stage === "vide") && <Button size="xs" variant="outline" onClick={() => run(S.closeRepro, { id, result: "termine" })}>Clore le dossier</Button>}
        {write && ["prevu", "saillie", "gestation"].includes(stage) && <Button size="xs" variant="outline" onClick={() => setStop("")}>Arrêter</Button>}
        {c.closed && isVet && <Button size="xs" variant="outline" onClick={() => run(S.reopenRepro, { id })}>Rouvrir</Button>}
      </div>}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Side title="Femelle" p={f} /><Side title="Mâle" p={m} name={c.maleName} />
          <div><p className="text-theme-xs text-gray-500">Étape</p><StageBadge stage={stage} />{c.closed && <p className="mt-1 text-theme-xs text-gray-500">Le {formatDate(c.closed.at.slice(0, 10))} par {userName(db, c.closed.byId)}{c.closed.reason ? ` : ${c.closed.reason}` : ""}</p>}</div>
          <div data-testid="repro-due">
            <p className="text-theme-xs text-gray-500">{d.birth ? "Naissance" : d.due ? "Naissance attendue" : "Date envisagée"}</p>
            <p className="font-semibold">{d.birth ? formatDate(d.birth) : stage === "vide" ? "Aucune" : d.due ? `Vers le ${formatDate(d.due)}` : c.plannedOn ? formatDate(c.plannedOn) : "Non fixée"}</p>
            {!d.birth && stage !== "vide" && d.dueFrom && d.dueTo && <p className="text-theme-xs text-gray-500">Entre le {formatDate(d.dueFrom)} et le {formatDate(d.dueTo)}{d.by === "progesterone" ? ", selon la progestérone" : d.firstMated !== d.matedOn ? ", selon le premier et le dernier accouplement" : ""}</p>}
          </div>
        </div>
        {(c.agreement || c.note) && <p className="mt-3 text-theme-sm text-gray-600 dark:text-gray-400">{c.agreement && <>Accord : {AGREEMENTS[c.agreement.kind].toLowerCase()}{c.agreement.amount != null ? `, ${formatXOF(c.agreement.amount)}` : ""}{c.agreement.note ? ` (${c.agreement.note})` : ""}. </>}{c.note}</p>}
      </ComponentCard>

      {(stage === "mise_bas" || c.labour) && <Labour c={c} write={write} />}
      {before && <Before c={c} write={write} isVet={isVet} />}
      {d.matedOn && <Pregnancy c={c} write={write} />}
      {stage === "vide" && <ComponentCard title="Et maintenant"><p className="text-theme-sm">La femelle n&apos;est pas gestante. Clôturez ce dossier, puis prévoyez un nouvel accouplement aux prochaines chaleurs.</p></ComponentCard>}
      {litter && <ComponentCard title="Les petits"><p className="text-theme-sm">Portée <Link href={`/patients/portees/${litter.id}`} className="font-medium text-brand-600 hover:underline">{litter.code}</Link> : {db.patients.filter((p) => p.litterId === litter.id && p.vitalStatus === "vivant").length} petit(s) en vie, {litter.stillborn} mort(s)-né(s). Pesées, examens, soins et conseils se font dans la portée.</p></ComponentCard>}
      {d.matedOn && stage !== "vide" && <Calendar c={c} write={write} />}
      {g && !guideValidation(db, g.key) && <p className="text-theme-xs text-gray-500">Dates et délais à valider : un vétérinaire les relit dans <Link href="/reproduction" className="underline">Reproduction, onglet Repères</Link>.</p>}
      {edit && <ReproForm edit={c} onClose={() => setEdit(false)} />}
      {stop !== null && (
        <AppModal isOpen onClose={() => setStop(null)} size="sm" title="Arrêter ce dossier" footer={<><Button size="sm" variant="outline" onClick={() => setStop(null)}>Annuler</Button><Button size="sm" variant="danger" disabled={!stop.trim()} onClick={() => { if (run(S.closeRepro, { id, result: "annule", reason: stop }).ok) setStop(null); }}>Arrêter le dossier</Button></>}>
          <TextField label="Pourquoi ?" value={stop} onChange={setStop} placeholder="Avortement, projet abandonné, mâle indisponible…" />
        </AppModal>
      )}
    </div>
  );
}

/** Avant : préparation, progestérone (chienne), saillies. */
function Before({ c, write, isVet }: { c: ReproCase; write: boolean; isVet: boolean }) {
  const { db, run, today } = useDemo();
  const f = db.patients.find((p) => p.id === c.femaleId), g = guideOf(f), h = heatOfCase(db, c);
  const now = useNow();
  const [m, setM] = useState({ date: today, time: "", count: 1, kind: "saillie" as "saillie" | "ia" });
  const [next, setNext] = useState("");
  const [pg, setPg] = useState({ date: today, value: "" });
  const guess = suggestDayZero(c);
  const planned = plannedOf(db, c), repeat = g && REPRO_REPEAT[g.key];
  // Intervalle compté depuis le dernier accouplement prévu ou fait ; sans heure notée, à partir de l'heure actuelle.
  const lastDone = h?.matings.at(-1), base = planned.at(-1)?.at ?? (lastDone ? `${lastDone.date.slice(0, 10)}T${lastDone.time ?? now.slice(11, 16)}` : undefined);
  return (
    <>
      <ComponentCard title="Avant l'accouplement">
        <div className="grid gap-5 md:grid-cols-2">
          <div><p className="mb-2 text-theme-sm font-medium">Vu par Cliva dans les dossiers</p><Points list={readiness(db, c, today)} /></div>
          <div>
            <p className="mb-2 text-theme-sm font-medium">À vérifier par l&apos;équipe</p>
            <ul className="space-y-1.5 text-theme-sm">{CHECKS.filter((x) => !x.only || x.only === g?.key).map((x) => <li key={x.key}><label className="flex cursor-pointer items-start gap-2"><input type="checkbox" className="mt-0.5 size-4 accent-brand-500" disabled={!write} checked={!!c.checks?.[x.key]} onChange={(e) => run(S.setReproCheck, { id: c.id, key: x.key, on: e.target.checked })} />{x.label}</label></li>)}</ul>
          </div>
        </div>
      </ComponentCard>
      {g?.key === "chien" && (
        <Zone id="z:progesterone"><ComponentCard title="Meilleur moment" desc={<>Dosages de progestérone, en ng/mL. <Src k="timing" /></>}>
          {!!c.prog?.length && <ul className="mb-3 flex flex-wrap gap-2 text-theme-sm">{c.prog.map((x) => <li key={x.id} className="rounded-lg border border-gray-200 px-2.5 py-1 tabular-nums dark:border-gray-700">{formatDate(x.date)} : <strong>{x.value.toLocaleString("fr-FR")}</strong>{write && <button type="button" aria-label="Retirer ce dosage" className="ms-2 text-gray-400 hover:text-error-500" onClick={() => run(S.removeProgesterone, { id: c.id, progId: x.id })}>×</button>}</li>)}</ul>}
          {write && <div className="flex flex-wrap items-end gap-2">
            <label className={lab}>Date du dosage<input type="date" max={today} value={pg.date} onChange={(e) => setPg({ ...pg, date: e.target.value })} className={inp} /></label>
            <label className={lab}>Progestérone (ng/mL)<DecimalInput aria-label="Progestérone" value={pg.value} min={0} onChange={(e) => setPg({ ...pg, value: e.target.value })} className={`${inp} w-32`} /></label>
            <Button size="sm" variant="outline" disabled={pg.value === ""} onClick={() => { if (run(S.addProgesterone, { id: c.id, date: pg.date, value: Number(pg.value) }).ok) setPg({ date: today, value: "" }); }}>Noter le dosage</Button>
          </div>}
          {guess && !c.dayZero && <p className="mt-3 rounded-xl bg-warning-50 px-3 py-2 text-theme-sm text-warning-700">Première hausse vue le {formatDate(guess)}. Un second dosage 2 à 3 jours plus tard, au-dessus de 5 ng/mL, confirme l&apos;ovulation. {isVet && write && <button type="button" className="font-medium underline" onClick={() => run(S.setDayZero, { id: c.id, date: guess })}>Retenir comme jour zéro</button>}</p>}
          {c.dayZero && <div className="mt-3 text-theme-sm" data-testid="repro-window"><p>Jour zéro : <strong>{formatDate(c.dayZero)}</strong>{isVet && write && <button type="button" className="ms-2 text-theme-xs text-gray-500 underline" onClick={() => run(S.setDayZero, { id: c.id })}>Retirer</button>}</p><ul className="mt-1.5 space-y-1">{DOG_WINDOWS.map((w) => <li key={w.label}>{w.label} : du {formatDate(addDays(c.dayZero!, w.days[0]))} au {formatDate(addDays(c.dayZero!, w.days[1]))}</li>)}</ul></div>}
        </ComponentCard></Zone>
      )}
      <ComponentCard title="Accouplements" desc={h?.matings.length ? `${matingTotal(h.matings)} en tout. Ajoutez-en autant que nécessaire, avant ou après les avoir notées.` : "Notez combien de fois et quand, puis prévoyez la suite si besoin."}>
        {(!!h?.matings.length || planned.length > 0) && <ol className="mb-4 divide-y divide-gray-100 text-theme-sm dark:divide-gray-800" data-testid="repro-matings">
          {h?.matings.map((x, i) => <li key={x.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
            <span className="size-2 rounded-full bg-success-500" aria-hidden /><strong className="font-medium">{matingsText(x.count ?? 1, x.kind)}</strong>
            <span>le {x.time ? whenText(matingAt(x)) : formatDate(x.date)}{x.male ? ` avec ${x.male}` : ""}</span>
            {write && <span className="ms-auto"><CountStepper label={x.kind === "ia" ? "Nombre d'inséminations" : "Nombre de saillies"} value={x.count ?? 1} onChange={(count) => run(setMatingCount, { patientId: c.femaleId, heatId: h.id, matingId: x.id, count }, { silent: true })} /></span>}
            {write && !h.pregnancy && <button type="button" className="min-h-9 text-theme-xs text-gray-500 underline" onClick={() => run(S.removeReproMating, { id: c.id, matingId: x.id })}>Retirer</button>}
          </li>)}
          {planned.map((x, i) => { const late = x.at <= now.slice(0, 16); return <li key={x.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
            <span className={cn("size-2 rounded-full", late ? "bg-error-500" : "border border-gray-400")} aria-hidden /><strong className="font-medium">{matingRank(db, c, i)}</strong>
            <span className={cn(late && "font-medium text-error-600")}>{late ? "Était prévu" : "Prévu"} le {whenText(x.at)}{x.kind === "ia" ? ", insémination" : ""}</span>
            {write && <span className="ms-auto flex items-center gap-3">{late && <Button size="xs" variant="accent" onClick={() => run(S.addReproMating, { id: c.id, date: x.at.slice(0, 10), time: x.at.slice(11, 16), kind: x.kind, plannedId: x.id })}>Fait à cette heure</Button>}{!late && x.at.slice(0, 10) === today && <Button size="xs" variant="outline" onClick={() => run(S.addReproMating, { id: c.id, date: now.slice(0, 10), time: now.slice(11, 16), kind: x.kind, plannedId: x.id })}>Fait maintenant</Button>}<button type="button" className="min-h-9 text-theme-xs text-gray-500 underline" onClick={() => run(S.cancelPlannedMating, { id: c.id, plannedId: x.id })}>Retirer</button></span>}
          </li>; })}
        </ol>}
        {write && <div className="flex flex-wrap items-end gap-2">
          <label className={lab}>Date<input type="date" max={today} min={h?.date} value={m.date} onChange={(e) => setM({ ...m, date: e.target.value })} className={inp} aria-label="Date de la saillie" /></label>
          <label className={lab}>Heure<input type="time" value={m.time} onChange={(e) => setM({ ...m, time: e.target.value })} className={inp} aria-label="Heure de la saillie" /></label>
          <label className={lab}>Type<select value={m.kind} onChange={(e) => setM({ ...m, kind: e.target.value as "saillie" | "ia" })} className={inp}><option value="saillie">Saillie</option><option value="ia">Insémination</option></select></label>
          <span className={lab}>Combien de fois<span className="mt-0.5 block"><CountStepper label="Combien de fois" value={m.count} onChange={(count) => setM({ ...m, count })} /></span></span>
          <Button size="sm" variant={h?.matings.length ? "outline" : "accent"} onClick={() => { if (run(S.addReproMating, { id: c.id, date: m.date, time: m.time || undefined, count: m.count, kind: m.kind }).ok) setM({ ...m, time: "", count: 1 }); }}>{h?.matings.length ? "Ajouter" : "Noter l'accouplement"}</Button>
        </div>}
        {write && repeat && (
          <div className="mt-4 rounded-xl border border-gray-200 p-3 dark:border-gray-700" data-testid="repro-next">
            <p className="text-theme-sm font-medium">Prévoir le {matingRank(db, c, planned.length)}</p>
            <p className="mt-1 text-theme-sm text-gray-600 dark:text-gray-400">{repeat.text} <Src k={repeat.src} /></p>
            <div className="mt-3 flex flex-wrap items-end gap-2">
              {base && [4, 12, 24, 48, 72].map((n) => { const at = addHours(base, n); return <button key={n} type="button" disabled={at <= now.slice(0, 16)} aria-pressed={next === at} onClick={() => setNext(at)} className={cn("h-10 rounded-lg border px-3 text-theme-sm disabled:opacity-40", next === at ? "border-brand-500 bg-brand-50 font-medium text-brand-700" : n === repeat.hours ? "border-brand-400" : "border-gray-300 dark:border-gray-700")}>{n < 48 ? `${n} h après` : `${n / 24} jours après`}</button>; })}
              <label className={lab}>Date et heure<input type="datetime-local" min={now.slice(0, 16)} value={next} onChange={(e) => setNext(e.target.value)} className={inp} aria-label="Date et heure du prochain accouplement" /></label>
              <Button size="sm" disabled={!next} onClick={() => { if (run(S.planMating, { id: c.id, at: next, kind: m.kind }).ok) setNext(""); }}>Prévoir et rappeler</Button>
            </div>
          </div>
        )}
      </ComponentCard>
    </>
  );
}

function Pregnancy({ c, write }: { c: ReproCase; write: boolean }) {
  const { db, run, today, user } = useDemo();
  const now = useNow();
  const h = heatOfCase(db, c), stage = stageOf(db, c), f = db.patients.find((p) => p.id === c.femaleId);
  const [t, setT] = useState({ date: today, result: "gestante" as "gestante" | "vide" | "douteux", method: "échographie" });
  const [again, setAgain] = useState(false);
  const [n, setN] = useState(c.expected?.toString() ?? "");
  if (stage === "suites" || c.closed || stage === "mise_bas") return null;
  const care = write && !!user && ["dg", "vet", "assistant"].includes(user.roleId);
  const res = h?.pregnancy;
  return (
    <ComponentCard title="Gestation" actions={write && stage !== "vide" && <Button size="xs" variant="accent" onClick={() => run(S.startLabour, { id: c.id, at: now })}>La mise bas commence</Button>}>
      {res && <p className="text-theme-sm">{res.result === "gestante" ? "Gestante" : res.result === "vide" ? "Non gestante" : "Douteux, à refaire"} le {formatDate(res.date)}{res.method ? ` (${res.method})` : ""}{care && !again && <button type="button" className="ms-2 text-theme-xs text-gray-500 underline" onClick={() => setAgain(true)}>Refaire un contrôle</button>}</p>}
      {care && (!res || again) && (
        <div className="flex flex-wrap items-end gap-2">
          <label className={lab}>Date du contrôle<input type="date" max={today} value={t.date} onChange={(e) => setT({ ...t, date: e.target.value })} className={inp} /></label>
          <label className={lab}>Résultat<select aria-label="Résultat du contrôle" value={t.result} onChange={(e) => setT({ ...t, result: e.target.value as typeof t.result })} className={inp}><option value="gestante">Gestante</option><option value="vide">Non gestante</option><option value="douteux">Douteux, à refaire</option></select></label>
          <label className={lab}>Méthode<input value={t.method} onChange={(e) => setT({ ...t, method: e.target.value })} className={`${inp} w-40`} /></label>
          <Button size="sm" onClick={() => { if (h && f && run(setPregnancy, { patientId: f.id, heatId: h.id, ...t }).ok) setAgain(false); }}>Enregistrer le contrôle</Button>
        </div>
      )}
      {res?.result === "gestante" && care && <div className="mt-3 flex flex-wrap items-end gap-2"><label className={lab}>Petits comptés (radiographie ou échographie)<input inputMode="numeric" value={n} onChange={(e) => setN(e.target.value.replace(/\D/g, ""))} className={`${inp} w-24`} /></label><Button size="sm" variant="outline" onClick={() => run(S.setExpected, { id: c.id, count: n ? Number(n) : undefined })}>Enregistrer</Button></div>}
    </ComponentCard>
  );
}

/** Mise bas en direct : heures, attentes, petits. */
function Labour({ c, write }: { c: ReproCase; write: boolean }) {
  const { db, run } = useDemo();
  const now = useNow();
  const f = db.patients.find((p) => p.id === c.femaleId)!, l = c.labour!, prof = profileOf(f), kg = prof.weightUnit === "kg", g = guideOf(f)!;
  const alive = l.births.filter((b) => b.state !== "mort");
  const taken = new Set(alive.map((b) => b.mark?.toLowerCase()));
  const free = kg ? Array.from({ length: 21 }, (_, i) => `boucle ${i + 1}`).find((x) => !taken.has(x))! : MARKS.map((x) => `collier ${x.label}`).find((x) => !taken.has(x)) ?? `petit ${alive.length + 1}`;
  const [b, setB] = useState<{ at: string; sex: ReproBirth["sex"]; state: ReproBirth["state"]; mark: string; w: string }>({ at: "", sex: "inconnu", state: "vivant", mark: "", w: "" });
  const [ending, setEnding] = useState(false);
  const timers = labourTimers(db, c, now), one = youngNameOf(f).one.toLowerCase(), ended = !!l.endedAt;
  const from = caseDates(db, c).dueFrom, early = from && l.startedAt.slice(0, 10) < from ? from : undefined;
  const time = b.at || now;
  const add = () => { if (run(S.addBirth, { id: c.id, at: time, sex: b.sex, state: b.state, mark: b.state === "mort" ? undefined : b.mark || free, weightG: b.w ? Number(b.w) * (kg ? 1000 : 1) : undefined }).ok) setB({ at: "", sex: "inconnu", state: "vivant", mark: "", w: "" }); };
  return (
    <ComponentCard title={ended ? "Mise bas" : "Mise bas en cours"} desc={`Commencée à ${clock(l.startedAt, now)}${l.endedAt ? `, terminée à ${clock(l.endedAt, l.startedAt)}` : ""}`}
      actions={write && !ended && (l.births.length ? <Button size="xs" variant="accent" onClick={() => setEnding(true)}>Terminer la mise bas</Button> : <Button size="xs" variant="outline" onClick={() => run(S.cancelLabour, { id: c.id })}>Fausse alerte</Button>)}>
      <div data-testid="repro-labour" className="space-y-4">
        {early && !ended && <p role="alert" className="rounded-xl bg-error-50 px-3 py-2.5 text-theme-sm font-medium text-error-700" data-testid="repro-early">Avant la date normale (à partir du {formatDate(early)}) : prévenez le vétérinaire tout de suite.</p>}
        {timers.map((t) => (
          <div key={t.key} role={t.over ? "alert" : undefined} data-testid={`timer-${t.key}`} className={cn("flex flex-wrap items-baseline gap-x-3 rounded-xl px-3 py-2.5 text-theme-sm", t.over ? "bg-error-50 text-error-700 dark:bg-error-500/10 dark:text-error-400" : "bg-gray-50 dark:bg-white/5")}>
            <strong className="text-lg tabular-nums">{hoursText(t.elapsed)}</strong><span>{t.label}{t.limit != null ? ` (alerte à ${hoursText(t.limit)})` : ""}</span>
            {t.over && <strong className="w-full">Trop long : un vétérinaire doit examiner la mère maintenant.</strong>}
          </div>
        ))}
        {!ended && !guideValidation(db, g.key) && g.limits.length > 0 && <p className="text-theme-xs text-gray-500">Délais à valider par un vétérinaire de la clinique.</p>}
        {write && <div className="flex flex-wrap items-end gap-2">
          {!ended && <label className={lab}>Début<input type="datetime-local" aria-label="Début de la mise bas" max={now} value={l.startedAt} onChange={(e) => e.target.value && run(S.markLabour, { id: c.id, what: "startedAt", at: e.target.value })} className={inp} /></label>}
          {!ended && l.strongAt && <label className={lab}>Efforts forts depuis<input type="datetime-local" aria-label="Efforts forts depuis" max={now} value={l.strongAt} onChange={(e) => run(S.markLabour, { id: c.id, what: "strongAt", at: e.target.value || undefined })} className={inp} /></label>}
          {!ended && !l.births.length && !l.strongAt && g.limits.some((x) => x.key === "first") && <Button size="sm" onClick={() => run(S.markLabour, { id: c.id, what: "strongAt", at: now })}>Elle commence à pousser fort</Button>}
          {l.births.length > 0 && g.limits.some((x) => x.key === "placenta") && (l.placentaAt ? <Button size="sm" variant="outline" onClick={() => run(S.markLabour, { id: c.id, what: "placentaAt" })}>Placenta sorti à {clock(l.placentaAt, now)} : corriger</Button> : <Button size="sm" variant="outline" onClick={() => run(S.markLabour, { id: c.id, what: "placentaAt", at: now })}>Placenta sorti et complet</Button>)}
        </div>}
        <div>
          <p className="mb-2 text-theme-sm font-medium" data-testid="birth-count">{l.births.length} né(s){c.expected ? ` sur ${c.expected} comptés` : ""}, dont {alive.length} vivant(s)</p>
          {l.births.length > 0 && <ol className="divide-y divide-gray-100 text-theme-sm dark:divide-gray-800">{l.births.map((x, i) => (
            <li key={x.id} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 py-2">
              <span className="w-6 text-gray-500 tabular-nums">{i + 1}</span><strong className="tabular-nums">{clock(x.at, l.startedAt)}</strong><span>{SEX[x.sex]}</span>
              <span className={cn(x.state === "mort" ? "text-gray-500" : x.state === "faible" ? "font-medium text-warning-700" : "text-success-700")}>{STATE[x.state]}</span>
              {x.weightG != null && <span className="tabular-nums">{kg ? `${(x.weightG / 1000).toLocaleString("fr-FR")} kg` : `${x.weightG.toLocaleString("fr-FR")} g`}</span>}{x.mark && <span className="text-gray-500">{x.mark}</span>}
              {write && !ended && <button type="button" className="ms-auto text-theme-xs text-gray-500 underline" onClick={() => run(S.removeBirth, { id: c.id, birthId: x.id })}>Retirer</button>}
            </li>
          ))}</ol>}
        </div>
        {write && !ended && (
          <div className="rounded-xl border border-gray-200 p-3 dark:border-gray-700">
            <p className="mb-2 text-theme-sm font-medium">Un {one} vient de naître</p>
            <div className="flex flex-wrap items-end gap-2">
              <label className={lab}>Heure<input type="datetime-local" aria-label="Heure de naissance" value={time.slice(0, 16)} max={now} onChange={(e) => setB({ ...b, at: e.target.value })} className={inp} /></label>
              <label className={lab}>Sexe<select aria-label="Sexe" value={b.sex} onChange={(e) => setB({ ...b, sex: e.target.value as ReproBirth["sex"] })} className={inp}>{Object.entries(SEX).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              <label className={lab}>État<select aria-label="État" value={b.state} onChange={(e) => setB({ ...b, state: e.target.value as ReproBirth["state"] })} className={inp}>{Object.entries(STATE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              <label className={lab}>Poids ({kg ? "kg" : "g"})<DecimalInput aria-label="Poids de naissance" min={0} value={b.w} onChange={(e) => setB({ ...b, w: e.target.value })} className={`${inp} w-24`} /></label>
              {b.state !== "mort" && <label className={lab}>Marque<input value={b.mark} placeholder={free} onChange={(e) => setB({ ...b, mark: e.target.value })} className={`${inp} w-36`} /></label>}
              <Button size="sm" variant="accent" onClick={add}>Noter ce petit</Button>
            </div>
          </div>
        )}
      </div>
      {ending && (
        <AppModal isOpen onClose={() => setEnding(false)} size="sm" title="Terminer la mise bas" footer={<><Button size="sm" variant="outline" onClick={() => setEnding(false)}>Pas encore</Button><Button size="sm" variant="accent" onClick={() => { if (run(S.endLabour, { id: c.id, at: now }).ok) setEnding(false); }}>Oui, terminer</Button></>}>
          <p className="text-theme-sm">{l.births.length} né(s), dont {alive.length} vivant(s). {alive.length ? "Cliva crée la portée et un dossier par petit vivant." : "Aucune portée ne sera créée."}</p>
          {!!c.expected && l.births.length < c.expected && <p className="mt-3 rounded-xl bg-error-50 px-3 py-2 text-theme-sm font-medium text-error-700">{c.expected} petits étaient comptés : il en manque {c.expected - l.births.length}. Vérifiez avant de terminer.</p>}
        </AppModal>
      )}
    </ComponentCard>
  );
}

function Calendar({ c, write }: { c: ReproCase; write: boolean }) {
  const { db, run, today, can } = useDemo();
  const f = db.patients.find((p) => p.id === c.femaleId)!, owner = db.clients.find((x) => x.id === f.ownerId);
  const steps = caseSteps(db, c, today), next = steps.filter((s) => !s.done && s.date >= today);
  const [msg, setMsg] = useState<string | null>(null);
  const n = owner?.phone ? waNumber(owner.phoneCode, owner.phone) : "", urgent = ownerLabourText(db, c), born = !!caseDates(db, c).birth;
  if (!steps.length) return null;
  return (
    <ComponentCard title="Calendrier" desc="Calculé tout seul à partir des dates notées. Les étapes proches sont aussi rappelées dans les alertes de l'équipe." actions={write && <div className="flex flex-wrap gap-2">
      {can("agenda", "create") && next.length > 0 && <Button size="xs" variant="outline" onClick={() => run(S.reproToAgenda, { id: c.id, steps: next.map((s) => ({ date: s.date, label: s.label })) })}>Tout mettre à l&apos;agenda</Button>}
      {zoneOpen("z:repro-messages") && <>
      <Button size="xs" variant="outline" onClick={() => setMsg(signed(db, ownerCalendarText(db, c, today)))}>Message au propriétaire</Button>
      {!born && <Button size="xs" variant="outline" disabled={!urgent} onClick={() => setMsg(urgent ? signed(db, urgent) : null)}>Quand nous appeler</Button>}</>}
    </div>}>
      <ul className="divide-y divide-gray-100 dark:divide-gray-800" data-testid="repro-steps">
        {steps.map((s) => (
          <li key={s.key} className="py-2.5">
            <label className="flex cursor-pointer items-start gap-3 text-theme-sm">
              <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-brand-500" disabled={!write} checked={!!s.done} onChange={(e) => run(S.toggleReproStep, { id: c.id, key: s.key, done: e.target.checked })} />
              <span className="min-w-0 sm:grid sm:grid-cols-[8.5rem_1fr] sm:gap-3"><span className={cn("block tabular-nums", s.late ? "font-medium text-error-600" : "text-gray-500")}>{formatDate(s.date)}{s.late ? ", en retard" : ""}</span><span className={cn("block", s.done && "text-gray-500 line-through")}>{s.label}</span></span>
            </label>
            <span className="ms-7 block sm:ms-[10.75rem]"><Src k={s.src} /></span>
          </li>
        ))}
      </ul>
      {zoneOpen("z:repro-messages") && !born && !urgent && <p className="mt-2 text-theme-xs text-gray-500">« Quand nous appeler » s&apos;ouvre dès que les délais de cette espèce sont validés.</p>}
      {msg !== null && (
        <AppModal isOpen onClose={() => setMsg(null)} size="md" title={`Message à ${clientName(db, f.ownerId)}`} footer={<><Button size="sm" variant="outline" onClick={() => setMsg(null)}>Fermer</Button>{n ? <a href={`https://wa.me/${n}?text=${waText(msg)}`} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center rounded-lg bg-success-600 px-4 text-sm font-medium text-white hover:bg-success-700">Ouvrir WhatsApp</a> : <span className="text-theme-xs text-gray-500">Pas de numéro dans la fiche client.</span>}</>}>
          <textarea aria-label="Texte du message" value={msg} onChange={(e) => setMsg(e.target.value)} rows={14} className="w-full rounded-lg border border-gray-300 bg-transparent p-3 text-sm dark:border-gray-700" />
        </AppModal>
      )}
    </ComponentCard>
  );
}
