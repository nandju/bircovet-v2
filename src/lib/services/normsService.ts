/** Normes des constantes par espèce, ajustables par la clinique (DG et vétérinaires). */
import { RESPONSIBLE_VET_ROLES, roleIn } from "../permissions";
import type { VitalNorm } from "../vitals";
import { audit, fail, produce, type Service } from "./core";

export const saveVitalNorm: Service<{ species: string; norm: VitalNorm | null }> = (db, ctx, { species, norm }) =>
  produce(db, (d) => {
    if (!roleIn(ctx.user.roleId, RESPONSIBLE_VET_ROLES)) fail("Réservé au DG et aux vétérinaires.");
    const sp = species.trim();
    if (!sp) fail("Espèce requise.");
    const all = { ...(d.settings.vitalNorms ?? {}) };
    if (!norm) {
      delete all[sp];
    } else {
      const vals = [norm.tMin, norm.tMax, norm.hrMin, norm.hrMax, norm.rrMin, norm.rrMax];
      if (vals.some((x) => !Number.isFinite(x) || x <= 0)) fail("Toutes les valeurs doivent être renseignées.");
      if (norm.tMin >= norm.tMax || norm.hrMin >= norm.hrMax || norm.rrMin >= norm.rrMax) fail("Le minimum doit être inférieur au maximum.");
      if (norm.tMin < 30 || norm.tMax > 45) fail("Température hors des valeurs possibles.");
      all[sp] = { ...norm };
    }
    d.settings.vitalNorms = all;
    audit(d, ctx, { module: "Consultations", action: norm ? "Norme des constantes ajustée" : "Norme des constantes rétablie", target: sp });
    return { message: norm ? `Normes ${sp.toLowerCase()} enregistrées.` : `Normes ${sp.toLowerCase()} rétablies.` };
  });

export type PresetKind = "motif" | "constat" | "discussion";

/** Ajoute ou retire une phrase préenregistrée de la saisie rapide. */
export const saveQuickPreset: Service<{ kind: PresetKind; text: string; remove?: boolean }> = (db, ctx, { kind, text, remove }) =>
  produce(db, (d) => {
    const t = text.trim();
    if (!t) fail("Texte requis.");
    if (t.length > 80) fail("80 caractères au plus.");
    const all = { ...(d.settings.quickPresets ?? {}) };
    const list = all[kind] ?? [];
    all[kind] = remove ? list.filter((x) => x !== t) : list.includes(t) ? list : [...list, t];
    d.settings.quickPresets = all;
    audit(d, ctx, { module: "Consultations", action: remove ? "Phrase rapide retirée" : "Phrase rapide ajoutée", target: t });
    return { message: remove ? "Phrase retirée." : "Phrase ajoutée." };
  });
