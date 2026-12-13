"use client";

import DemoNotice from "@/components/common/DemoNotice";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import TextArea from "@/components/form/input/TextArea";
import ChatThread from "@/components/mini-marc/ChatThread";
import { useMiniMarcChat } from "@/components/mini-marc/useMiniMarcChat";
import Button from "@/components/ui/button/Button";
import { useRouter } from "@/i18n/navigation";
import { PaperPlaneIcon, PlusIcon } from "@/icons";
import { useEffect, useRef, useState } from "react";

const TEXT_EXAMPLES = [
  "Reformule ce texte de façon claire et professionnelle : « »",
  "Prépare un plan de compte rendu de visite d'élevage",
  "Comment enregistrer une dépense ?",
];

/**
 * Assistant IA : CLIVA AI en grand. Même conversation que la bulle : questions sur l'activité
 * (calculées par Cliva, selon les droits), rédaction et navigation par l'IA si elle est configurée.
 */
export default function AssistantPage() {
  const router = useRouter();
  const chat = useMiniMarcChat();
  const [prompt, setPrompt] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [chat.messages.length, chat.loading]);

  const send = (text = prompt) => {
    if (!text.trim() || chat.loading) return;
    setPrompt("");
    void chat.send(text);
  };

  return (
    <div className="space-y-4">
      <PageBreadcrumb pageTitle="CLIVA AI" subtitle="L'assistant de Cliva : questions sur l'activité, rédaction, navigation" />
      <DemoNotice tone="info">
        Les questions sur l&apos;activité (rendez-vous, stock, hospitalisés, recettes…) sont calculées par Cliva avec vos droits : la réponse l&apos;indique « sans IA ». Pour une question que Cliva ne reconnaît pas, l&apos;IA peut demander un seul de ces calculs ; seul son résultat lui est transmis, jamais la base, ni téléphone, ni adresse. L&apos;assistant ne pose pas de diagnostic, n&apos;invente ni dose ni prescription et ne valide rien.
      </DemoNotice>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[18rem_1fr]">
        <aside className="space-y-4 rounded-3xl border border-gray-200/70 bg-white p-4 shadow-cliva dark:border-gray-800 dark:bg-white/3">
          <Button size="sm" className="w-full" startIcon={<PlusIcon />} onClick={chat.reset}>
            Nouvelle conversation
          </Button>
          <div>
            <p className="mb-2 text-theme-xs font-medium text-gray-400 uppercase">Activité de la clinique</p>
            <div className="flex flex-wrap gap-1.5">
              {chat.suggestions.map((s) => (
                <button key={s.q} type="button" onClick={() => send(s.q)} disabled={chat.loading} className="rounded-full border border-gray-200 px-3 py-1.5 text-theme-xs text-gray-700 hover:border-brand-300 hover:text-brand-700 disabled:opacity-40 dark:border-gray-700 dark:text-gray-300">
                  {s.q}
                </button>
              ))}
            </div>
            <p className="mt-2 text-theme-xs text-gray-500">Aussi : « stock de &lt;produit&gt; », « fiche de &lt;nom de l&apos;animal&gt; », « RDV de vendredi », « recettes du mois »…</p>
          </div>
          <div>
            <p className="mb-2 text-theme-xs font-medium text-gray-400 uppercase">Rédaction et aide (IA)</p>
            <div className="flex flex-col gap-1.5">
              {TEXT_EXAMPLES.map((t) => (
                <button key={t} type="button" onClick={() => setPrompt(t)} className="rounded-lg border border-gray-200 px-3 py-1.5 text-start text-theme-xs text-gray-600 hover:border-brand-300 hover:text-brand-700 dark:border-gray-700 dark:text-gray-400">
                  {t}
                </button>
              ))}
            </div>
          </div>
        </aside>

        <section className="flex min-h-[60vh] flex-col rounded-3xl border border-gray-200/70 bg-white shadow-cliva dark:border-gray-800 dark:bg-white/3">
          <div className="custom-scrollbar flex-1 space-y-3 overflow-y-auto p-4 sm:p-5">
            <ChatThread wide messages={chat.messages} loading={chat.loading} lastQuery={chat.lastQuery} onRetry={send} onOpen={(p) => router.push(p)} />
            <div ref={endRef} />
          </div>
          <div className="border-t border-gray-100 p-3 dark:border-gray-800">
            {chat.localMode && <p className="mb-2 text-theme-xs text-gray-500">IA non configurée : Cliva répond aux questions sur l&apos;activité et à la navigation.</p>}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
              className="flex items-end gap-2"
            >
              <div className="flex-1">
                <TextArea value={prompt} onChange={setPrompt} rows={2} placeholder="Ex. « Qui est hospitalisé ? », « Stock d'ivermectine ? », « Résume ce texte : … »" />
              </div>
              <Button type="submit" disabled={!prompt.trim() || chat.loading} className="mb-0.5" startIcon={<PaperPlaneIcon />}>
                Envoyer
              </Button>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}
