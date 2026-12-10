import { clientName, invoiceBalance } from "../calc";
import { canWith, type ModuleId } from "../permissions";
import type { DemoDB, RoleId, SubRole } from "../types";
import { ASSISTANT_ACTIONS, type AssistantAction } from "./actions";

/**
 * Contexte de navigation de Mini Marc en mode API, construit CÔTÉ SERVEUR.
 *
 * - Entrée : l'état déjà filtré par redactForRole(état, utilisateur) — un
 *   rôle sans accès aux salaires ne peut donc jamais en obtenir via l'IA,
 *   puisqu'ils ne figurent tout simplement pas dans les données lues ici.
 * - Sortie : le catalogue d'actions = les écrans du catalogue statique
 *   (déjà filtrés par les droits du rôle dans la matrice enregistrée) +
 *   une entrée par FICHE ouvrable (patients, clients, factures en cours
 *   de paiement, produits), uniquement pour les modules lisibles par le
 *   rôle. Le modèle renvoie une CLÉ ; le serveur la revalide avant de
 *   l'afficher — jamais d'URL générée par l'IA.
 * - Sobriété : seuls nom/espèce/code — le minimum pour reconnaître la
 *   fiche demandée (« ouvre la fiche de Rex »). Aucune donnée clinique,
 *   financière ou de contact n'entre dans le contexte.
 */

export interface AssistantCatalogEntry extends AssistantAction {
  hint: string;
}

type Perms = Parameters<typeof canWith>[0];

const MAX_PATIENTS = 60;
const MAX_CLIENTS = 60;
const MAX_PRODUCTS = 60;
const MAX_INVOICES = 40;

/** Catalogue complet envoyé au modèle : écrans + fiches, filtrés par les droits réels du rôle. */
export function buildAssistantCatalog(perms: Perms, roleId: RoleId | undefined, redacted: DemoDB): AssistantCatalogEntry[] {
  const subs = redacted.settings?.subRoles;
  const entries: AssistantCatalogEntry[] = ASSISTANT_ACTIONS.filter((a) => canWith(perms, roleId, a.module, "read", subs));

  if (canWith(perms, roleId, "patients", "read", subs)) {
    for (const p of redacted.patients.slice(0, MAX_PATIENTS)) {
      entries.push({ key: `patient.${p.id}`, label: `Fiche de ${p.name}`, hint: `patient ${p.species}, code ${p.code}`, path: `/patients/${p.id}`, module: "patients" });
    }
  }
  if (canWith(perms, roleId, "clients", "read", subs)) {
    for (const c of redacted.clients.filter((c) => !c.isWalkIn).slice(0, MAX_CLIENTS)) {
      entries.push({ key: `client.${c.id}`, label: `Client ${c.name}`, hint: `client ${c.code}`, path: `/clients/${c.id}`, module: "clients" });
    }
  }
  if (canWith(perms, roleId, "facturation", "read", subs)) {
    const unpaid = redacted.invoices.filter((i) => i.kind === "facture" && !["payee", "annulee", "brouillon"].includes(i.status) && invoiceBalance(redacted, i) > 0);
    for (const i of unpaid.slice(0, MAX_INVOICES)) {
      entries.push({ key: `invoice.${i.id}`, label: `Facture ${i.code} — ${clientName(redacted, i.clientId)}`, hint: `facture impayée, statut ${i.status}`, path: `/facturation/factures/${i.id}`, module: "facturation" });
    }
  }
  if (canWith(perms, roleId, "stock", "read", subs)) {
    for (const p of redacted.products.slice(0, MAX_PRODUCTS)) {
      entries.push({ key: `product.${p.id}`, label: `Produit ${p.name}`, hint: `article ${p.code}`, path: `/stock/articles/${p.id}`, module: "stock" });
    }
  }
  return entries;
}

/** Revalide une clé renvoyée par le modèle : catalogue ET permission (matrice enregistrée). */
export function resolveAssistantAction(key: string | null | undefined, catalog: AssistantCatalogEntry[], perms: Perms, roleId: RoleId | undefined, subRoles?: readonly SubRole[]): AssistantCatalogEntry | null {
  if (!key) return null;
  const action = catalog.find((a) => a.key === key);
  if (!action || !canWith(perms, roleId, action.module as ModuleId, "read", subRoles)) return null;
  return action;
}
