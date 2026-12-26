"use client";

import AppModal from "@/components/common/AppModal";
import ComponentCard from "@/components/common/ComponentCard";
import { CheckField, FormGrid, NumberField, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { PlusIcon } from "@/icons";
import { FEED_GROUPS } from "@/lib/farmFeed";
import { formatXOF, normalize } from "@/lib/format";
import { FEEDIPEDIA_ON } from "@/lib/feedTables";
import { applyReferenceFeeds, loadFeedDefaults, saveFeedIngredient, setFeedIngredientActive, type FeedIngredientInput } from "@/lib/services/farmFeedService";
import type { FeedIngredient } from "@/lib/types";
import { cn } from "@/utils";
import { useMemo, useState } from "react";
import { n1 } from "./common";

const EMPTY: FeedIngredientInput = { name: "", group: "cereale", dm: 88 };

/** Matières premières : valeurs nutritives et prix locaux, modifiables par la clinique. */
export default function IngredientLibrary() {
  const { db, run, can } = useDemo();
  const editable = can("exploitations", "update");
  const [q, setQ] = useState("");
  const [archived, setArchived] = useState(false);
  const [edit, setEdit] = useState<FeedIngredientInput | null>(null);
  const rows = useMemo(() => {
    const t = normalize(q);
    const order = Object.keys(FEED_GROUPS);
    return (db.feedIngredients ?? []).filter((i) => i.active !== archived && (!t || normalize(i.name).includes(t))).sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group) || a.name.localeCompare(b.name));
  }, [db.feedIngredients, q, archived]);
  return (
    <ComponentCard
      title="Matières premières"
      desc="« Appliquer les tables publiées » met les valeurs Feedipedia (INRAE, CIRAD, AFZ, FAO) avec leur source. Ajustez-les à vos analyses et renseignez vos prix. UF et MAD par kg de matière sèche ; le reste par kg brut. Un aliment du commerce : créez-le avec les valeurs de son étiquette."
      actions={
        editable && (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => run(loadFeedDefaults, undefined)}>Ajouter les valeurs de référence</Button>
            {FEEDIPEDIA_ON && <Button size="sm" variant="soft" onClick={() => run(applyReferenceFeeds, undefined)} title="Remplace la composition des matières premières par les valeurs publiées (Feedipedia), avec la source ; vos prix et notes sont gardés">Appliquer les tables publiées</Button>}
            <Button size="sm" startIcon={<PlusIcon />} onClick={() => setEdit({ ...EMPTY })}>Nouvelle matière première</Button>
          </div>
        )
      }
    >
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <input aria-label="Rechercher" className="h-10 w-60 rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700" placeholder="Rechercher…" value={q} onChange={(e) => setQ(e.target.value)} />
        <label className="flex items-center gap-1.5 text-theme-sm"><input type="checkbox" checked={archived} onChange={(e) => setArchived(e.target.checked)} /> Archivées</label>
        <span className="ms-auto text-theme-xs text-gray-500">{rows.length} matière(s) première(s)</span>
      </div>
      <div className="custom-scrollbar overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100 text-theme-xs text-gray-500 dark:border-gray-800">
              {["Matière première", "MS %", "UF/kg MS", "MAD g/kg MS", "Prot. %", "Cell. %", "Ca %", "P %", "Lys. %", "Mét. %", "EM volailles", "EM porcs", "ED lapins", "Prix/kg", ""].map((h, i) => <th key={h || i} className={cn("py-2 pe-3 font-medium", i ? "text-end" : "text-start")}>{h}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
            {rows.map((i) => (
              <tr key={i.id}>
                <td className="py-2 pe-3">
                  <span className="block font-medium text-gray-900 dark:text-white">{i.name}</span>
                  <span className="block text-theme-xs text-gray-500">{FEED_GROUPS[i.group]}{i.ruminantOnly ? " · ruminants seulement" : ""}{i.example ? " · valeur de référence" : ""}</span>
                  {i.note && <span className="block text-[11px] text-warning-700 dark:text-warning-300">{i.note}</span>}
                  {i.source ? <a href={i.sourceUrl} target="_blank" rel="noopener noreferrer" className="block text-[11px] text-brand-600 hover:underline">Source : {i.source} ↗{i.uf !== undefined || i.mad !== undefined ? " (UF et MAD : repères indicatifs)" : ""}</a> : <span className="block text-[11px] text-gray-400">Sans source publiée : valeur indicative à vérifier</span>}
                </td>
                {[i.dm, i.uf, i.mad, i.pb, i.cb, i.ca, i.p, i.lys, i.met, i.emVol, i.emPorc, i.edLapin].map((v, k) => <td key={k} className="py-2 pe-3 text-end tabular-nums">{n1(v, k === 1 ? 2 : k >= 9 || k === 2 ? 0 : 2)}</td>)}
                <td className="py-2 pe-3 text-end tabular-nums">{i.price ? formatXOF(i.price) : "—"}</td>
                <td className="py-2 text-end whitespace-nowrap">
                  {editable && (
                    <>
                      <Button size="xs" variant="outline" onClick={() => setEdit({ ...i })}>Modifier</Button>
                      <Button size="xs" variant="ghost" onClick={() => run(setFeedIngredientActive, { id: i.id, active: !i.active })}>{i.active ? "Archiver" : "Rétablir"}</Button>
                    </>
                  )}
                </td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={15} className="py-6 text-sm text-gray-500">Aucune matière première. Ajoutez les valeurs de référence puis adaptez-les.</td></tr>}
          </tbody>
        </table>
      </div>
      {edit && <IngredientModal value={edit} onClose={() => setEdit(null)} />}
    </ComponentCard>
  );
}

function IngredientModal({ value, onClose }: { value: FeedIngredientInput; onClose: () => void }) {
  const { run } = useDemo();
  const [v, setV] = useState<FeedIngredientInput>(value);
  const num = (k: keyof FeedIngredient) => (v[k as keyof FeedIngredientInput] as number | undefined) ?? NaN;
  const set = (k: keyof FeedIngredientInput) => (x: number) => setV({ ...v, [k]: Number.isFinite(x) ? x : undefined });
  return (
    <AppModal
      isOpen
      onClose={onClose}
      size="lg"
      title={v.id ? `Modifier : ${value.name}` : "Nouvelle matière première"}
      description="Laissez vide ce que vous ne connaissez pas. UF et MAD servent aux ruminants ; l'énergie métabolisable aux volailles et aux porcs."
      footer={<><Button size="sm" variant="outline" onClick={onClose}>Annuler</Button><Button size="sm" disabled={!v.name.trim()} onClick={() => run(saveFeedIngredient, v).ok && onClose()}>Enregistrer</Button></>}
    >
      <FormGrid cols={3}>
        <TextField label="Nom" required value={v.name} onChange={(x) => setV({ ...v, name: x })} className="sm:col-span-2" />
        <SelectField label="Groupe" value={v.group} onChange={(x) => setV({ ...v, group: x as FeedIngredient["group"] })} options={(Object.keys(FEED_GROUPS) as FeedIngredient["group"][]).map((k) => ({ value: k, label: FEED_GROUPS[k] }))} />
        <NumberField label="Matière sèche" suffix="%" required value={v.dm} onChange={(x) => setV({ ...v, dm: x })} min={1} max={100} />
        <NumberField label="UF / kg MS" value={num("uf")} onChange={set("uf")} min={0} step={0.01} />
        <NumberField label="MAD g / kg MS" value={num("mad")} onChange={set("mad")} min={0} />
        <NumberField label="Protéines brutes" suffix="%" value={num("pb")} onChange={set("pb")} min={0} step={0.1} />
        <NumberField label="Cellulose brute" suffix="%" value={num("cb")} onChange={set("cb")} min={0} step={0.1} />
        <NumberField label="Calcium" suffix="%" value={num("ca")} onChange={set("ca")} min={0} step={0.01} />
        <NumberField label="Phosphore" suffix="%" value={num("p")} onChange={set("p")} min={0} step={0.01} />
        <NumberField label="EM volailles" suffix="kcal/kg" value={num("emVol")} onChange={set("emVol")} min={0} step={10} />
        <NumberField label="EM porcs" suffix="kcal/kg" value={num("emPorc")} onChange={set("emPorc")} min={0} step={10} />
        <NumberField label="ED lapins" suffix="kcal/kg" value={num("edLapin")} onChange={set("edLapin")} min={0} step={10} />
        <NumberField label="Matières grasses" suffix="%" value={num("fat")} onChange={set("fat")} min={0} step={0.1} />
        <NumberField label="Lysine" suffix="%" value={num("lys")} onChange={set("lys")} min={0} step={0.01} />
        <NumberField label="Méthionine" suffix="%" value={num("met")} onChange={set("met")} min={0} step={0.01} />
        <NumberField label="Prix" suffix="FCFA/kg" value={num("price")} onChange={set("price")} min={0} />
        <NumberField label="Maximum volailles" suffix="%" value={num("maxVol")} onChange={set("maxVol")} min={0} max={100} />
        <NumberField label="Maximum porcs" suffix="%" value={num("maxPorc")} onChange={set("maxPorc")} min={0} max={100} />
        <div className="sm:col-span-3"><CheckField label="Réservé aux ruminants (jamais pour volailles, porcs, lapins)" checked={!!v.ruminantOnly} onChange={(x) => setV({ ...v, ruminantOnly: x || undefined })} /></div>
        <TextAreaField label="Précautions, remarques" value={v.note ?? ""} onChange={(x) => setV({ ...v, note: x })} rows={2} className="sm:col-span-3" />
      </FormGrid>
    </AppModal>
  );
}
