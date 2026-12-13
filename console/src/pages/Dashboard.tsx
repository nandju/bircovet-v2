import { useConsole } from "../ctx";
import { addMonths, COVER_LABEL, cover, licencePaid, monthOf, mrr, today } from "../store";
import { Badge, Bars, Card, Kpi, Table, fcfa, fdate, monthLabel } from "../ui";

export default function Dashboard() {
  const { db, go } = useConsole();
  const t = today();
  const m0 = monthOf(t);
  const billed = db.clinics.filter((c) => c.status === "actif");
  const states = billed.map((c) => ({ c, ...cover(c, t, db.graceDays) }));
  const late = states.filter((s) => s.state === "en_retard");
  const soon = states.filter((s) => s.state === "a_renouveler");
  const paidMonth = db.payments.filter((p) => p.date.slice(0, 7) === m0).reduce((s, p) => s + p.amount, 0);
  const paidYear = db.payments.filter((p) => p.date.slice(0, 4) === t.slice(0, 4)).reduce((s, p) => s + p.amount, 0);
  const licenceDue = billed.reduce((s, c) => s + Math.max(0, c.licencePrice - licencePaid(db, c.id)), 0);
  const last = addMonths(m0, -1);
  const usageLast = db.usage.filter((u) => u.month === last);
  const sum = (k: "consultations" | "vaccinations" | "animalsSeen" | "animalsTotal") => usageLast.reduce((s, u) => s + u[k], 0);
  const months = Array.from({ length: 6 }, (_, i) => addMonths(m0, i - 6));
  const series = months.map((m) => ({ label: monthLabel(m), value: db.usage.filter((u) => u.month === m).reduce((s, u) => s + u.consultations, 0) }));
  const revenue = months.map((m) => ({ label: monthLabel(m), value: db.payments.filter((p) => p.date.slice(0, 7) === m).reduce((s, p) => s + p.amount, 0) }));
  // Clinique qui décroche : usage du dernier mois < 40 % de la moyenne des 3 mois d'avant, ou aucun rapport depuis plus de 35 jours.
  const quiet = db.clinics.filter((c) => c.status === "actif" || c.status === "interne").flatMap((c) => {
    const mine = db.usage.filter((u) => u.clinicId === c.id).sort((a, b) => a.month.localeCompare(b.month));
    const lastRow = mine.at(-1);
    if (!lastRow) return [{ c, why: "Aucun rapport d'usage reçu" }];
    const prev = mine.slice(-4, -1);
    const avg = prev.length ? prev.reduce((s, u) => s + u.consultations, 0) / prev.length : 0;
    if (avg > 0 && lastRow.consultations < avg * 0.4) return [{ c, why: `Activité en forte baisse (${lastRow.consultations} consultations en ${monthLabel(lastRow.month)} contre ${Math.round(avg)} en moyenne)` }];
    if (lastRow.month < addMonths(m0, -1)) return [{ c, why: `Dernier rapport : ${monthLabel(lastRow.month)}` }];
    return [];
  });
  return (
    <>
      <div>
        <h1 className="text-2xl font-semibold text-ink">Tableau de bord</h1>
        <p className="text-sm text-gray-500">{db.editorName} · {fdate(t)}</p>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Cliniques abonnées" value={billed.length} sub={`${db.clinics.filter((c) => c.status === "prospect").length} prospect(s)`} />
        <Kpi label="Revenu mensuel récurrent" value={fcfa(mrr(db))} sub="abonnements ramenés au mois" />
        <Kpi label="Encaissé ce mois" value={fcfa(paidMonth)} sub={`${fcfa(paidYear)} depuis janvier`} />
        <Kpi label="Licences restant à encaisser" value={fcfa(licenceDue)} />
        <Kpi label="Abonnements en retard" value={late.length} tone={late.length ? "red" : undefined} sub={late.length ? late.map((s) => s.c.name).join(", ") : "aucun"} />
        <Kpi label="À renouveler (30 j)" value={soon.length} tone={soon.length ? "amber" : undefined} />
        <Kpi label={`Consultations (${monthLabel(last)})`} value={sum("consultations").toLocaleString("fr-FR")} sub={`${sum("animalsSeen").toLocaleString("fr-FR")} animaux vus`} />
        <Kpi label={`Vaccinations (${monthLabel(last)})`} value={sum("vaccinations").toLocaleString("fr-FR")} sub={`${sum("animalsTotal").toLocaleString("fr-FR")} animaux suivis au total`} />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Consultations, toutes cliniques"><Bars data={series} /></Card>
        <Card title="Encaissements de l'éditeur"><Bars data={revenue} unit=" F" /></Card>
      </div>
      <Card title="À traiter">
        <Table
          rows={[...late.map((s) => ({ c: s.c, what: <Badge tone="red">{COVER_LABEL[s.state]}</Badge>, why: `Échéance ${fdate(s.c.paidUntil)} (${Math.abs(s.days ?? 0)} j de retard)` })), ...soon.map((s) => ({ c: s.c, what: <Badge tone="amber">{COVER_LABEL[s.state]}</Badge>, why: `Échéance ${fdate(s.c.paidUntil)}${(s.days ?? 0) < 0 ? " (en tolérance)" : ` dans ${s.days} j`}` })), ...quiet.map((q) => ({ c: q.c, what: <Badge tone="blue">Usage</Badge>, why: q.why }))]}
          cols={[{ h: "Clinique", r: (x) => <span className="font-medium">{x.c.name}</span> }, { h: "Sujet", r: (x) => x.what }, { h: "Détail", r: (x) => x.why }]}
          onRow={(x) => go(`/cliniques/${x.c.id}`)}
          empty="Rien à traiter : abonnements à jour, cliniques actives."
        />
      </Card>
    </>
  );
}
