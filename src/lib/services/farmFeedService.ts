/** Alimentation du bétail : matières premières de la clinique, rations et formules conseillées aux éleveurs. */
import { FEED_DEFAULTS } from "../farmFeed";
import { REFERENCE_FEEDS } from "../feedTables";
import { uid } from "../format";
import type { FarmRation, FeedIngredient } from "../types";
import { audit, fail, must, produce, type Service } from "./core";

export type FeedIngredientInput = Omit<FeedIngredient, "id" | "active" | "updatedAt" | "example"> & { id?: string };

const NUM_FIELDS = ["uf", "mad", "pb", "cb", "ca", "p", "emVol", "emPorc", "edLapin", "fat", "lys", "met", "price", "maxVol", "maxPorc"] as const;

function cleanIngredient(input: FeedIngredientInput): FeedIngredientInput {
  const name = input.name.trim();
  if (!name) fail("Donnez le nom de la matière première.");
  if (!(input.dm > 0 && input.dm <= 100)) fail("Matière sèche : un pourcentage entre 1 et 100.");
  const out: FeedIngredientInput = { ...input, name, note: input.note?.trim() || undefined };
  for (const k of NUM_FIELDS) {
    const v = input[k];
    if (v === undefined || v === null || Number.isNaN(v)) {
      delete out[k];
      continue;
    }
    if (v < 0) fail("Les valeurs ne peuvent pas être négatives.");
    if ((k === "pb" || k === "cb" || k === "ca" || k === "p" || k === "maxVol" || k === "maxPorc") && v > 100) fail("Une valeur en % dépasse 100.");
    if (k === "uf" && v > 2) fail("UF : par kg de matière sèche, en général entre 0,3 et 1,3.");
    if (k === "mad" && v > 700) fail("MAD : en g par kg de matière sèche (au plus 700).");
    if ((k === "emVol" || k === "emPorc") && v > 9000) fail("Énergie : en kcal par kg (au plus 9 000).");
  }
  return out;
}

export const saveFeedIngredient: Service<FeedIngredientInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    const v = cleanIngredient(input);
    d.feedIngredients ??= [];
    if (v.id) {
      const x = must(d.feedIngredients.find((i) => i.id === v.id), "Matière première introuvable.");
      for (const k of NUM_FIELDS) delete x[k];
      Object.assign(x, { ...v, id: x.id, updatedAt: ctx.now, example: false });
      audit(d, ctx, { module: "exploitations", action: "update", target: `Matière première modifiée : ${v.name}` });
      return { data: x.id, message: "Matière première enregistrée." };
    }
    if (d.feedIngredients.some((i) => i.active && i.name.toLowerCase() === v.name.toLowerCase())) fail("Cette matière première existe déjà.");
    const x: FeedIngredient = { ...v, id: uid("fi"), active: true, updatedAt: ctx.now };
    d.feedIngredients.push(x);
    audit(d, ctx, { module: "exploitations", action: "create", target: `Matière première ajoutée : ${v.name}` });
    return { data: x.id, message: "Matière première ajoutée." };
  });

export const setFeedIngredientActive: Service<{ id: string; active: boolean }> = (db, ctx, { id, active }) =>
  produce(db, (d) => {
    const x = must((d.feedIngredients ?? []).find((i) => i.id === id), "Matière première introuvable.");
    x.active = active;
    x.updatedAt = ctx.now;
    return { message: active ? "Matière première rétablie." : "Matière première archivée." };
  });

/** Ajoute les matières premières de référence qui manquent (par leur nom). */
export const loadFeedDefaults: Service<void, number> = (db, ctx) =>
  produce(db, (d) => {
    d.feedIngredients ??= [];
    const have = new Set(d.feedIngredients.map((i) => i.name.toLowerCase()));
    const add = FEED_DEFAULTS.filter((e) => !have.has(e.name.toLowerCase()));
    if (!add.length) fail("Les matières premières de référence sont déjà dans la liste.");
    d.feedIngredients.push(...add.map((e) => ({ ...e, id: uid("fi"), active: true, updatedAt: ctx.now, example: true })));
    return { data: add.length, message: `${add.length} matière(s) première(s) ajoutée(s) : ajustez les valeurs et les prix à ceux de votre région.` };
  });

/**
 * Remplace les valeurs des matières premières par les valeurs publiées (Feedipedia), avec la source,
 * en gardant le prix, les taux maximum et les notes de la clinique. Ajoute celles qui manquent.
 */
export const applyReferenceFeeds: Service<void, number> = (db, ctx) =>
  produce(db, (d) => {
    if (!REFERENCE_FEEDS.length) fail("Les tables Feedipedia ne sont pas incluses dans cette version.");
    d.feedIngredients ??= [];
    let n = 0;
    for (const ref of REFERENCE_FEEDS) {
      const cur = d.feedIngredients.find((i) => i.name.toLowerCase() === ref.name.toLowerCase());
      if (cur) {
        Object.assign(cur, { ...ref, name: cur.name, uf: cur.uf, mad: cur.mad, price: cur.price, maxVol: cur.maxVol, maxPorc: cur.maxPorc, note: cur.note ?? ref.note, ruminantOnly: cur.ruminantOnly, updatedAt: ctx.now });
      } else {
        const seed = FEED_DEFAULTS.find((e) => e.name.toLowerCase() === ref.name.toLowerCase());
        d.feedIngredients.push({ ...(seed ?? {}), ...ref, id: uid("fi"), active: true, updatedAt: ctx.now } as FeedIngredient);
      }
      n++;
    }
    audit(d, ctx, { module: "Exploitations", action: "Matières premières : valeurs publiées appliquées", target: "Feedipedia", newValue: `${n} matière(s)` });
    return { data: n, message: `${n} matière(s) première(s) mises aux valeurs publiées (Feedipedia), source indiquée sur chacune. Vos prix et vos notes sont gardés.` };
  });

export type FarmRationInput = Omit<FarmRation, "id" | "date" | "byId">;

export const saveFarmRation: Service<FarmRationInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    const title = input.title.trim();
    if (!title) fail("Donnez un titre à la ration (ex. « Vaches laitières, saison sèche »).");
    const items = input.items.filter((i) => i.name.trim() && i.qty > 0);
    if (!items.length) fail("La ration ne contient aucun aliment.");
    if (input.unit === "%") {
      const t = items.reduce((s, i) => s + i.qty, 0);
      if (Math.abs(t - 100) > 0.5) fail(`La formule fait ${t.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} % : elle doit faire 100 %.`);
    }
    let farmName = "";
    if (input.farmId) farmName = must(d.farms.find((f) => f.id === input.farmId), "Exploitation introuvable.").name;
    d.farmRations ??= [];
    const r: FarmRation = { ...input, title, items, note: input.note?.trim() || undefined, farmId: input.farmId || undefined, id: uid("fr"), date: ctx.now, byId: ctx.user.id };
    d.farmRations.unshift(r);
    audit(d, ctx, { module: "exploitations", action: "create", target: `Ration conseillée : ${title}${farmName ? ` (${farmName})` : ""}` });
    return { data: r.id, message: farmName ? `Ration enregistrée pour ${farmName}.` : "Ration enregistrée." };
  });

export const removeFarmRation: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    const r = must((d.farmRations ?? []).find((x) => x.id === id), "Ration introuvable.");
    if (r.byId !== ctx.user.id && ctx.user.roleId !== "dg") fail("Seul l'auteur ou le DG peut retirer cette ration.");
    d.farmRations = (d.farmRations ?? []).filter((x) => x.id !== id);
    return { message: "Ration retirée." };
  });
