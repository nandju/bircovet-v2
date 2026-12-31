"use client";
import CountStepper from "@/components/common/CountStepper";
import {birdPreset} from "@/lib/bandDose";
import {lotHeadcount} from "@/lib/care";
import {BdBird,BdLibrary} from "../prophylaxis/BandTools";
import {necText} from "@/lib/condition";
import {ConditionField} from "@/components/common/ConditionField";
import { groupOptions,groupIdentity,GroupRations } from "@/components/common/WorkTools";
import { FarmIcon } from "./FarmIcon";

import { DriveFolderLink } from "@/components/common/DriveLink";
import { AreaChart } from "@/components/charts/AppCharts";
import ComponentCard from "@/components/common/ComponentCard";
import { FormGrid, NumberField, SelectField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { estimateWeight, hasBarymetry } from "@/lib/barymetry";
import RuminantWeight from "@/components/common/RuminantWeight";
import { ruminantGroup, type WeightBasis } from "@/lib/breedWeight";
import { waNumber } from "@/lib/followup";
import { formatDate } from "@/lib/format";
import { waText } from "@/lib/humanText";
import { addDays, batchStats, REPRO_PROTOCOLS } from "@/lib/reproProtocols";
import { addFeedLog, closeReproBatch, createReproBatch, removeFeedLog, removeHerdWeighing, saveHerdWeighing, updateReproFemale, weighingTotals } from "@/lib/services/herdTrackingService";
import type { Farm, ReproBatch, ReproResult } from "@/lib/types";
import { cn } from "@/utils";
import { useMemo, useState } from "react";

const inp = "h-9 w-full rounded-lg border border-gray-300 bg-transparent px-2.5 text-sm dark:border-gray-700 dark:bg-gray-900";
const n1 = (x?: number, d = 1) => (x === undefined || !Number.isFinite(x) ? "—" : x.toLocaleString("fr-FR", { maximumFractionDigits: d }));
const todayIso = () => new Date().toISOString().slice(0, 10);

/** Suivi à distance d'un élevage : relevés d'aliment, d'eau et de poids ; poids du cheptel ; reproduction par lot. */
export default function FarmTrackingTab({ farm }: { farm: Farm }) {
  return (
    <div className="space-y-4">
      <FeedLogsSection farm={farm} />
      <HerdWeightSection farm={farm} />
      <ReproSection farm={farm} />
    </div>
  );
}

/* ---------------- Relevés aliment, eau, poids ---------------- */

function FeedLogsSection({ farm }: { farm: Farm }) {
  const { db, run, can } = useDemo();
  const lots = farm.lots.filter((l) => l.status === "actif");
  const logs = (db.feedLogs ?? []).filter((l) => l.farmId === farm.id);
  const subjects = [...new Set([...lots.map((l) => l.name), ...groupOptions(farm), ...(db.farmRations??[]).filter(r=>r.farmId===farm.id&&r.groupLabel).map(r=>r.groupLabel!), ...logs.map((l) => l.subject)])];
  const [subject, setSubject] = useState(subjects[0] ?? "");
  const recipient=groupIdentity(farm,subject);
  const lot = lots.find((l) => l.id===recipient?.lotId || l.name === subject);
  const [f, setF] = useState({ date: todayIso(), headcount: NaN, feedKg: NaN, waterL: NaN, avgWeightKg: NaN, morts: NaN, note: "" });
  const mine = logs.filter((l) => l.subject === subject).sort((a, b) => a.date.localeCompare(b.date));
  const per = (v?: number, h?: number) => (v !== undefined && h ? v / h : v);
  const last = mine.at(-1);
  const prev = mine.slice(-4, -1);
  const drop = (k: "feedKg" | "waterL") => {
    if (!last || last[k] === undefined || prev.length < 2) return undefined;
    const avg = prev.reduce((t, x) => t + (per(x[k], x.headcount) ?? 0), 0) / prev.length;
    const now = per(last[k], last.headcount) ?? 0;
    return avg > 0 && now < avg * 0.8 ? Math.round((1 - now / avg) * 100) : undefined;
  };
  const alerts = [drop("feedKg") && `Aliment en baisse de ${drop("feedKg")} % par rapport aux relevés précédents.`, drop("waterL") && `Eau en baisse de ${drop("waterL")} % par rapport aux relevés précédents.`].filter(Boolean) as string[];
  const wa = farm.managerPhone ? waNumber(undefined, farm.managerPhone) : "";
  const ask = `Bonjour ${farm.managerName}, pour le suivi de ${subject || "vos animaux"}, envoyez-nous chaque jour :\n- effectif présent\n- aliment distribué (kg)\n- eau bue (litres)\n- morts du jour\n- poids moyen si pesée\nMerci.${db.settings.clinicName ? `\n${db.settings.clinicName}` : ""}`;
  const save = () => {
    const r = run(addFeedLog, {
      farmId: farm.id,
      lotId: lot?.id,
      subject, recipient,
      species: recipient?.species??lot?.species ?? "",
      date: f.date,
      headcount: Number.isFinite(f.headcount) ? f.headcount : last?.headcount,
      feedKg: Number.isFinite(f.feedKg) ? f.feedKg : undefined,
      waterL: Number.isFinite(f.waterL) ? f.waterL : undefined,
      avgWeightKg: Number.isFinite(f.avgWeightKg) ? f.avgWeightKg : undefined,
      morts: Number.isFinite(f.morts) ? f.morts : undefined,
      note: f.note,
    });
    if (r.ok) setF({ ...f, feedKg: NaN, waterL: NaN, avgWeightKg: NaN, morts: NaN, note: "" });
  };
  const labels = mine.map((l) => formatDate(l.date));
  // Petits animaux (volailles, lapins) : par tête en grammes et millilitres, sinon en kg et litres.
  const small = mine.every((l) => (per(l.feedKg, l.headcount) ?? 0) < 1 && (per(l.waterL, l.headcount) ?? 0) < 2);
  const k = small ? 1000 : 1;
  return (
    <ComponentCard collapsible="open" foldKey="farm-feedlogs" title="Relevés : aliment, eau, poids" desc="Saisis au cabinet ou envoyés par l'éleveur (WhatsApp) : Cliva trace les courbes par tête et signale les baisses brutales.">
      <GroupRations farm={farm} subject={subject}/>
      {lot&&lotHeadcount(farm,lot.id)>0&&<BdBird profile={birdPreset([lot.category,lot.name].join(" "))} count={lotHeadcount(farm,lot.id)} steps={[]} start={lot.startDate}/>}
      <BdLibrary logs={mine} count={last?.headcount||(lot&&lotHeadcount(farm,lot.id))||1}/>
      <div className="flex flex-wrap items-end gap-2">
        <label className="block w-56">
          <span className="mb-1 block text-theme-xs font-medium text-gray-600 dark:text-gray-400">Groupe, lot ou animal suivi</span>
          <input list="feedlog-subjects" className={inp} value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Ex. : bande poulets mars" />
          <datalist id="feedlog-subjects">{subjects.map((x) => <option key={x} value={x} />)}</datalist>
        </label>
        <DriveFolderLink folder="elevages" url={farm.driveUrl} label={farm.driveUrl ? farm.code : undefined} className="self-center" />
        {wa && <a className="inline-flex h-9 items-center rounded-lg border border-success-300 px-3 text-sm font-medium text-success-700 hover:bg-success-50 dark:text-success-300" href={`https://wa.me/${wa}?text=${waText(ask)}`} target="_blank" rel="noreferrer">Demander les relevés à {farm.managerName}</a>}
      </div>
      {can("exploitations", "update") && subject && (
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
          <label className="block"><span className="text-theme-xs text-gray-500">Date</span><input type="date" className={inp} value={f.date} max={todayIso()} onChange={(e) => setF({ ...f, date: e.target.value })} /></label>
          <NumberField label="Effectif" value={f.headcount} onChange={(x) => setF({ ...f, headcount: x })} min={0} hint={last?.headcount ? `Dernier : ${last.headcount}` : undefined} />
          <NumberField label="Aliment" suffix="kg" value={f.feedKg} onChange={(x) => setF({ ...f, feedKg: x })} min={0} step={0.1} />
          <NumberField label="Eau" suffix="L" value={f.waterL} onChange={(x) => setF({ ...f, waterL: x })} min={0} step={0.5} />
          <NumberField label="Poids moyen" suffix="kg" value={f.avgWeightKg} onChange={(x) => setF({ ...f, avgWeightKg: x })} min={0} step={0.01} />
          <NumberField label="Morts" value={f.morts} onChange={(x) => setF({ ...f, morts: x })} min={0} />
          <div className="flex items-end"><Button size="sm" onClick={save}>Enregistrer</Button></div>
        </div>
      )}
      {alerts.length > 0 && <div data-testid="feedlog-alert" className="mt-3 rounded-xl bg-error-50 p-3 text-theme-sm text-error-700 dark:bg-error-500/10 dark:text-error-300">{alerts.map((a) => <p key={a} className="font-medium">! {a}</p>)}<p>Vérifiez l&apos;eau (abreuvoirs, pression), la chaleur et l&apos;état des animaux ; une baisse brutale de consommation précède souvent la maladie.</p></div>}
      {mine.length > 0 ? (
        <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
          <div data-testid="feedlog-chart">
            <p className="text-theme-sm font-medium text-gray-700 dark:text-gray-300"><FarmIcon label="Aliment et eau par tête et par jour" />Aliment et eau par tête et par jour</p>
            <AreaChart height={240} labels={labels} series={[{ name: small ? "Aliment (g/tête)" : "Aliment (kg/tête)", data: mine.map((l) => Math.round((per(l.feedKg, l.headcount) ?? 0) * k * 10) / 10) }, { name: small ? "Eau (mL/tête)" : "Eau (L/tête)", data: mine.map((l) => Math.round((per(l.waterL, l.headcount) ?? 0) * k * 10) / 10) }]} />
          </div>
          <div>
            <p className="text-theme-sm font-medium text-gray-700 dark:text-gray-300"><FarmIcon label="Poids moyen et mortalité" />Poids moyen et mortalité</p>
            <AreaChart height={240} labels={labels} series={[{ name: "Poids moyen (kg)", data: mine.map((l) => l.avgWeightKg ?? 0) }, { name: "Morts", data: mine.map((l) => l.morts ?? 0) }]} />
          </div>
          <div className="custom-scrollbar overflow-x-auto xl:col-span-2">
            <table className="min-w-full text-sm">
              <thead><tr className="border-b border-gray-100 text-theme-xs text-gray-500 dark:border-gray-800">{["Date", "Effectif", "Aliment", "Eau", "Eau/aliment", "Poids moyen", "Morts", ""].map((h, i) => <th key={i} className={cn("py-1.5 pe-3 font-medium", i ? "text-end" : "text-start")}><FarmIcon label={h} />{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {[...mine].reverse().slice(0, 15).map((l) => (
                  <tr key={l.id}>
                    <td className="py-1.5 pe-3">{formatDate(l.date)}</td>
                    <td className="py-1.5 pe-3 text-end tabular-nums">{n1(l.headcount, 0)}</td>
                    <td className="py-1.5 pe-3 text-end tabular-nums">{l.feedKg !== undefined ? `${n1(l.feedKg)} kg` : "—"}</td>
                    <td className="py-1.5 pe-3 text-end tabular-nums">{l.waterL !== undefined ? `${n1(l.waterL)} L` : "—"}</td>
                    <td className="py-1.5 pe-3 text-end tabular-nums">{l.feedKg && l.waterL ? n1(l.waterL / l.feedKg, 2) : "—"}</td>
                    <td className="py-1.5 pe-3 text-end tabular-nums">{l.avgWeightKg !== undefined ? `${n1(l.avgWeightKg, 2)} kg` : "—"}</td>
                    <td className="py-1.5 pe-3 text-end tabular-nums">{n1(l.morts, 0)}</td>
                    <td className="py-1.5 text-end">{can("exploitations", "update") && <button type="button" className="text-theme-xs text-gray-400 hover:text-error-600" onClick={() => run(removeFeedLog, { id: l.id })}>Supprimer</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <p className="mt-3 text-theme-sm text-gray-500">Aucun relevé pour ce lot. Saisissez le premier, ou demandez-les à l&apos;éleveur.</p>
      )}
    </ComponentCard>
  );
}

/* ---------------- Poids du cheptel ---------------- */

const DEFAULT_GROUPS = ["Jeunes", "En croissance", "Femelles adultes", "Mâles adultes"];

function HerdWeightSection({ farm }: { farm: Farm }) {
  const { db, run, can } = useDemo();
  const speciesList = [...new Set(farm.lots.map((l) => l.species))];
  const [species, setSpecies] = useState(speciesList[0] ?? "Bovin");
  const [rows, setRows] = useState<{label:string;count:number;sample:string;condition?:import("@/lib/condition").Condition}[]>(DEFAULT_GROUPS.map((label) => ({ label, count: NaN, sample: "" })));
  const [chest, setChest] = useState(NaN);
  const [len, setLen] = useState(NaN);
  const [target, setTarget] = useState(0);
  const [dose, setDose] = useState(NaN);
  const [conc, setConc] = useState(NaN);
  const [unit, setUnit] = useState("mL");
  const parse = (s: string) => s.split(/[;\s]+/).map((x) => Number(x.replace(",", "."))).filter((x) => Number.isFinite(x) && x > 0);
  const groups = rows.map((r) => ({ label: r.label, count: Number.isFinite(r.count) ? r.count : 0, sample: parse(r.sample),condition:r.condition }));
  const tot = weighingTotals({ groups: groups.filter((g) => g.count > 0 && g.sample.length) });
  const [basis, setBasis] = useState<WeightBasis>({});
  const ruminant = !!ruminantGroup(species);
  const add = (kg: number) => setRows(rows.map((r, i) => (i === target ? { ...r, sample: `${r.sample} ${kg}`.trim() } : r)));
  const est = Number.isFinite(chest) ? estimateWeight(species, { chestCm: chest, lengthCm: Number.isFinite(len) ? len : undefined }) : [];
  const history = (db.herdWeighings ?? []).filter((w) => w.farmId === farm.id).sort((a, b) => b.date.localeCompare(a.date));
  const qty = (kg: number) => (Number.isFinite(dose) && Number.isFinite(conc) && conc > 0 ? (kg * dose) / conc : NaN);
  return (
    <ComponentCard collapsible="open" foldKey="farm-herdweight" title="Poids du cheptel par catégorie" desc="Pesez ou mesurez quelques animaux par catégorie : Cliva fait la moyenne et l'étend à l'effectif. Sert à prévoir les produits d'une intervention.">
      <div className="flex flex-wrap items-end gap-3">
        <label className="block w-48"><span className="mb-1 block text-theme-xs text-gray-500">Espèce</span><input list="hw-species" className={inp} value={species} onChange={(e) => {setSpecies(e.target.value);setRows(rows.map(r=>({...r,condition:undefined})))}} /><datalist id="hw-species">{speciesList.map((x) => <option key={x} value={x} />)}</datalist></label>
        {hasBarymetry(species) && (
          <div className="flex flex-wrap items-end gap-2 rounded-xl bg-gray-50 p-2 dark:bg-white/3">
            <NumberField label="Tour de poitrine" suffix="cm" value={chest} onChange={setChest} min={0} />
            <NumberField label="Longueur" suffix="cm" value={len} onChange={setLen} min={0} />
            <SelectField label="Ajouter à" value={String(target)} onChange={(x) => setTarget(Number(x))} options={rows.map((r, i) => ({ value: String(i), label: r.label }))} />
            {!ruminant && <Button size="sm" variant="outline" disabled={!est.length} onClick={() => add(est[0].kg)}>{est.length ? `+ ${est[0].kg} kg estimés` : "Mesures incomplètes"}</Button>}
            {ruminant && <div className="w-full"><RuminantWeight species={species} chestCm={Number.isFinite(chest) ? chest : undefined} lengthCm={Number.isFinite(len) ? len : undefined} basis={basis} onBasis={setBasis} onUse={add} useLabel="Ajouter à la catégorie" /></div>}
          </div>
        )}
      </div>
      <div className="custom-scrollbar mt-3 overflow-x-auto">
        <table data-testid="herd-weight" className="min-w-full text-sm">
          <thead><tr className="border-b border-gray-100 text-theme-xs text-gray-500 dark:border-gray-800">{["Catégorie", "Effectif", "Poids pesés ou estimés (kg)", "Pesés", "Moyenne", "Poids total"].map((h, i) => <th key={h} className={cn("py-1.5 pe-3 font-medium", i >= 3 ? "text-end" : "text-start")}><FarmIcon label={h} />{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
            {rows.map((r, i) => {
              const g = tot.groups.find((x) => x.label === r.label);
              return (
                <tr key={i}>
                  <td className="py-1.5 pe-3"><input aria-label="Catégorie" className={inp} value={r.label} onChange={(e) => setRows(rows.map((x, k) => (k === i ? { ...x, label: e.target.value } : x)))} /></td>
                  <td className="w-24 py-1.5 pe-3"><input aria-label="Effectif" inputMode="numeric" className={cn(inp, "text-end")} value={Number.isFinite(r.count) ? r.count : ""} onChange={(e) => setRows(rows.map((x, k) => (k === i ? { ...x, count: e.target.value === "" ? NaN : Number(e.target.value) } : x)))} /></td>
                  <td className="min-w-56 py-1.5 pe-3"><input aria-label="Poids de l'échantillon" className={inp} value={r.sample} placeholder="Ex. : 210 235 198" onChange={(e) => setRows(rows.map((x, k) => (k === i ? { ...x, sample: e.target.value } : x)))} /></td>
                  <td className="py-1.5 pe-3 text-end tabular-nums">{g?.n ?? 0}</td>
                  <td className="py-1.5 pe-3 text-end tabular-nums">{g ? `${n1(g.mean)} kg` : "—"}</td>
                  <td className="py-1.5 pe-3 text-end font-medium tabular-nums">{g ? `${n1(g.total, 0)} kg` : "—"}</td>
                </tr>
              );
            })}
            <tr className="font-semibold"><td className="py-2 pe-3">Total</td><td className="py-2 pe-3 text-end tabular-nums">{tot.count}</td><td /><td /><td className="py-2 pe-3 text-end tabular-nums">{tot.count ? `${n1(tot.mean)} kg` : "—"}</td><td data-testid="herd-total" className="py-2 pe-3 text-end tabular-nums">{n1(tot.total, 0)} kg</td></tr>
          </tbody>
        </table>
      </div>
      {groups.map((g,i)=>g.count>0&&g.sample.length>0?<div key={i}><strong>{g.label} · {g.sample.length} pesé(s) sur {g.count}</strong><ConditionField species={species} count={g.count} kg={g.sample.reduce((n,x)=>n+x,0)/g.sample.length} value={g.condition} change={condition=>setRows(rows.map((r,j)=>i===j?{...r,condition}:r))}/></div>:null)}
      <button type="button" className="mt-1 text-theme-xs text-brand-600 hover:underline" onClick={() => setRows([...rows, { label: "Autre catégorie", count: NaN, sample: "" }])}>+ Ajouter une catégorie</button>
      <div className="mt-3 rounded-2xl bg-gray-50 p-3 dark:bg-white/3">
        <p className="text-sm font-semibold text-gray-800 dark:text-white/90"><FarmIcon label="Produits et doses" />Prévoir un produit pour l&apos;intervention</p>
        <p className="text-theme-xs text-gray-500">La dose est celle de la notice ou de votre prescription : Cliva ne propose aucune dose.</p>
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-4">
          <NumberField label="Dose" suffix="mg/kg" value={dose} onChange={setDose} min={0} step={0.01} />
          <NumberField label="Concentration" suffix={`mg/${unit}`} value={conc} onChange={setConc} min={0} step={0.01} />
          <SelectField label="Forme" value={unit} onChange={setUnit} options={[{ value: "mL", label: "Liquide (mL)" }, { value: "g", label: "Poudre (g)" }]} />
        </div>
        {Number.isFinite(qty(tot.total)) && (
          <div data-testid="herd-forecast" className="mt-2 text-theme-sm text-gray-700 dark:text-gray-300">
            {tot.groups.filter((g) => g.count > 0).map((g) => <p key={g.label}>{g.label} : {n1(qty(g.total), 1)} {unit}</p>)}
            <p className="font-semibold">Total : {n1(qty(tot.total), 1)} {unit}, plus 10 % de marge : {n1(qty(tot.total) * 1.1, 0)} {unit}</p>
          </div>
        )}
      </div>
      {can("exploitations", "update") && <div className="mt-3"><Button size="sm" disabled={!tot.count} onClick={() => run(saveHerdWeighing, { farmId: farm.id, species, date: todayIso(), groups: groups.filter((g) => g.count > 0) })}>Enregistrer la pesée</Button></div>}
      {history.length > 0 && (
        <div className="mt-4">
          <p className="text-theme-sm font-medium text-gray-700 dark:text-gray-300"><FarmIcon label="Pesées précédentes" />Pesées précédentes</p>
          <ul className="mt-1 divide-y divide-gray-100 text-theme-sm dark:divide-gray-800">
            {history.map((w) => {
              const t = weighingTotals(w);
              return <li key={w.id} className="flex flex-wrap items-center gap-2 py-1.5"><span className="font-medium">{formatDate(w.date)}</span><span>{w.species}</span>{w.groups.map((g,i)=>g.condition&&<span key={i}>{g.label} · {necText(g.condition,g.sample.reduce((n,x)=>n+x,0)/g.sample.length)}</span>)}<span className="text-gray-500">{t.groups.map((g) => `${g.label} ${g.count} × ${n1(g.mean)} kg`).join(" · ")}</span><span className="ms-auto font-semibold tabular-nums">{n1(t.total, 0)} kg</span>{can("exploitations", "update") && <button type="button" className="text-theme-xs text-gray-400 hover:text-error-600" onClick={() => run(removeHerdWeighing, { id: w.id })}>Supprimer</button>}</li>;
            })}
          </ul>
        </div>
      )}
    </ComponentCard>
  );
}

/* ---------------- Reproduction : synchronisation et IA ---------------- */

function ReproSection({ farm }: { farm: Farm }) {
  const { db, run, can } = useDemo();
  const batches = (db.reproBatches ?? []).filter((b) => b.farmId === farm.id).sort((a, b) => b.startDate.localeCompare(a.startDate));
  const [open, setOpen] = useState(false);
  const [pk, setPk] = useState(REPRO_PROTOCOLS[0].key);
  const p = REPRO_PROTOCOLS.find((x) => x.key === pk)!;
  const [start, setStart] = useState(todayIso());
  const [method, setMethod] = useState<"ia" | "saillie">("ia");
  const [semen, setSemen] = useState("");
  const females = useMemo(() => (farm.animals ?? []).filter((a) => a.status === "present" && a.sex === "femelle" && (p.species === "Autre" || a.species.toLowerCase().startsWith(p.species.toLowerCase().slice(0, 4)))).map((a) => a.tag), [farm.animals, p.species]);
  const [list, setList] = useState("");
  const create = () => {
    const r = run(createReproBatch, { farmId: farm.id, species: p.species, protocol: p.label, startDate: start, method, semen, females: list.split(/\n|,/) });
    if (r.ok) { setOpen(false); setList(""); }
  };
  return (
    <ComponentCard collapsible="open" foldKey="farm-repro" title="Reproduction : synchronisation et insémination" desc="Calendrier du protocole, inséminations, contrôle de gestation et mises bas, femelle par femelle, avec les taux du lot." actions={can("exploitations", "update") && <Button size="sm" onClick={() => setOpen(!open)}>{open ? "Fermer" : "Nouveau lot"}</Button>}>
      {open && (
        <div className="mb-4 space-y-3 rounded-2xl bg-gray-50 p-3 dark:bg-white/3">
          <FormGrid>
            <SelectField label="Protocole" value={pk} onChange={setPk} options={REPRO_PROTOCOLS.map((x) => ({ value: x.key, label: x.label }))} className="sm:col-span-2" />
            <label className="block"><span className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">Jour 0</span><input type="date" className={cn(inp, "h-11")} value={start} onChange={(e) => setStart(e.target.value)} /></label>
            <SelectField label="Mise à la reproduction" value={method} onChange={(x) => setMethod(x as "ia" | "saillie")} options={[{ value: "ia", label: "Insémination artificielle" }, { value: "saillie", label: "Saillie" }]} />
            <label className="block sm:col-span-2"><span className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">Semence ou mâle (race, taureau, verrat)</span><input className={cn(inp, "h-11")} value={semen} onChange={(e) => setSemen(e.target.value)} /></label>
            <label className="block sm:col-span-2">
              <span className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">Femelles du lot (une par ligne : boucle, numéro ou nom)</span>
              <textarea rows={4} className="w-full rounded-lg border border-gray-300 bg-transparent p-2.5 text-sm dark:border-gray-700" value={list} onChange={(e) => setList(e.target.value)} />
              {females.length > 0 && <button type="button" className="text-theme-xs text-brand-600 hover:underline" onClick={() => setList(females.join("\n"))}>Reprendre les {females.length} femelle(s) identifiée(s) de l&apos;élevage</button>}
            </label>
          </FormGrid>
          <ProtocolCalendar protocol={p} start={start} />
          <Button size="sm" onClick={create}>Créer le lot</Button>
        </div>
      )}
      {batches.length ? <div className="space-y-4">{batches.map((b) => <BatchCard key={b.id} b={b} />)}</div> : !open && <p className="text-theme-sm text-gray-500">Aucun lot de reproduction pour cet élevage.</p>}
    </ComponentCard>
  );
}

function ProtocolCalendar({ protocol, start }: { protocol: (typeof REPRO_PROTOCOLS)[number]; start: string }) {
  return (
    <div>
      <ol className="flex flex-wrap gap-2">
        {protocol.steps.map((s) => (
          <li key={s.label} className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-theme-xs dark:border-gray-700 dark:bg-gray-900">
            <span className="block font-semibold text-gray-900 dark:text-white">J{s.day >= 0 ? s.day : s.day} · {formatDate(addDays(start, s.day))}</span>
            <span className="text-gray-600 dark:text-gray-400">{s.label}</span>
          </li>
        ))}
        {protocol.gestationDays > 0 && <li className="rounded-xl border border-brand-200 bg-brand-50 px-3 py-2 text-theme-xs dark:border-brand-500/30 dark:bg-brand-500/10"><span className="block font-semibold">Contrôle de gestation dès le {formatDate(addDays(start, protocol.steps.at(-1)!.day + protocol.checkDay))}</span><span>Mise bas attendue vers le {formatDate(addDays(start, Math.max(0, protocol.steps.findLast((x) => /ins[ée]min|reproduction/i.test(x.label))?.day ?? 0) + protocol.gestationDays))}</span></li>}
      </ol>
      <ul className="mt-2 list-disc space-y-0.5 ps-5 text-theme-xs text-gray-600 dark:text-gray-400">{protocol.tips.map((t) => <li key={t}>{t}</li>)}</ul>
      <p className="mt-1 text-[11px] text-gray-500">Étapes et délais seulement : produits et doses selon la prescription du vétérinaire. À valider.{protocol.source.url && <> Source : <a className="text-brand-600 hover:underline" href={protocol.source.url} target="_blank" rel="noopener noreferrer">{protocol.source.label} ↗</a></>}</p>
    </div>
  );
}

const RESULTS: { value: ReproResult; label: string }[] = [
  { value: "gestante", label: "Gestante" },
  { value: "vide", label: "Vide" },
  { value: "avortement", label: "Avortement" },
  { value: "non_controlee", label: "Non contrôlée" },
];

function BatchCard({ b }: { b: ReproBatch }) {
  const { run, can } = useDemo();
  const p = REPRO_PROTOCOLS.find((x) => x.label === b.protocol) ?? REPRO_PROTOCOLS.at(-1)!;
  const st = batchStats(b);
  const edit = can("exploitations", "update") && !b.closed;
  const aiDay = addDays(b.startDate, p.steps.findLast((x) => /ins[ée]min|reproduction/i.test(x.label))?.day ?? 0);
  const upd = (femaleId: string, patch: Parameters<typeof updateReproFemale>[2]["patch"]) => run(updateReproFemale, { batchId: b.id, femaleId, patch });
  const pct = (x?: number) => (x === undefined ? "—" : `${Math.round(x * 100)} %`);
  return (
    <div data-testid="repro-batch" className="rounded-2xl border border-gray-200 p-3 dark:border-gray-800">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-semibold text-gray-900 dark:text-white">{b.protocol}</p>
        <span className="text-theme-xs text-gray-500">J0 {formatDate(b.startDate)} · {b.method === "ia" ? "IA" : "saillie"}{b.semen ? ` · ${b.semen}` : ""}{b.closed ? " · clôturé" : ""}</span>
        {can("exploitations", "update") && <Button size="xs" variant="ghost" className="ms-auto" onClick={() => run(closeReproBatch, { id: b.id, closed: !b.closed })}>{b.closed ? "Rouvrir" : "Clôturer"}</Button>}
      </div>
      <div data-testid="repro-stats" className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {[
          ["Femelles", `${st.total}`],
          ["Mises à la reproduction", `${st.served}`],
          ["Taux de gestation", pct(st.pregnancyRate)],
          ["Taux de mise bas", st.births ? pct(st.birthRate) : "—"],
          ["Nés vivants par mise bas", n1(st.perBirth)],
        ].map(([l, v]) => <div key={l} className="rounded-xl bg-gray-50 p-2 dark:bg-white/3"><p className="text-[11px] text-gray-500"><FarmIcon label={l} />{l}</p><p className="text-lg font-semibold tabular-nums">{v}</p></div>)}
      </div>
      <details className="mt-2"><summary className="cursor-pointer text-theme-xs font-medium text-gray-600"><FarmIcon label="Calendrier" />Calendrier et conseils du protocole</summary><div className="mt-2"><ProtocolCalendar protocol={p} start={b.startDate} /></div></details>
      <div className="custom-scrollbar mt-2 overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead><tr className="border-b border-gray-100 text-theme-xs text-gray-500 dark:border-gray-800">{["Femelle", "Chaleurs vues", b.method === "ia" ? "Inséminations" : "Saillies", "Résultat", "Mise bas", "Nés vivants", "Nés morts"].map((h) => <th key={h} className="py-1.5 pe-3 text-start font-medium"><FarmIcon label={h} />{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
            {b.females.map((f) => (
              <tr key={f.id}>
                <td className="py-1.5 pe-3 font-medium">{f.label}</td>
                <td className="py-1.5 pe-3"><input type="checkbox" aria-label="Chaleurs vues" disabled={!edit} checked={!!f.heatSeen} onChange={(e) => upd(f.id, { heatSeen: e.target.checked })} /></td>
                <td className="py-1.5 pe-3 whitespace-nowrap">
                  {f.services.map((s) => <span key={s} className="me-1 inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-theme-xs text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">{formatDate(s)}{(f.serviceCounts?.[s] ?? 1) > 1 && !edit ? ` × ${f.serviceCounts![s]}` : ""}{edit && <CountStepper label={`Nombre le ${formatDate(s)}`} value={f.serviceCounts?.[s] ?? 1} onChange={(n) => upd(f.id, { serviceCounts: { ...(f.serviceCounts ?? {}), [s]: n } })} />}{edit && <button type="button" aria-label="Retirer" onClick={() => upd(f.id, { services: f.services.filter((x) => x !== s) })}>×</button>}</span>)}
                  {edit && (f.services.includes(aiDay <= todayIso() ? aiDay : todayIso()) ? (
                    <input type="date" aria-label="Autre insémination" className={cn(inp, "inline-block h-7 w-36 text-theme-xs")} max={todayIso()} value="" onChange={(e) => e.target.value && upd(f.id, { services: [...f.services, e.target.value] })} />
                  ) : (
                    <button type="button" className="text-theme-xs text-brand-600 hover:underline" onClick={() => upd(f.id, { services: [...f.services, aiDay <= todayIso() ? aiDay : todayIso()] })}>+ {aiDay <= todayIso() ? formatDate(aiDay) : "aujourd'hui"}</button>
                  ))}
                </td>
                <td className="py-1.5 pe-3"><select aria-label="Résultat" disabled={!edit} className={cn(inp, "h-8 w-36")} value={f.result ?? ""} onChange={(e) => upd(f.id, { result: (e.target.value || undefined) as ReproResult | undefined, resultDate: e.target.value ? todayIso() : undefined })}><option value="">—</option>{RESULTS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}</select></td>
                <td className="py-1.5 pe-3"><input type="date" aria-label="Date de mise bas" disabled={!edit} className={cn(inp, "h-8 w-36")} value={f.birthDate ?? ""} max={todayIso()} onChange={(e) => upd(f.id, { birthDate: e.target.value || undefined })} /></td>
                <td className="py-1.5 pe-3"><input aria-label="Nés vivants" inputMode="numeric" disabled={!edit} className={cn(inp, "h-8 w-16 text-end")} defaultValue={f.bornAlive ?? ""} onBlur={(e) => e.target.value !== String(f.bornAlive ?? "") && upd(f.id, { bornAlive: e.target.value === "" ? undefined : Number(e.target.value) })} /></td>
                <td className="py-1.5 pe-3"><input aria-label="Nés morts" inputMode="numeric" disabled={!edit} className={cn(inp, "h-8 w-16 text-end")} defaultValue={f.bornDead ?? ""} onBlur={(e) => e.target.value !== String(f.bornDead ?? "") && upd(f.id, { bornDead: e.target.value === "" ? undefined : Number(e.target.value) })} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
