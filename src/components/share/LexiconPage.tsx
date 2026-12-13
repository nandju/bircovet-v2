"use client";

import ComponentCard from "@/components/common/ComponentCard";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { FormGrid, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { normalize } from "@/lib/format";
import { LEXICON, LEXICON_CATS, type LexiconCat } from "@/lib/lexicon";
import { deleteLexiconTerm, saveLexiconTerm } from "@/lib/services/lexiconService";
import { cn } from "@/utils";
import { useMemo, useState } from "react";

/** Lexique médical vétérinaire : recherche, catégories, termes ajoutés par la clinique. */
export default function LexiconPage() {
  const { db, run, can } = useDemo();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<LexiconCat | "">("");
  const [edit, setEdit] = useState<{ id?: string; term: string; cat: LexiconCat; def: string; syn?: string } | null>(null);
  const own = db.lexiconTerms ?? [];
  const all = useMemo(() => [...own.map((t) => ({ ...t, own: true })), ...LEXICON.map((t) => ({ ...t, own: false, id: undefined as string | undefined }))].sort((a, b) => a.term.localeCompare(b.term, "fr")), [own]);
  const nq = normalize(q);
  const list = all.filter((t) => (!cat || t.cat === cat) && (!nq || normalize(`${t.term} ${t.syn ?? ""} ${t.def}`).includes(nq)));
  const letters = [...new Set(list.map((t) => normalize(t.term).charAt(0).toUpperCase()))];
  const mayEdit = can("dashboard", "read");
  return (
    <div className="space-y-4">
      <PageBreadcrumb pageTitle="Lexique vétérinaire" subtitle={`${all.length} termes courants des consultations, de la pharmacie, de la chirurgie et de l'élevage, avec une définition simple`}
        actions={mayEdit && <Button size="sm" variant="accent" onClick={() => setEdit({ term: "", cat: "general", def: "" })}>Ajouter un terme</Button>} />
      <div className="flex flex-wrap items-center gap-2">
        <input aria-label="Rechercher un terme" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher : ictère, dyspnée, délai d'attente…" className="h-10 min-w-64 flex-1 rounded-xl border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700" />
        <div className="flex flex-wrap gap-1.5">
          <button type="button" onClick={() => setCat("")} className={cn("rounded-full border px-3 py-1 text-xs", !cat ? "border-brand-500 bg-brand-50 text-brand-700" : "border-gray-300 text-gray-600")}>Tout</button>
          {(Object.keys(LEXICON_CATS) as LexiconCat[]).map((c) => <button key={c} type="button" onClick={() => setCat(c)} className={cn("rounded-full border px-3 py-1 text-xs", cat === c ? "border-brand-500 bg-brand-50 text-brand-700" : "border-gray-300 text-gray-600")}>{LEXICON_CATS[c]}</button>)}
        </div>
      </div>
      {edit && (
        <ComponentCard title={edit.id ? "Modifier le terme" : "Nouveau terme"}>
          <FormGrid>
            <TextField label="Terme" value={edit.term} onChange={(x) => setEdit({ ...edit, term: x })} />
            <SelectField label="Catégorie" value={edit.cat} onChange={(x) => setEdit({ ...edit, cat: x as LexiconCat })} options={Object.entries(LEXICON_CATS).map(([value, label]) => ({ value, label }))} />
            <TextField label="Synonymes (facultatif)" value={edit.syn ?? ""} onChange={(x) => setEdit({ ...edit, syn: x })} />
            <TextAreaField label="Définition" value={edit.def} onChange={(x) => setEdit({ ...edit, def: x })} rows={2} className="sm:col-span-2" />
          </FormGrid>
          <div className="mt-3 flex gap-2"><Button size="sm" variant="accent" onClick={() => { if (run(saveLexiconTerm, edit).ok) setEdit(null); }}>Enregistrer</Button><Button size="sm" variant="outline" onClick={() => setEdit(null)}>Annuler</Button></div>
        </ComponentCard>
      )}
      <p className="text-theme-xs text-gray-500">{list.length} terme(s). Définitions générales, pour rédiger et apprendre ; elles ne remplacent pas un ouvrage de référence. Vos termes peuvent être partagés avec un autre cabinet (Partager des fiches).</p>
      <div className="space-y-4" data-testid="lexicon">
        {letters.map((l) => (
          <section key={l}>
            <h2 className="mb-1.5 text-sm font-bold text-brand-700 dark:text-brand-300">{l}</h2>
            <dl className="grid grid-cols-1 gap-2 lg:grid-cols-2">
              {list.filter((t) => normalize(t.term).charAt(0).toUpperCase() === l).map((t) => (
                <div key={`${t.term}-${t.own}`} className="rounded-xl border border-gray-200 p-3 dark:border-gray-800">
                  <dt className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-gray-900 dark:text-white">{t.term}</span>
                    <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] text-gray-600 dark:bg-white/10 dark:text-gray-400">{LEXICON_CATS[t.cat]}</span>
                    {t.own && <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] text-brand-700">clinique</span>}
                    {t.own && mayEdit && t.id && <><button type="button" className="ms-auto text-theme-xs text-brand-600" onClick={() => setEdit({ id: t.id, term: t.term, cat: t.cat, def: t.def, syn: t.syn })}>Modifier</button><button type="button" className="text-theme-xs text-error-600" onClick={() => run(deleteLexiconTerm, { id: t.id! })}>Retirer</button></>}
                  </dt>
                  <dd className="mt-0.5 text-theme-sm text-gray-700 dark:text-gray-300">{t.def}{t.syn ? <span className="block text-theme-xs text-gray-500">Aussi : {t.syn}</span> : null}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </div>
  );
}
