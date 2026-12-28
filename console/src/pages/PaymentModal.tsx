import { useState } from "react";
import { FEATURES, type FeatureKey } from "../../../src/lib/licence";
import { useConsole } from "../ctx";
import { clinicGross, discountOf, discountOn, dueFor, licenceLeft, recordPayment, today } from "../store";
import type { Clinic, ConsoleDB, Job, Payment, PayMethod } from "../types";
import { Btn, Field, fcfa, inputCls, Modal } from "../ui";

export const METHOD_LABEL: Record<PayMethod, string> = { especes: "Espèces", virement: "Virement", cheque: "Chèque", mobile_money: "Mobile Money", en_ligne: "Paiement en ligne" };

export const KIND_LABEL: Record<Payment["kind"], string> = { abonnement: "Abonnement", vie: "Achat à vie", maintenance: "Maintenance", intervention: "Intervention", licence: "Installation et formation (une fois)" };
const RECURRENT = ["abonnement", "maintenance"];

/** Remise saisie en pourcentage ou en francs. */
export function DiscountField({ label, mode, value, onChange }: { label: string; mode: "pct" | "montant"; value: number; onChange: (mode: "pct" | "montant", value: number) => void }) {
  return (
    <div className="space-y-1 text-sm">
      <span className="font-medium text-gray-700">{label}</span>
      <div className="flex gap-1.5">
        <input type="number" min={0} max={mode === "pct" ? 100 : undefined} step={mode === "pct" ? "any" : 1} aria-label={label} className={`${inputCls} min-w-0`} value={value || ""} placeholder="0" onChange={(e) => onChange(mode, Math.max(0, Number(e.target.value)))} />
        <select aria-label="Remise en % ou en F" className="h-10 shrink-0 rounded-lg border border-gray-300 bg-white px-2 text-sm" value={mode} onChange={(e) => onChange(e.target.value as "pct" | "montant", value)}><option value="pct">%</option><option value="montant">F</option></select>
      </div>
    </div>
  );
}

/** Somme reçue, avec la remise accordée dessous. */
export const AmountCell = ({ p }: { p: Payment }) => <>{fcfa(p.amount)}{p.discount ? <span className="block text-xs text-gray-500">remise {fcfa(p.discount)}{p.discountReason ? `, ${p.discountReason}` : ""}</span> : null}</>;

/** Prix avant remise, et remise durable de la clinique déjà appliquée. */
function pricing(db: ConsoleDB, c: Clinic | undefined, kind: Payment["kind"], n: number, date: string) {
  const none = { price: 0, mode: "pct" as const, value: 0, reason: "" };
  if (!c || kind === "vie" || kind === "intervention") return none;
  if (kind === "maintenance") return { ...none, price: (c.maintenance?.amount ?? 0) * n };
  if (kind === "licence") return { ...none, price: licenceLeft(db, c) };
  const price = clinicGross(db, c) * n;
  const off = price - dueFor(db, c, n, date);
  if (!off) return { ...none, price };
  const d = c.discount!;
  const whole = d.mode === "pct" && discountOn(c, date) && discountOf(price, "pct", d.value) === off;
  return { price, mode: whole ? "pct" as const : "montant" as const, value: whole ? d.value : off, reason: d.reason ?? "" };
}

