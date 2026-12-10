"use client";

import ComponentCard from "@/components/common/ComponentCard";
import { useDemo } from "@/context/DemoStoreContext";
import { userName } from "@/lib/calc";
import { formatDateTime } from "@/lib/format";
import { roleLabel } from "@/lib/permissions";

/** Qui a enregistré, qui a modifié, et les dernières actions sur un élément (d'après le journal). */
export default function TraceCard({ code, createdById, createdAt, updatedById, updatedAt, className }: { code: string; createdById?: string; createdAt?: string; updatedById?: string; updatedAt?: string; className?: string }) {
  const { db } = useDemo();
  const entries = db.audit.filter((a) => a.target.startsWith(code));
  const created = [...entries].reverse().find((a) => /cr[ée]ation|créé|ajout/i.test(a.action));
  const by = createdById ?? created?.userId;
  const at = createdAt ?? created?.date;
  const who = (id?: string) => {
    if (!id) return "—";
    const u = db.users.find((x) => x.id === id);
    return u ? `${u.name} (${roleLabel(u.roleId)})` : userName(db, id);
  };
  return (
    <ComponentCard title="Traçabilité" desc="Qui a enregistré et modifié cet élément" className={className}>
      <dl className="space-y-1.5 text-sm">
        <div className="flex flex-wrap justify-between gap-2"><dt className="text-gray-500">Enregistré par</dt><dd className="text-end text-gray-800 dark:text-white/90">{by ? `${who(by)}${at ? `, le ${formatDateTime(at)}` : ""}` : "non connu (avant le suivi)"}</dd></div>
        {updatedById && <div className="flex flex-wrap justify-between gap-2"><dt className="text-gray-500">Dernière modification</dt><dd className="text-end text-gray-800 dark:text-white/90">{who(updatedById)}{updatedAt ? `, le ${formatDateTime(updatedAt)}` : ""}</dd></div>}
      </dl>
      {entries.length > 0 && (
        <ul className="mt-3 divide-y divide-gray-100 border-t border-gray-100 text-theme-xs dark:divide-gray-800 dark:border-gray-800">
          {entries.slice(0, 8).map((a) => (
            <li key={a.id} className="py-1.5">
              <span className="font-medium text-gray-700 dark:text-gray-300">{a.action}</span>
              <span className="text-gray-500"> · {userName(db, a.userId)}{a.role ? ` (${a.role})` : ""} · {formatDateTime(a.date)}</span>
              {a.reason && <span className="block text-gray-500">Motif : {a.reason}</span>}
            </li>
          ))}
        </ul>
      )}
    </ComponentCard>
  );
}
