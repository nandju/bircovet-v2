"use client";

import { TextField } from "@/components/form/Field";
import { breedsFor } from "@/lib/breeds";

const CROSS = /^Croisé\s+(.*?)\s*×\s*(.*)$/;

/** Découpe « Croisé A × B » en ses deux races ; une race simple n'est pas croisée. */
export function parseBreed(v: string): { cross: boolean; a: string; b: string } {
  const m = CROSS.exec(v ?? "");
  return m ? { cross: true, a: m[1], b: m[2] } : { cross: false, a: v ?? "", b: "" };
}
export const composeBreed = (cross: boolean, a: string, b: string) => (cross ? `Croisé ${a.trim()} × ${b.trim()}`.replace(/\s+×\s*$/, "").trim() : a);

/** Race de l'animal, avec la possibilité d'un croisement de deux races (ou d'une race et « inconnue »). */
export default function BreedField({ species, value, onChange }: { species: string; value: string; onChange: (v: string) => void }) {
  const { cross, a, b } = parseBreed(value);
  const list = [...breedsFor(species), "Autre (préciser)"];
  return (
    <div className="space-y-1.5">
      <TextField label={cross ? "Race du parent 1" : "Race"} value={a} onChange={(x) => onChange(composeBreed(cross, x, b))} suggestions={list} placeholder="Tapez pour chercher, ou écrivez la race" />
      {cross && <TextField label="Race du parent 2" value={b} onChange={(x) => onChange(composeBreed(true, a, x))} suggestions={[...list, "Inconnue"]} placeholder="Ou « Inconnue »" />}
      <label className="flex items-center gap-1.5 text-theme-xs text-gray-600 dark:text-gray-400">
        <input type="checkbox" checked={cross} onChange={(e) => onChange(composeBreed(e.target.checked, a, e.target.checked ? b || "Inconnue" : ""))} /> Croisé
      </label>
    </div>
  );
}
