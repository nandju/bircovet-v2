"use client";

import { COMMON, TAG_SPECIES } from "@/lib/speciesTag";
import { cn } from "@/utils";
import { useState } from "react";

const chip = (on: boolean) => cn("min-h-10 rounded-full border px-3.5 text-theme-sm font-medium", on ? "border-brand-500 bg-brand-500 text-white" : "border-gray-300 text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5");

/** Une espèce, plusieurs, ou toutes (liste vide). */
export function SpeciesPicker({ value, onChange, label = "Pour quelles espèces ?", className }: { value: string[]; onChange: (x: string[]) => void; label?: string; className?: string }) {
  const [other, setOther] = useState("");
  const extra = value.filter((x) => !TAG_SPECIES.includes(x));
  const toggle = (s: string) => onChange(value.includes(s) ? value.filter((x) => x !== s) : [...value, s]);
  const add = () => { const x = other.trim(); if (x && !value.some((y) => y.toLowerCase() === x.toLowerCase())) onChange([...value, x]); setOther(""); };
  return (
    <fieldset className={cn("min-w-0", className)} data-testid="species-picker">
      <legend className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-400">{label}</legend>
      <div className="flex flex-wrap gap-2">
        <button type="button" aria-pressed={!value.length} className={chip(!value.length)} onClick={() => onChange([])}>Toutes les espèces</button>
        {[...TAG_SPECIES, ...extra].map((s) => <button key={s} type="button" aria-pressed={value.includes(s)} className={chip(value.includes(s))} onClick={() => toggle(s)}>{s}</button>)}
        <input aria-label="Autre espèce" className="h-10 w-40 rounded-full border border-gray-300 bg-transparent px-3.5 text-theme-sm dark:border-gray-700" placeholder="Autre espèce" value={other} onChange={(e) => setOther(e.target.value)} onBlur={add} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} />
      </div>
      <p className="mt-1.5 text-theme-xs text-gray-500">Touchez une ou plusieurs espèces.</p>
    </fieldset>
  );
}

/** Filtre par espèce des listes. Une espèce choisie montre aussi les fiches communes. */
export function SpeciesFilter({ value, onChange, common = true, extra = [] }: { value: string; onChange: (x: string) => void; common?: boolean; extra?: string[] }) {
  return (
    <select aria-label="Filtrer par espèce" value={value} onChange={(e) => onChange(e.target.value)} className={cn("h-10 rounded-lg border bg-transparent px-3 text-sm text-gray-800 dark:bg-gray-900 dark:text-white/90", value ? "border-brand-500 font-medium" : "border-gray-300 dark:border-gray-700")}>
      <option value="">Espèce : tout voir</option>
      {[...new Set([...TAG_SPECIES, ...extra])].map((x) => <option key={x} value={x}>{x}</option>)}
      {common && <option value={COMMON}>Communes à toutes les espèces</option>}
    </select>
  );
}
