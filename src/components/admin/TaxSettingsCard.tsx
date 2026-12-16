"use client";

import ComponentCard from "@/components/common/ComponentCard";
import { TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { uid } from "@/lib/format";
import { saveTaxSettings } from "@/lib/services/invoicesService";
import type { TaxSettings } from "@/lib/types";
import { useEffect, useState } from "react";
import DecimalInput from "@/components/form/input/DecimalInput";

const EMPTY: TaxSettings = { regime: "", taxes: [], defaultIds: [] };

/**
 * Régime fiscal de la clinique : TVA ou autres taxes, et celles cochées par défaut sur une nouvelle facture.
 * Chaque facture en brouillon peut ensuite appliquer ou non chaque taxe.
 */
export default function TaxSettingsCard() {
  const { db, run, user } = useDemo();
  const [v, setV] = useState<TaxSettings>(db.settings.tax ?? EMPTY);
  useEffect(() => setV(db.settings.tax ?? EMPTY), [db.settings.tax]);
  const dg = user?.roleId === "dg";
  const set = (i: number, patch: Partial<TaxSettings["taxes"][number]>) => setV((s) => ({ ...s, taxes: s.taxes.map((t, j) => (j === i ? { ...t, ...patch } : t)) }));
  return (
    <ComponentCard collapsible="open" foldKey="settingspage-taxes" title="Régime fiscal et taxes" desc="TVA ou autres taxes sur les ventes. Sans taxe déclarée, les factures sont émises sans taxe.">
      <div className="space-y-3">
        <TextField label="Régime fiscal de la clinique" value={v.regime} onChange={(regime) => setV({ ...v, regime })} placeholder="Ex. : réel normal, réel simplifié, synthétique…" disabled={!dg} />
        <div className="space-y-2">
          {v.taxes.map((t, i) => (
            <div key={t.id} className="space-y-2">
            <div className="grid grid-cols-[1fr_6rem_auto_auto] items-end gap-2">
              <TextField label="Taxe" value={t.label} onChange={(label) => set(i, { label })} placeholder="TVA" disabled={!dg} />
              {t.brackets ? <p className="h-11 content-center text-theme-xs text-gray-500">par tranche</p> : <TextField label="Taux %" type="number" min={0} max={50} step={0.5} value={t.ratePct} onChange={(x) => set(i, { ratePct: Number(x) })} disabled={!dg} />}
              <label className="flex h-11 items-center gap-1.5 text-theme-xs text-gray-600 dark:text-gray-400">
                <input type="checkbox" checked={v.defaultIds.includes(t.id)} disabled={!dg} onChange={(e) => setV({ ...v, defaultIds: e.target.checked ? [...v.defaultIds, t.id] : v.defaultIds.filter((x) => x !== t.id) })} />
                Par défaut
              </label>
              {dg && <button type="button" className="h-11 text-theme-xs text-error-600" onClick={() => setV({ ...v, taxes: v.taxes.filter((_, j) => j !== i), defaultIds: v.defaultIds.filter((x) => x !== t.id) })}>Retirer</button>}
            </div>
            {t.brackets && (
              <div className="ms-2 space-y-1.5 border-s-2 border-gray-200 ps-3 dark:border-gray-700">
                {t.brackets.map((b, k) => (
                  <div key={k} className="flex flex-wrap items-center gap-2 text-theme-xs text-gray-600 dark:text-gray-400">
                    <span>Total HT</span>
                    {b.upTo == null ? <span className="w-28">au-delà</span> : <>jusqu&apos;à <DecimalInput min={0} step={500} aria-label={`Plafond de la tranche ${k + 1}`} value={b.upTo} disabled={!dg} onChange={(e) => set(i, { brackets: t.brackets!.map((x, j) => (j === k ? { ...x, upTo: Number(e.target.value) } : x)) })} className="h-8 w-28 rounded-lg border border-gray-300 bg-transparent px-2 dark:border-gray-700" /> F</>}
                    <span>→ droit</span>
                    <DecimalInput min={0} step={50} aria-label={`Montant de la tranche ${k + 1}`} value={b.amount} disabled={!dg} onChange={(e) => set(i, { brackets: t.brackets!.map((x, j) => (j === k ? { ...x, amount: Number(e.target.value) } : x)) })} className="h-8 w-24 rounded-lg border border-gray-300 bg-transparent px-2 dark:border-gray-700" /> F
                    {dg && t.brackets!.length > 1 && <button type="button" className="text-error-600" onClick={() => set(i, { brackets: t.brackets!.filter((_, j) => j !== k) })}>×</button>}
                  </div>
                ))}
                {dg && <button type="button" className="text-theme-xs font-medium text-brand-600" onClick={() => { const fin = t.brackets!.filter((b) => b.upTo != null); const last = fin[fin.length - 1]?.upTo ?? 0; set(i, { brackets: [...fin, { upTo: last ? last * 2 : 10000, amount: 0 }, ...t.brackets!.filter((b) => b.upTo == null)] }); }}>+ Tranche</button>}
                <p className="text-[11px] text-warning-700">Tranches et montants donnés en exemple : faites-les confirmer par votre comptable avant usage.</p>
              </div>
            )}
            </div>
          ))}
        </div>
        {dg && (
          <div className="flex flex-wrap gap-2">
            <Button size="xs" variant="outline" onClick={() => setV({ ...v, taxes: [...v.taxes, { id: uid("tax"), label: "TVA", ratePct: 18 }] })}>+ TVA</Button>
            <Button size="xs" variant="ghost" onClick={() => setV({ ...v, taxes: [...v.taxes, { id: uid("tax"), label: "", ratePct: 0 }] })}>+ Autre taxe</Button>
            <Button size="xs" variant="ghost" onClick={() => setV({ ...v, taxes: [...v.taxes, { id: uid("tax"), label: "Timbre fiscal", ratePct: 0, brackets: [{ upTo: 5000, amount: 0 }, { upTo: 100000, amount: 100 }, { upTo: 500000, amount: 500 }, { upTo: null, amount: 1000 }] }] })}>+ Timbre par tranches (TEE…)</Button>
            <Button size="xs" className="ms-auto" onClick={() => run(saveTaxSettings, v)}>Enregistrer le régime fiscal</Button>
          </div>
        )}
        <p className="text-theme-xs text-gray-500">Le taux de 18 % proposé pour la TVA est le taux courant en Côte d&apos;Ivoire ; certains actes ou produits peuvent être exonérés. Faites confirmer votre régime et les taux par votre comptable. Les factures déjà validées gardent leurs taxes.</p>
      </div>
    </ComponentCard>
  );
}
