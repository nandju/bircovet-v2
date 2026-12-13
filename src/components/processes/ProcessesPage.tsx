"use client";

import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import SearchInput from "@/components/common/SearchInput";
import { PrintFrame, PrintHeader } from "@/components/print/PrintSheet";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { PlusIcon, PrinterIcon } from "@/icons";
import { formatDate, normalize } from "@/lib/format";
import { PROCESS_DOMAINS } from "@/lib/organisation";
import type { ProcessInput } from "@/lib/services/organisationService";
import { cn } from "@/utils";
import { useState } from "react";
import ProcessAsk from "./ProcessAsk";
import ProcessEditor, { EMPTY_PROCESS } from "./ProcessEditor";
import { ProcessBody, STATUS_META } from "./processUi";

export default function ProcessesPage() {
  const { db, user } = useDemo();
  const [q, setQ] = useState("");
  const [scope, setScope] = useState<"" | "interne" | "externe">("");
  const [domain, setDomain] = useState("");
  const [archived, setArchived] = useState(false);
  const [edit, setEdit] = useState<ProcessInput | null>(null);
  const [print, setPrint] = useState(false);
  const all = (db.processes ?? []).filter((p) => archived || p.status !== "archive");
  const t = normalize(q);
  const list = all
    .filter((p) => (!scope || p.scope === scope) && (!domain || p.domain === domain) && (!t || normalize(`${p.code} ${p.title} ${p.objective} ${p.keywords.join(" ")} ${p.steps.map((s) => s.text).join(" ")}`).includes(t)))
    .sort((a, b) => a.code.localeCompare(b.code));
  const domains = PROCESS_DOMAINS.filter((d) => all.some((p) => p.domain === d));
  const pill = (on: boolean) => cn("cliva-press rounded-full border px-3 py-1 text-sm", on ? "border-gray-900 bg-gray-900 text-white dark:border-white dark:bg-white dark:text-gray-900" : "border-gray-200 text-gray-600 dark:border-gray-700 dark:text-gray-300");
  return (
    <div className="space-y-4 md:space-y-6">
      <PageBreadcrumb
        pageTitle="Fiches de process"
        subtitle="Comment on travaille ici : procédures internes et avec l'extérieur, étape par étape"
        actions={
          <>
            <Button size="sm" variant="outline" startIcon={<PrinterIcon />} onClick={() => setPrint(true)} disabled={!list.length}>Imprimer le classeur</Button>
            <Link href="/partage" className="inline-flex h-9 items-center rounded-xl border border-gray-300 px-3 text-sm font-medium hover:bg-gray-50 dark:border-gray-700">Importer / exporter</Link>
            {user?.roleId !== "confrere" && <Button size="sm" startIcon={<PlusIcon />} onClick={() => setEdit({ ...EMPTY_PROCESS, scope: scope || "interne", domain: domain || EMPTY_PROCESS.domain })}>Nouvelle fiche</Button>}
          </>
        }
      />
      <ProcessAsk />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="sm:w-96"><SearchInput value={q} onChange={setQ} placeholder="Congé, caisse, livraison, réclamation…" /></div>
        <label className="flex items-center gap-2 text-theme-xs text-gray-600 dark:text-gray-400"><input type="checkbox" checked={archived} onChange={(e) => setArchived(e.target.checked)} className="accent-brand-500" />Afficher les archives</label>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <button type="button" aria-pressed={!scope} onClick={() => setScope("")} className={pill(!scope)}>Toutes <span className="opacity-60">{all.length}</span></button>
        <button type="button" aria-pressed={scope === "interne"} onClick={() => setScope("interne")} className={pill(scope === "interne")}>Internes <span className="opacity-60">{all.filter((p) => p.scope === "interne").length}</span></button>
        <button type="button" aria-pressed={scope === "externe"} onClick={() => setScope("externe")} className={pill(scope === "externe")}>Externes <span className="opacity-60">{all.filter((p) => p.scope === "externe").length}</span></button>
        <span className="mx-1 hidden w-px bg-gray-200 sm:block dark:bg-gray-700" />
        {domains.map((d) => <button key={d} type="button" aria-pressed={domain === d} onClick={() => setDomain(domain === d ? "" : d)} className={pill(domain === d)}>{d}</button>)}
      </div>
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {list.map((p) => (
          <li key={p.id} className="cliva-rise">
            <Link href={`/processus/${p.id}`} className="flex h-full flex-col rounded-3xl border border-gray-200/70 bg-white p-4 shadow-cliva transition hover:-translate-y-0.5 hover:shadow-theme-md dark:border-gray-800 dark:bg-white/3">
              <div className="flex items-center justify-between gap-2">
                <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", p.scope === "interne" ? "bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300" : "bg-orange-50 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300")}>{p.scope === "interne" ? "Interne" : "Externe"}</span>
                <span className={cn("text-[11px]", STATUS_META[p.status].tone)}>{STATUS_META[p.status].label} · v{p.version}</span>
              </div>
              <p className="mt-2 text-[11px] text-gray-500">{p.code} · {p.domain}</p>
              <h3 className="text-base font-semibold text-gray-900 dark:text-white">{p.title}</h3>
              <p className="mt-1 line-clamp-2 flex-1 text-sm text-gray-600 dark:text-gray-400">{p.objective}</p>
              <p className="mt-2 text-[11px] text-gray-500">{p.steps.length} étape(s){p.faq.length ? ` · ${p.faq.length} question(s) pour l'assistant` : ""} · {formatDate(p.updatedAt)}</p>
            </Link>
          </li>
        ))}
      </ul>
      {list.length === 0 && <p className="rounded-2xl border border-dashed border-gray-200 px-5 py-10 text-center text-sm text-gray-500 dark:border-gray-700">Aucune fiche ne correspond. Les fiches se construisent au fur et à mesure : commencez par les situations qui posent le plus de questions.</p>}
      <ProcessEditor value={edit} onClose={() => setEdit(null)} />
      <PrintFrame open={print} onClose={() => setPrint(false)} title="Classeur des process">
        {list.map((p, i) => (
          <section key={p.id} className={cn(i < list.length - 1 && "break-after-page")}>
            <PrintHeader title={p.title} sub={<p>{p.code} · {p.scope === "interne" ? "Process interne" : "Process externe"} · {p.domain} · v{p.version} · {STATUS_META[p.status].label}</p>} />
            <div className="mt-3"><ProcessBody p={p} paper /></div>
          </section>
        ))}
      </PrintFrame>
    </div>
  );
}
