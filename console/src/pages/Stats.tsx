import { useState } from "react";
import { useConsole } from "../ctx";
import { adoption, csv, pct, usageIn, usageSum, type OptKey, type UsageKey } from "../analytics";
import { addMonths, clinicUsers, importUsage, monthOf, today } from "../store";
import { AreaChart, Btn, Card, cx, Donut, Field, Icon, inputCls, Kpi, Meter, Modal, saveFile, Table, monthLabel } from "../ui";

const SERIES: [UsageKey | OptKey, string][] = [["consultations", "Consultations"], ["vaccinations", "Vaccinations"], ["animalsSeen", "Animaux vus"], ["pharmacySales", "Ventes"], ["missions", "Missions"], ["newAnimals", "Nouveaux animaux"]];

export default function Stats() {
  const { db, me, act, go } = useConsole();
  const m0 = monthOf(today());
  const [month, setMonth] = useState(addMonths(m0, -1));
  const [imp, setImp] = useState(false);
  const [code, setCode] = useState("");
  const [forClinic, setForClinic] = useState("");
  const rows = db.usage.filter((u) => u.month === month);
  const prevRows = db.usage.filter((u) => u.month === addMonths(month, -1));
  const sum = (list: typeof rows, k: "consultations" | "vaccinations" | "animalsSeen" | "animalsTotal" | "hospitalisations" | "newAnimals" | "necropsies") => list.reduce((s, u) => s + u[k], 0);
  const delta = (k: Parameters<typeof sum>[1]) => {
    const a = sum(rows, k);
    const b = sum(prevRows, k);
    return b ? `${a >= b ? "+" : ""}${Math.round(((a - b) / b) * 100)} % sur un mois` : "";
  };
  const opt = (list: typeof rows, k: "missions" | "farmVaccinated" | "pharmacySales" | "diagnosed" | "suspected") => list.reduce((s, u) => s + (u[k] ?? 0), 0);
  const optDelta = (k: Parameters<typeof opt>[1]) => { const a = opt(rows, k), b = opt(prevRows, k); return b ? `${a >= b ? "+" : ""}${Math.round(((a - b) / b) * 100)} % sur un mois` : ""; };
  const sick: Record<string, { d: number; s: number; n: number }> = {};
  for (const u of rows) for (const [k, v] of Object.entries(u.pathologies ?? {})) { const x = (sick[k] = sick[k] ?? { d: 0, s: 0, n: 0 }); x.d += v.d; x.s += v.s; x.n++; }
  const sickRows = Object.entries(sick).sort((a, b) => b[1].d + b[1].s - (a[1].d + a[1].s)).slice(0, 15);
  const sharing = rows.filter((u) => u.pathologies).length;
  const species: Record<string, number> = {};
  for (const u of rows) for (const [k, v] of Object.entries(u.species)) species[k] = (species[k] ?? 0) + v;
  const trend = Array.from({ length: 6 }, (_, i) => addMonths(month, i - 5));
  const [shown, setShown] = useState<(UsageKey | OptKey)[]>(["consultations", "vaccinations"]);
  const byCity: Record<string, number> = {};
  const versions: Record<string, string[]> = {};
  for (const u of rows) {
    const c = db.clinics.find((x) => x.id === u.clinicId);
    byCity[c?.city ?? "?"] = (byCity[c?.city ?? "?"] ?? 0) + u.consultations;
    (versions[u.appVersion || "?"] = versions[u.appVersion || "?"] ?? []).push(c?.name ?? u.clinicId);
  }
  const exportCsv = () => void saveFile(new Blob([csv([["Clinique", "Ville", "Mois", "Animaux vus", "Consultations", "Vaccinations", "Ventes", "Missions", "Diagnostics", "Suspicions", "Hospitalisations", "Autopsies", "Utilisateurs actifs", "Version"], ...rows.map((u) => { const c = db.clinics.find((x) => x.id === u.clinicId); return [c?.name ?? u.clinicId, c?.city ?? "", u.month, u.animalsSeen, u.consultations, u.vaccinations, u.pharmacySales ?? "", u.missions ?? "", u.diagnosed ?? "", u.suspected ?? "", u.hospitalisations, u.necropsies, u.activeUsers, u.appVersion]; })])], { type: "text/csv;charset=utf-8" }), `cliva-usage-${month}.csv`);
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Statistiques d&apos;usage</h1>
          <p className="text-sm text-gray-500">Compteurs mensuels envoyés par les cliniques : des nombres seulement, jamais un nom ni un dossier.</p>
        </div>
        <div className="flex items-center gap-2">
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Mois" className="h-10 rounded-lg border border-gray-300 px-2 text-sm" />
          <Btn kind="outline" onClick={() => setImp(true)}>Importer un rapport</Btn>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4" data-testid="stats-kpis">
        {([
          ["Consultations", "consultations", Icon.pulse, true],
          ["Animaux vus", "animalsSeen", Icon.users, false],
          ["Vaccinations", "vaccinations", Icon.chart, false],
          ["Ventes en pharmacie", "pharmacySales", Icon.wallet, false],
          ["Animaux suivis", "animalsTotal", Icon.clinic, false],
          ["Missions en élevage", "missions", Icon.home, false],
          ["Diagnostics posés", "diagnosed", Icon.log, false],
          ["Utilisateurs actifs", "activeUsers", Icon.team, false],
        ] as [string, UsageKey | OptKey, React.ReactNode, boolean][]).map(([label, k, icon, featured]) => (
          <Kpi key={k} featured={featured} icon={icon} label={label} value={usageSum(rows, k).toLocaleString("fr-FR")} spark={trend.map((m) => usageSum(usageIn(db, m), k))} delta={pct(usageSum(rows, k), usageSum(prevRows, k))} goodUp />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2" title="Activité de toutes les cliniques" actions={
          <div className="flex flex-wrap rounded-full bg-gray-100 p-1" role="group" aria-label="Séries">
            {SERIES.map(([k, l]) => <button key={k} type="button" aria-pressed={shown.includes(k)} onClick={() => setShown(shown.includes(k) ? (shown.length > 1 ? shown.filter((x) => x !== k) : shown) : [...shown, k].slice(-2))} className={cx("rounded-full px-3 py-1 text-xs font-medium", shown.includes(k) ? "bg-ink text-cream" : "text-gray-600")}>{l}</button>)}
          </div>
        }>
          <AreaChart labels={trend.map(monthLabel)} series={shown.map((k) => ({ name: SERIES.find((x) => x[0] === k)![1], data: trend.map((m) => usageSum(usageIn(db, m), k)) }))} />
          <p className="mt-1 text-[11px] text-gray-500">Deux séries au plus à la fois. Six derniers mois jusqu&apos;au mois choisi.</p>
        </Card>
        <Card title={`Animaux vus par espèce`}>
          {Object.keys(species).length ? <Donut data={Object.entries(species).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([label, value]) => ({ label, value }))} /> : <p className="text-sm text-gray-500">Aucun rapport ce mois.</p>}
        </Card>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card title="Modules utilisés">
          <p className="mb-3 text-xs text-gray-500">Part des cliniques qui s&apos;en sont servies dans le mois. Un module peu utilisé : formation à proposer, ou fonction à revoir.</p>
          <div className="space-y-2.5">{adoption(rows).map((x) => <Meter key={x.label} label={x.label} value={x.value} tone={x.value >= 60 ? "brand" : x.value >= 30 ? "amber" : "red"} />)}</div>
          <button type="button" className="mt-3 text-sm font-medium text-brand-700 underline" onClick={() => go("/modules")}>Voir page par page, et quoi améliorer</button>
        </Card>
        <Card title="Places utilisées">
          <p className="mb-3 text-xs text-gray-500">Utilisateurs actifs sur utilisateurs prévus par la formule. À 90 % et plus : proposer des utilisateurs supplémentaires ; sous 40 % : accompagner la prise en main.</p>
          <div className="space-y-2.5">
            {rows.map((u) => { const c = db.clinics.find((x) => x.id === u.clinicId); if (!c) return null; const seats = clinicUsers(db, c); const v = seats ? Math.round((u.activeUsers / seats) * 100) : null; return <Meter key={u.clinicId} label={c.name} value={v ?? u.activeUsers} max={v === null ? Math.max(1, u.activeUsers) : 100} suffix={v === null ? " (illimité)" : " %"} tone={v === null ? "brand" : v >= 90 ? "lime" : v < 40 ? "red" : "brand"} hint={`${u.activeUsers} actif(s)${seats ? ` sur ${seats}` : ""}${v !== null && v >= 90 ? " · proposer des utilisateurs supplémentaires" : v !== null && v < 40 ? " · à accompagner" : ""}`} />; })}
            {!rows.length && <p className="text-sm text-gray-500">Aucun rapport ce mois.</p>}
          </div>
        </Card>
        <Card title="Par ville et par version">
          <div className="space-y-2.5">{Object.entries(byCity).sort((a, b) => b[1] - a[1]).map(([city, n]) => <Meter key={city} label={city} value={n} max={Math.max(...Object.values(byCity), 1)} suffix=" consult." />)}</div>
          <div className="mt-4 border-t border-gray-100 pt-3">
            <p className="mb-2 text-sm font-semibold text-ink">Version de Cliva installée</p>
            <ul className="space-y-1 text-sm">{Object.entries(versions).sort((a, b) => b[0].localeCompare(a[0], "fr", { numeric: true })).map(([v, list]) => <li key={v} className="flex items-baseline justify-between gap-2"><span className="font-medium tabular-nums">{v}</span><span className="min-w-0 truncate text-xs text-gray-500">{list.join(", ")}</span></li>)}</ul>
            <p className="mt-1 text-[11px] text-gray-500">Une clinique restée sur une ancienne version n&apos;a pas les dernières corrections : la relancer.</p>
          </div>
        </Card>
      </div>
      <Card title={`Maladies les plus notées (${monthLabel(month)})`}>
        <p className="mb-2 text-xs text-gray-500">Libellés comptés, sans aucun nom de client ou d&apos;animal, envoyés par les cliniques qui l&apos;acceptent ({sharing} sur {rows.length} ce mois). Les libellés sont ceux saisis par les vétérinaires.</p>
        {sickRows.length ? (
          <Table rows={sickRows} empty="" cols={[
            { h: "Maladie", r: ([k]) => k },
            { h: "Diagnostics posés", right: true, r: ([, v]) => v.d },
            { h: "Suspicions", right: true, r: ([, v]) => v.s },
            { h: "Cliniques", right: true, r: ([, v]) => v.n },
          ]} />
        ) : <p className="text-sm text-gray-500">Aucune clinique n&apos;a partagé ses maladies pour ce mois.</p>}
      </Card>
      <Card title={`Par clinique (${monthLabel(month)})`} actions={<Btn kind="outline" small onClick={exportCsv}>Exporter en CSV</Btn>}>
        <Table
          rows={rows}
          onRow={(u) => go(`/cliniques/${u.clinicId}`)}
          empty="Aucun rapport pour ce mois."
          cols={[
            { h: "Clinique", r: (u) => db.clinics.find((c) => c.id === u.clinicId)?.name ?? u.clinicId },
            { h: "Animaux vus", right: true, r: (u) => u.animalsSeen },
            { h: "Consultations", right: true, r: (u) => { const p = prevRows.find((x) => x.clinicId === u.clinicId); const d = p?.consultations ? Math.round(((u.consultations - p.consultations) / p.consultations) * 100) : null; return <span>{u.consultations}{d !== null && <span className={`ms-1 text-xs ${d < -30 ? "text-red-600" : "text-gray-500"}`}>({d >= 0 ? "+" : ""}{d} %)</span>}</span>; } },
            { h: "Vaccinations", right: true, r: (u) => u.vaccinations },
            { h: "Ventes", right: true, r: (u) => u.pharmacySales ?? "—" },
            { h: "Missions", right: true, r: (u) => u.missions ?? "—" },
            { h: "Diag. / susp.", right: true, r: (u) => (u.diagnosed == null ? "—" : `${u.diagnosed} / ${u.suspected ?? 0}`) },
            { h: "Hospit.", right: true, r: (u) => u.hospitalisations },
            { h: "Autopsies", right: true, r: (u) => u.necropsies },
            { h: "Utilisateurs", right: true, r: (u) => u.activeUsers },
          ]}
        />
      </Card>
      {imp && (
        <Modal title="Importer un rapport d'usage" onClose={() => setImp(false)} footer={<><Btn kind="outline" onClick={() => setImp(false)}>Annuler</Btn><Btn onClick={() => void act(() => importUsage(db, me, code, forClinic || undefined)).then((ok) => ok && (setImp(false), setCode("")))}>Importer</Btn></>}>
          <p className="text-sm text-gray-600">Dans Cliva : Administration › Licence et abonnement › « Copier le rapport d&apos;usage ». Avec le serveur, cette étape disparaît : les compteurs arrivent seuls chaque jour.</p>
          <Field label="Rapport"><textarea className={`${inputCls} h-auto py-2 font-mono text-xs`} rows={4} value={code} onChange={(e) => setCode(e.target.value)} placeholder="CLIVA-USAGE.…" /></Field>
          <Field label="Clinique (si elle n'est pas reconnue)"><select className={inputCls} value={forClinic} onChange={(e) => setForClinic(e.target.value)}><option value="">Reconnue d&apos;après la licence</option>{db.clinics.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
        </Modal>
      )}
    </>
  );
}
