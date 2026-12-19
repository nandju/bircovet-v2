"use client";
import { MealFields, speciesHabits } from "@/components/common/WorkTools";

/**
 * Mode de vie, alimentation et comportement, tels que le propriétaire les rapporte :
 * bains (fréquence, produits), produits donnés à la maison, aliment (catalogue, base nutritionnelle ou texte libre),
 * milieu de vie, comportement, éducation ou dressage, avec photos (produits, étiquette et composition de l'aliment).
 * La fiche de l'animal garde le dernier état : « Reprendre » le remet en un clic à la consultation suivante.
 */
import { NumberField, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { FOOD_CATEGORIES } from "@/lib/labels";
import { formatDate, uid } from "@/lib/format";
import { BATH_FREQUENCIES, BATH_PRODUCTS, BEHAVIOR_HOME, BEHAVIOR_ISSUES, HOME_PRODUCTS, HOUSING, lifestyleFilled, lifestyleFlags, PHOTO_KINDS, TRAINING_LABELS } from "@/lib/lifestyle";
import type { Lifestyle, LifestylePhoto, Patient } from "@/lib/types";
import { cn } from "@/utils";
import { compressImage } from "@/utils/image";
import { useRef, useState } from "react";

function Chips({ options, value, onChange, single }: { options: string[]; value: string[]; onChange: (v: string[]) => void; single?: boolean }) {
  return (
    <div className="mt-1 flex flex-wrap gap-1">
      {options.map((o) => {
        const on = value.includes(o);
        return (
          <button key={o} type="button" aria-pressed={on} onClick={() => onChange(single ? (on ? [] : [o]) : on ? value.filter((x) => x !== o) : [...value, o])} className={cn("rounded-full border px-2 py-0.5 text-[11px]", on ? "border-brand-500 bg-brand-50 font-medium text-brand-700 dark:bg-brand-500/15 dark:text-brand-300" : "border-gray-200 text-gray-600 hover:border-brand-300 dark:border-gray-700 dark:text-gray-400")}>
            {o}
          </button>
        );
      })}
    </div>
  );
}

/** Texte libre à virgules ↔ puces : un clic ajoute ou retire le produit dans le texte. */
const toggleInText = (text: string | undefined, item: string) => {
  const parts = (text ?? "").split(",").map((x) => x.trim()).filter(Boolean);
  return (parts.some((x) => x.toLowerCase() === item.toLowerCase()) ? parts.filter((x) => x.toLowerCase() !== item.toLowerCase()) : [...parts, item]).join(", ");
};
const inText = (text: string | undefined, item: string) => (text ?? "").toLowerCase().split(",").map((x) => x.trim()).includes(item.toLowerCase());

export default function LifestyleEditor({ value, onChange, patient }: { value?: Lifestyle; onChange: (l: Lifestyle | undefined) => void; patient?: Patient }) {
  const { db } = useDemo();
  const l = value ?? {};
  const set = (patch: Partial<Lifestyle>) => onChange({ ...l, ...patch });
  const fileRef = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<LifestylePhoto["kind"]>("aliment");
  const [busy, setBusy] = useState(false);
  const known = patient?.lifestyle;
  const sp = (patient?.species ?? "").toLowerCase();
  const foods = [
    ...db.products.filter((p) => p.status === "actif" && FOOD_CATEGORIES.includes(p.category)).map((p) => ({ value: `prod:${p.id}`, label: `${p.name} (vendu à la clinique)` })),
    ...(db.petFoods ?? []).filter((f) => !sp || sp.startsWith(f.species)).map((f) => ({ value: `pf:${f.id}`, label: `${f.brand} ${f.name}` })),
  ];
  const foodValue = l.foodProductId ? `prod:${l.foodProductId}` : l.petFoodId ? `pf:${l.petFoodId}` : "";
  const pickFood = (x: string) => {
    if (!x) return set({ foodProductId: undefined, petFoodId: undefined });
    const [k, id] = x.split(":");
    const name = k === "prod" ? db.products.find((p) => p.id === id)?.name : (() => { const f = (db.petFoods ?? []).find((y) => y.id === id); return f ? `${f.brand} ${f.name}` : undefined; })();
    set({ foodProductId: k === "prod" ? id : undefined, petFoodId: k === "pf" ? id : undefined, foodName: name ?? l.foodName });
  };
  const addPhotos = async (list: FileList | null) => {
    if (!list?.length) return;
    setBusy(true);
    const out: LifestylePhoto[] = [];
    for (const f of Array.from(list)) if (f.type.startsWith("image/")) {
      try {
        out.push({ id: uid("lsp"), kind, caption: PHOTO_KINDS[kind], dataUrl: await compressImage(f, 1400, 0.72), addedAt: new Date().toISOString() });
      } catch {
        /* image illisible : ignorée */
      }
    }
    setBusy(false);
    if (out.length) set({ photos: [...(l.photos ?? []), ...out].slice(0, 8) });
  };
  const flags = lifestyleFlags(l);
  return (
    <div className="space-y-4">
      <MealFields sp={patient?.species} value={l} change={set}/>
      {known && !lifestyleFilled(value) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-brand-25 px-3 py-2 text-theme-xs text-brand-800 dark:bg-brand-500/10 dark:text-brand-200">
          <span>Mode de vie noté le {formatDate(known.updatedAt ?? "")} : bains, aliment, comportement…</span>
          <button type="button" onClick={() => { const { updatedAt: _u, consultationId: _c, ...rest } = known; void _u; void _c; onChange({ ...rest }); }} className="font-medium underline">Reprendre et mettre à jour</button>
        </div>
      )}

      <fieldset>
        <legend className="text-sm font-semibold text-gray-800 dark:text-white/90">Hygiène et soins à la maison</legend>
        <p className="mt-2 text-theme-xs font-medium text-gray-600 dark:text-gray-400">Fréquence des bains</p>
        <Chips options={BATH_FREQUENCIES} value={l.bathFrequency ? [l.bathFrequency] : []} onChange={(v) => set({ bathFrequency: v[0] })} single />
        <div className="mt-2">
          <TextField label="Produits utilisés pour le bain" value={l.bathProducts ?? ""} onChange={(bathProducts) => set({ bathProducts })} placeholder="Nom et marque du shampooing, du savon…" />
          <div className="mt-1 flex flex-wrap gap-1">
            {BATH_PRODUCTS.map((o) => <button key={o} type="button" aria-pressed={inText(l.bathProducts, o)} onClick={() => set({ bathProducts: toggleInText(l.bathProducts, o) })} className={cn("rounded-full border px-2 py-0.5 text-[11px]", inText(l.bathProducts, o) ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300" : "border-gray-200 text-gray-600 dark:border-gray-700 dark:text-gray-400")}>{o}</button>)}
          </div>
        </div>
        <div className="mt-2">
          <TextField label="Autres produits donnés ou appliqués à la maison" value={l.homeProducts ?? ""} onChange={(homeProducts) => set({ homeProducts })} placeholder="Antiparasitaire, vermifuge, compléments, remède…" />
          <div className="mt-1 flex flex-wrap gap-1">
            {HOME_PRODUCTS.map((o) => <button key={o} type="button" aria-pressed={inText(l.homeProducts, o)} onClick={() => set({ homeProducts: toggleInText(l.homeProducts, o) })} className={cn("rounded-full border px-2 py-0.5 text-[11px]", inText(l.homeProducts, o) ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300" : "border-gray-200 text-gray-600 dark:border-gray-700 dark:text-gray-400")}>{o}</button>)}
          </div>
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-sm font-semibold text-gray-800 dark:text-white/90">Alimentation</legend>
        <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <SelectField label="Aliment connu" value={foodValue} onChange={pickFood} options={foods} allowEmpty placeholder="Choisir dans le catalogue ou la base" />
          <TextField label="Aliment donné (marque, ration ménagère…)" value={l.foodName ?? ""} onChange={(foodName) => set({ foodName })} placeholder="Ex. riz + poisson, croquettes X" />
          <TextField label="Quantité par jour" value={l.foodQuantity ?? ""} onChange={(foodQuantity) => set({ foodQuantity })} placeholder="Ex. 2 gobelets, 300 g" />
          <NumberField label="Repas par jour" value={l.mealsPerDay ?? NaN} onChange={(x) => set({ mealsPerDay: Number.isFinite(x) ? x : undefined })} min={0} max={10} />
        </div>
        <div className="mt-2"><TextField label="Friandises, restes de table, eau, changements récents" value={l.foodNotes ?? ""} onChange={(foodNotes) => set({ foodNotes })} /></div>
        {patient && <Link href={`/alimentation?patient=${patient.id}&retour=1`} className="mt-1 inline-block text-theme-xs font-medium text-brand-600 hover:underline">Calculer une ration adaptée (votre saisie est gardée)</Link>}
      </fieldset>

      <fieldset>
        <legend className="text-sm font-semibold text-gray-800 dark:text-white/90">Milieu de vie et comportement</legend>
        <p className="mt-2 text-theme-xs font-medium text-gray-600 dark:text-gray-400">Où et comment il vit</p>
        <Chips options={speciesHabits(patient?.species)?.[0]??HOUSING} value={l.housing ?? []} onChange={(housing) => set({ housing })} />
        <p className="mt-2 text-theme-xs font-medium text-gray-600 dark:text-gray-400">À la maison, il est…</p>
        <Chips options={speciesHabits(patient?.species)?.[1]??BEHAVIOR_HOME} value={l.behaviorHome ?? []} onChange={(behaviorHome) => set({ behaviorHome })} />
        <p className="mt-2 text-theme-xs font-medium text-gray-600 dark:text-gray-400">Troubles observés par le propriétaire</p>
        <Chips options={speciesHabits(patient?.species)?.[2]??BEHAVIOR_ISSUES} value={l.behaviorIssues ?? []} onChange={(behaviorIssues) => set({ behaviorIssues })} />
        <p className="mt-2 text-theme-xs font-medium text-gray-600 dark:text-gray-400">Éducation ou dressage</p>
        <Chips options={Object.values(TRAINING_LABELS)} value={l.training ? [TRAINING_LABELS[l.training]] : []} onChange={(v) => set({ training: (Object.entries(TRAINING_LABELS).find(([, lab]) => lab === v[0])?.[0] as Lifestyle["training"]) ?? undefined })} single />
        <div className="mt-2"><TextAreaField label="Précisions sur le comportement" value={l.behaviorNotes ?? ""} onChange={(behaviorNotes) => set({ behaviorNotes })} rows={2} placeholder="Depuis quand, dans quelles situations, envers qui…" /></div>
      </fieldset>

      <fieldset>
        <legend className="text-sm font-semibold text-gray-800 dark:text-white/90">Photos</legend>
        <p className="text-theme-xs text-gray-500">Produits utilisés, sac d&apos;aliment, étiquette de composition, milieu de vie.</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <select value={kind} onChange={(e) => setKind(e.target.value as LifestylePhoto["kind"])} aria-label="Ce que montre la photo" className="h-9 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700">
            {Object.entries(PHOTO_KINDS).map(([k, lab]) => <option key={k} value={k}>{lab}</option>)}
          </select>
          <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { void addPhotos(e.target.files); e.target.value = ""; }} />
          <button type="button" disabled={busy || (l.photos?.length ?? 0) >= 8} onClick={() => fileRef.current?.click()} className="rounded-lg border border-gray-200 px-3 py-1.5 text-theme-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300">{busy ? "Lecture…" : "Prendre ou joindre une photo"}</button>
        </div>
        {!!l.photos?.length && (
          <ul className="mt-2 flex flex-wrap gap-2">
            {l.photos.map((ph) => (
              <li key={ph.id} className="relative w-24">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={ph.dataUrl} alt={ph.caption ?? PHOTO_KINDS[ph.kind]} className="h-20 w-24 rounded-lg object-cover" />
                <span className="mt-0.5 block truncate text-[10px] text-gray-500">{ph.caption ?? PHOTO_KINDS[ph.kind]}</span>
                <button type="button" onClick={() => set({ photos: l.photos!.filter((x) => x.id !== ph.id) })} aria-label="Retirer la photo" className="absolute -end-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-gray-800 text-[11px] text-white">×</button>
              </li>
            ))}
          </ul>
        )}
      </fieldset>

      {flags.length > 0 && (
        <ul className="space-y-0.5 rounded-xl bg-warning-50 px-3 py-2 text-theme-xs text-warning-800 dark:bg-warning-500/10 dark:text-warning-300">
          {flags.map((f) => <li key={f}>• {f}</li>)}
        </ul>
      )}
    </div>
  );
}
