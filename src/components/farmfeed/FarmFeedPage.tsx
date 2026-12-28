"use client";

import AnimalSwitch from "@/components/common/AnimalSwitch";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import Tabs from "@/components/ui/tabs/Tabs";
import { useDemo } from "@/context/DemoStoreContext";
import { useState } from "react";
import DailyRation from "./DailyRation";
import FarmGuides from "./FarmGuides";
import HorseRation from "./HorseRation";
import FeedMixer from "./FeedMixer";
import IngredientLibrary from "./IngredientLibrary";
import RuminantRation from "./RuminantRation";

/** Alimentation du bétail : ration des ruminants, formulation d'aliment, matières premières, méthodes et conseils. */
export default function FarmFeedPage() {
  const { db } = useDemo();
  const [tab, setTab] = useState("ruminants");
  return (
    <div className="space-y-4">
      <PageBreadcrumb pageTitle="Alimentation du bétail" subtitle="Rations des ruminants et du cheval, aliments pour volailles, porcs et lapins, ration du jour et eau, méthodes (ensilage, paille traitée, blocs) et conseils à remettre aux éleveurs" trail={[{ label: "Exploitations", href: "/exploitations" }]} />
      <AnimalSwitch page="alimentation" farm />
      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { key: "ruminants", label: "Ration des ruminants" },
          { key: "melange", label: "Formuler un aliment (volailles, porcs, lapins)" },
          { key: "cheval", label: "Cheval" },
          { key: "jour", label: "Ration du jour et eau" },
          { key: "guides", label: "Méthodes, conseils et rations", count: (db.farmRations ?? []).length || undefined },
          { key: "matieres", label: "Matières premières", count: (db.feedIngredients ?? []).filter((i) => i.active).length },
        ]}
      />
      {tab === "ruminants" && <RuminantRation />}
      {tab === "melange" && <FeedMixer />}
      {tab === "cheval" && <HorseRation />}
      {tab === "jour" && <DailyRation />}
      {tab === "guides" && <FarmGuides />}
      {tab === "matieres" && <IngredientLibrary />}
      <p className="text-theme-xs text-gray-500">Valeurs des matières premières : tables Feedipedia (INRAE, CIRAD, AFZ, FAO) quand la source est indiquée, sinon repères indicatifs à vérifier. Besoins : Lebas (FAO) pour le lapin, NRC via le Merck Veterinary Manual pour le cheval, repères courants pour les autres. Ils donnent un point de départ ; la ration s&apos;ajuste ensuite selon l&apos;état des animaux, la production et l&apos;analyse des aliments.</p>
    </div>
  );
}
