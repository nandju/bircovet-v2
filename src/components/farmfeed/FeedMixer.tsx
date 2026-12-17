"use client";

import ComponentCard from "@/components/common/ComponentCard";
import { FormGrid, NumberField, SelectField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { formatXOF } from "@/lib/format";
import { energyFor, inRange, maxFor, MIX_SPECIES_LABEL, MIX_TARGETS, mixAnalysis, pearson } from "@/lib/farmFeed";
import FormulaAdvice from "./FormulaAdvice";
import type { FeedIngredient } from "@/lib/types";
import { cn } from "@/utils";
import { useState } from "react";
import { inputCls, n1, RationActions, useIngredients } from "./common";
import DecimalInput from "@/components/form/input/DecimalInput";

interface Line { id: string; pct: number }

const byName = (list: FeedIngredient[], re: RegExp) => list.find((i) => re.test(i.name));

/** Formuler un aliment complet pour volailles ou porcs (en % du mélange), avec le carré de Pearson. */
export default function FeedMixer() {
  const [key, setKey] = useState(MIX_TARGETS[0].key);
  const tk = MIX_TARGETS.find((x) => x.key === key)!;
  // Le lapin mange aussi les fourrages secs (foin, fanes) ; jamais la paille traitée à l'urée.
  const all = useIngredients((i) => (tk.species === "lapin" ? (!i.ruminantOnly || i.group === "fourrage") && !/ur[ée]e/i.test(i.name) : !i.ruminantOnly));
  const [lines, setLines] = useState<Line[]>([]);
  const [batch, setBatch] = useState(100);
  const [eId, setEId] = useState("");
  const [pId, setPId] = useState("");
  const [pb, setPb] = useState(NaN);
  const [err, setErr] = useState("");
  const t = MIX_TARGETS.find((x) => x.key === key)!;
  const used = lines.map((l) => ({ ing: all.find((i) => i.id === l.id)!, pct: l.pct })).filter((x) => x.ing);
  const an = mixAnalysis(used, t.species);
  const pbTarget = Number.isFinite(pb) ? pb : (t.pb[0] + t.pb[1]) / 2;
  const setLine = (i: number, patch: Partial<Line>) => setLines((ls) => ls.map((l, k) => (k === i ? { ...l, ...patch } : l)));
  const balance = (ls: Line[], energyId = eId, proteinId = pId, target = pbTarget) => {
    const e = all.find((i) => i.id === energyId);
    const p = all.find((i) => i.id === proteinId);
    if (!e || !p) return setErr("Choisissez la source d'énergie et la source de protéines.");
    const fixed = ls.filter((l) => l.id !== e.id && l.id !== p.id).map((l) => ({ ing: all.find((i) => i.id === l.id)!, pct: l.pct })).filter((x) => x.ing);
    const r = pearson(target, e, p, fixed);
    if ("error" in r) return setErr(r.error);
    setErr("");
    const rest = ls.filter((l) => l.id !== e.id && l.id !== p.id);
    setLines([{ id: e.id, pct: Math.round(r.energyPct * 10) / 10 }, { id: p.id, pct: Math.round(r.proteinPct * 10) / 10 }, ...rest]);
  };
  /** Formule de départ : maïs + tourteau de soja équilibrés, son ou huile, minéraux, sel et CMV fixes. */
  const starter = () => {
    const mais = byName(all, /^ma[iï]s/i);
    const soja = byName(all, /soja/i);
    const son = byName(all, /son de bl/i);
    const coq = byName(all, /coquill|calcaire/i);
    const dcp = byName(all, /phosphate/i);
    const sel = byName(all, /^sel/i);
    const cmv = byName(all, /cmv|pr[ée]mix/i);
    const huile = byName(all, /huile/i);
    const chair = t.key.startsWith("chair");
    if (!mais || !soja) return setErr("Il faut « Maïs grain » et « Tourteau de soja » dans les matières premières (onglet Matières premières).");
    if (t.species === "lapin") {
      const fib = byName(all, /fanes d'arachide|fanes de ni|foin/i);
      if (!fib) return setErr("Pour le lapin, il faut un fourrage sec (fanes d'arachide, foin) dans les matières premières.");
      const fixedL: Line[] = [
        { id: fib.id, pct: t.cbMin && t.cbMin >= 14 ? 35 : 30 },
        son && { id: son.id, pct: 20 },
        coq && t.ca[0] >= 0.8 && { id: coq.id, pct: t.ca[0] >= 1 ? 1 : 0.5 },
        dcp && { id: dcp.id, pct: t.pMin >= 0.8 ? 1.5 : t.pMin >= 0.5 ? 0.8 : 0.3 },
        sel && { id: sel.id, pct: 0.4 },
        cmv && { id: cmv.id, pct: 1 },
      ].filter(Boolean) as Line[];
      setEId(mais.id);
      setPId(soja.id);
      return balance(fixedL, mais.id, soja.id, (t.pb[0] + t.pb[1]) / 2);
    }
    const fixed: Line[] = [
      son && !chair && { id: son.id, pct: t.species === "porc" ? (t.key === "truie_gestante" ? 20 : 10) : t.key === "poulette" ? 10 : 5 },
      huile && chair && { id: huile.id, pct: t.key === "chair_demarrage" ? 4 : t.key === "chair_croissance" ? 4.5 : 5 },
      coq && { id: coq.id, pct: t.key === "pondeuse" ? 8.5 : t.species === "porc" ? 1 : 1.5 },
      dcp && { id: dcp.id, pct: t.key === "pondeuse" ? 1 : 1.2 },
      sel && { id: sel.id, pct: 0.3 },
      cmv && { id: cmv.id, pct: 2.5 },
    ].filter(Boolean) as Line[];
    setEId(mais.id);
    setPId(soja.id);
    balance(fixed, mais.id, soja.id, (t.pb[0] + t.pb[1]) / 2);
  };
  const status = (v: number, r: [number, number], tol = 0) => inRange(v, r, tol);
  const row = ({ l, v, unit, r, d = 2, min, max }: { l: string; v: number; unit: string; r?: [number, number]; d?: number; min?: number; max?: number }) => {
    const s = r ? status(v, r, r[1] > 100 ? 25 : 0.05) : min !== undefined ? (v < min - 0.01 ? -1 : 0) : max !== undefined ? (v > max + 0.01 ? 1 : 0) : 0;
    return (
      <tr key={l}>
        <td className="py-1.5 pe-3">{l}</td>
        <td className="py-1.5 pe-3 text-end tabular-nums font-medium">{n1(v, d)} {unit}</td>
        <td className="py-1.5 pe-3 text-end tabular-nums text-theme-xs text-gray-500">{r ? `${n1(r[0], d)} à ${n1(r[1], d)}` : min !== undefined ? `≥ ${n1(min, d)}` : max !== undefined ? `≤ ${n1(max, d)}` : ""} {unit}</td>
        <td className="py-1.5 text-end"><span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", s === 0 ? "bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-300" : s < 0 ? "bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-300" : "bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-300")}>{s === 0 ? "Conforme" : s < 0 ? "Trop bas" : "Trop haut"}</span></td>
      </tr>
    );
  };
  const text = used.length
    ? [
        `Formule d'aliment : ${t.label}`,
        `Pour ${n1(batch, 0)} kg d'aliment :`,
        ...used.filter((u) => u.pct > 0).map((u) => `• ${u.ing.name} : ${n1((u.pct * batch) / 100, 1)} kg (${n1(u.pct, 1)} %)`),
        "",
        `Valeurs calculées par kg : énergie ${n1(an.em, 0)} kcal${an.lys > 0 ? `, lysine ${n1(an.lys, 2)} %` : ""}, protéines ${n1(an.pb, 1)} %, calcium ${n1(an.ca, 2)} %, phosphore ${n1(an.p, 2)} %, cellulose ${n1(an.cb, 1)} %.`,
        "Mélangez d'abord les petites quantités (CMV, sel, minéraux) avec un peu de son ou de maïs, puis le tout.",
        "Stockez au sec, sur palettes, et utilisez le mélange dans les 3 à 4 semaines.",
        "Nouvelle formule : transition sur 5 à 7 jours.",
        an.cost ? `Coût indicatif : ${formatXOF(Math.round(an.cost))} par kg.` : "",
      ].filter(Boolean).join("\n")
    : "";
  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
      <ComponentCard collapsible="open" foldKey="feedmixer-aliment-a-fabriquer" title="Aliment à fabriquer" desc="Repères courants en élevage tropical, à adapter à la souche et au complément minéral (CMV) utilisé." className="xl:col-span-2">
        <FormGrid>
          <SelectField label="Pour" value={key} onChange={(x) => { setKey(x); setPb(NaN); }} options={MIX_TARGETS.map((x) => ({ value: x.key, label: `${MIX_SPECIES_LABEL[x.species][0].toUpperCase()}${MIX_SPECIES_LABEL[x.species].slice(1)} · ${x.label}` }))} className="sm:col-span-2" />
          <NumberField label="Quantité à préparer" suffix="kg" value={batch} onChange={setBatch} min={1} step={10} />
          <NumberField label="Protéines visées" suffix="%" value={pbTarget} onChange={setPb} min={5} max={30} step={0.5} hint={`Repère : ${n1(t.pb[0])} à ${n1(t.pb[1])} %`} />
        </FormGrid>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={starter}>Formule de départ</Button>
        </div>
        <div className="mt-4 space-y-2 rounded-2xl bg-gray-50 p-3 dark:bg-white/3">
          <p className="text-sm font-semibold text-gray-800 dark:text-white/90">Équilibrer les protéines (carré de Pearson)</p>
          <p className="text-theme-xs text-gray-500">Les autres lignes restent fixes ; Cliva partage le reste entre une source d&apos;énergie et une source de protéines pour atteindre {n1(pbTarget, 1)} % de protéines.</p>
          <SelectField label="Source d'énergie" value={eId} onChange={setEId} options={all.filter((i) => (i.pb ?? 0) < 18 && (energyFor(i, t.species) ?? i.emVol ?? i.emPorc ?? 0) > 2000).map((i) => ({ value: i.id, label: `${i.name} (${n1(i.pb)} % prot.)` }))} allowEmpty placeholder="Ex. maïs" />
          <SelectField label="Source de protéines" value={pId} onChange={setPId} options={all.filter((i) => (i.pb ?? 0) >= 30).map((i) => ({ value: i.id, label: `${i.name} (${n1(i.pb)} % prot.)` }))} allowEmpty placeholder="Ex. tourteau de soja" />
          <Button size="sm" onClick={() => balance(lines)}>Équilibrer</Button>
          {err && <p className="text-theme-xs text-error-600 dark:text-error-400">{err}</p>}
        </div>
      </ComponentCard>

      <div className="space-y-4 xl:col-span-3">
        <ComponentCard collapsible="open" foldKey="feedmixer-formule" title="Formule" desc={`En % du mélange · total ${n1(an.total, 1)} %`}>
          <div className="space-y-2">
            {lines.map((l, i) => {
              const ing = all.find((x) => x.id === l.id);
              const max = ing ? maxFor(ing, t.species) : undefined;
              return (
                <div key={i} className="grid grid-cols-[1fr_5.5rem_auto] items-center gap-2 sm:grid-cols-[1fr_5.5rem_7rem_auto]">
                  <select aria-label="Matière première" className={inputCls} value={l.id} onChange={(e) => setLine(i, { id: e.target.value })}>
                    {all.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                  </select>
                  <DecimalInput aria-label="Pourcentage" min={0} max={100} step={0.1} className={cn(inputCls, "text-end", max !== undefined && l.pct > max && "border-warning-500")} value={Number.isFinite(l.pct) ? l.pct : ""} onChange={(e) => setLine(i, { pct: Number(e.target.value) })} />
                  <span className="hidden text-theme-xs text-gray-500 tabular-nums sm:block">{n1((l.pct * batch) / 100, 1)} kg{max !== undefined ? ` · max ${n1(max)} %` : ""}</span>
                  <button type="button" aria-label="Retirer" className="h-9 rounded-lg px-2 text-gray-400 hover:bg-error-50 hover:text-error-600" onClick={() => setLines(lines.filter((_, k) => k !== i))}>✕</button>
                </div>
              );
            })}
            <select aria-label="Ajouter une matière première" className={cn(inputCls, "max-w-sm")} value="" onChange={(e) => e.target.value && setLines([...lines, { id: e.target.value, pct: 0 }])}>
              <option value="">+ Ajouter une matière première…</option>
              {all.filter((x) => !lines.some((l) => l.id === x.id)).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </div>
          {used.length > 0 && (
            <div className="mt-4">
              {Math.abs(an.total - 100) > 0.5 && <p className="mb-2 rounded-xl bg-warning-50 p-2 text-theme-xs text-warning-800 dark:bg-warning-500/10 dark:text-warning-300">Le total fait {n1(an.total, 1)} % : il doit faire 100 % (utilisez « Équilibrer » ou ajustez une ligne).</p>}
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 text-theme-xs text-gray-500 dark:border-gray-800">
                    <th className="py-1.5 pe-3 text-start font-medium">Par kg d&apos;aliment</th>
                    <th className="py-1.5 pe-3 text-end font-medium">Formule</th>
                    <th className="py-1.5 pe-3 text-end font-medium">Repère</th>
                    <th className="py-1.5 text-end font-medium">Avis</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {row({ l: `Énergie ${t.species === "lapin" ? "digestible" : "métabolisable"} (${MIX_SPECIES_LABEL[t.species]})`, v: an.em, unit: "kcal", r: t.em, d: 0 })}
                  {row({ l: "Protéines brutes", v: an.pb, unit: "%", r: t.pb, d: 1 })}
                  {row({ l: "Calcium", v: an.ca, unit: "%", r: t.ca })}
                  {row({ l: "Phosphore total", v: an.p, unit: "%", min: t.pMin })}
                  {t.cbMin !== undefined ? row({ l: "Cellulose brute", v: an.cb, unit: "%", r: [t.cbMin, t.cbMax], d: 1 }) : row({ l: "Cellulose brute", v: an.cb, unit: "%", max: t.cbMax, d: 1 })}
                  {an.lys > 0 && (t.lysMin !== undefined ? row({ l: "Lysine", v: an.lys, unit: "%", min: t.lysMin }) : <tr><td className="py-1.5 pe-3">Lysine</td><td className="py-1.5 pe-3 text-end tabular-nums font-medium">{n1(an.lys, 2)} %</td><td /><td /></tr>)}
                  {an.met > 0 && <tr><td className="py-1.5 pe-3">Méthionine (sans la cystine)</td><td className="py-1.5 pe-3 text-end tabular-nums font-medium">{n1(an.met, 2)} %</td><td className="py-1.5 pe-3 text-end text-theme-xs text-gray-500">{t.metMin ? `mét. + cyst. ${n1(t.metMin, 2)} %` : ""}</td><td /></tr>}
                </tbody>
              </table>
              <p className="mt-2 text-theme-xs text-gray-500">
                Rapport énergie/protéines : {n1(an.pb > 0 ? an.em / an.pb : 0, 0)} kcal par point de protéine{an.cost ? ` · coût ${formatXOF(Math.round(an.cost))} par kg, ${formatXOF(Math.round(an.cost * batch))} les ${n1(batch, 0)} kg` : " · prix non renseignés pour toutes les matières premières"}. Lysine et méthionine : calculées pour les matières premières qui ont leur valeur (tables publiées) ; le CMV et les acides aminés de synthèse s&apos;ajoutent.
              </p>
              {an.warnings.length > 0 && <ul className="mt-2 space-y-1 text-theme-xs text-warning-700 dark:text-warning-300">{an.warnings.map((w) => <li key={w}>! {w}</li>)}</ul>}
            </div>
          )}
        </ComponentCard>
        {used.length > 0 && <FormulaAdvice used={used} t={t} library={all} />}
        {used.length > 0 && <RationActions text={text} disabled={Math.abs(an.total - 100) > 0.5} build={() => ({ kind: "melange", target: t.label, unit: "%", items: used.map((u) => ({ ingredientId: u.ing.id, name: u.ing.name, qty: u.pct })), summary: text })} />}
      </div>
    </div>
  );
}
