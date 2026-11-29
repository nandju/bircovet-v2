"use client";

import { IMAGE_SPECS, specOf } from "@/lib/imageSpecs";
import { useState } from "react";

/** Rappel compact sous un bouton d'import : format conseillé et recadrage automatique. */
export function ImageSpecHint({ spec }: { spec: string }) {
  const s = specOf(spec);
  return (
    <p className="mt-1 text-[11px] text-gray-500">
      Conseillé : <strong>{s.size}</strong> ({s.ratio}), {s.format}. L&apos;image est recadrée et allégée automatiquement{s.note ? `. ${s.note}` : "."}
    </p>
  );
}

/** Tableau de tous les formats d'image (à donner au graphiste ou au laboratoire annonceur). */
export default function ImageSpecs({ defaultOpen = false }: { defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-3 text-theme-sm dark:border-gray-800 dark:bg-white/3">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center justify-between text-start font-medium text-gray-800 dark:text-white/90">
        Dimensions conseillées des images et des pubs
        <span className="text-gray-400">{open ? "▲" : "▼"}</span>
      </button>
      {open && (
        <div className="custom-scrollbar mt-2 overflow-x-auto">
          <table className="w-full min-w-[640px]">
            <thead className="text-theme-xs text-gray-500">
              <tr className="border-b border-gray-100 dark:border-gray-800">
                <th className="py-1.5 text-start font-medium">Emplacement</th>
                <th className="py-1.5 text-start font-medium">Dimensions</th>
                <th className="py-1.5 text-start font-medium">Format</th>
                <th className="py-1.5 text-start font-medium">Poids</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {IMAGE_SPECS.map((s) => (
                <tr key={s.key} className="align-top">
                  <td className="py-1.5 pe-3 text-gray-700 dark:text-gray-300">{s.where}{s.note && <span className="block text-[11px] text-gray-500">{s.note}</span>}</td>
                  <td className="py-1.5 pe-3 whitespace-nowrap font-medium">{s.size}<span className="block text-[11px] font-normal text-gray-500">{s.ratio}</span></td>
                  <td className="py-1.5 pe-3 text-gray-600 dark:text-gray-400">{s.format}</td>
                  <td className="py-1.5 text-gray-600 dark:text-gray-400">{s.weight}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-[11px] text-gray-500">Cliva recadre et allège chaque image à l&apos;import : une photo plus grande est acceptée, mais un visuel préparé au bon format garde le texte lisible.</p>
        </div>
      )}
    </section>
  );
}
