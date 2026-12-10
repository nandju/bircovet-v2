"use client";

import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import Tabs from "@/components/ui/tabs/Tabs";
import { useDemo } from "@/context/DemoStoreContext";
import { useQueryParam } from "@/hooks/useQueryFlag";
import { useState } from "react";
import FollowUpPlans from "./FollowUpPlans";
import FollowUpQueue, { useDueTouches } from "./FollowUpQueue";
import FollowUpTemplates from "./FollowUpTemplates";
import ProspectsBoard from "./ProspectsBoard";
import NewsModal from "./NewsModal";
import { StartPlanModal } from "./FollowUpModals";
import Button from "@/components/ui/button/Button";

type Tab = "relances" | "prospects" | "parcours" | "modeles";

/** Suivi client : relances automatiques J0 → J120 → tous les 4-6 mois, et entonnoir des prospects. */
export default function FollowUpPage() {
  const { db, today } = useDemo();
  const initial = (useQueryParam("onglet") as Tab | null) ?? "relances";
  const [tab, setTab] = useState<Tab>(initial);
  const [news, setNews] = useState(false);
  const [startOpen, setStartOpen] = useState(false);
  const due = useDueTouches(0).length;
  const prospectsDue = (db.prospects ?? []).filter((p) => ["nouveau", "contacte", "besoin_identifie", "proposition"].includes(p.stage) && p.nextActionDate && p.nextActionDate <= today).length;
  return (
    <div className="space-y-4 md:space-y-6">
      <PageBreadcrumb pageTitle="Suivi client" subtitle="Relances après chaque action, prospects et messages types" trail={[{ label: "Relation client", href: "/relation-client" }]} />
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={() => setNews(true)}>Prendre des nouvelles d&apos;un client</Button>
        <Button size="sm" variant="outline" onClick={() => setStartOpen(true)}>Démarrer un suivi lié à une action</Button>
      </div>
      <NewsModal isOpen={news} onClose={() => setNews(false)} />
      <StartPlanModal isOpen={startOpen} onClose={() => setStartOpen(false)} />
      <Tabs
        tabs={[
          { key: "relances", label: "Relances à faire", count: due },
          { key: "prospects", label: "Prospects", count: prospectsDue },
          { key: "parcours", label: "Parcours de suivi" },
          { key: "modeles", label: "Messages et cadence" },
        ]}
        active={tab}
        onChange={(k) => setTab(k as Tab)}
      />
      {tab === "relances" && <FollowUpQueue />}
      {tab === "prospects" && <ProspectsBoard />}
      {tab === "parcours" && <FollowUpPlans />}
      {tab === "modeles" && <FollowUpTemplates />}
    </div>
  );
}
