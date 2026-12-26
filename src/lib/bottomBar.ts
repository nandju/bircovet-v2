import type { RoleId } from "./types";

export type BottomPath = "/" | "/agenda" | "/consultations" | "/patients" | "/clients" | "/stock/vente" | "/stock" | "/exploitations" | "/missions" | "/facturation" | "/finances/depenses" | "/rapports" | "/documents";

/** Ordre de repli : on complète avec le premier écran que le profil peut ouvrir. */
const FALLBACK: BottomPath[] = ["/", "/agenda", "/clients", "/stock/vente", "/consultations", "/patients", "/facturation", "/finances/depenses", "/stock", "/exploitations", "/missions", "/rapports", "/documents"];
const BY_ROLE: Partial<Record<string, BottomPath[]>> = {
  dg: ["/", "/agenda", "/consultations", "/stock/vente"],
  vet: ["/", "/agenda", "/consultations", "/patients"],
  vet_consultant: ["/", "/agenda", "/consultations", "/patients"],
  accueil: ["/", "/agenda", "/clients", "/stock/vente"],
  assistant: ["/", "/agenda", "/patients", "/stock/vente"],
  comptabilite: ["/", "/facturation", "/finances/depenses", "/rapports"],
  assistant_comptable: ["/", "/facturation", "/finances/depenses", "/rapports"],
  comptable: ["/", "/facturation", "/finances/depenses", "/rapports"],
  consultant_technicien: ["/", "/exploitations", "/missions", "/clients"],
};

/** Au plus 4 écrans, tous ouvrables par ce profil (droits, pages masquées, abonnement). */
export function bottomPaths(role: RoleId | undefined, allowed: (path: BottomPath) => boolean, max = 4): BottomPath[] {
  return [...new Set([...((role && BY_ROLE[role]) ?? []), ...FALLBACK])].filter(allowed).slice(0, max);
}
