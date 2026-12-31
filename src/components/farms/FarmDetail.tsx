"use client";
import { waitsInText } from "@/lib/waiting";
import {FarmDossier} from "./FarmDossier";
import { RecordActions, HerdEditor } from "@/components/common/WorkTools";
import { FarmIcon } from "./FarmIcon";
import { VisitTeam,HerdRound,VisitReport,RuralHub } from "@/components/farms/HerdRound";
import { DriveFolderLink, DriveLinkField } from "@/components/common/DriveLink";
import TravelFeeCard from "@/components/common/TravelFeeCard";
import FarmSurfacesCard from "./FarmSurfacesCard";
import FarmHerdTab from "./FarmHerdTab";
import FarmNotesCard from "./FarmNotesCard";
import GroupTreatmentModal, { type GroupTreatmentPreset } from "./GroupTreatmentModal";
import { driveFileName, fileSlug } from "@/lib/driveFolders";

import RecordNotFound from "@/components/common/RecordNotFound";
import FarmVaccinationModal, { type FarmVaccinationPreset } from "./FarmVaccinationModal";
import PhotoStrip from "@/components/common/PhotoStrip";
import { setFarmPhotos } from "@/lib/services/farmsService";

import SpeciesIcon from "@/components/common/SpeciesIcon";
import { apiMode } from "@/lib/api";
import AppModal from "@/components/common/AppModal";
import MoreMenu from "@/components/common/MoreMenu";
import Can from "@/components/common/Can";
import ComponentCard from "@/components/common/ComponentCard";
import InfoGrid from "@/components/common/InfoGrid";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import StatusBadge from "@/components/common/StatusBadge";
import LinkedDocuments from "@/components/documents/LinkedDocuments";
import { FormGrid, NumberField, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import DataTable from "@/components/tables/DataTable";
import Button from "@/components/ui/button/Button";
import Tabs from "@/components/ui/tabs/Tabs";
import { FieldBilling } from "@/components/missions/MissionPlanning";
import { useDemo } from "@/context/DemoStoreContext";
import { useOptions } from "@/hooks/useOptions";
import { Link, useRouter } from "@/i18n/navigation";
import { MapPinIcon, PlusIcon } from "@/icons";
import { clientName, userName } from "@/lib/calc";
import { formatDate, formatXOF, isoDay } from "@/lib/format";
import { addFarmIntervention, addFarmLot, addFarmVisit, currentHeadcount, setFarmScale, setLotCount, updateFarm } from "@/lib/services/farmsService";
import type { FarmIntervention } from "@/lib/types";
import { farmScale, HERD, INTERVENTION_KINDS, mapsLink, SCALE_META, scaleLabel, speciesOf } from "@/lib/farmProfile";
import { cn } from "@/utils";
import FarmTimeline from "./FarmTimeline";
import BroodTracker from "@/components/litters/BroodTracker";
import { addFarmBroodRecord } from "@/lib/services/litterService";
import FarmCareTab from "@/components/care/FarmCareTab";
import FarmTrackingTab from "./FarmTrackingTab";
import CareCaseModal, { type CarePrefill } from "@/components/care/CareCaseModal";
import CareCaseDetail from "@/components/care/CareCaseDetail";
import { useState } from "react";
import FarmProphylaxisTab from "@/components/prophylaxis/FarmProphylaxisTab";
import { FarmFormModal } from "./FarmsList";

type ModalKind = null | "edit" | "intervention" | "lot" | "count" | "scale" | "visit";

import { useQueryParam } from "@/hooks/useQueryFlag";
export default function FarmDetail({ id }: { id: string }) {
  const { db, run, today, can } = useDemo();
  const opts = useOptions();
  const router = useRouter();
  const follow=useQueryParam("suivi");
  const initial=db.careCases?.find(c=>c.farmId===id&&c.id===follow)?.id??null;
  const [focusHerd,focus]=useState("");
  const [tab, setTab] = useState(initial?"care":"general");
  const [modal, setModal] = useState<ModalKind>(null);
  const [form, setForm] = useState<Record<string, string | number>>({});
  const [care, setCare] = useState<CarePrefill | null>(null);
  const [vacc, setVacc] = useState<FarmVaccinationPreset | null>(null);
  const [careOpen, setCareOpen] = useState<string | null>(initial);
  const [brood, setBrood] = useState<string | null>(null);
  const [treat, setTreat] = useState<GroupTreatmentPreset | null>(null);
  const [noteOpen, setNoteOpen] = useState(false);
  const f = db.farms.find((x) => x.id === id);
  if (!f) return <RecordNotFound what="Exploitation" href="/exploitations" list="exploitations" />;
  const missions = db.missions.filter((m) => m.farmIds.includes(f.id));
  const prof = farmScale(db, f, today);
  const maps = mapsLink(f);
  // Ce qui se passe en ce moment : chaque pastille ouvre l'onglet concerné.
  const heads = f.lots.filter((l) => l.status === "actif").reduce((t, l) => t + currentHeadcount(f, l.id), 0);
  const openCases = (db.careCases ?? []).filter((c) => c.farmId === f.id && c.status === "en_cours").length;
  const plans = (db.prophylaxisPlans ?? []).filter((p) => p.farmId === f.id && p.status === "en_cours").length;
  const awaited = (f.interventions ?? []).filter((i) => i.lab && i.lab.status !== "resultat").length;
  const talks = db.interactions.filter((i) => i.farmId === f.id).length;
  const pl = (k: number, one: string, many: string) => `${k.toLocaleString("fr-FR")} ${k > 1 ? many : one}`;
  const pulse = [
    { tab: "lots", icon: "Cheptel", label: pl(heads, "animal", "animaux"), hot: false },
    { tab: "care", icon: "Santé et prises", label: openCases ? pl(openCases, "cas ouvert", "cas ouverts") : "Aucun cas ouvert", hot: openCases > 0 },
    { tab: "prophylaxis", icon: "Prophylaxie", label: plans ? pl(plans, "programme actif", "programmes actifs") : "Aucun programme actif", hot: false },
    ...(awaited ? [{ tab: "dossier", icon: "Analyses", label: pl(awaited, "résultat attendu", "résultats attendus"), hot: true }] : []),
  ];
  const open = (k: ModalKind, init: Record<string, string | number> = {}) => {
    setForm({ date: isoDay(), ...init });
    setModal(k);
  };
  const close = () => setModal(null);
  const s = (k: string) => String(form[k] ?? "");
  const n = (k: string) => Number(form[k] ?? NaN);
  const set = (k: string) => (v: string | number) => setForm((x) => ({ ...x, [k]: v }));
  const lotName = (lotId: string) => f.lots.find((l) => l.id === lotId)?.name ?? "—";

  const save = () => {
    let ok = false;
    if (modal === "lot") ok = run(addFarmLot, { farmId: f.id, lot: { name: s("name") || s("species"), species: s("species"), category: s("category") || undefined, ageRange: s("ageRange") || undefined, startDate: s("date") }, initialCount: n("count") || 0 }).ok;
    if (modal === "intervention") ok = run(addFarmIntervention, { farmId: f.id, it: { date: s("date"), kind: (s("kind") || "vaccination") as FarmIntervention["kind"], species: s("species"), lotId: s("lotId") || undefined, count: n("count") || 0, product: s("product") || undefined, problem: s("problem") || undefined, note: s("note"), lab: ["analyse", "autopsie", "prelevement"].includes(s("kind")) ? { name: s("labName") || undefined, test: s("labTest") || undefined, result: s("labResult") || undefined, status: (s("labStatus") || (s("labResult") ? "resultat" : "envoye")) as "envoye" | "resultat", reportUrl: s("labUrl") || undefined } : undefined } }).ok;
    if (modal === "count") ok = run(setLotCount, { farmId: f.id, lotId: s("lotId"), count: n("count"), status: (s("status") || "actif") as "actif" | "cloture" }).ok;
    if (modal === "scale") ok = run(setFarmScale, { farmId: f.id, scale: s("scale") ? (s("scale") as "petit" | "moyen" | "gros") : null, reason: s("reason") }).ok;
    if (modal === "visit") ok = run(addFarmVisit, { farmId: f.id, visit: { date: s("date"), vetId: s("vetId"), teamIds:[s("vetId"),...s("team").split(",")].filter(Boolean), purpose: s("purpose"), report: s("report") } }).ok;
    if (ok) close();
  };
  const lotOptions = f.lots.map((l) => ({ value: l.id, label: `${l.name} (${speciesOf(l.species)})` }));

  return (
    <div className="space-y-4 md:space-y-6">
      <RecordActions recordKey={"farm:"+f.id} name={f.name}/>
      <PageBreadcrumb
        pageTitle={f.name}
        subtitle={`${f.code} · ${f.location} (${f.region})`}
        trail={[{ label: "Exploitations", href: "/exploitations" }]}
        records={{ clientId: f.clientId }}
        actions={
          <Can module="exploitations" action="update">
            <HerdRound farm={f} quick onOpen={setCareOpen}/>
            <MoreMenu items={[
              { label: "Modifier l'exploitation", onClick: () => setModal("edit") },
              ...(maps ? [{ label: "Itinéraire", hint: "Ouvrir dans Google Maps", href: maps, external: true }] : []),
              { label: "Visite simple", hint: "Date, motif et compte rendu court", onClick: () => open("visit") },
              { label: "Autopsie", href: `/consultations/autopsies?farm=${f.id}` },
              ...(can("missions", "read") ? [{ label: "Visites, missions et urgences", href: "/missions" }, { label: "Rapports d'activités rurales", href: "/missions/rapports" }] : []),
            ]} />
          </Can>
        }
      />
      <Can module="exploitations" action="update">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 2xl:grid-cols-6" data-testid="farm-quick">
          {[
            ...(can("encaissement", "create") ? [{ e: "⚡", t: "Visite express", h: "Soins, facture, transport, ordonnance", go: () => router.push(`/stock/express?ferme=${f.id}`) }] : []),
            { e: "🏷️", t: "Identifier, peser", h: "Animaux, âge, mensurations", go: () => setTab("lots") },
            { e: "💉", t: "Traiter un groupe", h: "Vaccin, déparasitant, en ml", go: () => setTreat({ farmId: f.id }) },
            { e: "🐔", t: "Vacciner une bande", h: "Volailles : doses par flacon", go: () => setVacc({ farmId: f.id }) },
            { e: "🩺", t: "Un animal ne va pas", h: "Consultation, prise en charge", go: () => setCare({ farmId: f.id }) },
            { e: "📝", t: "Ajouter une note", h: "Observation, consigne", go: () => setNoteOpen(true) },
            { e: "📋", t: "Suivi du troupeau", h: "Bilan et actes reportés", go: () => setTab("care") },
          ].map((x) => (
            <button key={x.t} type="button" onClick={x.go} className="cliva-press flex items-center gap-2.5 rounded-2xl border border-gray-200 bg-white px-3 py-2.5 text-start shadow-cliva hover:border-brand-300 dark:border-gray-800 dark:bg-white/3">
              <span aria-hidden className="text-xl"><FarmIcon label={x.t} /></span>
              <span className="min-w-0"><span className="block text-sm leading-tight font-semibold text-gray-800 dark:text-white/90">{x.t}</span><span className="block text-[11px] leading-snug text-gray-500">{x.h}</span></span>
            </button>
          ))}
        </div>
      </Can>
      <ul className="flex flex-wrap gap-2" aria-label="En ce moment sur l'exploitation" data-testid="farm-pulse">
        {pulse.map((x) => (
          <li key={x.label}>
            <button type="button" onClick={() => setTab(x.tab)} className={cn("cliva-press inline-flex min-h-9 items-center rounded-full border px-3 text-theme-sm font-medium", x.hot ? "border-warning-300 bg-warning-50 text-warning-800 dark:border-warning-500/40 dark:bg-warning-500/10 dark:text-warning-300" : "border-gray-200 bg-white text-gray-700 dark:border-gray-800 dark:bg-white/3 dark:text-gray-300")}>
              <FarmIcon label={x.icon} />{x.label}
            </button>
          </li>
        ))}
      </ul>
      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { key: "general", label: "Vue générale" },
          { key: "lots", label: "Cheptel : lots et animaux", count: f.lots.filter((l) => l.status === "actif").length + (f.animals ?? []).filter((x) => x.status === "present").length || undefined },
          { key: "care", label: "Santé et prises en charge", count: (db.careCases ?? []).filter((c) => c.farmId === f.id && c.status === "en_cours").length },
          { key: "interventions", label: "Vaccins et traitements", count: (f.interventions ?? []).length },
          { key: "prophylaxis", label: "Prophylaxie", count: (db.prophylaxisPlans ?? []).filter((p) => p.farmId === f.id && p.status === "en_cours").length },
          { key: "suivi", label: "Pesées, alimentation, reproduction", count: (db.reproBatches ?? []).filter((b) => b.farmId === f.id && !b.closed).length || undefined },
          { key: "visits", label: "Visites et historique", count: f.visits.length + missions.length },
          { key: "billing", label: "Facturation" },
          { key: "dossier", label: "Échanges, certificats et rapports", count: talks || undefined },
          { key: "docs", label: "Documents et liens" },
        ]}
      />

      {tab === "dossier" && <><FarmDossier key={f.id} farm={f} /><RuralHub farm={f} /></>}
      {tab === "prophylaxis" && <FarmProphylaxisTab farm={f} />}
      {tab === "suivi" && <FarmTrackingTab farm={f} />}
      {tab === "care" && <FarmCareTab farm={f} onNew={(p) => setCare(p)} onOpen={setCareOpen} />}
      <GroupTreatmentModal preset={treat} onClose={() => setTreat(null)} onDone={() => setTab("interventions")} />
      {noteOpen && (
        <AppModal isOpen onClose={() => setNoteOpen(false)} title="Ajouter une note" description={f.name} footer={<Button size="sm" variant="outline" onClick={() => setNoteOpen(false)}>Fermer</Button>}>
          <FarmNotesCard farm={f} compact />
        </AppModal>
      )}
      <FarmVaccinationModal preset={vacc} onClose={() => setVacc(null)} onDone={() => setTab("interventions")} />
      <CareCaseModal prefill={care} onClose={() => setCare(null)} onSaved={(id) => { setTab("care"); setCareOpen(id); }} />
      <CareCaseDetail id={careOpen} onClose={() => setCareOpen(null)} onExtend={(p) => { setCareOpen(null); setCare(p); }} />

      {tab === "general" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-6">
          <ComponentCard collapsible="open" startOpen foldKey="farmdetail-informations" title="Informations">
            <InfoGrid
              items={[
                { label: "Client", value: <Link href={`/clients/${f.clientId}`} className="text-brand-600 hover:underline">{clientName(db, f.clientId)}</Link> },
                { label: "Type d'élevage", value: <StatusBadge kind="farmType" value={f.type} /> },
                { label: "Statut", value: <StatusBadge kind="farm" value={f.status} /> },
                { label: "Créée le", value: formatDate(f.createdAt) },
                { label: "Effectif total actuel", value: f.lots.reduce((s2, l) => s2 + currentHeadcount(f, l.id), 0).toLocaleString("fr-FR") },
                { label: "Catégorie d'éleveur", value: <span className="inline-flex flex-wrap items-center gap-2"><span className={cn("rounded-full px-2 py-0.5 text-theme-xs font-medium", SCALE_META[prof.scale].chip)}>{scaleLabel(db, prof.scale)}</span>{prof.manual && <span className="text-[11px] text-gray-500" title={f.scaleOverride?.reason}>fixée à la main</span>}<Can module="exploitations" action="update"><button type="button" onClick={() => open("scale", { scale: f.scaleOverride?.scale ?? "", reason: f.scaleOverride?.reason ?? "" })} className="text-[11px] font-medium text-brand-600 hover:underline">Modifier</button></Can></span> },
                { label: "Chiffre d'affaires client · 12 mois", value: formatXOF(prof.revenue) },
                { label: "Base du classement", value: `${prof.manual ? `fixée : ${f.scaleOverride?.reason} · ` : ""}calcul — effectif : ${scaleLabel(db, prof.herdTier).toLowerCase()} · achats : ${scaleLabel(db, prof.revenueTier).toLowerCase()}`, wide: true },
              ]}
            />
          </ComponentCard>
          <ComponentCard collapsible="open" startOpen foldKey="farmdetail-contacts-localisation-et-acces" title="Contacts, localisation et accès">
            <InfoGrid
              items={[
                { label: "Responsable", value: `${f.managerName} — ${f.managerPhone}` },
                { label: "Contacts", value: f.contacts.map((c) => `${c.name} (${c.relation}) ${c.phone}`).join(" ; ") },
                { label: "Localisation", value: <span className="inline-flex flex-wrap items-center gap-2"><span className="inline-flex items-center gap-1"><MapPinIcon className="size-4 text-tertiary-500" />{f.location}, {f.region}</span>{maps && <a href={maps} target="_blank" rel="noopener noreferrer" className="rounded-full bg-tertiary-50 px-2 py-0.5 text-[11px] font-medium text-tertiary-700 hover:underline dark:bg-tertiary-500/15 dark:text-tertiary-300">Ouvrir dans Google Maps ↗</a>}</span> },
                { label: "GPS (fictif)", value: f.gps },
                { label: "Accès", value: f.access, wide: true },
              ]}
            />
          </ComponentCard>
          <ComponentCard collapsible="open" startOpen foldKey="farmdetail-cheptel-par-espece" title="Cheptel par espèce" className="lg:col-span-2">
            {focusHerd&&<HerdEditor key={focusHerd} farm={f} species={focusHerd}/>}
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {prof.herd.map((h) => (
                <li key={h.species} role="button" tabIndex={0} onClick={()=>focus(h.species)} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();focus(h.species)}}} className="cursor-pointer rounded-xl border border-orange-200 bg-orange-25 p-3 dark:border-orange-500/20 dark:bg-orange-500/5">
                  <p className="flex items-center gap-1.5 text-theme-xs font-medium text-orange-700 dark:text-orange-300"><SpeciesIcon species={h.species} className="text-lg" />{h.species}</p>
                  <p className="text-xl font-semibold text-gray-900 tabular-nums dark:text-white">{h.count.toLocaleString("fr-FR")}</p>
                  <p className="text-theme-xs text-gray-500">{h.lots} lot(s)</p>
                </li>
              ))}
              {prof.herd.length === 0 && <li className="col-span-full text-sm text-gray-500">Aucun lot actif : ajoutez les espèces dans « Lots par espèce ».</li>}
            </ul>
          </ComponentCard>
          <ComponentCard collapsible="open" foldKey="farmdetail-photos" title="Photos de l'exploitation" summary={(f.photos ?? []).length ? `${f.photos!.length} photo(s)` : "Aucune photo"} className="lg:col-span-2">
            <PhotoStrip label="Bâtiments, accès, installations" max={16} photos={f.photos ?? []} readOnly={!can("exploitations", "update")} onChange={(photos) => run(setFarmPhotos, { farmId: f.id, photos })} hint="Utile pour préparer une visite ou repérer l'accès." />
            {!(f.photos ?? []).length && !can("exploitations", "update") && <p className="text-theme-sm text-gray-500">Aucune photo.</p>}
          </ComponentCard>
          <ComponentCard collapsible="open" foldKey="farmdetail-rations-conseillees" title="Rations conseillées" summary={`${(db.farmRations ?? []).filter((r) => r.farmId === f.id).length || 0} ration(s) enregistrée(s)`} className="lg:col-span-2" actions={<Link href="/exploitations/alimentation" className="text-theme-sm text-brand-600 hover:underline dark:text-brand-400">Composer une ration</Link>}>
            {(db.farmRations ?? []).some((r) => r.farmId === f.id) ? (
              <ul className="divide-y divide-gray-100 text-sm dark:divide-gray-800">
                {(db.farmRations ?? []).filter((r) => r.farmId === f.id).slice(0, 6).map((r) => (
                  <li key={r.id} className="py-2">
                    <p className="font-medium text-gray-900 dark:text-white">{r.title} {r.groupLabel&&" · "+r.groupLabel} <span className="text-theme-xs font-normal text-gray-500">· {r.target} · {r.date.slice(0, 10).split("-").reverse().join("/")}</span></p>
                    <p className="text-theme-xs text-gray-600 dark:text-gray-400">{r.items.map((i) => `${i.name} ${i.qty.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} ${r.unit === "%" ? "%" : "kg/j"}`).join(" · ")}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-gray-500">Aucune ration enregistrée pour cet élevage.</p>
            )}
          </ComponentCard>
          <FarmSurfacesCard farm={f} editable={can("exploitations", "update")} />
          <div className="lg:col-span-2"><FarmNotesCard farm={f} title="Notes de l'exploitation" /></div>
        </div>
      )}

      {tab === "lots" && <FarmHerdTab farm={f} onTreat={setTreat} onAddLot={(sp) => open("lot", { species: sp })} onCount={(lotId) => open("count", { lotId, count: currentHeadcount(f, lotId), status: "actif" })} />}

      {tab === "visits" && (
        <div className="space-y-4">
          <ComponentCard collapsible="open" foldKey="farmdetail-historique-des-visites" title="Historique des visites">
            <DataTable rows={[...f.visits].sort((a, b) => b.date.localeCompare(a.date))} rowKey={(v) => v.id} columns={[{ key: "d", header: "Date", primary: true, render: (v) => formatDate(v.date) }, { key: "p", header: "Objet", render: (v) => v.purpose }, { key: "v", header: "Équipe sur place", render: (v) => (v.teamIds?.length?v.teamIds:[v.vetId]).map(id=>userName(db,id)).join(" · ") }, { key: "r", header: "Rapport", render: (v) => <VisitReport visit={v}/> }]} emptyTitle="Aucune visite" />
          </ComponentCard>
          <ComponentCard collapsible="open" foldKey="farmdetail-missions-terrain-associees" title="Missions terrain associées">
            <DataTable rows={missions} rowKey={(m) => m.id} columns={[{ key: "c", header: "Mission", primary: true, render: (m) => <Link href={`/missions/${m.id}`} className="font-medium text-brand-600 hover:underline">{m.code}</Link> }, { key: "o", header: "Objectif", render: (m) => m.objective }, { key: "d", header: "Date", render: (m) => formatDate(m.date) }, { key: "s", header: "Statut", render: (m) => <StatusBadge kind="mission" value={m.status} /> }]} emptyTitle="Aucune mission" />
          </ComponentCard>
          <ComponentCard collapsible="open" foldKey="farmdetail-historique" title="Historique complet">
            <FarmTimeline farm={f} />
          </ComponentCard>
        </div>
      )}

      {tab === "interventions" && (
        <ComponentCard collapsible="open" foldKey="farmdetail-interventions-du-cabinet-sur-l" title="Interventions du cabinet sur l'exploitation" actions={<Can module="exploitations" action="update"><Button size="sm" variant="outline" onClick={() => setTreat({ farmId: f.id })}>Traiter un groupe</Button><Button size="sm" variant="outline" startIcon={<PlusIcon />} onClick={() => open("intervention", { kind: "vaccination", species: prof.herd[0]?.species ?? "Volaille" })}>Enregistrer</Button></Can>}>
          <p className="mb-3 text-theme-xs text-gray-500">Vaccinations, traitements, déparasitages, prélèvements… Le détail clinique reste dans les rapports de visite.</p>
          <TravelFeeCard refs={{ farmId: f.id }} clientId={f.clientId} date={today} address={f.location} interventions={(f.interventions ?? []).slice(0, 30).map((x) => ({ value: x.id, label: `${formatDate(x.date)} · ${INTERVENTION_KINDS.find((k) => k.value === x.kind)?.label ?? x.kind}` }))} title="Transport vers l'exploitation" />
          <DataTable rows={[...(f.interventions ?? [])].sort((a, b) => b.date.localeCompare(a.date))} rowKey={(x) => x.id} columns={[{ key: "d", header: "Date", primary: true, render: (x) => formatDate(x.date) }, { key: "k", header: "Type", render: (x) => INTERVENTION_KINDS.find((k) => k.value === x.kind)?.label ?? x.kind }, { key: "s", header: "Espèce / lot", render: (x) => <span className="inline-flex items-center gap-1"><SpeciesIcon species={x.species} />{x.species}{x.lotId ? ` · ${lotName(x.lotId)}` : ""}</span> }, { key: "c", header: "Animaux", align: "end", render: (x) => x.count.toLocaleString("fr-FR") }, { key: "p", header: "Produit", render: (x) => <span>{x.product ?? "—"}{x.kind !== "vaccination" && waitsInText(db, x.product ?? "", x.species, x.date).map((w) => <span key={w.key} className="block text-[11px] font-medium text-warning-800 dark:text-warning-300">Délai d&apos;attente : {w.text}</span>)}{x.groups?.length ? <span className="block text-[11px] text-gray-600 dark:text-gray-400">{x.groups.map((g) => `${g.label} : ${g.count} × ${String(g.dose).replace(".", ",")} ${x.doseUnit ?? "ml"}`).join(" · ")}</span> : null}{x.stockOut?.length ? <span className="block text-[11px] text-gray-500">sorti du stock : {x.stockOut.map((o) => `${o.qty} (lot ${o.lotRef})`).join(", ")}{x.wastedDoses ? ` · ${x.wastedDoses} dose(s) perdue(s)` : ""}</span> : null}</span> }, { key: "pb", header: "Problème / résultat", render: (x) => <span className="block max-w-72">{x.problem ?? "—"}{x.lab && <span className="mt-0.5 block text-[11px] text-gray-500">{[x.lab.name, x.lab.test].filter(Boolean).join(" · ")}{x.lab.status === "envoye" ? " · en attente du résultat" : x.lab.result ? ` · ${x.lab.result}` : ""}{x.lab.reportUrl && <> · <a href={x.lab.reportUrl} target="_blank" rel="noopener noreferrer" className="text-tertiary-600 hover:underline">compte rendu ↗</a></>}</span>}</span> }, { key: "b", header: "Par", render: (x) => userName(db, x.byId) }]} emptyTitle="Aucune intervention enregistrée" />
        </ComponentCard>
      )}


      {tab === "billing" && (
        <ComponentCard title="Facturer une intervention sur l'exploitation" desc="Actes et produits utilisés, sortis du stock de la pharmacie. Pour une mission, facturez depuis sa fiche : les produits du stock emporté y sont proposés.">
          {missions.filter((x) => x.status === "en_cours" || x.status === "terminee").length > 0 && (
            <p className="mb-3 text-sm">
              Missions à facturer :{" "}
              {missions.filter((x) => x.status === "en_cours" || x.status === "terminee").map((x) => (
                <Link key={x.id} href={`/missions/${x.id}`} className="me-3 font-medium text-brand-600 hover:underline">{x.code} — {x.objective}</Link>
              ))}
            </p>
          )}
          <FieldBilling key={f.id} farmId={f.id} clientIds={[f.clientId]} />
        </ComponentCard>
      )}

      {tab === "docs" && (
        <div className="space-y-4">
        <ComponentCard collapsible="open" foldKey="farmdetail-drive" title="Dossier Drive de l'exploitation" desc="Visites, photos, analyses, autopsies, prophylaxie, reproduction, alimentation, devis : un dossier par élevage">
          <DriveLinkField target="exploitation" id={f.id} value={f.driveUrl} label="Dossier de l'exploitation" folder={f.driveUrl ? undefined : "elevages"} fileName={driveFileName({ date: today, code: f.code, type: "objet" })} editable={can("exploitations", "update")} />
          <p className="mt-2 text-[11px] text-gray-500">Nom du dossier à créer dans 20_ELEVAGES : <code className="rounded bg-gray-100 px-1 dark:bg-white/10">{f.code}_{fileSlug(f.name)}</code> (fonction « ajouterExploitation » du script). Pour un lot : {driveFileName({ date: today, code: f.code, type: "lot-B3_autopsie-01" })}.</p>
        </ComponentCard>
        <ComponentCard collapsible="open" foldKey="farmdetail-rapports-et-interventions" title="Rapports et interventions">
          <LinkedDocuments refs={[{ kind: "exploitation", id: f.id }, ...missions.map((m) => ({ kind: "mission" as const, id: m.id }))]} addTo={{ kind: "exploitation", id: f.id }} />
        </ComponentCard>
        </div>
      )}

      <FarmFormModal isOpen={modal === "edit"} onClose={close} initial={f} onSave={(v) => run(updateFarm, { id: f.id, patch: v }).ok} />
      <AppModal
        isOpen={!!modal && modal !== "edit"}
        onClose={close}
        title={{ intervention: "Intervention du cabinet", lot: "Nouveau lot", count: "Mettre à jour l'effectif", scale: "Catégorie d'éleveur", visit: "Nouvelle visite", edit: "" }[modal ?? "edit"]}
        footer={
          <>
            <Button size="sm" variant="outline" onClick={close}>
              Annuler
            </Button>
            <Button size="sm" onClick={save}>
              Enregistrer
            </Button>
          </>
        }
      >
        <FormGrid>
          {modal === "intervention" && (
            <>
              <TextField label="Date" type="date" value={s("date")} onChange={set("date")} />
              <SelectField label="Type d'intervention" value={s("kind")} onChange={set("kind")} options={INTERVENTION_KINDS} />
              <SelectField label="Espèce" required value={s("species")} onChange={set("species")} options={(prof.herd.length ? prof.herd.map((h) => h.species) : [...HERD]).map((x) => ({ value: x, label: x }))} />
              <SelectField label="Lot concerné" value={s("lotId")} onChange={set("lotId")} options={f.lots.filter((l) => !s("species") || speciesOf(l.species) === s("species")).map((l) => ({ value: l.id, label: l.name }))} allowEmpty placeholder="Tout l'élevage" />
              <NumberField label="Nombre d'animaux concernés" value={n("count")} onChange={set("count")} min={0} />
              <TextField label="Produit / molécule" value={s("product")} onChange={set("product")} placeholder="Ex. : vaccin Newcastle, ivermectine…" />
              <TextField label={["analyse", "autopsie"].includes(s("kind")) ? "Suspicion / motif" : "Problème observé"} value={s("problem")} onChange={set("problem")} placeholder="Ex. : coccidiose, boiterie…" className="sm:col-span-2" />
              {["analyse", "autopsie", "prelevement"].includes(s("kind")) && (
                <>
                  <TextField label="Laboratoire" value={s("labName")} onChange={set("labName")} placeholder="Ex. : LANADA, labo privé…" />
                  <TextField label="Examen demandé" value={s("labTest")} onChange={set("labTest")} placeholder="Coproscopie, sérologie, bactériologie, lésions…" />
                  <SelectField label="État" value={s("labStatus") || "envoye"} onChange={set("labStatus")} options={[{ value: "envoye", label: "Envoyé / en attente" }, { value: "resultat", label: "Résultat reçu" }]} />
                  <div>
                    <TextField label="Lien du compte rendu (Drive…)" value={s("labUrl")} onChange={set("labUrl")} placeholder="https://drive.google.com/…" />
                    <DriveFolderLink folder="elevages" url={f.driveUrl} label={f.driveUrl ? `${f.code} (03_Analyses_labo)` : undefined} className="mt-1" />
                  </div>
                  <TextAreaField label={s("kind") === "autopsie" ? "Lésions observées / conclusion" : "Résultat"} value={s("labResult")} onChange={set("labResult")} rows={2} className="sm:col-span-2" />
                </>
              )}
              <TextAreaField label="Note" value={s("note")} onChange={set("note")} rows={2} className="sm:col-span-2" />
            </>
          )}
          {modal === "lot" && (
            <>
              <SelectField label="Espèce" required value={s("species")} onChange={set("species")} options={HERD.map((x) => ({ value: x, label: x }))} />
              <TextField label="Nom du lot" required value={s("name")} onChange={set("name")} placeholder="Ex. : Bande 3, troupeau laitier…" />
              <TextField label="Catégorie" value={s("category")} onChange={set("category")} placeholder="Pondeuses, chair, truies, laitières…" />
              <TextField label="Âge / tranche d'âge" value={s("ageRange")} onChange={set("ageRange")} />
              <TextField label="Date de mise en place" type="date" value={s("date")} onChange={set("date")} />
              <NumberField label="Effectif initial" value={n("count")} onChange={set("count")} min={0} />
            </>
          )}
          {modal === "count" && (
            <>
              <SelectField label="Lot" required value={s("lotId")} onChange={set("lotId")} options={lotOptions} />
              <NumberField label="Effectif actuel" required value={n("count")} onChange={set("count")} min={0} />
              <SelectField label="État du lot" value={s("status")} onChange={set("status")} options={[{ value: "actif", label: "Actif" }, { value: "cloture", label: "Clôturé (vendu, réformé…)" }]} />
            </>
          )}
          {modal === "scale" && (
            <>
              <SelectField label="Catégorie" value={s("scale")} onChange={set("scale")} options={[{ value: "", label: `Automatique (calcul : ${scaleLabel(db, prof.computed)})` }, ...(["petit", "moyen", "gros"] as const).map((k) => ({ value: k, label: scaleLabel(db, k) }))]} className="sm:col-span-2" />
              <TextAreaField label="Pourquoi ce choix ?" value={s("reason")} onChange={set("reason")} rows={2} className="sm:col-span-2" />
            </>
          )}
          {modal === "visit" && (
            <>
              <TextField label="Date" type="date" value={s("date")} onChange={set("date")} />
              <SelectField label="Intervenant principal" required value={s("vetId")} onChange={set("vetId")} options={opts.staff} />
              <VisitTeam lead={s("vetId")} value={s("team").split(",").filter(Boolean)} change={ids=>set("team")(ids.join(","))} />
              <TextField label="Objet" required value={s("purpose")} onChange={set("purpose")} className="sm:col-span-2" />
              <TextAreaField label={apiMode ? "Rapport" : "Rapport (fictif)"} value={s("report")} onChange={set("report")} rows={4} className="sm:col-span-2" />
            </>
          )}
        </FormGrid>
      </AppModal>
      {brood && (() => {
        const lot = f.lots.find((l) => l.id === brood);
        if (!lot) return null;
        const first = [...f.headcounts].filter((h) => h.lotId === lot.id).sort((a, b) => a.date.localeCompare(b.date))[0]?.count ?? 0;
        return (
          <AppModal isOpen onClose={() => setBrood(null)} size="xl" title={`Suivi du lot ${lot.name}`} description="Relevé du jour : les morts mettent l'effectif à jour ; pesée d'échantillon, eau, aliment, chaleur, signes">
            <BroodTracker start={first} records={(f.broodRecords ?? []).filter((r) => r.lotId === lot.id)} young="sujets" current={currentHeadcount(f, lot.id)} canEdit={can("exploitations", "update")} onAdd={(record) => run(addFarmBroodRecord, { farmId: f.id, lotId: lot.id, record }).ok} />
          </AppModal>
        );
      })()}
    </div>
  );
}