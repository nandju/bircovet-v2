"use client";

import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { appendNote, priceNotesOf } from "@/lib/priceNotes";

/** Boutons sous les notes d'un devis ou d'une estimation : ajoutent un message type (ce que comprend la consultation…). */
export default function PriceNotePicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { db } = useDemo();
  const notes = priceNotesOf(db);
  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-1.5" data-testid="price-notes">
      <span className="text-theme-xs text-gray-500">Message type :</span>
      {notes.map((n) => {
        const on = value.includes(n.text.split("\n")[0]);
        return (
          <button key={n.id} type="button" disabled={on} title={n.text} onClick={() => onChange(appendNote(value, n.text))} className={`rounded-full border px-2.5 py-0.5 text-[11px] ${on ? "border-success-300 bg-success-50 text-success-700 dark:bg-success-500/10" : "border-gray-200 text-gray-700 hover:border-brand-300 hover:bg-brand-25 dark:border-gray-700 dark:text-gray-300"}`}>
            {on ? "✓ " : "+ "}
            {n.title}
          </button>
        );
      })}
      <Link href="/administration/parametres" className="text-[11px] text-brand-600 hover:underline dark:text-brand-400">Modifier les textes</Link>
    </div>
  );
}
