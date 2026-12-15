"use client";

import AppModal from "@/components/common/AppModal";
import { SelectField, TextField } from "@/components/form/Field";
import DecimalInput from "@/components/form/input/DecimalInput";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { accountBalance } from "@/lib/calc";
import { accountLabel, defaultExpenseAccount, expenseLabels, findExpenseLabel, guessExpenseCategory, spendableAccounts } from "@/lib/expenseLabels";
import { formatXOF } from "@/lib/format";
import { createExpenses } from "@/lib/services/financesService";
import { cn } from "@/utils";
import { useMemo, useRef, useState } from "react";

type Line = { key: number; label: string; category: string; detail?: string; amount: number; touched?: boolean };

const cell = "h-10 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

/**
 * Saisie rapide : plusieurs dépenses d'un coup, libellé + montant, sur la caisse de dépenses par défaut.
 * Un libellé déjà utilisé retrouve sa catégorie et son dernier montant ; Entrée passe à la ligne suivante.
 */
export default function QuickExpenseModal({ isOpen, onClose, accountId: fixedAccount, campaignId }: { isOpen: boolean; onClose: () => void; accountId?: string; campaignId?: string }) {
  const { db, run, user, today, establishment } = useDemo();
  const isDG = user?.roleId === "dg";
  const known = useMemo(() => expenseLabels(db, { isDG }), [db, isDG]);
  const categories = db.settings.expenseCategories.filter((c) => isDG || c !== "Salaires");
  const firstCat = categories.includes("Divers") ? "Divers" : (categories[0] ?? "Divers");
  const accounts = spendableAccounts(db, user);
  const nextKey = useRef(1);
  const blank = (): Line => ({ key: nextKey.current++, label: "", category: firstCat, amount: NaN });
  const [lines, setLines] = useState<Line[]>([]);
  const [accountId, setAccountId] = useState("");
  const [date, setDate] = useState(today);
  const [wasOpen, setWasOpen] = useState(false);
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (isOpen) {
      setLines([blank(), blank(), blank()]);
      setAccountId(fixedAccount ?? defaultExpenseAccount(db, user, establishment?.id));
      setDate(today);
    }
  }
  const labelRefs = useRef(new Map<number, HTMLInputElement>());
  const focusLabel = (key: number) => setTimeout(() => labelRefs.current.get(key)?.focus(), 0);

  const set = (key: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const onLabel = (key: number, label: string) => {
    const k = findExpenseLabel(known, label);
    setLines((ls) =>
      ls.map((l) => {
        if (l.key !== key) return l;
        if (k) return { ...l, label, category: k.category, detail: k.detail, amount: Number.isFinite(l.amount) && l.amount > 0 ? l.amount : k.lastAmount, touched: l.touched };
        // Catégorie devinée d'après les mots du libellé, tant qu'on ne l'a pas choisie à la main.
        const g = l.touched ? undefined : guessExpenseCategory(label, categories, known);
        return { ...l, label, ...(g ? { category: g } : {}) };
      }),
    );
  };
  const addLine = (preset?: { label: string; category: string; detail?: string; lastAmount: number }) => {
    const n = { ...blank(), ...(preset ? { label: preset.label, category: preset.category, detail: preset.detail, amount: preset.lastAmount } : {}) };
    setLines((ls) => {
      // Remplit d'abord une ligne vide existante.
      const empty = ls.find((l) => !l.label.trim() && !(l.amount > 0));
      if (preset && empty) return ls.map((l) => (l === empty ? { ...n, key: l.key } : l));
      return [...ls, n];
    });
    if (!preset) focusLabel(n.key);
  };

  const filled = lines.filter((l) => l.label.trim() || l.amount > 0);
  const total = filled.reduce((t, l) => t + (l.amount > 0 ? l.amount : 0), 0);
  const incomplete = filled.some((l) => !l.label.trim() || !(l.amount > 0));
  const acc = db.accounts.find((a) => a.id === accountId);
  const balance = acc ? accountBalance(db, acc.id) : 0;
  const tooMuch = !!acc && total > balance;
  const save = () => {
    if (run(createExpenses, { accountId, date, campaignId, lines: filled.map(({ label, category, detail, amount }) => ({ label, category, detail, amount })) }).ok) onClose();
  };
  const chips = known.slice(0, 10);

  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      size="xl"
      title={campaignId ? `Dépenses de la campagne ${db.campaigns?.find((x) => x.id === campaignId)?.name ?? ""}` : "Saisie rapide des dépenses"}
      description="Une ligne par dépense : le libellé et le montant suffisent. Un libellé déjà utilisé retrouve sa catégorie et son dernier montant."
      footer={
        <>
          <span className="me-auto text-sm text-gray-600 dark:text-gray-400" data-testid="quick-expense-total">
            {filled.length} dépense{filled.length > 1 ? "s" : ""} · <strong className="text-gray-800 dark:text-white/90">{formatXOF(total)}</strong>
          </span>
          <Button size="sm" variant="outline" onClick={onClose}>Annuler</Button>
          <Button size="sm" onClick={save} disabled={!filled.length || incomplete || !accountId}>
            Enregistrer {filled.length > 1 ? `les ${filled.length} dépenses` : "la dépense"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          {fixedAccount ? (
            <TextField label="Compte" value={acc ? acc.name : ""} onChange={() => undefined} disabled />
          ) : (
            <SelectField label="Payé depuis" value={accountId} onChange={setAccountId} options={accounts.map((a) => ({ value: a.id, label: accountLabel(a) }))} />
          )}
          <TextField label="Date" type="date" value={date} onChange={setDate} />
        </div>
        {acc && (
          <p className={cn("text-theme-xs", tooMuch ? "font-medium text-error-600" : "text-gray-500")}>
            Solde de « {acc.name} » : {formatXOF(balance)}
            {tooMuch ? " — le total dépasse le solde : réapprovisionnez la caisse ou choisissez un autre compte." : ""}
          </p>
        )}

        {chips.length > 0 && (
          <div>
            <p className="mb-1.5 text-theme-xs font-medium text-gray-500">Dépenses habituelles (un clic ajoute la ligne)</p>
            <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible" data-testid="quick-expense-chips">
              {chips.map((c) => (
                <button
                  key={c.label}
                  type="button"
                  onClick={() => addLine(c)}
                  className="shrink-0 whitespace-nowrap rounded-full border border-gray-200 bg-white px-2.5 py-1 text-theme-xs text-gray-700 hover:border-brand-300 hover:bg-brand-25 dark:border-gray-700 dark:bg-white/[0.03] dark:text-gray-300"
                >
                  + {c.label} <span className="text-gray-400">· {c.lastAmount.toLocaleString("fr-FR")} F</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <datalist id="quick-expense-labels">
          {known.map((k) => (
            <option key={k.label} value={k.label} />
          ))}
        </datalist>
        <div className="space-y-2">
          <div className="hidden grid-cols-[1fr_11rem_8rem_2rem] gap-2 px-0.5 text-theme-xs font-medium text-gray-500 sm:grid">
            <span>Libellé</span>
            <span>Catégorie</span>
            <span className="text-end">Montant (F)</span>
            <span />
          </div>
          {lines.map((l, i) => (
            <div key={l.key} className="grid grid-cols-[1fr_8rem_2rem] gap-2 sm:grid-cols-[1fr_11rem_8rem_2rem]" data-testid="quick-expense-line">
              <input
                ref={(el) => {
                  if (el) labelRefs.current.set(l.key, el);
                  else labelRefs.current.delete(l.key);
                }}
                aria-label={`Libellé de la dépense ${i + 1}`}
                list="quick-expense-labels"
                autoComplete="off"
                value={l.label}
                onChange={(e) => onLabel(l.key, e.target.value)}
                placeholder={i === 0 ? "Ex. carburant moto" : ""}
                className={cn(cell, "col-span-3 sm:col-span-1", !l.label.trim() && l.amount > 0 && "border-error-400 dark:border-error-500")}
              />
              <select aria-label={`Catégorie de la dépense ${i + 1}`} value={l.category} onChange={(e) => set(l.key, { category: e.target.value, detail: undefined, touched: true })} className={cell}>
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <DecimalInput
                aria-label={`Montant de la dépense ${i + 1}`}
                min={0}
                step={500}
                value={Number.isFinite(l.amount) ? l.amount : ""}
                onChange={(e) => set(l.key, { amount: e.target.value === "" ? NaN : Number(e.target.value) })}
                onKeyDown={(e) => {
                  if (e.key !== "Enter") return;
                  e.preventDefault();
                  const next = lines[i + 1];
                  if (next) labelRefs.current.get(next.key)?.focus();
                  else addLine();
                }}
                className={cn(cell, "text-end", l.label.trim() && !(l.amount > 0) && "border-error-400 dark:border-error-500")}
              />
              <button type="button" aria-label={`Retirer la ligne ${i + 1}`} onClick={() => setLines((ls) => (ls.length > 1 ? ls.filter((x) => x.key !== l.key) : [blank()]))} className="text-lg text-gray-400 hover:text-error-600">
                ×
              </button>
            </div>
          ))}
          {incomplete && <p className="text-theme-xs font-medium text-error-600">Chaque ligne commencée a besoin d&apos;un libellé et d&apos;un montant (cases en rouge).</p>}
          <button type="button" onClick={() => addLine()} className="text-theme-sm font-medium text-brand-600 hover:underline dark:text-brand-400">
            + Ajouter une ligne
          </button>
          <p className="text-theme-xs text-gray-500">Astuce : tapez le montant puis Entrée pour passer à la ligne suivante. Les photos des reçus s&apos;ajoutent ensuite en ouvrant chaque dépense.</p>
        </div>
      </div>
    </AppModal>
  );
}
