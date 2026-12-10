"use client";

import { CopyIcon, RefreshIcon } from "@/icons";
import { sourceNote, type ChatMessage } from "./useMiniMarcChat";

/** Fil de discussion de Mini Marc (bulle et page « Assistant IA »). */
export default function ChatThread({
  messages,
  loading,
  lastQuery,
  onRetry,
  onOpen,
  wide = false,
}: {
  messages: ChatMessage[];
  loading: boolean;
  lastQuery: string;
  onRetry: (q: string) => void;
  onOpen: (path: string) => void;
  wide?: boolean;
}) {
  return (
    <>
      {messages.map((m, i) => {
        const note = sourceNote(m);
        return (
          <div key={i} className={`group flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div
              data-testid={m.role === "assistant" ? "mm-answer" : undefined}
              className={`${wide ? "max-w-[80%]" : "max-w-[85%]"} rounded-2xl px-3.5 py-2 text-sm ${m.role === "user" ? "bg-brand-500 text-white" : m.error ? "bg-error-50 text-error-700 dark:bg-error-500/10 dark:text-error-400" : "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-100"}`}
            >
              <p className="whitespace-pre-wrap">{m.text}</p>
              {note && <p className="mt-1.5 text-[11px] text-gray-500 dark:text-gray-400">{note}</p>}
              {m.role === "assistant" && !m.error && (
                <button type="button" onClick={() => void navigator.clipboard?.writeText(m.text)} className="mt-1 inline-flex items-center gap-1 text-[11px] text-gray-400 transition hover:text-brand-600">
                  <CopyIcon className="size-3" /> Copier
                </button>
              )}
              {m.error && lastQuery && i === messages.length - 1 && (
                <button type="button" onClick={() => onRetry(lastQuery)} className="mt-1.5 inline-flex items-center gap-1 rounded-md border border-error-200 px-2 py-0.5 text-[11px] font-medium hover:bg-error-100 dark:border-error-500/30">
                  <RefreshIcon className="size-3" /> Réessayer
                </button>
              )}
              {m.actions && (
                <div className="mt-2 flex flex-col gap-1.5">
                  {m.actions.map((a) => (
                    <button
                      key={a.path}
                      type="button"
                      onClick={() => onOpen(a.path)}
                      className="rounded-lg bg-white px-3 py-1.5 text-start text-theme-xs font-medium text-brand-600 shadow-theme-xs transition hover:bg-brand-50 dark:bg-gray-700 dark:text-brand-400 dark:hover:bg-gray-600"
                    >
                      {a.label} →
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })}
      {loading && (
        <div className="flex justify-start">
          <div className="flex items-center gap-1.5 rounded-2xl bg-gray-100 px-3.5 py-2.5 dark:bg-gray-800" aria-label="Mini Marc réfléchit">
            {[0, 1, 2].map((d) => (
              <span key={d} className="size-1.5 animate-bounce rounded-full bg-gray-400" style={{ animationDelay: `${d * 150}ms` }} />
            ))}
          </div>
        </div>
      )}
    </>
  );
}
