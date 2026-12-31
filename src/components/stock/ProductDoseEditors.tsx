"use client";

import { PURPOSES } from "@/lib/pharma/purpose";
import Button from "@/components/ui/button/Button";
import { SPECIES } from "@/lib/pharma/model";
import { DOSE_UNITS_CALC } from "@/lib/pharma/productPosology";
import { shelvesFor } from "@/lib/pharma/shelves";
import { useDemo } from "@/context/DemoStoreContext";
import type { ProductDose } from "@/lib/types";
import { cn } from "@/utils";
import DecimalInput from "@/components/form/input/DecimalInput";

const ctl = "h-9 w-full rounded-lg border border-gray-300 bg-transparent px-2 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";
const lbl = "mb-1 block text-[11px] font-medium text-gray-500";
const num = (s: string) => (s.trim() === "" ? NaN : Number(s.replace(",", ".")));

/** Posologies par espèce (notice) : une ligne par espèce et par usage, utilisées par le calculateur de dose. */
export function SpeciesDosesEditor({ value, onChange }: { value: ProductDose[]; onChange: (v: ProductDose[]) => void }) {
  const set = (i: number, patch: Partial<ProductDose>) => onChange(value.map((d, k) => (k === i ? { ...d, ...patch } : d)));
  const options: { code: ProductDose["species"]; name: string }[] = [
    ...SPECIES.map(({ code, name }) => ({ code, name: code === "po" ? "Porc / Porcin" : name })),
    ...["Volaille", "Poule", "Dinde", "Canard", "Oie", "Pintade", "Caille", "Pigeon", "Oiseau", "Perroquet", "Équidé", "Âne", "Mulet", "Dromadaire", "Buffle", "Aulacode", "Cobaye", "Hamster", "Rat", "Souris", "Furet", "NAC", "Tortue", "Lézard", "Serpent", "Poisson", "Tilapia", "Silure", "Crevette", "Abeille"].map((name) => ({ code: `x:${name}` as const, name })),
  ];
  const free = options.find((s) => !value.some((d) => d.species === s.code)) ?? options[0];
  return (
    <div className="space-y-2">
      {value.map((d, i) => (
        <div key={i} className="grid grid-cols-2 gap-2 rounded-xl border border-gray-200 p-2.5 sm:grid-cols-[8rem_5rem_5rem_6.5rem_1fr_1fr_auto] dark:border-gray-700">
          <label><span className={lbl}>Espèce</span>
            <select className={ctl} value={options.some((s) => s.code === d.species) ? d.species : "x:"} onChange={(e) => set(i, { species: e.target.value as ProductDose["species"] })}>
              {options.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
              <option value="x:">Autre espèce…</option>
            </select>
            {d.species.startsWith("x:") && !options.some((s) => s.code === d.species) && <input className={ctl} aria-label="Nom de l’espèce" placeholder="Précisez" value={d.species.slice(2)} onChange={(e) => set(i, { species: `x:${e.target.value}` })} />}
            <select className={ctl} aria-label="Usage de la posologie" value={d.purpose ?? ""} onChange={(e) => set(i, { purpose: (e.target.value || undefined) as ProductDose["purpose"] })}>
              <option value="">Usage : non précisé</option>
              {PURPOSES.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
            </select>
          </label>
          <label><span className={lbl}>Dose</span><DecimalInput className={ctl} inputMode="decimal" value={Number.isFinite(d.min) ? String(d.min).replace(".", ",") : ""} onChange={(e) => set(i, { min: num(e.target.value) })} /></label>
          <label><span className={lbl}>à (max)</span><DecimalInput className={ctl} inputMode="decimal" value={d.max ? String(d.max).replace(".", ",") : ""} placeholder="—" onChange={(e) => set(i, { max: Number.isFinite(num(e.target.value)) ? num(e.target.value) : undefined })} /></label>
          <label><span className={lbl}>Unité</span>
            <select className={ctl} value={d.unit} onChange={(e) => set(i, { unit: e.target.value })}>
              {DOSE_UNITS_CALC.map((u) => <option key={u} value={u}>{u === "mL/L" ? "mL de produit / L d'eau" : /\/L$/.test(u) ? `${u} d'eau (matière active)` : u}</option>)}
            </select>
          </label>
          <label><span className={lbl}>Voie, fréquence</span><input className={ctl} value={[d.route, d.frequency].filter(Boolean).join(" · ")} placeholder="PO · 1 fois par jour" onChange={(e) => { const [route, ...rest] = e.target.value.split("·"); set(i, { route: route?.trim() || undefined, frequency: rest.join("·").trim() || undefined }); }} /></label>
          <label><span className={lbl}>Durée ou remarque</span><input className={ctl} value={d.note ?? ""} placeholder="Ex. 5 jours, chiot > 8 sem." onChange={(e) => set(i, { note: e.target.value || undefined })} /></label>
          <button type="button" aria-label="Retirer cette posologie" className="h-9 self-end rounded-lg px-2 text-gray-400 hover:bg-error-50 hover:text-error-600" onClick={() => onChange(value.filter((_, k) => k !== i))}>✕</button>
        </div>
      ))}
      {free && (
        <Button size="xs" variant="outline" onClick={() => onChange([...value, { species: free.code, min: NaN, unit: "mg/kg" }])}>
          Ajouter une posologie
        </Button>
      )}
      <p className="text-[11px] text-gray-500">Ajoutez une ligne par usage pour la même espèce. Une dose « par 10 kg » s&apos;écrit par kg : 1 mL pour 10 kg = 0,1 mL/kg. Pour l&apos;eau de boisson : « mL de produit / L d&apos;eau » si la notice donne le produit, mg/L ou g/L si elle donne la matière active. Seules des valeurs de la notice : le calculateur n&apos;invente rien.</p>
    </div>
  );
}

/** Rayons : un article peut apparaître dans plusieurs rayons (ex. antiparasitaire canin et félin). */
export function ShelfPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const { db } = useDemo();
  const list = shelvesFor(db.settings.shelves, { includeHidden: true }).filter((s) => !s.hidden || value.includes(s.key));
  const groups = Array.from(new Set(list.map((s) => s.group)));
  const toggle = (k: string) => onChange(value.includes(k) ? value.filter((x) => x !== k) : [...value, k]);
  return (
    <div className="space-y-2">
      {groups.map((g) => (
        <div key={g} className="flex flex-wrap items-center gap-1.5">
          <span className="w-44 shrink-0 text-theme-xs text-gray-500">{g}</span>
          {list.filter((s) => s.group === g).map((s) => (
            <button key={s.key} type="button" aria-pressed={value.includes(s.key)} onClick={() => toggle(s.key)} className={cn("rounded-full border px-2.5 py-1 text-theme-xs", value.includes(s.key) ? "border-brand-500 bg-brand-500 text-white" : "border-gray-200 text-gray-700 hover:border-brand-300 dark:border-gray-700 dark:text-gray-300")}>
              {s.label}
            </button>
          ))}
        </div>
      ))}
      <p className="text-[11px] text-gray-500">Le premier rayon coché est le rayon principal ; l&apos;article apparaît aussi dans les autres.</p>
    </div>
  );
}

/** Rayons d'un article sous forme de liste (principal puis autres). */
export const shelvesOf = (p: { shelf?: string; shelves?: string[] }) => [...new Set([...(p.shelf ? [p.shelf] : []), ...(p.shelves ?? [])])];
export const shelvesPatch = (list: string[]) => ({ shelf: list[0], shelves: list.length > 1 ? list.slice(1) : undefined });
