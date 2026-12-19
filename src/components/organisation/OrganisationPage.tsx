"use client";
import { hasDuty } from "@/lib/permissions";

import AppModal from "@/components/common/AppModal";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { PrintFrame, PrintHeader } from "@/components/print/PrintSheet";
import Button from "@/components/ui/button/Button";
import Tabs from "@/components/ui/tabs/Tabs";
import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { PlusIcon, PrinterIcon } from "@/icons";
import { addDays, formatDate } from "@/lib/format";
import { leaveConflicts, positionsOf, positionsOfUser } from "@/lib/organisation";
import type { PositionInput } from "@/lib/services/organisationService";
import type { OrgPosition } from "@/lib/types";
import { cn } from "@/utils";
import { useState } from "react";
import Interactions from "./Interactions";
import LeavePlan from "./LeavePlan";
import OrgChart from "./OrgChart";
import { DeptChip, Holders, PositionSheet } from "./orgUi";
import PositionEditor, { EMPTY_POSITION } from "./PositionEditor";

type Tab = "organigramme" | "postes" | "conges" | "interactions";
const TITLES: Record<Tab, string> = { organigramme: "Organigramme", postes: "Fiches de poste", conges: "Planning des congés", interactions: "Interactions" };

const toInput = (p: OrgPosition): PositionInput => ({ ...p });

