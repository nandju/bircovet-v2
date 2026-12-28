import { useState } from "react";
import { ALL_FEATURES, FEATURES } from "../../../src/lib/licence";
import { useConsole } from "../ctx";
import { clinicDue, clinicGross, clinicUsers, discountOn, saveClinic } from "../store";
import type { Clinic } from "../types";
import { Btn, Field, fcfa, inputCls, Modal } from "../ui";
import { DiscountField } from "./PaymentModal";
import { STATUS_LABEL } from "./Clinics";

export default function ClinicModal({ clinic, onClose }: { clinic: Clinic | null; onClose: () => void }) {
  const { db, me, act } = useConsole();
  const plan0 = db.plans[0]!;
  const [c, setC] = useState<Clinic>(() => clinic ?? { id: "", code: "", name: "", city: "", contactName: "", phone: "", email: "", planId: plan0.id, status: "prospect", licencePrice: plan0.licencePrice, subscription: plan0.subscription, period: plan0.period, featuresOn: [], featuresOff: [], notes: "", createdAt: "" });
  const set = (p: Partial<Clinic>) => setC((x) => ({ ...x, ...p }));
  const plan = db.plans.find((p) => p.id === c.planId);
  const has = (f: string) => (plan?.features.includes(f as never) && !c.featuresOff.includes(f as never)) || c.featuresOn.includes(f as never);
  const toggle = (f: (typeof ALL_FEATURES)[number]) => {
    const inPlan = plan?.features.includes(f);
    if (has(f)) set(inPlan ? { featuresOff: [...c.featuresOff, f], featuresOn: c.featuresOn.filter((x) => x !== f) } : { featuresOn: c.featuresOn.filter((x) => x !== f) });
    else set(inPlan ? { featuresOff: c.featuresOff.filter((x) => x !== f) } : { featuresOn: [...c.featuresOn, f] });
  };
  return (
    <Modal wide title={clinic ? `Modifier ${clinic.name}` : "Nouvelle clinique"} onClose={onClose} footer={<><Btn kind="outline" onClick={onClose}>Annuler</Btn><Btn onClick={() => void act(() => saveClinic(db, me, c)).then((ok) => ok && onClose())}>Enregistrer</Btn></>}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Nom de la clinique"><input className={inputCls} value={c.name} onChange={(e) => set({ name: e.target.value })} /></Field>
        <Field label="Ville ou commune"><input className={inputCls} value={c.city} onChange={(e) => set({ city: e.target.value })} /></Field>
        <Field label="Contact"><input className={inputCls} value={c.contactName} onChange={(e) => set({ contactName: e.target.value })} /></Field>
        <Field label="Téléphone"><input className={inputCls} value={c.phone} onChange={(e) => set({ phone: e.target.value })} /></Field>
        <Field label="E-mail"><input className={inputCls} value={c.email} onChange={(e) => set({ email: e.target.value })} /></Field>
        <Field label="Statut"><select className={inputCls} value={c.status} onChange={(e) => set({ status: e.target.value as Clinic["status"] })}>{Object.entries(STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
        <Field label="Formule"><select className={inputCls} value={c.planId} onChange={(e) => { const p = db.plans.find((x) => x.id === e.target.value)!; set({ planId: p.id, licencePrice: p.licencePrice, subscription: p.subscription, period: p.period, featuresOn: [], featuresOff: [] }); }}>{db.plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
        <Field label="Période d'abonnement"><select className={inputCls} value={c.period} onChange={(e) => set({ period: e.target.value as Clinic["period"] })}><option value="mensuel">Mensuel</option><option value="annuel">Annuel</option></select></Field>
        <Field label="Installation et formation (F)" hint="Frais uniques convenus avec la clinique"><input type="number" min={0} className={inputCls} value={c.licencePrice} onChange={(e) => set({ licencePrice: Number(e.target.value) })} /></Field>
        <Field label={`Abonnement (F / ${c.period === "annuel" ? "an" : "mois"})`}><input type="number" min={0} className={inputCls} value={c.subscription} onChange={(e) => set({ subscription: Number(e.target.value) })} /></Field>
        <Field label="Utilisateurs max (0 = formule)"><input type="number" min={0} className={inputCls} value={c.maxUsers ?? 0} onChange={(e) => set({ maxUsers: Number(e.target.value) || undefined })} /></Field>
        <Field label="Utilisateurs supplémentaires" hint={plan && (c.maxUsers ?? plan.maxUsers) ? `${fcfa(plan.extraUserPrice ?? 10000)} par mois chacun` : "Formule à utilisateurs illimités"}><input type="number" min={0} className={inputCls} value={c.extraUsers ?? 0} disabled={!plan || !(c.maxUsers ?? plan.maxUsers)} onChange={(e) => set({ extraUsers: Number(e.target.value) || undefined })} /></Field>
        <Field label="Sites max (0 = formule)"><input type="number" min={0} className={inputCls} value={c.maxSites ?? 0} onChange={(e) => set({ maxSites: Number(e.target.value) || undefined })} /></Field>
      </div>
      <fieldset className="rounded-lg border border-gray-200 px-3 pb-3 pt-1">
        <legend className="px-1 text-sm font-medium text-gray-700">Remise sur l&apos;abonnement</legend>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <DiscountField label="Remise" mode={c.discount?.mode ?? "pct"} value={c.discount?.value ?? 0} onChange={(mode, value) => set({ discount: value || c.discount || mode !== "pct" ? { ...c.discount, mode, value } : undefined })} />
          <Field label="Jusqu'au" hint="Vide : sans date de fin"><input type="date" className={inputCls} disabled={!c.discount} value={c.discount?.until ?? ""} onChange={(e) => set({ discount: { ...c.discount!, until: e.target.value || undefined } })} /></Field>
          <Field label="Motif de la remise"><input className={inputCls} disabled={!c.discount} value={c.discount?.reason ?? ""} onChange={(e) => set({ discount: { ...c.discount!, reason: e.target.value || undefined } })} /></Field>
        </div>
      </fieldset>
      <p className="rounded-lg bg-gray-50 px-3 py-2 text-sm">Montant dû par {c.period === "annuel" ? "an" : "mois"} : <strong>{fcfa(clinicDue(db, c))}</strong>{discountOn(c) ? ` au lieu de ${fcfa(clinicGross(db, c))}` : ""} · {clinicUsers(db, c) || "∞"} utilisateur(s) autorisé(s)</p>
      <div>
        <p className="mb-1 text-sm font-medium text-gray-700">Fonctions activées pour cette clinique</p>
        <p className="mb-2 text-xs text-gray-500">Par défaut celles de la formule ; cochez ou décochez pour un ajustement propre à cette clinique. La clinique reçoit le changement avec sa prochaine clé.</p>
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {FEATURES.map((f) => (
            <label key={f.key} className="flex items-start gap-2 rounded-lg border border-gray-100 px-2.5 py-1.5 text-sm">
              <input type="checkbox" className="mt-1" checked={has(f.key)} onChange={() => toggle(f.key)} />
              <span>{f.label}{plan?.features.includes(f.key) ? "" : c.featuresOn.includes(f.key) ? " (ajout)" : ""}{plan?.features.includes(f.key) && c.featuresOff.includes(f.key) ? " (retiré)" : ""}</span>
            </label>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-1 text-sm font-medium text-gray-700">Achetées à vie</p>
        <p className="mb-2 text-xs text-gray-500">Se remplit avec un paiement « Achat à vie ». À corriger ici seulement en cas d&apos;erreur. Sans abonnement (montant à 0), la clinique garde ces fonctions et le cœur de Cliva.</p>
        <div className="flex flex-wrap gap-1.5">{FEATURES.map((f) => { const on = !!c.lifetime?.includes(f.key); return <button key={f.key} type="button" aria-pressed={on} onClick={() => set({ lifetime: on ? c.lifetime!.filter((x) => x !== f.key) : [...(c.lifetime ?? []), f.key] })} className={`rounded-full border px-2.5 py-1 text-xs ${on ? "border-brand-500 bg-brand-50 font-medium text-brand-700" : "border-gray-200 text-gray-600"}`}>{f.label}</button>; })}</div>
      </div>
      <Field label="Notes"><textarea className={`${inputCls} h-auto py-2`} rows={2} value={c.notes} onChange={(e) => set({ notes: e.target.value })} /></Field>
    </Modal>
  );
}
