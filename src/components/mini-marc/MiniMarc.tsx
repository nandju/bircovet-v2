"use client";

import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { usePathname, useRouter } from "@/i18n/navigation";
import { ChevronDownIcon, CloseIcon, MicrophoneIcon, PaperPlaneIcon, SparklesIcon } from "@/icons";
import { DEFAULT_BRANDING } from "@/lib/branding";
import { getRecentPages, installFieldTracker, trackPageVisit } from "@/lib/miniMarc";
import ChatThread from "./ChatThread";
import { useMiniMarcChat } from "./useMiniMarcChat";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

const DictationPanel = dynamic(() => import("./DictationPanel"), { ssr: false });

const TEXT_TOOLS: { label: string; prefix: string }[] = [
  { label: "Reformuler", prefix: "Reformule ce texte, de façon claire et professionnelle : « " },
  { label: "Corriger", prefix: "Corrige l'orthographe et la grammaire de ce texte, sans en changer le sens : « " },
  { label: "Résumer", prefix: "Résume ce texte en quelques phrases : « " },
];

/**
 * CLIVA AI — assistant flottant de Cliva.
 * Chat + rédaction : DeepSeek via le serveur Cliva (clé côté serveur, connexion vérifiée). Si le service n'est
 * pas configuré, repli transparent sur le moteur d'intentions local (navigation
 * uniquement, clairement identifié).
 * Dictée : transcription serveur + dictée navigateur, insertion contrôlée.
 */
