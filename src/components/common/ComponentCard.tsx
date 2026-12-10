"use client";

import { cn } from "@/utils";
import React, { useEffect, useState } from "react";

interface ComponentCardProps {
  title: string;
  children: React.ReactNode;
  className?: string; // Additional custom classes for styling
  desc?: React.ReactNode; // Description text
  actions?: React.ReactNode; // Actions affichées dans l'en-tête
  bodyClassName?: string;
  /**
   * Volet dépliable : un appui sur le titre l'ouvre ou le ferme (« open » ouvert au départ, « closed » fermé).
   * L'état est retenu sur l'appareil pour chaque carte (clé `foldKey`, sinon le titre).
   */
  collapsible?: "open" | "closed";
  foldKey?: string;
  /** Résumé affiché quand le volet est fermé (ex. « 3 aliments conseillés »). */
  summary?: React.ReactNode;
}

const readFold = (k: string): boolean | null => {
  try {
    const v = localStorage.getItem(`cliva.fold.${k}`);
    return v === null ? null : v === "1";
  } catch {
    return null;
  }
};

const ComponentCard: React.FC<ComponentCardProps> = ({ title, children, className = "", desc = "", actions, bodyClassName, collapsible, foldKey, summary }) => {
  const key = foldKey ?? title;
  const [open, setOpen] = useState(collapsible !== "closed");
  useEffect(() => {
    if (!collapsible) return;
    const v = readFold(key);
    if (v !== null) setOpen(v);
  }, [collapsible, key]);
  const toggle = () => {
    const next = !open;
    setOpen(next);
    try {
      localStorage.setItem(`cliva.fold.${key}`, next ? "1" : "0");
    } catch {
      /* stockage indisponible : l'état reste pour cette page */
    }
  };
  const shown = !collapsible || open;
  return (
    <div className={cn("min-w-0 rounded-3xl border border-gray-200/70 bg-white shadow-cliva dark:border-gray-800 dark:bg-white/3", className)}>
      {/* Card Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-4 sm:px-5">
        {collapsible ? (
          <button type="button" onClick={toggle} aria-expanded={open} className="flex min-w-0 flex-1 items-start gap-2 text-start">
            <span aria-hidden className={cn("mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-gray-100 text-[11px] text-gray-500 transition-transform dark:bg-white/10", open && "rotate-90")}>›</span>
            <span className="min-w-0">
              <span className="block text-base font-medium text-gray-800 dark:text-white/90">{title}</span>
              {desc && open && <span className="mt-0.5 block text-sm text-gray-500 dark:text-gray-400">{desc}</span>}
              {!open && summary && <span className="mt-0.5 block truncate text-sm text-gray-500 dark:text-gray-400">{summary}</span>}
            </span>
          </button>
        ) : (
          <div className="min-w-0">
            <h3 className="text-base font-medium text-gray-800 dark:text-white/90">{title}</h3>
            {desc && <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">{desc}</p>}
          </div>
        )}
        {actions && shown && <div className="flex flex-wrap items-center gap-2 print:hidden">{actions}</div>}
      </div>

      {/* Card Body */}
      {shown && (
        <div className={cn("border-t border-gray-100 p-4 sm:p-5 dark:border-gray-800", bodyClassName)}>
          <div className="space-y-5">{children}</div>
        </div>
      )}
    </div>
  );
};

export default ComponentCard;
