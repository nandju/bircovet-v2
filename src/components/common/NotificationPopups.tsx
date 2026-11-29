"use client";

import BodyPortal from "@/components/common/BodyPortal";
import { useRouter } from "@/i18n/navigation";
import { CloseIcon } from "@/icons";
import type { AppNotification } from "@/lib/types";
import { cn } from "@/utils";
import { useEffect } from "react";

const DOT: Record<AppNotification["level"], string> = { info: "bg-tertiary-500", succes: "bg-brand-500", alerte: "bg-warning-500", critique: "bg-error-500" };
const AUTO_CLOSE_MS = 8000;

interface NotificationPopupsProps {
  items: AppNotification[];
  onClose: (id: string) => void;
}

/** Fenêtres de notification en haut à droite (sous l'en-tête), au-dessus de tout. */
export default function NotificationPopups({ items, onClose }: NotificationPopupsProps) {
  if (!items.length) return null;
  return (
    <BodyPortal>
      <div
        className="pointer-events-none fixed end-3 z-999999 flex w-[calc(100vw-1.5rem)] max-w-sm flex-col gap-2 sm:end-5 print:hidden"
        style={{ top: "calc(var(--header-height, 72px) + 0.75rem)" }}
        aria-live="polite"
        role="status"
      >
        {items.map((n) => (
          <Popup key={n.id} n={n} onClose={onClose} />
        ))}
      </div>
    </BodyPortal>
  );
}

function Popup({ n, onClose }: { n: AppNotification; onClose: (id: string) => void }) {
  const router = useRouter();
  useEffect(() => {
    const t = setTimeout(() => onClose(n.id), n.level === "critique" ? AUTO_CLOSE_MS * 2 : AUTO_CLOSE_MS);
    return () => clearTimeout(t);
  }, [n.id, n.level, onClose]);
  return (
    <div className="cliva-fade pointer-events-auto flex gap-3 rounded-2xl border border-gray-200 bg-white p-3.5 shadow-theme-lg dark:border-gray-700 dark:bg-gray-800">
      <span className={cn("mt-1.5 size-2.5 shrink-0 rounded-full", DOT[n.level])} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-gray-800 dark:text-white/90">{n.title}</p>
        <p className="mt-0.5 line-clamp-3 text-theme-xs text-gray-600 dark:text-gray-300">{n.body}</p>
        {n.link && (
          <button
            type="button"
            onClick={() => {
              onClose(n.id);
              router.push(n.link!);
            }}
            className="mt-1.5 text-theme-xs font-medium text-brand-600 hover:text-brand-700 dark:text-brand-400"
          >
            Voir →
          </button>
        )}
      </div>
      <button type="button" onClick={() => onClose(n.id)} className="h-fit rounded-full p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-white/10 dark:hover:text-gray-200" aria-label="Fermer la notification">
        <CloseIcon className="size-4" />
      </button>
    </div>
  );
}
