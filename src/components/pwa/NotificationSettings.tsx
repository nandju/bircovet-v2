"use client";

import { playNotificationSound } from "@/components/common/AlertCenter";
import ComponentCard from "@/components/common/ComponentCard";
import Checkbox from "@/components/form/input/Checkbox";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useToast } from "@/context/ToastContext";
import { useNotificationPrefs } from "@/hooks/useNotificationPrefs";
import { apiMode, apiPushSubscriptions, apiPushTest, type PushDevice } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { NOTIF_CATEGORIES, PUSH_CATEGORIES } from "@/lib/notificationPrefs";
import { useCallback, useEffect, useState } from "react";

/** Réglages de notification de la personne : son, volume, types ; appareils abonnés au push. */
export default function NotificationSettings() {
  const { user } = useDemo();
  const toast = useToast();
  const [prefs, save] = useNotificationPrefs(user?.id);
  const update = (p: typeof prefs) => save(p).catch((e) => toast.show("error", e instanceof Error ? e.message : "Enregistrement impossible."));

  return (
    <div id="notifications" className="scroll-mt-24">
      <ComponentCard title="Notifications" desc={apiMode ? "Réglages enregistrés sur votre compte : ils suivent tous vos appareils." : "Réglages enregistrés dans ce navigateur pour ce profil."}>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="space-y-4">
            <h4 className="text-sm font-semibold text-gray-800 dark:text-white/90">Dans l&apos;application</h4>
            <Checkbox label="Jouer un son court à chaque nouvelle notification" checked={prefs.sound} onChange={(sound) => void update({ ...prefs, sound })} />
            <div className="flex flex-wrap items-center gap-3">
              <label htmlFor="notif-volume" className="text-sm text-gray-700 dark:text-gray-300">Volume</label>
              <input
                id="notif-volume"
                type="range"
                min={0}
                max={100}
                step={5}
                value={Math.round(prefs.volume * 100)}
                disabled={!prefs.sound}
                onChange={(e) => void update({ ...prefs, volume: Number(e.target.value) / 100 })}
                className="w-40 accent-brand-500 disabled:opacity-40"
              />
              <span className="w-10 text-theme-xs text-gray-500 dark:text-gray-400">{Math.round(prefs.volume * 100)} %</span>
              <Button size="sm" variant="outline" disabled={!prefs.sound} onClick={() => playNotificationSound(prefs)}>Tester le son</Button>
            </div>
            <p className="text-theme-xs text-gray-500 dark:text-gray-400">
              Le son d&apos;une notification push (Cliva fermée) suit les réglages du téléphone ou de l&apos;ordinateur, pas ce réglage.
            </p>
          </div>
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-gray-800 dark:text-white/90">Types de notifications reçues</h4>
            {NOTIF_CATEGORIES.map((c) => (
              <div key={c.key}>
                <Checkbox label={c.label} checked={prefs.types[c.key]} onChange={(v) => void update({ ...prefs, types: { ...prefs.types, [c.key]: v } })} />
                <p className="ms-8 text-theme-xs text-gray-500 dark:text-gray-400">
                  {c.desc}
                  {apiMode && (PUSH_CATEGORIES.includes(c.key) ? " Fenêtre + push." : " Fenêtre seulement (pas de push).")}
                </p>
              </div>
            ))}
          </div>
        </div>
        {apiMode && <PushDevices isDg={user?.roleId === "dg"} />}
      </ComponentCard>
    </div>
  );
}

function PushDevices({ isDg }: { isDg: boolean }) {
  const toast = useToast();
  const [devices, setDevices] = useState<PushDevice[] | null>(null);
  const [testing, setTesting] = useState(false);
  const reload = useCallback(() => {
    apiPushSubscriptions().then(setDevices, () => setDevices([]));
  }, []);
  useEffect(() => {
    reload();
  }, [reload]);

  const test = async () => {
    setTesting(true);
    try {
      const r = await apiPushTest();
      if (!r.devices) toast.show("warning", "Aucun appareil abonné : activez d'abord les notifications push depuis le menu profil.");
      else toast.show(r.sent ? "success" : "warning", `Push de test : ${r.sent} envoyé(s) sur ${r.devices} appareil(s)${r.removed ? `, ${r.removed} abonnement(s) expiré(s) retiré(s)` : ""}.`);
      reload();
    } catch (e) {
      toast.show("error", e instanceof Error ? e.message : "Envoi impossible.");
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-2 border-t border-gray-100 pt-4 dark:border-gray-800">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold text-gray-800 dark:text-white/90">Appareils abonnés au push</h4>
        {isDg && <Button size="sm" variant="outline" disabled={testing} onClick={() => void test()}>Envoyer un push de test</Button>}
      </div>
      {devices === null ? (
        <p className="text-theme-xs text-gray-500">Chargement…</p>
      ) : devices.length === 0 ? (
        <p className="text-theme-xs text-gray-500 dark:text-gray-400">Aucun appareil. Activez les notifications push depuis le menu profil, sur chaque téléphone ou ordinateur.</p>
      ) : (
        <ul className="space-y-1 text-sm text-gray-700 dark:text-gray-300">
          {devices.map((d) => (
            <li key={d.id} className="flex flex-wrap justify-between gap-2">
              <span>{d.device ?? "Appareil"}</span>
              <span className="text-theme-xs text-gray-500 dark:text-gray-400">depuis le {formatDate(d.createdAt.slice(0, 10))}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
