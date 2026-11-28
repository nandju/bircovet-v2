"use client";

import AppModal from "@/components/common/AppModal";
import EmptyState from "@/components/common/EmptyState";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import Panel from "@/components/common/Panel";
import { FormGrid, NumberField, SelectField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { accountBalance } from "@/lib/calc";
import { formatDate, formatXOF } from "@/lib/format";
import { bankDeposit, bankView, bankWithdrawal, setCleared } from "@/lib/services/treasuryService";
import { cn } from "@/utils";
import { useState } from "react";
import { PhotoButtons, useProofInputs, type DraftPhoto } from "./ProofPicker";

const card = "rounded-3xl border border-gray-200/70 bg-white p-4 shadow-cliva sm:p-5 dark:border-gray-800 dark:bg-white/3";

function DepositModal({ open, bankId, onClose }: { open: boolean; bankId: string; onClose: () => void }) {
  const { db, run, today, establishment } = useDemo();
  const cashes = db.accounts.filter((a) => a.type === "caisse" || a.type === "mobile_money");
  const banks = db.accounts.filter((a) => a.type === "banque");
  const [seen, setSeen] = useState(false);
  const [f, setF] = useState({ from: "", to: "", amount: NaN, reference: "", date: today, note: "" });
  const [photos, setPhotos] = useState<DraftPhoto[]>([]);
  const proof = useProofInputs((p) => setPhotos((x) => [...x, p].slice(0, 3)));
  if (open !== seen) {
    setSeen(open);
    if (open) {
      const from = cashes.find((a) => a.type === "caisse" && a.establishmentId === establishment?.id)?.id ?? cashes[0]?.id ?? "";
      setF({ from, to: bankId || banks[0]?.id || "", amount: NaN, reference: "", date: today, note: "" });
      setPhotos([]);
    }
  }
  if (!open) return null;
  const avail = f.from ? accountBalance(db, f.from) : 0;
  const save = () => {
    if (run(bankDeposit, { fromAccountId: f.from, toAccountId: f.to, amount: f.amount, reference: f.reference, date: f.date, note: f.note, photos }).ok) onClose();
  };
  return (
    <AppModal isOpen onClose={onClose} title="Versement en banque" description="Espèces encaissées et déposées à la banque : gardez le n° du bordereau et sa photo." footer={<><Button variant="outline" onClick={onClose}>Annuler</Button><Button onClick={save} disabled={!(f.amount > 0) || !f.reference.trim()}>Enregistrer le versement</Button></>}>
      <FormGrid>
        <SelectField label="Depuis" value={f.from} onChange={(from) => setF({ ...f, from })} options={cashes.map((a) => ({ value: a.id, label: `${a.name} (${formatXOF(accountBalance(db, a.id))})` }))} />
        <SelectField label="Sur le compte" value={f.to} onChange={(to) => setF({ ...f, to })} options={banks.map((a) => ({ value: a.id, label: a.name }))} />
        <NumberField label="Montant versé" required value={f.amount} onChange={(amount) => setF({ ...f, amount })} min={0} step={1000} suffix="FCFA" hint={`Disponible : ${formatXOF(avail)}`} />
        <TextField label="N° de bordereau" required value={f.reference} onChange={(reference) => setF({ ...f, reference })} placeholder="Inscrit sur le reçu de la banque" />
        <TextField label="Date du versement" type="date" value={f.date} onChange={(date) => setF({ ...f, date })} />
        <TextField label="Note (facultatif)" value={f.note} onChange={(note) => setF({ ...f, note })} placeholder="Ex. recettes du 24 au 26" />
      </FormGrid>
      <div className="mt-4">
        <p className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-400">Photo du bordereau</p>
        <PhotoButtons onFiles={proof.onFiles} busy={proof.busy} />
        {proof.err && <p className="mt-1 text-theme-xs text-error-600">{proof.err}</p>}
        {photos.length > 0 && <p className="mt-1 text-theme-xs text-gray-500">{photos.length} photo(s) jointe(s)</p>}
      </div>
    </AppModal>
  );
}

function WithdrawModal({ open, bankId, onClose }: { open: boolean; bankId: string; onClose: () => void }) {
  const { db, run } = useDemo();
  const [f, setF] = useState({ to: "", amount: NaN, reference: "", fees: 0 });
  if (!open) return null;
  const cashes = db.accounts.filter((a) => a.type === "caisse");
  const to = f.to || cashes[0]?.id || "";
  return (
    <AppModal isOpen onClose={onClose} title="Retrait en espèces" footer={<><Button variant="outline" onClick={onClose}>Annuler</Button><Button onClick={() => run(bankWithdrawal, { fromAccountId: bankId, toAccountId: to, amount: f.amount, reference: f.reference, fees: f.fees }).ok && onClose()} disabled={!(f.amount > 0)}>Enregistrer</Button></>}>
      <FormGrid>
        <SelectField label="Vers la caisse" value={to} onChange={(x) => setF({ ...f, to: x })} options={cashes.map((a) => ({ value: a.id, label: a.name }))} />
        <NumberField label="Montant" value={f.amount} onChange={(amount) => setF({ ...f, amount })} min={0} step={1000} suffix="FCFA" />
        <TextField label="N° de chèque ou de reçu" value={f.reference} onChange={(reference) => setF({ ...f, reference })} />
        <NumberField label="Frais bancaires" value={f.fees} onChange={(fees) => setF({ ...f, fees })} min={0} step={100} suffix="FCFA" />
      </FormGrid>
    </AppModal>
  );
}

/** Banque : solde réaliste, versements avec bordereau, chèques émis à pointer, relevé avec solde après chaque opération. */
export default function BankPage() {
  const { db, run, user } = useDemo();
  const banks = db.accounts.filter((a) => a.type === "banque");
  const [bankId, setBankId] = useState(banks[0]?.id ?? "");
  const [modal, setModal] = useState<"" | "depot" | "retrait">("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [shown, setShown] = useState(40);
  const canDeposit = ["dg", "accueil", "comptable"].includes(user?.roleId ?? "");
  const canPoint = ["dg", "comptable"].includes(user?.roleId ?? "");
  if (!banks.length) return <EmptyState title="Aucun compte bancaire" description="Créez votre compte bancaire dans Finances → Comptes, avec son solde de départ." />;
  const v = bankView(db, bankId);
  const cash = db.accounts.filter((a) => a.type === "caisse").reduce((s, a) => s + accountBalance(db, a.id), 0);
  const deposits = v.ledger.filter((r) => r.label === "Versement en banque" && r.amount > 0);

  return (
    <div className="space-y-4 md:space-y-6">
      <PageBreadcrumb
        pageTitle="Banque"
        subtitle="Ce que vous avez réellement en banque : versements, chèques émis et paiements"
        trail={[{ label: "Finances", href: "/finances" }]}
        actions={
          <>
            {user?.roleId === "dg" && <Button size="sm" variant="outline" onClick={() => setModal("retrait")}>Retrait</Button>}
            {canDeposit && <Button size="sm" onClick={() => setModal("depot")}>Versement en banque</Button>}
          </>
        }
      />
      {banks.length > 1 && <SelectField label="Compte" value={bankId} onChange={setBankId} options={banks.map((a) => ({ value: a.id, label: a.name }))} className="max-w-sm" />}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className={card}>
          <p className="text-theme-xs text-gray-500">Solde réaliste</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-gray-900 dark:text-white">{formatXOF(v.book)}</p>
          <p className="text-theme-xs text-gray-500">Chèques et virements émis déjà déduits</p>
        </div>
        <div className={card}>
          <p className="text-theme-xs text-gray-500">Chèques / virements pas encore débités</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-warning-700 dark:text-warning-400">{formatXOF(v.pendingTotal)}</p>
          <p className="text-theme-xs text-gray-500">{v.pending.length} opération(s) à pointer</p>
        </div>
        <div className={card}>
          <p className="text-theme-xs text-gray-500">Solde attendu sur le relevé</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-gray-900 dark:text-white">{formatXOF(v.statement)}</p>
          <p className="text-theme-xs text-gray-500">À comparer avec votre relevé bancaire</p>
        </div>
        <div className={card}>
          <p className="text-theme-xs text-gray-500">Espèces en caisse (pas encore versées)</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-gray-900 dark:text-white">{formatXOF(cash)}</p>
          <p className="text-theme-xs text-gray-500">{deposits.length} versement(s) enregistré(s)</p>
        </div>
      </div>

      {v.pending.length > 0 && (
        <Panel title="Chèques et virements émis, en attente de débit">
          <ul className="divide-y divide-gray-100 px-4 dark:divide-gray-800">
            {v.pending.map((r) => (
              <li key={r.key} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                <span className="w-24 shrink-0 text-theme-xs text-gray-500">{formatDate(r.date)}</span>
                <span className="min-w-0 flex-1 text-sm text-gray-800 dark:text-white/90">{r.label}<span className="block text-theme-xs text-gray-500">{r.detail}</span></span>
                <span className="tabular-nums text-sm font-medium">{formatXOF(-r.amount)}</span>
                {canPoint && <Button size="xs" variant="outline" onClick={() => run(setCleared, { kind: r.pending!.kind, id: r.pending!.id, paymentId: r.pending!.paymentId, cleared: true })}>Débité sur le relevé</Button>}
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <Panel title="Relevé du compte">
        <div className="custom-scrollbar overflow-x-auto px-4">
          <table className="w-full min-w-[680px] text-theme-sm">
            <thead className="text-theme-xs text-gray-500">
              <tr className="border-b border-gray-100 dark:border-gray-800">
                <th className="py-2 text-start font-medium">Date</th>
                <th className="py-2 text-start font-medium">Opération</th>
                <th className="py-2 text-end font-medium">Montant</th>
                <th className="py-2 text-end font-medium">Solde</th>
                <th className="py-2 ps-3 text-start font-medium">Relevé</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {v.ledger.slice(0, shown).map((r) => (
                <tr key={r.key}>
                  <td className="py-2 text-gray-500">{formatDate(r.date)}</td>
                  <td className="py-2">
                    <span className="font-medium text-gray-800 dark:text-white/90">{r.label}</span>
                    <span className="block text-theme-xs text-gray-500">{r.detail}</span>
                    {r.photos?.map((p) => <button key={p.dataUrl.slice(-24)} type="button" onClick={() => setPhoto(p.dataUrl)} className="me-2 text-theme-xs text-brand-600 underline">Voir la photo</button>)}
                  </td>
                  <td className={cn("py-2 text-end tabular-nums font-medium", r.amount >= 0 ? "text-success-700 dark:text-success-400" : "text-gray-900 dark:text-white")}>{r.amount >= 0 ? "+" : "−"}{formatXOF(Math.abs(r.amount))}</td>
                  <td className="py-2 text-end tabular-nums">{formatXOF(r.balance)}</td>
                  <td className="py-2 ps-3 text-theme-xs">{r.cleared === undefined ? "" : r.cleared ? <span className="text-success-700 dark:text-success-400">Débité</span> : <span className="text-warning-700 dark:text-warning-400">En attente</span>}</td>
                </tr>
              ))}
              {v.ledger.length === 0 && <tr><td colSpan={5} className="py-6 text-center text-gray-500">Aucune opération.</td></tr>}
            </tbody>
          </table>
          {v.ledger.length > shown && (
            <div className="py-3 text-center">
              <Button size="sm" variant="outline" onClick={() => setShown(shown + 60)}>Voir plus ({v.ledger.length - shown} opérations plus anciennes)</Button>
            </div>
          )}
        </div>
      </Panel>

      <DepositModal open={modal === "depot"} bankId={bankId} onClose={() => setModal("")} />
      <WithdrawModal open={modal === "retrait"} bankId={bankId} onClose={() => setModal("")} />
      {photo && (
        <AppModal isOpen onClose={() => setPhoto(null)} title="Justificatif" footer={<Button variant="outline" onClick={() => setPhoto(null)}>Fermer</Button>}>
          {/* eslint-disable-next-line @next/next/no-img-element -- photo locale */}
          <img src={photo} alt="Justificatif" className="mx-auto max-h-[70vh] rounded-xl" />
        </AppModal>
      )}
    </div>
  );
}
