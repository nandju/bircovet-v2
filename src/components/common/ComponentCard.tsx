"use client";
import { FarmIcon } from "@/components/farms/FarmIcon";

import { cn } from "@/utils";
import React, { useState } from "react";

interface ComponentCardProps {
  title: string;
  children: React.ReactNode;
  className?: string; // Additional custom classes for styling
  desc?: React.ReactNode; // Description text
  actions?: React.ReactNode; // Actions affichées dans l'en-tête
  bodyClassName?: string;
  /** Les volets démarrent fermés à chaque ouverture du dossier. */
  collapsible?: "open" | "closed";
  /** Volet déjà ouvert à l'arrivée : à réserver à l'essentiel de la page. */
  startOpen?: boolean;
  foldKey?: string;
  /** Résumé affiché quand le volet est fermé (ex. « 3 aliments conseillés »). */
  summary?: React.ReactNode;
}

const ComponentCard: React.FC<ComponentCardProps> = ({ title, children, className = "", desc = "", actions, bodyClassName, collapsible, foldKey, summary, startOpen = false }) => {
  const [open,setOpen]=useState(startOpen);
  const [compact,foldCard]=useState(false);
  const toggle=()=>setOpen(v=>!v);
  const printable=title==="Compte rendu de consultation"||title==="Actes";
  const fold=collapsible||printable||["Statut financier","Suivi et contrôle","Prescriptions","Examens et documents","Examens complémentaires","Papiers et fichiers sur le Drive","Prescrit mais non pris au comptoir","Vaccins faits","Ordonnance remise au propriétaire"].includes(title);
  const shown = !fold || open;
  return (
    <div className={cn("cv-card min-w-0 rounded-3xl border border-gray-200/70 bg-white shadow-cliva dark:border-gray-800 dark:bg-white/3", className)}>
      {/* Card Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-4 sm:px-5">
        {fold ? (
          <button type="button" onClick={toggle} aria-expanded={open} className="flex min-w-0 flex-1 items-start gap-2 text-start">
            <span aria-hidden className={cn("mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-gray-100 text-[11px] text-gray-500 transition-transform dark:bg-white/10", open && "rotate-90")}>›</span>
            <span className="min-w-0">
              <span className="block text-base font-medium text-gray-800 dark:text-white/90"><FarmIcon label={foldKey?.startsWith("herd-") ? "Cheptel" : title} />{title}</span>
              {desc && open && <span className="mt-0.5 block text-sm text-gray-500 dark:text-gray-400">{desc}</span>}
              {!open && summary && <span className="mt-0.5 block truncate text-sm text-gray-500 dark:text-gray-400">{summary}</span>}
            </span>
          </button>
        ) : (
          <div className="min-w-0">
            <h3 className="text-base font-medium text-gray-800 dark:text-white/90"><FarmIcon label={foldKey?.startsWith("herd-") ? "Cheptel" : title} />{title}</h3>
            {desc && <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">{desc}</p>}
          </div>
        )}
        {((!fold&&title)||(actions&&shown))&&<div className="ms-auto flex flex-wrap items-center justify-end gap-2 print:hidden">
        {actions && shown && actions}
        {!fold&&title&&<button className="cv-toggle print:hidden" type="button" aria-expanded={!compact} aria-label={(compact?"Déplier ":"Replier ")+title} onClick={()=>foldCard(!compact)}>{compact?"+":"−"}</button>}
        </div>}
      </div>

      {/* Card Body */}
      {(shown||printable) && (
        <div className={cn(!fold&&compact&&"cv-card-folded",!shown&&"hidden print:block","border-t border-gray-100 p-4 sm:p-5 dark:border-gray-800", bodyClassName)}>
          <div className="space-y-5">{children}</div>
        </div>
      )}
    </div>
  );
};

export default ComponentCard;
