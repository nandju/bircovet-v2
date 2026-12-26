"use client";
import {CompactBlock} from "@/components/common/FieldTools";

import { chartAllowed, chartDef } from "@/components/charts/chartCatalog";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { saveDashboardPrefs } from "@/lib/services/dashboardService";
import type { DashboardSpan } from "@/lib/types";
import { cn } from "@/utils";
import { useMemo, useState } from "react";

export type DashView = "clinique" | "rural" | "gestion";

export interface BlockDef {
  id: string;
  title: string;
  span: DashboardSpan;
  /** Faux : le bloc n'existe pas pour ce profil (droits). */
  show?: boolean;
  render: () => React.ReactNode;
}

const SPAN_CLASS: Record<DashboardSpan, string> = {
  4: "col-span-12 md:col-span-6 xl:col-span-4",
  6: "col-span-12 lg:col-span-6",
  8: "col-span-12 xl:col-span-8",
  12: "col-span-12",
};
const SPAN_LABEL: Record<DashboardSpan, string> = { 4: "⅓", 6: "½", 8: "⅔", 12: "Pleine largeur" };
const SPANS: DashboardSpan[] = [4, 6, 8, 12];

/**
 * Grille de blocs de l'accueil : ordre, largeur et visibilité propres à chaque personne (enregistrés avec son compte).
 * En mode « Personnaliser », chaque bloc se déplace par glisser-déposer (ou avec les flèches), change de largeur ou se masque.
 * Les graphiques épinglés depuis le module Graphiques s'ajoutent à la suite.
 */
