/** Termes du lexique ajoutés par la clinique. */
import { uid } from "../format";
import type { LexiconCat } from "../lexicon";
import { LEXICON_CATS } from "../lexicon";
import { fail, must, produce, requireRole, type Service } from "./core";

export const saveLexiconTerm: Service<{ id?: string; term: string; cat: LexiconCat; def: string; syn?: string }, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet", "assistant", "gerant", "associe"], "lexique");
    if (!input.term.trim() || !input.def.trim()) fail("Écrivez le terme et sa définition.");
    if (!LEXICON_CATS[input.cat]) fail("Catégorie inconnue.");
    const list = (d.lexiconTerms = d.lexiconTerms ?? []);
    const clean = { term: input.term.trim().slice(0, 80), cat: input.cat, def: input.def.trim().slice(0, 600), syn: input.syn?.trim().slice(0, 120) || undefined, authorId: ctx.user.id, updatedAt: ctx.now };
    if (input.id) {
      const t = must(list.find((x) => x.id === input.id), "Terme introuvable.");
      Object.assign(t, clean);
      return { message: "Terme enregistré.", data: t.id };
    }
    if (list.some((x) => x.term.toLowerCase() === clean.term.toLowerCase())) fail("Ce terme existe déjà dans votre lexique.");
    const id = uid("lex");
    list.push({ id, ...clean });
    return { message: `« ${clean.term} » ajouté au lexique.`, data: id };
  });

export const deleteLexiconTerm: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet", "assistant", "gerant", "associe"], "lexique");
    must((d.lexiconTerms ?? []).find((x) => x.id === id), "Terme introuvable.");
    d.lexiconTerms = (d.lexiconTerms ?? []).filter((x) => x.id !== id);
    return { message: "Terme retiré." };
  });
