"use client";

import { Dropdown } from "@/components/ui/dropdown/Dropdown";
import { Link } from "@/i18n/navigation";
import { useEffect, useRef, useState } from "react";

export interface MoreItem {
  label: string;
  hint?: string;
  href?: string;
  /** Lien vers un autre site (plan, itinéraire). */
  external?: boolean;
  onClick?: () => void;
  /** Action à part, en rouge sous un trait (suppression). */
  danger?: boolean;
}

/** Actions moins fréquentes d'une fiche, rangées derrière un seul bouton. */
export default function MoreMenu({ items, label = "Autres actions" }: { items: MoreItem[]; label?: string }) {
  const [open, setOpen] = useState(false);
  /** Côté d'ouverture choisi selon la place disponible : le menu ne sort jamais de l'écran. */
  const [end, setEnd] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      btn.current?.focus();
    };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [open]);
  if (!items.length) return null;
  const cls = "block w-full rounded-lg px-3 py-2.5 text-start text-sm text-gray-800 hover:bg-gray-100 dark:text-white/90 dark:hover:bg-white/5";
  const body = (x: MoreItem) => <><span className="block font-medium">{x.label}</span>{x.hint && <span className="block text-theme-xs text-gray-500">{x.hint}</span>}</>;
  return (
    <div className="relative">
      <button ref={btn} type="button" aria-expanded={open} onClick={() => { const r = btn.current?.getBoundingClientRect(); if (r) setEnd(r.left + 268 > document.documentElement.clientWidth); setOpen((o) => !o); }} className="dropdown-toggle cliva-press inline-flex h-10 items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3.5 text-sm font-medium text-gray-700 hover:border-brand-300 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300">
        {label}<span aria-hidden>▾</span>
      </button>
      <Dropdown isOpen={open} onClose={() => setOpen(false)} className={`w-64 max-w-[calc(100vw-2rem)] p-1.5 ${end ? "" : "inset-s-0 inset-e-auto"}`}>
        {items.map((x) =>
          x.href ? (
            x.external ? <a key={x.label} href={x.href} target="_blank" rel="noopener noreferrer" className={cls} onClick={() => setOpen(false)}>{body(x)}</a> : <Link key={x.label} href={x.href} className={cls} onClick={() => setOpen(false)}>{body(x)}</Link>
          ) : (
            <button key={x.label} type="button" className={x.danger ? `${cls} mt-1 rounded-t-none border-t border-gray-200 text-error-600! dark:border-gray-700` : cls} onClick={() => { setOpen(false); x.onClick?.(); }}>{body(x)}</button>
          ),
        )}
      </Dropdown>
    </div>
  );
}
