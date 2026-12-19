"use client";

import { waText } from "@/lib/humanText";
import AdviceBlocks from "@/components/advice/AdviceBlocks";
import { adviceTextOf } from "@/lib/adviceFormat";
import { clinicSignature } from "@/lib/messageSignature";

import ComponentCard from "@/components/common/ComponentCard";
import { SelectField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useToast } from "@/context/ToastContext";
import { Link } from "@/i18n/navigation";
import { ADVICE_CATEGORIES, FARM_SPECIES } from "@/lib/advice";
import { userName } from "@/lib/calc";
import { formatDate, normalize } from "@/lib/format";
import { waNumber } from "@/lib/followup";
import { removeFarmRation } from "@/lib/services/farmFeedService";
import type { AdviceCategory } from "@/lib/types";
import { useMemo, useState } from "react";

const CATS: AdviceCategory[] = ["ration", "naissance", "alimentation", "biosecurite", "elevage", "prevention", "pathologie", "reproduction"];

/** Fiches méthodes et conseils d'élevage à remettre à l'éleveur, et rations déjà conseillées. */
export default function FarmGuides() {
  const { db, run, user } = useDemo();
  const toast = useToast();
  const [farmId, setFarmId] = useState("");
  const [species, setSpecies] = useState("");
  const [q, setQ] = useState("");
  const farm = db.farms.find((f) => f.id === farmId);
  const wa = farm?.managerPhone ? waNumber(undefined, farm.managerPhone) : "";
  const list = useMemo(() => {
    const t = normalize(q);
    return (db.adviceTemplates ?? []).filter((a) => a.active && CATS.includes(a.category) && a.species?.some((s) => FARM_SPECIES.includes(s) || (a.category === "naissance" && /chien|chat/i.test(s))) && (!species || a.species?.includes(species)) && (!t || normalize(`${a.title} ${a.body}`).includes(t)));
  }, [db.adviceTemplates, species, q]);
  const rations = (db.farmRations ?? []).filter((r) => !farmId || r.farmId === farmId);
  const copy = (t: string) => {
    void navigator.clipboard?.writeText(t);
    toast.show("success", "Texte copié.");
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-72"><SelectField label="Exploitation" value={farmId} onChange={setFarmId} options={db.farms.filter((f) => f.status === "actif").map((f) => ({ value: f.id, label: `${f.name} · ${f.managerName}` }))} allowEmpty placeholder="Toutes" /></div>
        <div className="w-48"><SelectField label="Espèce" value={species} onChange={setSpecies} options={[...FARM_SPECIES, "Chien", "Chat"].map((s) => ({ value: s, label: s }))} allowEmpty placeholder="Toutes" /></div>
        <input aria-label="Rechercher" className="h-11 w-60 rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700" placeholder="Ensilage, colostrum, urée…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      <ComponentCard collapsible="open" foldKey="farmguides-rations-et-formules-conseillee" title="Rations et formules conseillées" desc={farm ? `Pour ${farm.name}` : "Toutes les exploitations"}>
        {rations.length ? (
          <ul className="divide-y divide-gray-100 dark:divide-gray-800">
            {rations.map((r) => {
              const f = db.farms.find((x) => x.id === r.farmId);
              const n = f?.managerPhone ? waNumber(undefined, f.managerPhone) : "";
              const text = `${f ? `${f.name} — ` : ""}${r.title}${r.groupLabel?" · "+r.groupLabel:""}\n${r.summary}`;
              return (
                <li key={r.id} className="py-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium text-gray-900 dark:text-white">{r.title}{r.groupLabel?" · "+r.groupLabel:""}</p>
                      <p className="text-theme-xs text-gray-500">{r.kind === "ruminant" ? "Ration journalière" : r.kind === "cheval" ? "Ration du cheval" : r.kind === "journaliere" ? "Ration du jour et eau" : "Formule d'aliment"} · {r.target}{f ? ` · ${f.name}` : ""} · {formatDate(r.date.slice(0, 10))}, {userName(db, r.byId)}</p>
                      <p className="mt-1 text-theme-sm text-gray-700 dark:text-gray-300">{r.items.map((i) => `${i.name} ${i.qty.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} ${r.unit === "%" ? "%" : "kg"}`).join(" · ")}</p>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-1">
                      <Button size="xs" variant="outline" onClick={() => copy(text)}>Copier</Button>
                      {n && <a className="inline-flex h-8 items-center rounded-lg border border-success-300 px-2.5 text-theme-xs font-medium text-success-700 hover:bg-success-50 dark:text-success-300" href={`https://wa.me/${n}?text=${waText(text)}`} target="_blank" rel="noreferrer">WhatsApp</a>}
                      {(r.byId === user?.id || user?.roleId === "dg") && <Button size="xs" variant="ghost" onClick={() => run(removeFarmRation, { id: r.id })}>Retirer</Button>}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-gray-500">Aucune ration enregistrée{farm ? " pour cette exploitation" : ""}. Composez-en une dans « Ration des ruminants » ou « Formuler un aliment ».</p>
        )}
      </ComponentCard>

      <ComponentCard collapsible="open" foldKey="farmguides-methodes-et-conseils-a-remettr" title="Méthodes et conseils à remettre" desc="Ensilage, paille traitée, blocs, naissances, biosécurité… Textes de la bibliothèque de conseils, à adapter avant de les remettre." actions={<Link href="/conseils" className="text-theme-sm text-brand-600 hover:underline dark:text-brand-400">Gérer la bibliothèque</Link>}>
        {list.length ? (
          <div className="space-y-5">
            {CATS.map((c) => ({ c, items: list.filter((a) => a.category === c) })).filter((g) => g.items.length).map((g) => (
              <section key={g.c}>
                <h3 className="mb-2 text-theme-xs font-semibold tracking-wide text-gray-500 uppercase">{ADVICE_CATEGORIES[g.c]}</h3>
                <ul className="space-y-2">
                  {g.items.map((a) => {
                    const text = `${adviceTextOf([a])}\n\n${clinicSignature(db)}`;
                    return (
                      <li key={a.id}>
                        <details className="rounded-xl border border-gray-200 p-3 dark:border-gray-800">
                          <summary className="cursor-pointer">
                            <span className="font-medium text-gray-900 dark:text-white">{a.title}</span>
                            <span className="ms-2 text-theme-xs text-gray-500">{a.species?.join(", ")}{a.example ? " · exemple à relire" : ""}</span>
                          </summary>
                          <AdviceBlocks list={[{ id: a.id, body: a.body }]} className="mt-2" />
                          <div className="mt-2 flex flex-wrap gap-2">
                            <Button size="xs" variant="outline" onClick={() => copy(text)}>Copier</Button>
                            {wa && <a className="inline-flex h-8 items-center rounded-lg border border-success-300 px-2.5 text-theme-xs font-medium text-success-700 hover:bg-success-50 dark:text-success-300" href={`https://wa.me/${wa}?text=${waText(text)}`} target="_blank" rel="noreferrer">Envoyer à {farm?.managerName}</a>}
                          </div>
                        </details>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        ) : (
          <p className="text-sm text-gray-500">Aucun conseil ne correspond.</p>
        )}
      </ComponentCard>
    </div>
  );
}
