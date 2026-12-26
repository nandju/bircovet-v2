"use client";

import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { formatDate } from "@/lib/format";
import { licenceState } from "@/lib/licence";
import { markUsageSent, syncRevocations } from "@/lib/services/licenceService";
import { fetchEditorAds, fetchRevocations, sendUsage } from "@/lib/usage";
import { syncEditorAds } from "@/lib/services/adminService";
import { useEffect } from "react";

/** Rappel discret au DG quand la licence arrive à échéance. Aucun blocage des données. */
export default function LicenceBanner() {
  const { db, today, run } = useDemo();
  // Une fois par jour, avec le serveur : compteurs du mois en cours et du mois précédent vers l'éditeur (des nombres seulement).
  useEffect(() => {
    const last = db.settings.usageSentAt?.slice(0, 10);
    if (last === today) return;
    const [y, m] = today.split("-").map(Number);
    const prev = m === 1 ? `${y! - 1}-12` : `${y}-${String(m! - 1).padStart(2, "0")}`;
    void sendUsage(db, [prev, today.slice(0, 7)]).then((ok) => ok && run(markUsageSent, undefined, { silent: true }));
    void fetchRevocations().then((ids) => ids && run(syncRevocations, { ids }, { silent: true }));
    // Publicités poussées par l'éditeur (console) : reçues une fois par jour.
    void fetchEditorAds().then((ads) => ads && run(syncEditorAds, { ads }, { silent: true }));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- une tentative par jour suffit
  }, [today]);
  const lic = db.settings.licence?.payload;
  if (!lic) return null;
  const revoked = db.settings.revokedLicenceIds?.includes(lic.id);
  if (revoked)
    return (
      <div role="status" className="fixed inset-x-3 bottom-18 md:bottom-3 z-9 mx-auto max-w-xl rounded-2xl border border-error-200 bg-error-50 px-4 py-3 text-theme-sm text-error-800 shadow-theme-lg sm:start-auto sm:end-24 dark:border-error-500/30 dark:bg-error-950 dark:text-error-300">
        <strong>Licence révoquée par l&apos;éditeur</strong> : seules les fonctions de base restent actives ; vos dossiers restent consultables. Contactez l&apos;éditeur. <Link href="/administration/licences" className="font-medium underline">Licence et abonnement</Link>
      </div>
    );
  const { state, days } = licenceState(lic, today);
  if (state === "valide") return null;
  const late = state === "tolerance" || state === "echue";
  return (
    <div role="status" className={`fixed inset-x-3 bottom-18 md:bottom-3 z-9 mx-auto max-w-xl rounded-2xl border px-4 py-3 text-theme-sm shadow-theme-lg sm:start-auto sm:end-24 ${late ? "border-error-200 bg-error-50 text-error-800 dark:border-error-500/30 dark:bg-error-950 dark:text-error-300" : "border-warning-200 bg-warning-50 text-warning-800 dark:border-warning-500/30 dark:bg-warning-950 dark:text-warning-300"}`}>
      <strong>{state === "a_renouveler" ? `Licence Cliva à renouveler (${days} j)` : state === "tolerance" ? "Licence Cliva échue, période de tolérance" : "Licence Cliva échue"}</strong> — échéance le {formatDate(lic.expiresAt)}.{" "}
      {state === "echue" ? "Les fonctions de votre formule sont suspendues ; vos dossiers restent consultables et exportables." : "Vos données restent les vôtres, rien n'est bloqué."}{" "}
      <Link href="/administration/licences" className="font-medium underline">Licence et abonnement</Link>
    </div>
  );
}
