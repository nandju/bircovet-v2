/**
 * Bibliothèque : seulement le titre et le lien des documents (rangés sur Google Drive ou ailleurs, souvent lourds).
 * « interne » : formation et documents techniques de l'équipe ; « client » : peut être envoyé à un client.
 */
import { uid } from "../format";
import { audit, fail, must, produce, type Service } from "./core";
import type { LibraryItem } from "../types";

export type LibraryInput = Pick<LibraryItem, "title" | "url" | "category" | "audience" | "description" | "tags"> & { id?: string };

export const saveLibraryItem: Service<LibraryInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    const title = input.title.trim();
    const url = input.url.trim();
    if (!title) fail("Titre du document requis.");
    if (!/^https:\/\/\S+$/i.test(url)) fail("Lien requis, commençant par https:// (Google Drive, Dropbox, site…).");
    const list = (d.library ??= []);
    const clean = { title, url, category: input.category.trim() || "Divers", audience: input.audience, description: input.description?.trim() || undefined, tags: (input.tags ?? []).map((t) => t.trim()).filter(Boolean) };
    if (input.id) {
      const it = must(list.find((x) => x.id === input.id), "Document introuvable.");
      Object.assign(it, clean, { updatedAt: ctx.now });
      audit(d, ctx, { module: "Bibliothèque", action: "Modification", target: title });
      return { message: "Document mis à jour.", data: it.id };
    }
    const id = uid("lib");
    list.unshift({ id, ...clean, createdAt: ctx.now, createdById: ctx.user.id });
    audit(d, ctx, { module: "Bibliothèque", action: "Ajout", target: title, newValue: input.audience === "client" ? "partageable aux clients" : "interne" });
    return { message: "Document ajouté à la bibliothèque.", data: id };
  });

export const deleteLibraryItem: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    const it = must((d.library ?? []).find((x) => x.id === id), "Document introuvable.");
    d.library = (d.library ?? []).filter((x) => x.id !== id);
    audit(d, ctx, { module: "Bibliothèque", action: "Retrait", target: it.title, reason: "Lien retiré de la bibliothèque (le fichier reste là où il est rangé)" });
    return { message: "Lien retiré de la bibliothèque." };
  });
