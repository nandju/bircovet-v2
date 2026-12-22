"use client";
import {RemovalGate} from "@/components/approvals/RemovalTools";

/**
 * Registre des comptes rendus : chaque collaborateur range ici ses comptes rendus — écrits dans Cliva ou
 * gardés dans un Google Doc / Drive (on colle le lien). Types : interne, externe, mission, réunion, visite, formation.
 * Les comptes rendus déjà écrits ailleurs dans Cliva (réunions d'équipe, missions, visites d'élevage) y figurent aussi,
 * pour tout retrouver par sujet au même endroit.
 */
import ComponentCard from "@/components/common/ComponentCard";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import EmptyState from "@/components/common/EmptyState";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { FormGrid, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { Modal } from "@/components/ui/modal";
import { useDemo } from "@/context/DemoStoreContext";
import { useOptions } from "@/hooks/useOptions";
import { Link } from "@/i18n/navigation";
import { canOpenPath } from "@/layout/navigation";
import { formatDate, normalize } from "@/lib/format";
import { linkKind } from "@/lib/protocols";
import { deleteWrittenReport, saveWrittenReport, type WrittenReportInput } from "@/lib/services/crmService";
import type { WrittenReport, WrittenReportType } from "@/lib/types";
import { cn } from "@/utils";
import { useMemo, useState } from "react";

export const REPORT_TYPES: Record<WrittenReportType, string> = {
  interne: "Interne (équipe)",
  externe: "Externe (partenaire, client, administration)",
  mission: "Mission",
  reunion: "Réunion",
  visite: "Visite (élevage, client)",
  formation: "Formation",
  autre: "Autre",
};

interface Row {
  key: string;
  type: WrittenReportType;
  title: string;
  date: string;
  authorId?: string;
  participants: string;
  excerpt: string;
  url?: string;
  href?: string;
  tags: string[];
  source: "registre" | "reunion" | "mission" | "visite";
  report?: WrittenReport;
}

const EMPTY = (authorId: string, today: string): WrittenReportInput => ({ type: "interne", title: "", date: today, participants: "", body: "", url: "", decisions: "", tags: [], authorId });

function ReportRemoval({row:r,remove}:{row:Row;remove:()=>void}){
 const {db,user}=useDemo();
 if(r.report)return <RemovalGate kind="rapport" id={r.report.id}>{(r.report.authorId===user?.id||user?.roleId==="dg")&&<Button size="xs" variant="ghost" onClick={remove}>Retirer</Button>}</RemovalGate>;
 if(r.source==="mission")return <RemovalGate kind="rapportMission" id={r.key.slice(3)}/>;
 if(r.source==="reunion")return <RemovalGate kind="reunion" id={r.key.slice(2)}/>;
 const id=r.key.slice(2),farm=db.farms.find(x=>x.visits?.some(v=>v.id===id));
 return farm?<RemovalGate kind="rapportVisite" id={JSON.stringify([farm.id,id])}/>:null;
}
export default function WrittenReportsPage() {
  const { db, run, user, today, can } = useDemo();
  const opts = useOptions();
  const [q, setQ] = useState("");
  const [type, setType] = useState<"" | WrittenReportType>("");
  const [mine, setMine] = useState(false);
  const [edit, setEdit] = useState<WrittenReportInput | null>(null);
  const [del, setDel] = useState<WrittenReport | null>(null);
  const [open, setOpen] = useState<Row | null>(null);
  const canWrite = can("documents", "create") || can("relation", "create") || can("exploitations", "create");

  const rows = useMemo<Row[]>(() => {
    const out: Row[] = (db.writtenReports ?? []).map((r) => ({ key: r.id, type: r.type, title: r.title, date: r.date, authorId: r.authorId, participants: r.participants, excerpt: [r.body, r.decisions].filter(Boolean).join(" · "), url: r.url, tags: r.tags, source: "registre", report: r }));
    // Comptes rendus écrits ailleurs dans Cliva : seulement ceux des modules que ce profil consulte.
    if (can("dashboard")) for (const m of db.meetings ?? []) if (m.report?.trim()) out.push({ key: `m-${m.id}`, type: "reunion", title: m.title, date: m.date, participants: m.attendeeIds.map((id) => db.users.find((u) => u.id === id)?.name ?? "").filter(Boolean).join(", "), excerpt: m.report, href: "/equipe", tags: ["équipe"], source: "reunion" });
    if (can("missions")) for (const m of db.missions ?? []) if (m.report?.trim()) out.push({ key: `mi-${m.id}`, type: "mission", title: m.objective, date: m.date, authorId: m.reportById ?? m.leaderId, participants: [m.leaderId, ...m.teamIds].map((id) => db.users.find((u) => u.id === id)?.name ?? "").filter(Boolean).join(", "), excerpt: m.report, href: `/missions/${m.id}`, tags: [m.location].filter(Boolean), source: "mission" });
    if (can("exploitations")) for (const f of db.farms ?? []) for (const v of f.visits ?? []) if (v.report?.trim()) out.push({ key: `v-${v.id}`, type: "visite", title: `${f.name} — ${v.purpose}`, date: v.date, authorId: v.vetId, participants: db.users.find((u) => u.id === v.vetId)?.name ?? "", excerpt: v.report, href: `/exploitations/${f.id}`, tags: [f.location].filter(Boolean), source: "visite" });
    return out.sort((a, b) => b.date.localeCompare(a.date));
  }, [db, can]);
  const shown = useMemo(() => {
    const t = normalize(q);
    return rows.filter((r) => (!type || r.type === type) && (!mine || r.authorId === user?.id) && (!t || normalize(`${r.title} ${r.excerpt} ${r.participants} ${r.tags.join(" ")}`).includes(t)));
  }, [rows, q, type, mine, user?.id]);
  const tagCloud = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of rows) for (const t of r.tags) m.set(t, (m.get(t) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12);
  }, [rows]);
  const author = (id?: string) => (id ? db.users.find((u) => u.id === id)?.name ?? "" : "");

  return (
    <div className="space-y-4 md:space-y-6">
      <PageBreadcrumb pageTitle="Comptes rendus" subtitle="Réunions, missions, visites, rendez-vous extérieurs : écrits ici ou rangés sur votre Drive" actions={canWrite && user && <Button size="sm" onClick={() => setEdit(EMPTY(user.id, today))}>Nouveau compte rendu</Button>} />
      <div className="flex flex-wrap items-end gap-2">
        <TextField label="Rechercher un sujet" value={q} onChange={setQ} placeholder="Ex. vaccination, fournisseur, ferme Koné…" className="min-w-56 flex-1" />
        <SelectField label="Type" value={type} onChange={(x) => setType(x as WrittenReportType | "")} options={Object.entries(REPORT_TYPES).map(([value, label]) => ({ value, label }))} allowEmpty placeholder="Tous" className="min-w-48" />
        <button type="button" aria-pressed={mine} onClick={() => setMine(!mine)} className={cn("h-11 rounded-lg border px-3 text-sm font-medium", mine ? "border-brand-500 bg-brand-500 text-white" : "border-gray-200 text-gray-700 dark:border-gray-700 dark:text-gray-300")}>Mes comptes rendus</button>
      </div>
      {tagCloud.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {tagCloud.map(([t, n]) => <button key={t} type="button" onClick={() => setQ(t)} className="rounded-full bg-gray-100 px-2.5 py-1 text-theme-xs text-gray-700 hover:bg-gray-200 dark:bg-white/5 dark:text-gray-300">{t} ({n})</button>)}
        </div>
      )}
      {shown.length === 0 ? (
        <EmptyState title="Aucun compte rendu" description={rows.length ? "Aucun ne correspond à la recherche." : "Ajoutez le compte rendu d'une réunion, d'une visite ou d'un rendez-vous : écrivez-le ici ou collez le lien du Google Doc."} />
      ) : (
        <ComponentCard title={`${shown.length} compte${shown.length > 1 ? "s" : ""} rendu${shown.length > 1 ? "s" : ""}`}>
          <ul className="divide-y divide-gray-100 dark:divide-gray-800">
            {shown.map((r) => (
              <li key={r.key} className="flex flex-wrap items-start justify-between gap-2 py-3">
                <button type="button" onClick={() => setOpen(r)} className="min-w-0 flex-1 basis-64 text-start">
                  <span className="block font-medium text-gray-900 hover:underline dark:text-white">{r.title}</span>
                  <span className="block text-theme-xs text-gray-500">
                    {formatDate(r.date)} · {REPORT_TYPES[r.type].split(" (")[0]}{author(r.authorId) ? ` · ${author(r.authorId)}` : ""}{r.url ? ` · ${linkKind(r.url).label}` : ""}{r.source !== "registre" ? " · depuis " + { reunion: "l'équipe", mission: "les missions", visite: "l'exploitation" }[r.source] : ""}
                  </span>
                  {r.excerpt && <span className="mt-0.5 line-clamp-2 block text-theme-sm text-gray-600 dark:text-gray-400">{r.excerpt}</span>}
                  {r.tags.length > 0 && <span className="mt-1 flex flex-wrap gap-1">{r.tags.map((t) => <span key={t} className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">{t}</span>)}</span>}
                </button>
                <div className="flex flex-wrap gap-1.5">
                  {r.url && <a href={r.url} target="_blank" rel="noreferrer" className="rounded-lg border border-gray-200 px-3 py-1.5 text-theme-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300">Ouvrir le document</a>}
                  {r.href && canOpenPath(can, r.href) && <Link href={r.href} className="rounded-lg border border-gray-200 px-3 py-1.5 text-theme-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300">Voir</Link>}
                  <ReportRemoval row={r} remove={()=>setDel(r.report!)}/>
                  {r.report && (r.report.authorId === user?.id || user?.roleId === "dg") && (
                    <>
                      <Button size="xs" variant="ghost" onClick={() => setEdit({ ...r.report!, tags: r.report!.tags })}>Modifier</Button>

                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </ComponentCard>
      )}

      {open && (
        <Modal isOpen onClose={() => setOpen(null)} className="max-w-2xl p-6">
          <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">{open.title}</h3>
          <p className="mt-1 text-theme-xs text-gray-500">{formatDate(open.date)} · {REPORT_TYPES[open.type]}{author(open.authorId) ? ` · rédigé par ${author(open.authorId)}` : ""}</p>
          {open.participants && <p className="mt-2 text-sm text-gray-700 dark:text-gray-300"><strong>Participants :</strong> {open.participants}</p>}
          {(open.report?.body || (!open.report && open.excerpt)) && <p className="mt-3 whitespace-pre-wrap text-sm text-gray-700 dark:text-gray-300">{open.report?.body ?? open.excerpt}</p>}
          {open.report?.decisions && <div className="mt-3 rounded-xl bg-brand-25 p-3 text-sm dark:bg-brand-500/10"><p className="font-medium text-brand-800 dark:text-brand-300">Décisions et suites</p><p className="whitespace-pre-wrap text-gray-700 dark:text-gray-300">{open.report.decisions}</p></div>}
          <div className="mt-5 flex justify-end gap-2">
            {open.url && <a href={open.url} target="_blank" rel="noreferrer" className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white">Ouvrir le document</a>}
            <Button size="sm" variant="outline" onClick={() => setOpen(null)}>Fermer</Button>
          </div>
        </Modal>
      )}

      {edit && (
        <Modal isOpen onClose={() => setEdit(null)} className="max-w-2xl p-6">
          <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">{edit.id ? "Modifier le compte rendu" : "Nouveau compte rendu"}</h3>
          <div className="mt-4 space-y-3">
            <FormGrid>
              <TextField label="Sujet" required value={edit.title} onChange={(title) => setEdit({ ...edit, title })} placeholder="Ex. Rencontre avec le fournisseur d'aliments" className="sm:col-span-2" />
              <SelectField label="Type" value={edit.type} onChange={(x) => setEdit({ ...edit, type: x as WrittenReportType })} options={Object.entries(REPORT_TYPES).map(([value, label]) => ({ value, label }))} />
              <TextField label="Date" type="date" required value={edit.date} onChange={(date) => setEdit({ ...edit, date })} />
              {user?.roleId === "dg" && <SelectField label="Rédigé par" value={edit.authorId ?? user.id} onChange={(authorId) => setEdit({ ...edit, authorId })} options={opts.users} />}
              <TextField label="Participants" value={edit.participants} onChange={(participants) => setEdit({ ...edit, participants })} placeholder="Noms, structures" className="sm:col-span-2" />
            </FormGrid>
            <TextField label="Lien du document (facultatif)" value={edit.url ?? ""} onChange={(url) => setEdit({ ...edit, url })} placeholder="https://docs.google.com/…" hint="Compte rendu écrit dans Google Docs ou rangé sur le Drive : collez le lien ici." />
            <TextAreaField label="Compte rendu (ou résumé si le document est sur le Drive)" value={edit.body ?? ""} onChange={(body) => setEdit({ ...edit, body })} rows={6} />
            <TextAreaField label="Décisions et suites à donner" value={edit.decisions ?? ""} onChange={(decisions) => setEdit({ ...edit, decisions })} rows={3} />
            <FormGrid>
              <TextField label="Mots-clés (séparés par des virgules)" value={edit.tags.join(", ")} onChange={(x) => setEdit({ ...edit, tags: x.split(",") })} placeholder="fournisseur, aliment, prix" />
              <SelectField label="Client concerné (facultatif)" value={edit.clientId ?? ""} onChange={(clientId) => setEdit({ ...edit, clientId })} options={opts.clients} allowEmpty placeholder="Aucun" />
            </FormGrid>
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <Button size="sm" variant="outline" onClick={() => setEdit(null)}>Annuler</Button>
            <Button size="sm" onClick={() => { if (run(saveWrittenReport, edit).ok) setEdit(null); }}>Enregistrer</Button>
          </div>
        </Modal>
      )}
      <ConfirmDialog isOpen={!!del} onClose={() => setDel(null)} tone="danger" title="Retirer ce compte rendu ?" confirmLabel="Retirer" message={`« ${del?.title ?? ""} » sera retiré du registre. Un document rangé sur le Drive y reste.`} onConfirm={() => (del ? run(deleteWrittenReport, { id: del.id }).ok : false)} />
    </div>
  );
}
