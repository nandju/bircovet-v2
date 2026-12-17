"use client";

/**
 * v104 : un seul champ pour la ligne de facture. On tape 2 ou 3 lettres : la liste propose les actes du tarif et les
 * produits (avec leur prix). Si rien ne correspond, on garde ce qu'on a écrit comme libellé libre et on fixe le prix.
 */
import { formatXOF } from "@/lib/format";
import { cn } from "@/utils";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

export interface PickItem {
  kind: "tarif" | "produit";
  id: string;
  label: string;
  price?: number;
  hint?: string;
}

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function rankItems(items: PickItem[], q: string, max = 30): PickItem[] {
  const n = norm(q.trim());
  if (!n) return items.slice(0, max);
  const scored: [number, PickItem][] = [];
  for (const it of items) {
    const l = norm(it.label);
    const i = l.indexOf(n);
    if (i < 0) continue;
    scored.push([i === 0 ? 0 : /[\s(\-/,.]/.test(l[i - 1] ?? "") ? 1 : 2, it]);
  }
  return scored.sort((a, b) => a[0] - b[0] || a[1].label.localeCompare(b[1].label)).slice(0, max).map((x) => x[1]);
}

export default function ItemPicker({ value, items, onPick, onText, disabled, label = "Article ou acte", placeholder = "Tapez 2 ou 3 lettres…" }: { value: string; items: PickItem[]; onPick: (it: PickItem) => void; onText: (text: string) => void; disabled?: boolean; label?: string; placeholder?: string }) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const [q, setQ] = useState(value);
  const [hi, setHi] = useState(0);
  const ref = useRef<HTMLInputElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number; width: number } | null>(null);
  useEffect(() => setQ(value), [value]);
  const list = useMemo(() => rankItems(items, q), [items, q]);
  const freeRow = q.trim() && !list.some((x) => norm(x.label) === norm(q.trim()));
  const total = list.length + (freeRow ? 1 : 0);
  useLayoutEffect(() => {
    if (!open || !ref.current) return;
    const place = () => { const r = ref.current!.getBoundingClientRect(); setPos({ left: r.left, top: r.bottom + 4, width: Math.max(r.width, 300) }); };
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => { window.removeEventListener("scroll", place, true); window.removeEventListener("resize", place); };
  }, [open]);
  const choose = (i: number) => {
    if (i < list.length) { onPick(list[i]); setQ(list[i].label); }
    else onText(q.trim());
    setOpen(false);
  };
  return (
    <div className="relative min-w-0">
      <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">{label}</label>
      <input
        ref={ref}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={label}
        data-testid="item-picker"
        value={q}
        disabled={disabled}
        placeholder={placeholder}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => { setOpen(false); if (q !== value) onText(q.trim()); }, 150)}
        onChange={(e) => { setQ(e.target.value); setOpen(true); setHi(0); }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setHi((h) => Math.min(total - 1, h + 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(0, h - 1)); }
          else if (e.key === "Enter" && open && total) { e.preventDefault(); choose(hi); }
          else if (e.key === "Escape") setOpen(false);
        }}
        className="h-11 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm shadow-theme-xs focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 focus:outline-hidden disabled:opacity-60 dark:border-gray-700 dark:text-white/90"
      />
      {open && pos && total > 0 && typeof document !== "undefined" &&
        createPortal(
          <ul id={listId} role="listbox" data-testid="item-picker-list" style={{ position: "fixed", left: pos.left, top: pos.top, width: pos.width, zIndex: 100000 }} className="max-h-72 overflow-y-auto rounded-xl border border-gray-200 bg-white p-1 shadow-theme-lg dark:border-gray-700 dark:bg-gray-900">
            {list.map((it, i) => (
              <li key={`${it.kind}-${it.id}`} role="option" aria-selected={i === hi} onMouseDown={(e) => { e.preventDefault(); choose(i); }} onMouseEnter={() => setHi(i)} className={cn("flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm", i === hi ? "bg-brand-50 dark:bg-white/10" : "")}>
                <span className="min-w-0">
                  <span className="block truncate text-gray-800 dark:text-white/90">{it.label}</span>
                  <span className="block text-[11px] text-gray-500">{it.kind === "tarif" ? "Acte du tarif" : "Produit"}{it.hint ? ` · ${it.hint}` : ""}</span>
                </span>
                {it.price !== undefined && <span className="shrink-0 tabular-nums text-theme-xs text-gray-600 dark:text-gray-300">{formatXOF(it.price)}</span>}
              </li>
            ))}
            {freeRow && (
              <li role="option" aria-selected={hi === list.length} onMouseDown={(e) => { e.preventDefault(); choose(list.length); }} onMouseEnter={() => setHi(list.length)} className={cn("cursor-pointer rounded-lg px-3 py-2 text-sm text-brand-700 dark:text-brand-300", hi === list.length ? "bg-brand-50 dark:bg-white/10" : "")}>
                Libellé libre : « {q.trim()} » <span className="text-[11px] text-gray-500">(vous fixez le prix)</span>
              </li>
            )}
          </ul>,
          document.body,
        )}
    </div>
  );
}

export { netFromPct, pctFromNet } from "@/lib/discount";
