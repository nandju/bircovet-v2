"use client";

import { useDemo } from "@/context/DemoStoreContext";
import { usePathname } from "@/i18n/navigation";
import { clearPageUse, countPage, readPageUse, setPageUseEnabled } from "@/lib/pageUse";
import { addPageUse } from "@/lib/services/licenceService";
import { useEffect, useRef } from "react";

/** Compte les pages ouvertes (des nombres), pour savoir quoi améliorer. N'affiche rien. */
export default function PageUseTracker() {
  const { db, run } = useDemo();
  const pathname = usePathname();
  const on = db.settings.sharePageUse !== false;
  const send = useRef(run);
  useEffect(() => { send.current = run; }, [run]);
  useEffect(() => { setPageUseEnabled(on); if (!on) clearPageUse(); }, [on]);
  useEffect(() => { countPage(pathname); }, [pathname]);
  useEffect(() => {
    const flush = () => {
      const months = readPageUse();
      if (Object.keys(months).length && send.current(addPageUse, { months }, { silent: true }).ok) clearPageUse();
    };
    const first = setTimeout(flush, 60_000), t = setInterval(flush, 10 * 60_000);
    return () => { clearTimeout(first); clearInterval(t); };
  }, []);
  return null;
}
