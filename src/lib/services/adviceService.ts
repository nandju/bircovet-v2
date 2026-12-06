/** Bibliothèque de conseils aux propriétaires : création, modification, archivage, exemples. */
import { ADVICE_CATEGORIES, ADVICE_EXAMPLES, cleanKeywords } from "../advice";
import { uid } from "../format";
import type { AdviceCategory, AdviceNote, AdviceTemplate } from "../types";
import { audit, fail, must, produce, requireRole, type Service } from "./core";

export interface AdviceInput {
  id?: string;
  title: string;
  category: AdviceCategory;
  species?: string[];
  body: string;
  keywords?: string[];
}

const WRITERS = ["dg", "vet"] as const;

export const saveAdvice: Service<AdviceInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...WRITERS], "bibliothèque de conseils");
    const title = input.title.trim();
    const body = input.body.trim();
    if (!title) fail("Donnez un titre au conseil.");
    if (!body) fail("Écrivez le texte du conseil.");
    if (body.length > 4000) fail("Conseil trop long (4 000 caractères au plus).");
    if (!(input.category in ADVICE_CATEGORIES)) fail("Catégorie inconnue.");
    d.adviceTemplates ??= [];
    const species = (input.species ?? []).map((x) => x.trim()).filter(Boolean);
    const kw = cleanKeywords(input.keywords);
    const keywords = kw.length ? kw : undefined;
    if (input.id) {
      const a = must(d.adviceTemplates.find((x) => x.id === input.id), "Conseil introuvable.");
      Object.assign(a, { title, body, category: input.category, species: species.length ? species : undefined, keywords, updatedAt: ctx.now, authorId: ctx.user.id, example: false });
      audit(d, ctx, { module: "consultations", action: "update", target: `Conseil modifié : ${title}` });
      return { data: a.id, message: "Conseil enregistré." };
    }
    if (d.adviceTemplates.some((x) => x.active && x.title.trim().toLowerCase() === title.toLowerCase())) fail("Un conseil porte déjà ce titre : choisissez un autre titre ou modifiez le conseil existant.");
    const a: AdviceTemplate = { id: uid("adv"), title, body, category: input.category, species: species.length ? species : undefined, keywords, active: true, authorId: ctx.user.id, updatedAt: ctx.now };
    d.adviceTemplates.unshift(a);
    audit(d, ctx, { module: "consultations", action: "create", target: `Conseil ajouté : ${title}` });
    return { data: a.id, message: "Conseil ajouté à la bibliothèque." };
  });

export const setAdviceActive: Service<{ id: string; active: boolean }> = (db, ctx, { id, active }) =>
  produce(db, (d) => {
    requireRole(ctx, [...WRITERS], "bibliothèque de conseils");
    const a = must((d.adviceTemplates ?? []).find((x) => x.id === id), "Conseil introuvable.");
    a.active = active;
    return { message: active ? "Conseil remis en service." : "Conseil archivé : il n'est plus proposé." };
  });

/** Ajoute les exemples fournis avec Cliva (ceux déjà présents, par leur titre, ne sont pas dupliqués). */
export const loadAdviceExamples: Service<void, number> = (db, ctx) =>
  produce(db, (d) => {
    requireRole(ctx, [...WRITERS], "bibliothèque de conseils");
    d.adviceTemplates ??= [];
    const have = new Set(d.adviceTemplates.map((a) => a.title.toLowerCase()));
    let n = 0;
    for (const e of ADVICE_EXAMPLES) {
      if (have.has(e.title.toLowerCase())) continue;
      d.adviceTemplates.push({ ...e, id: uid("adv"), active: true, authorId: ctx.user.id, updatedAt: ctx.now, example: true });
      n++;
    }
    return { data: n, message: n ? `${n} exemple(s) ajouté(s) : relisez-les et adaptez-les avant de les utiliser.` : "Les exemples sont déjà dans la bibliothèque." };
  });

/** Nettoie une liste de conseils rattachés (copie modifiable). */
export function cleanAdvice(list: AdviceNote[] | undefined): AdviceNote[] | undefined {
  const out = (list ?? [])
    .map((a) => ({ id: a.id || uid("adn"), templateId: a.templateId, title: (a.title ?? "").trim(), body: (a.body ?? "").trim() }))
    .filter((a) => a.body);
  if (out.length > 15) fail("15 conseils au plus.");
  if (out.some((a) => a.body.length > 4000)) fail("Un conseil dépasse 4 000 caractères.");
  return out.length ? out : undefined;
}
