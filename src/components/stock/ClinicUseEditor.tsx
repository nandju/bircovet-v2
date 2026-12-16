"use client";

import { DEFAULT_CLINIC_USE } from "@/lib/clinicUse";
import type { ClinicUse } from "@/lib/types";
import { cn } from "@/utils";
import { useState } from "react";
import DecimalInput from "@/components/form/input/DecimalInput";

const ctl = "h-10 w-full rounded-lg border border-gray-300 bg-transparent px-2.5 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";
const SPECIES = ["Chien", "Chat", "Volaille", "Bovin", "Ovin", "Caprin", "Porcin", "Lapin", "Équidé", "NAC"];

/** Réglage d'un injectable : contenance du flacon, tarif de l'injection par espèce, alerte de rupture. */
export default function ClinicUseEditor({ value, onChange, stockUnit }: { value?: ClinicUse; onChange: (v?: ClinicUse) => void; stockUnit: string }) {
  const [open, setOpen] = useState(!!value);
  const v = value ?? DEFAULT_CLINIC_USE;
  const set = (patch: Partial<ClinicUse>) => onChange({ ...v, ...patch });
  const num = (s: string) => (s === "" ? 0 : Number(s));
  const per = v.pricing === "unite" ? `par ${v.unit}` : "par injection";
  return (
    <section className="mt-5 rounded-2xl border border-gray-200 p-3 dark:border-gray-700">
      <div className="flex items-start justify-between gap-3">
        <button type="button" onClick={() => setOpen(!open)} className="text-start" aria-expanded={open}>
          <span className="block text-sm font-semibold text-gray-700 dark:text-gray-300">Usage en clinique (injections)</span>
          <span className="text-theme-xs text-gray-500">Utilisé au cabinet par petites quantités : suivi au {v.unit} et tarif de l&apos;injection selon l&apos;espèce{value ? " · activé" : ""}</span>
        </button>
        <label className="flex shrink-0 items-center gap-2 text-theme-sm text-gray-700 dark:text-gray-300">
          <input type="checkbox" checked={!!value} onChange={(e) => { onChange(e.target.checked ? { ...DEFAULT_CLINIC_USE } : undefined); setOpen(e.target.checked); }} /> Activer
        </label>
      </div>
      {open && value && (
        <div className="mt-3 space-y-3">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <label className="text-[11px] font-medium text-gray-500">
              Unité utilisée
              <input className={cn(ctl, "mt-1")} value={v.unit} onChange={(e) => set({ unit: e.target.value })} placeholder="ml, g, kg, dose…" list="clinic-use-units" />
              <datalist id="clinic-use-units">{["ml", "g", "kg", "dose", "comprimé", "sachet", "mesure", "pipette"].map((u) => <option key={u} value={u} />)}</datalist>
            </label>
            <label className="text-[11px] font-medium text-gray-500">
              Contenu d&apos;un {stockUnit.toLowerCase()} ({v.unit})
              <DecimalInput className={cn(ctl, "mt-1")} min={0} step="any" value={v.perStockUnit || ""} onChange={(e) => set({ perStockUnit: num(e.target.value) })} placeholder="100" />
            </label>
            <label className="text-[11px] font-medium text-gray-500">
              Quantité habituelle ({v.unit})
              <DecimalInput className={cn(ctl, "mt-1")} min={0} step="any" value={v.defaultQty ?? ""} onChange={(e) => set({ defaultQty: num(e.target.value) || undefined })} />
            </label>
            <label className="text-[11px] font-medium text-gray-500">
              À utiliser dans les … jours après ouverture
              <DecimalInput className={cn(ctl, "mt-1")} min={0} value={v.inUseDays ?? ""} onChange={(e) => set({ inUseDays: num(e.target.value) || undefined })} placeholder="Facultatif" />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <label className="text-[11px] font-medium text-gray-500">
              Tarification
              <select className={cn(ctl, "mt-1")} value={v.pricing} onChange={(e) => set({ pricing: e.target.value as ClinicUse["pricing"] })}>
                <option value="injection">Prix fixe par injection</option>
                <option value="unite">Prix au {v.unit}</option>
              </select>
            </label>
            <label className="text-[11px] font-medium text-gray-500">
              Tarif par défaut ({per})
              <DecimalInput className={cn(ctl, "mt-1")} min={0} step={500} value={v.defaultPrice || ""} onChange={(e) => set({ defaultPrice: num(e.target.value) })} />
            </label>
            <label className="text-[11px] font-medium text-gray-500">
              Prévenir à … jours de rupture
              <DecimalInput className={cn(ctl, "mt-1")} min={1} value={v.alertDays ?? 14} onChange={(e) => set({ alertDays: num(e.target.value) || 14 })} />
            </label>
          </div>
          <div>
            <p className="mb-1 text-[11px] font-medium text-gray-500">Tarif selon l&apos;espèce ({per})</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {SPECIES.map((sp) => {
                const r = v.speciesPrices.find((x) => x.species === sp);
                return (
                  <label key={sp} className="text-[11px] text-gray-600 dark:text-gray-400">
                    {sp}
                    <DecimalInput
                      className={cn(ctl, "mt-0.5")}
                      min={0}
                      step={500}
                      placeholder={String(v.defaultPrice || "")}
                      value={r?.price ?? ""}
                      onChange={(e) => {
                        const rest = v.speciesPrices.filter((x) => x.species !== sp);
                        set({ speciesPrices: e.target.value === "" ? rest : [...rest, { species: sp, price: num(e.target.value) }] });
                      }}
                    />
                  </label>
                );
              })}
            </div>
            <p className="mt-1 text-[11px] text-gray-500">Vide = tarif par défaut. Exemple : 1 {v.unit} de vitamines à 5 000 F pour un chien, 2 000 F pour une volaille.</p>
          </div>
        </div>
      )}
    </section>
  );
}
