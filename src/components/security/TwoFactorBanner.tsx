"use client";

import { apiMode, apiTwoFactorStatus } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { Link } from "@/i18n/navigation";
import { useEffect, useState } from "react";

/**
 * Règle du DG « double authentification obligatoire » : avant la date, bandeau d'information
 * (fermable) ; après la date, avertissement persistant tant qu'elle n'est pas activée.
 * Jamais bloquant : l'application reste utilisable, y compris hors ligne.
 */
export default function TwoFactorBanner() {
  const [st, setSt] = useState<{ mustEnable: boolean; from?: string } | null>(null);
  const [closed, setClosed] = useState(false);
  useEffect(() => {
    if (!apiMode) return;
    apiTwoFactorStatus()
      .then((r) => setSt(r.enabled || !r.policy.from ? null : { mustEnable: r.policy.mustEnable, from: r.policy.from }))
      .catch(() => {});
  }, []);
  if (!st?.from || (closed && !st.mustEnable)) return null;
  return (
    <div className={`mb-4 flex flex-wrap items-center gap-2 rounded-2xl border px-4 py-3 text-theme-sm ${st.mustEnable ? "border-warning-300 bg-warning-50 text-warning-800 dark:border-warning-500/30 dark:bg-warning-500/10 dark:text-warning-300" : "border-blue-light-200 bg-blue-light-25 text-blue-light-800 dark:border-blue-light-500/30 dark:bg-blue-light-500/10 dark:text-blue-light-300"}`}>
      <span className="flex-1">
        {st.mustEnable
          ? "La double authentification est désormais obligatoire pour votre rôle : activez-la depuis « Mon profil »."
          : `À partir du ${formatDate(st.from)}, la double authentification sera obligatoire pour votre rôle.`}{" "}
        <Link href="/profil" className="font-medium underline">Mon profil</Link>
      </span>
      {!st.mustEnable && (
        <button type="button" className="text-theme-xs underline" onClick={() => setClosed(true)}>Fermer</button>
      )}
    </div>
  );
}
