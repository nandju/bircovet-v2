"use client";

import AppModal from "@/components/common/AppModal";
import AvatarInitials from "@/components/common/AvatarInitials";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { clientIcon, genderOf, GENDERS, PROFILES, type ClientGender, type ClientIconKind } from "@/lib/clientIcon";
import { setClientIcon } from "@/lib/services/clientsService";
import type { Client } from "@/lib/types";
import { cn } from "@/utils";
import { useState } from "react";

/** Petite icône à côté du nom. Rien si le genre et le profil ne sont pas renseignés. */
export function ClientIcon({ client, className }: { client?: Client | null; className?: string }) {
  const i = clientIcon(client);
  return i ? <span role="img" aria-label={i.label} title={i.label} className={cn("inline-block", className)}>{i.emoji}</span> : null;
}

const Choice = ({ on, emoji, label, onClick }: { on: boolean; emoji: string; label: string; onClick: () => void }) => (
  <button type="button" role="radio" aria-checked={on} onClick={onClick} className={cn("flex min-h-20 flex-col items-center justify-center gap-1 rounded-xl border p-2 text-center text-sm", on ? "border-brand-500 bg-brand-50 font-medium dark:bg-brand-500/15" : "border-gray-200 dark:border-gray-700")}>
    <span aria-hidden className="text-2xl">{emoji}</span>{label}
  </button>
);
export function ProfilePicker({ value, onChange }: { value?: ClientIconKind; onChange: (x?: ClientIconKind) => void }) {
  return <div role="radiogroup" aria-label="Icône du client" className="grid grid-cols-3 gap-2">{PROFILES.map((p) => <Choice key={p.key} on={(value ?? "") === p.key} emoji={p.emoji} label={p.label} onClick={() => onChange(p.key || undefined)} />)}</div>;
}

/** Avatar de la fiche client : l'icône si elle existe, sinon les initiales ; un clic permet de la choisir. */
export function ClientAvatar({ client }: { client: Client }) {
  const { run, can } = useDemo();
  const [open, setOpen] = useState(false);
  const [g, setG] = useState<ClientGender>("");
  const [k, setK] = useState<ClientIconKind | undefined>();
  const i = clientIcon(client);
  const face = i ? <span role="img" aria-label={i.label} className="inline-flex size-14 shrink-0 items-center justify-center rounded-full bg-brand-50 text-3xl dark:bg-white/10">{i.emoji}</span> : <AvatarInitials name={client.name} size="lg" />;
  if (!can("clients", "update") || client.isWalkIn || client.status === "archive") return face;
  return (
    <>
      <button type="button" data-testid="client-icon" onClick={() => { setG(genderOf(client)); setK(client.icon); setOpen(true); }} className="group flex shrink-0 flex-col items-center gap-1" aria-label={`Choisir l'icône de ${client.name}`}>
        {face}
        <span className="text-theme-xs text-brand-600 underline">{i ? "Changer" : "Icône"}</span>
      </button>
      <AppModal isOpen={open} onClose={() => setOpen(false)} title={`Icône de ${client.name}`} footer={<><Button size="sm" variant="outline" onClick={() => setOpen(false)}>Annuler</Button><Button size="sm" onClick={() => run(setClientIcon, { id: client.id, gender: g, icon: k }).ok && setOpen(false)}>Enregistrer</Button></>}>
        <div className="space-y-5">
          {client.type !== "entreprise" && (
            <div className="space-y-2">
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Genre</p>
              <div role="radiogroup" aria-label="Genre" className="grid grid-cols-3 gap-2">{GENDERS.map((x) => <Choice key={x.key} on={g === x.key} emoji={x.emoji} label={x.label} onClick={() => setG(x.key)} />)}</div>
              <p className="text-theme-xs text-gray-500">Le genre règle aussi la civilité : les messages commencent par « Bonjour Monsieur » ou « Bonjour Madame ».</p>
            </div>
          )}
          <div className="space-y-2">
            <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Profil</p>
            <ProfilePicker value={k} onChange={setK} />
          </div>
        </div>
      </AppModal>
    </>
  );
}
