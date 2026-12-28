"use client";

import AnimalSwitch from "@/components/common/AnimalSwitch";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import Button from "@/components/ui/button/Button";
import Zone, { zoneOpen } from "@/components/common/Zone";
import Tabs from "@/components/ui/tabs/Tabs";
import { useDemo } from "@/context/DemoStoreContext";
import { useToast } from "@/context/ToastContext";
import { useQueryParam } from "@/hooks/useQueryFlag";
import { loadCiqual, type Ciqual, type CiqualFood } from "@/lib/ciqual";
import { useEffect, useState } from "react";
import CiqualBrowser from "./CiqualBrowser";
import FoodLibrary from "./FoodLibrary";
import HomeRation, { addFoods, EMPTY_HOME } from "./HomeRation";
import NutritionReference from "./NutritionReference";
import RationCalculator from "./RationCalculator";

/** Alimentation du chien et du chat : croquettes et pâtées, ration ménagère, ingrédients Ciqual, repères. */
export default function NutritionPage() {
  const { db } = useDemo();
  const toast = useToast();
  const asked = useQueryParam("onglet");
  const [tab, setTab] = useState(asked === "menagere" ? "menagere" : "ration");
  const [foodId, setFoodId] = useState("");
  // Gardés ici : changer d'onglet ne perd ni la ration en cours, ni les aliments cochés.
  const [home, setHome] = useState(EMPTY_HOME);
  const [picked, setPicked] = useState<string[]>([]);
  const [ciqual, setCiqual] = useState<Ciqual | null>(null);
  const [failed, setFailed] = useState(false);
  const needs = tab === "menagere" || tab === "ingredients";
  useEffect(() => {
    if (!needs || ciqual || failed) return;
    let on = true;
    loadCiqual().then((x) => on && setCiqual(x), () => on && setFailed(true));
    return () => { on = false; };
  }, [needs, ciqual, failed]);
  const use = (foods: CiqualFood[]) => {
    if (!ciqual) return;
    const r = addFoods(ciqual, home.items, foods);
    setHome({ ...home, items: r.items });
    setPicked([]);
    if (r.refused.length) toast.show("error", `Toxique, non ajouté : ${r.refused.map((f) => f.name).join(", ")}.`);
    if (r.added || !r.refused.length) setTab("menagere");
  };
  return (
    <div className="space-y-4">
      <PageBreadcrumb pageTitle="Alimentation chien et chat" subtitle="Besoin énergétique, besoins nutritionnels, quantité d'aliment et aliments conseillés" trail={[{ label: "Toutes espèces", href: "/alimentation" }]} />
      <AnimalSwitch page="alimentation" farm={false} />
      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { key: "ration", label: "Calcul de ration" },
          ...(zoneOpen("z:ration-menagere") ? [{ key: "menagere", label: "Ration ménagère" }] : []),
          ...(zoneOpen("z:ciqual") ? [{ key: "ingredients", label: "Ingrédients" }] : []),
          ...(zoneOpen("z:base-aliments") ? [{ key: "aliments", label: "Base des aliments", count: (db.petFoods ?? []).filter((f) => f.active).length }] : []),
          { key: "reperes", label: "Repères et sources" },
        ]}
      />
      {tab === "ration" && <RationCalculator initialFoodId={foodId} />}
      {needs && !ciqual && (failed
        ? <div className="rounded-2xl border border-gray-200 p-6 text-sm dark:border-gray-800"><p>La table des aliments n&apos;a pas pu être chargée. Elle demande une connexion la première fois.</p><Button size="sm" className="mt-3" onClick={() => setFailed(false)}>Réessayer</Button></div>
        : <p className="p-6 text-sm text-gray-500" role="status">Chargement de la table des aliments…</p>)}
      {tab === "menagere" && ciqual && <Zone id="z:ration-menagere"><HomeRation c={ciqual} draft={home} setDraft={setHome} /></Zone>}
      {tab === "ingredients" && ciqual && <Zone id="z:ciqual"><CiqualBrowser c={ciqual} picked={picked} setPicked={setPicked} onUse={use} /></Zone>}
      {tab === "aliments" && <Zone id="z:base-aliments"><FoodLibrary onUse={(id) => { setFoodId(id); setTab("ration"); }} /></Zone>}
      {tab === "reperes" && <NutritionReference />}
    </div>
  );
}
