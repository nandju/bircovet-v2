import { useState } from "react";
import { FEATURES, licenceState, neverExpires } from "../../../src/lib/licence";
import { useConsole } from "../ctx";
import { can, clinicDue, clinicGross, clinicUsers, discountOn, discountText, licenceLeft, COVER_LABEL, cover, featuresOf, JOB_LABEL, licencePaid, lifeOnly, MAINT_LABEL, maintenanceOf, staleClinics, today } from "../store";
import { Badge, Bars, Btn, Card, Table, fcfa, fdate, monthLabel } from "../ui";
import ClinicModal from "./ClinicModal";
import { coverTone, STATUS_LABEL } from "./Clinics";
import IssueKeyModal from "./IssueKeyModal";
import { ClinicCard } from "./Openings";
import { maintTone } from "./Maintenance";
import PaymentModal, { AmountCell, KIND_LABEL, METHOD_LABEL } from "./PaymentModal";

export default function ClinicPage({ id }: { id: string }) {
  const { db, me, go } = useConsole();
  const [edit, setEdit] = useState(false);
  const [pay, setPay] = useState(false);
  const [key, setKey] = useState(false);
  const c = db.clinics.find((x) => x.id === id);
  if (!c) return <p>Clinique introuvable. <a href="#/cliniques" className="text-brand-700 underline">Retour</a></p>;
  const t = today();
  const plan = db.plans.find((p) => p.id === c.planId);
  const s = cover(c, t, db.graceDays);
  const maint = maintenanceOf(c, t), jobs = (db.jobs ?? []).filter((j) => j.clinicId === c.id);
  const feats = new Set(featuresOf(db, c));
  const keys = db.keys.filter((k) => k.clinicId === c.id);
  const activeKey = keys.find((k) => !k.revokedAt);
  const usage = db.usage.filter((u) => u.clinicId === c.id).sort((a, b) => a.month.localeCompare(b.month)).slice(-6);
  const lastU = usage.at(-1);
  const keyBehind = activeKey && c.paidUntil && activeKey.payload.expiresAt < c.paidUntil;
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <a href="#/cliniques" className="text-xs text-gray-500 hover:text-brand-700">← Cliniques</a>
          <h1 className="text-2xl font-semibold text-ink">{c.name}</h1>
          <p className="text-sm text-gray-500">{c.code} · {c.city} · {c.contactName} · {c.phone} · {c.email}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {can(me, "cliniques") && <Btn kind="outline" onClick={() => setEdit(true)}>Modifier</Btn>}
          {can(me, "paiements") && <Btn kind="outline" onClick={() => setPay(true)}>Enregistrer un paiement</Btn>}
          {can(me, "licences") && <Btn onClick={() => setKey(true)}>Délivrer une clé</Btn>}
        </div>
      </div>
      {keyBehind && <p className="rounded-xl bg-amber-50 px-4 py-2 text-sm text-amber-900">L&apos;abonnement est payé jusqu&apos;au {fdate(c.paidUntil)} mais la clé active s&apos;arrête au {fdate(activeKey!.payload.expiresAt)} : délivrez une nouvelle clé.</p>}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card title="Abonnement">
          <dl className="space-y-1.5 text-sm">
            <div className="flex justify-between"><dt className="text-gray-500">Statut</dt><dd><Badge tone={c.status === "actif" ? "green" : "gray"}>{STATUS_LABEL[c.status]}</Badge></dd></div>
            <div className="flex justify-between"><dt className="text-gray-500">Formule</dt><dd>{plan?.name ?? "—"}</dd></div>
            <div className="flex justify-between"><dt className="text-gray-500">Couverture</dt><dd><Badge tone={coverTone(s.state)}>{COVER_LABEL[s.state]}</Badge> {lifeOnly(c) ? "" : fdate(c.paidUntil)}</dd></div>
            <div className="flex justify-between"><dt className="text-gray-500">Abonnement</dt><dd>{lifeOnly(c) ? "Aucun, tout est acheté" : <>{fcfa(clinicDue(db, c))} / {c.period === "annuel" ? "an" : "mois"}{c.extraUsers ? ` (dont ${c.extraUsers} utilisateur(s) supplémentaire(s))` : ""}</>}</dd></div>
            {discountOn(c, t) && !lifeOnly(c) && <div className="flex justify-between gap-3" data-testid="clinic-discount"><dt className="text-gray-500">Remise</dt><dd className="text-end">{discountText(c.discount!)} <span className="text-gray-500">(au lieu de {fcfa(clinicGross(db, c))})</span>{c.discount!.reason && <span className="block text-xs text-gray-500">{c.discount!.reason}</span>}</dd></div>}
            <div className="flex justify-between gap-3"><dt className="text-gray-500">Maintenance</dt><dd className="text-end"><Badge tone={maintTone(maint.state)}>{MAINT_LABEL[maint.state]}</Badge>{c.maintenance ? ` ${c.maintenance.paidUntil ? fdate(c.maintenance.paidUntil) : ""} · ${fcfa(c.maintenance.amount)} / ${c.maintenance.period === "annuel" ? "an" : "mois"}` : ""}</dd></div>
            <div className="flex justify-between"><dt className="text-gray-500">Installation et formation</dt><dd>{fcfa(licencePaid(db, c.id))} payés sur {fcfa(c.licencePrice)}{licenceLeft(db, c) === 0 && licencePaid(db, c.id) < c.licencePrice ? ", le reste en remise" : ""}</dd></div>
            <div className="flex justify-between"><dt className="text-gray-500">Clé active</dt><dd>{activeKey ? neverExpires(activeKey.payload) ? "à vie" : `jusqu'au ${fdate(activeKey.payload.expiresAt)} (${licenceState(activeKey.payload, t).state.replace("_", " ")})` : "aucune"}</dd></div>
          </dl>
          {c.notes && <p className="mt-3 rounded-lg bg-gray-50 p-2 text-xs text-gray-600">{c.notes}</p>}
        </Card>
        <Card title={`Fonctions (${feats.size}/${FEATURES.length})`} className="lg:col-span-2">
          <div className="flex flex-wrap gap-1.5">
            {FEATURES.map((f) => <Badge key={f.key} tone={feats.has(f.key) ? "green" : "gray"}>{feats.has(f.key) ? "✓ " : ""}{f.label}{c.lifetime?.includes(f.key) ? " (à vie)" : ""}</Badge>)}
          </div>
          <p className="mt-2 text-xs text-gray-500">Utilisateurs : {clinicUsers(db, c) || "illimité"} · sites : {c.maxSites ?? plan?.maxSites ?? 0 ? c.maxSites ?? plan?.maxSites : "illimité"}{lastU ? ` · utilisés en ${monthLabel(lastU.month)} : ${lastU.activeUsers} utilisateur(s), ${lastU.sites} site(s)` : ""}</p>
        </Card>
      </div>
      {["actif", "interne", "suspendu"].includes(c.status) && <ClinicCard c={c} stale={staleClinics(db).some((x) => x.id === c.id)} />}
      {jobs.length > 0 && <Card title="Interventions" actions={<a href="#/maintenance" className="text-sm text-brand-700 underline">Tout voir</a>}><ul className="divide-y divide-gray-100 text-sm">{jobs.slice(0, 5).map((j) => <li key={j.id} className="flex flex-wrap justify-between gap-2 py-2"><span>{JOB_LABEL[j.kind]} : {j.title}</span><span className="text-gray-500">{j.status === "fait" ? `Fait le ${fdate(j.doneOn)}` : `Prévu le ${fdate(j.dueOn)}`}</span></li>)}</ul></Card>}
      <Card title="Usage (compteurs envoyés par la clinique)">
        {usage.length ? (
          <>
            <Bars data={usage.map((u) => ({ label: monthLabel(u.month), value: u.consultations }))} />
            <Table
              rows={[...usage].reverse()}
              cols={[
                { h: "Mois", r: (u) => monthLabel(u.month) },
                { h: "Animaux suivis", right: true, r: (u) => u.animalsTotal },
                { h: "Animaux vus", right: true, r: (u) => u.animalsSeen },
                { h: "Consultations", right: true, r: (u) => u.consultations },
                { h: "Vaccinations", right: true, r: (u) => u.vaccinations + (u.farmVaccinated ? ` (+${u.farmVaccinated} en élevage)` : "") },
                { h: "Ventes", right: true, r: (u) => u.pharmacySales ?? "—" },
                { h: "Missions", right: true, r: (u) => u.missions ?? "—" },
                { h: "Diag. / susp.", right: true, r: (u) => (u.diagnosed == null ? "—" : `${u.diagnosed} / ${u.suspected ?? 0}`) },
                { h: "Hospit.", right: true, r: (u) => u.hospitalisations },
                { h: "Utilisateurs", right: true, r: (u) => u.activeUsers },
                { h: "Version", r: (u) => u.appVersion },
              ]}
            />
          </>
        ) : <p className="text-sm text-gray-500">Aucun rapport d&apos;usage reçu.</p>}
        {usage.length > 0 && usage[usage.length - 1]!.pathologies && <p className="mt-2 text-xs text-gray-500">Maladies notées ({monthLabel(usage[usage.length - 1]!.month)}) : {Object.entries(usage[usage.length - 1]!.pathologies!).slice(0, 10).map(([k, v]) => `${k} ${v.d}/${v.s}`).join(" · ")} (posés / suspicions)</p>}
      </Card>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Paiements">
          <Table rows={db.payments.filter((p) => p.clinicId === c.id)} empty="Aucun paiement." cols={[{ h: "Date", r: (p) => fdate(p.date) }, { h: "Objet", r: (p) => `${KIND_LABEL[p.kind]}${p.periods ? ` × ${p.periods}` : ""}` }, { h: "Mode", r: (p) => METHOD_LABEL[p.method] }, { h: "Montant", right: true, r: (p) => <AmountCell p={p} /> }]} />
        </Card>
        <Card title="Clés délivrées">
          <Table rows={keys} empty="Aucune clé." onRow={() => go("/licences")} cols={[{ h: "Clé", r: (k) => <span className="font-mono text-xs">{k.id}</span> }, { h: "Délivrée", r: (k) => fdate(k.issuedAt) }, { h: "Jusqu'au", r: (k) => (k.revokedAt ? <Badge>Révoquée</Badge> : neverExpires(k.payload) ? "À vie" : fdate(k.payload.expiresAt)) }]} />
        </Card>
      </div>
      {edit && <ClinicModal clinic={c} onClose={() => setEdit(false)} />}
      {pay && <PaymentModal clinic={c} onClose={() => setPay(false)} />}
      {key && <IssueKeyModal clinic={c} onClose={() => setKey(false)} />}
    </>
  );
}
