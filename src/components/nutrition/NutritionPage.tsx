"use client";

import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import Tabs from "@/components/ui/tabs/Tabs";
import { useDemo } from "@/context/DemoStoreContext";
import { useState } from "react";
import FoodLibrary from "./FoodLibrary";
import NutritionReference from "./NutritionReference";
import RationCalculator from "./RationCalculator";

/** Alimentation du chien et du chat : calcul de ration, base des aliments, repères. */
export default function NutritionPage() {
  const { db } = useDemo();
  const [tab, setTab] = useState("ration");
  const [foodId, setFoodId] = useState("");
  return (
    <div className="space-y-4">
      <PageBreadcrumb pageTitle="Alimentation chien et chat" subtitle="Besoin énergétique, besoins nutritionnels, quantité d'aliment et aliments conseillés" trail={[{ label: "Clinique", href: "/consultations" }]} />
      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { key: "ration", label: "Calcul de ration" },
          { key: "aliments", label: "Base des aliments", count: (db.petFoods ?? []).filter((f) => f.active).length },
          { key: "reperes", label: "Repères et sources" },
        ]}
      />
      {tab === "ration" && <RationCalculator initialFoodId={foodId} />}
      {tab === "aliments" && <FoodLibrary onUse={(id) => { setFoodId(id); setTab("ration"); }} />}
      {tab === "reperes" && <NutritionReference />}
    </div>
  );
}
