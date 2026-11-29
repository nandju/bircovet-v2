"use client";

import { useDemo } from "@/context/DemoStoreContext";
import { userName } from "@/lib/calc";
import { addDays, formatDate } from "@/lib/format";
import { deptOf, FREQ_LABEL } from "@/lib/organisation";
import { LEAVE_META } from "@/lib/staff";
import type { DemoDB, OrgPosition } from "@/lib/types";
import { cn } from "@/utils";

export const DeptChip = ({ dept, className }: { dept: string; className?: string }) => <span className={cn("inline-block rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap", deptOf(dept).chip, className)}>{dept}</span>;

/** Absence en cours ou prochaine (60 jours) d'un membre, pour l'afficher sur l'organigramme. */
export function presenceOf(db: DemoDB, userId: string, today: string): { now?: string; next?: string } {
  const ls = (db.leaves ?? []).filter((l) => l.userId === userId && l.status === "approuvee" && l.end >= today).sort((a, b) => a.start.localeCompare(b.start));
  const cur = ls.find((l) => l.start <= today);
  const limit = addDays(today, 60);
  const nxt = ls.find((l) => l.start > today && l.start <= limit);
  return {
    now: cur ? `${LEAVE_META[cur.kind].label} jusqu'au ${formatDate(cur.end)}` : undefined,
    next: nxt ? `${LEAVE_META[nxt.kind].label} du ${formatDate(nxt.start)} au ${formatDate(nxt.end)}` : undefined,
  };
}

export function Holders({ p, compact }: { p: OrgPosition; compact?: boolean }) {
  const { db, today } = useDemo();
  if (!p.holderIds.length) return <p className="text-theme-xs italic text-gray-400">Poste à pourvoir</p>;
  return (
    <ul className="space-y-0.5">
      {p.holderIds.map((u) => {
        const pr = presenceOf(db, u, today);
        return (
          <li key={u} className="text-theme-xs">
            <span className="font-medium text-gray-700 dark:text-gray-300">{userName(db, u)}</span>
            {pr.now && <span className="ms-1 rounded bg-warning-50 px-1 text-[10px] font-medium text-warning-700 dark:bg-warning-500/15 dark:text-warning-400">absent</span>}
            {!compact && pr.now && <span className="block text-[11px] text-warning-700 dark:text-warning-400">{pr.now}</span>}
            {!compact && !pr.now && pr.next && <span className="block text-[11px] text-gray-500">{pr.next}</span>}
          </li>
        );
      })}
    </ul>
  );
}

const H = ({ children, paper }: { children: React.ReactNode; paper?: boolean }) => <h4 className={cn("mt-3 font-semibold", paper ? "text-[12px]" : "text-sm text-gray-800 dark:text-white/90")}>{children}</h4>;

/** Fiche de poste complète, à l'écran ou sur papier. */
export function PositionSheet({ p, paper }: { p: OrgPosition; paper?: boolean }) {
  const { db } = useDemo();
  const parent = p.parentId ? db.orgPositions?.find((x) => x.id === p.parentId) : undefined;
  const backup = p.backupId ? db.orgPositions?.find((x) => x.id === p.backupId) : undefined;
  const subs = (db.orgPositions ?? []).filter((x) => x.parentId === p.id);
  const txt = paper ? "" : "text-gray-700 dark:text-gray-300";
  const byFreq = (["quotidien", "hebdomadaire", "mensuel", "ponctuel"] as const).map((f) => ({ f, items: p.tasks.filter((t) => t.frequency === f) })).filter((x) => x.items.length);
  return (
    <div className={cn(paper ? "text-[11px] leading-snug" : "text-sm", txt)}>
      <dl className={cn("grid gap-x-4 gap-y-1", paper ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-2")}>
        <div><dt className="text-[11px] text-gray-500">Service</dt><dd>{p.department}</dd></div>
        <div><dt className="text-[11px] text-gray-500">Titulaire(s)</dt><dd>{p.holderIds.map((u) => userName(db, u)).join(", ") || "À pourvoir"}</dd></div>
        <div><dt className="text-[11px] text-gray-500">Rattaché à</dt><dd>{parent?.title ?? "—"}</dd></div>
        <div><dt className="text-[11px] text-gray-500">Remplaçant pendant les congés</dt><dd>{backup ? `${backup.title}${backup.holderIds.length ? ` (${backup.holderIds.map((u) => userName(db, u)).join(", ")})` : ""}` : "Non désigné"}</dd></div>
        {subs.length > 0 && <div className="col-span-full"><dt className="text-[11px] text-gray-500">Encadre</dt><dd>{subs.map((x) => x.title).join(", ")}</dd></div>}
      </dl>
      {p.mission && <><H paper={paper}>Mission</H><p>{p.mission}</p></>}
      {byFreq.length > 0 && (
        <>
          <H paper={paper}>Tâches</H>
          {byFreq.map(({ f, items }) => (
            <div key={f} className="mt-1">
              <p className="text-[11px] font-medium uppercase tracking-wide text-gray-500">{FREQ_LABEL[f]}</p>
              <ul className="ms-4 list-disc">{items.map((t) => <li key={t.id}>{t.text}</li>)}</ul>
            </div>
          ))}
        </>
      )}
      {p.responsibilities.length > 0 && <><H paper={paper}>Responsabilités</H><ul className="ms-4 list-disc">{p.responsibilities.map((x) => <li key={x}>{x}</li>)}</ul></>}
      {p.skills.length > 0 && <><H paper={paper}>Compétences attendues</H><p>{p.skills.join(" · ")}</p></>}
      {p.interactions.length > 0 && (
        <>
          <H paper={paper}>Interactions</H>
          <table className="mt-1 w-full border-collapse">
            <thead><tr className="text-start text-[11px] text-gray-500"><th className="py-1 pe-2 text-start font-medium">Avec</th><th className="py-1 pe-2 text-start font-medium">Pour</th><th className="py-1 text-start font-medium">Fréquence</th></tr></thead>
            <tbody>
              {p.interactions.map((i) => (
                <tr key={i.id} className="border-t border-gray-100 align-top dark:border-gray-800">
                  <td className="py-1 pe-2">{i.kind === "interne" ? db.orgPositions?.find((x) => x.id === i.withPositionId)?.title : <span>{i.partner} <span className="text-[10px] text-gray-500">(externe)</span></span>}</td>
                  <td className="py-1 pe-2">{i.subject}</td>
                  <td className="py-1">{i.frequency ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      {p.leaveRule && <><H paper={paper}>Règle de congés</H><p>{p.leaveRule}</p></>}
    </div>
  );
}
