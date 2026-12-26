"use client";

import { ClientLink, PatientLink } from "@/components/common/RecordLinks";
import AppModal from "@/components/common/AppModal";
import Can from "@/components/common/Can";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import Panel from "@/components/common/Panel";
import SearchInput from "@/components/common/SearchInput";
import StatusBadge from "@/components/common/StatusBadge";
import { FormGrid, SelectField, TextField } from "@/components/form/Field";
import Select from "@/components/form/Select";
import DataTable from "@/components/tables/DataTable";
import Button from "@/components/ui/button/Button";
import Tabs from "@/components/ui/tabs/Tabs";
import { useDemo } from "@/context/DemoStoreContext";
import { useModal } from "@/hooks/useModal";
import { useOptions } from "@/hooks/useOptions";
import { useQueryParam } from "@/hooks/useQueryFlag";
import { ChevronLeftIcon, PlusIcon, TrashBinIcon } from "@/icons";
import { apptConsultHref, apptWho, clientName, patientName, userName } from "@/lib/calc";
import { addDays, formatDate, formatDateLong, formatDateTime, isoDay, isoLocal, normalize } from "@/lib/format";
import { optionsOf } from "@/lib/labels";
import { addUnavailability, findConflicts, removeUnavailability } from "@/lib/services/appointmentsService";
import type { Appointment } from "@/lib/types";
import { cn } from "@/utils";
import { useEffect, useMemo, useState } from "react";
import { AGENDA_COLORS, apptCategory, missionCategory, missionsOn, type AgendaCat } from "@/lib/agendaCategory";
import ActivityIcon from "@/components/common/ActivityIcon";
import { ACTIVITY_KINDS, apptKind, kindMeta } from "@/lib/activityKinds";
import ClinicDaysModal from "./ClinicDaysModal";
import AgendaExportModal from "./AgendaExportModal";
import { WORLD_DAY_CATS, worldDaysBetween, worldDaysOn, type WorldDay } from "@/lib/worldDays";
import { personalReminders, REMINDER_KINDS, remindersOn, type AgendaReminder } from "@/lib/agendaReminders";
import ReminderModal from "./ReminderModal";
import AgendaGrid from "./AgendaGrid";
import AgendaAlertsCard from "./AgendaAlertsCard";
import AgendaEventModal from "./AgendaEventModal";
import { describeVisibility, EVENT_COLORS, EVENT_KIND_LABEL, isInternal, seesClinicalAgenda, visibleEvents } from "@/lib/agendaEvents";
import { roleLabel, baseRole } from "@/lib/permissions";
import type { AgendaEvent } from "@/lib/types";
import AppointmentModal from "./AppointmentModal";

type View = "jour" | "semaine" | "mois" | "liste";

function startOfWeek(d: Date) {
  const r = new Date(d);
  const day = (r.getDay() + 6) % 7;
  r.setDate(r.getDate() - day);
  r.setHours(0, 0, 0, 0);
  return r;
}

