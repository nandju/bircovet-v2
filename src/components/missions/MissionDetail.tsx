"use client";

import RecordNotFound from "@/components/common/RecordNotFound";
import ComponentCard from "@/components/common/ComponentCard";
import { apiMode } from "@/lib/api";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import DemoNotice from "@/components/common/DemoNotice";
import InfoGrid from "@/components/common/InfoGrid";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import ApprovalButton from "@/components/approvals/ApprovalButton";
import StatusBadge from "@/components/common/StatusBadge";
import LinkedDocuments from "@/components/documents/LinkedDocuments";
import { CheckField, NumberField, SelectField, TextAreaField } from "@/components/form/Field";
import { AdvicePickerModal, AdviceSuggestions } from "@/components/advice/AdviceEditor";
import { isFarmAdvice, suggestAdvice } from "@/lib/advice";
import Button from "@/components/ui/button/Button";
import Tabs from "@/components/ui/tabs/Tabs";
import { useDemo } from "@/context/DemoStoreContext";
import { useModal } from "@/hooks/useModal";
import { Link, useRouter } from "@/i18n/navigation";
import { clientName, lotBlockReason, lotRef, productName, userName } from "@/lib/calc";
import { formatDate, formatDateTime, uid, formatExpiry } from "@/lib/format";
import { labelOf } from "@/lib/labels";
import { addMissionAction, invoiceMission, recordArrival, missionTransitions, reconcileMission, recordMissionUsage, saveMissionReport, setMissionStatus, toggleMissionAction, transferToMission } from "@/lib/services/missionsService";
import type { AdviceTemplate, MissionStatus } from "@/lib/types";
import { useEffect, useState } from "react";
import { CopyButton, waLink } from "@/components/crm/followup/FollowUpModals";
import { composeReport, REPORT_SECTIONS, RURAL_LABEL, ruralTypeOf, SEVERITY } from "@/lib/rural";
import MissionFormModal from "./MissionFormModal";
import { ReportPhotos, ReportPrintButton } from "./MissionReportExtras";
import CareCaseDetail from "@/components/care/CareCaseDetail";
import CareCaseModal, { type CarePrefill } from "@/components/care/CareCaseModal";
import CareList from "@/components/care/CareList";

