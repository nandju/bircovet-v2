"use client";

import DeviceAlerts from "@/components/common/DeviceAlerts";
import { CheckField, NumberField, SelectField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { agendaAlertSettings, MINUTE_CHOICES } from "@/lib/agendaAlerts";
import { saveAgendaAlerts } from "@/lib/services/alertsService";
import { cn } from "@/utils";
import { useState } from "react";

/** Réglage des alertes d'agenda : ce poste (chacun), puis la règle de la clinique (direction). */
export default function AgendaAlertsCard({ onSaved }: { onSaved?: () => void }) {
  const { db, run, user } = useDemo();
  const [s, setS] = useState(() => agendaAlertSettings(db.settings));
  const dg = user?.roleId === "dg";
  const put = (p: Partial<typeof s>) => setS({ ...s, ...p });
  return (
    <div className="space-y-5" data-testid="agenda-alerts">
      <section className="space-y-2">
        <h3 className="text-sm font-semibold text-gray-800 dark:text-white/90">Sur ce poste</h3>
        <DeviceAlerts full />
      </section>
      <section className="space-y-2">
        <h3 className="text-sm font-semibold text-gray-800 dark:text-white/90">Pour toute la clinique</h3>
        {!dg && <p className="text-theme-xs text-gray-500">Seul le DG modifie ces réglages.</p>}
        <fieldset disabled={!dg} className="space-y-3 disabled:opacity-70">
          <CheckField label="Prévenir pour les rendez-vous, missions et événements de l'agenda" checked={s.enabled} onChange={(enabled) => put({ enabled })} />
          {s.enabled && (
            <>
              <CheckField label="Le jour même : programme de la journée à l'ouverture" checked={s.day} onChange={(day) => put({ day })} />
              <CheckField label="La veille : programme du lendemain" checked={s.eve} onChange={(eve) => put({ eve })} />
              {s.eve && <NumberField label="La veille, à partir de" suffix="h" min={0} max={23} value={s.eveHour} onChange={(eveHour) => put({ eveHour })} />}
              <div>
                <p className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-400">À l&apos;approche de chaque événement</p>
                <div className="flex flex-wrap gap-2">
                  {MINUTE_CHOICES.map((m) => {
                    const on = s.minutes.includes(m);
                    return <button key={m} type="button" aria-pressed={on} onClick={() => put({ minutes: on ? s.minutes.filter((x) => x !== m) : [...s.minutes, m] })} className={cn("min-h-11 rounded-full border px-3 text-sm font-medium", on ? "border-brand-500 bg-brand-500 text-white" : "border-gray-300 text-gray-700 dark:border-gray-700 dark:text-gray-300")}>{m < 60 ? `${m} min` : `${m / 60} h`} avant</button>;
                  })}
                </div>
              </div>
              <SelectField label="Qui est prévenu" value={s.audience} onChange={(x) => put({ audience: x as typeof s.audience })} options={[{ value: "equipe", label: "Toute l'équipe du site" }, { value: "concernes", label: "Les personnes du rendez-vous et la direction" }]} />
              <p className="text-theme-xs text-gray-500">Un événement personnel ne prévient que son auteur et ceux avec qui il est partagé.</p>
            </>
          )}
          {dg && <Button size="sm" onClick={() => run(saveAgendaAlerts, s).ok && onSaved?.()}>Enregistrer les alertes</Button>}
        </fieldset>
      </section>
    </div>
  );
}
