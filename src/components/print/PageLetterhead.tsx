"use client";

import type { ReactNode } from "react";
import DocFooter from "./DocFooter";
import PageMarks from "./PageMarks";
import { PrintHeader } from "./PrintSheet";

/** Écran imprimé tel quel (rapports, commande, consultation) : en-tête et pied de la clinique, visibles sur le papier seulement. */
export function PageLetterhead({ title, sub, forClient }: { title: string; sub?: ReactNode; forClient?: boolean }) {
  return (
    <div className="mb-4 hidden text-[12px] text-gray-900 print:block" data-testid="page-letterhead">
      <PageMarks title={title} />
      <PrintHeader title={title} sub={sub} forClient={forClient} />
    </div>
  );
}
export const PageFoot = () => <div className="hidden print:block"><DocFooter /></div>;
