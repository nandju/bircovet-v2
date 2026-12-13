import { useMemo, useState } from "react";
import { useConsole } from "../ctx";
import { addMonths, monthOf, today } from "../store";
import type { UsageRow } from "../types";
import { Bars, Card, Kpi, Table, monthLabel } from "../ui";

type DS = { d: number; s: number };
const add = (o: Record<string, number>, k: string, n: number) => (o[k] = (o[k] ?? 0) + n);

/**
 * Analyses sanitaires : campagnes, maladies à déclaration obligatoire, vaccinations par maladie, molécules dispensées,
 * et croisements (quelle molécule pour quelle maladie, où, quand). Données agrégées envoyées par les cliniques
 * qui acceptent de partager leurs statistiques sanitaires : jamais un nom de client ou d'animal.
 */
export default function Analyses() {
  const { db } = useConsole();
  const m0 = monthOf(today());
  const [from, setFrom] = useState(addMonths(m0, -6));
  const [to, setTo] = useState(addMonths(m0, -1));
  const [zone, setZone] = useState("");
  const [mol, setMol] = useState("");
  const [dis, setDis] = useState("");
  const city = (id: string) => db.clinics.find((c) => c.id === id)?.city || "Sans ville";
  const zones = [...new Set(db.clinics.map((c) => c.city).filter(Boolean))].sort();
  const rows = useMemo(() => db.usage.filter((u) => u.month >= from && u.month <= to && (!zone || city(u.clinicId) === zone)), [db.usage, from, to, zone]); // eslint-disable-line react-hooks/exhaustive-deps
  const sharing = new Set(rows.filter((u) => u.molecules || u.mdo).map((u) => u.clinicId)).size;
  const agg = useMemo(() => {
    const mdo: Record<string, DS> = {}, mdoZone: Record<string, Record<string, DS>> = {}, vacc: Record<string, number> = {}, mols: Record<string, number> = {}, pairs: Record<string, number> = {};
    const molZone: Record<string, Record<string, number>> = {}, molMonth: Record<string, Record<string, number>> = {}, pairZone: Record<string, Record<string, number>> = {}, pairMonth: Record<string, Record<string, number>> = {};
    const camps: { u: UsageRow; name: string; kind: string; acts: number }[] = [];
    for (const u of rows) {
      const z = city(u.clinicId);
      for (const [k, v] of Object.entries(u.mdo ?? {})) { const x = (mdo[k] = mdo[k] ?? { d: 0, s: 0 }); x.d += v.d; x.s += v.s; const y = ((mdoZone[k] = mdoZone[k] ?? {})[z] = mdoZone[k]![z] ?? { d: 0, s: 0 }); y.d += v.d; y.s += v.s; }
      for (const [k, v] of Object.entries(u.vaccinesByDisease ?? {})) add(vacc, k, v);
      for (const [k, v] of Object.entries(u.molecules ?? {})) { add(mols, k, v); add((molZone[k] = molZone[k] ?? {}), z, v); add((molMonth[k] = molMonth[k] ?? {}), u.month, v); }
      for (const [k, v] of Object.entries(u.pairs ?? {})) { add(pairs, k, v); add((pairZone[k] = pairZone[k] ?? {}), z, v); add((pairMonth[k] = pairMonth[k] ?? {}), u.month, v); }
      for (const [name, c] of Object.entries(u.campaigns ?? {})) camps.push({ u, name, kind: c.kind, acts: c.acts });
    }
    return { mdo, mdoZone, vacc, mols, pairs, molZone, molMonth, pairZone, pairMonth, camps };
  }, [rows]); // eslint-disable-line react-hooks/exhaustive-deps
  const sortDesc = (o: Record<string, number>) => Object.entries(o).sort((a, b) => b[1] - a[1]);
  const topMols = sortDesc(agg.mols);
  const diseases = [...new Set(Object.keys(agg.pairs).map((k) => k.split("|")[0]!))].sort();
  const mdoCases = Object.values(agg.mdo).reduce((s, x) => s + x.d + x.s, 0);
  const pairList = Object.entries(agg.pairs).map(([k, n]) => { const [d, m] = k.split("|"); return { k, d: d!, m: m!, n }; });
  /** Lecture en une phrase : pour chaque molécule, la maladie qui l'explique le plus, la zone et le mois où elle sort le plus. */
  const reading = (m: string) => {
    const linked = pairList.filter((p) => p.m === m).sort((a, b) => b.n - a.n);
    const total = linked.reduce((s, p) => s + p.n, 0);
    const z = sortDesc(agg.molZone[m] ?? {})[0];
    const mo = sortDesc(agg.molMonth[m] ?? {})[0];
    return linked[0] ? `${m} : ${Math.round((linked[0].n / total) * 100)} % des prescriptions reliées à une maladie concernent « ${linked[0].d} »${z ? `, surtout à ${z[0]}` : ""}${mo ? `, avec un pic en ${monthLabel(mo[0])}` : ""}.` : `${m} : aucune consultation avec diagnostic n'y est reliée sur la période.`;
  };
  const molDetail = mol ? pairList.filter((p) => p.m === mol).sort((a, b) => b.n - a.n) : [];
  const disDetail = dis ? pairList.filter((p) => p.d === dis).sort((a, b) => b.n - a.n) : [];
  const months = (() => { const out: string[] = []; for (let m = from; m <= to; m = addMonths(m, 1)) out.push(m); return out; })();
  const sel = "h-10 rounded-lg border border-gray-300 bg-white px-2 text-sm";
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Analyses sanitaires</h1>
          <p className="text-sm text-gray-500">Campagnes, maladies à déclaration obligatoire, vaccinations, molécules dispensées et croisements, par zone et par période. Seules les cliniques qui acceptent de partager leurs statistiques sanitaires sont comptées ({sharing} sur la sélection) ; jamais un nom de client ou d&apos;animal.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs text-gray-500">Du <input type="month" value={from} onChange={(e) => setFrom(e.target.value)} className={sel} /></label>
          <label className="text-xs text-gray-500">au <input type="month" value={to} onChange={(e) => setTo(e.target.value)} className={sel} /></label>
          <select aria-label="Zone" value={zone} onChange={(e) => setZone(e.target.value)} className={sel}><option value="">Toutes les zones</option>{zones.map((z) => <option key={z}>{z}</option>)}</select>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Cas de maladies à déclaration obligatoire" value={mdoCases.toLocaleString("fr-FR")} sub="posés et suspectés" tone={mdoCases ? "red" : undefined} />
        <Kpi label="Campagnes" value={agg.camps.length} sub={`${agg.camps.reduce((s, c) => s + c.acts, 0).toLocaleString("fr-FR")} actes saisis`} />
        <Kpi label="Vaccinations" value={Object.values(agg.vacc).reduce((s, v) => s + v, 0).toLocaleString("fr-FR")} sub="compagnie et élevages (têtes)" />
        <Kpi label="Délivrances de molécules" value={Object.values(agg.mols).reduce((s, v) => s + v, 0).toLocaleString("fr-FR")} sub={`${topMols.length} molécules différentes`} />
      </div>
      <Card title="Maladies à déclaration obligatoire, par zone">
        <p className="mb-2 text-xs text-gray-500">Liste de départ (rage, pestes porcines, PPCB, PPR, fièvre aphteuse, influenza aviaire, Newcastle, charbon, tuberculose, brucellose, dermatose nodulaire), à valider avec les services vétérinaires officiels. Une suspicion n&apos;est pas un cas confirmé.</p>
        <Table rows={Object.entries(agg.mdo).sort((a, b) => b[1].d + b[1].s - (a[1].d + a[1].s))} empty="Aucun cas sur la période." cols={[
          { h: "Maladie", r: ([k]) => k },
          { h: "Posés", right: true, r: ([, v]) => <span className={v.d ? "font-semibold text-red-700" : ""}>{v.d}</span> },
          { h: "Suspicions", right: true, r: ([, v]) => v.s },
          { h: "Zones", r: ([k]) => Object.entries(agg.mdoZone[k] ?? {}).filter(([, v]) => v.d + v.s).map(([z, v]) => `${z} (${v.d}/${v.s})`).join(" · ") },
        ]} />
      </Card>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Campagnes menées">
          <Table rows={agg.camps.sort((a, b) => b.u.month.localeCompare(a.u.month))} empty="Aucune campagne sur la période." cols={[
            { h: "Mois", r: (c) => monthLabel(c.u.month) },
            { h: "Clinique", r: (c) => db.clinics.find((x) => x.id === c.u.clinicId)?.name ?? c.u.clinicId },
            { h: "Zone", r: (c) => city(c.u.clinicId) },
            { h: "Campagne", r: (c) => `${c.name} (${c.kind})` },
            { h: "Actes", right: true, r: (c) => c.acts },
          ]} />
        </Card>
        <Card title="Vaccinations par maladie visée"><Bars data={sortDesc(agg.vacc).slice(0, 12).map(([label, value]) => ({ label, value }))} /></Card>
      </div>
      <Card title="Molécules les plus dispensées">
        <Bars data={topMols.slice(0, 12).map(([label, value]) => ({ label, value }))} />
        <ul className="mt-3 space-y-1 text-sm text-gray-700">{topMols.slice(0, 5).map(([m]) => <li key={m}>• {reading(m)}</li>)}</ul>
      </Card>
      <Card title="Croisements : quelle molécule, pour quelle maladie, où et quand">
        <div className="mb-3 flex flex-wrap gap-2">
          <select aria-label="Molécule" value={mol} onChange={(e) => { setMol(e.target.value); setDis(""); }} className={sel}><option value="">Choisir une molécule…</option>{topMols.map(([m]) => <option key={m}>{m}</option>)}</select>
          <select aria-label="Maladie" value={dis} onChange={(e) => { setDis(e.target.value); setMol(""); }} className={sel}><option value="">ou une maladie…</option>{diseases.map((d) => <option key={d}>{d}</option>)}</select>
        </div>
        {(mol ? molDetail : disDetail).length ? (
          <>
            <Table rows={mol ? molDetail : disDetail} empty="" cols={[
              { h: mol ? "Maladie" : "Molécule", r: (p) => (mol ? p.d : p.m) },
              { h: "Consultations", right: true, r: (p) => p.n },
              { h: "Zones", r: (p) => sortDesc(agg.pairZone[p.k] ?? {}).map(([z, n]) => `${z} (${n})`).join(" · ") },
              { h: "Mois", r: (p) => sortDesc(agg.pairMonth[p.k] ?? {}).slice(0, 3).map(([m, n]) => `${monthLabel(m)} (${n})`).join(" · ") },
            ]} />
            {mol && <div className="mt-3"><p className="mb-1 text-xs text-gray-500">{mol} : délivrances par mois</p><Bars data={months.map((m) => ({ label: monthLabel(m), value: agg.molMonth[mol]?.[m] ?? 0 }))} /></div>}
          </>
        ) : <p className="text-sm text-gray-500">{mol || dis ? "Aucun croisement sur la période." : "Choisissez une molécule pour voir les maladies qui l'expliquent, ou une maladie pour voir les molécules utilisées."}</p>}
      </Card>
    </>
  );
}
