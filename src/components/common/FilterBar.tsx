"use client";

import Select from "@/components/form/Select";
import { cn } from "@/utils";
import { useId, useState } from "react";
import SearchInput from "./SearchInput";

export interface FilterDef {
  key: string;
  label: string; // libellé « Tous … »
  options: { value: string; label: string }[];
}

interface FilterBarProps {
  search?: string;
  onSearch?: (v: string) => void;
  searchPlaceholder?: string;
  filters?: FilterDef[];
  values?: Record<string, string>;
  onChange?: (key: string, value: string) => void;
  children?: React.ReactNode;
  className?: string;
}

/** Recherche + filtres. Sur téléphone, les filtres se rangent derrière un bouton ; ceux qui sont actifs restent visibles. */
export default function FilterBar({ search, onSearch, searchPlaceholder, filters = [], values = {}, onChange, children, className }: FilterBarProps) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const active = filters.filter((f) => values[f.key]);
  /** Un seul filtre sans recherche : rien à ranger. */
  const fold = filters.length > 1 || (!!onSearch && filters.length > 0);
  const clear = () => active.forEach((f) => onChange?.(f.key, ""));
  return (
    <div className={cn("flex flex-col gap-2 px-4 pb-4 sm:flex-row sm:flex-wrap sm:items-center", className)}>
      {(onSearch || fold) && (
        <div className="flex items-center gap-2 sm:contents">
          {onSearch && <SearchInput value={search ?? ""} onChange={onSearch} placeholder={searchPlaceholder} className="min-w-0 sm:max-w-xs" />}
          {fold && (
            <button
              type="button"
              aria-expanded={open}
              aria-controls={id}
              onClick={() => setOpen((o) => !o)}
              className={cn("flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg border px-3 text-sm font-medium sm:hidden", !onSearch && "w-full", active.length ? "border-brand-500 text-brand-700 dark:text-brand-300" : "border-gray-300 text-gray-700 dark:border-gray-700 dark:text-gray-300")}
            >
              <span>Filtres</span>
              {active.length > 0 && <span className="rounded-full bg-brand-500 px-1.5 text-[11px] leading-5 text-white tabular-nums">{active.length}</span>}
              <span aria-hidden className={cn("transition-transform", open && "rotate-180")}>▾</span>
            </button>
          )}
        </div>
      )}
      {fold && !open && active.length > 0 && (
        <div className="flex flex-wrap gap-1.5 sm:hidden">
          {active.map((f) => (
            <button key={f.key} type="button" onClick={() => onChange?.(f.key, "")} className="flex min-h-9 max-w-full items-center gap-1.5 rounded-full bg-brand-50 px-3 text-theme-xs font-medium text-brand-800 dark:bg-brand-500/15 dark:text-brand-200">
              <span className="truncate">{f.options.find((o) => o.value === values[f.key])?.label ?? values[f.key]}</span>
              <span aria-hidden>✕</span>
              <span className="sr-only">Retirer ce filtre</span>
            </button>
          ))}
        </div>
      )}
      <div id={id} className={cn(fold && !open ? "hidden" : "grid", "grid-cols-1 gap-2 sm:contents")}>
        {filters.map((f) => (
          <div key={f.key} className="sm:w-48">
            <Select value={values[f.key] ?? ""} onChange={(v) => onChange?.(f.key, v)} options={f.options} placeholder={f.label} allowEmpty />
          </div>
        ))}
        {active.length > 1 && <button type="button" onClick={clear} className="min-h-9 text-start text-theme-sm font-medium text-brand-600 hover:underline dark:text-brand-400">Effacer les filtres</button>}
      </div>
      {children}
    </div>
  );
}
