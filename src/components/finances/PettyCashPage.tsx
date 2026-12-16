"use client";

import AppModal from "@/components/common/AppModal";
import EmptyState from "@/components/common/EmptyState";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { FormGrid, NumberField, SelectField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { accountBalance, userName } from "@/lib/calc";
import { formatDate, formatXOF } from "@/lib/format";
import { createExpense } from "@/lib/services/financesService";
import QuickExpenseModal from "./QuickExpenseModal";
import { expenseLabels, findExpenseLabel } from "@/lib/expenseLabels";
import { closePettyCash, pettyAccounts, pettyState, replenishPettyCash, savePettyCash, type PettyInput, type PettyState } from "@/lib/services/treasuryService";
import type { Account } from "@/lib/types";
import { cn } from "@/utils";
import { useMemo, useState } from "react";
import { PhotoButtons, useProofInputs, type DraftPhoto } from "./ProofPicker";

const card = "rounded-3xl border border-gray-200/70 bg-white p-4 shadow-cliva sm:p-5 dark:border-gray-800 dark:bg-white/3";

/** Jauge : solde par rapport au plafond, avec le seuil d'alerte. */
function Gauge({ s }: { s: PettyState }) {
  const pct = (v: number) => `${s.ceiling ? Math.min(100, Math.max(0, (v / s.ceiling) * 100)) : 0}%`;
  return (
    <div>
      <div className="relative h-3 overflow-hidden rounded-full bg-gray-100 dark:bg-white/10" role="meter" aria-valuemin={0} aria-valuemax={s.ceiling} aria-valuenow={s.balance} aria-label="Solde de la caisse par rapport au plafond">
        <div className={cn("absolute inset-y-0 start-0 rounded-full", s.low ? "bg-error-500" : s.balance <= s.alertAt * 2 ? "bg-warning-500" : "bg-success-500")} style={{ width: pct(s.balance) }} />
        {s.alertAt > 0 && <div className="absolute inset-y-0 w-0.5 bg-error-700" style={{ insetInlineStart: pct(s.alertAt) }} title="Seuil d'alerte" />}
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-gray-500">
        <span>0</span>
        <span>Seuil {formatXOF(s.alertAt)}</span>
        <span>Plafond {formatXOF(s.ceiling)}</span>
      </div>
    </div>
  );
}

function ExpenseModal({ acc, onClose }: { acc: Account | null; onClose: () => void }) {
  const { db, run, today } = useDemo();
  const [seen, setSeen] = useState<Account | null>(null);
  const [f, setF] = useState({ label: "", category: "", amount: NaN, date: today });
  const [photos, setPhotos] = useState<DraftPhoto[]>([]);
  const proof = useProofInputs((p) => setPhotos((x) => [...x, p]));
  const known = useMemo(() => expenseLabels(db, { isDG: false }), [db]);
  if (acc !== seen) {
    setSeen(acc);
    setF({ label: "", category: db.settings.expenseCategories[0] ?? "Divers", amount: NaN, date: today });
    setPhotos([]);
  }
  if (!acc) return null;
  const bal = accountBalance(db, acc.id);
  const save = () => {
    if (run(createExpense, { accountId: acc.id, category: f.category, label: f.label, amount: f.amount, date: f.date, photos }).ok) onClose();
  };
  return (
    <AppModal isOpen onClose={onClose} title={`Dépense sur « ${acc.name} »`} description={`Solde disponible : ${formatXOF(bal)}`} footer={<><Button variant="outline" onClick={onClose}>Annuler</Button><Button onClick={save} disabled={!f.label.trim() || !(f.amount > 0)}>Enregistrer la dépense</Button></>}>
      <FormGrid>
        <TextField label="Objet" required value={f.label} suggestions={known.map((k) => k.label)} onChange={(label) => { const k = findExpenseLabel(known, label); setF({ ...f, label, ...(k ? { category: k.category, amount: f.amount > 0 ? f.amount : k.lastAmount } : {}) }); }} placeholder="Ex. carburant visite élevage" className="sm:col-span-2" />
        <SelectField label="Catégorie" value={f.category} onChange={(category) => setF({ ...f, category })} options={db.settings.expenseCategories.map((c) => ({ value: c, label: c }))} />
        <NumberField label="Montant" required value={f.amount} onChange={(amount) => setF({ ...f, amount })} min={0} step={500} suffix="FCFA" />
        <TextField label="Date" type="date" value={f.date} onChange={(date) => setF({ ...f, date })} />
      </FormGrid>
      <div className="mt-4">
        <p className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-400">Reçu ou facture</p>
        <PhotoButtons onFiles={proof.onFiles} busy={proof.busy} />
        {proof.err && <p className="mt-1 text-theme-xs text-error-600">{proof.err}</p>}
        {photos.length > 0 && <p className="mt-1 text-theme-xs text-gray-500">{photos.length} photo(s) jointe(s)</p>}
      </div>
      {f.amount > bal && <p className="mt-3 text-theme-sm text-error-600">Le montant dépasse le solde de la caisse : demandez un réapprovisionnement.</p>}
    </AppModal>
  );
}

function ReplenishModal({ s, onClose }: { s: PettyState | null; onClose: () => void }) {
  const { db, run } = useDemo();
  const [seen, setSeen] = useState<PettyState | null>(null);
  const [f, setF] = useState({ from: "", amount: 0, reference: "" });
  const sources = db.accounts.filter((a) => a.type !== "avance");
  if (s !== seen) {
    setSeen(s);
    if (s) {
      // Par défaut : la caisse de l'établissement si elle suffit, sinon le premier compte assez pourvu.
      const enough = (id?: string) => !!id && accountBalance(db, id) >= s.topUp;
      const local = sources.find((a) => a.type === "caisse" && a.establishmentId === s.acc.establishmentId)?.id;
      const from = enough(local) ? local! : (sources.find((a) => enough(a.id))?.id ?? local ?? sources[0]?.id ?? "");
      setF({ from, amount: s.topUp, reference: "" });
    }
  }
  if (!s) return null;
  const save = () => {
    if (run(replenishPettyCash, { accountId: s.acc.id, fromAccountId: f.from, amount: f.amount, reference: f.reference }).ok) onClose();
  };
  return (
    <AppModal isOpen onClose={onClose} title={`Approvisionner « ${s.acc.name} »`} description={`Solde ${formatXOF(s.balance)} · plafond ${formatXOF(s.ceiling)} : il manque ${formatXOF(s.topUp)} pour revenir au plafond.`} footer={<><Button variant="outline" onClick={onClose}>Annuler</Button><Button onClick={save} disabled={!(f.amount > 0) || !f.from}>Approvisionner</Button></>}>
      <FormGrid>
        <SelectField label="Prélevé sur" value={f.from} onChange={(from) => setF({ ...f, from })} options={sources.map((a) => ({ value: a.id, label: `${a.name} (${formatXOF(accountBalance(db, a.id))})` }))} />
        <NumberField label="Montant" value={f.amount} onChange={(amount) => setF({ ...f, amount })} min={0} max={s.topUp} step={1000} suffix="FCFA" hint={`Au plus ${formatXOF(s.topUp)} (plafond)`} />
        <TextField label="Référence (facultatif)" value={f.reference} onChange={(reference) => setF({ ...f, reference })} placeholder="N° de reçu remis à l'employé" />
      </FormGrid>
    </AppModal>
  );
}

function EditModal({ acc, open, onClose }: { acc?: Account; open: boolean; onClose: () => void }) {
  const { db, run } = useDemo();
  const [seen, setSeen] = useState<string | null>(null);
  const [f, setF] = useState<PettyInput>({ name: "", holderId: "", purpose: "", ceiling: 200000, alertAt: 50000 });
  const key = open ? (acc?.id ?? "new") : null;
  if (key !== seen) {
    setSeen(key);
    if (key) setF(acc ? { id: acc.id, name: acc.name, holderId: acc.holderId ?? "", purpose: acc.purpose ?? "", ceiling: acc.ceiling ?? 0, alertAt: acc.alertAt ?? 0, endsOn: acc.endsOn } : { name: "Caisse de dépenses", holderId: "", purpose: "Dépenses courantes", ceiling: 200000, alertAt: 50000 });
  }
  if (!open) return null;
  const save = () => {
    if (run(savePettyCash, f).ok) onClose();
  };
  return (
    <AppModal isOpen onClose={onClose} title={acc ? `Modifier « ${acc.name} »` : "Nouvelle caisse de dépenses"} description="Argent confié à un employé pour les dépenses courantes, une mission ou un événement." footer={<><Button variant="outline" onClick={onClose}>Annuler</Button><Button onClick={save}>Enregistrer</Button></>}>
      <FormGrid>
        <TextField label="Nom" required value={f.name} onChange={(name) => setF({ ...f, name })} />
        <SelectField label="Tenue par" required value={f.holderId} onChange={(holderId) => setF({ ...f, holderId })} options={db.users.filter((u) => u.active && u.roleId !== "editeur" && u.roleId !== "confrere").map((u) => ({ value: u.id, label: u.name }))} />
        <TextField label="Objet" value={f.purpose ?? ""} onChange={(purpose) => setF({ ...f, purpose })} placeholder="Dépenses courantes, campagne de vaccination…" className="sm:col-span-2" />
        <NumberField label="Plafond d'approvisionnement" value={f.ceiling} onChange={(ceiling) => setF({ ...f, ceiling })} min={0} step={10000} suffix="FCFA" />
        <NumberField label="Me prévenir quand le solde descend à" value={f.alertAt} onChange={(alertAt) => setF({ ...f, alertAt })} min={0} step={5000} suffix="FCFA" />
        <TextField label="Jusqu'au (événement, facultatif)" type="date" value={f.endsOn ?? ""} onChange={(endsOn) => setF({ ...f, endsOn })} />
      </FormGrid>
    </AppModal>
  );
}

function CloseModal({ acc, onClose }: { acc: Account | null; onClose: () => void }) {
  const { db, run } = useDemo();
  const [to, setTo] = useState("");
  if (!acc) return null;
  const bal = accountBalance(db, acc.id);
  const targets = db.accounts.filter((a) => a.type !== "avance");
  const target = to || targets.find((a) => a.type === "caisse")?.id || "";
  return (
    <AppModal isOpen onClose={onClose} title={`Clôturer « ${acc.name} »`} description={bal > 0 ? `${formatXOF(bal)} restent dans la caisse : ils reviennent sur le compte choisi.` : "La caisse est vide."} footer={<><Button variant="outline" onClick={onClose}>Annuler</Button><Button variant="danger" onClick={() => run(closePettyCash, { accountId: acc.id, toAccountId: target }).ok && onClose()}>Clôturer</Button></>}>
      {bal > 0 && <SelectField label="Restituer sur" value={target} onChange={setTo} options={targets.map((a) => ({ value: a.id, label: a.name }))} />}
    </AppModal>
  );
}

/** Caisses de dépenses : toutes (direction) ou seulement celles que je tiens (`mine`). */
export default function PettyCashPage({ mine = false }: { mine?: boolean }) {
  const { db, user } = useDemo();
  const isDg = user?.roleId === "dg";
  const seesAll = !mine && ["dg", "comptable", "accueil"].includes(user?.roleId ?? "");
  const all = seesAll ? pettyAccounts(db, { includeClosed: true }) : pettyAccounts(db, { holderId: user?.id ?? "-" });
  const [spend, setSpend] = useState<Account | null>(null);
  const [quickAcc, setQuickAcc] = useState<string | null>(null);
  const [topUp, setTopUp] = useState<PettyState | null>(null);
  const [edit, setEdit] = useState<{ acc?: Account } | null>(null);
  const [closing, setClosing] = useState<Account | null>(null);
  const states = all.map((a) => pettyState(db, a)).sort((a, b) => Number(!!a.acc.closedAt) - Number(!!b.acc.closedAt) || Number(b.low) - Number(a.low));
  const open = states.filter((s) => !s.acc.closedAt);

  return (
    <div className="space-y-4 md:space-y-6">
      <PageBreadcrumb
        pageTitle={mine ? "Ma caisse de dépenses" : "Caisses de dépenses"}
        subtitle={mine ? "L'argent qui vous est confié : vos dépenses, avec photo du reçu, et le solde restant" : "Argent confié aux employés pour les dépenses, avec plafond et alerte de réapprovisionnement"}
        trail={mine ? [] : [{ label: "Finances", href: "/finances" }]}
        actions={isDg && !mine ? <Button size="sm" onClick={() => setEdit({})}>Nouvelle caisse</Button> : undefined}
      />
      {!mine && open.length > 0 && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            ["Argent confié", formatXOF(open.reduce((t, s) => t + s.balance, 0))],
            ["Plafonds", formatXOF(open.reduce((t, s) => t + s.ceiling, 0))],
            ["À réapprovisionner", String(open.filter((s) => s.low).length)],
            ["Pour tout remettre au plafond", formatXOF(open.reduce((t, s) => t + s.topUp, 0))],
          ].map(([l, v]) => (
            <div key={l} className={card}>
              <p className="text-theme-xs text-gray-500">{l}</p>
              <p className="mt-1 text-xl font-semibold text-gray-900 dark:text-white">{v}</p>
            </div>
          ))}
        </div>
      )}
      {states.length === 0 && <EmptyState title={mine ? "Aucune caisse ne vous est confiée" : "Aucune caisse de dépenses"} description={mine ? "La direction peut vous confier une caisse pour les dépenses courantes ou un événement." : "Créez une caisse, choisissez l'employé qui la tient, un plafond (ex. 200 000 F) et un seuil d'alerte (ex. 50 000 F)."} />}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {states.map((s) => {
          const exp = db.expenses.filter((e) => e.accountId === s.acc.id).slice(0, 6);
          const canSpend = !s.acc.closedAt && (s.acc.holderId === user?.id || isDg);
          return (
            <section key={s.acc.id} className={cn(card, s.acc.closedAt && "opacity-60")}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-base font-semibold text-gray-900 dark:text-white">{s.acc.name}</h2>
                  <p className="text-theme-xs text-gray-500">Tenue par {userName(db, s.acc.holderId)}{s.acc.purpose ? ` · ${s.acc.purpose}` : ""}{s.acc.endsOn ? ` · jusqu'au ${formatDate(s.acc.endsOn)}` : ""}{s.acc.closedAt ? ` · clôturée le ${formatDate(s.acc.closedAt)}` : ""}</p>
                </div>
                {s.low && <span className="rounded-full bg-error-50 px-2.5 py-1 text-theme-xs font-medium text-error-700 dark:bg-error-500/15 dark:text-error-300">À réapprovisionner</span>}
              </div>
              <p className="mt-3 text-3xl font-semibold tabular-nums text-gray-900 dark:text-white">{formatXOF(s.balance)}</p>
              <p className="mb-2 text-theme-xs text-gray-500">Dépensé depuis le dernier approvisionnement{s.lastTopUp ? ` (${formatDate(s.lastTopUp)})` : ""} : {formatXOF(s.spentSinceTopUp)}</p>
              <Gauge s={s} />
              <div className="mt-3 flex flex-wrap gap-2">
                {canSpend && <Button size="sm" onClick={() => setQuickAcc(s.acc.id)}>Saisie rapide</Button>}
                {canSpend && <Button size="sm" variant="outline" onClick={() => setSpend(s.acc)}>Dépense avec reçu</Button>}
                {isDg && !s.acc.closedAt && <Button size="sm" variant="outline" disabled={s.topUp <= 0} onClick={() => setTopUp(s)}>Approvisionner{s.topUp > 0 ? ` (${formatXOF(s.topUp)})` : ""}</Button>}
                {isDg && !s.acc.closedAt && <Button size="sm" variant="ghost" onClick={() => setEdit({ acc: s.acc })}>Modifier</Button>}
                {isDg && !s.acc.closedAt && <Button size="sm" variant="ghost" onClick={() => setClosing(s.acc)}>Clôturer</Button>}
              </div>
              <ul className="mt-3 divide-y divide-gray-100 dark:divide-gray-800">
                {exp.map((e) => (
                  <li key={e.id} className="flex items-baseline justify-between gap-3 py-1.5 text-theme-sm">
                    <span className="min-w-0 truncate text-gray-700 dark:text-gray-300">{formatDate(e.date)} · {e.label}{e.photos?.length ? " 📎" : ""}{e.status === "en_attente" ? " · en attente" : e.status === "rejetee" ? " · rejetée" : ""}</span>
                    <span className="shrink-0 tabular-nums text-gray-900 dark:text-white">−{formatXOF(e.amount)}</span>
                  </li>
                ))}
                {exp.length === 0 && <li className="py-2 text-theme-xs text-gray-500">Aucune dépense pour l&apos;instant.</li>}
              </ul>
            </section>
          );
        })}
      </div>
      <ExpenseModal acc={spend} onClose={() => setSpend(null)} />
      <QuickExpenseModal isOpen={!!quickAcc} onClose={() => setQuickAcc(null)} accountId={quickAcc ?? undefined} />
      <ReplenishModal s={topUp} onClose={() => setTopUp(null)} />
      <EditModal open={!!edit} acc={edit?.acc} onClose={() => setEdit(null)} />
      <CloseModal acc={closing} onClose={() => setClosing(null)} />
    </div>
  );
}
