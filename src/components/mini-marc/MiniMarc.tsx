"use client";

import BodyPortal from "@/components/common/BodyPortal";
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
 * Mini Marc — assistant flottant de Cliva.
 * Chat + rédaction : API serveur Gemini (clé côté serveur). Si le service n'est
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
  // Hauteur RÉELLE de l'en-tête de l'application (1 ou 2 lignes selon la largeur) :
  // exposée en --header-height pour que le panneau ne passe jamais dessous.
  useEffect(() => {
    const header = document.querySelector<HTMLElement>("[data-app-header]");
    if (!header) return;
    const root = document.documentElement;
    const sync = () => root.style.setProperty("--header-height", `${Math.ceil(header.getBoundingClientRect().height)}px`);
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(header);
    return () => ro.disconnect();
  }, []);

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
    <BodyPortal>
      {/* Fenêtre de discussion — rendue dans document.body (aucun parent ne peut la couper)
          et au-dessus de l'en-tête, des menus et de la barre latérale (z-999999).
          Téléphone (< 640 px) : plein écran. Au-delà : ancrée en bas à droite (bas à 6rem),
          hauteur ≤ 100dvh − hauteur réelle de l'en-tête − 7rem : le haut reste toujours
          1rem sous l'en-tête ; seule la conversation défile. */}
      <div
        className={`fixed inset-0 z-999999 flex h-dvh w-full flex-col overflow-hidden bg-white transition-all duration-200 sm:inset-auto sm:end-5 sm:bottom-24 sm:h-[min(35rem,calc(100dvh_-_var(--header-height,80px)_-_7rem))] sm:w-[calc(100vw-2.5rem)] sm:max-w-sm sm:origin-bottom-right sm:rounded-3xl sm:border sm:border-gray-200/70 sm:shadow-cliva sm:shadow-theme-xl dark:bg-gray-900 sm:dark:border-gray-700 print:hidden ${
          open ? "pointer-events-auto visible scale-100 opacity-100" : "pointer-events-none invisible scale-95 opacity-0"
        }`}
        role="dialog"
        aria-modal={open}
        aria-hidden={!open}
        aria-label="Mini Marc — assistant"
      >
        <div className="flex shrink-0 items-center gap-2.5 border-b border-gray-200 bg-brand-500 px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:pt-3 dark:border-gray-700">
          <span className="flex size-9 items-center justify-center rounded-full bg-white/15 text-white">
            <SparklesIcon className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">Mini Marc</p>
            <p className="truncate text-[11px] text-white/75">Assistant {platform}{localMode ? " — mode local (IA non configurée)" : " — activité, rédaction, dictée"}</p>
          </div>
          <button type="button" onClick={() => setOpen(false)} className="hidden rounded-full p-1.5 text-white/80 hover:bg-white/15 hover:text-white sm:block" aria-label="Réduire">
            <ChevronDownIcon className="size-4" />
          </button>
          <button type="button" onClick={() => { setOpen(false); chat.reset(); }} className="rounded-full p-1.5 text-white/80 hover:bg-white/15 hover:text-white" aria-label="Fermer et effacer la conversation">
            <CloseIcon className="size-4" />
          </button>
        </div>

        <div className="flex shrink-0 border-b border-gray-200 dark:border-gray-700">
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

            <div className="shrink-0 border-t border-gray-200 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-3 dark:border-gray-700">
              <div className="mb-2 flex max-h-16 flex-wrap gap-1.5 overflow-y-auto">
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
        aria-label={open ? "Réduire Mini Marc" : "Ouvrir Mini Marc, l'assistant"}
        aria-expanded={open}
      >
        {open ? <ChevronDownIcon className="size-6" /> : <span className="relative"><SparklesIcon className="size-6" /><MicrophoneIcon className="absolute -bottom-0.5 -end-1 size-3.5 text-white/90" /></span>}
      </button>
    </BodyPortal>
  );
}
