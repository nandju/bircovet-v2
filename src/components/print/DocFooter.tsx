"use client";

/** Pied commun des documents imprimés et PDF : mention de la clinique, identifiants légaux, paiement, horaires, réseaux. */
import { useDemo } from "@/context/DemoStoreContext";
import { legalLine } from "@/lib/docIdentity";
import FollowUs from "./FollowUs";

export default function DocFooter({ payment = false, className = "" }: { payment?: boolean; className?: string }) {
  const { db } = useDemo();
  const t = db.settings.docTemplate ?? {};
  const legal = legalLine(db.settings);
  return (
    <div className={`mt-4 space-y-1 text-center text-[10px] text-gray-600 ${className}`} data-testid="doc-footer">
      {payment && t.paymentInfo?.trim() && <p className="rounded-md bg-gray-50 px-2 py-1 text-[10.5px] text-gray-800"><strong>Paiement :</strong> {t.paymentInfo.trim()}</p>}
      <FollowUs className="!mt-2" />
      {t.hours?.trim() && <p>{t.hours.trim()}</p>}
      {legal && <p>{(db.settings.legalName || db.settings.clinicName)}{legal ? ` · ${legal}` : ""}</p>}
      {db.settings.documentFooter?.trim() && <p className="text-gray-500">{db.settings.documentFooter.trim()}</p>}
    </div>
  );
}
