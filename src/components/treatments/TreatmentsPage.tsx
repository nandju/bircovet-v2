"use client";

import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import Button from "@/components/ui/button/Button";
import Tabs from "@/components/ui/tabs/Tabs";
import { useDemo } from "@/context/DemoStoreContext";
import { useModal } from "@/hooks/useModal";
import { useNow } from "@/hooks/useNow";
import { PlusIcon } from "@/icons";
import { addDay, courseEnd } from "@/lib/treatments";
import { cn } from "@/utils";
import { useState } from "react";
import PatientTreatmentBoard from "./PatientTreatmentBoard";
import TreatmentCard from "./TreatmentCard";
import TreatmentFormModal from "./TreatmentFormModal";
import TreatmentsSummary from "./TreatmentsSummary";
import PlannedTreatments from "./PlannedTreatments";

export default function TreatmentsPage() {
  const { db, can, today } = useDemo();
  const now = useNow();
  const create = useModal();
  const [tab, setTab] = useState("hospitalisation");
  /** Période affichée : toute la durée, ou un seul jour (aujourd'hui, hier, date choisie). */
  const [period, setPeriod] = useState<"duree" | "jour">("duree");
  const [day, setDay] = useState(today);
  const all = db.treatments ?? [];
  const isActive = (c: (typeof all)[number]) => c.status === "actif" && courseEnd(c) >= today;
  const onDay = (c: (typeof all)[number]) => c.startDate <= day && courseEnd(c) >= day;
  const planned = all.filter((c) => c.status === "prevu");
  const list = all.filter((c) => (tab === "prevus" ? false : tab === "termines" ? !isActive(c) && c.status !== "prevu" : period === "jour" ? onDay(c) && c.setting === tab && (c.status === "actif" || day < today) : isActive(c) && c.setting === tab));
  const yesterday = addDay(today, -1);
  const pick = (p: "duree" | "jour", d = today) => {
    setPeriod(p);
    setDay(d);
  };
  const chip = (on: boolean) => cn("rounded-lg px-3 py-1.5 text-sm font-medium", on ? "bg-brand-500 text-white" : "border border-gray-200 text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5");
  return (
    <div className="space-y-4 md:space-y-6">
      <PageBreadcrumb
        pageTitle="Suivi des traitements"
        subtitle="Prises faites en clinique par l'équipe, prises confirmées à domicile par les propriétaires, et évolution"
        actions={(can("hospitalisation", "update") || can("consultations", "create")) && <Button size="sm" startIcon={<PlusIcon />} onClick={create.openModal}>Nouveau traitement</Button>}
      />
      <TreatmentsSummary now={now} />
      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { key: "hospitalisation", label: "En clinique", count: all.filter((c) => isActive(c) && c.setting === "hospitalisation").length },
          { key: "domicile", label: "À domicile", count: all.filter((c) => isActive(c) && c.setting === "domicile").length },
          { key: "prevus", label: "À mettre en place", count: planned.length },
          { key: "termines", label: "Terminés / arrêtés", count: all.filter((c) => !isActive(c) && c.status !== "prevu").length },
        ]}
      />
      {tab !== "termines" && tab !== "prevus" && (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Période affichée">
          <button type="button" className={chip(period === "duree")} onClick={() => pick("duree")}>Toute la durée</button>
          <button type="button" className={chip(period === "jour" && day === today)} onClick={() => pick("jour", today)}>Aujourd&apos;hui</button>
          <button type="button" className={chip(period === "jour" && day === yesterday)} onClick={() => pick("jour", yesterday)}>Hier</button>
          <label className={cn(chip(period === "jour" && day !== today && day !== yesterday), "flex items-center gap-2")}>
            <span>Date</span>
            <input type="date" aria-label="Choisir une date" max={today} className="bg-transparent text-sm outline-none" value={period === "jour" ? day : ""} onChange={(e) => e.target.value && pick("jour", e.target.value)} />
          </label>
          <span className="text-theme-xs text-gray-500">{period === "duree" ? "Traitements en cours, sur toute leur durée" : "Seulement les molécules prévues ce jour-là"}</span>
        </div>
      )}
      {tab === "prevus" ? (
        <PlannedTreatments list={planned} />
      ) : tab === "termines" ? (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {list.map((c) => <TreatmentCard key={c.id} c={c} now={now} />)}
        </div>
      ) : (
        <div className="space-y-4">
          {[...new Set(list.map((c) => c.patientId))].map((pid) => <PatientTreatmentBoard key={pid} courses={list.filter((c) => c.patientId === pid)} now={now} overview={period === "duree"} fixedDay={period === "jour" ? day : undefined} />)}
        </div>
      )}
      {list.length === 0 && !(tab === "prevus" && planned.length) && <p className="rounded-2xl border border-dashed border-gray-200 px-5 py-10 text-center text-sm text-gray-500 dark:border-gray-700">{period === "jour" && tab !== "termines" ? "Aucun traitement prévu ce jour-là." : "Aucun traitement dans cette liste."}</p>}
      <TreatmentFormModal isOpen={create.isOpen} onClose={create.closeModal} preset={tab === "domicile" ? { setting: "domicile" } : tab === "hospitalisation" ? { setting: "hospitalisation" } : undefined} />
    </div>
  );
}
