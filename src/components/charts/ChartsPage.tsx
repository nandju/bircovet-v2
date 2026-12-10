"use client";

import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { saveDashboardPrefs } from "@/lib/services/dashboardService";
import { CHARTS, chartAllowed } from "./chartCatalog";

/** Module Graphiques : tous les graphiques disponibles ; un clic les épingle sur l'accueil. */
export default function ChartsPage() {
  const { db, user, run, can } = useDemo();
  const pinned = (db.dashboardPrefs ?? []).find((p) => p.userId === user?.id)?.charts ?? [];
  const list = CHARTS.filter((c) => chartAllowed(c, can));
  const toggle = (key: string) => {
    const on = pinned.includes(key);
    run(saveDashboardPrefs, { charts: on ? pinned.filter((k) => k !== key) : [...pinned, key] });
  };
  return (
    <div className="space-y-4">
      <PageBreadcrumb
        pageTitle="Graphiques"
        subtitle="Épinglez vos graphiques favoris : ils s'affichent sur votre accueil, où vous pouvez les déplacer et choisir leur largeur"
        actions={<Link href="/" className="inline-flex h-9 items-center rounded-lg border border-gray-300 px-3 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300">Retour à l&apos;accueil</Link>}
      />
      <p className="text-theme-sm text-gray-600 dark:text-gray-400">{pinned.length ? `${pinned.length} graphique(s) épinglé(s) sur votre accueil.` : "Aucun graphique épinglé pour l'instant."} Les graphiques déjà prévus sur l&apos;accueil d&apos;une activité n&apos;y sont pas ajoutés deux fois.</p>
      <div className="grid grid-cols-12 gap-4 md:gap-6">
        {list.map((c) => {
          const on = pinned.includes(c.key);
          return (
            <div key={c.key} className="col-span-12 lg:col-span-6">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-theme-xs text-gray-500">{c.desc}</p>
                <Button size="xs" variant={on ? "primary" : "outline"} onClick={() => toggle(c.key)} aria-pressed={on}>
                  {on ? "Épinglé à l'accueil ✓" : "Épingler à l'accueil"}
                </Button>
              </div>
              {c.render()}
            </div>
          );
        })}
      </div>
    </div>
  );
}
