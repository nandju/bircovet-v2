"use client";

import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { baseRole } from "@/lib/permissions";
import { examLitter, saveYoungBounds } from "@/lib/services/litterService";
import type { Litter, Patient } from "@/lib/types";
import { outOfBounds, profileOf } from "@/lib/young";
import { NEWBORN_REFS, newbornRef, rangeText } from "@/lib/newbornRefs";
import { cn } from "@/utils";
import { useMemo, useState } from "react";
import { markColor } from "./LitterModal";
import DecimalInput from "@/components/form/input/DecimalInput";

const inputCls = "h-9 w-full min-w-[4.5rem] rounded-lg border border-gray-300 bg-transparent px-2 text-sm tabular-nums dark:border-gray-700 dark:bg-gray-900";

/** Courbe d'une valeur chiffrée pour chaque petit (couleur de sa marque). */
export function ParamChart({ series, unit, label }: { series: { id: string; name: string; color: string; pts: { date: string; v: number }[] }[]; unit?: string; label: string }) {
  const all = series.flatMap((s) => s.pts);
  if (all.length < 2) return <p className="text-theme-sm text-gray-500">La courbe apparaît après deux relevés.</p>;
  const dates = [...new Set(all.map((p) => p.date))].sort();
  const t0 = Date.parse(dates[0]!), t1 = Math.max(Date.parse(dates[dates.length - 1]!), t0 + 86400000);
  const lo = Math.min(...all.map((p) => p.v)), hi = Math.max(...all.map((p) => p.v));
  const pad = (hi - lo) * 0.1 || Math.abs(hi) * 0.05 || 1;
  const min = lo - pad, max = hi + pad;
  const W = 640, H = 200, P = 44;
  const x = (d: string) => P + ((Date.parse(d) - t0) / (t1 - t0)) * (W - P - 10);
  const y = (v: number) => H - 24 - ((v - min) / (max - min)) * (H - 40);
  const fmt = (v: number) => (Math.abs(v) < 100 ? v.toFixed(1).replace(".", ",") : String(Math.round(v)));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-52 w-full" role="img" aria-label={`Courbe : ${label}`}>
      {[0, 0.5, 1].map((f) => { const v = min + (max - min) * f; return <g key={f}><line x1={P} x2={W - 10} y1={y(v)} y2={y(v)} stroke="currentColor" className="text-gray-200 dark:text-gray-700" /><text x={4} y={y(v) + 4} fontSize="10" className="fill-gray-500">{fmt(v)}{unit ? ` ${unit}` : ""}</text></g>; })}
      {dates.map((d) => <text key={d} x={x(d)} y={H - 6} fontSize="10" textAnchor="middle" className="fill-gray-500">{d.slice(8, 10)}/{d.slice(5, 7)}</text>)}
      {series.map((s) => (
        <g key={s.id}>
          <polyline fill="none" stroke={s.color} strokeWidth={2} points={s.pts.map((p) => `${x(p.date)},${y(p.v)}`).join(" ")} />
          {s.pts.map((p, i) => <circle key={i} cx={x(p.date)} cy={y(p.v)} r={3} fill={s.color} stroke="#fff"><title>{`${s.name} : ${fmt(p.v)}${unit ? ` ${unit}` : ""} le ${p.date.split("-").reverse().join("/")}`}</title></circle>)}
        </g>
      ))}
    </svg>
  );
}

