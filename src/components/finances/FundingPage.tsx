"use client";

import AppModal from "@/components/common/AppModal";
import EmptyState from "@/components/common/EmptyState";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { FormGrid, NumberField, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { accountBalance } from "@/lib/calc";
import { formatDate, formatXOF } from "@/lib/format";
import { cancelFunding, FUNDING_KIND, fundingRemaining, fundingRepaid, fundingTotals, recordFunding, repayFunding, type FundingInput } from "@/lib/services/fundingService";
import type { Funding, FundingKind } from "@/lib/types";
import { cn } from "@/utils";
import { useState } from "react";
import { PhotoButtons, useProofInputs, type DraftPhoto } from "./ProofPicker";

const card = "rounded-3xl border border-gray-200/70 bg-white p-4 shadow-cliva sm:p-5 dark:border-gray-800 dark:bg-white/3";

function NewFundingModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { db, run, today } = useDemo();
  const accounts = db.accounts.filter((a) => a.type !== "avance" && !a.closedAt);
  const blank = (): FundingInput => ({ kind: "compte_courant", lender: "", amount: NaN, accountId: accounts.find((a) => a.type === "banque")?.id ?? accounts[0]?.id ?? "", date: today, reference: "", note: "", dueDate: "", interestRate: 0 });
  const [seen, setSeen] = useState(false);
  const [f, setF] = useState<FundingInput>(blank);
  const [photos, setPhotos] = useState<DraftPhoto[]>([]);
  const proof = useProofInputs((p) => setPhotos((x) => [...x, p].slice(0, 3)));
  if (open !== seen) {
    setSeen(open);
    if (open) {
      setF(blank());
      setPhotos([]);
    }
  }
  if (!open) return null;
  const k = FUNDING_KIND[f.kind];
  const lenders = [...new Set((db.fundings ?? []).map((x) => x.lender))];
  const save = () => {
    if (run(recordFunding, { ...f, photos, dueDate: f.dueDate || undefined }).ok) onClose();
  };
  return (
    <AppModal isOpen onClose={onClose} size="lg" title="Nouvel apport" description="De l'argent qui renforce la trésorerie sans être une recette : il n'entre ni dans le chiffre d'affaires ni dans le résultat." footer={<><Button variant="outline" onClick={onClose}>Annuler</Button><Button onClick={save} disabled={!f.lender.trim() || !(f.amount > 0)}>Enregistrer l&apos;apport</Button></>}>
      <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Type d'apport">
        {(Object.keys(FUNDING_KIND) as FundingKind[]).map((key) => (
          <button key={key} type="button" role="radio" aria-checked={f.kind === key} onClick={() => setF({ ...f, kind: key, dueDate: key === "capital" ? "" : f.dueDate })} className={cn("rounded-2xl border p-3 text-start transition", f.kind === key ? "border-brand-500 bg-brand-50 dark:bg-brand-500/10" : "border-gray-200 hover:border-gray-300 dark:border-gray-700")}>
            <span className="block text-sm font-semibold text-gray-800 dark:text-white/90">{FUNDING_KIND[key].short}</span>
            <span className="mt-0.5 block text-[11px] leading-snug text-gray-500">{FUNDING_KIND[key].help}</span>
          </button>
        ))}
      </div>
      <label className="mb-3 flex items-start gap-2 rounded-xl border border-blue-light-200 bg-blue-light-50 p-3 text-sm dark:border-blue-light-500/30 dark:bg-blue-light-500/10">
        <input type="checkbox" className="mt-1" checked={!!f.historical} onChange={(e) => setF({ ...f, historical: e.target.checked, date: e.target.checked ? "" : today, repaidBefore: 0 })} />
        <span><strong>Apport fait avant Cliva, déjà consommé</strong><br /><span className="text-theme-xs text-gray-600 dark:text-gray-400">Il est seulement noté : il n&apos;ajoute rien aux caisses d&apos;aujourd&apos;hui. S&apos;il est remboursable, ce qui reste dû est suivi et se rembourse ensuite depuis Cliva.</span></span>
      </label>
      <datalist id="lenders">{lenders.map((l) => <option key={l} value={l} />)}</datalist>
      <FormGrid>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">{f.kind === "pret" ? "Prêteur (banque, tiers)" : "Associé"} <span className="text-error-500">*</span></span>
          <input list="lenders" className="h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 text-sm dark:border-gray-700 dark:text-white/90" value={f.lender} onChange={(e) => setF({ ...f, lender: e.target.value })} placeholder={f.kind === "pret" ? "Ex. Banque X" : "Nom de l'associé"} />
        </label>
        <NumberField label="Montant" required value={f.amount} onChange={(amount) => setF({ ...f, amount })} min={0} step={10000} suffix="FCFA" />
        {f.historical && k.repayable && <NumberField label="Déjà remboursé avant Cliva" value={f.repaidBefore ?? 0} onChange={(repaidBefore) => setF({ ...f, repaidBefore })} min={0} step={10000} suffix="FCFA" hint="0 si rien n'a encore été remboursé" />}
        {!f.historical && <SelectField label="Versé sur" value={f.accountId} onChange={(accountId) => setF({ ...f, accountId })} options={accounts.map((a) => ({ value: a.id, label: `${a.name} (${formatXOF(accountBalance(db, a.id))})` }))} />}
        <TextField label={f.historical ? "Date de l'apport (avant Cliva)" : "Date"} type="date" value={f.date ?? today} onChange={(date) => setF({ ...f, date })} />
        <TextField label="Référence" value={f.reference ?? ""} onChange={(reference) => setF({ ...f, reference })} placeholder="N° de bordereau, de virement ou de reçu" />
        {k.repayable && <TextField label="Remboursement prévu le" type="date" value={f.dueDate ?? ""} onChange={(dueDate) => setF({ ...f, dueDate })} />}
        {k.repayable && <NumberField label="Taux d'intérêt annuel" value={f.interestRate ?? 0} onChange={(interestRate) => setF({ ...f, interestRate })} min={0} max={50} step={0.5} suffix="%" hint="0 si aucun intérêt n'est prévu" />}
        <TextAreaField label="Note" value={f.note ?? ""} onChange={(note) => setF({ ...f, note })} rows={2} placeholder="Objet : achat de stock, période creuse, matériel…" className="sm:col-span-2" />
      </FormGrid>
      <div className="mt-3">
        <p className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-400">Justificatif (bordereau, convention signée)</p>
        <PhotoButtons onFiles={proof.onFiles} busy={proof.busy} />
        {photos.length > 0 && <p className="mt-1 text-theme-xs text-gray-500">{photos.length} photo(s) jointe(s)</p>}
      </div>
      <p className="mt-3 rounded-xl bg-gray-50 px-3 py-2 text-theme-xs text-gray-600 dark:bg-white/5 dark:text-gray-400">Pour la comptabilité : <strong>{k.account}</strong>. Pour un apport important, faites rédiger une convention (montant, durée, intérêts) et validez le traitement avec votre comptable.</p>
    </AppModal>
  );
}

