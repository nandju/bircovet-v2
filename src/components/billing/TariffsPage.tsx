"use client";
import { SpeciesFilter } from "@/components/common/SpeciesTags";
import { bySpecies, COMMON, passesFilter, speciesText } from "@/lib/speciesTag";
import { Spotlight } from "@/components/common/WorkTools";

import EmptyState from "@/components/common/EmptyState";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import Panel from "@/components/common/Panel";
import SearchInput from "@/components/common/SearchInput";
import DataTable from "@/components/tables/DataTable";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { PlusIcon } from "@/icons";
import { formatXOF } from "@/lib/format";
import { loadTariffExamples } from "@/lib/services/tariffService";
import {
  packageSummary,
  PHASES,
  searchTariffs,
  tariffCategoryLabel,
} from "@/lib/tariffs";
import type { ActTariff, CarePackage } from "@/lib/types";
import { cn } from "@/utils";
import { useState } from "react";
import { sortSteps, whenText } from "@/lib/stagedProtocol";
import ProtocolEditorModal from "./ProtocolEditorModal";
import QuickQuoteModal from "./QuickQuoteModal";
import { PackageModal, TariffModal } from "./TariffModals";

type Tab = "forfaits" | "actes";

/** Tarifs des actes et forfaits : prix, limites de négociation, devis rapide. */
export default function TariffsPage() {
  const { db, run, user } = useDemo();
  const isDg = user?.roleId === "dg";
  const [tab, setTab] = useState<Tab>("forfaits");
  const [q, setQ] = useState("");
  const [editAct, setEditAct] = useState<ActTariff | "new" | null>(null);
  const [editPkg, setEditPkg] = useState<CarePackage | "new" | null>(null);
  const [quote, setQuote] = useState<CarePackage | "any" | null>(null);
  const [proto, setProto] = useState<CarePackage | "new" | null>(null);
  const [sp, setSp] = useState("");
  const hits = searchTariffs(db, q);
  const found = { ...hits, packages: bySpecies(hits.packages, (p) => p.species, sp).filter((p) => passesFilter(p.species, sp)) };
  const chosen = sp && sp !== COMMON ? [sp] : undefined;
  const empty = !(db.tariffs ?? []).length && !(db.carePackages ?? []).length;
  const range = (t: ActTariff) => {
    const ps = [t.price, ...t.variants.map((v) => v.price)];
    const lo = Math.min(...ps);
    const hi = Math.max(...ps);
    return lo === hi ? formatXOF(lo) : `${formatXOF(lo)} à ${formatXOF(hi)}`;
  };

  return (
    <div className="space-y-4">
      <Spotlight/>
      <PageBreadcrumb
        pageTitle="Tarifs des actes et forfaits"
        subtitle="Le prix de chaque acte, la limite de négociation, et des forfaits complets (avant, pendant, après) pour répondre en un instant à un client"
        trail={[{ label: "Facturation", href: "/facturation" }]}
        actions={
          <span className="flex flex-wrap gap-2">
            {!empty && (
              <Button size="sm" onClick={() => setQuote("any")}>
                Devis rapide
              </Button>
            )}
            {isDg && tab === "forfaits" && <Button size="sm" variant="outline" startIcon={<PlusIcon />} onClick={() => setProto("new")}>Protocole par étapes</Button>}
            {isDg && (
              <Button
                size="sm"
                variant="outline"
                startIcon={<PlusIcon />}
                onClick={() =>
                  tab === "actes" ? setEditAct("new") : setEditPkg("new")
                }
              >
                {tab === "actes" ? "Nouvel acte" : "Nouveau forfait"}
              </Button>
            )}
          </span>
        }
      />

      {empty ? (
        <Panel>
          <EmptyState
            title="Aucun tarif pour l'instant"
            description={
              isDg
                ? "Saisissez vos actes (prix et prix plancher), puis composez vos forfaits. Pour aller vite, chargez des exemples (castration, ovariectomie, amputation…) et remplacez leurs prix par les vôtres."
                : "Le DG n'a pas encore saisi les tarifs des actes."
            }
            action={
              isDg && (
                <span className="flex flex-wrap justify-center gap-2">
                  <Button size="sm" onClick={() => run(loadTariffExamples, {})}>
                    Charger les exemples
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setProto("new")}>Créer un protocole par étapes</Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setTab("actes");
                      setEditAct("new");
                    }}
                  >
                    Saisir un premier acte
                  </Button>
                </span>
              )
            }
          />
        </Panel>
      ) : (
        <Panel>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-1.5" role="tablist" aria-label="Affichage">
              {(["forfaits", "actes"] as const).map((k) => (
                <button
                  key={k}
                  role="tab"
                  aria-selected={tab === k}
                  onClick={() => setTab(k)}
                  className={cn(
                    "rounded-full px-3.5 py-1.5 text-theme-sm font-medium",
                    tab === k
                      ? "bg-brand-500 text-white"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-white/10 dark:text-gray-300",
                  )}
                >
                  {k === "forfaits"
                    ? `Forfaits (${found.packages.length})`
                    : `Actes (${found.tariffs.length})`}
                </button>
              ))}
            </div>
            <span className="flex flex-wrap items-center gap-2">
            {tab === "forfaits" && <SpeciesFilter value={sp} onChange={setSp} extra={(db.carePackages ?? []).flatMap((p) => p.species ?? [])} />}
            <SearchInput
              value={q}
              onChange={setQ}
              placeholder="Castration, amputation, radio…"
            />
            </span>
          </div>

          {tab === "forfaits" ? (
            found.packages.length ? (
              <div className="grid gap-3 md:grid-cols-2">
                {found.packages.map((p) => {
                  const s = packageSummary(db, p);
                  return (
                    <article
                      key={p.id}
                      className={cn(
                        "flex flex-col rounded-2xl border border-gray-200 p-4 dark:border-gray-800",
                        p.status !== "actif" && "opacity-60",
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-semibold text-gray-800 dark:text-white/90">
                            {p.name}
                          </h3>
                          <p className="text-theme-xs text-gray-500">
                            {p.code} · {p.steps ? "Protocole par étapes · " : ""}{tariffCategoryLabel(p.category)}
                            {p.status !== "actif" ? " · inactif" : ""}
                          </p>
                          <p className="mt-0.5 text-theme-xs font-medium text-gray-700 dark:text-gray-300">{p.species ? speciesText(p.species) : "Espèce non précisée"}</p>
                        </div>
                        <div className="text-end">
                          <p className="font-semibold text-gray-900 tabular-nums dark:text-white">
                            dès {formatXOF(s.total)}
                          </p>
                          <p className="text-[11px] text-gray-500">
                            plancher {formatXOF(s.floor)}
                            {s.withOptions > s.total
                              ? ` · avec options ${formatXOF(s.withOptions)}`
                              : ""}
                          </p>
                        </div>
                      </div>
                      <ul className="mt-3 flex-1 space-y-1 text-theme-sm">
                        {p.steps && sortSteps(p.steps).map((x) => <li key={x.id}><span className="font-medium text-gray-700 dark:text-gray-300">{whenText(x, p.steps!)} : </span><span className="text-gray-600 dark:text-gray-400">{x.title}</span></li>)}
                        {!p.steps && PHASES.map((ph) => {
                          const ls = p.lines.filter(
                            (l) => l.phase === ph.value,
                          );
                          if (!ls.length) return null;
                          return (
                            <li key={ph.value}>
                              <span className="font-medium text-gray-700 dark:text-gray-300">
                                {ph.label} :{" "}
                              </span>
                              <span className="text-gray-600 dark:text-gray-400">
                                {ls
                                  .map(
                                    (l) =>
                                      `${(l.kind === "acte" ? db.tariffs?.find((t) => t.id === l.refId)?.name : db.products.find((x) => x.id === l.refId)?.name) ?? "?"}${l.qty > 1 ? ` ×${l.qty}` : ""}${l.optional ? " (au choix)" : ""}`,
                                  )
                                  .join(", ")}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          onClick={() => setQuote(p)}
                          disabled={p.status !== "actif"}
                        >
                          Devis rapide
                        </Button>
                        {isDg && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => (p.steps ? setProto(p) : setEditPkg(p))}
                          >
                            Modifier
                          </Button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                title="Aucun forfait ne correspond"
                description={
                  q || sp
                    ? "Essayez un autre mot, ou cherchez dans l'onglet Actes."
                    : "Composez un forfait à partir des actes du tarif."
                }
              />
            )
          ) : (
            <DataTable
              rows={found.tariffs}
              rowKey={(t) => t.id}
              onRowClick={isDg ? (t) => setEditAct(t) : undefined}
              initialSort={{ key: "n", dir: "asc" }}
              columns={[
                {
                  key: "n",
                  header: "Acte",
                  primary: true,
                  sortValue: (t) => t.name,
                  render: (t) => (
                    <span
                      className={cn(
                        "font-medium",
                        t.status !== "actif" && "text-gray-400",
                      )}
                    >
                      {t.name}
                      <span className="block text-[11px] font-normal text-gray-500">
                        {t.code} · par {t.unit}
                        {t.status !== "actif" ? " · inactif" : ""}
                      </span>
                    </span>
                  ),
                },
                {
                  key: "c",
                  header: "Catégorie",
                  sortValue: (t) => tariffCategoryLabel(t.category),
                  render: (t) => tariffCategoryLabel(t.category),
                  hideOnMobile: true,
                },
                {
                  key: "p",
                  header: "Prix",
                  align: "end",
                  sortValue: (t) => t.price,
                  render: (t) => range(t),
                },
                {
                  key: "f",
                  header: "Plancher",
                  align: "end",
                  sortValue: (t) => t.floorPrice,
                  render: (t) =>
                    t.variants.length ? (
                      <span className="text-gray-500">selon variante</span>
                    ) : (
                      formatXOF(t.floorPrice)
                    ),
                },
                {
                  key: "m",
                  header: "Négociable",
                  align: "end",
                  hideOnMobile: true,
                  sortValue: (t) =>
                    t.price ? (t.price - t.floorPrice) / t.price : 0,
                  render: (t) =>
                    t.floorPrice >= t.price && !t.variants.length
                      ? "non"
                      : `jusqu'à ${t.price ? Math.round(((t.price - t.floorPrice) / t.price) * 100) : 0} %`,
                },
                {
                  key: "v",
                  header: "Variantes",
                  hideOnMobile: true,
                  render: (t) =>
                    t.variants.length
                      ? t.variants
                          .map((v) => `${v.label} ${formatXOF(v.price)}`)
                          .join(" · ")
                      : "—",
                },
              ]}
            />
          )}
          <p className="mt-4 text-theme-xs text-gray-500">
            Prix plancher : l&apos;équipe peut accorder une remise jusqu&apos;à
            ce prix sans demander d&apos;aval ; en dessous, seul le DG peut
            valider. Les produits gardent leur prix (la délégation de remise
            habituelle s&apos;applique).
            {isDg ? "" : " Seul le DG modifie les tarifs."}
          </p>
        </Panel>
      )}

      <TariffModal
        isOpen={!!editAct}
        tariff={editAct && editAct !== "new" ? editAct : undefined}
        onClose={() => setEditAct(null)}
      />
      {proto && <ProtocolEditorModal species={chosen} pkg={proto === "new" ? undefined : proto} onClose={() => setProto(null)} />}
      <PackageModal
        species={chosen}
        isOpen={!!editPkg}
        pkg={editPkg && editPkg !== "new" ? editPkg : undefined}
        onClose={() => setEditPkg(null)}
      />
      <QuickQuoteModal
        isOpen={!!quote}
        pkg={quote && quote !== "any" ? quote : undefined}
        onClose={() => setQuote(null)}
      />
    </div>
  );
}
