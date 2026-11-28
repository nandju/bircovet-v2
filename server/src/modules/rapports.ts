/**
 * Module Rapports (exemple de module non vital, en lecture seule) :
 * s'il plante, les ventes et le stock continuent ; il est coupé automatiquement s'il enchaîne les erreurs.
 */
import type { ModuleDef } from "../core/module.ts";
import type { FacturationApi } from "./facturation.ts";

export const rapportsModule: ModuleDef = {
  id: "rapports",
  label: "Rapports",
  autoTrip: { errors: 5, windowMs: 60_000 },
  routes(r) {
    r.get("/ventes-du-jour", async ({ query }, t) => {
      t.requireRole("dg", "comptable", "accueil");
      const day = query.jour ?? t.ctx.now.toISOString().slice(0, 10);
      return { jour: day, ...(await t.use<FacturationApi>("facturation").daySummary(t.sql, day)) };
    });
  },
};
