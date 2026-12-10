"use client";

import AppModal from "@/components/common/AppModal";
import Button from "@/components/ui/button/Button";
import { cn } from "@/utils";
import { useState } from "react";

const QUICK = ["Créé par erreur", "Enregistré en double", "Erreur de saisie", "Plus utilisé"];

/** Demande le motif avant une suppression ; le motif est gardé dans le journal et la corbeille. */
export default function DeleteWithReason({ isOpen, title, children, confirmLabel = "Supprimer", onConfirm, onClose }: { isOpen: boolean; title: string; children?: React.ReactNode; confirmLabel?: string; onConfirm: (reason: string) => boolean; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const close = () => {
    setReason("");
    onClose();
  };
  if (!isOpen) return null;
  return (
    <AppModal
      isOpen
      onClose={close}
      title={title}
      description="Le motif, votre nom et votre fonction sont enregistrés. L'élément reste visible dans Administration → Corbeille et suppressions."
      footer={
        <>
          <Button size="sm" variant="outline" onClick={close}>Annuler</Button>
          <Button size="sm" variant="danger" disabled={reason.trim().length < 3} onClick={() => onConfirm(reason.trim()) && close()}>{confirmLabel}</Button>
        </>
      }
    >
      <div className="space-y-3">
        {children}
        <div className="flex flex-wrap gap-1.5">
          {QUICK.map((q) => (
            <button key={q} type="button" onClick={() => setReason(q)} className={cn("rounded-full border px-2.5 py-1 text-theme-xs", reason === q ? "border-error-400 bg-error-50 text-error-700 dark:bg-error-500/10 dark:text-error-300" : "border-gray-200 text-gray-600 dark:border-gray-700 dark:text-gray-300")}>{q}</button>
          ))}
        </div>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">Motif <span className="text-error-500">*</span></span>
          <textarea className="min-h-20 w-full rounded-lg border border-gray-300 bg-transparent px-3 py-2 text-sm dark:border-gray-700 dark:text-white/90" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Pourquoi supprimer ?" />
        </label>
      </div>
    </AppModal>
  );
}
