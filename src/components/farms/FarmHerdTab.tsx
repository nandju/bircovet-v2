"use client";
import { FarmIcon } from "./FarmIcon";
import { HerdEditor } from "@/components/common/WorkTools";

/**
 * v104 : le cheptel en un seul endroit, espèce par espèce. Lots et effectifs, animaux identifiés (catégorie, sexe,
 * âge, mère, petits), dernier poids et poids moyens. On identifie un animal ou une liste, on mesure, on traite un groupe.
 */
import ComponentCard from "@/components/common/ComponentCard";
import FarmAnimalModal from "@/components/care/FarmAnimalModal";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { HERD, speciesOf } from "@/lib/farmProfile";
import { formatDate } from "@/lib/format";
import { ageOf, categoryOf, herdGroups, HERD_CATEGORY_LABEL, lastWeight, parseAnimalList } from "@/lib/herd";
import { registerFarmAnimal, registerFarmAnimals } from "@/lib/services/careService";
import { currentHeadcount } from "@/lib/services/farmsService";
import type { Farm, HerdCategory } from "@/lib/types";
import { useState } from "react";
import type { GroupTreatmentPreset } from "./GroupTreatmentModal";

const inp = "h-9 rounded-lg border border-gray-300 bg-transparent px-2.5 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";
const fmtKg = (n?: number) => (n === undefined ? "—" : `${n.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} kg`);
const CATS = Object.keys(HERD_CATEGORY_LABEL) as HerdCategory[];

