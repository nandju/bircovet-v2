"use client";

import { waText } from "@/lib/humanText";
import ReminderActions from "@/components/patients/ReminderActions";
import AppModal from "@/components/common/AppModal";
import { TextAreaField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useRouter } from "@/i18n/navigation";
import { REMINDER_KINDS, type AgendaReminder } from "@/lib/agendaReminders";
import { formatDate } from "@/lib/format";
import { waNumber } from "@/lib/followup";
import { recordContact } from "@/lib/services/followUpService";
import { cn } from "@/utils";
import { useEffect, useState } from "react";

/** Rappel de l'agenda : appeler ou écrire au client, puis noter le contact dans son historique. */
export default function ReminderModal({ reminder, onClose }: { reminder: AgendaReminder | null; onClose: () => void }) {
  const { db, run } = useDemo();
  const router = useRouter();
  const [text, setText] = useState("");
  useEffect(() => setText(reminder?.message ?? ""), [reminder]);
  if (!reminder) return null;
  const client = db.clients.find((c) => c.id === reminder.clientId);
  const n = client?.phone ? waNumber(client.phoneCode, client.phone) : "";
  const note = (channel: "appel" | "whatsapp") => {
    if (!client) return;
    if (run(recordContact, { clientId: client.id, channel, summary: `${REMINDER_KINDS[reminder.kind].label} : ${reminder.title}` }).ok) onClose();
  };
  return (
    <AppModal
      isOpen
      onClose={onClose}
      size="md"
      title={`${REMINDER_KINDS[reminder.kind].label} · ${formatDate(reminder.date)}`}
      description={reminder.title}
      footer={
        <>
          <Button size="sm" variant="outline" onClick={() => router.push(reminder.path)}>{reminder.kind==="tache"?"Ouvrir la tâche":reminder.kind==="prophylaxie"?"Ouvrir le programme":"Ouvrir la fiche"}</Button>
          {client && <Button size="sm" variant="outline" onClick={() => note("appel")}>J&apos;ai appelé</Button>}
          {client && <Button size="sm" onClick={() => note("whatsapp")}>Message envoyé</Button>}
        </>
      }
    >
      <div className="space-y-3">
        <p className={cn("rounded-xl px-3 py-2 text-sm", REMINDER_KINDS[reminder.kind].chip)}>{reminder.detail}</p>
        {reminder.target && <ReminderActions target={reminder.target} onDone={onClose} />}
        {reminder.target && client && <p className="border-t border-gray-100 pt-3 text-sm font-medium text-gray-800 dark:border-gray-800 dark:text-white/90">Pas encore fait ? Prévenez le client</p>}
        {client ? (
          <>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-gray-500">{client.name}</span>
              <span className="font-semibold tabular-nums">{client.phoneCode} {client.phone}</span>
              {client.phone && <a href={`tel:${client.phoneCode}${client.phone.replace(/\s/g, "")}`} className="rounded-lg border border-gray-300 px-2.5 py-1 text-theme-xs font-medium dark:border-gray-700">📞 Appeler</a>}
            </div>
            <TextAreaField label="Message (modifiable)" value={text} onChange={setText} rows={5} />
            {n && (
              <a href={`https://wa.me/${n}?text=${waText(text)}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center rounded-lg bg-success-600 px-3 py-2 text-sm font-medium text-white hover:bg-success-700">
                Ouvrir WhatsApp avec ce message
              </a>
            )}
            <p className="text-theme-xs text-gray-500">Après l&apos;appel ou l&apos;envoi, notez-le : le contact s&apos;ajoute à l&apos;historique du client.{reminder.target ? " Cela ne ferme pas le rappel." : ""}</p>
          </>
        ) : (
          reminder.kind==="tache"?null:<p className="text-sm text-gray-500">Aucun client rattaché.</p>
        )}
      </div>
    </AppModal>
  );
}
