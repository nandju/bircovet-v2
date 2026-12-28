/**
 * Index des molécules : validation vétérinaire, fiches créées par la clinique,
 * composition des produits et journal des calculs de dose.
 */
import { uid } from "../format";
import { purposeLabel } from "../pharma/purpose";
import { pharmaOf, referenceDraft } from "../pharma/state";
import type { CalcLogEntry, DemoDB, DosePurpose, DraftMolecule, MoleculeStatus, PharmaState } from "../types";
import { audit, fail, must, produce, type Service } from "./core";

function ensure(d: DemoDB): PharmaState {
  if (!d.pharma) d.pharma = structuredClone(pharmaOf(d));
  return d.pharma;
}

const LABEL: Record<MoleculeStatus, string> = { brouillon: "brouillon", a_valider: "à valider", valide: "validée", retire: "retirée" };

export const setMoleculeStatus: Service<{ id: string; name: string; status: MoleculeStatus; note?: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    const ph = ensure(d);
    if ((input.status === "valide" || input.status === "retire") && ctx.user.roleId !== "dg" && !ph.referentIds.includes(ctx.user.id)) fail("Seul un vétérinaire référent peut valider ou retirer une fiche molécule.");
    const prev = ph.states[input.id];
    const st = prev ?? { status: "a_valider" as MoleculeStatus, version: 1, history: [] };
    st.status = input.status;
    if (input.status === "valide") {
      st.validatedById = ctx.user.id;
      st.validatedAt = ctx.now;
    }
    st.history.unshift({ date: ctx.now, userId: ctx.user.id, action: `Statut : ${LABEL[input.status]}`, note: input.note });
    ph.states[input.id] = st;
    audit(d, ctx, { module: "Pharmacie", action: `Molécule ${LABEL[input.status]}`, target: input.name, reason: input.note });
    return { message: `Fiche ${input.name} : ${LABEL[input.status]}.` };
  });

export const setReferent: Service<{ userId: string; on: boolean }> = (db, ctx, input) =>
  produce(db, (d) => {
    if (ctx.user.roleId !== "dg") fail("Seul le DG désigne les vétérinaires référents.");
    const ph = ensure(d);
    ph.referentIds = input.on ? Array.from(new Set([...ph.referentIds, input.userId])) : ph.referentIds.filter((x) => x !== input.userId);
    return { message: "Vétérinaires référents mis à jour." };
  });

export type DraftInput = Omit<DraftMolecule, "id" | "createdById" | "createdAt">;

function validateDraft(x: DraftInput) {
  if (!x.name.trim()) fail("Nom de la molécule (DCI) requis.");
  for (const p of x.posologies) {
    if (!p.species) fail("Chaque posologie doit indiquer une espèce.");
    if (!(p.max > 0) || p.min < 0 || p.min > p.max) fail(`Fourchette invalide pour ${p.species} : minimum ≤ maximum, valeurs positives.`);
    if (!p.unit) fail("Unité de dose requise.");
  }
}

/** Crée ou modifie une fiche locale. Toute modification la repasse « à valider » (nouvelle version). */
export const saveDraftMolecule: Service<DraftInput & { id?: string }, string> = (db, ctx, input) =>
  produce(db, (d) => {
    validateDraft(input);
    const ph = ensure(d);
    const clean = { ...input, name: input.name.trim(), posologies: input.posologies.map((p) => ({ ...p, id: p.id || uid("pos") })) };
    if (input.id) {
      if (!input.id.startsWith("loc-")) {
        if (ctx.user.roleId !== "dg") fail("Modification du référentiel réservée au DG.");
        if (!ph.drafts.some(x => x.id === input.id)) {
          const base = must(referenceDraft(input.id), "Fiche introuvable.");
          ph.drafts.push({ ...base, createdById: ctx.user.id, createdAt: ctx.now });
        }
      }
      const ex = must(ph.drafts.find((x) => x.id === input.id), "Fiche introuvable.");
      Object.assign(ex, clean, { id: ex.id });
      const st = ph.states[ex.id] ?? { status: "brouillon" as MoleculeStatus, version: 1, history: [] };
      st.version += 1;
      if (st.status === "valide" || !input.id.startsWith("loc-")) st.status = "a_valider";
      st.history.unshift({ date: ctx.now, userId: ctx.user.id, action: `Version ${st.version} enregistrée` });
      ph.states[ex.id] = st;
      return { message: "Fiche modifiée : elle repasse « à valider ».", data: ex.id };
    }
    const id = `loc-${uid("mol")}`;
    ph.drafts.push({ ...clean, id, createdById: ctx.user.id, createdAt: ctx.now });
    ph.states[id] = { status: "brouillon", version: 1, history: [{ date: ctx.now, userId: ctx.user.id, action: "Fiche créée (brouillon)" }] };
    audit(d, ctx, { module: "Pharmacie", action: "Nouvelle fiche molécule", target: clean.name });
    return { message: "Fiche créée en brouillon.", data: id };
  });

export const logCalculation: Service<Omit<CalcLogEntry, "id" | "date" | "userId">> = (db, ctx, input) =>
  produce(db, (d) => {
    const ph = ensure(d);
    ph.calcLog.unshift({ ...input, id: uid("calc"), date: ctx.now, userId: ctx.user.id });
    if (ph.calcLog.length > 300) ph.calcLog.length = 300;
    return { message: "Calcul enregistré dans le journal." };
  });

/** v131 : classer des posologies (préventif, curatif). Réservé aux vétérinaires référents, comme la validation des fiches. */
export const setPosologyPurpose: Service<{ name: string; items: { id: string; sig: string }[]; purpose?: DosePurpose }> = (db, ctx, input) =>
  produce(db, (d) => {
    const ph = ensure(d);
    if (ctx.user.roleId !== "dg" && !ph.referentIds.includes(ctx.user.id)) fail("Seul un vétérinaire référent peut classer une posologie.");
    if (!input.items.length) fail("Aucune posologie choisie.");
    ph.purposes ??= {};
    for (const x of input.items) {
      if (input.purpose) ph.purposes[x.id] = { purpose: input.purpose, sig: x.sig, byId: ctx.user.id, at: ctx.now };
      else delete ph.purposes[x.id];
    }
    const what = purposeLabel(input.purpose);
    audit(d, ctx, { module: "Pharmacie", action: "Usage de posologie", target: input.name, newValue: `${input.items.length} posologie(s) : ${what || "classement retiré"}` });
    return { message: what ? `${input.name} : ${input.items.length > 1 ? `${input.items.length} posologies classées` : "posologie classée"} « ${what} ».` : `${input.name} : classement retiré.` };
  });
