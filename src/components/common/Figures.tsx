"use client";

import { useDemo } from "@/context/DemoStoreContext";
import { formatXOF } from "@/lib/format";
import type { ModuleId } from "@/lib/permissions";
import type { Invoice } from "@/lib/types";
import { useCallback } from "react";

/** Montant masqué pour un rôle sans le droit « Chiffres ». */
export const HIDDEN_AMOUNT = "•••";

/** La personne connectée voit-elle les chiffres de ce module (coûts, marges, ventes, soldes) ? */
export function useFigures(module: ModuleId): boolean {
  const { can } = useDemo();
  return can(module, "figures");
}

/** Formateur de montant : en clair avec le droit « Chiffres », masqué sinon. */
export function useMoney(module: ModuleId): (n: number) => string {
  const ok = useFigures(module);
  return useCallback((n: number) => (ok ? formatXOF(n) : HIDDEN_AMOUNT), [ok]);
}

/** Bandeau discret : les chiffres sont masqués pour ce rôle. */
export function FiguresHiddenNote({ what = "Les chiffres" }: { what?: string }) {
  return (
    <p className="rounded-xl bg-gray-50 px-3 py-2 text-theme-xs text-gray-500 dark:bg-white/5 dark:text-gray-400">
      {what} ne sont pas affichés pour votre rôle. Vous pouvez travailler normalement ; le DG accorde ce droit dans Rôles et autorisations (colonne « Chiffres »).
    </p>
  );
}

/** Document fait par la personne : auteur, ou vendeur d'une vente au comptoir. */
export const ownInvoice = (i: Pick<Invoice, "authorId" | "saleInfo">, userId?: string) => !!userId && (i.authorId === userId || i.saleInfo?.sellerId === userId);
