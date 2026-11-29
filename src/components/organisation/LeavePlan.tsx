"use client";

import { useDemo } from "@/context/DemoStoreContext";
import { formatDate } from "@/lib/format";
import { leaveConflicts, leavesInYear, positionsOf } from "@/lib/organisation";
import { LEAVE_META, leaveBalance, leaveDays } from "@/lib/staff";
import type { LeaveRequest } from "@/lib/types";
import { cn } from "@/utils";

const MONTHS = ["Janv.", "Févr.", "Mars", "Avr.", "Mai", "Juin", "Juil.", "Août", "Sept.", "Oct.", "Nov.", "Déc."];

const dayOfYear = (iso: string, year: number) => (new Date(`${iso}T00:00:00`).getTime() - new Date(`${year}-01-01T00:00:00`).getTime()) / 86400000;
const daysIn = (year: number) => (year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 366 : 365);

function Track({ leaves, year, paper, conflictDays }: { leaves: LeaveRequest[]; year: number; paper?: boolean; conflictDays: string[] }) {
  const { today } = useDemo();
  const total = daysIn(year);
  const pct = (iso: string) => Math.max(0, Math.min(100, (dayOfYear(iso, year) / total) * 100));
  return (
    <div className={cn("relative h-7 overflow-hidden rounded-md", paper ? "h-4 border border-gray-300" : "bg-gray-50 dark:bg-white/3")}>
      {MONTHS.map((_, m) => m > 0 && <span key={m} className={cn("absolute inset-y-0 w-px", paper ? "bg-gray-300" : "bg-gray-200 dark:bg-gray-700")} style={{ left: `${pct(`${year}-${String(m + 1).padStart(2, "0")}-01`)}%` }} />)}
      {!paper && today.startsWith(String(year)) && <span className="absolute inset-y-0 w-0.5 bg-error-500" style={{ left: `${pct(today)}%` }} title="Aujourd'hui" />}
      {leaves.map((l) => {
        const a = pct(l.start < `${year}-01-01` ? `${year}-01-01` : l.start);
        const b = pct(l.end > `${year}-12-31` ? `${year}-12-31` : l.end) + 100 / total;
        return (
          <span
            key={l.id}
            title={`${LEAVE_META[l.kind].label} : ${formatDate(l.start)} → ${formatDate(l.end)}${l.status === "en_attente" ? " (en attente)" : ""}`}
            className={cn("absolute top-1 bottom-1 min-w-[3px] rounded", LEAVE_META[l.kind].dot, l.status === "en_attente" && "opacity-45 ring-1 ring-gray-700 ring-inset", paper && "top-0.5 bottom-0.5")}
            style={{ left: `${a}%`, width: `${Math.max(0.3, b - a)}%` }}
          />
        );
      })}
      {conflictDays.map((d) => <span key={d} className="absolute -top-0.5 size-2 -translate-x-1/2 rounded-full bg-error-500 ring-2 ring-white" style={{ left: `${pct(d)}%` }} title={`Conflit le ${formatDate(d)}`} />)}
    </div>
  );
}

