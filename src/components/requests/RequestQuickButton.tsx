"use client";

/** v105 : bouton d'en-tête « Appel » : noter un appel ou une demande depuis n'importe quelle page. */
import { useDemo } from "@/context/DemoStoreContext";
import { useRouter } from "@/i18n/navigation";
import { requestsForMe } from "@/lib/services/requestsService";
import { useState } from "react";
import RequestForm from "./RequestForm";
import BodyPortal from "@/components/common/BodyPortal";

export default function RequestQuickButton() {
  const { db, user } = useDemo();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  if (!user) return null;
  const waiting = requestsForMe(db.clientRequests, user.id).length;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} data-testid="request-quick" title="Noter un appel ou une demande" aria-label="Noter un appel ou une demande" className="relative flex h-10 items-center gap-1.5 rounded-full border border-gray-200 bg-white px-3 text-sm font-medium text-gray-700 hover:border-brand-300 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-300">
        <span aria-hidden>📞</span><span className="hidden lg:inline">Appel</span>
        {waiting > 0 && <span className="absolute -end-1 -top-1 inline-flex min-w-5 items-center justify-center rounded-full bg-error-500 px-1 text-[10px] leading-5 font-semibold text-white">{waiting}</span>}
      </button>
      {open && <BodyPortal><RequestForm isOpen={open} onClose={() => setOpen(false)} onCreated={(id) => router.push(`/demandes?id=${id}`)} /></BodyPortal>}
    </>
  );
}