function RepayModal({ f, onClose }: { f: Funding | null; onClose: () => void }) {
  const { db, run, today } = useDemo();
  const [seen, setSeen] = useState<Funding | null>(null);
  const [v, setV] = useState({ amount: 0, accountId: "", date: today, reference: "" });
  const accounts = db.accounts.filter((a) => a.type !== "avance" && !a.closedAt);
  if (f !== seen) {
    setSeen(f);
    if (f) setV({ amount: fundingRemaining(f), accountId: f.accountId, date: today, reference: "" });
  }
  if (!f) return null;
  return (
    <AppModal isOpen onClose={onClose} title={`Rembourser ${f.lender}`} description={`${f.code} · reste ${formatXOF(fundingRemaining(f))} sur ${formatXOF(f.amount)}`} footer={<><Button variant="outline" onClick={onClose}>Annuler</Button><Button onClick={() => run(repayFunding, { id: f.id, ...v }).ok && onClose()} disabled={!(v.amount > 0)}>Enregistrer le remboursement</Button></>}>
      <FormGrid>
        <NumberField label="Montant" value={v.amount} onChange={(amount) => setV({ ...v, amount })} min={0} max={fundingRemaining(f)} step={5000} suffix="FCFA" />
        <SelectField label="Payé depuis" value={v.accountId} onChange={(accountId) => setV({ ...v, accountId })} options={accounts.map((a) => ({ value: a.id, label: `${a.name} (${formatXOF(accountBalance(db, a.id))})` }))} />
        <TextField label="Date" type="date" value={v.date} onChange={(date) => setV({ ...v, date })} />
        <TextField label="Référence" value={v.reference} onChange={(reference) => setV({ ...v, reference })} placeholder="N° de chèque, de virement…" />
      </FormGrid>
    </AppModal>
  );
}