export default function OrganisationPage() {
  const { db, user, today } = useDemo();
  const canEditPositions = user?.roleId === "dg" || hasDuty(db,user,"positions");
  const [tab, setTab] = useState<Tab>("organigramme");
  const [open, setOpen] = useState<OrgPosition | null>(null);
  const [edit, setEdit] = useState<PositionInput | null>(null);
  const [print, setPrint] = useState<"" | Tab | "poste">("");
  const [year, setYear] = useState(Number(today.slice(0, 4)));
  const positions = positionsOf(db);
  const mine = user ? positionsOfUser(db, user.id) : [];
  const soon = leaveConflicts(db, today, addDays(today, 90));
  const current = open ? positions.find((p) => p.id === open.id) ?? null : null;

  return (
    <div className="space-y-4 md:space-y-6">
      <PageBreadcrumb
        pageTitle="Organisation de la clinique"
        subtitle="Organigramme, fiches de poste, planning des congés et interactions"
        actions={
          <>
            <Button size="sm" variant="outline" startIcon={<PrinterIcon />} onClick={() => setPrint(tab)}>Imprimer {TITLES[tab].toLowerCase()}</Button>
            <Link href="/partage" className="inline-flex h-9 items-center rounded-xl border border-gray-300 px-3 text-sm font-medium hover:bg-gray-50 dark:border-gray-700">Importer / exporter</Link>
            {canEditPositions && <Button size="sm" startIcon={<PlusIcon />} onClick={() => setEdit({ ...EMPTY_POSITION, parentId: positions.find((p) => !p.parentId)?.id })}>Ajouter un poste</Button>}
          </>
        }
      />

      {soon.length > 0 && (
        <button type="button" onClick={() => setTab("conges")} className="w-full rounded-2xl bg-error-50 px-4 py-3 text-start text-theme-sm text-error-700 dark:bg-error-500/10 dark:text-error-400">
          <strong>{soon.length} conflit{soon.length > 1 ? "s" : ""} de remplacement dans les 90 prochains jours</strong> — {soon[0].text} (à partir du {formatDate(soon[0].day)}). Voir le planning.
        </button>
      )}

      <Tabs tabs={(Object.keys(TITLES) as Tab[]).map((k) => ({ key: k, label: TITLES[k], count: k === "postes" ? positions.length : undefined }))} active={tab} onChange={(k) => setTab(k as Tab)} />

      {tab === "organigramme" && (
        <section className="rounded-3xl border border-gray-200/70 bg-white p-4 shadow-cliva sm:p-6 dark:border-gray-800 dark:bg-white/3">
          <OrgChart onOpen={setOpen} />
          <p className="mt-4 text-center text-theme-xs text-gray-500">Touchez un poste pour voir sa fiche. « absent » signale un congé en cours.</p>
        </section>
      )}

      {tab === "postes" && (
        <div className="space-y-3">
          {mine.length > 0 && <p className="text-theme-sm text-gray-600 dark:text-gray-400">Votre poste : <strong>{mine.map((p) => p.title).join(", ")}</strong></p>}
          <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
            {positions.map((p) => (
              <article key={p.id} className={cn("rounded-3xl border bg-white p-4 shadow-cliva sm:p-5 dark:bg-white/3", mine.some((x) => x.id === p.id) ? "border-brand-300 dark:border-brand-500/50" : "border-gray-200/70 dark:border-gray-800")}>
                <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-gray-900 dark:text-white">{p.title}</h3>
                    <DeptChip dept={p.department} className="mt-1" />
                  </div>
                  <div className="flex gap-1.5">
                    <Button size="xs" variant="outline" onClick={() => { setOpen(p); setPrint("poste"); }}>Imprimer</Button>
                    {canEditPositions && <Button size="xs" variant="outline" onClick={() => setEdit(toInput(p))}>Modifier</Button>}
                  </div>
                </div>
                <PositionSheet p={p} />
              </article>
            ))}
          </div>
        </div>
      )}

      {tab === "conges" && (
        <section className="rounded-3xl border border-gray-200/70 bg-white p-4 shadow-cliva sm:p-6 dark:border-gray-800 dark:bg-white/3">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-lg border border-gray-300 dark:border-gray-700">
              <button type="button" className="px-3 py-1.5 text-sm" aria-label="Année précédente" onClick={() => setYear(year - 1)}>‹</button>
              <span className="px-2 text-sm font-semibold tabular-nums">{year}</span>
              <button type="button" className="px-3 py-1.5 text-sm" aria-label="Année suivante" onClick={() => setYear(year + 1)}>›</button>
            </div>
            <Link href="/personnel" className="ms-auto inline-flex h-9 items-center rounded-lg bg-brand-500 px-3 text-sm font-medium text-white hover:bg-brand-600">Demander ou valider une absence</Link>
          </div>
          <LeavePlan year={year} />
        </section>
      )}

      {tab === "interactions" && (
        <section className="rounded-3xl border border-gray-200/70 bg-white p-4 shadow-cliva sm:p-6 dark:border-gray-800 dark:bg-white/3">
          <Interactions />
        </section>
      )}

      {current && print !== "poste" && (
        <AppModal
          isOpen
          onClose={() => setOpen(null)}
          size="lg"
          title={current.title}
          footer={
            <>
              <Button variant="outline" startIcon={<PrinterIcon />} onClick={() => setPrint("poste")}>Imprimer la fiche</Button>
              {canEditPositions && <Button onClick={() => { setEdit(toInput(current)); setOpen(null); }}>Modifier</Button>}
            </>
          }
        >
          <div className="mb-3"><Holders p={current} /></div>
          <PositionSheet p={current} />
        </AppModal>
      )}

      <PositionEditor value={edit} onClose={() => setEdit(null)} />

      <PrintFrame open={!!print} onClose={() => { if (print === "poste") setOpen(null); setPrint(""); }} title={print === "poste" ? `Fiche de poste — ${current?.title ?? ""}` : TITLES[(print || "organigramme") as Tab]} landscape={print === "organigramme" || print === "conges"}>
        {print === "organigramme" && (
          <>
            <PrintHeader title="Organigramme" sub={<p>Au {formatDate(today)}</p>} />
            <div className="mt-6"><OrgChart paper /></div>
          </>
        )}
        {print === "conges" && (
          <>
            <PrintHeader title={`Planning des congés ${year}`} sub={<p>Édité le {formatDate(today)}</p>} />
            <div className="mt-4"><LeavePlan year={year} paper /></div>
          </>
        )}
        {print === "interactions" && (
          <>
            <PrintHeader title="Interactions entre postes et partenaires" />
            <div className="mt-4"><Interactions paper /></div>
          </>
        )}
        {print === "postes" &&
          positions.map((p, i) => (
            <section key={p.id} className={cn(i < positions.length - 1 && "break-after-page")}>
              <PrintHeader title="Fiche de poste" sub={<p className="font-semibold">{p.title}</p>} />
              <div className="mt-3"><PositionSheet p={p} paper /></div>
              <SignBlock />
            </section>
          ))}
        {print === "poste" && current && (
          <>
            <PrintHeader title="Fiche de poste" sub={<p className="font-semibold">{current.title}</p>} />
            <div className="mt-3"><PositionSheet p={current} paper /></div>
            <SignBlock />
          </>
        )}
      </PrintFrame>
    </div>
  );
}

function SignBlock() {
  return (
    <div className="mt-8 grid grid-cols-2 gap-8 text-[11px]">
      <p>Le titulaire (lu et approuvé)<br /><br />Date et signature :</p>
      <p>La direction<br /><br />Date et signature :</p>
    </div>
  );
}
