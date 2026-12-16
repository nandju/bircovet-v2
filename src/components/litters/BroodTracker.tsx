"use client";

import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { formatDate } from "@/lib/format";
import type { BroodRecord } from "@/lib/types";
import { broodAlive, parseWeights, sampleStats } from "@/lib/young";
import { useState } from "react";
import { ParamChart } from "./LitterExam";
import DecimalInput from "@/components/form/input/DecimalInput";

const inp = "h-9 rounded-lg border border-gray-300 bg-transparent px-2 text-sm tabular-nums dark:border-gray-700";
const num = (s: string) => (s.trim() ? Number(s.replace(",", ".")) : undefined);

/**
 * Suivi d'un lot de jeunes volailles (couvée à la maison ou bande de démarrage) : relevé du jour, tableau,
 * courbe du poids moyen de l'échantillon. L'homogénéité est la part des sujets pesés à ±10 % de la moyenne.
 */
export default function BroodTracker({ start, records, young, canEdit, onAdd, current }: { start: number; records: BroodRecord[]; young: string; canEdit: boolean; onAdd: (r: Omit<BroodRecord, "id" | "authorId">) => boolean; /** Effectif actuel connu par ailleurs (exploitation). */ current?: number }) {
  const { today } = useDemo();
  const blank = { date: today, dead: "", cause: "", sample: "", water: "", feed: "", temp: "", signs: "" };
  const [f, setF] = useState(blank);
  const sorted = [...records].sort((a, b) => a.date.localeCompare(b.date));
  const b = broodAlive(start, sorted);
  const alive = current ?? b.alive;
  const dead = current != null ? Math.max(0, start - current) : b.dead;
  const mortalityPct = start ? Math.round((dead / start) * 1000) / 10 : 0;
  const preview = sampleStats(parseWeights(f.sample));
  const rows: { r: (typeof sorted)[number]; cum: number; st: ReturnType<typeof sampleStats> }[] = [];
  {
    let cum = 0;
    for (const r of sorted) {
      cum += r.dead;
      rows.push({ r, cum, st: sampleStats(r.sampleG) });
    }
  }
  const series = [{ id: "m", name: "Poids moyen", color: "#1F3A52", pts: rows.filter((x) => x.st).map((x) => ({ date: x.r.date, v: Math.round(x.st!.mean) })) }];
  const save = () => {
    const ok = onAdd({ date: f.date, dead: Number(f.dead) || 0, cause: f.cause, sampleG: parseWeights(f.sample), waterL: num(f.water), feedKg: num(f.feed), tempC: num(f.temp), signs: f.signs });
    if (ok) setF({ ...blank, date: f.date });
  };
  return (
    <div className="space-y-3" data-testid="brood-tracker">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[["Au départ", start.toLocaleString("fr-FR")], ["Vivants", alive.toLocaleString("fr-FR")], ["Morts", dead.toLocaleString("fr-FR")], ["Mortalité", `${String(mortalityPct).replace(".", ",")} %`]].map(([k, v]) => (
          <div key={k} className="rounded-xl border border-gray-200 p-2.5 dark:border-gray-800"><p className="text-theme-xs text-gray-500">{k}</p><p className="text-lg font-semibold tabular-nums text-gray-900 dark:text-white">{v}</p></div>
        ))}
      </div>
      {canEdit && (
        <div className="space-y-2 rounded-2xl border border-gray-200 p-3 dark:border-gray-800">
          <p className="text-sm font-medium text-gray-800 dark:text-white/90">Relevé du jour</p>
          <div className="flex flex-wrap gap-2 text-theme-xs text-gray-600">
            <label>Date<input type="date" value={f.date} max={today} onChange={(e) => setF({ ...f, date: e.target.value })} className={`${inp} mt-0.5 block`} /></label>
            <label>Morts<DecimalInput aria-label="Morts du jour" min={0} value={f.dead} onChange={(e) => setF({ ...f, dead: e.target.value })} className={`${inp} mt-0.5 block w-20`} /></label>
            <label className="min-w-40 flex-1">Cause ou signes à la mort<input value={f.cause} onChange={(e) => setF({ ...f, cause: e.target.value })} placeholder="écrasés, faibles, diarrhée…" className={`${inp} mt-0.5 block w-full`} /></label>
            <label>Eau (L)<DecimalInput aria-label="Eau bue en litres" inputMode="decimal" value={f.water} onChange={(e) => setF({ ...f, water: e.target.value })} className={`${inp} mt-0.5 block w-20`} /></label>
            <label>Aliment (kg)<DecimalInput aria-label="Aliment consommé en kg" inputMode="decimal" value={f.feed} onChange={(e) => setF({ ...f, feed: e.target.value })} className={`${inp} mt-0.5 block w-20`} /></label>
            <label>Chaleur (°C)<DecimalInput aria-label="Température sous la source de chaleur" inputMode="decimal" value={f.temp} onChange={(e) => setF({ ...f, temp: e.target.value })} className={`${inp} mt-0.5 block w-20`} /></label>
          </div>
          <label className="block text-theme-xs text-gray-600">
            Pesée d&apos;un échantillon de {young} (g, séparés par des espaces)
            <input aria-label="Poids de l'échantillon" value={f.sample} onChange={(e) => setF({ ...f, sample: e.target.value })} placeholder="Ex. 42 45 40 47 44" className={`${inp} mt-0.5 block w-full`} />
          </label>
          {preview && <p className="text-theme-xs text-gray-600">{preview.n} pesé(s) · moyenne {Math.round(preview.mean)} g · homogénéité {preview.homogeneity} % (sujets à ±10 % de la moyenne)</p>}
          <label className="block text-theme-xs text-gray-600">Signes observés<input value={f.signs} onChange={(e) => setF({ ...f, signs: e.target.value })} placeholder="se tassent sous la lampe, halètent, fientes collées…" className={`${inp} mt-0.5 block w-full`} /></label>
          <Button size="sm" variant="accent" onClick={save}>Enregistrer le relevé</Button>
        </div>
      )}
      {rows.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full text-theme-xs">
            <thead><tr className="border-b border-gray-200 text-left text-gray-500 dark:border-gray-800"><th className="py-1.5 pe-2">Date</th><th className="pe-2 text-end">Morts</th><th className="pe-2 text-end">Cumul</th><th className="pe-2 text-end">Poids moyen</th><th className="pe-2 text-end">Homogénéité</th><th className="pe-2 text-end">Eau</th><th className="pe-2 text-end">Aliment</th><th className="pe-2 text-end">Chaleur</th><th>Observations</th></tr></thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {[...rows].reverse().map(({ r, cum, st }) => (
                <tr key={r.id}>
                  <td className="py-1.5 pe-2">{formatDate(r.date)}</td>
                  <td className="pe-2 text-end tabular-nums">{r.dead || "—"}</td>
                  <td className="pe-2 text-end tabular-nums">{cum}</td>
                  <td className="pe-2 text-end tabular-nums">{st ? `${Math.round(st.mean)} g (${st.n})` : "—"}</td>
                  <td className="pe-2 text-end tabular-nums">{st ? `${st.homogeneity} %` : "—"}</td>
                  <td className="pe-2 text-end tabular-nums">{r.waterL != null ? `${String(r.waterL).replace(".", ",")} L` : "—"}</td>
                  <td className="pe-2 text-end tabular-nums">{r.feedKg != null ? `${String(r.feedKg).replace(".", ",")} kg` : "—"}</td>
                  <td className="pe-2 text-end tabular-nums">{r.tempC != null ? `${String(r.tempC).replace(".", ",")} °C` : "—"}</td>
                  <td className="text-gray-600">{[r.cause, r.signs].filter(Boolean).join(" · ") || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="text-theme-sm text-gray-500">Aucun relevé pour l&apos;instant.</p>}
      <ParamChart series={series} unit="g" label="Poids moyen de l'échantillon" />
    </div>
  );
}
