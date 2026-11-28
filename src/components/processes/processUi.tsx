"use client";

import { useDemo } from "@/context/DemoStoreContext";
import { userName } from "@/lib/calc";
import type { ProcessSheet } from "@/lib/types";
import { cn } from "@/utils";

export const STATUS_META: Record<ProcessSheet["status"], { label: string; tone: string }> = {
  valide: { label: "Validée", tone: "text-success-600" },
  brouillon: { label: "Brouillon", tone: "text-warning-600" },
  archive: { label: "Archivée", tone: "text-gray-400" },
};

/** Corps d'une fiche de process : objectif, déclencheur, étapes (qui, quand, où), documents, indicateurs, FAQ. */
export function ProcessBody({ p, paper }: { p: ProcessSheet; paper?: boolean }) {
  const { db } = useDemo();
  const pos = (id?: string) => (id ? db.orgPositions?.find((o) => o.id === id) : undefined);
  const who = (id?: string) => {
    const x = pos(id);
    if (!x) return "La personne concernée";
    const names = x.holderIds.map((u) => userName(db, u)).join(", ");
    return names ? `${x.title} — ${names}` : x.title;
  };
  const h = paper ? "mt-3 text-[12px] font-semibold" : "mt-5 text-sm font-semibold text-gray-800 dark:text-white/90";
  const cell = paper ? "border border-gray-400 px-1.5 py-1 align-top" : "border-b border-gray-100 px-3 py-2.5 align-top dark:border-gray-800";
  return (
    <div className={paper ? "text-[11px] leading-snug" : "text-sm text-gray-700 dark:text-gray-300"}>
      <dl className={cn("grid gap-3", paper ? "grid-cols-3" : "grid-cols-1 sm:grid-cols-3")}>
        <div><dt className="text-[11px] text-gray-500">Objectif</dt><dd>{p.objective || "—"}</dd></div>
        <div><dt className="text-[11px] text-gray-500">Déclencheur</dt><dd>{p.trigger || "—"}</dd></div>
        <div><dt className="text-[11px] text-gray-500">Responsable du process</dt><dd>{p.ownerPositionId ? who(p.ownerPositionId) : "—"}</dd></div>
      </dl>
      <h3 className={h}>Étapes</h3>
      <div className={cn(!paper && "overflow-x-auto")}>
        <table className={cn("mt-2 w-full border-collapse", !paper && "min-w-160")}>
          <thead>
            <tr className="text-start text-[11px] text-gray-500">
              <th className={cn(cell, "w-8 text-start font-medium")}>N°</th>
              <th className={cn(cell, "text-start font-medium")}>Action</th>
              <th className={cn(cell, "text-start font-medium")}>Qui</th>
              <th className={cn(cell, "text-start font-medium")}>Quand</th>
              <th className={cn(cell, "text-start font-medium")}>Où / outil</th>
            </tr>
          </thead>
          <tbody>
            {p.steps.map((s, i) => (
              <tr key={s.id}>
                <td className={cn(cell, "font-semibold tabular-nums")}>{i + 1}</td>
                <td className={cell}>{s.text}</td>
                <td className={cell}>{who(s.positionId)}</td>
                <td className={cell}>{s.delay ?? "—"}</td>
                <td className={cell}>{s.tool ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {(p.documents.length > 0 || p.indicators.length > 0) && (
        <div className={cn("grid gap-4", paper ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-2")}>
          {p.documents.length > 0 && <div><h3 className={h}>Documents</h3><ul className="ms-4 mt-1 list-disc">{p.documents.map((d) => <li key={d}>{d}</li>)}</ul></div>}
          {p.indicators.length > 0 && <div><h3 className={h}>Indicateurs de suivi</h3><ul className="ms-4 mt-1 list-disc">{p.indicators.map((d) => <li key={d}>{d}</li>)}</ul></div>}
        </div>
      )}
      {p.faq.length > 0 && (
        <>
          <h3 className={h}>Questions fréquentes</h3>
          <dl className="mt-1 space-y-2">
            {p.faq.map((f) => (
              <div key={f.q}>
                <dt className="font-medium">{f.q}</dt>
                <dd className={paper ? "" : "text-gray-600 dark:text-gray-400"}>{f.a}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
      {paper && (
        <p className="mt-6 text-[10px] text-gray-500">
          Rédigée par {userName(db, p.authorId)}{p.validatedById ? ` · validée par ${userName(db, p.validatedById)}` : " · non validée"} · version {p.version}
        </p>
      )}
    </div>
  );
}
