import { useState } from "react";
import { forecast, funnel, health, HEALTH_LABEL, monthlyDue, months, mrrSeries, paidIn, pct, upcoming, usageIn, usageSum } from "../analytics";
import { useConsole } from "../ctx";
import { addMonths, COVER_LABEL, cover, licenceLeft, monthOf, mrr, today } from "../store";
import { AreaChart, Badge, Card, cx, Donut, fcfa, fdate, Icon, Kpi, Meter, monthLabel, Table } from "../ui";

type Curve = "revenus" | "consultations" | "animaux";

export default function Dashboard() {
  const { db, go } = useConsole();
  const [curve, setCurve] = useState<Curve>("revenus");
  const t = today();
  const m0 = monthOf(t);
  const prevM = addMonths(m0, -1);
  const billed = db.clinics.filter((c) => c.status === "actif");
  const states = billed.map((c) => ({ c, ...cover(c, t, db.graceDays) }));
  const late = states.filter((s) => s.state === "en_retard");
  const soon = states.filter((s) => s.state === "a_renouveler");
  const lateAmount = late.reduce((s, x) => s + monthlyDue(db, x.c), 0);
  const ms12 = months(12, addMonths(m0, 1));
  const mrrS = mrrSeries(db, ms12);
  const paidS = ms12.map((m) => paidIn(db, m));
  const ms6 = months(6);
  const consS = ms6.map((m) => usageSum(usageIn(db, m), "consultations"));
  const seenS = ms6.map((m) => usageSum(usageIn(db, m), "animalsSeen"));
  const vacS = ms6.map((m) => usageSum(usageIn(db, m), "vaccinations"));
  const newThisMonth = db.clinics.filter((c) => c.status === "actif" && c.createdAt.slice(0, 7) === m0).length;
  const licenceDue = billed.reduce((s, c) => s + licenceLeft(db, c), 0);
  const arpa = billed.length ? mrr(db) / billed.length : 0;
  const fc = forecast(db, t);
  const up = upcoming(db, 30, t);
  const fun = funnel(db);
  const byPlan = db.plans.map((p) => ({ label: p.name, value: billed.filter((c) => c.planId === p.id).length, mrr: billed.filter((c) => c.planId === p.id).reduce((s, c) => s + monthlyDue(db, c), 0) })).filter((x) => x.value);
  const scored = db.clinics.filter((c) => c.status === "actif" || c.status === "interne").map((c) => ({ c, h: health(db, c, t) })).sort((a, b) => a.h.score - b.h.score);
  // Semaine en cours (lundi → dimanche) avec les échéances.
  const monday = (() => { const d = new Date(`${t}T00:00:00Z`); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d; })();
  const week = Array.from({ length: 14 }, (_, i) => { const d = new Date(monday); d.setUTCDate(d.getUTCDate() + i); return d.toISOString().slice(0, 10); });
  const curves: Record<Curve, { labels: string[]; series: { name: string; data: number[] }[]; format?: (n: number) => string }> = {
    revenus: { labels: ms12.map(monthLabel), series: [{ name: "Encaissé", data: paidS }, { name: "Revenu récurrent (mois)", data: mrrS }], format: fcfa },
    consultations: { labels: ms6.map(monthLabel), series: [{ name: "Consultations", data: consS }, { name: "Vaccinations", data: vacS }] },
    animaux: { labels: ms6.map(monthLabel), series: [{ name: "Animaux vus", data: seenS }] },
  };
  const cur = curves[curve];
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Tableau de bord</h1>
          <p className="text-sm text-gray-500">{db.editorName} · abonnements, encaissements et usage des cliniques</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4" data-testid="kpis">
        <Kpi featured icon={Icon.chart} label="Revenu mensuel récurrent" value={fcfa(mrr(db))} spark={mrrS} delta={pct(mrrS.at(-1)!, mrrS.at(-2)!)} sub={`${fcfa(mrr(db) * 12)} par an · ${fcfa(arpa)} par clinique`} />
        <Kpi icon={Icon.wallet} label="Encaissé ce mois" value={fcfa(paidIn(db, m0))} spark={paidS} delta={pct(paidIn(db, m0), paidIn(db, prevM))} sub={`${fcfa(db.payments.filter((p) => p.date.slice(0, 4) === t.slice(0, 4)).reduce((s, p) => s + p.amount, 0))} depuis janvier`} />
        <Kpi icon={Icon.clinic} label="Cliniques abonnées" value={billed.length} sub={`${newThisMonth ? `+${newThisMonth} ce mois · ` : ""}${db.clinics.filter((c) => c.status === "prospect").length} prospect(s) · ${db.clinics.filter((c) => c.status === "resilie").length} résiliée(s)`} />
        <Kpi icon={Icon.bell} label="Retards de paiement" value={late.length ? fcfa(lateAmount) : "0"} tone={late.length ? "red" : undefined} sub={late.length ? `${late.length} clinique(s) · ${soon.length} à renouveler sous 30 j` : `aucun · ${soon.length} à renouveler sous 30 j`} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2" title="Évolution" actions={
          <div className="flex rounded-full bg-gray-100 p-1" role="group" aria-label="Courbe">
            {([["revenus", "Revenus"], ["consultations", "Consultations"], ["animaux", "Animaux vus"]] as [Curve, string][]).map(([k, l]) => (
              <button key={k} type="button" aria-pressed={curve === k} onClick={() => setCurve(k)} className={cx("rounded-full px-3 py-1 text-xs font-medium", curve === k ? "bg-ink text-cream" : "text-gray-600")}>{l}</button>
            ))}
          </div>
        }>
          <AreaChart labels={cur.labels} series={cur.series} format={cur.format} />
          {curve === "revenus" && <p className="mt-2 text-[11px] text-gray-500">Revenu récurrent passé : estimé à partir des cliniques actives aujourd&apos;hui et de leur date d&apos;arrivée.</p>}
        </Card>
        <Card title="Cliniques par formule">
          <Donut data={byPlan.map((p) => ({ label: p.label, value: p.value }))} total={billed.length} />
          <div className="mt-4 space-y-2">
            {byPlan.map((p) => <Meter key={p.label} label={`${p.label} · part du revenu`} value={Math.round((p.mrr / (mrr(db) || 1)) * 100)} hint={`${fcfa(p.mrr)} par mois`} />)}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card title="Échéances des 2 prochaines semaines" className="xl:col-span-2">
          <div className="grid grid-cols-7 gap-1.5 text-center" data-testid="week">
            {week.map((d) => {
              const ev = up.filter((x) => x.date === d);
              const isToday = d === t;
              return (
                <div key={d} className={cx("rounded-xl px-1 py-2", isToday ? "bg-ink text-cream" : ev.length ? "bg-lime/40" : "bg-gray-50")} title={ev.map((e) => e.label).join(", ")}>
                  <p className={cx("text-[11px]", isToday ? "text-cream/70" : "text-gray-500")}>{new Date(`${d}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "short" })}</p>
                  <p className="text-base font-semibold tabular-nums">{Number(d.slice(8))}</p>
                  <p className="h-3 text-[10px] leading-3">{ev.length ? "•".repeat(Math.min(3, ev.length)) : ""}</p>
                </div>
              );
            })}
          </div>
          <ul className="mt-3 divide-y divide-gray-100">
            {up.slice(0, 6).map((e, i) => (
              <li key={i} className="flex items-center gap-3 py-2 text-sm">
                <span className="w-14 shrink-0 tabular-nums text-gray-500">{fdate(e.date).slice(0, 5)}</span>
                <Badge tone={e.kind === "essai" ? "blue" : "amber"}>{e.kind === "essai" ? "Fin d'essai" : e.kind === "maintenance" ? "Maintenance" : "Renouvellement"}</Badge>
                <button type="button" className="min-w-0 flex-1 truncate text-start font-medium hover:underline" onClick={() => go(e.clinicId ? `/cliniques/${e.clinicId}` : "/essais")}>{e.label}</button>
                {e.amount !== undefined && <span className="shrink-0 tabular-nums text-gray-700">{fcfa(e.amount)}</span>}
              </li>
            ))}
            {!up.length && <li className="py-3 text-sm text-gray-500">Aucune échéance dans les 30 jours.</li>}
          </ul>
        </Card>
        <Card title="Encaissements attendus">
          <div className="space-y-3">
            <Meter label="Sous 30 jours" value={fc.d30} max={fc.d90 || 1} suffix=" F" tone="brand" />
            <Meter label="Sous 60 jours" value={fc.d60} max={fc.d90 || 1} suffix=" F" tone="brand" />
            <Meter label="Sous 90 jours" value={fc.d90} max={fc.d90 || 1} suffix=" F" tone="lime" />
          </div>
          <p className="mt-2 text-[11px] text-gray-500">Abonnements arrivant à échéance (retards compris), au tarif convenu. Licences restant à encaisser : {fcfa(licenceDue)}.</p>
          <div className="mt-4 border-t border-gray-100 pt-3">
            <p className="mb-2 text-sm font-semibold text-ink">Essais de la démo</p>
            <div className="grid grid-cols-4 gap-2 text-center">
              {[["Demandes", fun.requests], ["En attente", fun.pending], ["Validées", fun.approved], ["Clientes", fun.converted]].map(([l, v]) => (
                <div key={l as string} className="rounded-xl bg-gray-50 py-2"><p className="text-lg font-semibold tabular-nums text-ink">{v}</p><p className="text-[11px] text-gray-500">{l}</p></div>
              ))}
            </div>
            <p className="mt-1.5 text-[11px] text-gray-500">Taux de conversion : {fun.approved ? `${Math.round((fun.converted / fun.approved) * 100)} %` : "—"} des essais validés.</p>
          </div>
        </Card>
      </div>

      <Card title="Santé des cliniques" actions={<a href="#/statistiques" className="text-xs font-medium text-brand-600 hover:underline">Statistiques d&apos;usage</a>}>
        <p className="mb-3 text-xs text-gray-500">Note sur 100 : paiement à jour, rapport d&apos;usage reçu, activité stable, utilisateurs actifs. Les plus fragiles d&apos;abord.</p>
        <div className="grid grid-cols-1 gap-x-8 gap-y-3 md:grid-cols-2" data-testid="health">
          {scored.map(({ c, h }) => (
            <button key={c.id} type="button" onClick={() => go(`/cliniques/${c.id}`)} className="text-start">
              <Meter label={<span><span className="font-medium text-ink">{c.name}</span> <span className={cx("ms-1 rounded-full px-1.5 py-0.5 text-[10px] font-semibold", h.level === "bonne" ? "bg-emerald-50 text-emerald-700" : h.level === "a_suivre" ? "bg-amber-50 text-amber-800" : "bg-red-50 text-red-700")}>{HEALTH_LABEL[h.level]}</span></span>} value={h.score} suffix="/100" tone={h.level === "bonne" ? "brand" : h.level === "a_suivre" ? "amber" : "red"} hint={h.reasons.length ? h.reasons.join(" · ") : `${h.used} utilisateur(s) actif(s)${h.seats ? ` sur ${h.seats}` : ""}`} />
            </button>
          ))}
        </div>
      </Card>

      <Card title="À traiter">
        <Table
          rows={[...late.map((s) => ({ c: s.c, what: <Badge tone="red">{COVER_LABEL[s.state]}</Badge>, why: `Échéance ${fdate(s.c.paidUntil)} (${Math.abs(s.days ?? 0)} j de retard)` })), ...soon.map((s) => ({ c: s.c, what: <Badge tone="amber">{COVER_LABEL[s.state]}</Badge>, why: `Échéance ${fdate(s.c.paidUntil)}${(s.days ?? 0) < 0 ? " (en tolérance)" : ` dans ${s.days} j`}` })), ...scored.filter((x) => x.h.level === "a_risque").map((x) => ({ c: x.c, what: <Badge tone="blue">Usage</Badge>, why: x.h.reasons.join(" · ") }))]}
          cols={[{ h: "Clinique", r: (x) => <span className="font-medium">{x.c.name}</span> }, { h: "Sujet", r: (x) => x.what }, { h: "Détail", r: (x) => x.why }]}
          onRow={(x) => go(`/cliniques/${x.c.id}`)}
          empty="Rien à traiter : abonnements à jour, cliniques actives."
        />
      </Card>
    </>
  );
}
