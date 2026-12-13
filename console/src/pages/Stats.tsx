import { useState } from "react";
import { useConsole } from "../ctx";
import { addMonths, importUsage, monthOf, today } from "../store";
import { Bars, Btn, Card, Field, inputCls, Kpi, Modal, Table, monthLabel } from "../ui";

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
  const months = Array.from({ length: 6 }, (_, i) => addMonths(m0, i - 6));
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
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Animaux suivis" value={sum(rows, "animalsTotal").toLocaleString("fr-FR")} sub={`${sum(rows, "newAnimals")} nouveaux`} />
        <Kpi label="Animaux vus" value={sum(rows, "animalsSeen").toLocaleString("fr-FR")} sub={delta("animalsSeen")} />
        <Kpi label="Consultations" value={sum(rows, "consultations").toLocaleString("fr-FR")} sub={delta("consultations")} />
        <Kpi label="Vaccinations" value={sum(rows, "vaccinations").toLocaleString("fr-FR")} sub={delta("vaccinations")} />
        <Kpi label="Missions" value={opt(rows, "missions").toLocaleString("fr-FR")} sub={`${opt(rows, "farmVaccinated").toLocaleString("fr-FR")} animaux vaccinés en élevage`} />
        <Kpi label="Ventes en pharmacie" value={opt(rows, "pharmacySales").toLocaleString("fr-FR")} sub={optDelta("pharmacySales")} />
        <Kpi label="Diagnostics posés" value={opt(rows, "diagnosed").toLocaleString("fr-FR")} sub={optDelta("diagnosed")} />
        <Kpi label="Suspicions" value={opt(rows, "suspected").toLocaleString("fr-FR")} sub={optDelta("suspected")} />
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
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Vaccinations, 6 derniers mois"><Bars data={months.map((m) => ({ label: monthLabel(m), value: db.usage.filter((u) => u.month === m).reduce((s, u) => s + u.vaccinations, 0) }))} /></Card>
        <Card title={`Animaux vus par espèce (${monthLabel(month)})`}><Bars data={Object.entries(species).sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value }))} /></Card>
      </div>
      <Card title={`Par clinique (${monthLabel(month)})`}>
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
