import { useState } from "react";
import { useConsole } from "../ctx";
import { can, jobLate, JOB_LABEL, lifeOnly, liveClinics, MAINT_LABEL, maintenanceOf, publishOpenings, removeNotice, saveJob, saveMaintenance, saveNotice, staleClinics, today, type MaintState } from "../store";
import type { Clinic, Job, JobKind } from "../types";
import { Badge, Btn, Card, cx, Field, fcfa, fdate, inputCls, Modal } from "../ui";
import PaymentModal from "./PaymentModal";

type Tab = "travail" | "contrats" | "annonces";
const TABS: [Tab, string][] = [["travail", "Interventions"], ["contrats", "Contrats"], ["annonces", "Annonces"]];
export const maintTone = (s: MaintState) => (({ a_jour: "green", a_renouveler: "amber", terminee: "red", sans: "gray" }) as const)[s];
const STATUS: Record<Job["status"], string> = { a_faire: "À faire", en_cours: "En cours", fait: "Fait" };
type Notice = Parameters<typeof saveNotice>[2];
const when = (d: string) => `${fdate(d)} à ${d.slice(11, 16).replace(":", " h ")}`;

/** Maintenance : ce qu'il y a à faire, qui est couvert par un contrat, et les annonces envoyées dans Cliva. */
export default function Maintenance() {
  const { db, me, act, go } = useConsole();
  const [tab, setTab] = useState<Tab>("travail");
  const [job, setJob] = useState<Omit<Job, "byId" | "createdAt"> | null>(null);
  const [contract, setContract] = useState<Clinic | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [pay, setPay] = useState<{ clinic: Clinic; job?: Job } | null>(null);
  const [done, setDone] = useState(false);
  const t = today(), write = can(me, "maintenance"), clinics = liveClinics(db), stale = staleClinics(db);
  const name = (id: string) => db.clinics.find((c) => c.id === id)?.name ?? "?";
  const covered = (id: string) => { const c = db.clinics.find((x) => x.id === id); return !!c && ["a_jour", "a_renouveler"].includes(maintenanceOf(c, t).state); };
  const jobs = (db.jobs ?? []).filter((j) => done || j.status !== "fait" || (!j.covered && !!j.amount && !j.paid)).sort((a, b) => Number(a.status === "fait") - Number(b.status === "fait") || a.dueOn.localeCompare(b.dueOn));
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-2xl font-semibold text-ink">Maintenance</h1><p className="max-w-3xl text-sm text-gray-500">Aide, corrections et visites chez les cliniques. Les mises à jour de Cliva, elles, arrivent chez tout le monde quand vous mettez le site à jour.</p></div>
        {write && <Btn onClick={() => { const c = clinics.find((x) => x.status === "actif") ?? clinics[0]; if (c) setJob({ id: "", clinicId: c.id, kind: "aide", title: "", dueOn: t, status: "a_faire", covered: covered(c.id) }); }}>Nouvelle intervention</Btn>}
      </div>
      <div className="flex flex-wrap gap-1 rounded-xl bg-gray-100 p-1" role="tablist">{TABS.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cx("rounded-lg px-3 py-1.5 text-sm", tab === k ? "bg-white font-medium text-ink shadow-sm" : "text-gray-600")}>{l}</button>)}</div>

      {tab === "travail" && (
        <Card title="Interventions" actions={<label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={done} onChange={(e) => setDone(e.target.checked)} />Voir tout ce qui est fait</label>}>
          {jobs.length ? <ul className="divide-y divide-gray-100">{jobs.map((j) => (
            <li key={j.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3" data-testid="job-row">
              <div className="min-w-0 flex-1 basis-56"><p className="text-sm font-medium text-ink">{j.title}</p><p className="text-xs text-gray-500">{name(j.clinicId)} · {JOB_LABEL[j.kind]} · <span className={cx(jobLate(j, t) && "font-medium text-red-700")}>{j.status === "fait" ? `fait le ${fdate(j.doneOn)}` : `prévu le ${fdate(j.dueOn)}${jobLate(j, t) ? ", en retard" : ""}`}</span></p>{j.report && <p className="mt-0.5 text-xs text-gray-600">{j.report}</p>}</div>
              <Badge tone={j.covered || j.paid ? "green" : "amber"}>{j.covered ? "Compris" : j.paid ? "Réglé" : j.amount ? `${fcfa(j.amount)} à encaisser` : "Offert"}</Badge>
              {write && <span className="flex gap-1.5">
                {j.status !== "fait" && <Btn small onClick={() => void act(() => saveJob(db, me, { ...j, status: "fait" }))}>C&apos;est fait</Btn>}
                {!j.covered && !!j.amount && !j.paid && can(me, "paiements") && <Btn small kind="outline" onClick={() => setPay({ clinic: db.clinics.find((c) => c.id === j.clinicId)!, job: j })}>Encaisser</Btn>}
                <Btn small kind="ghost" onClick={() => setJob(j)}>Modifier</Btn>
              </span>}
            </li>
          ))}</ul> : <p className="text-sm text-gray-500">Rien à faire. Notez ici chaque demande d&apos;aide, correction ou visite.</p>}
        </Card>
      )}

      {tab === "contrats" && (
        <Card title="Contrats de maintenance">
          <p className="mb-2 max-w-3xl text-sm text-gray-500">Le contrat paie l&apos;aide et les interventions. Quand il se termine, la clinique garde toutes ses fonctions ; vos interventions deviennent payantes.</p>
          <ul className="divide-y divide-gray-100">{clinics.map((c) => { const m = maintenanceOf(c, t); return (
            <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3" data-testid={`maint-${c.id}`}>
              <button type="button" className="min-w-0 flex-1 basis-56 text-start" onClick={() => go(`/cliniques/${c.id}`)}><span className="block text-sm font-medium text-ink hover:underline">{c.name}</span><span className="text-xs text-gray-500">{c.lifetime?.length ? `${c.lifetime.length} fonction(s) à vie${lifeOnly(c) ? ", sans abonnement" : ""}` : "Abonnement"}{c.maintenance ? ` · ${fcfa(c.maintenance.amount)} par ${c.maintenance.period === "annuel" ? "an" : "mois"}` : ""}</span></button>
              <Badge tone={maintTone(m.state)}>{MAINT_LABEL[m.state]}{c.maintenance?.paidUntil ? `, ${fdate(c.maintenance.paidUntil)}` : ""}</Badge>
              {write && <span className="flex gap-1.5">{c.maintenance && can(me, "paiements") && <Btn small onClick={() => setPay({ clinic: c })}>Encaisser</Btn>}<Btn small kind="outline" onClick={() => setContract(c)}>{c.maintenance ? "Modifier" : "Créer un contrat"}</Btn></span>}
            </li>
          ); })}</ul>
        </Card>
      )}

      {tab === "annonces" && (
        <Card title="Annonces dans Cliva" actions={can(me, "ouverture") && <Btn onClick={() => setNotice({ id: "", text: "Cliva sera indisponible quelques minutes. Enregistrez votre travail avant.", from: `${t}T22:00`, to: `${t}T23:00` })}>Nouvelle annonce</Btn>}>
          <p className="mb-2 max-w-3xl text-sm text-gray-500">Prévenez les cliniques d&apos;une coupure. Le message s&apos;affiche dans Cliva deux jours avant et disparaît à la fin.</p>
          {!!db.notices?.length && stale.length > 0 && <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900"><span>{stale.length} clinique(s) ne l&apos;ont pas encore.</span><Btn small onClick={() => void act(() => publishOpenings(db, me, stale.map((c) => c.id)))}>Envoyer aux cliniques</Btn></div>}
          {db.notices?.length ? <ul className="divide-y divide-gray-100">{db.notices.map((n) => (
            <li key={n.id} className="flex flex-wrap items-center gap-3 py-3"><div className="min-w-0 flex-1 basis-56"><p className="text-sm text-ink">{n.text}</p><p className="text-xs text-gray-500">Du {when(n.from)} au {when(n.to)} · {n.clinics?.length ? n.clinics.map(name).join(", ") : "toutes les cliniques"}</p></div>{can(me, "ouverture") && <><Btn small kind="outline" onClick={() => setNotice(n)}>Modifier</Btn><Btn small kind="ghost" onClick={() => void act(() => removeNotice(db, me, n.id))}>Retirer</Btn></>}</li>
          ))}</ul> : <p className="text-sm text-gray-500">Aucune annonce.</p>}
        </Card>
      )}

      {job && (
        <Modal wide title={job.id ? "Modifier l'intervention" : "Nouvelle intervention"} onClose={() => setJob(null)} footer={<><Btn kind="outline" onClick={() => setJob(null)}>Annuler</Btn><Btn onClick={() => void act(() => saveJob(db, me, job)).then((ok) => ok && setJob(null))}>Enregistrer</Btn></>}>
          <Field label="Que faut-il faire ?"><input className={inputCls} value={job.title} onChange={(e) => setJob({ ...job, title: e.target.value })} placeholder="Ex. : le reçu ne s'imprime pas" /></Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Clinique"><select className={inputCls} value={job.clinicId} disabled={!!job.paid} onChange={(e) => setJob({ ...job, clinicId: e.target.value, covered: covered(e.target.value) })}>{clinics.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
            <Field label="Type"><select className={inputCls} value={job.kind} onChange={(e) => setJob({ ...job, kind: e.target.value as JobKind })}>{Object.entries(JOB_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
            <Field label="Prévue le"><input type="date" className={inputCls} value={job.dueOn} onChange={(e) => setJob({ ...job, dueOn: e.target.value })} /></Field>
            <Field label="État"><select className={inputCls} value={job.status} onChange={(e) => setJob({ ...job, status: e.target.value as Job["status"] })}>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          </div>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" disabled={!!job.paid} checked={job.covered} onChange={(e) => setJob({ ...job, covered: e.target.checked })} /><span>Compris dans la maintenance<span className="block text-xs text-gray-500">{covered(job.clinicId) ? "Le contrat de cette clinique est à jour." : "Cette clinique n'a pas de contrat à jour."}</span></span></label>
          {!job.covered && <Field label="Montant à encaisser (F)" hint="0 si vous l'offrez"><input type="number" min={0} disabled={!!job.paid} className={inputCls} value={job.amount ?? 0} onChange={(e) => setJob({ ...job, amount: Number(e.target.value) })} /></Field>}
          <Field label="Ce qui a été fait (facultatif)"><textarea className={cx(inputCls, "h-20 py-2")} value={job.report ?? ""} onChange={(e) => setJob({ ...job, report: e.target.value })} /></Field>
        </Modal>
      )}
      {contract && <ContractModal c={contract} onClose={() => setContract(null)} />}
      {notice && (
        <Modal title="Annonce de maintenance" onClose={() => setNotice(null)} footer={<><Btn kind="outline" onClick={() => setNotice(null)}>Annuler</Btn><Btn onClick={() => void act(() => saveNotice(db, me, notice)).then((ok) => ok && setNotice(null))}>Enregistrer</Btn></>}>
          <div className="grid gap-3 sm:grid-cols-2"><Field label="Début"><input type="datetime-local" className={inputCls} value={notice.from} onChange={(e) => setNotice({ ...notice, from: e.target.value })} /></Field><Field label="Fin"><input type="datetime-local" className={inputCls} value={notice.to} onChange={(e) => setNotice({ ...notice, to: e.target.value })} /></Field></div>
          <Field label="Message"><textarea maxLength={300} className={cx(inputCls, "h-24 py-2")} value={notice.text} onChange={(e) => setNotice({ ...notice, text: e.target.value })} /></Field>
          <fieldset><legend className="mb-1.5 text-sm font-medium text-gray-700">Cliniques (rien de coché : toutes)</legend><div className="grid gap-1.5 sm:grid-cols-2">{clinics.map((c) => <label key={c.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!notice.clinics?.includes(c.id)} onChange={(e) => setNotice({ ...notice, clinics: e.target.checked ? [...(notice.clinics ?? []), c.id] : notice.clinics?.filter((x) => x !== c.id) })} />{c.name}</label>)}</div></fieldset>
        </Modal>
      )}
      {pay && <PaymentModal clinic={pay.clinic} job={pay.job} start="maintenance" onClose={() => setPay(null)} />}
    </>
  );
}

function ContractModal({ c, onClose }: { c: Clinic; onClose: () => void }) {
  const { db, me, act } = useConsole();
  const [m, setM] = useState({ amount: c.maintenance?.amount ?? 0, period: c.maintenance?.period ?? ("annuel" as const) as "mensuel" | "annuel" });
  const save = (v: typeof m | null) => void act(() => saveMaintenance(db, me, c.id, v)).then((ok) => ok && onClose());
  return (
    <Modal title={`Maintenance : ${c.name}`} onClose={onClose} footer={<>{c.maintenance && <Btn kind="ghost" onClick={() => save(null)}>Retirer le contrat</Btn>}<Btn kind="outline" onClick={onClose}>Annuler</Btn><Btn onClick={() => save(m)}>Enregistrer</Btn></>}>
      <div className="grid gap-3 sm:grid-cols-2"><Field label="Montant (F)"><input type="number" min={0} className={inputCls} value={m.amount} onChange={(e) => setM({ ...m, amount: Number(e.target.value) })} /></Field><Field label="Payé chaque"><select className={inputCls} value={m.period} onChange={(e) => setM({ ...m, period: e.target.value as typeof m.period })}><option value="annuel">Année</option><option value="mensuel">Mois</option></select></Field></div>
      <p className="text-xs text-gray-500">Le contrat commence avec le premier paiement encaissé.</p>
    </Modal>
  );
}
