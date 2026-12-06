/**
 * Schéma v35 : conseils pour l'élevage, les naissances et l'alimentation (avec mots-clés qui les font proposer),
 * matières premières pour l'alimentation du bétail, rations conseillées aux éleveurs.
 * Toutes les bases reçoivent les conseils d'exemple qui leur manquent (par leur titre, marqués « exemple à relire »)
 * et les matières premières de référence, modifiables.
 */
import { ADVICE_EXAMPLES } from "./advice";
import { FEED_DEFAULTS } from "./farmFeed";
import { uid } from "./format";
import type { DemoDB } from "./types";

export function migrateToV35(db: DemoDB, now: string, demo = false): DemoDB {
  const author = db.users.find((u) => u.roleId === "dg")?.id ?? db.users[0]?.id ?? "";
  const lib = [...(db.adviceTemplates ?? [])].map((a) => {
    if (a.keywords?.length || !a.example) return a;
    const e = ADVICE_EXAMPLES.find((x) => x.title.toLowerCase() === a.title.toLowerCase());
    return e?.keywords ? { ...a, keywords: e.keywords } : a;
  });
  const have = new Set(lib.map((a) => a.title.toLowerCase()));
  for (const e of ADVICE_EXAMPLES) if (!have.has(e.title.toLowerCase())) lib.push({ ...e, id: uid("adv"), active: true, authorId: author, updatedAt: now, example: true });
  // Démonstration : des croquettes vendues par la pharmacie, reliées à la base des aliments (pour l'ordonnance)
  let petFoods = db.petFoods ?? [];
  const kib = demo ? db.products.find((p) => p.code === "ALI-007") : undefined;
  if (kib?.nutrition && !petFoods.some((f) => f.productId === kib.id)) {
    const v = kib.nutrition.values as Record<string, number | undefined>;
    petFoods = [
      ...petFoods,
      { id: uid("pf"), name: kib.name, brand: "", species: "chien", form: "sec", stages: ["croissance"], values: { proteines: v.proteines, matieres_grasses: v.matieres_grasses, cellulose: v.cellulose, cendres: v.cendres, humidite: v.humidite, calcium: v.calcium, phosphore: v.phosphore }, knownMe: v.energie, packKg: kib.nutrition.packSize, packPrice: kib.salePrice, productId: kib.id, source: "Fiche produit (démonstration)", example: true, active: true, authorId: author, updatedAt: now },
    ];
  }
  return {
    ...db,
    petFoods,
    schemaVersion: 35,
    adviceTemplates: lib,
    feedIngredients: db.feedIngredients ?? FEED_DEFAULTS.map((e) => ({ ...e, id: uid("fi"), active: true, updatedAt: now, example: true })),
    farmRations: db.farmRations ?? [],
  };
}
