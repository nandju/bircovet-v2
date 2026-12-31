"use client";

/**
 * Ordonnance rédigée dans la consultation : les médicaments à donner au propriétaire.
 * Elle est enregistrée en même temps que la consultation (brouillon, à valider par le vétérinaire) ;
 * elle ne touche pas au stock tant qu'elle n'est pas délivrée.
 */
import { PurposePicker } from "@/components/pharma/PurposeChip";
import LabelDoseHint from "@/components/prescriptions/LabelDoseHint";
import { cn } from "@/utils";
import { FormGrid, NumberField, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { formatXOF } from "@/lib/format";
import { useOptions } from "@/hooks/useOptions";
import RxAdvicePanel, { appendNote } from "@/components/prescriptions/RxAdvicePanel";
import type { OrderLineInput } from "@/lib/services/prescriptionsService";

export interface RxDraft {
  lines: OrderLineInput[];
  note: string;
}

export const EMPTY_RX_LINE: OrderLineInput = { productId: "", form: "", route: "", quantity: 1, dose: "", frequency: "", duration: "", instructions: "", care: "domicile" };
export const emptyRx = (): RxDraft => ({ lines: [], note: "" });
/** Lignes réellement remplies (un médicament choisi). */
export const rxFilled = (r?: RxDraft) => (r?.lines ?? []).filter((l) => l.productId || l.molecule?.trim());
/** Prêtes à enregistrer : chaque médicament a sa dose et sa quantité. */
export const rxProblem = (r?: RxDraft) => {
  const f = rxFilled(r);
  const i = f.findIndex((l) => !l.dose.trim() || !(l.quantity > 0));
  return i < 0 ? "" : `Ordonnance, médicament ${i + 1} : saisissez la dose et la quantité.`;
};

export default function RxDraftEditor({ value, onChange, patientId, contextText, rural }: { rural?:boolean;value: RxDraft; onChange: (r: RxDraft) => void; patientId?: string; contextText?: string }) {
  const { db } = useDemo();
  const opts = useOptions();
  const set = (i: number, patch: Partial<OrderLineInput>) => onChange({ ...value, lines: value.lines.map((l, j) => (j === i ? { ...l, ...patch } : l)) });
  return (
    <div className="space-y-3">
      <SelectField label="Ajouter un produit de la pharmacie de la clinique" value="" allowEmpty placeholder="Sélectionner un ou plusieurs produits successivement" options={opts.products} onChange={id=>{
        const p=db.products.find(x=>x.id===id);
        if(p)onChange({...value,lines:[...value.lines,{...EMPTY_RX_LINE,productId:id,form:p.form??"",route:p.routes?.join(", ")??""}]});
      }}/>
      {value.lines.map((l, i) => {
        const p = db.products.find((x) => x.id === l.productId);
        return (
          <div key={i} className="rounded-2xl border border-gray-200 p-3 dark:border-gray-800">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-sm font-semibold text-gray-800 dark:text-white/90">Médicament {i + 1}</p>
              <button type="button" onClick={() => onChange({ ...value, lines: value.lines.filter((_, j) => j !== i) })} className="rounded-full px-2 py-1 text-theme-xs font-medium text-error-600 hover:bg-error-50">Retirer</button>
            </div>
            <FormGrid>
              <RxSourceFields line={l} onPatch={(patch) => set(i, patch)} productOptions={opts.products} />
              <LabelDoseHint productId={l.productId} patientId={patientId} onApply={(dose, frequency, duration, purpose, route) => set(i, { purpose, dose, route: route ?? l.route, frequency: frequency ?? l.frequency, duration: duration ?? l.duration })} />
              <div className="sm:col-span-2"><PurposePicker value={l.purpose} onChange={(purpose) => set(i, { purpose })} label="Usage (facultatif)" /></div>
              <TextField label="Dose" required value={l.dose} onChange={(x) => set(i, { dose: x })} placeholder="Ex. 1 cp/10 kg · 0,5 mL" />
              <NumberField label={`Quantité${p ? ` (${p.saleUnit})` : ""}`} required value={l.quantity} onChange={(x) => set(i, { quantity: x })} min={1} />
              {p && !l.external ? (
                <NumberField label="Prix unitaire (FCFA)" value={l.unitPrice ?? p.salePrice} onChange={(x) => set(i, { unitPrice: x === p.salePrice ? undefined : x })} min={0} step={100} hint={`Fourni par la clinique · ${formatXOF((l.unitPrice ?? p.salePrice) * (l.quantity || 0))} facturés avec la consultation`} />
              ) : (l.external || l.molecule !== undefined) ? (
                <p className="self-end rounded-xl bg-blue-light-50 px-3 py-2 text-theme-xs text-blue-light-800 dark:bg-blue-light-500/10 dark:text-blue-light-300">À acheter par le propriétaire en pharmacie (humaine ou vétérinaire extérieure) : ni facturé, ni sorti du stock.</p>
              ) : null}
              <TextField label="Fréquence" value={l.frequency} onChange={(x) => set(i, { frequency: x })} placeholder="Ex. 2 fois par jour" />
              <TextField label="Durée" value={l.duration} onChange={(x) => set(i, { duration: x })} placeholder="Ex. 5 jours" />
              <TextField label="Voie" value={l.route} onChange={(x) => set(i, { route: x })} />
              <TextField label="Consigne" value={l.instructions} onChange={(x) => set(i, { instructions: x })} placeholder="Ex. pendant le repas" />
            </FormGrid>
            {!rural&&<div className="mt-3 grid grid-cols-1 gap-3 rounded-xl bg-gray-50 p-3 sm:grid-cols-2 dark:bg-white/5">
              <div>
                <p className="mb-1 text-theme-xs font-medium text-gray-600 dark:text-gray-400">Où le traitement est fait</p>
                <div className="flex flex-wrap gap-1">
                  {([["domicile", "À domicile"], ["clinique", "En clinique (sur place)"], ["", "Pas de suivi"]] as const).map(([k, lab]) => (
                    <button key={k || "none"} type="button" aria-pressed={(l.care ?? "") === k} onClick={() => set(i, { care: (k || undefined) as OrderLineInput["care"] })} className={cn("rounded-full border px-2.5 py-1 text-theme-xs font-medium", (l.care ?? "") === k ? "border-brand-500 bg-brand-500 text-white" : "border-gray-200 text-gray-600 dark:border-gray-700 dark:text-gray-400")}>{lab}</button>
                  ))}
                </div>
                <p className="mt-1 text-[11px] text-gray-500">{l.care === "clinique" ? "Ajouté au suivi des traitements, en clinique, dès l'enregistrement." : l.care === "domicile" ? "Ajouté au suivi des traitements à domicile ; il démarre quand le propriétaire a les produits." : "Pas d'ajout au suivi des traitements."}</p>
              </div>
              <div>
                <p className="mb-1 text-theme-xs font-medium text-gray-600 dark:text-gray-400">À reprendre plus tard</p>
                <div className="flex flex-wrap items-center gap-1">
                  {[0, 7, 14, 21, 28, 30, 90].map((dd) => (
                    <button key={dd} type="button" aria-pressed={(l.repeat?.afterDays ?? 0) === dd} onClick={() => set(i, { repeat: dd ? { afterDays: dd, times: l.repeat?.times ?? 1 } : undefined })} className={cn("rounded-full border px-2.5 py-1 text-theme-xs font-medium", (l.repeat?.afterDays ?? 0) === dd ? "border-brand-500 bg-brand-500 text-white" : "border-gray-200 text-gray-600 dark:border-gray-700 dark:text-gray-400")}>{dd ? (dd === 30 ? "1 mois" : dd === 90 ? "3 mois" : `${dd} j`) : "Non"}</button>
                  ))}
                  {l.repeat && (
                    <label className="ms-1 inline-flex items-center gap-1 text-theme-xs text-gray-600 dark:text-gray-400">
                      ×
                      <select value={l.repeat.times} onChange={(e) => set(i, { repeat: { ...l.repeat!, times: Number(e.target.value) } })} aria-label="Nombre de reprises" className="h-7 rounded-lg border border-gray-300 bg-transparent px-1 text-theme-xs dark:border-gray-700">
                        {[1, 2, 3, 4, 6, 12].map((n) => <option key={n} value={n}>{n} fois</option>)}
                      </select>
                    </label>
                  )}
                </div>
                {l.repeat && <p className="mt-1 text-[11px] text-gray-500">Reprise{l.repeat.times > 1 ? "s" : ""} à {Array.from({ length: Math.min(l.repeat.times, 4) }, (_, k) => `J${l.repeat!.afterDays * (k + 1)}`).join(", ")}{l.repeat.times > 4 ? "…" : ""} : rappelée(s) au propriétaire et dans le suivi des traitements.</p>}
              </div>
            </div>}
          </div>
        );
      })}
      {rxFilled(value).length > 0 && <RxTotals lines={rxFilled(value)} />}
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="soft" onClick={() => onChange({ ...value, lines: [...value.lines, { ...EMPTY_RX_LINE }] })}>{value.lines.length ? "+ Autre produit de la pharmacie de la clinique" : "Rédiger une ordonnance"}</Button>
        {value.lines.length > 0 && <Button size="sm" variant="outline" onClick={() => onChange({ ...value, lines: [...value.lines, { ...EMPTY_RX_LINE, molecule: "", external: true }] })}>+ Achat externe (hors stock)</Button>}
        {!rural&&value.lines.length > 0 && <span className="text-theme-xs text-gray-500">Enregistrée avec la consultation, en brouillon : à valider puis imprimer depuis le dossier.</span>}
      </div>
      {rxFilled(value).length > 0 && <RxAdvicePanel productIds={rxFilled(value).map((l) => l.productId).filter(Boolean)} patientId={patientId} contextText={contextText} note={value.note} onAddNote={(t) => onChange({ ...value, note: appendNote(value.note, t) })} />}
      {value.lines.length > 0 && <TextAreaField label="Consignes générales de l'ordonnance (facultatif)" value={value.note} onChange={(note) => onChange({ ...value, note })} rows={2} placeholder="Ex. revoir dans 7 jours, mettre une collerette…" />}
    </div>
  );
}

/** Montants de l'ordonnance : produits fournis par la clinique (facturés avec la consultation) et produits à acheter en pharmacie. */
export function rxClinicTotal(db: { products: { id: string; salePrice: number }[] }, lines: OrderLineInput[]) {
  return lines.reduce((s, l) => s + (l.productId && !l.external ? (l.unitPrice ?? db.products.find((p) => p.id === l.productId)?.salePrice ?? 0) * (l.quantity || 0) : 0), 0);
}

export function RxTotals({ lines }: { lines: OrderLineInput[] }) {
  const { db } = useDemo();
  const clinic = lines.filter((l) => l.productId && !l.external);
  const outside = lines.filter((l) => !l.productId || l.external);
  return (
    <div className="grid gap-2 sm:grid-cols-2" data-testid="rx-totals">
      <div className="rounded-xl border border-brand-200 bg-brand-25 p-3 dark:border-brand-900 dark:bg-brand-500/5">
        <p className="text-theme-xs font-medium text-gray-600 dark:text-gray-400">Fournis par la clinique ({clinic.length})</p>
        <p className="text-lg font-semibold text-gray-900 tabular-nums dark:text-white">{formatXOF(rxClinicTotal(db, lines))}</p>
        <p className="text-[11px] text-gray-500">Facturés avec la consultation, puis remis au propriétaire (Délivrer).</p>
      </div>
      <div className="rounded-xl border border-gray-200 p-3 dark:border-gray-800">
        <p className="text-theme-xs font-medium text-gray-600 dark:text-gray-400">À acheter en pharmacie ({outside.length})</p>
        <p className="text-theme-sm text-gray-800 dark:text-gray-200">{outside.length ? outside.map((l) => l.molecule?.trim() || db.products.find((p) => p.id === l.productId)?.name || "?").join(" · ") : "Aucun"}</p>
        <p className="text-[11px] text-gray-500">Imprimés sur l&apos;ordonnance, sans prix ni facturation ici.</p>
      </div>
    </div>
  );
}

/**
 * Choix du médicament d'une ligne : produit de la pharmacie, ou molécule écrite (DCI / effet recherché) à acheter en pharmacie.
 * « À acheter en pharmacie » : la ligne est imprimée mais ni délivrée, ni facturée, ni sortie du stock.
 * « Sans nom commercial » : l'ordonnance imprime la molécule et le dosage.
 */
export function RxSourceFields({ line: l, onPatch, productOptions, label = "Produit" }: { line: OrderLineInput; onPatch: (p: Partial<OrderLineInput>) => void; productOptions: { value: string; label: string }[]; label?: string }) {
  const { db } = useDemo();
  const byMolecule = !l.productId && l.molecule !== undefined;
  return (
    <div className="space-y-2 sm:col-span-2">
      <div className="flex flex-wrap gap-1" role="group" aria-label="Type de ligne">
        <button type="button" aria-pressed={!byMolecule} onClick={() => onPatch({ molecule: undefined, external: l.external })} className={cn("rounded-full border px-2.5 py-1 text-theme-xs font-medium", !byMolecule ? "border-brand-500 bg-brand-500 text-white" : "border-gray-200 text-gray-600 dark:border-gray-700 dark:text-gray-400")}>Produit de la pharmacie</button>
        <button type="button" aria-pressed={byMolecule} onClick={() => onPatch({ productId: "", molecule: l.molecule ?? "", external: true })} className={cn("rounded-full border px-2.5 py-1 text-theme-xs font-medium", byMolecule ? "border-brand-500 bg-brand-500 text-white" : "border-gray-200 text-gray-600 dark:border-gray-700 dark:text-gray-400")}>Molécule ou effet (sans marque)</button>
      </div>
      {byMolecule ? (
        <TextField label="Molécule et dosage, ou effet recherché" required value={l.molecule ?? ""} onChange={(x) => onPatch({ molecule: x })} placeholder="Ex. Amoxicilline 250 mg · antiacide · collyre antibiotique" hint="À acheter en pharmacie : le pharmacien choisit la spécialité." />
      ) : (
        <SelectField label={label} required value={l.productId} onChange={(x) => { const q = db.products.find((y) => y.id === x); onPatch({ productId: x, form: q?.form ?? l.form, route: l.route || (q?.routes?.length ? q.routes.join(", ") : "") }); }} options={productOptions} />
      )}
      {!byMolecule && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-theme-xs text-gray-600 dark:text-gray-400">
          <label className="flex items-center gap-1.5"><input type="checkbox" checked={!!l.external} onChange={(e) => onPatch({ external: e.target.checked || undefined })} /> À acheter en pharmacie (ni délivré ni facturé ici)</label>
          <label className="flex items-center gap-1.5"><input type="checkbox" checked={!!l.genericOnly} onChange={(e) => onPatch({ genericOnly: e.target.checked || undefined })} /> Imprimer la molécule, sans le nom commercial</label>
        </div>
      )}
    </div>
  );
}