export default function AgendaView() {
  const { db, run, establishment, user, today, can } = useDemo();
  const opts = useOptions();
  const nouveau = useQueryParam("nouveau");
  const qClient = useQueryParam("client");
  const qPatient = useQueryParam("patient");
  const intakeRef=useQueryParam("inscription");
  const qMotif = useQueryParam("motif")??db.preRegistrations?.find(x=>x.id===intakeRef&&x.status==="client")?.request.reason??null;
  const qDate = useQueryParam("date");
  const qRdv = useQueryParam("rdv");
  const qJour = useQueryParam("jour");
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [view, setView] = useState<View>("semaine");
  const [cursor, setCursor] = useState(() => new Date());
  const [filters, setFilters] = useState({ practitioner: "", est: establishment?.id ?? "", status: "", q: "" });
  const [cat, setCat] = useState<"all" | "compagnie" | "rente">("all");
  useEffect(() => {
    try {
      const v = localStorage.getItem("cliva.agenda.cat");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- préférence locale lue après montage (pas de rendu serveur divergent)
      if (v === "compagnie" || v === "rente" || v === "all") setCat(v);
    } catch {
      /* stockage indisponible */
    }
  }, []);
  const chooseCat = (c: typeof cat) => {
    setCat(c);
    try {
      localStorage.setItem("cliva.agenda.cat", c);
    } catch {
      /* stockage indisponible */
    }
  };
  const [showDays, setShowDays] = useState(true);
  const [daysOpen, setDaysOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [showReminders, setShowReminders] = useState(true);
  const [reminder, setReminder] = useState<AgendaReminder | null>(null);
  const [scope, setScope] = useState<"equipe" | "moi">("equipe");
  const [evtSel, setEvtSel] = useState<AgendaEvent | undefined>();
  const [evtStart, setEvtStart] = useState<string | undefined>();
  const evtModal = useModal();
  const openEvent = (e?: AgendaEvent, start?: string) => {
    setEvtSel(e);
    setEvtStart(start);
    evtModal.openModal();
  };
  const [selected, setSelected] = useState<Appointment | undefined>();
  const [defaultStart, setDefaultStart] = useState<string | undefined>();
  const apptModal = useModal();
  const unaModal = useModal();
  const [una, setUna] = useState({ userId: "", start: "", end: "", reason: "" });

  const openAppt = apptModal.openModal;
  useEffect(() => {
    if (nouveau) {
      setSelected(undefined);
      setDefaultStart(qDate && /^\d{4}-\d{2}-\d{2}$/.test(qDate) ? `${qDate}T09:00` : undefined);
      openAppt();
    }
  }, [nouveau, openAppt, qDate]);
  // Ouverture depuis une alerte : le jour, puis le rendez-vous.
  useEffect(() => {
    const a = qRdv ? db.appointments.find((x) => x.id === qRdv) : undefined;
    const day = a ? a.start.slice(0, 10) : qJour;
    if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- ouverture demandée par l'adresse
    setView("jour");
    setCursor(new Date(`${day}T12:00`));
    if (a) {
      setSelected(a);
      openAppt();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- une seule fois par lien ouvert
  }, [qRdv, qJour]);
  useEffect(() => {
    const onResize = () => window.innerWidth < 768 && setView((v) => (v === "semaine" ? "jour" : v));
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const filtered = useMemo(() => {
    const t = normalize(filters.q);
    if (!seesClinicalAgenda(user)) return [];
    return db.appointments.filter(
      (a) =>
        (scope === "equipe" || a.practitionerId === user?.id || a.teamIds?.includes(user?.id ?? "")) &&
        (!filters.practitioner || a.practitionerId === filters.practitioner || a.teamIds?.includes(filters.practitioner)) &&
        (!filters.est || a.establishmentId === filters.est) &&
        (!filters.status || a.status === filters.status) &&
        (cat === "all" || apptCategory(db, a) === cat) &&
        (!t || normalize(`${patientName(db, a.patientId)} ${apptWho(db, a)} ${a.reason}`).includes(t)),
    );
  }, [db, filters, cat, scope, user]);
  const missions = useMemo(() => (cat === "compagnie" || !seesClinicalAgenda(user) ? [] : db.missions.filter((m) => (!filters.est || m.establishmentId === filters.est) && (!filters.practitioner || m.leaderId === filters.practitioner || m.teamIds.includes(filters.practitioner)) && (scope === "equipe" || m.leaderId === user?.id || m.teamIds.includes(user?.id ?? "")))), [db, cat, filters, scope, user]);
  const events = useMemo(() => (cat === "all" ? visibleEvents(db, user, scope, filters.practitioner) : []), [db, user, scope, filters.practitioner, cat]);

  const conflictIds = useMemo(() => {
    const s = new Set<string>();
    for (const a of filtered) if (a.status !== "annule" && findConflicts(db, a, a.id).some((c) => c.kind !== "indisponibilite")) s.add(a.id);
    return s;
  }, [db, filtered]);

  const days = useMemo(() => {
    if (view === "jour") return [new Date(cursor)];
    const s = startOfWeek(cursor);
    return Array.from({ length: 7 }, (_, i) => new Date(s.getFullYear(), s.getMonth(), s.getDate() + i));
  }, [view, cursor]);

  const shift = (dir: number) => {
    const d = new Date(cursor);
    if (view === "jour") d.setDate(d.getDate() + dir);
    else if (view === "semaine") d.setDate(d.getDate() + dir * 7);
    else d.setMonth(d.getMonth() + dir);
    setCursor(d);
  };

  const openSlot = (iso: string) => {
    if (user && !["dg", "vet", "assistant", "accueil"].includes(baseRole(user.roleId))) {
      // Sans droit de prise de rendez-vous (ex. comptable) : un clic sur un créneau crée un événement personnel.
      if (iso && isInternal(user)) openEvent(undefined, iso);
      return;
    }
    setSelected(undefined);
    setDefaultStart(iso);
    apptModal.openModal();
  };
  const openExisting = (a: Appointment) => {
    setSelected(a);
    apptModal.openModal();
  };

  const range = useMemo(() => {
    if (view === "mois") {
      const s = startOfWeek(new Date(cursor.getFullYear(), cursor.getMonth(), 1));
      return [isoDay(s), isoDay(new Date(s.getFullYear(), s.getMonth(), s.getDate() + 41))] as const;
    }
    return [isoDay(days[0]), isoDay(days[days.length - 1])] as const;
  }, [view, cursor, days]);
  const worldDays = useMemo(() => (showDays ? worldDaysBetween(range[0], range[1], undefined, db.clinicDays ?? []) : []), [showDays, range, db.clinicDays]);
  const canReminders = !!user || can("patients", "read") || can("exploitations", "read");
  const reminders = useMemo(() => (showReminders && canReminders ? personalReminders(db, range[0], range[1], today,user?.id,can("patients","read"),can("exploitations","read")) : []), [showReminders, canReminders, db, range, today, can,user?.id]);

  const title = view === "jour" ? formatDateLong(cursor) : view === "semaine" ? `Semaine du ${formatDate(days[0])} au ${formatDate(days[6])}` : cursor.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
  const visibleUna = db.unavailabilities.filter((u) => seesClinicalAgenda(user) && (!filters.practitioner || u.userId === filters.practitioner) && (scope === "equipe" || u.userId === user?.id));
  const upcoming = events.filter(({ ev }) => ev.end.slice(0, 10) >= today && ev.start.slice(0, 10) <= addDays(today, 30));

  return (
    <div>
      <PageBreadcrumb
        pageTitle="Agenda"
        subtitle={`${establishment?.name} · créneau par défaut ${establishment?.slotMinutes} min`}
        actions={
          <>
          <Button size="sm" variant="outline" onClick={() => setAlertsOpen(true)}>Alertes</Button>
          {isInternal(user) && (
            <Button size="sm" variant="outline" onClick={() => openEvent(undefined, "")}>
              Mon événement
            </Button>
          )}
          <Can module="agenda" action="create">
            <Button size="sm" variant="outline" onClick={() => { setUna({ userId: "", start: isoLocal(), end: isoLocal(new Date(Date.now() + 3600000)), reason: "" }); unaModal.openModal(); }}>
              Indisponibilité
            </Button>
            <Button size="sm" startIcon={<PlusIcon />} onClick={() => openSlot("")}>
              Nouveau rendez-vous
            </Button>
          </Can>
          </>
        }
      />
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Quel agenda" className="grid grid-cols-2 gap-1 rounded-2xl border border-gray-200 bg-gray-50 p-1 dark:border-gray-800 dark:bg-gray-900">
          {([{ k: "equipe", label: "Agenda de l'équipe" }, { k: "moi", label: "Mon agenda" }] as const).map((x) => (
            <button key={x.k} role="tab" aria-selected={scope === x.k} onClick={() => setScope(x.k)} className={cn("cliva-press rounded-xl px-3 py-2 text-sm font-medium transition", scope === x.k ? "bg-white text-gray-900 shadow-theme-xs dark:bg-gray-800 dark:text-white" : "text-gray-600 hover:bg-white/60 dark:text-gray-400 dark:hover:bg-white/5")}>
              {x.label}
            </button>
          ))}
        </div>
        <p className="w-full text-theme-xs text-gray-500 md:w-auto md:min-w-0 md:flex-1">
          {scope === "moi" ? "Vos rendez-vous, vos missions, vos événements et ceux où vous êtes invité." : "Rendez-vous de toute l'équipe, événements partagés avec vous, et « Occupé » pour ce qui ne vous est pas partagé."}
          {" "}Pour tester, changez de profil de démonstration : chacun ne voit que ce qu&apos;on lui partage.
        </p>
      </div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Agenda" className="grid grid-cols-3 gap-1 rounded-2xl border border-gray-200 bg-gray-50 p-1 dark:border-gray-800 dark:bg-gray-900">
          {([
            { k: "all", label: "Agenda général", dot: "bg-gradient-to-r from-brand-500 to-orange-500" },
            { k: "compagnie", label: "Compagnie", dot: AGENDA_COLORS.compagnie.dot },
            { k: "rente", label: "Rente", dot: AGENDA_COLORS.rente.dot },
          ] as const).map((x) => (
            <button key={x.k} role="tab" aria-selected={cat === x.k} onClick={() => chooseCat(x.k)} className={cn("cliva-press flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition", cat === x.k ? "bg-white text-gray-900 shadow-theme-xs dark:bg-gray-800 dark:text-white" : "text-gray-600 hover:bg-white/60 dark:text-gray-400 dark:hover:bg-white/5")}>
              <span className={cn("size-2.5 rounded-full", x.dot)} />
              {x.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex cursor-pointer items-center gap-1.5 text-theme-xs text-gray-600 dark:text-gray-400">
            <input type="checkbox" checked={showDays} onChange={(e) => setShowDays(e.target.checked)} className="size-3.5 accent-theme-purple-500" />
            Journées mondiales et fêtes
          </label>
          <button type="button" onClick={() => setDaysOpen(true)} className="rounded-full border border-gray-200 px-3 py-1.5 text-theme-xs font-medium text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300">+ Journée ou événement</button>
          <button type="button" onClick={() => setExportOpen(true)} className="rounded-full border border-gray-200 px-3 py-1.5 text-theme-xs font-medium text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300">Exporter (Excel, PDF)</button>
          {canReminders && (
            <label className="flex cursor-pointer items-center gap-1.5 text-theme-xs text-gray-600 dark:text-gray-400">
              <input type="checkbox" checked={showReminders} onChange={(e) => setShowReminders(e.target.checked)} className="size-3.5 accent-pink-500" />
              Rappels et tâches personnelles
            </label>
          )}
          <details className="group relative">
            <summary className="cursor-pointer list-none rounded-full border border-gray-200 px-3 py-1.5 text-theme-xs font-medium text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5">Légende</summary>
            <div className="absolute end-0 z-20 mt-2 w-[min(32rem,90vw)] space-y-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-theme-lg dark:border-gray-800 dark:bg-gray-900">
              <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-theme-xs text-gray-600 dark:text-gray-400" aria-label="Légende">
          {(Object.keys(AGENDA_COLORS) as AgendaCat[]).map((k) => (
            <li key={k} className="flex items-center gap-1.5"><span className={cn("size-2.5 rounded-sm", AGENDA_COLORS[k].dot)} />{AGENDA_COLORS[k].label}</li>
          ))}
          <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm border border-theme-purple-300 bg-theme-purple-50" />Événement d&apos;agenda</li>
          <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-[repeating-linear-gradient(135deg,var(--color-gray-200)_0_2px,var(--color-gray-400)_2px_4px)]" />Occupé (non partagé)</li>
          <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm border border-dashed border-gray-400" />Absent</li>
          <li className="flex items-center gap-1.5 line-through">Annulé</li>

        </ul>
              <ul className="flex flex-wrap gap-x-3 gap-y-1.5 text-theme-xs text-gray-600 dark:text-gray-400" aria-label="Icônes des activités">
          {ACTIVITY_KINDS.map((k) => (
            <li key={k.key} className="flex items-center gap-1"><ActivityIcon kind={k.key} />{k.label}</li>
          ))}
        </ul>
            </div>
          </details>
        </div>
      </div>
      <Panel>
        <div className="flex flex-col gap-3 px-4 pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => shift(-1)} title="Précédent">
              <ChevronLeftIcon className="size-4 rtl:rotate-180" />
            </Button>
            <Button size="sm" variant="outline" onClick={() => setCursor(new Date())}>
              Aujourd&apos;hui
            </Button>
            <Button size="sm" variant="outline" onClick={() => shift(1)} title="Suivant">
              <ChevronLeftIcon className="size-4 rotate-180 rtl:rotate-0" />
            </Button>
            <span className="ms-2 text-sm font-medium text-gray-800 capitalize dark:text-white/90">{title}</span>
          </div>
          <Tabs tabs={[{ key: "jour", label: "Jour" }, { key: "semaine", label: "Semaine" }, { key: "mois", label: "Mois" }, { key: "liste", label: "Liste" }]} active={view} onChange={(k) => setView(k as View)} />
        </div>
        <div className="grid grid-cols-1 gap-2 px-4 pb-4 sm:grid-cols-2 lg:grid-cols-4">
          <SearchInput value={filters.q} onChange={(q) => setFilters({ ...filters, q })} placeholder="Patient, client, motif…" />
          <Select value={filters.practitioner} onChange={(practitioner) => setFilters({ ...filters, practitioner })} options={opts.staff} placeholder="Tous les intervenants" allowEmpty />
          <Select value={filters.est} onChange={(est) => setFilters({ ...filters, est })} options={opts.establishments} placeholder="Tous les établissements" allowEmpty />
          <Select value={filters.status} onChange={(status) => setFilters({ ...filters, status })} options={optionsOf("appointment")} placeholder="Tous les statuts" allowEmpty />
        </div>
        {conflictIds.size > 0 && <p className="mx-4 mb-3 rounded-lg bg-error-25 px-3 py-2 text-theme-xs text-error-700 dark:bg-error-500/10 dark:text-error-300">{conflictIds.size} rendez-vous en conflit de créneau (cerclés de rouge).</p>}

        {(view === "jour" || view === "semaine") && <AgendaGrid days={days} appointments={filtered} unavailabilities={visibleUna} conflictIds={conflictIds} onSlot={openSlot} onOpen={openExisting} missions={missions} worldDays={worldDays} events={events} onOpenEvent={(e) => openEvent(e)} reminders={reminders} onOpenReminder={setReminder} />}

        {view === "mois" && <MonthGrid cursor={cursor} appointments={filtered} missions={missions} worldDays={worldDays} reminders={reminders} eventCount={(k) => events.filter(({ ev }) => ev.start.slice(0, 10) === k).length} onDay={(d) => { setCursor(d); setView("jour"); }} />}

        {view === "liste" && (
          <DataTable
            rows={filtered.filter((a) => a.start.slice(0, 10) >= addDays(today, -30))}
            rowKey={(a) => a.id}
            onRowClick={openExisting}
            initialSort={{ key: "d", dir: "asc" }}
            rowClassName={(a) => (conflictIds.has(a.id) ? "bg-error-25 dark:bg-error-500/5" : "")}
            columns={[
              { key: "d", header: "Date", primary: true, sortValue: (a) => a.start, render: (a) => formatDateTime(a.start) },
              { key: "k", header: "Catégorie", render: (a) => <span className={cn("rounded-full px-1.5 py-0.5 text-[11px] font-medium", AGENDA_COLORS[apptCategory(db, a)].chip)}>{AGENDA_COLORS[apptCategory(db, a)].label}</span> },
              { key: "t", header: "Type", render: (a) => <span className="inline-flex items-center gap-1.5"><ActivityIcon kind={apptKind(a)} />{kindMeta(apptKind(a)).label}</span> },
              { key: "p", header: "Patient", render: (a) => <PatientLink id={a.patientId} /> },
              { key: "c", header: "Client", render: (a) => (a.clientId ? <ClientLink id={a.clientId} /> : <span>{apptWho(db, a)}</span>) },
              { key: "r", header: "Motif", render: (a) => a.reason },
              { key: "w", header: "Intervenant", render: (a) => userName(db, a.practitionerId) },
              { key: "s", header: "Statut", render: (a) => <StatusBadge kind="appointment" value={a.status} /> },
            ]}
          />
        )}
        {view === "liste" && canReminders && showReminders && (
          <div className="px-4 pt-4">
            <p className="mb-2 text-sm font-semibold text-gray-800 dark:text-white/90">Rappels des 30 prochains jours</p>
            <ul className="divide-y divide-gray-100 dark:divide-gray-800">
              {personalReminders(db, today, addDays(today, 30), today,user?.id,can("patients","read"),can("exploitations","read")).map((r) => (
                <li key={r.id}>
                  <button type="button" onClick={() => setReminder(r)} className="flex w-full flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2 text-start text-sm hover:bg-gray-50 dark:hover:bg-white/3">
                    <span className="w-24 shrink-0 tabular-nums text-gray-500">{formatDate(r.date)}</span>
                    <span className={cn("rounded-full px-2 py-0.5 text-[11px]", REMINDER_KINDS[r.kind].chip)}>{REMINDER_KINDS[r.kind].label}{r.late ? " · en retard" : ""}</span>
                    <span className="font-medium text-gray-800 dark:text-white/90">{r.title}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Panel>


      {upcoming.length > 0 && (
        <Panel className="mt-4" title={scope === "moi" ? "Mes événements (30 prochains jours)" : "Événements d'agenda (30 prochains jours)"}>
          <ul className="divide-y divide-gray-100 px-4 dark:divide-gray-800">
            {upcoming.map(({ ev, access }) => (
              <li key={ev.id}>
                <button onClick={() => openEvent(ev)} className="flex w-full flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2 text-start text-sm hover:bg-gray-50 dark:hover:bg-white/3">
                  <span className="w-32 shrink-0 text-theme-xs tabular-nums text-gray-500">{formatDateTime(ev.start)}</span>
                  {access === "occupe" ? (
                    <span className="min-w-0 flex-1 text-gray-500">Occupé — {userName(db, ev.ownerId)}</span>
                  ) : (
                    <>
                      <span className={cn("rounded-full border px-2 py-0.5 text-[11px]", EVENT_COLORS[ev.kind])}>{EVENT_KIND_LABEL[ev.kind]}</span>
                      <span className="min-w-0 flex-1 font-medium text-gray-800 dark:text-white/90">{ev.title}<span className="block text-[11px] font-normal text-gray-500">{userName(db, ev.ownerId)} · {describeVisibility(db, ev, roleLabel)}</span></span>
                    </>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      {visibleUna.length > 0 && (
        <Panel className="mt-4" title="Indisponibilités des intervenants">
          <ul className="divide-y divide-gray-100 px-4 dark:divide-gray-800">
            {visibleUna.map((u) => (
              <li key={u.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                <span>
                  <strong>{userName(db, u.userId)}</strong> — {formatDateTime(u.start)} → {formatDateTime(u.end)} · {u.reason}
                </span>
                <Can module="agenda" action="update">
                  <Button size="xs" variant="ghost" onClick={() => run(removeUnavailability, { id: u.id })} title="Supprimer">
                    <TrashBinIcon className="size-4" />
                  </Button>
                </Can>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <AgendaEventModal isOpen={evtModal.isOpen} onClose={evtModal.closeModal} event={evtSel ? (db.agendaEvents ?? []).find((x) => x.id === evtSel.id) : undefined} defaultStart={evtStart} />
      <AppModal isOpen={alertsOpen} onClose={() => setAlertsOpen(false)} title="Alertes de l'agenda">{alertsOpen && <AgendaAlertsCard onSaved={() => setAlertsOpen(false)} />}</AppModal>
      <ClinicDaysModal open={daysOpen} onClose={() => setDaysOpen(false)} />
      <AgendaExportModal open={exportOpen} onClose={() => setExportOpen(false)} />
      <AppointmentModal isOpen={apptModal.isOpen} onClose={apptModal.closeModal} appointment={selected ? db.appointments.find((a) => a.id === selected.id) : undefined} defaultStart={defaultStart} prefill={nouveau && !selected ? { clientId: qClient ?? undefined, patientId: qPatient ?? undefined, reason: qMotif ?? undefined } : undefined} />
      <AppModal
        isOpen={unaModal.isOpen}
        onClose={unaModal.closeModal}
        title="Indisponibilité d'un intervenant"
        footer={
          <>
            <Button size="sm" variant="outline" onClick={unaModal.closeModal}>
              Annuler
            </Button>
            <Button size="sm" onClick={() => run(addUnavailability, una).ok && unaModal.closeModal()}>
              Enregistrer
            </Button>
          </>
        }
      >
        <FormGrid>
          <SelectField label="Intervenant" required value={una.userId} onChange={(userId) => setUna({ ...una, userId })} options={opts.staff} />
          <TextField label="Motif" required value={una.reason} onChange={(reason) => setUna({ ...una, reason })} />
          <TextField label="Début" type="datetime-local" value={una.start} onChange={(start) => setUna({ ...una, start })} />
          <TextField label="Fin" type="datetime-local" value={una.end} onChange={(end) => setUna({ ...una, end })} />
        </FormGrid>
      </AppModal>
      <ReminderModal reminder={reminder} onClose={() => setReminder(null)} />
    </div>
  );
}

function MonthGrid({ cursor, appointments, missions, worldDays, reminders, onDay, eventCount }: { cursor: Date; appointments: Appointment[]; missions: import("@/lib/types").Mission[]; worldDays: WorldDay[]; reminders: AgendaReminder[]; onDay: (d: Date) => void; eventCount: (day: string) => number }) {
  const { db, today } = useDemo();
  const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  const start = startOfWeek(first);
  const cells = Array.from({ length: 42 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  return (
    <div className="px-2 sm:px-4">
      <div className="grid grid-cols-7 text-center text-theme-xs font-medium text-gray-500">
        {["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"].map((d) => (
          <div key={d} className="py-2">
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-px overflow-hidden rounded-xl border border-gray-200 bg-gray-200 dark:border-gray-800 dark:bg-gray-800">
        {cells.map((d) => {
          const key = isoDay(d);
          const list = appointments.filter((a) => a.start.slice(0, 10) === key && a.status !== "annule");
          const counts: Record<AgendaCat, number> = { compagnie: 0, rente: 0, urgence: 0 };
          for (const a of list) counts[apptCategory(db, a)] += 1;
          for (const m of missionsOn(missions, key)) counts[missionCategory(m)] += 1;
          return (
            <button key={key} onClick={() => onDay(d)} className={cn("min-h-16 bg-white p-1.5 text-start align-top transition hover:bg-brand-25 sm:min-h-24 dark:bg-gray-900 dark:hover:bg-white/5", d.getMonth() !== cursor.getMonth() && "opacity-40")}>
              <span className={cn("inline-flex size-6 items-center justify-center rounded-full text-theme-xs", key === today ? "bg-brand-500 text-white" : "text-gray-700 dark:text-gray-300")}>{d.getDate()}</span>
              <span className="mt-1 flex flex-col gap-0.5">
                {worldDaysOn(worldDays, key).map((w) => (
                  <span key={w.id} title={w.title} className={cn("flex items-center gap-1 truncate rounded-md px-1 py-0.5 text-[10px]", WORLD_DAY_CATS[w.cat].chip)}>
                    <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", WORLD_DAY_CATS[w.cat].dot)} />
                    <span className="hidden truncate sm:inline">{w.title}</span>
                  </span>
                ))}
                {(Object.keys(REMINDER_KINDS) as (keyof typeof REMINDER_KINDS)[]).map((k) => {
                  const n = remindersOn(reminders, key).filter((r) => r.kind === k).length;
                  return n ? (
                    <span key={k} title={remindersOn(reminders, key).filter((r) => r.kind === k).map((r) => r.title).join(", ")} className={cn("flex items-center gap-1 truncate rounded-md px-1 py-0.5 text-[10px]", REMINDER_KINDS[k].chip)}>
                      <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", REMINDER_KINDS[k].dot)} />
                      {n}<span className="hidden truncate sm:inline"> {k === "anniversaire" ? "anniv." : k === "prophylaxie" ? "prophylaxie" : k === "tache" ? "tâche(s)" : k === "troupeau" ? "suivi" : "vaccin(s)"}</span>
                    </span>
                  ) : null;
                })}
                {(Object.keys(counts) as AgendaCat[]).filter((k) => counts[k]).map((k) => (
                  <span key={k} className={cn("flex items-center gap-1 rounded-md px-1 py-0.5 text-[10px] font-medium sm:text-theme-xs", AGENDA_COLORS[k].chip)}>
                    <span className={cn("size-1.5 rounded-full", AGENDA_COLORS[k].dot)} />
                    {counts[k]}<span className="hidden sm:inline"> {k === "compagnie" ? "compagnie" : k === "rente" ? "rente" : "urgence"}</span>
                  </span>
                ))}
                {eventCount(key) > 0 && (
                  <span className="flex items-center gap-1 rounded-md bg-theme-purple-50 px-1 py-0.5 text-[10px] font-medium text-theme-purple-700 sm:text-theme-xs dark:bg-theme-purple-500/15 dark:text-theme-purple-300">
                    <span className="size-1.5 rounded-full bg-theme-purple-500" />
                    {eventCount(key)}<span className="hidden sm:inline"> agenda</span>
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
