"use client";

import ComponentCard from "@/components/common/ComponentCard";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import RecordNotFound from "@/components/common/RecordNotFound";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { ageFrom, formatDate } from "@/lib/format";
import { LIGHT_RATIO, litterAlerts, puppiesOf, weighings } from "@/lib/litter";
import { litterGroupCare, setLitterStatus, weighLitter } from "@/lib/services/litterService";
import { cn } from "@/utils";
import { useMemo, useState } from "react";
import { markColor } from "./LitterModal";
import BroodTracker from "./BroodTracker";
import LitterExam, { ParamChart } from "./LitterExam";
import LitterRxAdvice from "./LitterRxAdvice";
import { addBroodRecord } from "@/lib/services/litterService";
import { broodAlive, profileOf, youngNameOf } from "@/lib/young";
import DecimalInput from "@/components/form/input/DecimalInput";

const SEX: Record<string, string> = { male: "♂", femelle: "♀", inconnu: "?" };

/** Courbes de poids de la portée (un trait par petit, couleur de sa marque). */
function GrowthChart({ series }: { series: { id: string; name: string; color: string; pts: { date: string; g: number }[] }[] }) {
  const all = series.flatMap((s) => s.pts);
  if (all.length < 2) return <p className="text-theme-sm text-gray-500">La courbe apparaît après deux pesées.</p>;
  const dates = [...new Set(all.map((p) => p.date))].sort();
  const t0 = Date.parse(dates[0]!), t1 = Math.max(Date.parse(dates[dates.length - 1]!), t0 + 86400000);
  const maxG = Math.max(...all.map((p) => p.g)) * 1.1;
  const W = 640, H = 220, P = 36;
  const x = (d: string) => P + ((Date.parse(d) - t0) / (t1 - t0)) * (W - P - 10);
  const y = (g: number) => H - 24 - (g / maxG) * (H - 40);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-56 w-full" role="img" aria-label="Courbes de poids de la portée">
      {[0, 0.5, 1].map((f) => <g key={f}><line x1={P} x2={W - 10} y1={y(maxG * f / 1.1)} y2={y(maxG * f / 1.1)} stroke="currentColor" className="text-gray-200 dark:text-gray-700" /><text x={4} y={y(maxG * f / 1.1) + 4} fontSize="10" className="fill-gray-500">{Math.round((maxG * f) / 1.1)} g</text></g>)}
      {dates.map((d) => <text key={d} x={x(d)} y={H - 6} fontSize="10" textAnchor="middle" className="fill-gray-500">{d.slice(8, 10)}/{d.slice(5, 7)}</text>)}
      {series.map((s) => (
        <g key={s.id}>
          <polyline fill="none" stroke={s.color} strokeWidth={2} points={s.pts.map((p) => `${x(p.date)},${y(p.g)}`).join(" ")} />
          {s.pts.map((p) => <circle key={p.date} cx={x(p.date)} cy={y(p.g)} r={3} fill={s.color} stroke="#fff"><title>{`${s.name} : ${p.g} g le ${p.date.split("-").reverse().join("/")}`}</title></circle>)}
        </g>
      ))}
    </svg>
  );
}

