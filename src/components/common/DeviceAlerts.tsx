"use client";

import { useDemo } from "@/context/DemoStoreContext";
import { askPush, chime, pushState, setSound, soundOn, systemNotify, type PushState } from "@/lib/deviceAlerts";
import { useEffect, useState } from "react";

const TEXT: Record<PushState, string> = {
  autorise: "Alertes activées sur ce poste, même quand Cliva est derrière une autre fenêtre.",
  a_demander: "Activez les alertes pour être prévenu même quand Cliva est derrière une autre fenêtre.",
  bloque: "Alertes bloquées par le navigateur : touchez le cadenas à côté de l'adresse, puis autorisez les notifications.",
  iphone: "Sur iPhone : Partager, puis « Sur l'écran d'accueil ». Ouvrez Cliva depuis cette icône pour activer les alertes.",
  absent: "Ce navigateur n'affiche pas d'alertes en dehors de Cliva. Elles restent visibles dans Cliva.",
};

/** Activation des alertes sur l'appareil utilisé : chaque poste s'active une fois. */
export default function DeviceAlerts({ full }: { full?: boolean }) {
  const { apiMode } = useDemo();
  const [state, setState] = useState<PushState | null>(null);
  const [sound, setS] = useState(true);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- état du navigateur lu après montage
    setState(pushState());
    setS(soundOn());
  }, []);
  if (!state || (!full && state !== "a_demander")) return null;
  return (
    <div className="space-y-2" data-testid="device-alerts">
      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-brand-50 px-3 py-2 dark:bg-brand-500/10">
        <p className="min-w-40 flex-1 text-theme-xs text-gray-700 dark:text-gray-300">{TEXT[state]}</p>
        {state === "a_demander" && (
          <button type="button" onClick={async () => { const s = await askPush(); setState(s); if (s === "autorise") void systemNotify("Cliva", "Les alertes sont activées sur ce poste."); }} className="min-h-11 rounded-lg bg-brand-500 px-3 text-theme-sm font-semibold text-white">Activer sur ce poste</button>
        )}
      </div>
      {full && (
        <>
          <div className="flex flex-wrap items-center gap-3 text-sm text-gray-700 dark:text-gray-300">
            <label className="flex min-h-11 items-center gap-2">
              <input type="checkbox" checked={sound} onChange={(e) => { setS(e.target.checked); setSound(e.target.checked); if (e.target.checked) chime(); }} className="size-4 accent-brand-500" />
              Son à l&apos;approche d&apos;un événement
            </label>
            <button type="button" onClick={() => { chime(); void systemNotify("Cliva", "Test : voici une alerte d'agenda sur ce poste."); }} className="min-h-11 text-sm font-medium text-brand-600 underline dark:text-brand-400">Tester sur ce poste</button>
          </div>
          <p className="text-theme-xs text-gray-500">
            {apiMode ? "Ce poste est relié au serveur Cliva : un rendez-vous enregistré sur un poste prévient aussi les autres." : "Ce poste n'est pas relié à un serveur Cliva : il prévient seulement pour ce qui est enregistré sur lui. Pour que tous les postes sonnent ensemble, reliez-les au même serveur (Administration, Serveur)."}
            {" "}Cliva doit rester ouvert, même en arrière-plan.
          </p>
        </>
      )}
    </div>
  );
}
