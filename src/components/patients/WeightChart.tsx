"use client";

import { classForAdultWeight, DOG_CLASSES, growthKey, guessDogClass, GROWTH, percentilePosition, weeksRange } from "@/lib/growthCurves";
import { formatDate } from "@/lib/format";
import { leanWeight } from "@/lib/petNutrition";
import type { NutritionPlan, Patient } from "@/lib/types";
import { cn } from "@/utils";
import { useMemo, useState } from "react";

const W = 680, H = 300, L = 44, R = 70, T = 14, B = 34;
const f1 = (x: number, d = 1) => x.toLocaleString("fr-FR", { maximumFractionDigits: d });
const DAY = 86_400_000;

function ticks(min: number, max: number, n = 5) {
  const span = max - min || 1;
  const step = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50].find((s) => span / s <= n) ?? 100;
  const out: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) out.push(Math.round(v * 100) / 100);
  return out;
}

/**
 * Courbe de poids : chez le chiot et le chaton, pesées placées sur les percentiles de croissance (âge en semaines) ;
 * chez l'adulte, pesées dans le temps avec la zone du poids visé, la note d'état corporel et la tendance.
 */
export default function WeightChart({ patient, plans, today }: { patient: Patient; plans: NutritionPlan[]; today: string }) {
  const species = /^chat/i.test(patient.species) ? "chat" : /^chien/i.test(patient.species) ? "chien" : undefined;
  const sexAuto = patient.sex.startsWith("femelle") ? "femelle" : patient.sex.startsWith("male") ? "male" : undefined;
  const pts = useMemo(() => [...patient.vitals].filter((v) => v.weightKg > 0).sort((a, b) => a.date.localeCompare(b.date)), [patient.vitals]);
  const birth = Date.parse(patient.birthDate);
  const ageW = (d: string) => (Date.parse(d) - birth) / (7 * DAY);
  const ageNow = (Date.parse(today) - birth) / (7 * DAY);
  const growing = !!species && Number.isFinite(birth) && pts.some((v) => ageW(v.date) <= (species === "chat" ? 74 : 75)) && ageNow < (species === "chat" ? 80 : 90);
  const [mode, setMode] = useState<"croissance" | "temps">(growing ? "croissance" : "temps");
  const [sex, setSex] = useState<"male" | "femelle">(sexAuto ?? "femelle");
  const lastPlan = plans[0];
  const firstYoung = [...pts].reverse().find((v) => ageW(v.date) >= 8 && ageW(v.date) <= 75);
  const [cls, setCls] = useState<string>(() => (lastPlan?.profile.adultWeight ? classForAdultWeight(lastPlan.profile.adultWeight) : firstYoung ? guessDogClass(sexAuto ?? "femelle", ageW(firstYoung.date), firstYoung.weightKg) : "9-15"));

  if (pts.length < 1) return <p className="text-sm text-gray-500">Aucune pesée enregistrée.</p>;

  if (mode === "croissance" && species) {
    const key = growthKey(species, sex, cls);
    const g = GROWTH[key];
    const [w0, w1] = weeksRange(key);
    const inRange = pts.filter((v) => ageW(v.date) >= 0 && ageW(v.date) <= w1 + 4);
    const xMax = Math.max(w1, ...inRange.map((v) => ageW(v.date)));
    const xMin = 0;
    const pctKeys = Object.keys(g.p);
    const yMax = Math.max(...inRange.map((v) => v.weightKg), ...pctKeys.map((k) => g.p[k][g.p[k].length - 1])) * 1.08;
    const x = (w: number) => L + ((w - xMin) / (xMax - xMin)) * (W - L - R);
    const y = (kg: number) => H - B - (kg / yMax) * (H - T - B);
    const line = (k: string) => g.p[k].map((v, i) => `${i ? "L" : "M"}${x(w0 + i).toFixed(1)},${y(v).toFixed(1)}`).join("");
    const band = (lo: string, hi: string) => g.p[lo] && g.p[hi] ? `${g.p[hi].map((v, i) => `${i ? "L" : "M"}${x(w0 + i).toFixed(1)},${y(v).toFixed(1)}`).join("")}${[...g.p[lo]].reverse().map((v, i) => `L${x(w0 + g.p[lo].length - 1 - i).toFixed(1)},${y(v).toFixed(1)}`).join("")}Z` : "";
    const lo2 = g.p["2"] ? "2" : "0.4", hi98 = "98", lo25 = "25", hi75 = g.p["75"] ? "75" : g.p["91"] ? "91" : "90";
    const last = [...inRange].reverse().find((v) => ageW(v.date) >= w0 && ageW(v.date) <= w1);
    const first = inRange.find((v) => ageW(v.date) >= w0 && ageW(v.date) <= w1);
    const posLast = last ? percentilePosition(key, ageW(last.date), last.weightKg) : undefined;
    const posFirst = first && first !== last ? percentilePosition(key, ageW(first.date), first.weightKg) : undefined;
    const drift = posLast && posFirst ? posLast.index - posFirst.index : 0;
    return (
      <div>
        <Controls mode={mode} setMode={setMode} growingPossible={!!species}>
          <select aria-label="Sexe" className="h-8 rounded-lg border border-gray-300 bg-transparent px-2 text-theme-xs dark:border-gray-700" value={sex} onChange={(e) => setSex(e.target.value as "male" | "femelle")}>
            <option value="femelle">Femelle</option>
            <option value="male">Mâle</option>
          </select>
          {species === "chien" && (
            <select aria-label="Poids adulte prévu" className="h-8 rounded-lg border border-gray-300 bg-transparent px-2 text-theme-xs dark:border-gray-700" value={cls} onChange={(e) => setCls(e.target.value)}>
              {DOG_CLASSES.map((c) => <option key={c.key} value={c.key}>Adulte {c.label}</option>)}
            </select>
          )}
        </Controls>
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Courbe de croissance">
          {ticks(0, yMax).map((t) => (
            <g key={`y${t}`}>
              <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} className="stroke-gray-100 dark:stroke-gray-800" />
              <text x={L - 6} y={y(t) + 3} textAnchor="end" className="fill-gray-400 text-[10px]">{f1(t)}</text>
            </g>
          ))}
          {ticks(xMin, xMax, 8).map((t) => (
            <text key={`x${t}`} x={x(t)} y={H - B + 14} textAnchor="middle" className="fill-gray-400 text-[10px]">{t}</text>
          ))}
          <text x={(L + W - R) / 2} y={H - 4} textAnchor="middle" className="fill-gray-500 text-[10px]">Âge en semaines</text>
          <text x={10} y={T + 6} className="fill-gray-500 text-[10px]">kg</text>
          <path d={band(lo2, hi98)} className="fill-brand-500/8" />
          <path d={band(lo25, hi75)} className="fill-brand-500/15" />
          {pctKeys.map((k) => (
            <g key={k}>
              <path d={line(k)} fill="none" className={cn(k === "50" ? "stroke-brand-600" : "stroke-brand-300 dark:stroke-brand-700")} strokeWidth={k === "50" ? 1.6 : 0.8} strokeDasharray={k === "50" ? undefined : "3 3"} />
              <text x={x(w1) + 4} y={y(g.p[k][g.p[k].length - 1]) + 3} className="fill-gray-500 text-[9px]">{k.replace(".", ",")}e</text>
            </g>
          ))}
          <path d={inRange.map((v, i) => `${i ? "L" : "M"}${x(ageW(v.date)).toFixed(1)},${y(v.weightKg).toFixed(1)}`).join("")} fill="none" className="stroke-gray-900 dark:stroke-white" strokeWidth={2} />
          {inRange.map((v) => (
            <circle key={v.id} cx={x(ageW(v.date))} cy={y(v.weightKg)} r={4} className="fill-white stroke-gray-900 dark:fill-gray-900 dark:stroke-white" strokeWidth={2}>
              <title>{`${formatDate(v.date.slice(0, 10))} · ${f1(ageW(v.date), 0)} semaines · ${f1(v.weightKg, 2)} kg`}</title>
            </circle>
          ))}
        </svg>
        <div className="mt-1 space-y-0.5 text-theme-xs text-gray-600 dark:text-gray-400">
          {last && posLast && <p>Dernière pesée : <strong>{f1(last.weightKg, 2)} kg</strong> à {f1(ageW(last.date), 0)} semaines, {posLast.label}.</p>}
          {Math.abs(drift) >= 2 && <p className="font-medium text-warning-700 dark:text-warning-300">Décrochage de {f1(Math.abs(drift), 1)} lignes de percentile vers le {drift > 0 ? "haut (croissance trop rapide ?)" : "bas (retard de croissance ?)"} depuis la première pesée : à contrôler.</p>}
          <p className="text-gray-500">Zone foncée : 25e–75e percentile ; zone claire : 2e–98e. Le 50e percentile n&apos;est pas un objectif : on surveille que le chiot ou le chaton garde sa ligne. Courbes {species === "chien" ? "WALTHAM (chiots)" : "chatons Royal Canin/WALTHAM"}.</p>
        </div>
      </div>
    );
  }

  // Adulte : poids dans le temps
  const t0 = Date.parse(pts[0].date), t1 = Math.max(Date.parse(pts[pts.length - 1].date), t0 + 30 * DAY);
  const lastV = pts[pts.length - 1];
  const bcs = [...pts].reverse().find((v) => v.bcs)?.bcs;
  const target = lastPlan?.profile.targetWeight ?? (bcs && bcs !== 5 ? leanWeight(lastV.weightKg, bcs) : undefined);
  const ws = pts.map((v) => v.weightKg).concat(target ? [target * 0.95, target * 1.05] : []);
  const yMin = Math.max(0, Math.min(...ws) * 0.9), yMax = Math.max(...ws) * 1.08;
  const x = (d: string) => L + ((Date.parse(d) - t0) / (t1 - t0)) * (W - L - R);
  const y = (kg: number) => H - B - ((kg - yMin) / (yMax - yMin)) * (H - T - B);
  const ref = [...pts].reverse().find((v) => Date.parse(lastV.date) - Date.parse(v.date) >= 80 * DAY);
  const change = ref ? ((lastV.weightKg - ref.weightKg) / ref.weightKg) * 100 : undefined;
  const months = ref ? (Date.parse(lastV.date) - Date.parse(ref.date)) / (30.44 * DAY) : 0;
  const dateTicks = (() => {
    const n = Math.min(6, Math.max(2, pts.length));
    return Array.from({ length: n }, (_, i) => new Date(t0 + ((t1 - t0) * i) / (n - 1)).toISOString().slice(0, 10));
  })();
  return (
    <div>
      <Controls mode={mode} setMode={setMode} growingPossible={!!species && Number.isFinite(birth) && ageNow < (species === "chat" ? 80 : 90)} />
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Évolution du poids">
        {ticks(yMin, yMax).map((t) => (
          <g key={`y${t}`}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} className="stroke-gray-100 dark:stroke-gray-800" />
            <text x={L - 6} y={y(t) + 3} textAnchor="end" className="fill-gray-400 text-[10px]">{f1(t)}</text>
          </g>
        ))}
        {dateTicks.map((d) => <text key={d} x={x(d)} y={H - B + 14} textAnchor="middle" className="fill-gray-400 text-[10px]">{formatDate(d).slice(0, 5)}/{d.slice(2, 4)}</text>)}
        <text x={10} y={T + 6} className="fill-gray-500 text-[10px]">kg</text>
        {target && (
          <g>
            <rect x={L} width={W - L - R} y={y(target * 1.05)} height={Math.max(1, y(target * 0.95) - y(target * 1.05))} className="fill-success-500/12" />
            <line x1={L} x2={W - R} y1={y(target)} y2={y(target)} className="stroke-success-600" strokeDasharray="5 4" />
            <text x={W - R + 4} y={y(target) + 3} className="fill-success-700 text-[10px] dark:fill-success-300">visé {f1(target)} kg</text>
          </g>
        )}
        <path d={pts.map((v, i) => `${i ? "L" : "M"}${x(v.date).toFixed(1)},${y(v.weightKg).toFixed(1)}`).join("")} fill="none" className="stroke-brand-600" strokeWidth={2.2} />
        {pts.map((v) => (
          <g key={v.id}>
            <circle cx={x(v.date)} cy={y(v.weightKg)} r={4} className={cn("stroke-brand-600", v.bcs && v.bcs >= 7 ? "fill-error-400" : v.bcs && v.bcs <= 3 ? "fill-warning-400" : "fill-white dark:fill-gray-900")} strokeWidth={2}>
              <title>{`${formatDate(v.date.slice(0, 10))} · ${f1(v.weightKg, 2)} kg${v.bcs ? ` · NEC ${v.bcs}/9` : ""}`}</title>
            </circle>
            {v.bcs && <text x={x(v.date)} y={y(v.weightKg) - 8} textAnchor="middle" className="fill-gray-500 text-[9px]">{v.bcs}/9</text>}
          </g>
        ))}
        <text x={W - R + 4} y={y(lastV.weightKg) + 3} className="fill-brand-700 text-[10px] font-semibold dark:fill-brand-300">{f1(lastV.weightKg, 1)} kg</text>
      </svg>
      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-theme-xs text-gray-600 dark:text-gray-400">
        <span>Dernière pesée : <strong>{f1(lastV.weightKg, 2)} kg</strong> le {formatDate(lastV.date.slice(0, 10))}{bcs ? ` · NEC ${bcs}/9` : ""}</span>
        {change !== undefined && <span className={cn(Math.abs(change) / Math.max(1, months) > 2 && "font-medium text-warning-700 dark:text-warning-300")}>{change >= 0 ? "+" : ""}{f1(change, 1)} % en {f1(months, 0)} mois</span>}
        {target && <span>Poids visé : {f1(target)} kg ({lastV.weightKg > target ? `encore ${f1(lastV.weightKg - target)} kg à perdre` : lastV.weightKg < target * 0.95 ? `${f1(target - lastV.weightKg)} kg à reprendre` : "atteint"})</span>}
        <span className="text-gray-500">Points rouges : NEC 7 et plus ; orange : NEC 3 et moins.</span>
      </div>
    </div>
  );
}

function Controls({ mode, setMode, growingPossible, children }: { mode: "croissance" | "temps"; setMode: (m: "croissance" | "temps") => void; growingPossible: boolean; children?: React.ReactNode }) {
  return (
    <div className="mb-2 flex flex-wrap items-center gap-2">
      {growingPossible && (
        <div className="inline-flex rounded-lg border border-gray-200 p-0.5 text-theme-xs dark:border-gray-700">
          {(["croissance", "temps"] as const).map((m) => (
            <button key={m} type="button" onClick={() => setMode(m)} className={cn("rounded-md px-2.5 py-1", mode === m ? "bg-brand-500 text-white" : "text-gray-600 dark:text-gray-400")}>{m === "croissance" ? "Courbe de croissance" : "Poids dans le temps"}</button>
          ))}
        </div>
      )}
      {children}
    </div>
  );
}