export default function MissionDetail({ id }: { id: string }) {
  const { db, run, today, can, session } = useDemo();
  const router = useRouter();
  const m = db.missions.find((x) => x.id === id);
  const [tab, setTab] = useState("general");
  const [care, setCare] = useState<CarePrefill | null>(null);
  const [careOpen, setCareOpen] = useState<string | null>(null);
  const edit = useModal();
  const [cancel, setCancel] = useState(false);
  const [tr, setTr] = useState({ lotId: "", qty: 1 });
  const [usage, setUsage] = useState<Record<string, { consumed: number; delivered: number; lost: number; returned: number }>>({});
  const [report, setReport] = useState("");
  const [done, setDone] = useState<string[]>([]);
  const [observed, setObserved] = useState<{ farmId: string; lotLabel: string; count: number }[]>([]);
  const [inv, setInv] = useState({ clientId: "", amount: 85000 });
  const [sections, setSections] = useState<Record<string, string>>({});
  const [extras, setExtras] = useState<{ label: string; amount: number }[]>([]);
  useEffect(() => {
    if (!m) return;
    setReport(m.report);
    setDone(m.interventionsDone);
    setObserved(m.observedHeadcounts.length ? m.observedHeadcounts : m.farmIds.map((f) => ({ farmId: f, lotLabel: db.farms.find((x) => x.id === f)?.lots[0]?.name ?? "", count: 0 })));
    setUsage(Object.fromEntries(m.stock.map((s) => [s.id, { consumed: s.consumed, delivered: s.delivered, lost: s.lost, returned: s.returned }])));
    const rt = ruralTypeOf(m);
    setInv({ clientId: m.clientIds[0] ?? "", amount: rt === "urgence" ? 35000 : rt === "visite" ? 50000 : 85000 });
    setExtras(rt === "urgence" ? [{ label: "Déplacement en urgence", amount: 15000 }, { label: "Majoration nuit / week-end", amount: 0 }] : rt === "visite" ? [{ label: "Frais de déplacement", amount: 10000 }] : []);
    setSections(m.reportSections ?? (m.report ? { [REPORT_SECTIONS[rt][0].key]: m.report } : {}));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m?.id, m?.stock.length, m?.status]);
  if (!m) return <RecordNotFound what="Mission" href="/missions" list="missions" />;
  const rtype = ruralTypeOf(m);
  const farmContact = db.farms.find((f) => f.id === m.farmIds[0]);
  const reportText = composeReport(rtype, sections);
  const reportPhone = m.emergency?.callerPhone || farmContact?.managerPhone || db.clients.find((c) => c.id === m.clientIds[0])?.phone || "";
  const canBill = rtype === "urgence" ? m.status === "en_cours" || m.status === "terminee" : m.status === "terminee";
  const editable = can("missions", "update") && m.status !== "terminee" && m.status !== "annulee";
  const lots = db.lots.filter((l) => l.establishmentId === m.establishmentId && !lotBlockReason(l, today));
  const go = (s: MissionStatus) => (s === "annulee" ? setCancel(true) : run(setMissionStatus, { id: m.id, status: s }));
  const STATUS_BTN: Record<MissionStatus, string> = { planifiee: "Planifier", en_cours: "Démarrer", terminee: "Terminer", annulee: "Annuler", brouillon: "Repasser en brouillon" };

  return (
    <div className="space-y-4 md:space-y-6">
      <PageBreadcrumb
        pageTitle={`${RURAL_LABEL[rtype]} ${m.code} — ${m.objective}`}
        subtitle={`${formatDate(m.date)}${m.endDate !== m.date ? ` → ${formatDate(m.endDate)}` : ""} · ${m.location}`}
        trail={[{ label: "Visites, urgences et missions", href: "/missions" }]}
        actions={
          <>
            <StatusBadge kind="mission" value={m.status} size="md" />
            <ApprovalButton refKind="rapport" refId={m.id} link={`/missions/${m.id}`} title={`${RURAL_LABEL[rtype]} ${m.code} : `} detail={m.report.slice(0, 400)} />
            {editable && <Button size="sm" variant="outline" onClick={edit.openModal}>Modifier</Button>}
            {can("missions", "update") &&
              missionTransitions(m.status).map((s) => (
                <Button key={s} size="sm" variant={s === "annulee" ? "ghost" : s === "brouillon" ? "outline" : "primary"} className={s === "annulee" ? "text-error-600" : ""} onClick={() => go(s)}>
                  {STATUS_BTN[s]}
                </Button>
              ))}
          </>
        }
      />
      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { key: "general", label: "Vue générale" },
          { key: "stock", label: "Préparation et stock", count: m.stock.length },
          { key: "report", label: rtype === "visite" ? "Rapport de visite" : rtype === "urgence" ? "Rapport et prise en charge" : "Rapport et interventions" },
          { key: "reco", label: "Rapprochement" },
          { key: "billing", label: rtype === "urgence" ? "Facture de la prestation" : "Facturation" },
          { key: "docs", label: "Documents et liens" },
        ]}
      />

      {tab === "general" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-6">
          {m.emergency && (
            <section className="rounded-2xl border border-error-200 bg-error-25 p-4 sm:p-5 lg:col-span-2 dark:border-error-800 dark:bg-error-500/5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-error-800 dark:text-error-200">Appel d&apos;urgence</h3>
                <span className={`rounded-full px-2 py-0.5 text-theme-xs font-medium ${SEVERITY[m.emergency.severity].cls}`}>{SEVERITY[m.emergency.severity].label}</span>
              </div>
              <p className="mt-2 text-sm text-gray-800 dark:text-white/90">{m.emergency.reason}</p>
              <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2 lg:grid-cols-4">
                <div><dt className="text-theme-xs text-gray-500">Appel reçu</dt><dd className="tabular-nums">{m.emergency.calledAt ? formatDateTime(m.emergency.calledAt) : "—"}</dd></div>
                <div><dt className="text-theme-xs text-gray-500">Appelant</dt><dd>{m.emergency.caller || "—"} {m.emergency.callerPhone && <span className="text-gray-500 tabular-nums select-all">· {m.emergency.callerPhone}</span>}</dd></div>
                <div><dt className="text-theme-xs text-gray-500">Animaux concernés</dt><dd>{m.emergency.animals || "—"}</dd></div>
                <div>
                  <dt className="text-theme-xs text-gray-500">Arrivée sur place</dt>
                  <dd className="tabular-nums">
                    {m.emergency.arrivedAt ? `${formatDateTime(m.emergency.arrivedAt)} · ${Math.max(0, Math.round((new Date(m.emergency.arrivedAt).getTime() - new Date(m.emergency.calledAt).getTime()) / 60000))} min après l'appel` : can("missions", "update") && m.status === "en_cours" ? <Button size="xs" onClick={() => run(recordArrival, { id: m.id })}>Je suis arrivé</Button> : "—"}
                  </dd>
                </div>
              </dl>
            </section>
          )}
          <ComponentCard collapsible="open" foldKey="missiondetail-mission" title="Mission">
            <InfoGrid
              items={[
                { label: "Référence", value: m.code },
                { label: "Statut", value: <StatusBadge kind="mission" value={m.status} /> },
                { label: "Catégorie", value: <StatusBadge kind="missionCategory" value={m.category} /> },
                { label: "Prestation", value: <span>{labelOf("serviceType", m.serviceType)}{m.serviceType === "autre" && m.serviceLabel ? ` — ${m.serviceLabel}` : ""}</span> },
                { label: "Responsable", value: userName(db, m.leaderId) },
                { label: "Équipe", value: m.teamIds.map((t) => userName(db, t)).join(", ") || "—" },
                { label: "Exploitations", value: m.farmIds.map((f) => <Link key={f} href={`/exploitations/${f}`} className="me-2 text-brand-600 hover:underline">{db.farms.find((x) => x.id === f)?.name}</Link>), wide: true },
                { label: "Clients", value: m.clientIds.map((c) => clientName(db, c)).join(", "), wide: true },
              ]}
            />
          </ComponentCard>
          <ComponentCard collapsible="open" foldKey="missiondetail-interventions-prevues" title="Interventions prévues">
            <ul className="space-y-1 text-sm">
              {m.plannedInterventions.map((p) => (
                <li key={p} className="flex items-center gap-2">
                  <span className={`size-2 rounded-full ${m.interventionsDone.includes(p) ? "bg-success-500" : "bg-gray-300"}`} />
                  {p} {m.interventionsDone.includes(p) && <span className="text-theme-xs text-success-600">(réalisée)</span>}
                </li>
              ))}
              {!m.plannedInterventions.length && <li className="text-gray-500">Aucune intervention planifiée.</li>}
            </ul>
          </ComponentCard>
          <ComponentCard collapsible="open" foldKey="missiondetail-actions-a-mener" title="Actions à mener" desc="Échéancier issu de la mission — responsable, échéance, état" className="lg:col-span-2">
            <ul className="divide-y divide-gray-100 text-sm dark:divide-gray-800">
              {m.actionItems.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center gap-3 py-2">
                  <input type="checkbox" checked={a.done} disabled={!can("missions", "update")} onChange={() => run(toggleMissionAction, { id: m.id, actionId: a.id })} className="size-4 rounded border-gray-300 accent-brand-500" />
                  <span className={a.done ? "text-gray-400 line-through" : "text-gray-800 dark:text-white/90"}>{a.label}</span>
                  <span className="ms-auto flex items-center gap-2 text-theme-xs text-gray-500">
                    {a.assigneeId ? userName(db, a.assigneeId) : "Non assigné"}
                    {a.dueDate && <span className={!a.done && a.dueDate < today ? "font-medium text-error-600" : ""}>{a.dueDate < today && !a.done ? "en retard · " : ""}{formatDate(a.dueDate)}</span>}
                    {a.note && <span className="text-gray-400">— {a.note}</span>}
                    {!a.done && <ApprovalButton refKind="action" refId={a.id} link={`/missions/${m.id}`} title={a.label} detail={`Action issue de ${m.code} (${m.objective}).`} size="xs" label="Aval" />}
                  </span>
                </li>
              ))}
              {!m.actionItems.length && <li className="py-2 text-gray-500">Aucune action à mener.</li>}
            </ul>
            {can("missions", "update") && (
              <form
                className="mt-3 grid grid-cols-1 items-end gap-2 sm:grid-cols-[1fr_10rem_9rem_auto]"
                onSubmit={(e) => {
                  e.preventDefault();
                  const fd = new FormData(e.currentTarget);
                  if (run(addMissionAction, { id: m.id, label: String(fd.get("l") ?? ""), assigneeId: String(fd.get("a") ?? "") || undefined, dueDate: String(fd.get("d") ?? "") || undefined }).ok) e.currentTarget.reset();
                }}
              >
                <input name="l" required placeholder="Nouvelle action à mener…" className="h-10 rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700" />
                <select name="a" className="h-10 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700 dark:bg-gray-900">
                  <option value="">Responsable…</option>
                  {db.users.filter((u) => u.active).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                </select>
                <input name="d" type="date" className="h-10 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700" />
                <Button size="sm" type="submit">Ajouter</Button>
              </form>
            )}
          </ComponentCard>
        </div>
      )}

      {tab === "stock" && (
        <ComponentCard collapsible="open" foldKey="missiondetail-stock-transfere-par-lot" title="Stock transféré par lot" desc="Le transfert vers une mission n'est pas une vente : il sort le stock du dépôt et sera rapproché au retour">
          {(m.status === "planifiee" || m.status === "en_cours") && can("missions", "update") && (
            <div className="grid grid-cols-1 items-end gap-2 sm:grid-cols-[1fr_8rem_auto]">
              <SelectField label="Lot (utilisable)" value={tr.lotId} onChange={(lotId) => setTr({ ...tr, lotId })} options={lots.map((l) => ({ value: l.id, label: `${productName(db, l.productId)} — ${l.ref} (dispo ${l.qtyAvailable}, pér. ${formatExpiry(l.expiryDate)})` }))} />
              <NumberField label="Quantité" value={tr.qty} onChange={(qty) => setTr({ ...tr, qty })} min={1} />
              <Button size="sm" disabled={!tr.lotId || !(tr.qty > 0)} onClick={() => run(transferToMission, { id: m.id, lotId: tr.lotId, qty: tr.qty, opKey: uid("mt") }).ok && setTr({ lotId: "", qty: 1 })}>Transférer</Button>
            </div>
          )}
          {m.status === "brouillon" && <DemoNotice>Planifiez la mission pour préparer le stock.</DemoNotice>}
          <ul className="divide-y divide-gray-100 text-sm dark:divide-gray-800">
            {m.stock.map((s) => (
              <li key={s.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span>{productName(db, s.productId)} — lot {lotRef(db, s.lotId)}</span>
                <span>Transféré : <strong>{s.transferred}</strong> {s.reconciled && <span className="ms-2 text-theme-xs text-success-600">Rapproché</span>}</span>
              </li>
            ))}
            {!m.stock.length && <li className="py-2 text-gray-500">Aucun stock transféré.</li>}
          </ul>
        </ComponentCard>
      )}

      {tab === "report" && (
        <ComponentCard collapsible="open" foldKey="missiondetail-rapport-de-mission" title="Rapport de mission" desc={apiMode ? "Saisie possible hors ligne : le rapport sera synchronisé au retour de la connexion" : "Saisie possible en mode hors ligne simulé : le rapport sera marqué « en attente de synchronisation »"} actions={m.reportSyncStatus && m.reportSyncStatus !== "synchronise" && <StatusBadge kind="sync" value={m.reportSyncStatus} />}>
          <div>
            <p className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-400">Interventions réalisées</p>
            {m.plannedInterventions.map((p) => (
              <CheckField key={p} label={p} checked={done.includes(p)} onChange={(x) => setDone(x ? [...done, p] : done.filter((d) => d !== p))} disabled={m.status === "annulee"} />
            ))}
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium text-gray-700 dark:text-gray-400">Effectifs observés</p>
            {observed.map((o, i) => (
              <div key={i} className="grid grid-cols-[1fr_8rem] items-end gap-2">
                <p className="pb-3 text-sm">{db.farms.find((f) => f.id === o.farmId)?.name} — {o.lotLabel}</p>
                <NumberField label="Effectif" value={o.count} onChange={(x) => setObserved(observed.map((y, j) => (j === i ? { ...y, count: x || 0 } : y)))} min={0} />
              </div>
            ))}
          </div>
          <ReportPhotos m={m} />
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {REPORT_SECTIONS[rtype].map((s) => (
              <TextAreaField key={s.key} label={s.label} value={sections[s.key] ?? ""} onChange={(x) => setSections({ ...sections, [s.key]: x })} rows={s.key === "recommandations" && (sections[s.key] ?? "").length > 200 ? 8 : 3} placeholder={s.hint} disabled={m.status === "annulee" || !can("missions", "update")} />
            ))}
          </div>
          {REPORT_SECTIONS[rtype].some((s) => s.key === "recommandations") && m.status !== "annulee" && can("missions", "update") && (
            <MissionAdvice
              context={REPORT_SECTIONS[rtype].filter((s) => s.key !== "recommandations").map((s) => sections[s.key] ?? "").join(" \n ")}
              current={sections.recommandations ?? ""}
              onAdd={(t) => setSections({ ...sections, recommandations: [(sections.recommandations ?? "").trim(), t].filter(Boolean).join("\n\n") })}
            />
          )}
          {m.farmIds.length > 0 && (
            <div className="space-y-2 rounded-2xl bg-orange-25 p-3 dark:bg-orange-500/5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-gray-800 dark:text-white/90">Consultations et prises en charge de la mission</p>
                {can("exploitations", "update") && m.farmIds.map((fid) => <Button key={fid} size="xs" onClick={() => setCare({ farmId: fid, missionId: m.id })}>+ {db.farms.find((x) => x.id === fid)?.name ?? "Exploitation"}</Button>)}
              </div>
              <CareList cases={(db.careCases ?? []).filter((c) => c.missionId === m.id)} onOpen={setCareOpen} />
            </div>
          )}
          <CareCaseModal prefill={care} onClose={() => setCare(null)} onSaved={setCareOpen} />
          <CareCaseDetail id={careOpen} onClose={() => setCareOpen(null)} onExtend={(p) => { setCareOpen(null); setCare({ ...p, missionId: m.id }); }} />
          <div className="flex flex-wrap items-center justify-end gap-2">
            <ReportPrintButton m={m} />
            {reportText && <CopyButton text={`${RURAL_LABEL[rtype]} ${m.code} — ${m.location} — ${formatDate(m.date)}\n\n${reportText}`} label="Copier le rapport" />}
            {reportText && reportPhone && (
              <a href={waLink("+225", reportPhone, `${RURAL_LABEL[rtype]} ${m.code} — ${formatDate(m.date)}\n\n${reportText}`)} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center rounded-lg border border-success-300 px-3 text-theme-xs font-medium text-success-700 hover:bg-success-50 dark:border-success-700 dark:text-success-300">
                Envoyer à l&apos;éleveur (WhatsApp)
              </a>
            )}
            <Button size="sm" disabled={m.status === "annulee" || !can("missions", "update")} onClick={() => run(saveMissionReport, { id: m.id, report, interventionsDone: done, observed, sections })}>
              Enregistrer le rapport{session.offline ? " (hors ligne)" : ""}
            </Button>
          </div>
        </ComponentCard>
      )}

      {tab === "reco" && (
        <ComponentCard collapsible="open" foldKey="missiondetail-rapprochement-apres-mission" title="Rapprochement après mission" desc="Consommé + délivré + perdu + retourné doit égaler le transféré. Seuls les retours réintègrent le stock, une seule fois.">
          {m.stock.length === 0 ? (
            <p className="text-sm text-gray-500">Aucun stock à rapprocher.</p>
          ) : (
            m.stock.map((s) => {
              const u = usage[s.id] ?? { consumed: 0, delivered: 0, lost: 0, returned: 0 };
              const sum = u.consumed + u.delivered + u.lost + u.returned;
              const set = (k: keyof typeof u) => (x: number) => setUsage({ ...usage, [s.id]: { ...u, [k]: x || 0 } });
              return (
                <div key={s.id} className="rounded-xl border border-gray-100 p-3 dark:border-gray-800">
                  <p className="mb-2 flex flex-wrap justify-between gap-2 text-sm font-medium">
                    <span>{productName(db, s.productId)} — {lotRef(db, s.lotId)} · transféré {s.transferred}</span>
                    <span className={sum === s.transferred ? "text-success-600" : "text-warning-600"}>{s.reconciled ? "Rapproché" : `Écart : ${s.transferred - sum}`}</span>
                  </p>
                  <div className="grid grid-cols-2 items-end gap-2 sm:grid-cols-5">
                    <NumberField label="Consommé" value={u.consumed} onChange={set("consumed")} min={0} disabled={s.reconciled} />
                    <NumberField label="Délivré (facturable)" value={u.delivered} onChange={set("delivered")} min={0} disabled={s.reconciled} />
                    <NumberField label="Perdu" value={u.lost} onChange={set("lost")} min={0} disabled={s.reconciled} />
                    <NumberField label="Retourné" value={u.returned} onChange={set("returned")} min={0} disabled={s.reconciled} />
                    {!s.reconciled && <Button size="sm" variant="outline" className="mb-0.5" onClick={() => run(recordMissionUsage, { id: m.id, lineId: s.id, ...u })}>Enregistrer</Button>}
                  </div>
                </div>
              );
            })
          )}
          {m.stock.some((s) => !s.reconciled) && can("missions", "update") && (
            <div className="flex justify-end">
              <Button onClick={() => run(reconcileMission, { id: m.id })}>Valider le rapprochement</Button>
            </div>
          )}
          {m.reconciledAt && <p className="text-theme-xs text-gray-500">Rapprochement effectué le {formatDateTime(m.reconciledAt)}.</p>}
        </ComponentCard>
      )}

      {tab === "billing" && (
        <ComponentCard collapsible="open" foldKey="missiondetail-facturation-de-la-mission" title="Facturation de la mission" desc="Facture l'intervention et les seuls produits délivrés (jamais les transferts)">
          {!canBill ? (
            <p className="text-sm text-gray-500">{rtype === "urgence" ? "Disponible dès que l'urgence est en cours." : "Disponible une fois la mission terminée."}</p>
          ) : (
            <>
              <div className="grid grid-cols-1 items-end gap-2 sm:grid-cols-[1fr_12rem_auto]">
                <SelectField label="Client facturé" value={inv.clientId} onChange={(clientId) => setInv({ ...inv, clientId })} options={m.clientIds.map((c) => ({ value: c, label: clientName(db, c) }))} />
                <NumberField label={rtype === "urgence" ? "Prise en charge (acte)" : rtype === "visite" ? "Visite / consultance" : "Montant de l'intervention"} suffix="F" value={inv.amount} onChange={(amount) => setInv({ ...inv, amount })} min={0} step={5000} />
                <Button size="sm" disabled={!inv.clientId || !can("facturation", "create")} onClick={() => { const r = run(invoiceMission, { id: m.id, clientId: inv.clientId, serviceAmount: inv.amount, extras }); if (r.ok && r.data) router.push(`/facturation/factures/${r.data}`); }}>Créer la facture</Button>
              </div>
              {extras.length > 0 && (
                <div className="space-y-2">
                  <p className="text-sm font-medium text-gray-700 dark:text-gray-400">Frais liés à la prestation</p>
                  {extras.map((x, i) => (
                    <div key={i} className="grid grid-cols-[1fr_10rem] items-end gap-2">
                      <input value={x.label} onChange={(e) => setExtras(extras.map((y, j) => (j === i ? { ...y, label: e.target.value } : y)))} aria-label="Libellé" className="h-10 rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700 dark:text-white/90" />
                      <NumberField label="Montant" suffix="F" value={x.amount} onChange={(amount) => setExtras(extras.map((y, j) => (j === i ? { ...y, amount } : y)))} min={0} step={5000} />
                    </div>
                  ))}
                  <p className="text-theme-xs text-gray-500">Les produits délivrés pendant l&apos;intervention s&apos;ajoutent automatiquement après le rapprochement.</p>
                </div>
              )}
              {db.invoices.filter((i) => i.lines.some((l) => l.source?.kind === "mission" && l.source.id === m.id)).map((i) => (
                <Link key={i.id} href={`/facturation/factures/${i.id}`} className="block text-sm text-brand-600 hover:underline">{i.code} — {labelOf("invoice", i.status)}</Link>
              ))}
            </>
          )}
        </ComponentCard>
      )}

      {tab === "docs" && (
        <ComponentCard collapsible="open" foldKey="missiondetail-documents-de-mission" title="Documents de mission">
          <LinkedDocuments refs={[{ kind: "mission", id: m.id }]} addTo={{ kind: "mission", id: m.id }} />
        </ComponentCard>
      )}

      <MissionFormModal isOpen={edit.isOpen} onClose={edit.closeModal} mission={m} />
      <ConfirmDialog isOpen={cancel} onClose={() => setCancel(false)} title="Annuler la mission" tone="danger" message="Le stock transféré doit avoir été rapproché (retours) avant annulation." reasonLabel="Motif" onConfirm={(reason) => run(setMissionStatus, { id: m.id, status: "annulee", reason }).ok} />
    </div>
  );
}

/** Recommandations à l'éleveur : conseils de la bibliothèque proposés d'après le rapport, ou choisis. */
function MissionAdvice({ context, current, onAdd }: { context: string; current: string; onAdd: (text: string) => void }) {
  const { db } = useDemo();
  const [open, setOpen] = useState(false);
  const lib = db.adviceTemplates ?? [];
  const sugg = suggestAdvice(lib.filter((a) => isFarmAdvice(a) || !a.species?.length), context).filter((x) => !current.includes(x.advice.body.slice(0, 40)));
  const add = (list: AdviceTemplate[]) => onAdd(list.filter((a) => !current.includes(a.body.slice(0, 40))).map((a) => `${a.title} :\n${a.body}`).join("\n\n"));
  return (
    <div className="space-y-2">
      {sugg.length > 0 && <AdviceSuggestions items={sugg} onAdd={(a) => add([a])} />}
      <Button size="xs" variant="outline" onClick={() => setOpen(true)}>Ajouter des conseils de la bibliothèque aux recommandations</Button>
      <AdvicePickerModal isOpen={open} onClose={() => setOpen(false)} onAdd={add} />
    </div>
  );
}
