"use client";

import { useNow } from "@/hooks/useNow";
import { activeNotices } from "@/lib/opening";
import { whenText } from "@/lib/reproCase";

/** Annonces de l'éditeur : maintenance prévue ou en cours. */
export default function EditorNotices() {
  const now = useNow();
  const list = activeNotices(now);
  if (!list.length) return null;
  return (
    <div className="mb-4 space-y-2 print:hidden" data-testid="editor-notices">
      {list.map((n) => {
        const on = n.from <= now.slice(0, 16);
        return <p key={n.id} role="status" className="rounded-2xl bg-warning-50 px-4 py-2.5 text-theme-sm text-warning-800 dark:bg-warning-500/10 dark:text-warning-300"><strong>{on ? `Maintenance en cours, jusqu'au ${whenText(n.to)}.` : `Maintenance prévue du ${whenText(n.from)} au ${whenText(n.to)}.`}</strong> {n.text}</p>;
      })}
    </div>
  );
}
