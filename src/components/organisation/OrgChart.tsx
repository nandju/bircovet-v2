"use client";

import { useDemo } from "@/context/DemoStoreContext";
import { childrenOf, deptOf, rootsOf } from "@/lib/organisation";
import type { OrgPosition } from "@/lib/types";
import { cn } from "@/utils";
import { Holders } from "./orgUi";

function Box({ p, onOpen, paper }: { p: OrgPosition; onOpen?: (p: OrgPosition) => void; paper?: boolean }) {
  const { db } = useDemo();
  const backup = p.backupId ? db.orgPositions?.find((x) => x.id === p.backupId) : undefined;
  const inner = (
    <>
      <span className={cn("absolute inset-x-0 top-0 h-1 rounded-t-xl", deptOf(p.department).bar)} />
      <span className={cn("block font-semibold leading-tight", paper ? "text-[10px]" : "text-sm text-gray-900 dark:text-white")}>{p.title}</span>
      <span className={cn("mb-1 block text-gray-500", paper ? "text-[9px]" : "text-[11px]")}>{p.department}</span>
      {paper ? <span className="block text-[9px]">{p.holderIds.length ? p.holderIds.map((u) => db.users.find((x) => x.id === u)?.name).join(", ") : "À pourvoir"}</span> : <Holders p={p} compact />}
      {backup && <span className={cn("mt-1 block text-gray-500", paper ? "text-[8px]" : "text-[10px]")}>Remplacé par : {backup.title}</span>}
    </>
  );
  const cls = cn("relative block w-44 rounded-xl border bg-white px-3 pt-3 pb-2 text-start", paper ? "w-36 border-gray-500 px-2" : "border-gray-200 shadow-theme-xs transition hover:-translate-y-0.5 hover:shadow-theme-md dark:border-gray-700 dark:bg-gray-900");
  return onOpen ? <button type="button" onClick={() => onOpen(p)} className={cls}>{inner}</button> : <div className={cls}>{inner}</div>;
}

/** Arbre hiérarchique : chaque poste au-dessus de ceux qui lui sont rattachés. */
function Node({ p, onOpen, paper, depth }: { p: OrgPosition; onOpen?: (p: OrgPosition) => void; paper?: boolean; depth: number }) {
  const { db } = useDemo();
  const kids = depth < 8 ? childrenOf(db, p.id) : [];
  const line = paper ? "bg-gray-500" : "bg-gray-300 dark:bg-gray-600";
  return (
    <div className="flex flex-col items-center">
      <Box p={p} onOpen={onOpen} paper={paper} />
      {kids.length > 0 && (
        <>
          <span className={cn("h-4 w-px", line)} />
          <div className="relative flex items-start gap-3">
            {kids.map((k, i) => (
              <div key={k.id} className="relative flex flex-col items-center">
                {/* Barre horizontale entre le premier et le dernier enfant. */}
                {kids.length > 1 && <span className={cn("absolute top-0 h-px", line, i === 0 ? "left-1/2 right-[-6px]" : i === kids.length - 1 ? "left-[-6px] right-1/2" : "left-[-6px] right-[-6px]")} />}
                <span className={cn("h-4 w-px", line)} />
                <Node p={k} onOpen={onOpen} paper={paper} depth={depth + 1} />
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/** Version téléphone : liste indentée, plus lisible qu'un arbre large. */
function MobileTree({ list, onOpen, depth = 0 }: { list: OrgPosition[]; onOpen: (p: OrgPosition) => void; depth?: number }) {
  const { db } = useDemo();
  return (
    <ul className={cn("space-y-2", depth > 0 && "mt-2 ms-4 border-s border-gray-200 ps-3 dark:border-gray-700")}>
      {list.map((p) => (
        <li key={p.id}>
          <button type="button" onClick={() => onOpen(p)} className="relative w-full overflow-hidden rounded-xl border border-gray-200 bg-white px-3 pt-3 pb-2 text-start dark:border-gray-700 dark:bg-gray-900">
            <span className={cn("absolute inset-y-0 left-0 w-1", deptOf(p.department).bar)} />
            <span className="block text-sm font-semibold text-gray-900 dark:text-white">{p.title}</span>
            <span className="mb-1 block text-[11px] text-gray-500">{p.department}</span>
            <Holders p={p} compact />
          </button>
          {depth < 8 && childrenOf(db, p.id).length > 0 && <MobileTree list={childrenOf(db, p.id)} onOpen={onOpen} depth={depth + 1} />}
        </li>
      ))}
    </ul>
  );
}

export default function OrgChart({ onOpen, paper }: { onOpen?: (p: OrgPosition) => void; paper?: boolean }) {
  const { db } = useDemo();
  const roots = rootsOf(db);
  if (!roots.length) return <p className="rounded-2xl border border-dashed border-gray-200 px-5 py-10 text-center text-sm text-gray-500 dark:border-gray-700">Aucun poste. Le DG commence par « Ajouter un poste » : la direction d&apos;abord, puis les postes qui lui sont rattachés.</p>;
  if (paper)
    return (
      <div className="flex justify-center gap-6">
        {roots.map((r) => <Node key={r.id} p={r} paper depth={0} />)}
      </div>
    );
  return (
    <>
      <div className="hidden overflow-x-auto pb-2 md:block">
        <div className="inline-flex min-w-full justify-center gap-8 p-2">
          {roots.map((r) => <Node key={r.id} p={r} onOpen={onOpen} depth={0} />)}
        </div>
      </div>
      <div className="md:hidden">{onOpen && <MobileTree list={roots} onOpen={onOpen} />}</div>
    </>
  );
}
