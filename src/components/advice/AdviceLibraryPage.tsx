"use client";

import { SpeciesFilter, SpeciesPicker } from "@/components/common/SpeciesTags";
import { bySpecies, COMMON, passesFilter, speciesText } from "@/lib/speciesTag";
import AppModal from "@/components/common/AppModal";
import { Link } from "@/i18n/navigation";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import Panel from "@/components/common/Panel";
import { FormGrid, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { PlusIcon } from "@/icons";
import { ADVICE_CATEGORIES, FARM_SPECIES, isFarmAdvice, isPetAdvice, suggestAdvice } from "@/lib/advice";
import { userName } from "@/lib/calc";
import { formatDate, normalize } from "@/lib/format";
import { baseRole } from "@/lib/permissions";
import { loadAdviceExamples, saveAdvice, setAdviceActive, type AdviceInput } from "@/lib/services/adviceService";
import type { AdviceCategory, AdviceTemplate } from "@/lib/types";
import { cn } from "@/utils";
import { useMemo, useState } from "react";

const EMPTY: AdviceInput = { title: "", category: "consultation", species: [], body: "", keywords: [] };

/** Bibliothèque de conseils : textes prêts à rattacher à une consultation ou une ordonnance, puis à adapter. */
export default function AdviceLibraryPage() {
  const { db, run, user } = useDemo();
  const writer = !!user && (user.roleId === "dg" || baseRole(user.roleId) === "vet");
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<AdviceCategory | "">("");
  const [archived, setArchived] = useState(false);
  const [edit, setEdit] = useState<AdviceInput | null>(null);
  const [sp, setSp] = useState("");
  const [kwText, setKwText] = useState("");
  const [scope, setScope] = useState<"" | "compagnie" | "elevage">("");
  const [test, setTest] = useState("");
  const all = useMemo(() => db.adviceTemplates ?? [], [db.adviceTemplates]);
  const list = useMemo(() => {
    const t = normalize(q);
    return bySpecies(all, (a) => a.species, sp).filter((a) => a.active !== archived && passesFilter(a.species, sp) && (!cat || a.category === cat) && (!scope || (scope === "elevage" ? isFarmAdvice(a) || !a.species?.length : !isFarmAdvice(a) || isPetAdvice(a))) && (!t || normalize(`${a.title} ${a.body} ${(a.species ?? []).join(" ")} ${(a.keywords ?? []).join(" ")}`).includes(t)));
  }, [all, q, cat, archived, scope, sp]);
  const tested = useMemo(() => (test.trim().length >= 3 ? suggestAdvice(all, test, undefined, 8) : []), [all, test]);
  const groups = (Object.keys(ADVICE_CATEGORIES) as AdviceCategory[]).map((k) => ({ k, items: list.filter((a) => a.category === k) })).filter((g) => g.items.length);
  const open = (a?: AdviceTemplate) => {
    setEdit(a ? { id: a.id, title: a.title, category: a.category, species: a.species ?? [], body: a.body, keywords: a.keywords ?? [] } : { ...EMPTY, species: sp && sp !== COMMON ? [sp] : [] });
    setKwText((a?.keywords ?? []).join(", "));
  };
  const save = () => {
    if (!edit) return;
    const keywords = kwText.split(",").map((x) => x.trim()).filter(Boolean);
    if (run(saveAdvice, { ...edit, keywords }).ok) setEdit(null);
  };
  return (
    <div className="space-y-4">
      <PageBreadcrumb
        pageTitle="Conseils aux propriétaires"
        subtitle="Animaux de compagnie et élevage : textes prêts à rattacher à une consultation, une ordonnance ou une visite d'élevage, proposés d'après les signes notés"
        trail={[{ label: "Prévention et conseils", href: "/prophylaxie" }]}
        actions={
          writer && (
            <>
              <Link href="/partage" className="inline-flex h-9 items-center rounded-xl border border-gray-300 px-3 text-sm font-medium hover:bg-gray-50 dark:border-gray-700">Importer / exporter</Link>
              <Button size="sm" variant="outline" onClick={() => run(loadAdviceExamples, undefined)}>Charger les exemples</Button>
              <Button size="sm" startIcon={<PlusIcon />} onClick={() => open()}>Nouveau conseil</Button>
            </>
          )
        }
      />
      <Panel>
        <div className="mb-4 flex flex-wrap items-center gap-2 px-4">
          <input aria-label="Rechercher" className="h-10 w-64 rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700" placeholder="Rechercher (titre, texte, espèce)" value={q} onChange={(e) => setQ(e.target.value)} />
          <select aria-label="Catégorie" className="h-10 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700" value={cat} onChange={(e) => setCat(e.target.value as AdviceCategory | "")}>
            <option value="">Toutes les catégories</option>
            {(Object.keys(ADVICE_CATEGORIES) as AdviceCategory[]).map((k) => <option key={k} value={k}>{ADVICE_CATEGORIES[k]}</option>)}
          </select>
          <select aria-label="Animaux" className="h-10 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700" value={scope} onChange={(e) => setScope(e.target.value as typeof scope)}>
            <option value="">Compagnie et élevage</option>
            <option value="compagnie">Animaux de compagnie</option>
            <option value="elevage">Élevage (animaux de rente)</option>
          </select>
          <SpeciesFilter value={sp} onChange={setSp} extra={all.flatMap((a) => a.species ?? [])} />
          <label className="flex items-center gap-1.5 text-theme-sm text-gray-700 dark:text-gray-300"><input type="checkbox" checked={archived} onChange={(e) => setArchived(e.target.checked)} /> Voir les conseils archivés</label>
          <span className="ms-auto text-theme-xs text-gray-500">{list.length} conseil(s)</span>
        </div>
        <div className="mx-4 mb-4 rounded-xl bg-gray-50 p-3 dark:bg-white/3">
          <label className="block text-theme-xs font-medium text-gray-600 dark:text-gray-400" htmlFor="adv-test">Essayer : tapez des signes ou un diagnostic pour voir les conseils proposés</label>
          <input id="adv-test" className="mt-1 h-10 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700" placeholder="Ex. : veau diarrhée, yeux enfoncés · poules mortalité brutale · chienne mise bas" value={test} onChange={(e) => setTest(e.target.value)} />
          {test.trim().length >= 3 && (
            <p className="mt-2 flex flex-wrap gap-1.5 text-theme-xs">
              {tested.length ? tested.map((x) => <button key={x.advice.id} type="button" onClick={() => writer && open(x.advice)} className="rounded-full border border-gray-300 bg-white px-2.5 py-1 dark:border-gray-700 dark:bg-gray-900">{x.advice.title} <span className="text-gray-400">({x.matched.join(", ")})</span></button>) : <span className="text-gray-500">Aucun conseil proposé : ajoutez des mots-clés aux conseils concernés.</span>}
            </p>
          )}
        </div>
        {groups.length ? (
          <div className="space-y-5 px-4 pb-4">
            {groups.map((g) => (
              <section key={g.k}>
                <h2 className="mb-2 text-theme-xs font-semibold tracking-wide text-gray-500 uppercase">{ADVICE_CATEGORIES[g.k]}</h2>
                <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                  {g.items.map((a) => (
                    <li key={a.id} className={cn("rounded-2xl border p-4", a.active ? "border-gray-200 dark:border-gray-800" : "border-dashed border-gray-300 opacity-70 dark:border-gray-700")}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-medium text-gray-900 dark:text-white">{a.title}</p>
                          <p className="text-theme-xs text-gray-500">
                            {speciesText(a.species)}{a.species?.some((x) => FARM_SPECIES.includes(x)) ? " · élevage" : ""} · {a.example ? "exemple fourni, à relire" : `${userName(db, a.authorId)}, ${formatDate(a.updatedAt.slice(0, 10))}`}
                          </p>
                        </div>
                        {writer && (
                          <span className="flex shrink-0 gap-1">
                            <Button size="xs" variant="outline" onClick={() => open(a)}>Modifier</Button>
                            <Button size="xs" variant="ghost" onClick={() => run(setAdviceActive, { id: a.id, active: !a.active })}>{a.active ? "Archiver" : "Rétablir"}</Button>
                          </span>
                        )}
                      </div>
                      <p className="mt-2 line-clamp-6 whitespace-pre-line text-theme-sm text-gray-700 dark:text-gray-300">{a.body}</p>
                      {a.keywords?.length ? <p className="mt-2 text-[11px] text-gray-500">Proposé si l&apos;on note : {a.keywords.join(", ")}</p> : null}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        ) : (
          <p className="px-4 pb-4 text-sm text-gray-500">{all.length ? "Aucun conseil ne correspond." : writer ? "La bibliothèque est vide : ajoutez vos conseils ou chargez les exemples fournis avec Cliva, puis adaptez-les." : "La bibliothèque est vide."}</p>
        )}
      </Panel>
      <AppModal
        isOpen={!!edit}
        onClose={() => setEdit(null)}
        size="lg"
        title={edit?.id ? "Modifier le conseil" : "Nouveau conseil"}
        description="Un texte général, que vous adapterez ensuite à chaque cas. Écrivez comme vous parlez au propriétaire."
        footer={
          <>
            <Button size="sm" variant="outline" onClick={() => setEdit(null)}>Annuler</Button>
            <Button size="sm" disabled={!edit?.title.trim() || !edit?.body.trim()} onClick={save}>Enregistrer</Button>
          </>
        }
      >
        {edit && (
          <FormGrid>
            <TextField label="Titre" required value={edit.title} onChange={(x) => setEdit({ ...edit, title: x })} placeholder="Ex. : Avant la castration" />
            <SelectField label="Catégorie" value={edit.category} onChange={(x) => setEdit({ ...edit, category: x as AdviceCategory })} options={(Object.keys(ADVICE_CATEGORIES) as AdviceCategory[]).map((k) => ({ value: k, label: ADVICE_CATEGORIES[k] }))} />
            <SpeciesPicker className="sm:col-span-2" value={edit.species ?? []} onChange={(species) => setEdit({ ...edit, species })} />
            <TextField label="Mots-clés (signes, examens, problèmes)" value={kwText} onChange={setKwText} placeholder="diarrhée, toux, mortalité" hint="Le conseil est proposé quand l'un d'eux est noté ; un début de mot suffit" />
            <TextAreaField label="Texte du conseil" required value={edit.body} onChange={(x) => setEdit({ ...edit, body: x })} rows={12} className="sm:col-span-2" />
          </FormGrid>
        )}
      </AppModal>
    </div>
  );
}
