"use client";

import AppModal from "@/components/common/AppModal";
import { TextAreaField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { docSubject } from "@/lib/docSubject";
import { setDocSubject } from "@/lib/services/invoicesService";
import type { Invoice, Quote } from "@/lib/types";
import { useState } from "react";

/** Champs « intitulé » et « commentaire interne », communs aux devis et aux factures. */
export function SubjectFields({ title, comment, onTitle, onComment, placeholder }: { title: string; comment: string; onTitle: (x: string) => void; onComment: (x: string) => void; placeholder?: string }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <TextField label="Intitulé (imprimé)" value={title} onChange={onTitle} placeholder={placeholder || "Ex. : vaccins avant le voyage en France"} />
      <TextAreaField label="Commentaire interne (non imprimé)" rows={2} value={comment} onChange={onComment} placeholder="Ex. : le client part en juin, il compare les prix" />
    </div>
  );
}

/** Intitulé et commentaire en haut d'un devis ou d'une facture, modifiables à tout moment. */
export default function DocSubject({ kind, doc, canEdit }: { kind: "devis" | "facture"; doc: Quote | Invoice; canEdit: boolean }) {
  const { db, run } = useDemo();
  const [v, setV] = useState<{ title: string; comment: string } | null>(null);
  const s = docSubject(db, doc);
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 print:hidden" data-testid="doc-subject">
      <div className="min-w-0 flex-1 basis-60">
        <p className={s.written ? "text-base font-semibold text-gray-900 dark:text-white" : "text-base text-gray-600 dark:text-gray-400"}>{s.text || "Sans intitulé"}</p>
        {doc.comment && <p className="mt-0.5 whitespace-pre-line text-sm text-gray-600 dark:text-gray-400">{doc.comment}</p>}
      </div>
      {canEdit && <Button size="sm" variant="outline" onClick={() => setV({ title: doc.title ?? "", comment: doc.comment ?? "" })}>{doc.title || doc.comment ? "Modifier l'intitulé" : "Ajouter un intitulé"}</Button>}
      {v && (
        <AppModal isOpen onClose={() => setV(null)} title={`Intitulé de ${doc.code}`} description="Pourquoi ce document a été fait. Les montants ne changent pas."
          footer={<><Button size="sm" variant="outline" onClick={() => setV(null)}>Annuler</Button><Button size="sm" onClick={() => { if (run(setDocSubject, { kind, id: doc.id, ...v }).ok) setV(null); }}>Enregistrer</Button></>}>
          <SubjectFields title={v.title} comment={v.comment} onTitle={(title) => setV({ ...v, title })} onComment={(comment) => setV({ ...v, comment })} placeholder={s.written ? undefined : s.text} />
        </AppModal>
      )}
    </div>
  );
}
