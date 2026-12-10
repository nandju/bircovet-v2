"use client";

import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import Panel from "@/components/common/Panel";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { userName } from "@/lib/calc";
import { formatDateTime, normalize } from "@/lib/format";
import { restoreTrashItem } from "@/lib/services/trashService";
import { cn } from "@/utils";
import { useMemo, useState } from "react";

const KIND = { produit: "Article du catalogue", consultation: "Consultation" } as const;

/** Corbeille : tout ce qui a été supprimé, par qui (et sa fonction), quand, pourquoi, et qui l'avait enregistré. */
export default function TrashPage() {
  const { db, run, user } = useDemo();
  const [q, setQ] = useState("");
  const [kind, setKind] = useState("");
  const rows = useMemo(() => {
    const t = normalize(q);
    return (db.trash ?? []).filter((x) => (!kind || x.kind === kind) && (!t || normalize(`${x.label} ${x.reason} ${userName(db, x.deletedById)}`).includes(t)));
  }, [db, q, kind]);
  return (
    <div className="space-y-4">
      <PageBreadcrumb pageTitle="Corbeille et suppressions" subtitle="Chaque suppression avec son auteur, sa fonction, sa date et son motif. Le DG peut rétablir un élément." trail={[{ label: "Administration", href: "/administration/utilisateurs" }]} />
      <Panel>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <input aria-label="Rechercher" className="h-10 w-64 rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700" placeholder="Élément, motif, personne…" value={q} onChange={(e) => setQ(e.target.value)} />
          <select aria-label="Type" className="h-10 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700" value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="">Tous les types</option>
            {Object.entries(KIND).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          <span className="ms-auto text-theme-xs text-gray-500">{rows.length} suppression(s)</span>
        </div>
        {rows.length ? (
          <ul className="divide-y divide-gray-100 dark:divide-gray-800">
            {rows.map((x) => (
              <li key={x.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-gray-900 dark:text-white">
                    <span className="me-2 rounded-md bg-gray-100 px-1.5 py-0.5 text-[11px] font-normal text-gray-600 dark:bg-white/10 dark:text-gray-300">{KIND[x.kind]}</span>
                    {x.label}
                  </p>
                  <p className="mt-0.5 text-theme-xs text-gray-600 dark:text-gray-400">
                    Supprimé le {formatDateTime(x.deletedAt)} par <strong>{userName(db, x.deletedById)}</strong> ({x.deletedByRole}) · motif : {x.reason}
                  </p>
                  <p className="text-theme-xs text-gray-500">
                    Enregistré {x.createdById ? `par ${userName(db, x.createdById)}` : "par une personne non connue"}{x.createdAt ? ` le ${formatDateTime(x.createdAt)}` : ""}
                    {x.effects ? ` · ${x.effects}` : ""}
                  </p>
                  {x.restoredAt && <p className="text-theme-xs text-success-700 dark:text-success-300">Rétabli le {formatDateTime(x.restoredAt)} par {userName(db, x.restoredById)}</p>}
                </div>
                {user?.roleId === "dg" && !x.restoredAt && (
                  <Button size="xs" variant="outline" onClick={() => run(restoreTrashItem, { id: x.id })}>Rétablir</Button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className={cn("py-6 text-sm text-gray-500")}>Aucune suppression.</p>
        )}
      </Panel>
    </div>
  );
}
