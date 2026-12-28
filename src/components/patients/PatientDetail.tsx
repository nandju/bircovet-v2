"use client";
import { ClPatient,clMaps } from "@/components/common/DailyTools";
import {necText} from "@/lib/condition";
import { PatientBills, FamilyPanel } from "@/components/common/WorkTools";
import { RecordActions } from "@/components/common/WorkTools";

import LittersCard from "@/components/litters/LittersCard";
import HeatCard from "@/components/litters/HeatCard";
import Zone from "@/components/common/Zone";
import ReproCard from "@/components/repro/ReproCard";
import { normText, weightVsBreed } from "@/lib/breedNorms";
import { useQueryParam } from "@/hooks/useQueryFlag";
import PatientLabResults from "@/components/lab/PatientLabResults";
import PatientReports from "@/components/reports/PatientReports";
import TravelSheetModal from "./TravelSheetModal";
import PatientReminderCard from "./PatientReminderCard";
import { OrderGroupsList } from "@/components/prescriptions/OrdersView";
import RecordNotFound from "@/components/common/RecordNotFound";
import ArchiveBanner from "@/components/clients/ArchiveBanner";
import ConsentButton from "./ConsentForms";
import SignedConsentsCard from "./SignedConsentsCard";
import { rxDrugName } from "@/lib/services/prescriptionsService";
import { birthText } from "@/lib/birthInput";
import { vitalFlags, vitalNorm } from "@/lib/vitals";
import PatientAvatar from "./PatientAvatar";
import SpeciesIcon, { patientEmoji } from "@/components/common/SpeciesIcon";
import AccessDenied from "@/components/common/AccessDenied";
import Can from "@/components/common/Can";
import ComponentCard from "@/components/common/ComponentCard";
import PatientCrmCard from "./PatientCrmCard";
import PatientLifestyleCard from "./PatientLifestyleCard";
import { UntakenGroup } from "@/components/crm/UntakenMedsPage";
import { untakenMeds } from "@/lib/services/crmService";
import EntityHistory from "@/components/common/EntityHistory";
import InfoGrid from "@/components/common/InfoGrid";
import NotesPanel from "@/components/common/NotesPanel";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import StatusBadge from "@/components/common/StatusBadge";
import LinkedDocuments from "@/components/documents/LinkedDocuments";
import DataTable from "@/components/tables/DataTable";
import Button from "@/components/ui/button/Button";
import Tabs from "@/components/ui/tabs/Tabs";
import HealthBook from "./HealthBook";
import { PatientValueCard } from "@/components/clients/ValueCard";
import { seenByOf } from "@/lib/consultationTeam";
import { useDemo } from "@/context/DemoStoreContext";
import { useModal } from "@/hooks/useModal";
import { Link, useRouter } from "@/i18n/navigation";
import { ActivityIcon, AlertTriangleIcon, PencilIcon, PlusIcon, SyringeIcon, TransferIcon } from "@/icons";
import { ClientIcon } from "@/components/clients/ClientIcon";
import { ClientStars } from "@/components/clients/ClientStars";
import { clientName, productName, userName } from "@/lib/calc";
import { ageFrom, formatDate, formatDateTime } from "@/lib/format";
import { labelOf } from "@/lib/labels";
import { delivered, remaining } from "@/lib/services/prescriptionsService";
import { addPatientNote, reopenVaccineReminder } from "@/lib/services/patientsService";
import { cn } from "@/utils";
import { useState } from "react";
import PatientProphylaxis from "@/components/prophylaxis/PatientProphylaxis";
import PatientFormModal from "./PatientFormModal";
import PatientMedia from "./PatientMedia";
import WeightChart from "./WeightChart";
import PatientNutritionCard from "@/components/nutrition/PatientNutritionCard";
import { VaccineReminderModal } from "./ReminderActions";
import { lastVaccines } from "@/lib/preventionStatus";
import type { Vaccination } from "@/lib/types";
import { CorrectVaccinationModal, DeathDialog, TransferModal, VaccinationModal, VitalModal } from "./PatientModals";
import { baseRole } from "@/lib/permissions";

