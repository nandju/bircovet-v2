"use client";

import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import Tabs from "@/components/ui/tabs/Tabs";
import { useDemo } from "@/context/DemoStoreContext";
import { useState } from "react";
import FarmGuides from "./FarmGuides";
import FeedMixer from "./FeedMixer";
import IngredientLibrary from "./IngredientLibrary";
import RuminantRation from "./RuminantRation";

/** Alimentation du bétail : ration des ruminants, formulation d'aliment, matières premières, méthodes et conseils. */
export default function FarmFeedPage() {
  const { db } = useDemo();
  const [tab, setTab] = useState("ruminants");
  return (
    <div className="space-y-4">
      <PageBreadcrumb pageTitle="Alimentation du bétail" subtitle="Rations des ruminants, aliments pour volailles et porcs, méthodes (ensilage, paille traitée, blocs) et conseils à remettre aux éleveurs" trail={[{ label: "Exploitations", href: "/exploitations" }]} />
      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { key: "ruminants", label: "Ration des ruminants" },
          { key: "melange", label: "Formuler un aliment (volailles, porcs)" },
          { key: "guides", label: "Méthodes, conseils et rations", count: (db.farmRations ?? []).length || undefined },
          { key: "matieres", label: "Matières premières", count: (db.feedIngredients ?? []).filter((i) => i.active).length },
        ]}
      />
      {tab === "ruminants" && <RuminantRation />}
      {tab === "melange" && <FeedMixer />}
      {tab === "guides" && <FarmGuides />}
      {tab === "matieres" && <IngredientLibrary />}
      <p className="text-theme-xs text-gray-500">Besoins et valeurs des aliments : repères moyens des tables d&apos;alimentation tropicales (UF, MAD, énergie métabolisable), simplifiés. Ils donnent un point de départ ; la ration s&apos;ajuste ensuite selon l&apos;état des animaux, la production et l&apos;analyse des aliments.</p>
    </div>
  );
}