/** Planning annuel des congés, poste par poste, avec les conflits de remplacement. */
export default function LeavePlan({ year, paper }: { year: number; paper?: boolean }) {
  const { db } = useDemo();
  const y = String(year);
  const conflicts = leaveConflicts(db, `${y}-01-01`, `${y}-12-31`);
  const positions = positionsOf(db);
  const placed = new Set(positions.flatMap((p) => p.holderIds));
  const loose = db.users.filter((u) => u.active && !placed.has(u.id) && !["editeur", "confrere"].includes(u.roleId));
  const rows: { key: string; label: string; sub: string; userId: string; positionId?: string }[] = [
    ...positions.flatMap((p) => p.holderIds.map((u) => ({ key: `${p.id}-${u}`, label: db.users.find((x) => x.id === u)?.name ?? u, sub: p.title, userId: u, positionId: p.id }))),
    ...loose.map((u) => ({ key: u.id, label: u.name, sub: "Sans poste dans l'organigramme", userId: u.id })),
  ];
  const lw = paper ? "w-40" : "w-56";
  return (
    <div className={paper ? "text-[10px]" : ""}>
      <div className={cn(!paper && "overflow-x-auto")}>
        <div className={cn(!paper && "min-w-[760px]")}>
          <div className="flex items-end gap-3 pb-1">
            <span className={cn("shrink-0 text-[11px] text-gray-500", lw)}>Membre · poste</span>
            <div className="grid flex-1 grid-cols-12 text-center text-[11px] text-gray-500">{MONTHS.map((m) => <span key={m}>{m}</span>)}</div>
            <span className="w-24 shrink-0 text-end text-[11px] text-gray-500">Congés pris / solde</span>
          </div>
          <ul className={cn(paper ? "divide-y divide-gray-200" : "divide-y divide-gray-100 dark:divide-gray-800")}>
            {rows.map((r) => {
              const ls = leavesInYear(db, r.userId, y);
              const b = leaveBalance(db, r.userId, y);
              const cd = r.positionId ? conflicts.filter((c) => c.positionId === r.positionId).map((c) => c.day) : [];
              return (
                <li key={r.key} className="flex items-center gap-3 py-1.5">
                  <span className={cn("shrink-0 leading-tight", lw)}>
                    <span className={cn("block font-medium", !paper && "text-sm text-gray-800 dark:text-white/90")}>{r.label}</span>
                    <span className="block truncate text-[11px] text-gray-500">{r.sub}</span>
                  </span>
                  <div className="flex-1"><Track leaves={ls} year={year} paper={paper} conflictDays={cd} /></div>
                  <span className="w-24 shrink-0 text-end tabular-nums">{b.taken} j / <span className={cn(b.left < 5 && "text-warning-600")}>{b.left} j</span>{b.pending > 0 && <span className="block text-[10px] text-gray-500">+{b.pending} j en attente</span>}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-gray-600 dark:text-gray-400">
        {(Object.keys(LEAVE_META) as (keyof typeof LEAVE_META)[]).map((k) => <span key={k} className="inline-flex items-center gap-1"><span className={cn("size-2.5 rounded-sm", LEAVE_META[k].dot)} />{LEAVE_META[k].label}</span>)}
        <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-sm bg-gray-400 opacity-45 ring-1 ring-gray-700 ring-inset" />En attente de décision</span>
        <span className="inline-flex items-center gap-1"><span className="size-2 rounded-full bg-error-500" />Conflit de remplacement</span>
      </div>
      <section className={cn("mt-4 rounded-2xl p-3", paper ? "border border-gray-400" : conflicts.length ? "bg-error-50 dark:bg-error-500/10" : "bg-success-50 dark:bg-success-500/10")}>
        <h4 className={cn("font-semibold", paper ? "" : conflicts.length ? "text-sm text-error-700 dark:text-error-400" : "text-sm text-success-700 dark:text-success-400")}>{conflicts.length ? `${conflicts.length} conflit${conflicts.length > 1 ? "s" : ""} de remplacement en ${y}` : `Aucun conflit de remplacement en ${y}`}</h4>
        {conflicts.length > 0 && (
          <ul className="mt-1 space-y-0.5">
            {conflicts.map((c) => {
              const ls = (db.leaves ?? []).filter((l) => c.leaveIds.includes(l.id));
              return <li key={`${c.positionId}-${c.day}`} className={paper ? "" : "text-theme-sm text-gray-700 dark:text-gray-300"}>À partir du {formatDate(c.day)} : {c.text}{ls.some((l) => l.status === "en_attente") ? " — une demande en attente est en cause" : ""}.</li>;
            })}
          </ul>
        )}
        <p className="mt-1 text-[11px] text-gray-500">Un conflit = tous les titulaires d&apos;un poste absents le même jour sans remplaçant présent. Les demandes en attente sont comptées pour être vues avant la décision. Total : {rows.reduce((s, r) => s + leavesInYear(db, r.userId, y).filter((l) => l.kind === "conge" && l.status === "approuvee").reduce((x, l) => x + leaveDays(l), 0), 0)} jours de congé approuvés.</p>
      </section>
    </div>
  );
}
