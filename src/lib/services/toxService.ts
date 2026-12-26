/** v118 : validation des posologies d'antidotes par un vétérinaire de la clinique. */
import { TOX, TOX_DRUGS, toxHash, type ToxDomain } from "../tox";
import type { ToxValidation } from "../types";
import { CLINICAL_VALIDATORS } from "../permissions";
import { audit, fail, produce, requireRole, type Service } from "./core";


export const validateTox: Service<{ domain?: ToxDomain; hash: string; doses: ToxValidation["doses"]; conc: Record<string, number> }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, CLINICAL_VALIDATORS, "validation des posologies par un vétérinaire habilité");
    const domain = input.domain ?? "compagnie";
    if (input.hash !== toxHash(domain)) fail("Le contenu a changé : relisez-le avant de valider.");
    const doses: ToxValidation["doses"] = {};
    for (const x of TOX[domain].doses) {
      const e = input.doses[x.id];
      if (!e) continue;
      if (e.off) { doses[x.id] = { off: true }; continue; }
      const min = e.min ?? x.min, max = e.max ?? x.max, name = TOX_DRUGS[x.drug]!.name;
      if (!(min > 0) || !(max >= min)) fail(`${name} : fourchette de dose invalide.`);
      if (max > x.max * 10 || min < x.min / 10) fail(`${name} : dose dix fois hors de la référence, vérifiez l'unité.`);
      if (min !== x.min || max !== x.max) doses[x.id] = { min, max };
    }
    const conc: Record<string, number> = {};
    for (const [k, v] of Object.entries(input.conc)) if (TOX_DRUGS[k]?.concUnit) {
      if (!(v > 0)) fail(`${TOX_DRUGS[k]!.name} : concentration invalide.`);
      conc[k] = v;
    }
    const done: ToxValidation = { hash: input.hash, byId: ctx.user.id, at: ctx.now, doses, conc };
    if (domain === "elevage") d.toxFarmValidation = done;
    else d.toxValidation = done;
    audit(d, ctx, { module: "Intoxications", action: "Posologies validées", target: domain === "elevage" ? "Antidotes, élevage" : "Antidotes, chien et chat" });
    return { message: "Posologies validées : elles sont maintenant affichées à l'équipe." };
  });

export const withdrawTox: Service<{ domain?: ToxDomain }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, CLINICAL_VALIDATORS, "validation des posologies par un vétérinaire habilité");
    if (input.domain === "elevage") d.toxFarmValidation = undefined;
    else d.toxValidation = undefined;
    audit(d, ctx, { module: "Intoxications", action: "Validation retirée", target: input.domain === "elevage" ? "Antidotes, élevage" : "Antidotes, chien et chat" });
    return { message: "Validation retirée : les posologies ne sont plus affichées." };
  });
