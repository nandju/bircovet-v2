"use client";

import ComponentCard from "@/components/common/ComponentCard";
import { MessageModal } from "@/components/crm/CrmModals";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { ACTION_LABEL, clientNextActions } from "@/lib/clientActions";
import { cn } from "@/utils";
import { useMemo, useState } from "react";

const TONE = {
  retard: "bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-300",
  bientot: "bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-300",
  plus_tard: "bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-400",
};
const TONE_LABEL = { retard: "en retard", bientot: "cette semaine", plus_tard: "à venir" };

/** Ce qui attend ce client, tous modules confondus : croquettes, vaccins, contrôles, factures, devis, tâches, suivi. */
export default function ClientNextActions({ clientId }: { clientId: string }) {
  const { db, today, can } = useDemo();
  const [msg, setMsg] = useState<{ clientId: string; vars: Record<string, string>; templateId?: string } | null>(null);
  const list = useMemo(() => clientNextActions(db, clientId, today), [db, clientId, today]);
  return (
    <ComponentCard title="À faire pour ce client" desc="Croquettes à racheter, vaccins, contrôles, factures, devis, tâches et suivis, réunis ici." className="lg:col-span-2">
      {list.length ? (
        <ul className="divide-y divide-gray-100 dark:divide-gray-800">
          {list.map((a) => (
            <li key={a.key} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <span className="flex min-w-0 items-start gap-2">
                <span className="mt-0.5 shrink-0 rounded-md bg-brand-50 px-1.5 py-0.5 text-[11px] font-medium text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">{ACTION_LABEL[a.kind]}</span>
                <span className="min-w-0">
                  {a.href ? <Link href={a.href} className="block text-sm font-medium text-gray-800 hover:underline dark:text-white/90">{a.label}</Link> : <span className="block text-sm font-medium">{a.label}</span>}
                  <span className="block text-theme-xs text-gray-500">{a.detail}</span>
                </span>
              </span>
              <span className="flex items-center gap-2">
                <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", TONE[a.tone])}>{TONE_LABEL[a.tone]}</span>
                {a.templateId && can("relation", "read") && <Button size="xs" variant="soft" onClick={() => setMsg({ clientId, vars: a.vars ?? {}, templateId: a.templateId })}>Message</Button>}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-gray-500">Rien en attente pour ce client.</p>
      )}
      <MessageModal target={msg} onClose={() => setMsg(null)} />
    </ComponentCard>
  );
}