export default function BlockGrid({ view, blocks, editing, est }: { view: DashView; blocks: BlockDef[]; editing: boolean; est?: string }) {
  const { db, user, run, can } = useDemo();
  const prefs = (db.dashboardPrefs ?? []).find((p) => p.userId === user?.id);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);

  // Blocs de la vue + graphiques épinglés (pas de doublon avec un graphique déjà présent dans la vue).
  const all = useMemo(() => {
    const own = blocks.filter((b) => b.show !== false);
    const pinned: BlockDef[] = (prefs?.charts ?? [])
      .map((k) => chartDef(k))
      .filter((c): c is NonNullable<typeof c> => !!c && chartAllowed(c, can) && !own.some((b) => b.id === `chart:${c.key}`))
      .map((c) => ({ id: `chart:${c.key}`, title: c.title, span: 6, render: () => c.render(est) }));
    return [...own, ...pinned];
  }, [blocks, prefs?.charts, can, est]);

  const layout = useMemo(() => {
    const saved = prefs?.views[view] ?? [];
    const byId = new Map(all.map((b) => [b.id, b]));
    const ordered = saved.filter((s) => byId.has(s.id)).map((s) => ({ def: byId.get(s.id)!, span: s.span, hidden: !!s.hidden }));
    for (const b of all) if (!saved.some((s) => s.id === b.id)) ordered.push({ def: b, span: b.span, hidden: false });
    return ordered;
  }, [all, prefs?.views, view]);

  const save = (next: typeof layout) => run(saveDashboardPrefs, { view, blocks: next.map((x) => ({ id: x.def.id, span: x.span, hidden: x.hidden })) }, { silent: true });
  const move = (id: string, to: number) => {
    const from = layout.findIndex((x) => x.def.id === id);
    if (from < 0 || to < 0 || to >= layout.length || from === to) return;
    const next = [...layout];
    const [it] = next.splice(from, 1);
    next.splice(to, 0, it!);
    save(next);
  };
  const patch = (id: string, p: Partial<{ span: DashboardSpan; hidden: boolean }>) => save(layout.map((x) => (x.def.id === id ? { ...x, ...p } : x)));
  const unpin = (id: string) => run(saveDashboardPrefs, { charts: (prefs?.charts ?? []).filter((k) => `chart:${k}` !== id) }, { silent: true });

  const visible = layout.filter((x) => !x.hidden);
  const hidden = layout.filter((x) => x.hidden);
  return (
    <div className="space-y-4">
      {editing && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-dashed border-brand-300 bg-brand-25 p-3 text-theme-sm dark:border-brand-700 dark:bg-brand-500/5">
          <span className="text-gray-700 dark:text-gray-300">Glissez les blocs pour les ranger, choisissez leur largeur ou masquez-les. Les changements sont enregistrés pour vous seul.</span>
          <Link href="/graphiques" className="font-medium text-brand-600 hover:underline dark:text-brand-400">Épingler des graphiques</Link>
          <Button size="xs" variant="ghost" className="ms-auto" onClick={() => run(saveDashboardPrefs, { view, reset: true })}>Remettre comme à l&apos;origine</Button>
          {hidden.length > 0 && (
            <div className="flex w-full flex-wrap items-center gap-1.5">
              <span className="text-theme-xs text-gray-500">Blocs masqués :</span>
              {hidden.map((x) => (
                <button key={x.def.id} type="button" onClick={() => patch(x.def.id, { hidden: false })} className="rounded-full border border-gray-300 bg-white px-2.5 py-1 text-theme-xs text-gray-700 hover:border-brand-400 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300">
                  + {x.def.title}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      <div className="cv-grid grid grid-cols-12 gap-4 md:gap-6">
        {visible.map((x) => {
          const i = layout.indexOf(x);
          return (
            <div
              key={x.def.id}
              className={cn(SPAN_CLASS[x.span], "min-w-0", editing && "relative rounded-3xl ring-2 ring-transparent transition", editing && overId === x.def.id && dragId !== x.def.id && "ring-brand-400", editing && dragId === x.def.id && "opacity-50")}
              draggable={editing}
              onDragStart={(e) => { if (!editing) return; setDragId(x.def.id); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", x.def.id); }}
              onDragOver={(e) => { if (!editing) return; e.preventDefault(); e.dataTransfer.dropEffect = "move"; if (overId !== x.def.id) setOverId(x.def.id); }}
              onDragLeave={() => setOverId((o) => (o === x.def.id ? null : o))}
              onDrop={(e) => { e.preventDefault(); const id = e.dataTransfer.getData("text/plain") || dragId; if (id) move(id, i); setDragId(null); setOverId(null); }}
              onDragEnd={() => { setDragId(null); setOverId(null); }}
            >
              {editing && (
                <div className="mb-2 flex flex-wrap items-center gap-1.5 rounded-2xl border border-gray-200 bg-white px-2.5 py-1.5 shadow-theme-xs dark:border-gray-700 dark:bg-gray-900">
                  <span aria-hidden className="cursor-grab text-gray-400 select-none">⠿</span>
                  <span className="min-w-0 flex-1 truncate text-theme-sm font-medium text-gray-800 dark:text-white/90">{x.def.title}</span>
                  <button type="button" aria-label={`Monter ${x.def.title}`} disabled={i === 0} onClick={() => move(x.def.id, i - 1)} className="rounded px-1.5 text-gray-500 hover:bg-gray-100 disabled:opacity-30 dark:hover:bg-white/10">↑</button>
                  <button type="button" aria-label={`Descendre ${x.def.title}`} disabled={i === layout.length - 1} onClick={() => move(x.def.id, i + 1)} className="rounded px-1.5 text-gray-500 hover:bg-gray-100 disabled:opacity-30 dark:hover:bg-white/10">↓</button>
                  <span role="group" aria-label="Largeur" className="flex rounded-full bg-gray-100 p-0.5 dark:bg-white/10">
                    {SPANS.map((s) => (
                      <button key={s} type="button" aria-pressed={x.span === s} title={SPAN_LABEL[s]} onClick={() => patch(x.def.id, { span: s })} className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", x.span === s ? "bg-white text-gray-900 shadow-theme-xs dark:bg-gray-800 dark:text-white" : "text-gray-500")}>
                        {s === 12 ? "1" : SPAN_LABEL[s]}
                      </button>
                    ))}
                  </span>
                  {x.def.id.startsWith("chart:") && (prefs?.charts ?? []).some((k) => `chart:${k}` === x.def.id) ? (
                    <button type="button" onClick={() => unpin(x.def.id)} className="rounded-full px-2 py-0.5 text-[11px] font-medium text-gray-500 hover:bg-gray-100 dark:hover:bg-white/10">Désépingler</button>
                  ) : (
                    <button type="button" onClick={() => patch(x.def.id, { hidden: true })} className="rounded-full px-2 py-0.5 text-[11px] font-medium text-gray-500 hover:bg-gray-100 dark:hover:bg-white/10">Masquer</button>
                  )}
                </div>
              )}
              <CompactBlock label={x.def.id === "kpis"} title={x.def.title} editing={editing}>{x.def.render()}</CompactBlock>
            </div>
          );
        })}
      </div>
    </div>
  );
}
