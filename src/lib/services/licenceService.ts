/**
 * Licence de la clinique : installation de la clé fournie par l'éditeur.
 * La signature est vérifiée avant l'appel (clé publique de l'éditeur, WebCrypto) ; en production le serveur la revérifie.
 */
import { neverExpires, readLicenceKey, type LicencePayload } from "../licence";
import { pageOf, type PageUseBuffer } from "../pageUse";
import { audit, fail, produce, requireRole, type Service } from "./core";

export const installLicence: Service<{ key: string; verified: LicencePayload }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "licence");
    const p = readLicenceKey(input.key);
    if (!p || p.id !== input.verified.id) fail("Clé de licence illisible ou non vérifiée.");
    const prev = d.settings.licence?.payload;
    if (prev && prev.clinicId !== p.clinicId) fail(`Cette clé est celle de « ${p.clinicName} », pas de votre clinique (« ${prev.clinicName} »).`);
    if (prev && p.issuedAt < prev.issuedAt) fail("Cette clé est plus ancienne que celle déjà installée.");
    d.settings.licence = { key: input.key.trim(), payload: p, installedAt: ctx.now, byId: ctx.user.id };
    audit(d, ctx, { module: "Administration", action: "Licence installée", target: `${p.plan} · ${neverExpires(p) ? "à vie" : `jusqu'au ${p.expiresAt}`}`, newValue: p.id });
    const users = d.users.filter((u) => u.active && u.roleId !== "editeur").length;
    const over = p.maxUsers > 0 && users > p.maxUsers ? ` Attention : ${users} utilisateurs actifs pour ${p.maxUsers} prévus.` : "";
    return { message: `Licence « ${p.plan} » installée, ${neverExpires(p) ? "à vie" : `valable jusqu'au ${p.expiresAt.split("-").reverse().join("/")}`}.${over}` };
  });

export const removeLicence: Service<void> = (db, ctx) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "licence");
    if (!d.settings.licence) fail("Aucune licence installée.");
    audit(d, ctx, { module: "Administration", action: "Licence retirée", target: d.settings.licence.payload.id });
    d.settings.licence = undefined;
    return { message: "Licence retirée : toutes les fonctions sont de nouveau visibles (usage sans abonnement)." };
  });

/** Le DG accepte (ou non) d'envoyer à l'éditeur la liste des maladies comptées, sans aucun nom. */
export const setShareHealthStats: Service<{ on: boolean }> = (db, ctx, { on }) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "partage des statistiques");
    d.settings.shareHealthStats = on;
    audit(d, ctx, { module: "Paramètres", action: on ? "Partage des statistiques de maladies activé" : "Partage des statistiques de maladies coupé", target: "Éditeur" });
    return { message: on ? "Les maladies comptées partiront avec les compteurs du mois." : "Les maladies ne sont plus envoyées à l'éditeur." };
  });

export const markUsageSent: Service<void> = (db, ctx) =>
  produce(db, (d) => {
    d.settings.usageSentAt = ctx.now;
  });

/** Révocations apprises du serveur de l'éditeur : la clé concernée ne donne plus que le cœur de Cliva. */
export const syncRevocations: Service<{ ids: string[] }> = (db, ctx, { ids }) =>
  produce(db, (d) => {
    const next = [...new Set(ids.filter((x) => typeof x === "string"))];
    if (JSON.stringify(next) === JSON.stringify(d.settings.revokedLicenceIds ?? [])) return { message: "" };
    d.settings.revokedLicenceIds = next;
    if (d.settings.licence && next.includes(d.settings.licence.payload.id)) audit(d, ctx, { module: "Administration", action: "Licence révoquée par l'éditeur", target: d.settings.licence.payload.id });
    return { message: "" };
  });

/** Pages ouvertes comptées sur un appareil, ajoutées au total du mois. Aucun contenu, seulement des nombres. */
export const addPageUse: Service<{ months: PageUseBuffer }> = (db, ctx, { months }) =>
  produce(db, (d) => {
    if (d.settings.sharePageUse === false) return { message: "" };
    const num = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x > 0 ? Math.min(100_000, Math.round(x)) : 0);
    for (const [month, pages] of Object.entries(months)) {
      if (!/^\d{4}-\d{2}$/.test(month) || month > ctx.now.slice(0, 7)) continue;
      d.pageUse ??= [];
      let m = d.pageUse.find((x) => x.month === month);
      if (!m) d.pageUse.push((m = { month, pages: {} }));
      for (const [path, c] of Object.entries(pages)) {
        if (pageOf(path) !== path) continue; // seulement les pages du menu
        const p = (m.pages[path] ??= { n: 0, s: 0, e: 0, who: [] });
        p.n += num(c.n); p.s += num(c.s); p.e += num(c.e);
        if (!p.who.includes(ctx.user.id)) p.who.push(ctx.user.id);
      }
    }
    d.pageUse = (d.pageUse ?? []).sort((a, b) => a.month.localeCompare(b.month)).slice(-13);
    return { message: "" };
  });

/** Le DG coupe (ou rétablit) le comptage des pages utilisées. */
export const setSharePageUse: Service<{ on: boolean }> = (db, ctx, { on }) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "partage des statistiques");
    d.settings.sharePageUse = on;
    audit(d, ctx, { module: "Paramètres", action: on ? "Comptage des pages utilisées activé" : "Comptage des pages utilisées coupé", target: "Éditeur" });
    return { message: on ? "Les pages utilisées sont de nouveau comptées." : "Les pages utilisées ne sont plus comptées ni envoyées." };
  });
