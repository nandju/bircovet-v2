"use client";

import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { BellIcon } from "@/icons";
import { formatDateTime } from "@/lib/format";
import { isRead, visibleTo } from "@/lib/notifications";
import { markNotificationRead } from "@/lib/services/notificationsService";
import { useState } from "react";
import { cn } from "@/utils";
import DeviceAlerts from "@/components/common/DeviceAlerts";
import HeaderPopover, { headerIconBtn } from "./HeaderPopover";

const DOT: Record<string, string> = { info: "bg-tertiary-500", succes: "bg-brand-500", alerte: "bg-warning-500", critique: "bg-error-500" };

export default function NotificationDropdown() {
  const { db, user, run, markNotificationsRead } = useDemo();
  const [onlyUnread, setOnlyUnread] = useState(false);
  const open = (id: string) => run(markNotificationRead, { id }, { silent: true });
  const mine = db.notifications.filter((n) => visibleTo(n, user));
  const unread = mine.filter((n) => !isRead(n, user?.id)).length;
  const shown = onlyUnread ? mine.filter((n) => !isRead(n, user?.id)) : mine;
  return (
    <HeaderPopover
      className="sm:w-90"
      trigger={({ toggle, open }) => (
        <button onClick={toggle} aria-expanded={open} aria-label="Notifications" className={headerIconBtn}>
          {unread > 0 && (
            <span className="absolute end-0 top-0.5 z-1 flex size-4 items-center justify-center rounded-full bg-orange-500 text-[9px] font-semibold text-white">{unread > 9 ? "9+" : unread}</span>
          )}
          <BellIcon />
        </button>
      )}
    >
      {(close) => (
        <div className="flex max-h-[70vh] flex-col">
          <div className="flex items-center justify-between border-b border-gray-100 px-3 pt-2 pb-3 dark:border-gray-800">
            <span className="flex items-center gap-2">
              <h5 className="text-base font-semibold text-gray-800 dark:text-white/90">Notifications</h5>
              <button type="button" aria-pressed={onlyUnread} onClick={() => setOnlyUnread(!onlyUnread)} className={cn("rounded-full border px-2 py-0.5 text-[11px] font-medium", onlyUnread ? "border-brand-500 bg-brand-500 text-white" : "border-gray-200 text-gray-600 dark:border-gray-700 dark:text-gray-400")}>Non lues ({unread})</button>
            </span>
            {unread > 0 && (
              <button onClick={markNotificationsRead} className="text-theme-xs font-medium text-brand-600 hover:text-brand-700 dark:text-brand-400">
                Tout marquer comme lu
              </button>
            )}
          </div>
          <div className="px-3 pt-2 empty:hidden"><DeviceAlerts /></div>
          <ul className="custom-scrollbar flex-1 overflow-y-auto py-1">
            {shown.length === 0 && <li className="px-3 py-6 text-center text-sm text-gray-500">{onlyUnread ? "Tout est lu" : "Aucune notification"}</li>}
            {shown.slice(0, 25).map((n) => {
              const content = (
                <span className="flex gap-3">
                  <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", DOT[n.level], isRead(n, user?.id) && "opacity-30")} />
                  <span className="min-w-0">
                    <span className={cn("block text-sm text-gray-800 dark:text-white/90", !isRead(n, user?.id) && "font-medium")}>{n.title}</span>
                    <span className="block text-theme-xs text-gray-500 dark:text-gray-400">{n.body}</span>
                    <span className="block text-[11px] text-gray-400">{formatDateTime(n.date)}</span>
                  </span>
                </span>
              );
              return (
                <li key={n.id}>
                  {n.link ? (
                    <Link href={n.link} onClick={() => { open(n.id); close(); }} className="block rounded-lg px-3 py-2.5 hover:bg-gray-50 dark:hover:bg-white/5">
                      {content}
                    </Link>
                  ) : (
                    <button type="button" onClick={() => open(n.id)} className="block w-full rounded-lg px-3 py-2.5 text-start hover:bg-gray-50 dark:hover:bg-white/5" title="Marquer comme lu">{content}</button>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="border-t border-gray-100 px-3 pt-2 text-[11px] text-gray-400 dark:border-gray-800">Réglages : bouton « Alertes » de l&apos;agenda, ou Administration › Alertes.</p>
        </div>
      )}
    </HeaderPopover>
  );
}
