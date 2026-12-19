"use client";
import { hasDuty } from "@/lib/permissions";

import RecordNotFound from "@/components/common/RecordNotFound";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { PrintFrame, PrintHeader } from "@/components/print/PrintSheet";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useRouter } from "@/i18n/navigation";
import { PrinterIcon } from "@/icons";
import { userName } from "@/lib/calc";
import { formatDate } from "@/lib/format";
import { deleteProcess, setProcessStatus, type ProcessInput } from "@/lib/services/organisationService";
import { useState } from "react";
import ProcessEditor from "./ProcessEditor";
import { ProcessBody, STATUS_META } from "./processUi";

export default function ProcessDetail({ id }: { id: string }) {
  const { db, run, user } = useDemo();
  const router = useRouter();
  const [edit, setEdit] = useState<ProcessInput | null>(null);
  const [print, setPrint] = useState(false);
  const p = (db.processes ?? []).find((x) => x.id === id);
  if (!p) return <RecordNotFound what="Fiche" href="/processus" list="processus" />;
  const isDG = user?.roleId === "dg";
  const canEdit = user?.roleId !== "confrere";
  return (
    <div className="space-y-4 md:space-y-6">
      <PageBreadcrumb
        pageTitle={p.title}
        subtitle={`${p.code} · ${p.scope === "interne" ? "Process interne" : "Process externe"} · ${p.domain} · version ${p.version} du ${formatDate(p.updatedAt)}`}
        trail={[{ label: "Fiches de process", href: "/processus" }]}
        actions={
          <>
            <Button size="sm" variant="outline" startIcon={<PrinterIcon />} onClick={() => setPrint(true)}>Imprimer</Button>
            {canEdit && <Button size="sm" variant="outline" onClick={() => setEdit({ ...p })}>Modifier</Button>}
            {(isDG || (p.scope==="interne"&&hasDuty(db,user,"processes"))) && p.status !== "valide" && <Button size="sm" onClick={() => run(setProcessStatus, { id: p.id, status: "valide" })}>Valider</Button>}
            {(isDG || (p.scope==="interne"&&hasDuty(db,user,"processes"))) && p.status === "valide" && <Button size="sm" variant="ghost" onClick={() => run(setProcessStatus, { id: p.id, status: "archive" })}>Archiver</Button>}
            {p.status === "brouillon" && (isDG || p.authorId === user?.id) && <Button size="sm" variant="ghost" onClick={() => { if (run(deleteProcess, { id: p.id }).ok) router.push("/processus"); }}>Supprimer</Button>}
          </>
        }
      />
      {p.status !== "valide" && (
        <p className="rounded-2xl bg-warning-50 px-4 py-3 text-theme-sm text-warning-700 dark:bg-warning-500/10 dark:text-warning-400">
          {p.status === "brouillon" ? "Brouillon : la direction doit valider cette fiche avant qu'elle serve de référence. L'assistant précise qu'elle n'est pas validée." : "Fiche archivée : elle n'est plus utilisée par l'assistant."}
        </p>
      )}
      <article className="rounded-3xl border border-gray-200/70 bg-white p-5 shadow-cliva dark:border-gray-800 dark:bg-white/3">
        <ProcessBody p={p} />
        <p className="mt-6 text-theme-xs text-gray-500">
          <span className={STATUS_META[p.status].tone}>{STATUS_META[p.status].label}</span> · rédigée par {userName(db, p.authorId)}{p.validatedById ? ` · validée par ${userName(db, p.validatedById)}` : ""}{p.keywords.length ? ` · mots-clés : ${p.keywords.join(", ")}` : ""}
        </p>
      </article>
      <ProcessEditor value={edit} onClose={() => setEdit(null)} />
      <PrintFrame open={print} onClose={() => setPrint(false)} title={p.title}>
        <PrintHeader title={p.title} sub={<p>{p.code} · {p.scope === "interne" ? "Process interne" : "Process externe"} · {p.domain} · v{p.version}</p>} />
        <div className="mt-3"><ProcessBody p={p} paper /></div>
      </PrintFrame>
    </div>
  );
}
