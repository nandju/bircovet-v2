/**
 * Module FNE (facture normalisée électronique) : transmission des factures à l'administration fiscale.
 * Exemple d'intégration extérieure isolée :
 * - appelée seulement par la file d'envois différés, jamais pendant la vente ;
 * - protégée par un disjoncteur (après 3 échecs, on attend avant de réessayer) ;
 * - réessais espacés automatiquement ; après 8 échecs, l'envoi passe « en échec » et un incident est noté.
 * Le client réel (API de la DGI) se branche à la place du simulateur, sans rien changer d'autre.
 */
import type { ModuleDef } from "../core/module.ts";
import type { FacturationApi } from "./facturation.ts";

export interface FneClient {
  submit(invoice: { code: string; total: number; lines: { label: string; qty: number; unit_price: number }[] }): Promise<{ number: string }>;
}

/** Simulateur (développement, démonstration). */
export const simulatedFne: FneClient = {
  async submit(inv) {
    return { number: `FNE-SIM-${inv.code}` };
  },
};

let client: FneClient = simulatedFne;
/** Branche le client FNE (réel en production, simulé ou défaillant en test). */
export const setFneClient = (c: FneClient) => {
  client = c;
};

export const fneModule: ModuleDef = {
  id: "fne",
  label: "Transmission FNE",
  jobs: {
    async "fne.transmettre"(payload, jc) {
      const { invoiceId } = payload as { invoiceId: string };
      const fact = jc.use<FacturationApi>("facturation");
      const inv = await jc.tx((sql) => fact.forFne(sql, invoiceId));
      if (!inv) return; // facture supprimée entre-temps : rien à transmettre
      const res = await jc.breaker("fne").call(() => client.submit(inv));
      await jc.tx((sql) => fact.markFne(sql, invoiceId, { ok: true, number: res.number }));
    },
  },
};

/** Notifications à la direction (exemple d'envoi différé simple). */
export const notificationsModule: ModuleDef = {
  id: "notifications",
  label: "Notifications",
  autoTrip: { errors: 10, windowMs: 60_000 },
  jobs: {
    async "notifications.dg"() {
      // En production : SMS / e-mail / Telegram via leur propre disjoncteur.
    },
  },
};
