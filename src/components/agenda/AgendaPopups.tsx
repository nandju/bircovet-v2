"use client";

import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { CalenderIcon } from "@/icons";
import { agendaAlertStart, isAgendaAlert, untilText } from "@/lib/agendaAlerts";
import { isRead, visibleTo } from "@/lib/notifications";
import { markNotificationRead } from "@/lib/services/notificationsService";
import { cn } from "@/utils";
import { useEffect, useState } from "react";

/** Alertes d'agenda affichées par-dessus l'écran, sur chaque poste, jusqu'à ce que la personne les ait vues. */
export default function AgendaPopups() {
  const { db, user, run } = useDemo();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 20_000);
    return () => clearInterval(t);
  }, []);
  if (!user) return null;
  const list = db.notifications
    .filter((n) => isAgendaAlert(n) && visibleTo(n, user) && !isRead(n, user.id))
    // Les événements imminents d'abord, le programme de la journée ensuite.
    .sort((a, b) => (agendaAlertStart(a) ?? "9").localeCompare(agendaAlertStart(b) ?? "9"));
  if (!list.length) return null;
  const seen = (id: string) => run(markNotificationRead, { id }, { silent: true });
  const btn = "flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold";
  return (
    <div role="status" aria-live="assertive" data-testid="agenda-popups" className="pointer-events-none fixed inset-x-3 top-27 z-9998 space-y-2 sm:start-auto sm:end-4 sm:w-96 print:hidden">
      {list.slice(0, 3).map((n, i) => {
        const start = agendaAlertStart(n);
        return (
          <div key={n.id} className={cn("cliva-fade pointer-events-auto rounded-2xl border bg-white p-3 shadow-theme-lg dark:bg-gray-900", /* Téléphone : un seul rappel à la fois, pour ne pas cacher le travail en cours. */ i > 0 && "hidden sm:block", start ? "border-warning-400" : "border-gray-200 dark:border-gray-700")}>
            <div className="flex items-start gap-3">
              <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full [&>svg]:size-5", start ? "bg-warning-100 text-warning-800 dark:bg-warning-500/20 dark:text-warning-300" : "bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300")}><CalenderIcon /></span>
              <div className="min-w-0 flex-1">
                {start && <p className="text-theme-xs font-semibold text-warning-700 dark:text-warning-300">{untilText(start, now)}</p>}
                <p className="text-sm font-semibold text-gray-900 dark:text-white">{n.title}</p>
                <p className="line-clamp-3 text-theme-xs text-gray-600 dark:text-gray-400">{n.body}</p>
              </div>
            </div>
            <div className="mt-1 flex items-center justify-end gap-1">
              {i === 0 && list.length > 1 && <span className="me-auto text-theme-xs text-gray-600 sm:hidden dark:text-gray-400">et {list.length - 1} de plus</span>}
              <button type="button" onClick={() => seen(n.id)} className={cn(btn, "text-gray-600 hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-white/5")}>Vu</button>
              {n.link && <Link href={n.link} onClick={() => seen(n.id)} className={cn(btn, "bg-brand-500 text-white")}>Ouvrir</Link>}
            </div>
          </div>
        );
      })}
      {list.length > 3 && (
        <p className="pointer-events-auto hidden rounded-xl sm:block bg-gray-900 px-3 py-2 text-center text-theme-xs text-white">+{list.length - 3} dans la cloche</p>
      )}
    </div>
  );
}
