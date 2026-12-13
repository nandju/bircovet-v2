"use client";

/**
 * Conseils affichés pendant la rédaction d'une ordonnance : associations, délais entre deux médicaments,
 * précautions d'espèce ou de race. Le prescripteur reporte d'un clic ceux qu'il veut sur l'ordonnance.
 */
import { useDemo } from "@/context/DemoStoreContext";
import { rxAdviceFor, type RxAdviceItem } from "@/lib/rxAdvice";
import { cn } from "@/utils";
import { useMemo, useState } from "react";

const TONE: Record<RxAdviceItem["level"], { box: string; tag: string; label: string }> = {
  danger: { box: "border-error-200 bg-error-25 dark:border-error-800 dark:bg-error-500/10", tag: "bg-error-100 text-error-700 dark:bg-error-500/20 dark:text-error-300", label: "À éviter" },
  attention: { box: "border-warning-200 bg-warning-25 dark:border-warning-800 dark:bg-warning-500/10", tag: "bg-warning-100 text-warning-800 dark:bg-warning-500/20 dark:text-warning-300", label: "Attention" },
  conseil: { box: "border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-white/[0.03]", tag: "bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300", label: "Conseil" },
};

export default function RxAdvicePanel({ productIds, patientId, note, onAddNote, excludeOrderId, contextText }: { productIds: string[]; patientId?: string; note: string; onAddNote: (text: string) => void; excludeOrderId?: string; /** Texte de la consultation en cours (pas encore enregistré) : diagnostic, examen… */ contextText?: string }) {
  const { db } = useDemo();
  const [open, setOpen] = useState(true);
  const key = productIds.filter(Boolean).join(",");
  const items = useMemo(() => rxAdviceFor(db, key ? key.split(",") : [], patientId, { excludeOrderId, contextText }), [db, key, patientId, excludeOrderId, contextText]);
  if (!items.length) return null;
  const strong = items.filter((i) => i.level !== "conseil").length;
  return (
    <section aria-label="Conseils pour cette ordonnance" className="rounded-2xl border border-gray-200 p-3 dark:border-gray-800">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center justify-between gap-2 text-start">
        <span className="text-sm font-semibold text-gray-800 dark:text-white/90">
          Conseils d&apos;utilisation et interactions ({items.length})
          {strong > 0 && <span className="ms-2 rounded-full bg-warning-100 px-2 py-0.5 text-[11px] font-medium text-warning-800 dark:bg-warning-500/20 dark:text-warning-300">{strong} à vérifier</span>}
        </span>
        <span className="text-theme-xs text-gray-500">{open ? "Masquer" : "Voir"}</span>
      </button>
      {open && (
        <div className="mt-2 space-y-2">
          {items.map((i) => {
            const added = !!i.note && note.includes(i.note);
            return (
              <div key={i.id} className={cn("rounded-xl border p-2.5 text-theme-sm", TONE[i.level].box)}>
                <p className="font-medium text-gray-800 dark:text-white/90">
                  <span className={cn("me-2 rounded-full px-2 py-0.5 text-[11px] font-medium", TONE[i.level].tag)}>{TONE[i.level].label}</span>
                  {i.title}
                </p>
                <p className="mt-1 text-gray-600 dark:text-gray-400">{i.text}</p>
                {i.note && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <span className="text-theme-xs italic text-gray-500">« {i.note} »</span>
                    <button type="button" disabled={added} onClick={() => onAddNote(i.note!)} className="rounded-lg border border-brand-200 px-2.5 py-1 text-theme-xs font-medium text-brand-700 hover:bg-brand-25 disabled:border-gray-200 disabled:text-gray-400 dark:border-brand-800 dark:text-brand-300">
                      {added ? "Ajouté à l'ordonnance" : "Ajouter à l'ordonnance"}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
          <p className="text-theme-xs text-gray-500">Repères de bonnes pratiques, à vérifier avec la notice du produit et votre jugement clinique. Vous choisissez ce qui va sur l&apos;ordonnance.</p>
        </div>
      )}
    </section>
  );
}

/** Ajoute une consigne à la fin du texte de l'ordonnance, sur une nouvelle ligne. */
export const appendNote = (note: string, text: string) => (note.includes(text) ? note : note.trim() ? `${note.trim()}\n${text}` : text);
