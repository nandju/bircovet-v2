"use client";

/** Pied commun des documents imprimés et PDF : identité et contacts de la clinique, paiement, horaires, réseaux, mention Cliva selon l'abonnement. */
import { useDemo } from "@/context/DemoStoreContext";
import { clinicContacts } from "@/lib/clinicContacts";
import { legalLine, websiteOf } from "@/lib/docIdentity";
import { footerText } from "@/lib/docText";
import { clivaMention, MENTION_TEXT } from "@/lib/docMention";
import FollowUs from "./FollowUs";

export default function DocFooter({ payment = false, className = "" }: { payment?: boolean; className?: string }) {
  const { db, establishment, today } = useDemo();
  const s = db.settings;
  const t = s.docTemplate ?? {};
  const legal = legalLine(s);
  const cc = clinicContacts(db, establishment);
  return (
    <div className={`mt-4 space-y-1 break-inside-avoid text-center text-[10px] text-gray-600 ${className}`} data-testid="doc-footer">
      {payment && t.paymentInfo?.trim() && <p className="rounded-md bg-gray-50 px-2 py-1 text-[10.5px] text-gray-800"><strong>Paiement :</strong> {t.paymentInfo.trim()}</p>}
      <FollowUs className="!mt-2" />
      {t.hours?.trim() && <p>{t.hours.trim()}</p>}
      <p>{[s.legalName || s.clinicName, cc.address, cc.phone, cc.email, websiteOf(s)].filter(Boolean).join(" · ")}</p>
      {legal && <p>{legal}</p>}
      {footerText(s) && <p className="text-gray-500">{footerText(s)}</p>}
      {clivaMention(s, today).show && <p className="text-[9px] text-gray-500" data-testid="cliva-mention">{MENTION_TEXT}</p>}
    </div>
  );
}
