"use client";
import { classifyExpenseLegacy, unclassifyExpenseLegacy } from "@/lib/services/legacyService";
import type { Expense } from "@/lib/types";
import { useState } from "react";

import AppModal from "@/components/common/AppModal";
import StatusBadge from "@/components/common/StatusBadge";
import { SelectField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { accountName, userName } from "@/lib/calc";
import { formatDate, formatXOF } from "@/lib/format";
import { addExpenseProof, removeExpenseProof, setExpenseProject } from "@/lib/services/projectsService";
import { setExpenseBudgetLine } from "@/lib/services/budgetsService";
import { LinkAdder, LinkList, PhotoButtons, PhotoStrip, useProofInputs } from "./ProofPicker";

/** Fiche d'une dépense : preuves (photos, liens Drive, fichier) et projet, modifiables après coup. */
export default function ExpenseDetailModal({ id, onClose, onNewProject }: { id: string | null; onClose: () => void; onNewProject: () => void }) {
  const { db, run, can } = useDemo();
  const e = id ? db.expenses.find((x) => x.id === id) : undefined;
  const { busy, err, onFiles } = useProofInputs((photo) => e && run(addExpenseProof, { id: e.id, photo }));
  if (!e) return null;
  const edit = can("finances", "create");
  const projects = (db.projects ?? []).filter((p) => p.status !== "termine" || p.id === e.projectId);
  const photos = e.photos ?? [];
  const links = e.proofLinks ?? [];
  const nothing = !photos.length && !links.length && !e.attachmentDataUrl;
  return (
    <AppModal isOpen onClose={onClose} size="lg" title={`${e.code} — ${e.label}`} description={`${formatDate(e.date)} · ${e.detail ? `${e.category} · ${e.detail}` : e.category} · ${accountName(db, e.accountId)} · saisie par ${userName(db, e.requestedById)}`}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gray-50 px-4 py-3 dark:bg-white/5">
          <p className="text-2xl font-semibold tabular-nums text-gray-900 dark:text-white">{formatXOF(e.amount)}</p>
          <StatusBadge kind="expense" value={e.status} />
        </div>

        <LegacyExpense e={e} />

        <section>
          <h4 className="mb-2 text-sm font-semibold text-gray-800 dark:text-white/90">Budget et projet</h4>
          <div className="mb-2 min-w-60">
            <SelectField label="Ligne de budget" value={e.budgetLineId ?? ""} onChange={(x) => run(setExpenseBudgetLine, { id: e.id, budgetLineId: x || undefined })} options={(db.budgets ?? []).filter((b) => b.status !== "refuse").flatMap((b) => b.lines.map((l) => ({ value: l.id, label: `${b.title} (${b.period}) · ${l.label}` })))} allowEmpty placeholder="Hors budget" disabled={!edit} />
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-60 flex-1">
              <SelectField label="Rattacher à un projet" value={e.projectId ?? ""} onChange={(x) => run(setExpenseProject, { id: e.id, projectId: x || undefined })} options={projects.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }))} allowEmpty placeholder="Aucun projet" disabled={!edit} />
            </div>
            {edit && <Button size="sm" variant="ghost" onClick={onNewProject}>Nouveau projet</Button>}
          </div>
        </section>

        <section className="space-y-3">
          <h4 className="text-sm font-semibold text-gray-800 dark:text-white/90">Preuves</h4>
          {nothing && <p className="rounded-xl bg-warning-50 px-3 py-2 text-theme-sm text-warning-800 dark:bg-warning-500/10 dark:text-warning-300">Aucune preuve : photographiez la facture ou collez le lien Drive.</p>}
          {e.attachmentDataUrl && (
            <p className="text-sm">
              Fichier joint : <a href={e.attachmentDataUrl} download={e.attachmentName} className="text-brand-600 hover:underline dark:text-brand-400">{e.attachmentName ?? "justificatif"}</a>
            </p>
          )}
          <PhotoStrip photos={photos} onRemove={edit ? (i) => run(removeExpenseProof, { id: e.id, proofId: photos[i].id }) : undefined} />
          <LinkList links={links} onRemove={edit ? (i) => run(removeExpenseProof, { id: e.id, proofId: links[i].id }) : undefined} />
          {edit && (
            <div className="space-y-3 rounded-2xl border border-dashed border-gray-300 p-3 dark:border-gray-700">
              <PhotoButtons onFiles={onFiles} busy={busy} disabled={photos.length >= 6} />
              {err && <p className="text-theme-xs text-error-500">{err}</p>}
              <LinkAdder onAdd={(link) => run(addExpenseProof, { id: e.id, link })} />
            </div>
          )}
        </section>
      </div>
    </AppModal>
  );
}

/** v102 : dépense déjà notée dans le cahier avant Cliva : elle sort de la caisse et du résultat, sans être effacée. */
function LegacyExpense({ e }: { e: Expense }) {
  const { run, user } = useDemo();
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(e.date.slice(0, 10));
  const [note, setNote] = useState("");
  if (!["dg", "gerant", "associe", "comptable"].includes(user?.roleId ?? "")) return null;
  if (e.status === "ancien")
    return (
      <div data-testid="expense-legacy" className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-blue-light-200 bg-blue-light-50 px-4 py-2.5 text-theme-sm text-blue-light-800 dark:border-blue-light-500/30 dark:bg-blue-light-500/10 dark:text-blue-light-300">
        <span><strong>Notée dans le cahier avant Cliva</strong>, le {formatDate(e.date)} : hors caisse et hors résultat.{e.legacy?.note ? ` ${e.legacy.note}` : ""}</span>
        <Button size="xs" variant="ghost" onClick={() => run(unclassifyExpenseLegacy, { id: e.id })}>Annuler le classement</Button>
      </div>
    );
  if (e.status !== "approuvee" && e.status !== "en_attente") return null;
  if (!open) return <button type="button" className="text-sm font-medium text-brand-600 hover:underline" onClick={() => setOpen(true)}>Cette dépense est déjà notée dans le cahier, avant Cliva</button>;
  return (
    <div className="space-y-2 rounded-2xl border border-gray-200 p-3 dark:border-gray-700">
      <p className="text-theme-sm text-gray-700 dark:text-gray-300">Elle sort de la caisse de Cliva et du résultat (l&apos;argent est déjà compté dans le cahier), et reste visible dans l&apos;historique.</p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-theme-xs text-gray-600 dark:text-gray-400">Date réelle<input type="date" aria-label="Date réelle de la dépense" value={date} max={new Date().toISOString().slice(0, 10)} onChange={(x) => setDate(x.target.value)} className="mt-1 block h-10 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700" /></label>
        <input aria-label="Note" value={note} onChange={(x) => setNote(x.target.value)} placeholder="Note (facultatif)" className="h-10 min-w-48 flex-1 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700" />
        <Button size="sm" onClick={() => run(classifyExpenseLegacy, { id: e.id, date, note }).ok && setOpen(false)}>Classer avant Cliva</Button>
        <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>Annuler</Button>
      </div>
    </div>
  );
}
