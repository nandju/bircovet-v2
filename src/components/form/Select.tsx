"use client";

import { ChevronDownIcon } from "@/icons";
import { cn } from "@/utils";
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

interface Option {
  value: string;
  label: string;
  disabled?: boolean;
}

interface SelectProps {
  options: Option[];
  placeholder?: string;
  onChange: (value: string) => void;
  className?: string;
  defaultValue?: string;
  value?: string; // mode contrôlé
  id?: string;
  disabled?: boolean;
  allowEmpty?: boolean; // le placeholder reste sélectionnable (filtres « Tous »)
  error?: boolean;
}

const Select: React.FC<SelectProps> = ({
  options,
  placeholder = "Sélectionner",
  onChange,
  className = "",
  defaultValue = "",
  value,
  id,
  disabled,
  allowEmpty = false,
  error = false,
}) => {
  const [inner, setInner] = useState<string>(defaultValue);
  const selectedValue = value ?? inner;
  // Liste longue : on tape quelques lettres, la liste se filtre (v102).
  if (options.length >= SEARCH_MIN)
    return <SearchSelect id={id} options={options} placeholder={placeholder} value={selectedValue} disabled={disabled} allowEmpty={allowEmpty} error={error} className={className} onChange={(v) => { setInner(v); onChange(v); }} />;

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setInner(e.target.value);
    onChange(e.target.value);
  };

  return (
    <div className="relative">
      <select
        id={id}
        disabled={disabled}
        className={cn(
          "h-11 w-full appearance-none rounded-lg border bg-transparent px-4 py-2.5 pe-11 text-sm shadow-theme-xs focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 focus:outline-hidden disabled:cursor-not-allowed disabled:opacity-50 dark:bg-gray-900 dark:focus:border-brand-800",
          error ? "border-error-500" : "border-gray-300 dark:border-gray-700",
          selectedValue ? "text-gray-800 dark:text-white/90" : "text-gray-400 dark:text-gray-400",
          className,
        )}
        value={selectedValue}
        onChange={handleChange}
      >
        <option value="" disabled={!allowEmpty} className="text-gray-700 dark:bg-gray-900 dark:text-gray-400">
          {placeholder}
        </option>
        {options.map((option) => (
          <option key={option.value} value={option.value} disabled={option.disabled} className="text-gray-700 dark:bg-gray-900 dark:text-gray-400">
            {option.label}
          </option>
        ))}
      </select>
      <span className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-gray-500 dark:text-gray-400">
        <ChevronDownIcon />
      </span>
    </div>
  );
};

export default Select;