export default function LitterPage({ id }: { id: string }) {
  const { db, run, today, can } = useDemo();
  const litter = (db.litters ?? []).find((l) => l.id === id);
  const mother = litter ? db.patients.find((p) => p.id === litter.motherId) : undefined;
  const pups = useMemo(() => (litter ? puppiesOf(db, litter.id) : []), [db, litter]);
  const w = useMemo(() => weighings(pups), [pups]);
  const alerts = useMemo(() => litterAlerts(pups, litter && mother && profileOf(mother).weightUnit === "kg" ? "kg" : "g"), [pups, litter, mother]);
  const [date, setDate] = useState(today);
  const [grams, setGrams] = useState<Record<string, string>>({});
  const [care, setCare] = useState({ label: "", productId: "", qtyEach: 1, nextDue: "", ids: new Set<string>() });
  if (!litter || !mother) return <RecordNotFound what="Portée" href="/patients" list="patients" />;
  const prof = profileOf(mother);
  const names = youngNameOf(mother);
  const big = prof.weightUnit === "kg";
  const lot = litter.mode === "lot";
  const brood = broodAlive(litter.hatched ?? 0, litter.records);
  const fmtW = (kg: number) => (big ? `${kg.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} kg` : `${Math.round(kg * 1000)} g`);
  const alive = pups.filter((p) => p.vitalStatus === "vivant");
  const lastW = (pid: string) => [...w].reverse().find((x) => x.weights[pid])?.weights[pid];
  const firstW = (pid: string) => w.find((x) => x.weights[pid])?.weights[pid];
  const series = alive.map((p) => ({ id: p.id, name: p.name, color: markColor(p.mark) ?? "#4b6379", pts: w.filter((x) => x.weights[p.id]).map((x) => ({ date: x.date, g: Math.round(x.weights[p.id]! * 1000) })) }));
  const products = db.products.filter((p) => p.status === "actif" && ["antiparasitaire", "vaccin", "medicament", "complement"].includes(p.category));
  const canEdit = can("patients", "update");
  const toggle = (pid: string) => setCare((c) => { const n = new Set(c.ids); if (n.has(pid)) n.delete(pid); else n.add(pid); return { ...c, ids: n }; });

  return (
    <div className="space-y-4" data-testid="litter-page">
      <PageBreadcrumb
        pageTitle={`${lot ? "Couvée" : "Portée"} ${litter.code}`}
        subtitle={lot ? `${mother.name} · ${brood.alive} ${names.many} vivants sur ${litter.hatched} éclos${litter.stillborn ? ` · ${litter.stillborn} œuf(s) non éclos` : ""} · éclosion le ${formatDate(litter.birthDate)} (${ageFrom(litter.birthDate)})` : `${mother.name} · ${alive.length} ${alive.length > 1 ? names.many : names.one.toLowerCase()} vivant(s)${litter.stillborn ? ` · ${litter.stillborn} mort(s)-né(s)` : ""} · nés le ${formatDate(litter.birthDate)} (${ageFrom(litter.birthDate)})`}
        trail={[{ label: "Patients", href: "/patients" }, { label: mother.name, href: `/patients/${mother.id}` }]}
        records={{ clientId: mother.ownerId, patientId: mother.id }}
        actions={canEdit && (
          <>
            {litter.status === "en_cours" && <Button size="sm" variant="outline" onClick={() => run(setLitterStatus, { litterId: litter.id, status: "sevree" })}>Noter le sevrage</Button>}
            {litter.status !== "en_cours" && <Button size="sm" variant="outline" onClick={() => run(setLitterStatus, { litterId: litter.id, status: "en_cours" })}>Rouvrir</Button>}
          </>
        )}
      />
      {alerts.length > 0 && (
        <div className="space-y-1 rounded-2xl border border-warning-300 bg-warning-50 p-3 text-theme-sm text-warning-800 dark:border-warning-500/30 dark:bg-warning-500/10 dark:text-warning-300">
          {alerts.map((a, i) => <p key={i}>⚠ {a.text}</p>)}
          <p className="text-theme-xs opacity-80">Repères indicatifs (perte de poids d&apos;une pesée à l&apos;autre, moins de {Math.round(LIGHT_RATIO * 100)} % du poids moyen de la portée), à valider par le vétérinaire.</p>
        </div>
      )}
      {lot && (
        <ComponentCard title={`Suivi de la couvée`} desc={`Les ${names.many} sont suivis en lot : un relevé par jour`}>
          <BroodTracker start={litter.hatched ?? 0} records={litter.records ?? []} young={names.many} canEdit={canEdit} onAdd={(record) => run(addBroodRecord, { litterId: litter.id, record }).ok} />
        </ComponentCard>
      )}
      {!lot && <ComponentCard title="Les petits" desc="Nom provisoire et marque jusqu'à ce qu'ils soient nommés : ouvrez le dossier pour le renommer ou le céder à son nouveau propriétaire.">
        <div className="overflow-x-auto">
          <table className="w-full text-theme-sm">
            <thead><tr className="border-b border-gray-200 text-left text-theme-xs text-gray-500 dark:border-gray-800"><th className="py-2 pe-3">Petit</th><th className="pe-3">Sexe</th><th className="pe-3">Robe</th><th className="pe-3 text-end">Naissance</th><th className="pe-3 text-end">Dernier poids</th><th className="pe-3 text-end">Gain</th><th>Carnet</th></tr></thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {pups.map((p) => {
                const a = firstW(p.id), b = lastW(p.id);
                return (
                  <tr key={p.id} className={cn(p.vitalStatus === "decede" && "opacity-50")}>
                    <td className="py-2 pe-3">
                      <span className="flex items-center gap-2">
                        {p.avatar ? <img src={p.avatar} alt="" className="size-8 rounded-full object-cover" /> : <span aria-hidden className="size-4 rounded-full border border-gray-300" style={{ background: markColor(p.mark) }} />}
                        <Link href={`/patients/${p.id}`} className="font-medium text-brand-700 hover:underline dark:text-brand-300">{p.name}</Link>
                      </span>
                    </td>
                    <td className="pe-3">{SEX[p.sex] ?? "?"}</td>
                    <td className="pe-3">{p.color || "—"}</td>
                    <td className="pe-3 text-end tabular-nums">{a ? fmtW(a) : "—"}</td>
                    <td className="pe-3 text-end tabular-nums">{b ? fmtW(b) : "—"}</td>
                    <td className="pe-3 text-end tabular-nums">{a && b && b !== a ? `${b > a ? "+" : ""}${fmtW(b - a)}` : "—"}</td>
                    <td className="text-theme-xs text-gray-500">{p.vaccinations.slice(0, 2).map((v) => v.name).join(", ") || "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </ComponentCard>}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {!lot && <ComponentCard title="Pesée de la portée" desc={`Saisissez les poids en ${big ? "kilos" : "grammes"}, tous à la même date`}>
          {canEdit && (
            <div className="space-y-2" data-testid="litter-weighing">
              <label className="text-theme-xs text-gray-600">Date <input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} className="ms-2 h-9 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700" /></label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {alive.map((p) => (
                  <label key={p.id} className="flex items-center gap-2 text-theme-xs">
                    <span aria-hidden className="size-3 shrink-0 rounded-full border border-gray-300" style={{ background: markColor(p.mark) }} />
                    <span className="min-w-0 flex-1 truncate" title={p.name}>{p.mark ? p.mark.replace(/^collier /, "") : p.name}</span>
                    <DecimalInput aria-label={`Poids de ${p.name} en ${big ? "kilos" : "grammes"}`} min={0} step={big ? 0.1 : 5} value={grams[p.id] ?? ""} onChange={(e) => setGrams({ ...grams, [p.id]: e.target.value })} placeholder={big ? "kg" : "g"} className="h-9 w-20 rounded-lg border border-gray-300 bg-transparent px-2 text-end text-sm tabular-nums dark:border-gray-700" />
                  </label>
                ))}
              </div>
              <Button size="sm" variant="accent" onClick={() => { if (run(weighLitter, { litterId: litter.id, date, weightsG: Object.fromEntries(Object.entries(grams).map(([k, v]) => [k, Number(String(v).replace(",", ".")) * (big ? 1000 : 1)]).filter(([, v]) => (v as number) > 0)) }).ok) setGrams({}); }}>Enregistrer la pesée</Button>
            </div>
          )}
          <div className="mt-3">{big ? <ParamChart series={series.map((x) => ({ ...x, pts: x.pts.map((q) => ({ date: q.date, v: q.g / 1000 })) }))} unit="kg" label="Poids" /> : <GrowthChart series={series} />}</div>
        </ComponentCard>}
        <ComponentCard title="Soin de groupe" desc={lot ? "Vaccin, vitamines, anticoccidien donnés au lot : noté au carnet de la mère avec le nombre de sujets ; la quantité totale sort du stock" : "Vermifuge, vaccin, soins de routine : une ligne au carnet de chacun ; la quantité par animal sort du stock si vous choisissez un article"}>
          {canEdit && (
            <div className="space-y-2" data-testid="litter-care">
              <div className="flex flex-wrap gap-1.5">
                {prof.routine.map((r) => <button key={r} type="button" onClick={() => setCare({ ...care, label: r })} className={cn("rounded-full border px-2.5 py-0.5 text-xs", care.label === r ? "border-brand-500 bg-brand-50 text-brand-700" : "border-gray-300 text-gray-600 hover:border-brand-400")}>{r}</button>)}
              </div>
              <div className="flex flex-wrap gap-2">
                <input aria-label="Soin" value={care.label} onChange={(e) => setCare({ ...care, label: e.target.value })} placeholder="Ex. Vermifuge" className="h-9 flex-1 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700" />
                <select aria-label="Article du stock" value={care.productId} onChange={(e) => { const pr = db.products.find((x) => x.id === e.target.value); setCare({ ...care, productId: e.target.value, label: care.label || (pr ? pr.brandName ?? pr.name : "") }); }} className="h-9 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700 dark:bg-gray-900">
                  <option value="">Sans sortie de stock</option>
                  {products.map((x) => <option key={x.id} value={x.id}>{x.brandName ?? x.name}</option>)}
                </select>
                {care.productId && <DecimalInput aria-label="Quantité par animal" min={0} step={0.25} value={care.qtyEach} onChange={(e) => setCare({ ...care, qtyEach: Number(e.target.value) })} className="h-9 w-20 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700" title="Quantité par animal (unité de stock)" />}
                <input aria-label="Prochain rappel" type="date" value={care.nextDue} onChange={(e) => setCare({ ...care, nextDue: e.target.value })} className="h-9 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700" title="Prochain rappel (facultatif)" />
              </div>
              {lot ? <p className="text-theme-xs text-gray-600">Pour le lot : {brood.alive} {names.many}{care.productId ? " · la quantité saisie est le total" : ""}.</p> : <div className="flex flex-wrap gap-2 text-theme-xs">
                {[mother, ...alive].map((p) => (
                  <label key={p.id} className={cn("inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1", care.ids.has(p.id) ? "border-brand-500 bg-brand-50 text-brand-700" : "border-gray-300")}>
                    <input type="checkbox" className="sr-only" checked={care.ids.has(p.id)} onChange={() => toggle(p.id)} />
                    {p.id === mother.id ? `${p.name} (mère)` : p.mark ? p.mark.replace(/^collier /, "") : p.name}
                  </label>
                ))}
                <button type="button" className="text-brand-600 underline" onClick={() => setCare({ ...care, ids: new Set(alive.map((p) => p.id)) })}>tous les petits</button>
              </div>}
              <Button size="sm" variant="accent" disabled={!care.label.trim() || (!lot && !care.ids.size)} onClick={() => { if (run(litterGroupCare, { litterId: litter.id, patientIds: lot ? [mother.id] : [...care.ids], label: lot ? `${care.label} (couvée ${litter.code}, ${brood.alive} ${names.many})` : care.label, date: today, productId: care.productId || undefined, qtyEach: care.productId ? care.qtyEach : undefined, nextDue: care.nextDue || undefined }).ok) setCare({ label: "", productId: "", qtyEach: 1, nextDue: "", ids: new Set() }); }}>{lot ? "Enregistrer le soin du lot" : `Enregistrer le soin (${care.ids.size})`}</Button>
            </div>
          )}
        </ComponentCard>
      </div>
      {!lot && <LitterExam litter={litter} mother={mother} pups={alive} />}
      <LitterRxAdvice litter={litter} mother={mother} animals={lot ? brood.alive : alive.length + 1} young={names.many} />
      {(prof.key === "chien" || prof.key === "chat") && <ComponentCard title="Alimentation" desc="Ration de la mère en lactation (tenant compte de la taille de la portée), puis aliment de sevrage des petits">
        <div className="flex flex-wrap gap-2">
          <Link href={`/alimentation?patient=${mother.id}`} className="inline-flex h-9 items-center rounded-xl border border-gray-300 px-3 text-sm font-medium hover:bg-gray-50 dark:border-gray-700">Ration de {mother.name} (lactation, {alive.length} petits)</Link>
          {alive[0] && <Link href={`/alimentation?patient=${alive[0].id}`} className="inline-flex h-9 items-center rounded-xl border border-gray-300 px-3 text-sm font-medium hover:bg-gray-50 dark:border-gray-700">Ration de sevrage (à partir de {alive[0].name})</Link>}
        </div>
      </ComponentCard>}
    </div>
  );
}