/** Examen de toute la portée : un petit par ligne, les constantes de l'espèce en colonnes. */
export default function LitterExam({ litter, mother, pups }: { litter: Litter; mother: Patient; pups: Patient[] }) {
  const { db, run, today, can, user } = useDemo();
  const prof = profileOf(mother);
  const [date, setDate] = useState(today);
  const [vals, setVals] = useState<Record<string, Record<string, string>>>({});
  const numeric = prof.exam.filter((e) => e.kind === "number");
  const [shown, setShown] = useState(numeric[0]?.key ?? "");
  const [editBounds, setEditBounds] = useState(false);
  const own = db.settings.youngBounds?.[prof.key] ?? {};
  const [bounds, setBounds] = useState<Record<string, { min?: string; max?: string }>>(() => Object.fromEntries(Object.entries(own).map(([k, b]) => [k, { min: b.min?.toString(), max: b.max?.toString() }])));
  const canEdit = can("patients", "update");
  const canBounds = !!user && ["dg", "vet"].includes(baseRole(user.roleId));
  const ageAt = (d: string) => Math.max(0, Math.round((Date.parse(d.slice(0, 10)) - Date.parse(litter.birthDate)) / 86400000));
  const refs = NEWBORN_REFS[prof.key];
  const last = (p: Patient) => [...(p.youngExams ?? [])].filter((e) => e.litterId === litter.id).sort((a, b) => b.date.localeCompare(a.date))[0];
  const flags = useMemo(() => pups.flatMap((p) => {
    const e = last(p);
    if (!e) return [];
    return Object.entries(e.values).flatMap(([k, v]) => {
      const o = outOfBounds(db.settings, prof.key, k, v, ageAt(e.date));
      const def = prof.exam.find((x) => x.key === k);
      return o ? [`${p.name} : ${def?.label ?? k} ${String(v).replace(".", ",")}${def?.unit ? ` ${def.unit}` : ""}, ${o === "bas" ? "sous" : "au-dessus de"} votre repère`] : [];
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [pups, db.settings, prof.key]);
  if (!prof.exam.length) return null;
  const set = (pid: string, k: string, v: string) => setVals({ ...vals, [pid]: { ...(vals[pid] ?? {}), [k]: v } });
  const save = () => {
    const values = Object.fromEntries(Object.entries(vals).map(([pid, row]) => [pid, Object.fromEntries(Object.entries(row).filter(([, v]) => v !== "").map(([k, v]) => [k, prof.exam.find((e) => e.key === k)?.kind === "number" ? Number(v.replace(",", ".")) : v]))]));
    if (run(examLitter, { litterId: litter.id, date, values }).ok) setVals({});
  };
  const def = numeric.find((e) => e.key === shown);
  const series = pups.map((p) => ({ id: p.id, name: p.name, color: markColor(p.mark) ?? "#4b6379", pts: (p.youngExams ?? []).filter((e) => e.litterId === litter.id && typeof e.values[shown] === "number").sort((a, b) => a.date.localeCompare(b.date)).map((e) => ({ date: e.date.slice(0, 10), v: e.values[shown] as number })) }));
  return (
    <ComponentCard title="Examen de la portée" desc={`Constantes de chaque ${prof.young.toLowerCase()} en une fois ; chaque examen va dans son dossier`}>
      <div className="space-y-3" data-testid="litter-exam">
        {flags.length > 0 && (
          <div className="rounded-xl border border-warning-300 bg-warning-50 p-2.5 text-theme-xs text-warning-800 dark:border-warning-500/30 dark:bg-warning-500/10 dark:text-warning-300">
            {flags.map((f, i) => <p key={i}>⚠ {f}</p>)}
          </div>
        )}
        {canEdit && (
          <>
            <label className="text-theme-xs text-gray-600">Date <input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} className="ms-2 h-9 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700" /></label>
            <div className="overflow-x-auto">
              <table className="w-full text-theme-xs">
                <thead>
                  <tr className="border-b border-gray-200 text-left text-gray-500 dark:border-gray-800">
                    <th className="py-1.5 pe-2">Petit</th>
                    {prof.exam.map((e) => <th key={e.key} className="pe-2 font-medium">{e.label}{e.unit ? ` (${e.unit})` : ""}</th>)}
                  </tr>
                  <tr className="text-[10px] text-gray-500" data-testid="newborn-refs">
                    <td className="pe-2">Repère à {ageAt(date)} j</td>
                    {prof.exam.map((e) => { const own = db.settings.youngBounds?.[prof.key]?.[e.key]; const r = own ? { upToDays: 0, ...own } : newbornRef(prof.key, e.key, ageAt(date)); return <td key={e.key} className="pe-2">{rangeText(r)}{own ? " (clinique)" : ""}</td>; })}
                  </tr>
                </thead>
                <tbody>
                  {pups.map((p) => (
                    <tr key={p.id} className="border-b border-gray-100 dark:border-gray-800">
                      <td className="py-1.5 pe-2">
                        <span className="flex items-center gap-1.5 whitespace-nowrap"><span aria-hidden className="size-3 shrink-0 rounded-full border border-gray-300" style={{ background: markColor(p.mark) }} />{p.mark ? p.mark.replace(/^collier /, "") : p.name}</span>
                      </td>
                      {prof.exam.map((e) => (
                        <td key={e.key} className="pe-2">
                          {e.kind === "number" ? (
                            <DecimalInput aria-label={`${e.label} de ${p.name}`} inputMode="decimal" value={vals[p.id]?.[e.key] ?? ""} onChange={(ev) => set(p.id, e.key, ev.target.value)} className={inputCls} />
                          ) : (
                            <select aria-label={`${e.label} de ${p.name}`} value={vals[p.id]?.[e.key] ?? ""} onChange={(ev) => set(p.id, e.key, ev.target.value)} className={inputCls}>
                              <option value="">—</option>
                              {e.options!.map((o) => <option key={o} value={o}>{o}</option>)}
                            </select>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Button size="sm" variant="accent" onClick={save} disabled={!Object.values(vals).some((r) => Object.values(r).some((v) => v !== ""))}>Enregistrer l&apos;examen</Button>
          </>
        )}
        {numeric.length > 0 && (
          <div>
            <div className="mb-1 flex flex-wrap gap-1.5">
              {numeric.map((e) => <button key={e.key} type="button" onClick={() => setShown(e.key)} className={cn("rounded-full border px-2.5 py-0.5 text-xs", shown === e.key ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300" : "border-gray-300 text-gray-600")}>{e.label}</button>)}
            </div>
            {def && <ParamChart series={series} unit={def.unit} label={def.label} />}
          </div>
        )}
        <div className="rounded-xl bg-gray-50 p-2.5 text-theme-xs text-gray-600 dark:bg-white/5 dark:text-gray-400">
          <p>
            {refs ? <>Repères selon l&apos;âge, indicatifs et à valider : {refs.sources.join(" ; ")}. Les repères saisis par la clinique les remplacent.</> : <>Pas de repère publié retenu pour cette espèce : les alertes ne s&apos;affichent que pour les repères saisis par la clinique, marqués « à valider ».</>}
            {canBounds && <button type="button" className="ms-1 text-brand-600 underline" onClick={() => setEditBounds((x) => !x)}>{editBounds ? "Fermer" : `Repères ${prof.label.toLowerCase()}`}</button>}
          </p>
          {editBounds && (
            <div className="mt-2 space-y-1.5" data-testid="young-bounds">
              {numeric.map((e) => (
                <div key={e.key} className="flex flex-wrap items-center gap-2">
                  <span className="w-44">{e.label}{e.unit ? ` (${e.unit})` : ""}</span>
                  <DecimalInput aria-label={`${e.label} minimum`} placeholder="min" inputMode="decimal" value={bounds[e.key]?.min ?? ""} onChange={(ev) => setBounds({ ...bounds, [e.key]: { ...bounds[e.key], min: ev.target.value } })} className="h-8 w-20 rounded-lg border border-gray-300 bg-transparent px-2 dark:border-gray-700" />
                  <DecimalInput aria-label={`${e.label} maximum`} placeholder="max" inputMode="decimal" value={bounds[e.key]?.max ?? ""} onChange={(ev) => setBounds({ ...bounds, [e.key]: { ...bounds[e.key], max: ev.target.value } })} className="h-8 w-20 rounded-lg border border-gray-300 bg-transparent px-2 dark:border-gray-700" />
                </div>
              ))}
              <Button size="xs" onClick={() => { const num = (v?: string) => (v && v.trim() ? Number(v.replace(",", ".")) : undefined); if (run(saveYoungBounds, { species: mother.species, bounds: Object.fromEntries(Object.entries(bounds).map(([k, b]) => [k, { min: num(b.min), max: num(b.max) }])) }).ok) setEditBounds(false); }}>Enregistrer mes repères</Button>
            </div>
          )}
        </div>
      </div>
    </ComponentCard>
  );
}
