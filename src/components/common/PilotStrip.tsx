"use client";

import AppModal from "@/components/common/AppModal";
import { TextAreaField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useToast } from "@/context/ToastContext";
import { feedbackCode, OPENABLE_PAGES, pilotOf, RATING_LABEL, ZONES, type PilotFeedback, type Rating } from "@/lib/opening";
import { markFeedbackSent, sendPilotFeedback } from "@/lib/services/openingService";
import { postFeedback } from "@/lib/usage";
import { cn } from "@/utils";
import { useTranslations } from "next-intl";
import { useState } from "react";

const keyOf = (id: string) => OPENABLE_PAGES.find((p) => p.id === id)?.key;

/** Bandeau d'une fonction à l'essai : ce qu'il faut vérifier, et l'avis envoyé à l'éditeur. */
export default function PilotStrip({ id }: { id: string }) {
  const { run } = useDemo();
  const toast = useToast();
  const t = useTranslations("sidebar");
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState<Rating | "">("");
  const [text, setText] = useState("");
  const [code, setCode] = useState<string | null>(null);
  const pilot = pilotOf(id);
  if (!pilot) return null;
  const key = keyOf(id), label = key ? t(`items.${key}`) : ZONES.find((z) => z.id === id)?.label ?? id;
  const close = () => { setOpen(false); setRating(""); setText(""); setCode(null); };
  const send = async () => {
    if (!rating) return;
    const r = run(sendPilotFeedback, { entryId: id, label, rating, text });
    if (!r.ok) return;
    const { sentAt: _s, ...f } = r.data as PilotFeedback & { sentAt?: string };
    void _s;
    if (await postFeedback(f)) { run(markFeedbackSent, { ids: [f.id] }, { silent: true }); close(); } else setCode(feedbackCode(f));
  };
  return (
    <div role="status" data-testid="pilot-strip" className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl bg-blue-light-50 px-4 py-2.5 text-theme-sm text-blue-light-800 dark:bg-blue-light-500/10 dark:text-blue-light-200">
      <p className="min-w-0 flex-1"><strong>{label} : à l&apos;essai chez vous.</strong> {pilot.note ?? "Utilisez cette fonction et dites-nous ce qui marche ou non."}</p>
      <Button size="xs" variant="outline" onClick={() => setOpen(true)}>Donner mon avis</Button>
      {open && (
        <AppModal isOpen onClose={close} size="md" title={`Votre avis : ${label}`} footer={code ? <Button size="sm" onClick={close}>Terminé</Button> : <><Button size="sm" variant="outline" onClick={close}>Annuler</Button><Button size="sm" variant="accent" disabled={!rating} onClick={() => void send()}>Envoyer à l&apos;éditeur</Button></>}>
          {code ? (
            <div className="space-y-3 text-theme-sm text-gray-700 dark:text-gray-300">
              <p>Votre avis est enregistré ici. Cette clinique n&apos;est pas reliée au serveur : copiez ce code et envoyez-le à l&apos;éditeur par WhatsApp.</p>
              <textarea readOnly aria-label="Code de l'avis" value={code} rows={5} onFocus={(e) => e.currentTarget.select()} className="w-full rounded-lg border border-gray-300 bg-gray-50 p-2 font-mono text-xs dark:border-gray-700 dark:bg-white/5" />
              <Button size="sm" variant="outline" onClick={() => void navigator.clipboard?.writeText(code).then(() => toast.show("success", "Code copié."), () => toast.show("error", "Copie impossible : sélectionnez le texte."))}>Copier le code</Button>
            </div>
          ) : (
            <div className="space-y-4 text-gray-800 dark:text-gray-200">
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Votre avis">
                {(Object.keys(RATING_LABEL) as Rating[]).map((k) => <button key={k} type="button" role="radio" aria-checked={rating === k} onClick={() => setRating(k)} className={cn("h-11 flex-1 whitespace-nowrap rounded-lg border px-3 text-sm font-medium", rating === k ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/20 dark:text-brand-200" : "border-gray-300 dark:border-gray-700")}>{RATING_LABEL[k]}</button>)}
              </div>
              <TextAreaField label="Dites-nous en quelques mots" value={text} onChange={setText} rows={5} placeholder="Ce que vous vouliez faire, ce qui s'est passé, ce qui manque" />
              <p className="text-theme-xs text-gray-500">N&apos;écrivez pas de nom de client. L&apos;éditeur reçoit votre avis, le nom de la clinique et votre profil, jamais vos dossiers.</p>
            </div>
          )}
        </AppModal>
      )}
    </div>
  );
}