export default function PaymentModal({ clinic, job, start, onClose }: { clinic?: Clinic; job?: Job; start?: Payment["kind"]; onClose: () => void }) {
  const { db, me, act } = useConsole();
  const [clinicId, setClinicId] = useState(clinic?.id ?? db.clinics.find((c) => c.status === "actif")?.id ?? "");
  const c = db.clinics.find((x) => x.id === clinicId);
  const [kind, setKind] = useState<Payment["kind"]>(job ? "intervention" : start ?? "abonnement");
  const [periods, setPeriods] = useState(1);
  const [pr, setPr] = useState<{ price: number; mode: "pct" | "montant"; value: number; reason: string }>(() => job ? { price: job.amount ?? 0, mode: "pct", value: 0, reason: "" } : pricing(db, c, start ?? "abonnement", 1, today()));
  const off = discountOf(pr.price, pr.mode, pr.value);
  const amount = pr.price - off;
  const [features, setFeatures] = useState<FeatureKey[]>([]);
  const [stop, setStop] = useState(true);
  const [method, setMethod] = useState<PayMethod>("mobile_money");
  const [reference, setReference] = useState("");
  const [date, setDate] = useState(today());
  const reprice = (k: typeof kind, n = periods, x = c, on = date) => setPr(pricing(db, x, k, n, on));
  return (
    <Modal title="Enregistrer un paiement" onClose={onClose} footer={<><Btn kind="outline" onClick={onClose}>Annuler</Btn><Btn onClick={() => void act(() => recordPayment(db, me, { clinicId, kind, amount, discount: off, discountReason: pr.reason, method, reference, periods: RECURRENT.includes(kind) ? periods : 0, date, features: kind === "vie" ? features : undefined, jobId: job?.id }, stop)).then((ok) => ok && onClose())}>Enregistrer</Btn></>}>
      <Field label="Clinique"><select className={inputCls} disabled={!!job} value={clinicId} onChange={(e) => { const x = db.clinics.find((y) => y.id === e.target.value); setClinicId(e.target.value); reprice(kind, periods, x); }}>{db.clinics.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Objet"><select className={inputCls} disabled={!!job} value={kind} onChange={(e) => { const k = e.target.value as typeof kind; setKind(k); reprice(k); }}>{(Object.keys(KIND_LABEL) as Payment["kind"][]).filter((k) => job ? k === "intervention" : k !== "intervention").map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}</select></Field>
        {RECURRENT.includes(kind) ? <Field label={`Nombre de ${(kind === "maintenance" ? c?.maintenance?.period : c?.period) === "annuel" ? "années" : "mois"}`}><input type="number" min={1} className={inputCls} value={periods} onChange={(e) => { const n = Math.max(1, Number(e.target.value)); setPeriods(n); reprice(kind, n); }} /></Field> : kind === "licence" ? <Field label="Reste dû sur l'installation"><p className="h-10 content-center text-sm">{fcfa(c ? licenceLeft(db, c) : 0)}</p></Field> : <span className="hidden sm:block" />}
        <Field label="Prix avant remise (F)"><input type="number" min={0} className={inputCls} value={pr.price} onChange={(e) => setPr({ ...pr, price: Math.max(0, Number(e.target.value)) })} /></Field>
        <DiscountField label="Remise" mode={pr.mode} value={pr.value} onChange={(mode, value) => setPr({ ...pr, mode, value })} />
        {off > 0 && <div className="col-span-2"><Field label="Motif de la remise"><input className={inputCls} value={pr.reason} placeholder="Ex. : lancement, paiement à l'année, geste commercial" onChange={(e) => setPr({ ...pr, reason: e.target.value })} /></Field></div>}
        <p className="col-span-2 rounded-lg bg-gray-50 px-3 py-2 text-sm" data-testid="pay-net">À encaisser : <strong>{fcfa(amount)}</strong>{off > 0 ? ` (remise de ${fcfa(off)})` : ""}{pr.mode === "pct" && pr.value > 100 ? " · une remise ne dépasse pas 100 %" : ""}</p>
        <Field label="Date"><input type="date" className={inputCls} value={date} onChange={(e) => { setDate(e.target.value); if (kind === "abonnement" && c?.discount) reprice(kind, periods, c, e.target.value); }} /></Field>
        <Field label="Mode"><select className={inputCls} value={method} onChange={(e) => setMethod(e.target.value as PayMethod)}>{Object.entries(METHOD_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
        <Field label="Référence" hint="N° de transaction, de reçu ou de virement"><input className={inputCls} value={reference} onChange={(e) => setReference(e.target.value)} /></Field>
      </div>
      {job && <p className="text-sm text-gray-600">{job.title}</p>}
      {kind === "maintenance" && !c?.maintenance && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">Cette clinique n&apos;a pas de contrat de maintenance. Réglez-le d&apos;abord dans la page Maintenance.</p>}
      {kind === "vie" && (
        <fieldset className="space-y-1.5"><legend className="text-sm font-medium text-gray-700">Fonctions achetées à vie</legend>
          <div className="grid gap-1.5 sm:grid-cols-2">{FEATURES.map((f) => { const had = !!c?.lifetime?.includes(f.key); return <label key={f.key} className="flex items-center gap-2 rounded-lg border border-gray-100 px-2.5 py-1.5 text-sm"><input type="checkbox" disabled={had} checked={had || features.includes(f.key)} onChange={(e) => setFeatures(e.target.checked ? [...features, f.key] : features.filter((x) => x !== f.key))} />{f.label}{had ? " (déjà à vie)" : ""}</label>; })}</div>
          <label className="flex items-start gap-2 pt-1 text-sm"><input type="checkbox" className="mt-1" checked={stop} onChange={(e) => setStop(e.target.checked)} /><span>Plus d&apos;abonnement : la clinique garde seulement ce qu&apos;elle a acheté à vie, et le cœur de Cliva</span></label>
        </fieldset>
      )}
      {kind === "abonnement" && c && <p className="text-xs text-gray-500">L&apos;abonnement sera prolongé de {periods} {c.period === "annuel" ? "an(s)" : "mois"}. Pensez ensuite à délivrer la nouvelle clé.</p>}
    </Modal>
  );
}