/** Apports des associés et prêts : ce qui a renforcé la trésorerie, ce qui reste dû, les remboursements. */
export default function FundingPage() {
  const { db, run, user, today } = useDemo();
  const isDg = user?.roleId === "dg";
  const [creating, setCreating] = useState(false);
  const [repay, setRepay] = useState<Funding | null>(null);
  const [cancelling, setCancelling] = useState<Funding | null>(null);
  const [reason, setReason] = useState("");
  const t = fundingTotals(db, today);
  const treasury = db.accounts.reduce((s, a) => s + accountBalance(db, a.id), 0);
  const list = [...(db.fundings ?? [])].sort((a, b) => Number(a.status === "annule") - Number(b.status === "annule") || b.date.localeCompare(a.date));
  const accName = (id: string) => db.accounts.find((a) => a.id === id)?.name ?? "?";

  return (
    <div className="space-y-4 md:space-y-6">
      <PageBreadcrumb pageTitle="Apports et financements" subtitle="Argent apporté par les associés ou prêté : il renforce la trésorerie sans compter comme une recette" trail={[{ label: "Finances", href: "/finances" }]} actions={isDg ? <Button size="sm" onClick={() => setCreating(true)}>Nouvel apport</Button> : undefined} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["Apporté au total", formatXOF(t.contributed), t.historical ? `dont ${formatXOF(t.historical)} avant Cliva (déjà consommés)` : ""],
          ["Encore dû (associés, prêts)", formatXOF(t.owed), t.overdue.length ? `${t.overdue.length} échéance(s) dépassée(s)` : ""],
          ["Déjà remboursé", formatXOF(t.repaid), ""],
          ["Trésorerie hors apports", formatXOF(treasury - t.inTreasury), `sur ${formatXOF(treasury)} au total`],
        ].map(([l, v, h]) => (
          <div key={l} className={card}>
            <p className="text-theme-xs text-gray-500">{l}</p>
            <p className="mt-1 text-xl font-semibold tabular-nums text-gray-900 dark:text-white">{v}</p>
            {h && <p className={cn("text-theme-xs", l.startsWith("Encore") ? "text-error-600" : "text-gray-500")}>{h}</p>}
          </div>
        ))}
      </div>
      <p className="rounded-2xl bg-blue-light-50 px-4 py-3 text-theme-sm text-blue-light-700 dark:bg-blue-light-500/10 dark:text-blue-light-300">
        « Trésorerie hors apports » montre ce que l&apos;activité a réellement produit : la trésorerie totale moins l&apos;argent encore dû aux associés et aux prêteurs, et moins le capital apporté.
      </p>

      {list.length === 0 && <EmptyState title="Aucun apport enregistré" description="Quand un associé met de l'argent dans la clinique, enregistrez-le ici : la trésorerie augmente sans gonfler le chiffre d'affaires." />}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {list.map((f) => {
          const left = fundingRemaining(f);
          const repaid = fundingRepaid(f);
          const k = FUNDING_KIND[f.kind];
          const overdue = left > 0 && f.dueDate && f.dueDate < today;
          return (
            <section key={f.id} className={cn(card, f.status === "annule" && "opacity-60")}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-theme-xs text-gray-500">{f.code} · {formatDate(f.date)} · {f.historical ? "avant Cliva, déjà consommé" : `sur ${accName(f.accountId)}`}{f.reference ? ` · réf. ${f.reference}` : ""}</p>
                  <h2 className="text-base font-semibold text-gray-900 dark:text-white">{f.lender}</h2>
                  <p className="text-theme-xs text-gray-500">{k.label} · {k.account}{f.interestRate ? ` · ${f.interestRate} % par an` : ""}</p>
                </div>
                <span className={cn("rounded-full px-2.5 py-1 text-theme-xs font-medium", f.status === "annule" ? "bg-gray-100 text-gray-600" : f.status === "rembourse" ? "bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-300" : overdue ? "bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-300" : "bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300")}>
                  {f.status === "annule" ? "Annulé" : f.status === "rembourse" ? "Remboursé" : !k.repayable ? "Capital" : overdue ? "Échéance dépassée" : "En cours"}
                </span>
              </div>
              <p className="mt-3 text-2xl font-semibold tabular-nums text-gray-900 dark:text-white">{formatXOF(f.amount)}</p>
              {k.repayable && f.status !== "annule" && (
                <>
                  <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-gray-100 dark:bg-white/10" role="progressbar" aria-valuemin={0} aria-valuemax={f.amount} aria-valuenow={repaid} aria-label="Part remboursée">
                    <div className="h-full rounded-full bg-success-500" style={{ width: `${Math.min(100, (repaid / f.amount) * 100)}%` }} />
                  </div>
                  <p className="mt-1 text-theme-xs text-gray-600 dark:text-gray-400">Remboursé {formatXOF(repaid)} · reste <strong>{formatXOF(left)}</strong>{f.dueDate ? ` · prévu le ${formatDate(f.dueDate)}` : ""}</p>
                </>
              )}
              {f.note && <p className="mt-2 text-theme-sm text-gray-700 dark:text-gray-300">{f.note}</p>}
              {f.cancelReason && <p className="mt-2 text-theme-xs text-gray-500">Annulé : {f.cancelReason}</p>}
              {f.repayments.length > 0 && (
                <ul className="mt-2 divide-y divide-gray-100 text-theme-sm dark:divide-gray-800">
                  {f.repayments.map((r) => (
                    <li key={r.id} className="flex justify-between gap-2 py-1">
                      <span className="text-gray-600 dark:text-gray-400">{formatDate(r.date)} · depuis {accName(r.accountId)}{r.reference ? ` · ${r.reference}` : ""}</span>
                      <span className="tabular-nums">−{formatXOF(r.amount)}</span>
                    </li>
                  ))}
                </ul>
              )}
              {isDg && f.status === "en_cours" && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {k.repayable && <Button size="sm" variant="outline" onClick={() => setRepay(f)}>Rembourser</Button>}
                  {f.repayments.length === 0 && <Button size="sm" variant="ghost" onClick={() => { setCancelling(f); setReason(""); }}>Annuler la saisie</Button>}
                </div>
              )}
            </section>
          );
        })}
      </div>
      <NewFundingModal open={creating} onClose={() => setCreating(false)} />
      <RepayModal f={repay} onClose={() => setRepay(null)} />
      {cancelling && (
        <AppModal isOpen onClose={() => setCancelling(null)} title={`Annuler ${cancelling.code}`} description="Pour une erreur de saisie seulement : l'argent ressort du compte." footer={<><Button variant="outline" onClick={() => setCancelling(null)}>Retour</Button><Button variant="danger" disabled={!reason.trim()} onClick={() => run(cancelFunding, { id: cancelling.id, reason }).ok && setCancelling(null)}>Annuler l&apos;apport</Button></>}>
          <TextField label="Motif" required value={reason} onChange={setReason} placeholder="Ex. montant erroné, saisi en double" />
        </AppModal>
      )}
    </div>
  );
}
