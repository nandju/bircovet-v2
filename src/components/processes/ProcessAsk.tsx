"use client";

import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { processAnswer } from "@/lib/services/aiService";
import { useState } from "react";

const EXAMPLES = ["Comment demander un congé ?", "Qui me remplace pendant mon congé ?", "Que faire en cas d'écart de caisse ?", "Comment prendre un rendez-vous ?"];

/** Question rapide à l'assistant : il répond à partir des fiches de process de la clinique. */
export default function ProcessAsk() {
  const { db, user } = useDemo();
  const [q, setQ] = useState("");
  const [ans, setAns] = useState<ReturnType<typeof processAnswer> | "none" | null>(null);
  const ask = (text = q) => {
    if (!text.trim()) return;
    setQ(text);
    setAns(processAnswer(db, text, user?.id) ?? "none");
  };
  return (
    <section className="rounded-3xl border border-brand-200 bg-brand-25 p-4 sm:p-5 dark:border-brand-500/30 dark:bg-brand-500/5">
      <h2 className="text-base font-semibold text-gray-900 dark:text-white">Une question ? Demandez à l&apos;assistant</h2>
      <p className="text-theme-xs text-gray-600 dark:text-gray-400">Il répond à partir des fiches de process de la clinique, et indique qui fait quoi.</p>
      <form className="mt-3 flex flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); ask(); }}>
        <input aria-label="Votre question" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ex. : comment demander un congé ?" className="h-11 flex-1 rounded-xl border border-gray-300 bg-white px-3 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90" />
        <Button type="submit">Demander</Button>
      </form>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {EXAMPLES.map((x) => <button key={x} type="button" onClick={() => ask(x)} className="rounded-full border border-brand-200 bg-white px-3 py-1 text-theme-xs text-brand-700 hover:border-brand-400 dark:border-brand-500/30 dark:bg-gray-900 dark:text-brand-300">{x}</button>)}
      </div>
      {ans === "none" && <p className="mt-3 rounded-xl bg-white p-3 text-theme-sm text-gray-700 dark:bg-gray-900 dark:text-gray-300">Aucune fiche de process ne répond encore à cette question. Proposez-en une avec « Nouvelle fiche » : la direction la validera, puis l&apos;assistant pourra répondre.</p>}
      {ans && ans !== "none" && (
        <div className="mt-3 rounded-xl bg-white p-3 dark:bg-gray-900">
          <p className="whitespace-pre-line text-theme-sm text-gray-800 dark:text-white/90">{ans.content}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {ans.references.map((r) => r.href && <Link key={r.href} href={r.href} className="text-theme-xs font-medium text-brand-600 hover:underline dark:text-brand-400">{r.label}</Link>)}
          </div>
          <p className="mt-2 text-[11px] text-gray-500">Assistant simulé : la réponse reprend le texte des fiches, sans rien inventer.</p>
        </div>
      )}
    </section>
  );
}