export default function FarmHerdTab({ farm: f, onTreat, onAddLot, onCount }: { farm: Farm; onTreat: (p: GroupTreatmentPreset) => void; onAddLot: (species: string) => void; onCount: (lotId: string) => void }) {
  const { run, today, can } = useDemo();
  const edit = can("exploitations", "update");
  const groups = herdGroups(f);
  const [sheet, setSheet] = useState<string | null>(null);
  const [species, setSpecies] = useState<string>(groups[0]?.species ?? "Caprin");
  const blank = { tag: "", name: "", sex: "", category: "", birthDate: "", ageText: "", motherId: "", lotId: "" };
  const [a, setA] = useState(blank);
  const [bulk, setBulk] = useState("");
  const [showBulk, setShowBulk] = useState(false);
  const [filter, setFilter] = useState<Record<string, string>>({});
  const females = (sp: string) => (f.animals ?? []).filter((x) => x.status === "present" && speciesOf(x.species) === sp && (x.sex === "femelle" || x.category === "reproductrice"));
  const parsed = bulk.trim() ? parseAnimalList(bulk, species, f.animals ?? []) : null;

  const addOne = () => {
    const r = run(registerFarmAnimal, { farmId: f.id, animal: { tag: a.tag, name: a.name || undefined, species, sex: (a.sex || undefined) as "male" | "femelle" | undefined, category: (a.category || undefined) as HerdCategory | undefined, birthDate: a.birthDate || undefined, ageText: a.ageText || undefined, motherId: a.motherId || undefined, lotId: a.lotId || undefined } });
    if (r.ok) setA({ ...blank, sex: a.sex, category: a.category, lotId: a.lotId });
  };
  const addBulk = () => {
    if (!parsed || parsed.errors.length) return;
    if (run(registerFarmAnimals, { farmId: f.id, animals: parsed.rows }).ok) { setBulk(""); setShowBulk(false); }
  };

  return (
    <div className="space-y-4" data-testid="farm-herd">
      {groups.length === 0 && <p className="rounded-2xl bg-gray-50 px-4 py-3 text-sm text-gray-600 dark:bg-white/5 dark:text-gray-300">Aucun animal enregistré. Ajoutez un lot (effectif) ou identifiez des animaux ci-dessous.</p>}

      {groups.map((h) => {
        const fc = filter[h.species] ?? "";
        const list = h.animals.filter((x) => !fc || categoryOf(x) === fc).sort((x, y) => categoryOf(x).localeCompare(categoryOf(y)) || x.tag.localeCompare(y.tag, "fr", { numeric: true }));
        const repro = h.byCategory.find((c) => c.category === "reproductrice")?.count ?? 0;
        const young = h.byCategory.find((c) => c.category === "jeune")?.count ?? 0;
        return (
          <ComponentCard key={h.species} collapsible="open" foldKey={`herd-${h.species}`} title={h.species} desc={`${h.total.toLocaleString("fr-FR")} animal(aux) : ${h.lots.length} lot(s), ${h.animals.length} identifié(s)`}
            actions={edit ? <div className="flex flex-wrap gap-2"><Button size="xs" variant="outline" onClick={() => onTreat({ farmId: f.id, species: h.species })}>Traiter un groupe</Button><Button size="xs" variant="outline" onClick={() => onAddLot(h.species)}>+ Lot</Button></div> : undefined}>
            <div className="space-y-4">
              <HerdEditor farm={f} species={h.species}/>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5" data-testid="herd-figures">
                {[
                  ["Effectif total", h.total.toLocaleString("fr-FR")],
                  ["Reproductrices identifiées", String(repro)],
                  ["Jeunes identifiés", String(young)],
                  ["Animaux identifiés", String(h.animals.length)],
                  ["Poids moyen", h.avgKg !== undefined ? fmtKg(h.avgKg) : "—"],
                ].map(([l, val]) => (
                  <div key={l} className="rounded-xl bg-gray-50 p-3 dark:bg-white/3">
                    <p className="text-theme-xs text-gray-500"><FarmIcon label={l} />{l}</p>
                    <p className="text-lg font-semibold tabular-nums text-gray-800 dark:text-white/90">{val}</p>
                  </div>
                ))}
              </div>
              {h.byCategory.some((c) => c.avgKg !== undefined) && (
                <p className="text-theme-xs text-gray-600 dark:text-gray-400">
                  Poids moyen par catégorie : {h.byCategory.filter((c) => c.avgKg !== undefined).map((c) => `${HERD_CATEGORY_LABEL[c.category].toLowerCase()} ${fmtKg(c.avgKg)} (${c.weighed} pesé${c.weighed > 1 ? "s" : ""} ou estimé${c.weighed > 1 ? "s" : ""})`).join(" · ")}
                </p>
              )}

              {h.lots.length > 0 && (
                <div>
                  <p className="mb-1 text-sm font-semibold text-gray-800 dark:text-white/90">Lots</p>
                  <ul className="divide-y divide-gray-100 rounded-xl border border-gray-100 dark:divide-gray-800 dark:border-gray-800">
                    {h.lots.map((l) => (
                      <li key={l.id} className="flex flex-wrap items-center gap-3 px-3 py-2 text-sm">
                        <span className="min-w-0 flex-1"><span className="font-medium">{l.name}</span> <span className="text-theme-xs text-gray-500">{[l.category, l.ageRange, l.buildingId ? f.buildings.find((b) => b.id === l.buildingId)?.name : undefined].filter(Boolean).join(" · ")}</span></span>
                        <span className="tabular-nums font-semibold">{currentHeadcount(f, l.id).toLocaleString("fr-FR")} têtes</span>
                        {edit && <Button size="xs" variant="ghost" onClick={() => onCount(l.id)}>Compter</Button>}
                        {edit && <Button size="xs" variant="ghost" onClick={() => onTreat({ farmId: f.id, lotId: l.id })}>Traiter ce lot</Button>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div>
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-gray-800 dark:text-white/90">Animaux identifiés</p>
                  {h.animals.length > 0 && (
                    <div className="flex flex-wrap gap-1" role="group" aria-label="Catégorie">
                      {["", ...h.byCategory.map((c) => c.category)].map((c) => (
                        <button key={c || "all"} type="button" aria-pressed={fc === c} onClick={() => setFilter({ ...filter, [h.species]: c })} className={`rounded-full px-2.5 py-1 text-theme-xs font-medium ${fc === c ? "bg-brand-500 text-white" : "bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-300"}`}>
                          {c ? `${HERD_CATEGORY_LABEL[c as HerdCategory]} (${h.byCategory.find((x) => x.category === c)?.count})` : `Tous (${h.animals.length})`}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                {list.length > 0 ? (
                  <div className="custom-scrollbar overflow-x-auto">
                    <table className="w-full min-w-[720px] text-theme-sm" data-testid="herd-table">
                      <thead className="text-theme-xs text-gray-500">
                        <tr className="border-b border-gray-100 text-start dark:border-gray-800">
                          <th className="py-2 text-start font-medium">N°</th><th className="text-start font-medium">Catégorie</th><th className="text-start font-medium">Sexe</th><th className="text-start font-medium">Âge</th><th className="text-start font-medium">Mère · petits</th><th className="text-end font-medium">Dernier poids</th><th className="text-end font-medium">Mensurations</th><th />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                        {list.map((x) => {
                          const w = lastWeight(x);
                          const m = (x.measures ?? []).find((y) => y.chestCm || y.lengthCm);
                          const mother = x.motherId ? (f.animals ?? []).find((y) => y.id === x.motherId) : undefined;
                          const kids = h.youngPerMother.get(x.id) ?? 0;
                          return (
                            <tr key={x.id}>
                              <td className="py-1.5"><span className="font-medium">{x.tag}</span>{x.name ? <span className="text-theme-xs text-gray-500"> · {x.name}</span> : null}</td>
                              <td>{HERD_CATEGORY_LABEL[categoryOf(x)]}</td>
                              <td>{x.sex === "femelle" ? "F" : x.sex === "male" ? "M" : "—"}</td>
                              <td className="tabular-nums">{ageOf(x, today)}</td>
                              <td className="text-theme-xs">{mother ? `mère n° ${mother.tag}` : ""}{kids ? `${mother ? " · " : ""}${kids} petit${kids > 1 ? "s" : ""}` : ""}{!mother && !kids ? "—" : ""}</td>
                              <td className="text-end tabular-nums">{w ? <>{w.estimated ? "≈ " : ""}{fmtKg(w.kg)} <span className="text-[11px] text-gray-500">{formatDate(w.date)}</span></> : "—"}</td>
                              <td className="text-end tabular-nums text-theme-xs">{m ? [m.chestCm && `TP ${m.chestCm}`, m.lengthCm && `L ${m.lengthCm}`, m.heightCm && `H ${m.heightCm}`].filter(Boolean).join(" · ") + " cm" : "—"}</td>
                              <td className="text-end"><Button size="xs" variant="outline" onClick={() => setSheet(x.id)}>{edit ? "Peser · mesurer" : "Fiche"}</Button></td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-theme-xs text-gray-500">Aucun animal identifié dans cette espèce.</p>
                )}
              </div>
            </div>
          </ComponentCard>
        );
      })}

      {edit && (
        <ComponentCard title="Identifier des animaux" desc="Un animal à la fois, ou une liste copiée d'un cahier ou d'Excel" collapsible="open" foldKey="herd-identify">
          <div className="space-y-3" data-testid="herd-identify">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
              <select className={inp} value={species} onChange={(e) => setSpecies(e.target.value)} aria-label="Espèce">{[...new Set([...groups.map((g) => g.species), ...HERD])].map((s) => <option key={s}>{s}</option>)}</select>
              <input className={inp} value={a.tag} onChange={(e) => setA({ ...a, tag: e.target.value })} placeholder="N° boucle" aria-label="Numéro de boucle" />
              <input className={inp} value={a.name} onChange={(e) => setA({ ...a, name: e.target.value })} placeholder="Nom (facultatif)" aria-label="Nom" />
              <select className={inp} value={a.sex} onChange={(e) => setA({ ...a, sex: e.target.value })} aria-label="Sexe"><option value="">Sexe</option><option value="femelle">Femelle</option><option value="male">Mâle</option></select>
              <select className={inp} value={a.category} onChange={(e) => setA({ ...a, category: e.target.value })} aria-label="Catégorie"><option value="">Catégorie</option>{CATS.map((c) => <option key={c} value={c}>{HERD_CATEGORY_LABEL[c]}</option>)}</select>
              <input className={inp} type="date" max={today} value={a.birthDate} onChange={(e) => setA({ ...a, birthDate: e.target.value })} aria-label="Date de naissance" title="Date de naissance (ou l'âge à côté)" />
              <input className={inp} value={a.ageText} onChange={(e) => setA({ ...a, ageText: e.target.value })} placeholder="ou âge (ex. 8 mois)" aria-label="Âge" disabled={!!a.birthDate} />
              <select className={inp} value={a.motherId} onChange={(e) => setA({ ...a, motherId: e.target.value, category: e.target.value && !a.category ? "jeune" : a.category })} aria-label="Mère"><option value="">Mère (pour un petit)</option>{females(species).map((x) => <option key={x.id} value={x.id}>n° {x.tag}{x.name ? ` · ${x.name}` : ""}</option>)}</select>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {f.lots.filter((l) => l.status === "actif" && speciesOf(l.species) === species).length > 0 && (
                <select className={inp} value={a.lotId} onChange={(e) => setA({ ...a, lotId: e.target.value })} aria-label="Lot"><option value="">Lot (facultatif)</option>{f.lots.filter((l) => l.status === "actif" && speciesOf(l.species) === species).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
              )}
              <Button size="sm" onClick={addOne} disabled={!a.tag.trim()}>Identifier</Button>
              <Button size="sm" variant="ghost" onClick={() => setShowBulk((x) => !x)}>{showBulk ? "Fermer la liste" : "Coller une liste"}</Button>
            </div>
            {showBulk && (
              <div className="space-y-2">
                <p className="text-theme-xs text-gray-600 dark:text-gray-400">Une ligne par animal : <code>n° ; sexe ; catégorie ; naissance ; n° de la mère ; nom</code>. Exemple inventé : <code>C-12 ; F ; reproductrice ; 03/02/2024</code> puis <code>C-31 ; M ; jeune ; 10/11/2026 ; C-12</code>. Espèce : {species}.</p>
                <textarea aria-label="Liste d'animaux" value={bulk} onChange={(e) => setBulk(e.target.value)} rows={5} className="w-full rounded-lg border border-gray-300 bg-transparent p-2.5 font-mono text-[12px] dark:border-gray-700" />
                {parsed && (
                  <p className={`text-theme-xs ${parsed.errors.length ? "text-error-600" : "text-gray-600 dark:text-gray-400"}`}>
                    {parsed.errors.length ? parsed.errors.join(" ") : `${parsed.rows.length} animal(aux) prêt(s) : ${parsed.rows.filter((r) => r.category === "reproductrice").length} reproductrice(s), ${parsed.rows.filter((r) => r.category === "jeune").length} jeune(s).`}
                  </p>
                )}
                <Button size="sm" onClick={addBulk} disabled={!parsed || !parsed.rows.length || parsed.errors.length > 0}>Enregistrer la liste</Button>
              </div>
            )}
          </div>
        </ComponentCard>
      )}
      {sheet && <FarmAnimalModal farm={f} animalId={sheet} onClose={() => setSheet(null)} />}
    </div>
  );
}