export default function MiniMarc() {
  const { db } = useDemo();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"chat" | "dictation">("chat");
  const [input, setInput] = useState("");
  const chat = useMiniMarcChat();
  const { messages, loading, localMode, lastQuery } = chat;
  const [recent, setRecent] = useState<{ path: string; label: string }[]>([]);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => installFieldTracker(), []);
  useEffect(() => {
    trackPageVisit(pathname);
    setRecent(getRecentPages().filter((p) => p.path !== pathname));
  }, [pathname]);
  useEffect(() => {
    if (open) setRecent(getRecentPages().filter((p) => p.path !== pathname));
  }, [open, pathname]);
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages, loading]);

  // v108 : sur téléphone, la bulle s'efface quand on descend dans la page et revient dès qu'on remonte.
  const [away, setAway] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (Math.abs(y - last) < 12) return;
      setAway(y > last && y > 80 && window.innerWidth < 1024);
      last = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const platform = db.settings.branding?.platformName || DEFAULT_BRANDING.platformName;

  const send = (q: string) => {
    if (!q.trim() || loading) return;
    setInput("");
    void chat.send(q);
  };
  const openPath = (path: string) => {
    setOpen(false);
    router.push(path);
  };

  const applyTool = (prefix: string) => {
    const t = input.trim();
    send(t ? `${prefix}${t} »` : `${prefix.replace(/ « $/, "")} — collez votre texte après les deux points : `);
  };

  return (
    <>
      {/* Fenêtre de discussion */}
      <div
        className={`fixed bottom-36 end-3 md:bottom-24 z-999 flex w-[calc(100vw-1.5rem)] max-w-sm origin-bottom-right flex-col overflow-hidden rounded-3xl border border-gray-200/70 bg-white shadow-cliva shadow-theme-xl transition-all duration-200 sm:end-5 dark:border-gray-700 dark:bg-gray-900 print:hidden ${
          open ? "pointer-events-auto scale-100 opacity-100" : "pointer-events-none scale-95 opacity-0"
        }`}
        role="dialog"
        aria-label="CLIVA AI — assistant"
        style={{ height: "min(560px, calc(100vh - 8rem))" }}
      >
        <div className="flex items-center gap-2.5 border-b border-gray-200 bg-brand-500 px-4 py-3 dark:border-gray-700">
          <span className="flex size-9 items-center justify-center rounded-full bg-white/15 text-white">
            <SparklesIcon className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">CLIVA AI</p>
            <p className="truncate text-[11px] text-white/75">Assistant {platform}{localMode ? " — mode local (IA non configurée)" : " — activité, rédaction, dictée"}</p>
          </div>
          <button type="button" onClick={() => setOpen(false)} className="rounded-full p-1.5 text-white/80 hover:bg-white/15 hover:text-white" aria-label="Réduire">
            <ChevronDownIcon className="size-4" />
          </button>
          <button type="button" onClick={() => { setOpen(false); chat.reset(); }} className="rounded-full p-1.5 text-white/80 hover:bg-white/15 hover:text-white" aria-label="Fermer et effacer la conversation">
            <CloseIcon className="size-4" />
          </button>
        </div>

        <div className="flex border-b border-gray-200 dark:border-gray-700">
          {(["chat", "dictation"] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`flex-1 px-3 py-2 text-sm font-medium transition ${tab === k ? "border-b-2 border-brand-500 text-brand-600 dark:text-brand-400" : "text-gray-500 hover:text-gray-700 dark:text-gray-400"}`}
            >
              {k === "chat" ? "Assistance" : "Dictée vocale"}
            </button>
          ))}
        </div>

        {tab === "dictation" ? (
          <DictationPanel />
        ) : (
          <>
            <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto p-4">
              <ChatThread messages={messages} loading={loading} lastQuery={lastQuery} onRetry={send} onOpen={openPath} />
              {recent.length > 0 && (
                <div>
                  <p className="mb-1.5 text-theme-xs font-medium text-gray-400">Pages récentes</p>
                  <div className="flex flex-wrap gap-1.5">
                    {recent.slice(0, 4).map((p) => (
                      <button key={p.path} type="button" onClick={() => { setOpen(false); router.push(p.path); }} className="rounded-full border border-gray-200 px-2.5 py-1 text-theme-xs text-gray-600 hover:border-brand-300 hover:text-brand-600 dark:border-gray-700 dark:text-gray-300">
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="border-t border-gray-200 p-3 dark:border-gray-700">
              <div className="mb-2 flex flex-wrap gap-1.5">
                {input.trim()
                  ? TEXT_TOOLS.map((t) => (
                      <button key={t.label} type="button" onClick={() => applyTool(t.prefix)} disabled={loading} className="rounded-full bg-brand-50 px-2.5 py-1 text-theme-xs font-medium text-brand-600 hover:bg-brand-100 disabled:opacity-40 dark:bg-brand-500/10 dark:text-brand-400">
                        {t.label}
                      </button>
                    ))
                  : chat.suggestions.slice(0, 3).map(({ q: s }) => (
                      <button key={s} type="button" onClick={() => send(s)} disabled={loading} className="rounded-full bg-gray-100 px-2.5 py-1 text-theme-xs text-gray-600 hover:bg-gray-200 disabled:opacity-40 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700">
                        {s}
                      </button>
                    ))}
              </div>
              <form
                className="flex items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  send(input);
                }}
              >
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Question sur l'activité, texte à retravailler…"
                  className="h-10 flex-1 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 outline-none focus:border-brand-300 dark:border-gray-700 dark:text-white/90"
                />
                <Button size="sm" type="submit" disabled={!input.trim() || loading} className="shrink-0" startIcon={<PaperPlaneIcon />}>
                  Envoyer
                </Button>
              </form>
            </div>
          </>
        )}
      </div>

      {/* Bulle flottante */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] end-4 z-999 flex size-13 items-center justify-center rounded-full bg-brand-500 text-white shadow-theme-xl transition duration-200 hover:bg-brand-600 focus:translate-y-0 focus:opacity-100 focus:outline-none focus:ring-4 focus:ring-brand-500/30 md:bottom-6 md:end-6 print:hidden ${away && !open ? "pointer-events-none translate-y-24 opacity-0" : ""}`}
        aria-label={open ? "Réduire CLIVA AI" : "Ouvrir CLIVA AI, l'assistant"}
        aria-expanded={open}
      >
        {open ? <ChevronDownIcon className="size-6" /> : <span className="relative"><SparklesIcon className="size-6" /><MicrophoneIcon className="absolute -bottom-0.5 -end-1 size-3.5 text-white/90" /></span>}
      </button>
    </>
  );
}
