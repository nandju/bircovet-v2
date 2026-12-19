"use client";

import AppModal from "@/components/common/AppModal";
import { FormGrid, TextField } from "@/components/form/Field";
import PrintSheet from "@/components/print/PrintSheet";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { agendaReminders, REMINDER_KINDS } from "@/lib/agendaReminders";
import { visibleEvents } from "@/lib/agendaEvents";
import { apptWho, patientName, userName } from "@/lib/calc";
import { addDays, formatDate } from "@/lib/format";
import { CLINIC_DAY_KINDS, WORLD_DAY_CATS, worldDaysBetween } from "@/lib/worldDays";
import { exportCsv } from "@/utils/export";
import { cn } from "@/utils";
import { useMemo, useState } from "react";

type Kind = "rdv" | "evenements" | "journees" | "journees_clinique" | "rappels" | "missions" | "maladies";
const KINDS: { k: Kind; label: string }[] = [
  { k: "rdv", label: "Rendez-vous" },
  { k: "evenements", label: "Événements de l'équipe" },
  { k: "journees", label: "Journées mondiales et fêtes" },
  { k: "journees_clinique", label: "Journées ajoutées par la clinique" },
  { k: "rappels", label: "Rappels (anniversaires, prophylaxie, vaccins, troupeaux)" },
  { k: "missions", label: "Missions et visites" },
  { k: "maladies", label: "Maladies diagnostiquées ou suspectées" },
];
interface Row { date: string; end?: string; type: string; title: string; detail: string; who: string }

/** Export de l'agenda : on choisit la période et ce qu'on veut (rendez-vous, journées, maladies…), en Excel (CSV) ou en PDF. */
export default function AgendaExportModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { db, user, today, can } = useDemo();
  const [from, setFrom] = useState(today.slice(0, 8) + "01");
  const [to, setTo] = useState(addDays(today, 30));
  const [kinds, setKinds] = useState<Set<Kind>>(new Set(["rdv", "evenements", "journees", "journees_clinique"]));
  const [pdf, setPdf] = useState(false);
  const toggle = (k: Kind) => setKinds((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const rows = useMemo<Row[]>(() => {
    const out: Row[] = [];
    const inR = (d?: string) => !!d && d.slice(0, 10) >= from && d.slice(0, 10) <= to;
    if (kinds.has("rdv")) for (const a of db.appointments.filter((x) => inR(x.start) && x.status !== "annule")) out.push({ date: a.start, type: "Rendez-vous", title: a.reason, detail: [a.patientId ? patientName(db, a.patientId) : "", a.home ? "à domicile" : ""].filter(Boolean).join(" · "), who: `${apptWho(db, a)} · ${userName(db, a.practitionerId)}` });
    if (kinds.has("evenements")) for (const { ev, access } of visibleEvents(db, user, "equipe").filter(({ ev }) => inR(ev.start))) out.push({ date: ev.start, end: ev.end, type: "Événement", title: access === "occupe" ? "Occupé" : ev.title, detail: access === "occupe" ? "" : [ev.location, ev.notes].filter(Boolean).join(" · "), who: userName(db, ev.ownerId) });
    if (kinds.has("journees") || kinds.has("journees_clinique")) {
      for (const w of worldDaysBetween(from, to, undefined, kinds.has("journees_clinique") ? db.clinicDays ?? [] : [])) {
        if (w.own ? !kinds.has("journees_clinique") : !kinds.has("journees")) continue;
        out.push({ date: w.date, end: w.end !== w.date ? w.end : undefined, type: w.own ? CLINIC_DAY_KINDS[w.kind ?? "evenement"] : "Journée mondiale ou fête", title: w.title, detail: `${WORLD_DAY_CATS[w.cat].label}${w.idea ? ` · ${w.idea}` : ""}`, who: "" });
      }
    }
    if (kinds.has("rappels")) for (const r of agendaReminders(db, from, to, today)) if(r.kind!=="troupeau"||can("exploitations","read")) out.push({ date: r.date, type: REMINDER_KINDS[r.kind].label, title: r.title, detail: r.detail, who: "" });
    if (kinds.has("missions")) for (const m of db.missions.filter((x) => inR(x.date) || inR(x.endDate))) out.push({ date: m.date, end: m.endDate, type: "Mission", title: m.objective, detail: m.code, who: userName(db, m.leaderId) });
    if (kinds.has("maladies")) for (const c of db.consultations.filter((x) => !x.legacy && inR(x.date) && (x.diagnosis?.trim() || x.hypotheses?.trim()))) {
      const p = db.patients.find((x) => x.id === c.patientId);
      out.push({ date: c.date, type: c.diagnosis?.trim() ? "Maladie diagnostiquée" : "Maladie suspectée", title: (c.diagnosis?.trim() || c.hypotheses).slice(0, 120), detail: `${p?.species ?? ""}${p?.breed ? `, ${p.breed}` : ""} · ${c.code}`, who: userName(db, c.vetId) });
    }
    return out.sort((a, b) => a.date.localeCompare(b.date));
  }, [db, user, from, to, kinds, today, can]);
  const fmt = (d: string) => (d.length > 10 ? `${formatDate(d.slice(0, 10))} ${d.slice(11, 16)}` : formatDate(d));
  const csv = () => exportCsv(`agenda-${from}-au-${to}`, ["Date", "Fin", "Type", "Intitulé", "Détail", "Personne"], rows.map((r) => [fmt(r.date), r.end ? fmt(r.end) : "", r.type, r.title, r.detail, r.who]));
  return (
    <>
      <AppModal isOpen={open} onClose={onClose} size="lg" title="Exporter l'agenda" description="Choisissez la période et ce que vous voulez exporter, puis Excel (fichier CSV) ou PDF"
        footer={<><Button size="sm" variant="outline" onClick={onClose}>Fermer</Button><Button size="sm" variant="outline" onClick={csv} disabled={!rows.length}>Excel (CSV)</Button><Button size="sm" variant="accent" onClick={() => setPdf(true)} disabled={!rows.length}>PDF</Button></>}>
        <div className="space-y-3" data-testid="agenda-export">
          <FormGrid>
            <TextField label="Du" type="date" value={from} onChange={setFrom} />
            <TextField label="Au" type="date" value={to} onChange={setTo} />
          </FormGrid>
          <div className="flex flex-wrap gap-1.5">
            {KINDS.map((x) => <button key={x.k} type="button" aria-pressed={kinds.has(x.k)} onClick={() => toggle(x.k)} className={cn("rounded-full border px-3 py-1 text-xs", kinds.has(x.k) ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300" : "border-gray-300 text-gray-600")}>{x.label}</button>)}
          </div>
          <p className="text-theme-sm text-gray-600">{rows.length} ligne(s) à exporter.</p>
        </div>
      </AppModal>
      <PrintSheet open={pdf} onClose={() => setPdf(false)} title="Agenda" filters={[`Du ${formatDate(from)} au ${formatDate(to)}`, KINDS.filter((x) => kinds.has(x.k)).map((x) => x.label).join(", ")]} rows={rows} rowKey={(r) => `${r.date}-${r.type}-${r.title}`}
        columns={[{ header: "Date", render: (r) => `${fmt(r.date)}${r.end ? ` → ${fmt(r.end)}` : ""}` }, { header: "Type", render: (r) => r.type }, { header: "Intitulé", render: (r) => r.title }, { header: "Détail", render: (r) => r.detail }, { header: "Personne", render: (r) => r.who }]} />
    </>
  );
}
