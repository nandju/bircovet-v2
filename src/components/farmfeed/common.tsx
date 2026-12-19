"use client";
import { GroupTarget,groupIdentity } from "@/components/common/WorkTools";

import { waText } from "@/lib/humanText";
import { SelectField } from "@/components/form/Field";
import { useDemo } from "@/context/DemoStoreContext";
import { useToast } from "@/context/ToastContext";
import { waNumber } from "@/lib/followup";
import { saveFarmRation, type FarmRationInput } from "@/lib/services/farmFeedService";
import type { FeedIngredient } from "@/lib/types";
import { cn } from "@/utils";
import { useState } from "react";
import Button from "@/components/ui/button/Button";

export const n1 = (x?: number, d = 1) => (x === undefined || !Number.isFinite(x) ? "—" : x.toLocaleString("fr-FR", { maximumFractionDigits: d }));

export const inputCls = "h-9 w-full rounded-lg border border-gray-300 bg-transparent px-2.5 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

/** Matières premières actives, triées par groupe puis par nom. */
export function useIngredients(filter?: (i: FeedIngredient) => boolean) {
  const { db } = useDemo();
  const order = ["cereale", "son", "tourteau", "animal", "fourrage", "autre", "mineral"];
  return (db.feedIngredients ?? []).filter((i) => i.active && (!filter || filter(i))).sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group) || a.name.localeCompare(b.name));
}

/** Jauge apport / besoin. */
export function NeedBar({ label, value, need, unit, max, min }: { label: string; value: number; need: number; unit: string; max?: boolean; /** Seuil minimal : au-dessus, c'est bien. */ min?: boolean }) {
  const ratio = need > 0 ? value / need : 0;
  const ok = max ? ratio <= 1.0001 : min ? ratio >= 0.95 : ratio >= 0.95 && ratio <= 1.15;
  const low = !max && ratio < 0.95;
  return (
    <div>
      <div className="flex justify-between text-theme-xs">
        <span className="font-medium text-gray-700 dark:text-gray-300">{label}</span>
        <span className={cn("tabular-nums", ok ? "text-success-700 dark:text-success-300" : low ? "text-error-600 dark:text-error-400" : "text-warning-700 dark:text-warning-300")}>
          {n1(value, unit === "g" ? 0 : 2)} / {max ? "max " : min ? "min " : ""}{n1(need, unit === "g" ? 0 : 2)} {unit} · {Math.round(ratio * 100)} %
        </span>
      </div>
      <div className="relative mt-1 h-2.5 overflow-hidden rounded-full bg-gray-100 dark:bg-white/10">
        <div className={cn("h-full rounded-full", ok ? "bg-success-500" : low ? "bg-error-500" : "bg-warning-500")} style={{ width: `${Math.min(100, (ratio / 1.3) * 100)}%` }} />
        <div className="absolute inset-y-0 w-0.5 bg-gray-900 dark:bg-white" style={{ left: `${100 / 1.3}%` }} />
      </div>
    </div>
  );
}

/** Enregistrer, copier, envoyer une ration à l'éleveur. */
export function RationActions({ build, text, disabled }: { build: () => Omit<FarmRationInput, "title" | "farmId" | "note">; text: string; disabled?: boolean }) {
  const { db, run, can } = useDemo();
  const toast = useToast();
  const [recipient,choose]=useState("");
  const [farmId, setFarmId] = useState("");
  const [title, setTitle] = useState("");
  const farm = db.farms.find((f) => f.id === farmId);
  const wa = farm?.managerPhone ? waNumber(undefined, farm.managerPhone) : "";
  const full = (recipient?recipient+" · ":"")+`${farm ? `${farm.name} — ` : ""}${title ? `${title}\n` : ""}${text}${db.settings.clinicName ? `\n\n${db.settings.clinicName}` : ""}`;
  return (
    <div className="space-y-3 rounded-2xl bg-gray-50 p-3 dark:bg-white/3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <SelectField label="Exploitation (facultatif)" value={farmId} onChange={id=>{setFarmId(id);choose("")}} options={db.farms.filter((f) => f.status === "actif").map((f) => ({ value: f.id, label: `${f.name} · ${f.managerName}` }))} allowEmpty placeholder="Aucune" />
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">Titre</span>
          <input className={cn(inputCls, "h-11")} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex. : vaches laitières, saison sèche" />
        </label>
      </div>
      {farm&&<GroupTarget farm={farm} value={recipient} change={choose}/>}
      <div className="flex flex-wrap gap-2">
        {can("exploitations", "update") && <Button size="sm" disabled={disabled||!!farm&&!recipient.trim()} onClick={() => run(saveFarmRation, { ...build(), title, recipient:farm?groupIdentity(farm,recipient):undefined,groupLabel:recipient.trim()||undefined, farmId: farmId || undefined })}>Enregistrer la ration</Button>}
        <Button size="sm" variant="outline" disabled={disabled} onClick={() => { void navigator.clipboard?.writeText(full); toast.show("success", "Ration copiée : collez-la dans un message ou un rapport."); }}>Copier pour l&apos;éleveur</Button>
        {wa && !disabled && <a className="inline-flex h-9 items-center rounded-lg border border-success-300 px-3 text-sm font-medium text-success-700 hover:bg-success-50 dark:text-success-300" href={`https://wa.me/${wa}?text=${waText(full)}`} target="_blank" rel="noreferrer">Envoyer à {farm?.managerName} par WhatsApp</a>}
      </div>
      <details className="text-theme-xs">
        <summary className="cursor-pointer font-medium text-gray-700 dark:text-gray-300">Aperçu du texte remis à l&apos;éleveur</summary>
        <pre className="mt-2 font-sans whitespace-pre-wrap text-gray-700 dark:text-gray-300">{full}</pre>
      </details>
    </div>
  );
}
