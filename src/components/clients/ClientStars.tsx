"use client";

import AppModal from "@/components/common/AppModal";
import { TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { DEFAULT_STARS, STAR_SYMBOLS, starCount, starSettings, type StarLevel } from "@/lib/clientStars";
import { baseRole } from "@/lib/permissions";
import { rateClient, saveClientStars } from "@/lib/services/clientsService";
import type { Client } from "@/lib/types";
import { cn } from "@/utils";
import { useState } from "react";

/** Étoiles d'un client, à côté de son nom. Rien si le client n'est pas classé. */
export function ClientStars({ client, name = false, className }: { client?: Client | null; name?: boolean; className?: string }) {
  const { db } = useDemo();
  const n = starCount(client);
  if (!n) return null;
  const s = starSettings(db.settings);
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap text-warning-600 dark:text-warning-400", className)} title={`${s.labels[n - 1]}${client?.starNote ? ` · ${client.starNote}` : ""}`}>
      <span aria-hidden>{s.symbol.repeat(n)}</span>
      <span className={name ? "text-theme-xs font-medium" : "sr-only"}>{s.labels[n - 1]}</span>
    </span>
  );
}

/** Classer un client : 1 à 5, avec une note interne. */
export function ClientStarsEditor({ client }: { client: Client }) {
  const { db, run, can, user } = useDemo();
  const [open, setOpen] = useState(false);
  const [n, setN] = useState(0);
  const [note, setNote] = useState("");
  const [config, setConfig] = useState(false);
  const [cfg, setCfg] = useState(DEFAULT_STARS);
  const s = starSettings(db.settings);
  if (client.isWalkIn) return null;
  const boss = !!user && ["dg", "gerant"].includes(baseRole(user.roleId));
  const cur = starCount(client);
  if (!can("clients", "update")) return <ClientStars client={client} name />;
  return (
    <>
      <button type="button" data-testid="client-stars" onClick={() => { setN(cur); setNote(client.starNote ?? ""); setConfig(false); setCfg(s); setOpen(true); }} className="cliva-press inline-flex min-h-8 items-center gap-1.5 rounded-full border border-gray-300 px-3 text-theme-xs font-medium text-gray-700 hover:border-warning-400 dark:border-gray-700 dark:text-gray-300">
        {cur ? <ClientStars client={client} name /> : <>{s.symbol} Classer ce client</>}
      </button>
      <AppModal
        isOpen={open}
        onClose={() => setOpen(false)}
        title={config ? "Symbole et noms des niveaux" : `Classer ${client.name}`}
        description={config ? "Valable pour toute la clinique." : "Classement interne : le client ne le voit pas. Les prix ne changent pas tout seuls."}
        footer={
          <>
            <Button size="sm" variant="outline" onClick={() => (config ? setConfig(false) : setOpen(false))}>{config ? "Retour" : "Annuler"}</Button>
            <Button size="sm" onClick={() => (config ? run(saveClientStars, cfg).ok && setConfig(false) : run(rateClient, { id: client.id, stars: n, note }).ok && setOpen(false))}>Enregistrer</Button>
          </>
        }
      >
        {config ? (
          <div className="space-y-4">
            <div role="radiogroup" aria-label="Symbole" className="flex flex-wrap gap-2">
              {STAR_SYMBOLS.map((x) => (
                <button key={x} type="button" role="radio" aria-checked={cfg.symbol === x} aria-label={`Symbole ${x}`} onClick={() => setCfg({ ...cfg, symbol: x })} className={cn("size-11 rounded-xl border text-xl text-warning-600", cfg.symbol === x ? "border-brand-500 bg-brand-50 dark:bg-brand-500/15" : "border-gray-300 dark:border-gray-700")}>{x}</button>
              ))}
            </div>
            {cfg.labels.map((l, i) => <TextField key={i} label={`Niveau ${i + 1} · ${cfg.symbol.repeat(i + 1)}`} value={l} onChange={(x) => setCfg({ ...cfg, labels: cfg.labels.map((y, j) => (j === i ? x : y)) })} />)}
          </div>
        ) : (
          <div className="space-y-4">
            <div role="radiogroup" aria-label="Niveau du client" className="space-y-1.5">
              {([5, 4, 3, 2, 1, 0] as (StarLevel | 0)[]).map((k) => (
                <button key={k} type="button" role="radio" aria-checked={n === k} onClick={() => setN(k)} className={cn("flex min-h-11 w-full items-center gap-3 rounded-xl border px-3 text-start text-sm", n === k ? "border-brand-500 bg-brand-50 dark:bg-brand-500/15" : "border-gray-200 dark:border-gray-700")}>
                  <span aria-hidden className="w-28 text-warning-600 dark:text-warning-400">{k ? s.symbol.repeat(k) : "—"}</span>
                  <span className="font-medium text-gray-800 dark:text-white/90">{k ? s.labels[k - 1] : "Non classé"}</span>
                </button>
              ))}
            </div>
            <TextField label="Note interne (facultatif)" value={note} onChange={setNote} hint="Ex. recommande souvent la clinique, préfère être appelé le matin" />
            {boss && <button type="button" className="text-sm text-brand-600 underline" onClick={() => setConfig(true)}>Changer le symbole ou les noms</button>}
          </div>
        )}
      </AppModal>
    </>
  );
}