export default function PatientDetail({ id }: { id: string }) {
  const { db, run, user, today, can } = useDemo();
  const router = useRouter();
  const tabParam = useQueryParam("tab");
  const [tab, setTab] = useState(tabParam || "general");
  const edit = useModal();
  const vital = useModal();
  const vac = useModal();
  const [vacRem, setVacRem] = useState<{ patientId: string; vaccinationId: string } | null>(null);
  const [vacFix, setVacFix] = useState<Vaccination | null>(null);
  const transfer = useModal();
  const death = useModal();
  const p = db.patients.find((x) => x.id === id);
  const [travel, setTravel] = useState(false);
  if (!p) return <RecordNotFound what="Patient" href="/patients" list="patients" />;
  if (user?.roleId === "confrere" && !(user.sharedPatientIds ?? []).includes(p.id)) return <AccessDenied what="Ce dossier (non partagé)" />;

  const consultations = db.consultations.filter((c) => c.patientId === p.id).sort((a, b) => b.date.localeCompare(a.date));
  const prescriptions = db.prescriptions.filter((x) => x.patientId === p.id);
  const stays = db.hospitalizations.filter((h) => h.patientId === p.id);
  const lastVital = p.vitals[p.vitals.length - 1];
  const vnorm = vitalNorm(p.species, { overrides: db.settings.vitalNorms, ageMonths: p.birthDate ? (new Date(today).getTime() - new Date(p.birthDate).getTime()) / (30.44 * 864e5) : undefined });
  const dead = p.vitalStatus === "decede";
  const lastIds = new Set(lastVaccines(p).map((v) => v.id));
  const planLogs = new Set((db.prophylaxisPlans ?? []).filter((x) => x.patientId === p.id).flatMap((x) => x.steps.map((s) => s.logId)));
  const readOnly = user?.roleId === "confrere";
  const owner = db.clients.find((x) => x.id === p.ownerId);

  return (
    <div className="space-y-4 md:space-y-6">
      <RecordActions recordKey={"patient:"+p.id} name={p.name}/>
      <PageBreadcrumb
        pageTitle={p.name}
        trail={[{ label: "Patients", href: "/patients" }]}
        records={{ clientId: p.ownerId }}
        actions={
          !readOnly && (
            <>
              <Can module="patients" action="update">
                <Button size="sm" variant="outline" startIcon={<PencilIcon />} onClick={edit.openModal} disabled={dead}>
                  Modifier
                </Button>
                <Button size="sm" variant="outline" startIcon={<ActivityIcon />} onClick={vital.openModal} disabled={dead}>
                  Constantes
                </Button>
                <Button size="sm" variant="outline" onClick={() => setTravel(true)} disabled={dead}>
                  Fiche de voyage
                </Button>
                <Button size="sm" variant="outline" startIcon={<TransferIcon />} onClick={transfer.openModal} disabled={dead}>
                  Cession
                </Button>
              </Can>
              {(user?.roleId === "dg" || baseRole(user?.roleId) === "vet") && !dead && (
                <Button size="sm" variant="ghost" className="text-error-600" onClick={death.openModal}>
                  Déclarer le décès
                </Button>
              )}
              {!dead && <ConsentButton patientId={p.id} />}
              <Button size="sm" variant="outline" onClick={() => router.push(`/consultations/autopsies?patient=${p.id}`)}>Autopsie</Button>
              <Can module="consultations" action="create">
                <Button size="sm" startIcon={<PlusIcon />} onClick={() => router.push(`/consultations/nouvelle?patient=${p.id}`)} disabled={dead}>
                  Consultation
                </Button>
              </Can>
            </>
          )
        }
      />

      {!readOnly && <ArchiveBanner patientId={p.id} />}
      {(p.incomplete || owner?.incomplete) && !readOnly && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warning-200 bg-warning-50 px-4 py-3 text-theme-sm text-warning-800 dark:border-warning-500/30 dark:bg-warning-500/10 dark:text-warning-300">
          <span>
            <strong>Dossier enregistré rapidement.</strong>{" "}
            {[p.incomplete && "complétez la fiche de l'animal (race, date de naissance, puce, robe…)", owner?.incomplete && "complétez la fiche du propriétaire (adresse, commune, e-mail…)"].filter(Boolean).join(" et ")}.
          </span>
          <span className="flex flex-wrap gap-2">
            {p.incomplete && <Button size="xs" variant="soft" onClick={edit.openModal}>Compléter l&apos;animal</Button>}
            {owner?.incomplete && <Button size="xs" variant="soft" onClick={() => router.push(`/clients/${owner.id}/modifier`)}>Compléter le propriétaire</Button>}
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 rounded-3xl border border-gray-200/70 bg-white shadow-cliva p-4 sm:p-5 lg:grid-cols-[1fr_auto] dark:border-gray-800 dark:bg-white/3">
        <div className="flex items-start gap-4">
          <PatientAvatar patient={p} editable={can("patients", "update") && p.vitalStatus !== "decede"} />
          <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-lg font-semibold text-gray-800 dark:text-white/90">{p.name}</p>
            <StatusBadge kind="vital" value={p.vitalStatus} />
            <span className="text-sm text-gray-500">
              {p.code} · <SpeciesIcon species={p.species} icon={patientEmoji(p)} /> {p.species} {p.breed} · {labelOf("sex", p.sex)} · {ageFrom(p.birthDate)}
              {p.birthDateEstimated && (p.birthPrecision && p.birthPrecision !== "jour" ? " (âge estimé)" : " (estimé)")}
            </span>
          </div>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
            Propriétaire :{" "}
            <ClientIcon client={owner} className="me-1" />
            <ClientStars client={owner} className="me-1" />
            {can("clients") ? (
              <Link href={`/clients/${p.ownerId}`} className="font-medium text-brand-600 hover:underline dark:text-brand-400">
                {clientName(db, p.ownerId)}
              </Link>
            ) : (
              clientName(db, p.ownerId)
            )}
          </p>
          {(p.allergies.length > 0 || p.alerts.length > 0) && (
            <div className="mt-3 flex flex-wrap gap-2">
              {[...p.allergies.map((a) => `Allergie : ${a}`), ...p.alerts].map((a) => (
                <span key={a} className="inline-flex items-center gap-1.5 rounded-full bg-warning-50 px-2.5 py-1 text-theme-xs font-medium text-warning-700 dark:bg-warning-500/15 dark:text-warning-300">
                  <AlertTriangleIcon className="size-3.5" />
                  {a}
                </span>
              ))}
            </div>
          )}
          {dead && <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">Décès enregistré le {formatDate(p.deathDate)} — {p.deathReason}</p>}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:w-[28rem]">
          {[
            ["Poids", lastVital ? `${lastVital.weightKg} kg` : "—"],
            ["Température", lastVital?.temperature ? `${lastVital.temperature} °C` : "—"],
            ["FC", lastVital?.heartRate ? `${lastVital.heartRate} bpm` : "—"],
            ["FR", lastVital?.respRate ? `${lastVital.respRate}/min` : "—"],
          ].map(([l, v]) => (
            <div key={l} className="rounded-xl bg-gray-50 p-3 dark:bg-white/3">
              <p className="text-theme-xs text-gray-500">{l}</p>
              <p className="text-sm font-semibold text-gray-800 dark:text-white/90">{v}</p>
            </div>
          ))}
          {lastVital && <p className="col-span-full text-[11px] text-gray-400">Dernière mesure : {formatDateTime(lastVital.date)} par {userName(db, lastVital.authorId)}</p>}
        </div>
      </div>

      <Can module="facturation" action="read">
        <PatientValueCard patientId={p.id} />
      </Can>

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { key: "general", label: "Vue générale" },
          ...(can("facturation","read")||can("facturation","create")?[{key:"billing",label:"Factures et paiements"}]:[]),
          { key: "carnet", label: "Carnet de santé" },
          { key: "consultations", label: "Consultations", count: consultations.length },
          { key: "prescriptions", label: "Prescriptions", count: prescriptions.length },
          { key: "vaccins", label: "Vaccins et prophylaxie", count: p.vaccinations.length },
          { key: "hosp", label: "Hospitalisations", count: stays.length },
          { key: "media", label: "Photos et examens", count: p.photos.length + p.exams.length },
          { key: "analyses", label: "Analyses de sang", count: (db.labResults ?? []).filter((r) => r.patientId === p.id).length },
          { key: "rapports", label: "Rapports", count: (db.examReports ?? []).filter((r) => r.patientId === p.id).length },
          { key: "docs", label: "Documents et liens" },
          { key: "history", label: "Historique" },
        ]}
      />

      {tab==="billing"&&<PatientBills patient={p}/>}
      {tab==="general"&&<ClPatient p={p}/>}
      {tab==="general"&&<FamilyPanel patient={p}/>}
      {tab === "general" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-6">
          <ComponentCard collapsible="open" foldKey="patientdetail-identification" title="Identification">
            <InfoGrid
              items={[
                { label: "Identifiant", value: p.code },
                { label: "Naissance", value: p.birthPrecision && p.birthPrecision !== "jour" ? `${birthText(p.birthDate, p.birthPrecision)} · environ ${ageFrom(p.birthDate)}` : `${formatDate(p.birthDate)}${p.birthDateEstimated ? " (estimée)" : ""}` },
                ...(() => {
                  const owner = db.clients.find((c) => c.id === p.ownerId);
                  const url = p.mapsUrl || owner?.mapsUrl || clMaps([owner?.address,owner?.city].filter(Boolean).join(" "));
                  return url ? [{ label: "Localisation", value: <a href={url} target="_blank" rel="noopener noreferrer" className="text-brand-600 hover:underline">Ouvrir dans Google Maps{p.mapsUrl ? "" : " (adresse du propriétaire)"} ↗</a> }] : [];
                })(),
                { label: "Robe", value: p.color },
                { label: "Puce électronique", value: p.chip },
                { label: "Passeport", value: p.passport },
                { label: "Assurance", value: p.insurance },
              ]}
            />
          </ComponentCard>
          <SignedConsentsCard patientId={p.id} readOnly={readOnly} />
          <PatientCrmCard patient={p} />
          <PatientLifestyleCard patient={p} />
          <ComponentCard collapsible="open" foldKey="patientdetail-evolution-du-poids" title="Évolution du poids" className="lg:col-span-2" desc={(() => { const lastW = [...p.vitals].sort((a, b) => b.date.localeCompare(a.date))[0]?.weightKg; const r = weightVsBreed(p.species, p.breed, lastW, p.birthDate ? (Date.parse(today) - Date.parse(p.birthDate)) / (30.44 * 864e5) : undefined); return r ? `Repère ${p.breed} adulte : ${normText(r.norm)}${r.flag === "bas" ? " · dernier poids en dessous" : r.flag === "haut" ? " · dernier poids au-dessus" : ""} (indicatif, à valider)` : undefined; })()}>
            <WeightChart patient={p} plans={(db.nutritionPlans ?? []).filter((n) => n.patientId === p.id)} today={today} />
          </ComponentCard>
          {/^(chien|chat)/i.test(p.species) && <PatientNutritionCard patient={p} />}
          <ComponentCard collapsible="open" foldKey="patientdetail-constantes-datees" title="Constantes datées">
            <DataTable
              rows={[...p.vitals].reverse()}
              rowKey={(v) => v.id}
              pageSize={5}
              dense
              columns={[
                { key: "d", header: "Date", primary: true, render: (v) => formatDateTime(v.date) },
                { key: "w", header: "Poids", render: (v) => `${v.weightKg} kg` },
                { key: "t", header: "T°", render: (v) => (v.temperature ? <VitalCell text={`${v.temperature} °C`} flag={vitalFlags(v, vnorm).find((f) => f.field === "temperature")?.label} /> : "—") },
                { key: "fc", header: "FC", hideOnMobile: true, render: (v) => (v.heartRate ? <VitalCell text={String(v.heartRate)} flag={vitalFlags(v, vnorm).find((f) => f.field === "heartRate")?.label} /> : "—") },
                { key: "fr", header: "FR", hideOnMobile: true, render: (v) => (v.respRate ? <VitalCell text={String(v.respRate)} flag={vitalFlags(v, vnorm).find((f) => f.field === "respRate")?.label} /> : "—") },
                { key: "b", header: "NEC", render: (v) => (v.condition?necText(v.condition,v.weightKg):v.bcs ? `${v.bcs}/9` : "—") },
                { key: "a", header: "Auteur", render: (v) => userName(db, v.authorId) },
              ]}
              emptyTitle="Aucune constante"
            />
          </ComponentCard>
          <ComponentCard collapsible="open" foldKey="patientdetail-historique-des-proprietaires" title="Historique des propriétaires" desc="Conservé lors des cessions">
            <ul className="space-y-2">
              {[...p.ownerHistory].reverse().map((h, i) => (
                <li key={i} className={cn("rounded-lg border px-3 py-2 text-sm", !h.to ? "border-brand-200 bg-brand-25 dark:border-brand-800 dark:bg-brand-500/5" : "border-gray-100 dark:border-gray-800")}>
                  <span className="font-medium text-gray-800 dark:text-white/90">{clientName(db, h.clientId)}</span>
                  <span className="text-gray-500">
                    {" "}
                    · du {formatDate(h.from)} {h.to ? `au ${formatDate(h.to)}` : "à aujourd'hui"}
                  </span>
                  <p className="text-theme-xs text-gray-500">{h.reason}</p>
                </li>
              ))}
            </ul>
          </ComponentCard>
          {!readOnly && (
            <ComponentCard collapsible="open" foldKey="patientdetail-notes-cliniques-et-suivis" title="Notes cliniques et suivis" className="lg:col-span-2">
              <NotesPanel notes={p.notes} onAdd={(text) => run(addPatientNote, { patientId: p.id, text }).ok} canAdd={!dead && can("patients", "update")} />
            </ComponentCard>
          )}
        </div>
      )}

      {tab === "consultations" && (
        <ComponentCard collapsible="open" foldKey="patientdetail-historique-medical-consultatio" title="Historique médical — consultations">
          <DataTable
            rows={readOnly ? consultations.filter((c) => c.status === "valide") : consultations}
            rowKey={(c) => c.id}
            onRowClick={(c) => router.push(`/consultations/${c.id}`)}
            columns={[
              { key: "d", header: "Date", primary: true, sortValue: (c) => c.date, render: (c) => `${formatDate(c.date)} — ${c.code}` },
              { key: "r", header: "Motif", render: (c) => c.reason },
              { key: "dx", header: "Diagnostic", render: (c) => <span className="line-clamp-1">{c.diagnosis || "—"}</span>, hideOnMobile: true },
              { key: "v", header: "Reçu par · responsable", render: (c) => (seenByOf(c) === c.vetId ? userName(db, c.vetId) : `${userName(db, seenByOf(c))} · resp. ${userName(db, c.vetId)}`) },
              { key: "s", header: "Statut clinique", render: (c) => <StatusBadge kind="clinical" value={c.status} /> },
            ]}
            emptyTitle="Aucune consultation"
          />
        </ComponentCard>
      )}

      {tab === "prescriptions" && untakenMeds(db, { patientId: p.id }).length > 0 && (
        <ComponentCard title="Prescrit mais non pris au comptoir" desc="À relancer ; le vétérinaire le voit à la prochaine consultation">
          <ul>{[...new Set(untakenMeds(db, { patientId: p.id }).map((u) => u.orderCode))].map((code) => <UntakenGroup key={code} compact lines={untakenMeds(db, { patientId: p.id }).filter((u) => u.orderCode === code)} />)}</ul>
        </ComponentCard>
      )}
      {tab === "prescriptions" && (
        <ComponentCard collapsible="open" foldKey="patientdetail-prescriptions" title="Ordonnances" desc="Une ligne par ordonnance : dépliez pour voir les produits, les consignes et les conseils, puis imprimez ou envoyez au propriétaire." actions={<Link href="/prescriptions" className="text-sm font-medium text-brand-600">Prescriptions et délivrances</Link>}>
          <OrderGroupsList rows={prescriptions} emptyText="Aucune ordonnance pour cet animal." />
        </ComponentCard>
      )}

      {travel && <TravelSheetModal patient={p} open onClose={() => setTravel(false)} />}
      {tab === "carnet" && <HealthBook patientId={p.id} />}
      {tab === "rapports" && <PatientReports patient={p} />}
      {tab === "analyses" && <PatientLabResults patient={p} />}
      {tab === "general" && <Zone id="z:portees"><LittersCard patient={p} /></Zone>}
      {tab === "general" && <Zone id="z:chaleurs"><HeatCard patient={p} /></Zone>}
      {tab === "general" && <Zone id="z:dossiers-repro"><ReproCard patient={p} /></Zone>}
      {tab === "general" && p.vitalStatus !== "decede" && <Zone id="z:rappels-patient"><PatientReminderCard patient={p} /></Zone>}
      {tab === "vaccins" && <Zone id="z:prophylaxie-patient"><PatientProphylaxis patientId={p.id} species={p.species} /></Zone>}
      {tab === "vaccins" && (
        <ComponentCard
          title="Vaccinations et rappels"
          desc="Les échéances sont propres à chaque patient (aucune fréquence universelle)"
          actions={
            !readOnly &&
            !dead && (
              <Can module="patients" action="update">
                <Button size="sm" variant="outline" startIcon={<SyringeIcon />} onClick={vac.openModal}>
                  Enregistrer
                </Button>
              </Can>
            )
          }
        >
          <DataTable
            rows={p.vaccinations}
            rowKey={(v) => v.id}
            columns={[
              { key: "n", header: "Vaccin", primary: true, render: (v) => (v.consultationId ? <Link href={`/consultations/${v.consultationId}`} className="hover:underline">{v.name}</Link> : v.name) },
              { key: "d", header: "Date", render: (v) => formatDate(v.date) },
              { key: "l", header: "Lot", render: (v) => v.lotRef ?? "—" },
              {
                key: "r",
                header: "Prochain rappel",
                render: (v) => (v.nextDue ? <span className={cn(v.nextDue < today && lastIds.has(v.id) && "font-medium text-error-600")}>{formatDate(v.nextDue)}{v.nextDue < today && lastIds.has(v.id) && " (dépassé)"}</span> : v.closedDue ? <span className="text-gray-500">{v.closedDue.why === "fait" ? "Fait" : "Arrêté"}</span> : "Aucun"),
              },
              { key: "a", header: "Auteur", render: (v) => userName(db, v.authorId) },
              ...(!readOnly && !dead && can("patients", "update") ? [{ key: "x", header: "", render: (v: Vaccination) => (
                <span className="flex flex-wrap gap-1">
                  {v.nextDue && lastIds.has(v.id) && <Button size="xs" variant="outline" onClick={() => setVacRem({ patientId: p.id, vaccinationId: v.id })}>Fait ou à corriger</Button>}
                  {v.closedDue && lastIds.has(v.id) && <Button size="xs" variant="ghost" onClick={() => run(reopenVaccineReminder, { patientId: p.id, vaccinationId: v.id })}>Rétablir le rappel</Button>}
                  {!v.consultationId && !planLogs.has(v.id) && <Button size="xs" variant="ghost" onClick={() => setVacFix(v)}>Corriger</Button>}
                </span>
              ) }] : []),
            ]}
            emptyTitle="Aucune vaccination enregistrée"
          />
        </ComponentCard>
      )}

      {tab === "hosp" && (
        <ComponentCard collapsible="open" foldKey="patientdetail-hospitalisations" title="Hospitalisations">
          <DataTable
            rows={stays}
            rowKey={(h) => h.id}
            onRowClick={(h) => router.push(`/hospitalisation/${h.id}`)}
            columns={[
              { key: "c", header: "Séjour", primary: true, render: (h) => h.code },
              { key: "a", header: "Admission", render: (h) => formatDateTime(h.admittedAt) },
              { key: "r", header: "Motif", render: (h) => h.reason },
              { key: "s", header: "Statut", render: (h) => <StatusBadge kind="hospitalization" value={h.status} /> },
            ]}
            emptyTitle="Aucune hospitalisation"
          />
        </ComponentCard>
      )}

      {tab === "media" && <PatientMedia patient={p} readOnly={readOnly} />}

      {tab === "docs" && (
        <ComponentCard collapsible="open" foldKey="patientdetail-documents-et-pieces-jointes" title="Documents et pièces jointes">
          <LinkedDocuments refs={[{ kind: "patient", id: p.id }, ...consultations.map((c) => ({ kind: "consultation" as const, id: c.id })), ...stays.map((h) => ({ kind: "hospitalisation" as const, id: h.id }))]} addTo={readOnly ? undefined : { kind: "patient", id: p.id }} />
        </ComponentCard>
      )}

      {tab === "history" && (
        <ComponentCard collapsible="open" foldKey="patientdetail-historique" title="Historique">
          <EntityHistory
            auditTargets={[p.code]}
            items={[
              { date: p.createdAt, label: "Création du dossier" },
              ...consultations.map((c) => ({ date: c.date, label: `Consultation ${c.code}`, detail: seenByOf(c) !== c.vetId ? `${c.reason} — reçu par ${userName(db, seenByOf(c))}` : c.reason, userId: c.vetId })),
              ...p.vaccinations.map((v) => ({ date: v.date, label: `Vaccination — ${v.name}`, userId: v.authorId })),
              ...stays.map((h) => ({ date: h.admittedAt, label: `Admission ${h.code}`, detail: h.reason, userId: h.vetId })),
            ]}
          />
        </ComponentCard>
      )}

      <PatientFormModal isOpen={edit.isOpen} onClose={edit.closeModal} patient={p} />
      <VitalModal patient={p} isOpen={vital.isOpen} onClose={vital.closeModal} />
      <VaccineReminderModal target={vacRem} onClose={() => setVacRem(null)} />
      {vacFix && <CorrectVaccinationModal key={vacFix.id} patientId={p.id} vac={vacFix} onClose={() => setVacFix(null)} />}
      <VaccinationModal patient={p} isOpen={vac.isOpen} onClose={vac.closeModal} />
      <TransferModal patient={p} isOpen={transfer.isOpen} onClose={transfer.closeModal} />
      <DeathDialog patient={p} isOpen={death.isOpen} onClose={death.closeModal} />
    </div>
  );
}

function VitalCell({ text, flag }: { text: string; flag?: string }) {
  return flag ? <span className="flex flex-col"><span className="font-medium text-warning-700 dark:text-warning-400">{text}</span><span className="text-[10px] text-warning-700 dark:text-warning-400">{flag}</span></span> : <>{text}</>;
}
