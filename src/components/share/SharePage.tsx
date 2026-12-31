"use client";

import { programSpecies, speciesText } from "@/lib/speciesTag";
import ComponentCard from "@/components/common/ComponentCard";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { importSharedItems } from "@/lib/services/shareService";
import { exportOrgchart, exportProcess, exportProtocol, parseShareFile, SHARE_KINDS, shareFile, type ParsedItem, type ShareItem, type ShareKind, exportMessage, exportProphylaxis } from "@/lib/share";
import { downloadText } from "@/utils/export";
import { cn } from "@/utils";
import { useMemo, useState } from "react";

interface Row { key: string; kind: ShareKind; title: string; sub?: string; item: () => ShareItem }

const slug = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").slice(0, 50);

/**
 * Partager des fiches avec un autre cabinet : on coche ce qu'on veut envoyer (protocoles, process, organigramme,
 * conseils, lexique, journées), Cliva produit un fichier ; l'autre cabinet l'importe ici et retrouve les fiches,
 * en brouillon, modifiables.
 */
export default function SharePage() {
  const { db, run } = useDemo();
  const clinic = db.settings.clinicName || "Clinique";
  const rows = useMemo<Row[]>(() => [
    ...(db.protocols ?? []).filter((p) => p.status !== "archive").map((p) => ({ key: `pro-${p.id}`, kind: "protocol" as const, title: p.title, sub: `${p.code} · ${p.steps.length} étapes`, item: () => ({ kind: "protocol" as const, data: exportProtocol(p) }) })),
    ...(db.processes ?? []).filter((p) => p.status !== "archive").map((p) => ({ key: `prc-${p.id}`, kind: "process" as const, title: p.title, sub: `${p.code} · ${p.steps.length} étapes`, item: () => ({ kind: "process" as const, data: exportProcess(db, p) }) })),
    ...((db.orgPositions ?? []).length ? [{ key: "org", kind: "orgchart" as const, title: "Organigramme et fiches de poste", sub: `${db.orgPositions!.length} postes (sans les noms des personnes)`, item: () => ({ kind: "orgchart" as const, data: exportOrgchart(db) }) }] : []),
    ...(db.prophylaxisPrograms ?? []).filter((p) => p.active).map((p) => ({ key: `pgm-${p.id}`, kind: "prophylaxis" as const, title: p.name, sub: `${speciesText(programSpecies(p))}${p.category ? ` · ${p.category}` : ""} · ${p.steps.length} actions`, item: () => ({ kind: "prophylaxis" as const, data: exportProphylaxis(p) }) })),
    ...db.templates.map((m) => ({ key: `tpl-${m.id}`, kind: "message" as const, title: m.name, sub: m.channel, item: () => ({ kind: "message" as const, data: exportMessage(m) }) })),
    ...(db.adviceTemplates ?? []).filter((a) => a.active).map((a) => ({ key: `adv-${a.id}`, kind: "advice" as const, title: a.title, sub: a.example ? "texte d'exemple Cliva" : undefined, item: () => ({ kind: "advice" as const, data: { title: a.title, category: a.category, species: a.species ?? [], keywords: a.keywords ?? [], body: a.body } }) })),
    ...(db.lexiconTerms ?? []).map((t) => ({ key: `lex-${t.id}`, kind: "lexicon" as const, title: t.term, item: () => ({ kind: "lexicon" as const, data: { term: t.term, cat: t.cat, def: t.def, syn: t.syn } }) })),
    ...(db.clinicDays ?? []).map((c) => ({ key: `day-${c.id}`, kind: "clinicDay" as const, title: c.title, item: () => ({ kind: "clinicDay" as const, data: { title: c.title, kind: c.kind, cat: c.cat, recurrence: c.recurrence, md: c.md, date: c.date, nth: c.nth, weekday: c.weekday, month: c.month, days: c.days, remindDays: c.remindDays, idea: c.idea } }) })),
  ], [db]);
  const [openKinds, setOpenKinds] = useState<Set<string>>(new Set());
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [parsed, setParsed] = useState<{ from?: string; items: ParsedItem[]; errors: string[]; name: string } | null>(null);
  const [pick, setPick] = useState<Set<number>>(new Set());
  const toggle = (k: string) => setSel((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const exportSel = () => {
    const chosen = rows.filter((r) => sel.has(r.key));
    if (!chosen.length) return;
    const items = chosen.map((r) => r.item());
    const name = chosen.length === 1 ? `cliva-${chosen[0]!.kind}-${slug(chosen[0]!.title)}.json` : `cliva-fiches-${slug(clinic)}-${new Date().toISOString().slice(0, 10)}.json`;
    downloadText(name, shareFile(items, clinic), "application/json");
  };
  const onFile = async (f?: File) => {
    if (!f) return;
    const text = await f.text();
    const r = parseShareFile(text);
    setParsed({ ...r, name: f.name });
    setPick(new Set(r.items.map((_, i) => i)));
  };
  const doImport = () => {
    if (!parsed) return;
    const items = parsed.items.filter((_, i) => pick.has(i));
    if (run(importSharedItems, { items, from: parsed.from }).ok) setParsed(null);
  };
  const kinds = [...new Set(rows.map((r) => r.kind))];
  return (
    <div className="space-y-4">
      <PageBreadcrumb pageTitle="Partager des fiches" subtitle="Exportez vos protocoles, process, organigramme, programmes de prophylaxie, conseils, modèles de messages, termes du lexique et journées ; un autre cabinet les importe dans Cliva et les modifie à sa façon" />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <ComponentCard title="Exporter" desc="Cochez ce que vous voulez envoyer : Cliva produit un fichier (format Cliva, JSON) à transmettre par e-mail, WhatsApp ou clé USB. Il ne contient ni identifiant interne, ni nom de membre de l'équipe, ni client.">
          <div className="space-y-3" data-testid="share-export">
            {kinds.length === 0 && <p className="text-theme-sm text-gray-500">Rien à exporter pour l&apos;instant.</p>}
            {kinds.length > 0 && (
              <div className="sticky top-16 z-10 -mx-1 flex flex-wrap items-center gap-2 rounded-2xl border border-gray-200 bg-white/95 px-3 py-2 shadow-theme-xs backdrop-blur dark:border-gray-800 dark:bg-gray-900/95" data-testid="share-export-bar">
                <span className="text-theme-sm font-medium text-gray-800 dark:text-white/90">{sel.size ? `${sel.size} fiche${sel.size > 1 ? "s" : ""} cochée${sel.size > 1 ? "s" : ""}` : "Cochez une ou plusieurs fiches"}</span>
                {!!sel.size && <button type="button" className="text-theme-xs text-gray-500 underline" onClick={() => setSel(new Set())}>tout décocher</button>}
                <span className="ms-auto flex gap-1.5">
                  <button type="button" className="text-theme-xs text-brand-600 underline" onClick={() => setOpenKinds(new Set(kinds))}>tout déplier</button>
                  <button type="button" className="text-theme-xs text-brand-600 underline" onClick={() => setOpenKinds(new Set())}>tout replier</button>
                </span>
                <Button size="sm" variant="accent" disabled={!sel.size} onClick={exportSel}>Exporter{sel.size ? ` (${sel.size})` : ""}</Button>
              </div>
            )}
            {kinds.map((k) => {
              const krows = rows.filter((r) => r.kind === k);
              const nSel = krows.filter((r) => sel.has(r.key)).length;
              const isOpen = openKinds.has(k);
              return (
                <div key={k} className="rounded-2xl border border-gray-200 dark:border-gray-800">
                  <div className="flex items-center gap-2 px-3 py-2">
                    <button type="button" aria-expanded={isOpen} onClick={() => setOpenKinds((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; })} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                      <span className="text-gray-400">{isOpen ? "▾" : "▸"}</span>
                      <span className="text-theme-sm font-semibold text-gray-800 dark:text-white/90">{SHARE_KINDS[k]}</span>
                      <span className="text-theme-xs text-gray-500">{krows.length}{nSel ? ` · ${nSel} cochée${nSel > 1 ? "s" : ""}` : ""}</span>
                    </button>
                    <button type="button" className="text-theme-xs text-brand-600 underline" onClick={() => setSel((s) => { const n = new Set(s); const all = krows.every((r) => n.has(r.key)); krows.forEach((r) => (all ? n.delete(r.key) : n.add(r.key))); return n; })}>{krows.every((r) => sel.has(r.key)) ? "tout décocher" : "tout cocher"}</button>
                  </div>
                  {isOpen && (
                    <ul className="space-y-1 border-t border-gray-100 p-2 dark:border-gray-800">
                      {krows.map((r) => (
                        <li key={r.key}>
                          <label className={cn("flex cursor-pointer items-start gap-2 rounded-lg border px-2.5 py-1.5 text-theme-sm", sel.has(r.key) ? "border-brand-500 bg-brand-50 dark:bg-brand-500/10" : "border-gray-200 dark:border-gray-700")}>
                            <input type="checkbox" className="mt-0.5" checked={sel.has(r.key)} onChange={() => toggle(r.key)} />
                            <span><span className="font-medium">{r.title}</span>{r.sub && <span className="block text-theme-xs text-gray-500">{r.sub}</span>}</span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </ComponentCard>
        <ComponentCard title="Importer" desc="Choisissez un fichier reçu d'un autre cabinet (fiche seule ou paquet). Vous voyez ce qu'il contient avant d'importer ; les fiches arrivent en brouillon.">
          <div className="space-y-3" data-testid="share-import">
            <label className="flex cursor-pointer items-center justify-center rounded-2xl border border-dashed border-gray-300 px-4 py-6 text-theme-sm text-brand-600 dark:border-gray-700">
              Choisir un fichier Cliva (.json)
              <input type="file" accept=".json,application/json" className="hidden" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ""; }} />
            </label>
            {parsed && (
              <div className="space-y-2">
                <p className="text-theme-sm"><strong>{parsed.name}</strong>{parsed.from ? ` · envoyé par ${parsed.from}` : ""}</p>
                {parsed.errors.length > 0 && <div className="rounded-xl bg-warning-50 p-2.5 text-theme-xs text-warning-800 dark:bg-warning-500/10 dark:text-warning-300">{parsed.errors.map((e, i) => <p key={i}>{e}</p>)}</div>}
                <ul className="space-y-1">
                  {parsed.items.map((it, i) => (
                    <li key={i}>
                      <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-gray-200 px-2.5 py-1.5 text-theme-sm dark:border-gray-700">
                        <input type="checkbox" checked={pick.has(i)} onChange={() => setPick((s) => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n; })} />
                        <span className="text-theme-xs text-gray-500">{SHARE_KINDS[it.kind]}</span>
                        <span className="font-medium">{it.title}</span>
                      </label>
                    </li>
                  ))}
                </ul>
                {parsed.items.length > 0 && <Button size="sm" variant="accent" disabled={!pick.size} onClick={doImport}>Importer ({pick.size})</Button>}
              </div>
            )}
            <p className="text-theme-xs text-gray-500">Format : un fichier JSON lisible, « cliva-sheet » pour une fiche seule ou « cliva-pack » pour plusieurs. Une fiche déjà présente (même terme, même journée, même poste) n&apos;est pas dupliquée ; un conseil de même titre est importé avec la mention « importé ».</p>
          </div>
        </ComponentCard>
      </div>
    </div>
  );
}