/** À partir de ce nombre de choix, la liste se filtre en tapant. */
const SEARCH_MIN = 8;
/** Sans accent ni majuscule : « Écho » se trouve en tapant « echo ». */
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Rang d'un choix pour la frappe : début du libellé, puis début d'un mot, puis n'importe où. */
function rank(label: string, q: string) {
  const l = norm(label);
  if (!q) return 0;
  if (l.startsWith(q)) return 1;
  if (l.split(/[\s·,()/'’-]+/).some((w) => w.startsWith(q))) return 2;
  if (l.includes(q)) return 3;
  return 0;
}

function SearchSelect({ id, options, placeholder, value, onChange, disabled, allowEmpty, error, className }: { id?: string; options: Option[]; placeholder: string; value: string; onChange: (v: string) => void; disabled?: boolean; allowEmpty?: boolean; error?: boolean; className?: string }) {
  const auto = useId();
  const listId = `${id ?? auto}-list`;
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const [box, setBox] = useState<{ left: number; top: number; width: number; up: boolean; maxH: number } | null>(null);
  const current = options.find((o) => o.value === value);
  const nq = norm(q.trim());
  const list = useMemo(() => {
    const base: Option[] = (allowEmpty ? [{ value: "", label: placeholder } as Option] : []).concat(options);
    if (!nq) return base;
    return base
      .map((o, i) => ({ o, r: rank(o.label, nq), i }))
      .filter((x) => x.r > 0)
      .sort((a, b) => a.r - b.r || a.i - b.i)
      .map((x) => x.o);
  }, [options, nq, allowEmpty, placeholder]);
  const place = useCallback(() => {
    const r = btn.current?.getBoundingClientRect();
    if (!r) return;
    const below = window.innerHeight - r.bottom, up = below < 280 && r.top > below;
    setBox({ left: Math.max(8, Math.min(r.left, window.innerWidth - Math.max(r.width, 260) - 8)), top: up ? r.top - 4 : r.bottom + 4, width: Math.max(r.width, 260), up, maxH: Math.max(160, Math.min(340, (up ? r.top : below) - 16)) });
  }, []);
  useLayoutEffect(() => {
    if (!open) return;
    place();
    const on = () => place();
    window.addEventListener("resize", on);
    window.addEventListener("scroll", on, true);
    return () => { window.removeEventListener("resize", on); window.removeEventListener("scroll", on, true); };
  }, [open, place]);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent | TouchEvent) => { const t = e.target as Node; if (!pop.current?.contains(t) && !btn.current?.contains(t)) setOpen(false); };
    document.addEventListener("mousedown", down);
    document.addEventListener("touchstart", down);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("touchstart", down); };
  }, [open]);
  useEffect(() => { if (open) requestAnimationFrame(() => input.current?.focus()); }, [open]);
  useEffect(() => setActive(0), [nq]);
  useEffect(() => { pop.current?.querySelector(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" }); }, [active]);
  const start = (seed = "") => { if (disabled) return; setQ(seed); setOpen(true); const i = list.findIndex((o) => o.value === value); setActive(seed ? 0 : Math.max(0, i)); };
  const choose = (o?: Option) => { if (!o || o.disabled) return; onChange(o.value); setOpen(false); setQ(""); btn.current?.focus(); };
  const keys = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(list.length - 1, a + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    else if (e.key === "Enter") { e.preventDefault(); choose(list[active]); }
    else if (e.key === "Escape") { e.preventDefault(); setOpen(false); btn.current?.focus(); }
    else if (e.key === "Tab") setOpen(false);
  };
  return (
    <div className="relative">
      <button
        ref={btn}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : start())}
        onKeyDown={(e) => {
          if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && e.key !== " ") { e.preventDefault(); if (open) setQ((x) => x + e.key); else start(e.key); }
          else if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") { e.preventDefault(); start(); }
        }}
        className={cn(
          "h-11 w-full truncate rounded-lg border bg-transparent px-4 py-2.5 pe-11 text-start text-sm shadow-theme-xs focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 focus:outline-hidden disabled:cursor-not-allowed disabled:opacity-50 dark:bg-gray-900 dark:focus:border-brand-800",
          error ? "border-error-500" : "border-gray-300 dark:border-gray-700",
          current ? "text-gray-800 dark:text-white/90" : "text-gray-400 dark:text-gray-400",
          className,
        )}
      >
        {current?.label ?? placeholder}
      </button>
      <span className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-gray-500 dark:text-gray-400">
        <ChevronDownIcon />
      </span>
      {open && box && typeof document !== "undefined" &&
        createPortal(
          <div
            ref={pop}
            data-testid="search-select"
            className="fixed z-[100000] flex flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-theme-lg dark:border-gray-700 dark:bg-gray-900"
            style={{ left: box.left, width: box.width, maxHeight: box.maxH, ...(box.up ? { bottom: window.innerHeight - box.top } : { top: box.top }) }}
          >
            <input
              ref={input}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={keys}
              placeholder="Tapez les premières lettres…"
              aria-label="Rechercher dans la liste"
              aria-controls={listId}
              aria-activedescendant={list[active] ? `${listId}-${active}` : undefined}
              className="h-10 w-full shrink-0 border-b border-gray-100 bg-transparent px-3 text-sm text-gray-800 outline-none dark:border-gray-800 dark:text-white/90"
            />
            <ul id={listId} role="listbox" className="custom-scrollbar min-h-0 flex-1 overflow-y-auto py-1">
              {list.map((o, i) => (
                <li
                  key={o.value || "__vide"}
                  id={`${listId}-${i}`}
                  data-i={i}
                  role="option"
                  aria-selected={o.value === value}
                  aria-disabled={o.disabled || undefined}
                  onMouseEnter={() => setActive(i)}
                  onMouseDown={(e) => { e.preventDefault(); choose(o); }}
                  className={cn("cursor-pointer px-3 py-2 text-sm", o.disabled ? "cursor-not-allowed text-gray-300 dark:text-gray-600" : "text-gray-700 dark:text-gray-300", i === active && !o.disabled && "bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300", o.value === value && "font-semibold", !o.value && "text-gray-400")}
                >
                  {o.label}
                </li>
              ))}
              {!list.length && <li className="px-3 py-3 text-sm text-gray-500">Rien qui commence par « {q} ».</li>}
            </ul>
          </div>,
          document.body,
        )}
    </div>
  );
}
