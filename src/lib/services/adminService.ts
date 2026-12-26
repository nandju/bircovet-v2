import { SHELVES, shelvesFor, type ShelfSettings } from "../pharma/shelves";
import { migrateToV6 } from "../followup";
import { migrateToV7 } from "../rural";
import { migrateToV8 } from "../pharma/state";
import { migrateToV9 } from "../clientActivity";
import { migrateToV10 } from "../announcements";
import { migrateToV11 } from "../migrateV11";
import { migrateToV12 } from "../migrateV12";
import { migrateToV13 } from "../migrateV13";
import { migrateToV14 } from "../migrateV14";
import { migrateToV15 } from "../migrateV15";
import { migrateToV16 } from "../migrateV16";
import { migrateToV17 } from "../migrateV17";
import { migrateToV18 } from "../migrateV18";
import { migrateToV19 } from "../migrateV19";
import { migrateToV20 } from "../migrateV20";
import { migrateToV21 } from "../migrateV21";
import { migrateToV22 } from "../migrateV22";
import { migrateToV23 } from "../migrateV23";
import { migrateToV24 } from "../migrateV24";
import { migrateToV25 } from "../migrateV25";
import { migrateToV26 } from "../migrateV26";
import { migrateToV27 } from "../migrateV27";
import { migrateToV28 } from "../migrateV28";
import { migrateToV29 } from "../migrateV29";
import { migrateToV30 } from "../migrateV30";
import { migrateToV31 } from "../migrateV31";
import { migrateToV32 } from "../migrateV32";
import { migrateToV33 } from "../migrateV33";
import { migrateToV34 } from "../migrateV34";
import { migrateToV35 } from "../migrateV35";
import { migrateToV36 } from "../migrateV36";
import { migrateToV37 } from "../migrateV37";
import { migrateToV38 } from "../migrateV38";
import { migrateToV39 } from "../migrateV39";
import { migrateToV40 } from "../migrateV40";
import { migrateToV41 } from "../migrateV41";
import { migrateToV42 } from "../migrateV42";
import { normalize, uid } from "../format";
import { adminProfile, hasDuty, dutyLabels, FIGURE_MODULES, isSubRole, letters, MODULE_LABELS, ROLE_LABELS, roleLabel, SUBROLE_PARENTS, type ModuleId } from "../permissions";
import { DEMO_PASSWORD } from "../seed/base";
import type { InternalDuty, Announcement, CoreRoleId, DemoDB, Establishment, RoleId, Settings, User } from "../types";
import { audit, fail, must, produce, requireOnline, requireRole, type Service } from "./core";

export type UserInput = Pick<User, "name" | "email" | "roleId" | "establishmentId" | "title" | "phone">;

export const createUser: Service<UserInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "administration des utilisateurs");
    const lic = d.settings.licence?.payload;
    if (lic && lic.maxUsers > 0 && d.users.filter((u) => u.active && u.roleId !== "editeur").length >= lic.maxUsers) fail(`Votre abonnement « ${lic.plan} » compte ${lic.maxUsers} utilisateur(s) actif(s). Désactivez un compte ou demandez une extension à l'éditeur.`);
    if (!input.name.trim()) fail("Nom requis.");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(input.email)) fail("E-mail invalide.");
    if (d.users.some((u) => u.email.toLowerCase() === input.email.toLowerCase())) fail("Un utilisateur utilise déjà cet e-mail.");
    const id = uid("u");
    d.users.push({ ...input, id, active: true, createdAt: ctx.now.slice(0, 10), demoPassword: DEMO_PASSWORD });
    audit(d, ctx, { module: "Administration", action: "Création d'utilisateur", target: input.name, newValue: input.roleId });
    return { message: `Utilisateur créé (mot de passe de démonstration : ${DEMO_PASSWORD}).`, data: id };
  });

export const updateUser: Service<{ id: string; patch: Partial<UserInput> }> = (db, ctx, { id, patch }) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "administration des utilisateurs");
    const u = must(d.users.find((x) => x.id === id));
    if (patch.roleId && u.id === ctx.user.id && patch.roleId !== "dg") fail("Vous ne pouvez pas retirer votre propre rôle DG.");
    const old = u.roleId;
    Object.assign(u, patch);
    audit(d, ctx, { module: "Administration", action: "Modification d'utilisateur", target: u.name, oldValue: old, newValue: u.roleId });
    return { message: "Utilisateur mis à jour." };
  });

/** Désactivation : l'historique (journal, actes, validations) est conservé. */
export const setUserActive: Service<{ id: string; active: boolean; reason: string }> = (db, ctx, { id, active, reason }) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "activation / désactivation");
    const u = must(d.users.find((x) => x.id === id));
    if (u.id === ctx.user.id) fail("Vous ne pouvez pas désactiver votre propre compte.");
    if (!reason.trim()) fail("Motif requis.");
    u.active = active;
    audit(d, ctx, { module: "Administration", action: active ? "Réactivation d'utilisateur" : "Désactivation d'utilisateur", target: u.name, oldValue: active ? "Désactivé" : "Actif", newValue: active ? "Actif" : "Désactivé", reason: `${reason} — historique conservé` });
    return { message: active ? "Utilisateur réactivé." : "Utilisateur désactivé (son historique est conservé)." };
  });

export const updateEstablishment: Service<{ id: string; patch: Partial<Omit<Establishment, "id">> }> = (db, ctx, { id, patch }) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "établissements");
    const e = must(d.establishments.find((x) => x.id === id));
    if (patch.slotMinutes !== undefined && !(patch.slotMinutes >= 5 && patch.slotMinutes <= 240)) fail("Durée de créneau entre 5 et 240 minutes.");
    Object.assign(e, patch);
    audit(d, ctx, { module: "Administration", action: "Modification d'établissement", target: e.name });
    return { message: "Établissement mis à jour." };
  });

export const createEstablishment: Service<Omit<Establishment, "id">, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "établissements");
    const lic = d.settings.licence?.payload;
    if (lic && lic.maxSites > 0 && d.establishments.length >= lic.maxSites) fail(`Votre abonnement « ${lic.plan} » compte ${lic.maxSites} site(s). Demandez une extension à l'éditeur.`);
    if (!input.name.trim()) fail("Nom requis.");
    const id = uid("est");
    d.establishments.push({ ...input, id });
    audit(d, ctx, { module: "Administration", action: "Création d'établissement", target: input.name });
    return { message: "Établissement créé.", data: id };
  });

export const updateSettings: Service<Partial<Settings>> = (db, ctx, patch) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "paramètres");
    if (patch.discountDelegationPct !== undefined || patch.expenseDelegationAmount !== undefined) requireOnline(ctx, "Changement de politique financière");
    if (patch.discountDelegationPct !== undefined && (patch.discountDelegationPct < 0 || patch.discountDelegationPct > 100)) fail("Délégation de remise invalide.");
    if (patch.docTemplate) {
      const t = patch.docTemplate;
      const cut = (x?: string, n = 200) => (x ?? "").trim().slice(0, n) || undefined;
      patch = { ...patch, docTemplate: { rccm: cut(t.rccm, 60), ncc: cut(t.ncc, 60), ordre: cut(t.ordre, 80), extraLegal: cut(t.extraLegal), paymentInfo: cut(t.paymentInfo, 300), hours: cut(t.hours), showLegalInHeader: t.showLegalInHeader !== false, showEditor: t.showEditor !== false, clivaMention: typeof t.clivaMention === "boolean" ? t.clivaMention : undefined, priceNotes: (t.priceNotes ?? []).filter((n) => n.title?.trim() && n.text?.trim()).slice(0, 10).map((n) => ({ id: n.id || n.title.slice(0, 20), title: cut(n.title, 80) ?? "", text: (n.text ?? "").slice(0, 1500) })) } };
    }
    const changed = Object.keys(patch).filter((k) => JSON.stringify(d.settings[k as keyof Settings]) !== JSON.stringify(patch[k as keyof Settings]));
    Object.assign(d.settings, patch);
    audit(d, ctx, { module: "Administration", action: "Paramètres modifiés", target: changed.join(", ") || "—" });
    return { message: "Paramètres enregistrés." };
  });

/** Restaure une sauvegarde JSON de démonstration (même version de schéma uniquement). */
export const restoreBackup: Service<{ json: string }> = (db, ctx, { json }) => {
  let parsed: DemoDB;
  try {
    parsed = JSON.parse(json) as DemoDB;
  } catch {
    return { ok: false, error: "Fichier de sauvegarde illisible (JSON invalide)." };
  }
  if ((parsed.schemaVersion !== db.schemaVersion && parsed.schemaVersion !== 5 && parsed.schemaVersion !== 6 && parsed.schemaVersion !== 7 && parsed.schemaVersion !== 8 && parsed.schemaVersion !== 9 && parsed.schemaVersion !== 10 && parsed.schemaVersion !== 11 && parsed.schemaVersion !== 12 && parsed.schemaVersion !== 13 && parsed.schemaVersion !== 14 && parsed.schemaVersion !== 15 && parsed.schemaVersion !== 16 && parsed.schemaVersion !== 17 && parsed.schemaVersion !== 18 && parsed.schemaVersion !== 19 && parsed.schemaVersion !== 20 && parsed.schemaVersion !== 21 && parsed.schemaVersion !== 22 && parsed.schemaVersion !== 23 && parsed.schemaVersion !== 24 && parsed.schemaVersion !== 25 && parsed.schemaVersion !== 26 && parsed.schemaVersion !== 27 && parsed.schemaVersion !== 28 && parsed.schemaVersion !== 29 && parsed.schemaVersion !== 30 && parsed.schemaVersion !== 31 && parsed.schemaVersion !== 32 && parsed.schemaVersion !== 33 && parsed.schemaVersion !== 34 && parsed.schemaVersion !== 35 && parsed.schemaVersion !== 36 && parsed.schemaVersion !== 37 && parsed.schemaVersion !== 38 && parsed.schemaVersion !== 39 && parsed.schemaVersion !== 40 && parsed.schemaVersion !== 41) || !Array.isArray(parsed.clients) || !Array.isArray(parsed.invoices)) {
    return { ok: false, error: "Sauvegarde invalide ou créée avec une autre version de la démonstration." };
  }
  if (parsed.schemaVersion === 5) parsed = migrateToV6(parsed, ctx.now.slice(0, 10));
  if (parsed.schemaVersion === 6) parsed = migrateToV7(parsed, ctx.now);
  if (parsed.schemaVersion === 7) parsed = migrateToV8(parsed);
  if (parsed.schemaVersion === 8) parsed = migrateToV9(parsed, ctx.now.slice(0, 10));
  if (parsed.schemaVersion === 9) parsed = migrateToV10(parsed, ctx.now.slice(0, 10));
  if (parsed.schemaVersion === 10) parsed = migrateToV11(parsed, ctx.now.slice(0, 16));
  if (parsed.schemaVersion === 11) parsed = migrateToV12(parsed, ctx.now.slice(0, 16));
  if (parsed.schemaVersion === 12) parsed = migrateToV13(parsed, ctx.now.slice(0, 16));
  if (parsed.schemaVersion === 13) parsed = migrateToV14(parsed, ctx.now.slice(0, 16));
  if (parsed.schemaVersion === 14) parsed = migrateToV15(parsed, ctx.now.slice(0, 16));
  if (parsed.schemaVersion === 15) parsed = migrateToV16(parsed, ctx.now.slice(0, 16));
  if (parsed.schemaVersion === 16) parsed = migrateToV17(parsed, ctx.now.slice(0, 16));
  if (parsed.schemaVersion === 17) parsed = migrateToV18(parsed, ctx.now.slice(0, 16));
  if (parsed.schemaVersion === 18) parsed = migrateToV19(parsed, ctx.now.slice(0, 16));
  if (parsed.schemaVersion === 19) parsed = migrateToV20(parsed, ctx.now.slice(0, 16));
  if (parsed.schemaVersion === 20) parsed = migrateToV21(parsed, ctx.now.slice(0, 16));
  if (parsed.schemaVersion === 21) parsed = migrateToV22(parsed);
  if (parsed.schemaVersion === 22) parsed = migrateToV23(parsed);
  if (parsed.schemaVersion === 23) parsed = migrateToV24(parsed);
  if (parsed.schemaVersion === 24) parsed = migrateToV25(parsed, ctx.now.slice(0, 16));
  if (parsed.schemaVersion === 25) parsed = migrateToV26(parsed, ctx.now.slice(0, 16));
  if (parsed.schemaVersion === 26) parsed = migrateToV27(parsed, ctx.now.slice(0, 16));
  if (parsed.schemaVersion === 27) parsed = migrateToV28(parsed, ctx.now.slice(0, 16));
  if (parsed.schemaVersion === 28) parsed = migrateToV29(parsed, ctx.now.slice(0, 16));
  if (parsed.schemaVersion === 29) parsed = migrateToV30(parsed, ctx.now.slice(0, 16));
  if (parsed.schemaVersion === 30) parsed = migrateToV31(parsed, ctx.now.slice(0, 16));
  if (parsed.schemaVersion === 31) parsed = migrateToV32(parsed, ctx.now.slice(0, 16));
  if (parsed.schemaVersion === 32) parsed = migrateToV33(parsed, ctx.now.slice(0, 16));
  if (parsed.schemaVersion === 33) parsed = migrateToV34(parsed, ctx.now.slice(0, 16));
  if (parsed.schemaVersion === 34) parsed = migrateToV35(parsed, ctx.now.slice(0, 16));
  if (parsed.schemaVersion === 35) parsed = migrateToV36(parsed, ctx.now.slice(0, 16));
  if (parsed.schemaVersion === 36) parsed = migrateToV37(parsed, ctx.now.slice(0, 16));
  if (parsed.schemaVersion === 37) parsed = migrateToV38(parsed, ctx.now.slice(0, 16));
  if (parsed.schemaVersion === 38) parsed = migrateToV39(parsed, ctx.now.slice(0, 16));
  if (parsed.schemaVersion === 39) parsed = migrateToV40(parsed, ctx.now.slice(0, 16));
  if (parsed.schemaVersion === 40) parsed = migrateToV41(parsed, ctx.now.slice(0, 16));
  if (parsed.schemaVersion === 41) parsed = migrateToV42(parsed, ctx.now.slice(0, 16));
  parsed.audit.unshift({ id: uid("aud"), date: ctx.now, userId: ctx.user.id, module: "Démonstration", action: "Restauration d'une sauvegarde", target: "Environnement complet" });
  return { ok: true, db: parsed, message: "Sauvegarde de démonstration restaurée." };
};

/* ---------------- Suivi des licences (enregistrement, pas de paiement réel) ---------------- */

/** Marque une échéance de licence comme payée — confirmation saisie manuellement. */
export const recordLicencePayment: Service<{ id: string; amount: number; note: string }, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "suivi des licences");
    const l = must(d.licences.find((x) => x.id === input.id));
    if (l.status === "payee") fail("Licence déjà réglée.");
    l.status = "payee";
    l.history.push({ date: ctx.now, userId: ctx.user.id, action: "Paiement confirmé (saisie manuelle — démonstration)", amount: input.amount || l.amount, note: input.note });
    audit(d, ctx, { module: "Administration", action: "Paiement de licence confirmé", target: l.orgName, newValue: String(input.amount || l.amount) });
    return { message: "Paiement de licence enregistré (confirmation manuelle — aucun encaissement réel)." };
  });

/* ---------------- Annonces et actualités ---------------- */

export type AnnouncementInput = Omit<Announcement, "id" | "createdAt" | "views" | "clicks" | "order"> & { id?: string };

function checkBandPublication(d:DemoDB,user:User,input:AnnouncementInput){
  const old=input.id?d.announcements?.find(a=>a.id===input.id):undefined;
  if(old?.platform||input.platform)fail("Les annonces de l’éditeur sont protégées.");
  if(user.roleId!=="dg"){
    const onlyBand=(a:AnnouncementInput)=>a.kind==="actualite"&&a.placements.length===1&&a.placements[0]==="bandeau";
    if(!hasDuty(d,user,"announcements")||!onlyBand(input)||old&&!onlyBand(old))fail("Publication réservée au DG ou à son délégué pour le bandeau interne.");
  }
  if(input.placements.includes("bandeau")){
    if(!input.title.trim())fail("Ajoutez un titre court pour le bandeau.");
    if(input.link&&(!/^(?:https?:\/\/[^/]|\/(?!\/))/i.test(input.link)||/[\\\s]/.test(input.link)))fail("Lien du bandeau invalide.");
  }
}

export const saveAnnouncement: Service<AnnouncementInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    checkBandPublication(d,ctx.user,input);
    if (input.kind === "pub") fail("Les publicités sont diffusées par l'éditeur Cliva, depuis sa console : la clinique publie seulement ses actualités.");
    if (!input.title.trim() && !input.imageDataUrl) fail("Ajoutez au moins un titre ou une image.");
    if (!input.placements.length) fail("Choisissez où afficher l'annonce.");
    if (input.from && input.to && input.to < input.from) fail("La date de fin précède la date de début.");
    if (input.link && !(input.link.startsWith("/") || /^https?:\/\//.test(input.link))) fail("Lien : une route interne (/stock) ou une adresse commençant par https://");
    if (!d.announcements) d.announcements = [];
    if (input.id) {
      const a = must(d.announcements.find((x) => x.id === input.id), "Annonce introuvable.");
      Object.assign(a, { ...input, title: input.title.trim(), text: input.text.trim() });
      audit(d, ctx, { module: "Annonces", action: "Modification", target: a.title });
      return { message: "Annonce enregistrée.", data: a.id };
    }
    const id = uid("ann");
    d.announcements.push({ ...input, id, title: input.title.trim(), text: input.text.trim(), createdAt: ctx.now.slice(0, 10), views: 0, clicks: 0, order: d.announcements.reduce((m, a) => Math.max(m, a.order), 0) + 1 });
    audit(d, ctx, { module: "Annonces", action: "Création", target: input.title });
    return { message: "Annonce publiée.", data: id };
  });

export const deleteAnnouncement: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "annonces");
    const a = must((d.announcements ?? []).find((x) => x.id === id), "Annonce introuvable.");
    d.announcements = d.announcements!.filter((x) => x.id !== id);
    audit(d, ctx, { module: "Annonces", action: "Suppression", target: a.title });
    return { message: "Annonce supprimée." };
  });

export const moveAnnouncement: Service<{ id: string; dir: -1 | 1 }> = (db, _ctx, { id, dir }) =>
  produce(db, (d) => {
    const list = [...(d.announcements ?? [])].sort((a, b) => a.order - b.order);
    const i = list.findIndex((a) => a.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) return { message: "" };
    [list[i].order, list[j].order] = [list[j].order, list[i].order];
    return { message: "" };
  });

/** Statistiques de diffusion (vues, clics) — sans journal d'audit. */
export const trackAnnouncement: Service<{ id: string; kind: "view" | "click" }> = (db, _ctx, { id, kind }) =>
  produce(db, (d) => {
    if (id.startsWith("cmp:")) {
      const c = d.platform?.campaigns.find((x) => x.id === id.slice(4));
      const me = d.platform?.clinics.find((x) => x.isSelf);
      if (c && me) {
        const s = (c.stats[me.id] = c.stats[me.id] ?? { views: 0, clicks: 0 });
        if (kind === "view") s.views += 1;
        else s.clicks += 1;
      }
      return;
    }
    const a = (d.announcements ?? []).find((x) => x.id === id);
    if (a) a[kind === "view" ? "views" : "clicks"] += 1;
  });

/* ---------- Rôles, autorisations, catégories (réglages du DG) ---------- */

export const setRolePermission: Service<{ role: RoleId; module: string; letters: string; hideFigures?: boolean; delegation?:{userId:string;duty:InternalDuty;enabled:boolean} }> = (db, ctx, input) =>
  produce(db, (d) => {
    if (ctx.user.roleId !== "dg") fail("Seul le DG modifie les autorisations.");
    if (input.role === "dg") fail("Le DG conserve tous les droits d’administration.");
    if (!/^[rfcuvdea]*$/.test(input.letters)) fail("Droits invalides.");
    if (isSubRole(input.role) && !(d.settings.subRoles ?? []).some((x) => x.id === input.role)) fail("Sous-rôle introuvable.");
    if(input.delegation){
      const {userId,duty,enabled}=input.delegation;
      if(!adminProfile(d.settings,input.role)||typeof enabled!=="boolean"||!Object.prototype.hasOwnProperty.call(dutyLabels,duty))fail("Délégation invalide.");
      const target=must(d.users.find(u=>u.id===userId&&u.active&&u.roleId===input.role),"Membre actif du profil requis.");
      const map=d.settings.internalDuties??={};
      const duties=new Set(map[userId]?.role===input.role?map[userId].duties:[]);
      if(enabled)duties.add(duty);else duties.delete(duty);
      if(duties.size)map[userId]={role:input.role,duties:[...duties]};else delete map[userId];
      audit(d,ctx,{module:"Administration",action:enabled?"Délégation accordée":"Délégation retirée",target:target.name,newValue:dutyLabels[duty]});
      return {message:enabled?"Délégation accordée à "+target.name:"Délégation retirée à "+target.name};
    }
    if (input.module === "encaissement" && input.hideFigures) {
      const profile = { ...d.settings.permissions?.[input.role], encaissement: "rc", salaires: "" };
      for (const m of Object.keys(FIGURE_MODULES) as ModuleId[]) {
        Object.assign(profile, { [m]: letters(input.role, m).replace("f", "") });
      }
      d.settings.permissions = { ...d.settings.permissions, [input.role]: profile };
      audit(d, ctx, { module: "Administration", action: "Encaisser sans chiffres", target: roleLabel(input.role) });
      return { message: "Encaissement autorisé, chiffres et salaires masqués." };
    }
    // Toute action suppose la lecture.
    const l = input.letters && !input.letters.includes("r") ? `r${input.letters}` : input.letters;
    d.settings.permissions = { ...(d.settings.permissions ?? {}), [input.role]: { ...(d.settings.permissions?.[input.role] ?? {}), [input.module]: l } };
    audit(d, ctx, { module: "Administration", action: "Autorisations", target: `${roleLabel(input.role)} · ${input.module} = ${l || "aucun"}` });
    return { message: "Autorisation mise à jour." };
  });

/** Masquer ou montrer des sous-modules (pages du menu) pour un rôle, en plus des droits par module. */
export const setRoleHiddenPages: Service<{ role: RoleId; paths: string[] }> = (db, ctx, input) =>
  produce(db, (d) => {
    if (ctx.user.roleId !== "dg") fail("Seul le DG règle les pages visibles.");
    if (input.role === "dg") fail("Le DG voit toujours toutes les pages.");
    if (isSubRole(input.role) && !(d.settings.subRoles ?? []).some((x) => x.id === input.role)) fail("Sous-rôle introuvable.");
    const paths = [...new Set(input.paths.filter((p) => /^\/[a-z0-9/-]*$/.test(p) && p !== "/" && !p.startsWith("/profil")))].slice(0, 200);
    d.settings.hiddenPages = { ...(d.settings.hiddenPages ?? {}), [input.role]: paths };
    audit(d, ctx, { module: "Administration", action: "Pages masquées", target: roleLabel(input.role), newValue: paths.join(", ") || "aucune" });
    return { message: paths.length ? `${paths.length} page(s) masquée(s) pour ${roleLabel(input.role)}.` : `Toutes les pages autorisées sont visibles pour ${roleLabel(input.role)}.` };
  });

export const resetRolePermissions: Service<{ role: RoleId }> = (db, ctx, { role }) =>
  produce(db, (d) => {
    if (ctx.user.roleId !== "dg") fail("Seul le DG modifie les autorisations.");
    const p = { ...(d.settings.permissions ?? {}) };
    delete p[role];
    d.settings.permissions = p;
    return { message: "Droits par défaut rétablis pour ce rôle." };
  });

export const setRoleLabel: Service<{ role: RoleId; label: string; description: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    if (ctx.user.roleId !== "dg") fail("Seul le DG renomme les rôles.");
    if (!input.label.trim()) fail("Nom du rôle requis.");
    if (isSubRole(input.role)) {
      const sr = must((d.settings.subRoles ?? []).find((x) => x.id === input.role), "Sous-rôle introuvable.");
      sr.label = input.label.trim();
      sr.description = input.description.trim();
      return { message: "Sous-rôle mis à jour." };
    }
    d.settings.roleLabels = { ...(d.settings.roleLabels ?? {}), [input.role]: { label: input.label.trim(), description: input.description.trim() } };
    return { message: "Rôle mis à jour." };
  });

export const setUserRole: Service<{ userId: string; roleId: RoleId; title?: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    if (ctx.user.roleId !== "dg") fail("Seul le DG attribue les rôles.");
    const u = must(d.users.find((x) => x.id === input.userId));
    if (u.id === ctx.user.id && input.roleId !== "dg") fail("Vous ne pouvez pas retirer votre propre rôle de DG.");
    if (input.roleId === "editeur") fail("Rôle réservé à l'éditeur de Cliva.");
    if (isSubRole(input.roleId) && !(d.settings.subRoles ?? []).some((x) => x.id === input.roleId)) fail("Sous-rôle introuvable.");
    if(u.roleId!==input.roleId&&d.settings.internalDuties)delete d.settings.internalDuties[u.id];
    u.roleId = input.roleId;
    if (input.title?.trim()) u.title = input.title.trim();
    audit(d, ctx, { module: "Administration", action: "Changement de rôle", target: `${u.name} → ${roleLabel(input.roleId)}` });
    return { message: `${u.name} : rôle mis à jour.` };
  });

/**
 * Sous-rôle : le DG part d'un rôle de base (ex. Assistant technique) et en ajuste les droits pour une partie de l'équipe
 * (ex. « Assistant pharmacie » : entre le stock et fait des devis sans voir les chiffres). Il garde les règles du rôle parent
 * (ce qu'un assistant peut ou non valider) ; seuls les droits par module changent.
 */
export const createSubRole: Service<{ parent: CoreRoleId; label: string; description?: string }, { id: RoleId }> = (db, ctx, input) =>
  produce(db, (d) => {
    if (ctx.user.roleId !== "dg") fail("Seul le DG crée des sous-rôles.");
    if (!SUBROLE_PARENTS.includes(input.parent)) fail("Ce rôle ne peut pas recevoir de sous-rôle.");
    const label = input.label.trim();
    if (!label) fail("Nom du sous-rôle requis.");
    const list = (d.settings.subRoles = d.settings.subRoles ?? []);
    if (list.some((x) => normalize(x.label) === normalize(label)) || (Object.keys(ROLE_LABELS) as CoreRoleId[]).some((r) => normalize(roleLabel(r)) === normalize(label))) fail("Un rôle porte déjà ce nom.");
    if (list.length >= 30) fail("30 sous-rôles au plus.");
    const id = `sr-${uid("r").slice(2)}` as `sr-${string}`;
    list.push({ id, parent: input.parent, label, description: input.description?.trim() ?? "", createdAt: ctx.now, createdById: ctx.user.id });
    // Point de départ : les droits actuels du rôle parent, que le DG ajuste ensuite case par case.
    const start: Record<string, string> = {};
    for (const m of Object.keys(MODULE_LABELS) as ModuleId[]) if (m !== "plateforme") start[m] = letters(input.parent, m);
    d.settings.permissions = { ...(d.settings.permissions ?? {}), [id]: start };
    audit(d, ctx, { module: "Administration", action: "Sous-rôle créé", target: `${label} (à partir de ${roleLabel(input.parent)})` });
    return { message: `Sous-rôle « ${label} » créé : ajustez ses droits.`, data: { id } };
  });

export const deleteSubRole: Service<{ id: RoleId }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    if (ctx.user.roleId !== "dg") fail("Seul le DG supprime des sous-rôles.");
    const sr = must((d.settings.subRoles ?? []).find((x) => x.id === id), "Sous-rôle introuvable.");
    const members = d.users.filter((u) => u.roleId === id);
    if (members.some((u) => u.active)) fail(`Ce sous-rôle a encore ${members.filter((u) => u.active).length} membre(s) : attribuez-leur un autre rôle d'abord.`);
    // Comptes désactivés : ils retrouvent le rôle parent.
    for (const u of members) u.roleId = sr.parent;
    d.settings.subRoles = (d.settings.subRoles ?? []).filter((x) => x.id !== id);
    const p = { ...(d.settings.permissions ?? {}) };
    delete p[id];
    d.settings.permissions = p;
    audit(d, ctx, { module: "Administration", action: "Sous-rôle supprimé", target: sr.label, reason: "Plus de membre actif" });
    return { message: `Sous-rôle « ${sr.label} » supprimé.` };
  });

export const saveCategories: Service<{ labels: Record<string, string>; details: Record<string, string[]>; expenseCategories: string[]; expenseDetails: Record<string, string[]>; productCategories?: string[]; reassign?: Record<string, string> }> = (db, ctx, input) =>
  produce(db, (d) => {
    if (ctx.user.roleId !== "dg") fail("Seul le DG modifie les catégories.");
    if (input.productCategories) {
      const list = [...new Set(input.productCategories.map((x) => x.trim()).filter(Boolean))];
      if (!list.length) fail("Gardez au moins une catégorie de produits.");
      // Une catégorie retirée qui contient des produits doit les transférer vers une catégorie gardée.
      let moved = 0;
      for (const p of d.products) {
        if (list.includes(p.category)) continue;
        const to = input.reassign?.[p.category];
        if (!to || !list.includes(to)) fail(`La catégorie « ${input.labels[p.category] || p.category} » contient encore des produits : choisissez où les déplacer.`);
        p.category = to;
        if (p.subCategory && !(input.details[to] ?? []).includes(p.subCategory)) p.subCategory = undefined;
        moved++;
      }
      for (const c of list) if (!input.labels[c]?.trim() && !/^(medicament|vaccin|antiparasitaire|consommable|aliment|materiel|complement|cmv|aliment_physiologique|aliment_entretien|aliment_dietetique)$/.test(c)) fail("Donnez un nom à chaque nouvelle catégorie.");
      d.settings.productCategories = list;
      if (moved) audit(d, ctx, { module: "Stock", action: "Catégories fusionnées", target: `${moved} produit(s) déplacé(s)` });
    }
    const exp = [...new Set(input.expenseCategories.map((x) => x.trim()).filter(Boolean))];
    if (!exp.length) fail("Au moins une catégorie de dépense.");
    const clean = (m: Record<string, string[]>) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, [...new Set(v.map((x) => x.trim()).filter(Boolean))]]));
    d.settings.categoryLabels = Object.fromEntries(Object.entries(input.labels).filter(([, v]) => v.trim()).map(([k, v]) => [k, v.trim()]));
    d.settings.categoryDetails = clean(input.details);
    d.settings.expenseCategories = exp;
    d.settings.expenseDetails = clean(Object.fromEntries(Object.entries(input.expenseDetails).filter(([k]) => exp.includes(k))));
    audit(d, ctx, { module: "Administration", action: "Catégories", target: "Catégories et précisions" });
    return { message: "Catégories enregistrées." };
  });

export const saveRevenueFamilies: Service<{ families: import("../types").RevenueFamily[] }> = (db, ctx, { families }) =>
  produce(db, (d) => {
    if (ctx.user.roleId !== "dg") fail("Seul le DG organise les familles de recettes.");
    const clean = families.map((f) => ({ ...f, name: f.name.trim(), keys: [...new Set(f.keys)], monthlyTarget: f.monthlyTarget && f.monthlyTarget > 0 ? f.monthlyTarget : undefined }));
    if (clean.some((f) => !f.name)) fail("Chaque famille doit avoir un nom.");
    if (new Set(clean.map((f) => f.name.toLowerCase())).size !== clean.length) fail("Deux familles portent le même nom.");
    // Une source n'appartient qu'à une seule famille.
    const seen = new Set<string>();
    for (const f of clean) f.keys = f.keys.filter((k) => (seen.has(k) ? false : (seen.add(k), true)));
    d.settings.revenueFamilies = clean;
    audit(d, ctx, { module: "Rapports", action: "Familles de recettes", target: `${clean.length} famille(s)` });
    return { message: "Familles de recettes enregistrées." };
  });

/** Publicité reçue de la console de l'éditeur. */
export interface EditorAd { id: string; title: string; sponsor: string; text?: string; image?: string; link?: string; placements: Announcement["placements"]; from?: string; to?: string }

/**
 * Publicités de l'éditeur reçues (serveur ou code de diffusion) : elles remplacent les précédentes ;
 * les vues et clics déjà comptés pour une même publicité sont gardés.
 */
export const syncEditorAds: Service<{ ads: EditorAd[] }> = (db, ctx, { ads }) =>
  produce(db, (d) => {
    const clean = ads.filter((a) => a && typeof a.id === "string" && (a.title || a.image)).slice(0, 30).map((a) => ({
      ...a,
      link: a.link && /^https:\/\//.test(a.link) ? a.link : undefined,
      placements: (a.placements ?? []).filter((p) => ["dashboard", "connexion", "pharmacie"].includes(p)) as Announcement["placements"],
    }));
    const old = new Map((d.announcements ?? []).filter((a) => a.fromEditor).map((a) => [a.id, a]));
    const mine = (d.announcements ?? []).filter((a) => !a.fromEditor);
    const received: Announcement[] = clean.map((a, i) => ({
      id: `ed-${a.id}`.slice(0, 60), kind: "pub", sponsor: a.sponsor?.slice(0, 80), title: (a.title ?? "").slice(0, 120), text: (a.text ?? "").slice(0, 400),
      imageDataUrl: typeof a.image === "string" && a.image.startsWith("data:image/") ? a.image : undefined, link: a.link, placements: a.placements.length ? a.placements : ["dashboard"],
      from: a.from, to: a.to, active: true, order: -100 + i, createdAt: old.get(`ed-${a.id}`)?.createdAt ?? ctx.now,
      views: old.get(`ed-${a.id}`)?.views ?? 0, clicks: old.get(`ed-${a.id}`)?.clicks ?? 0, platform: true, fromEditor: true,
    }));
    d.announcements = [...received, ...mine];
    d.settings.adsReceivedAt = ctx.now;
    return { message: received.length ? `${received.length} publicité(s) de l'éditeur reçue(s).` : "Aucune publicité de l'éditeur en ce moment." };
  });

/** Code de diffusion collé depuis la console (démonstration sans serveur). */
export const importEditorAdsCode: Service<{ code: string }> = (db, ctx, { code }) => {
  const raw = code.trim();
  if (!raw.startsWith("CLIVA-PUB.")) return { ok: false, error: "Ce n'est pas un code de diffusion Cliva." } as ReturnType<typeof syncEditorAds>;
  let data: { ads?: EditorAd[] };
  try {
    data = JSON.parse(decodeURIComponent(escape(atob(raw.slice("CLIVA-PUB.".length)))));
  } catch {
    return { ok: false, error: "Code illisible." } as ReturnType<typeof syncEditorAds>;
  }
  return syncEditorAds(db, ctx, { ads: Array.isArray(data.ads) ? data.ads : [] });
};

/** v106 : rayons de la pharmacie. Ajouter, renommer, masquer ; un rayon qui contient des articles ne se supprime pas. */
export const saveShelfSettings: Service<ShelfSettings> = (db, ctx, cfg) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "gerant"], "rayons de la pharmacie");
    const clean = (x: string, n = 60) => x.replace(/\s+/g, " ").trim().slice(0, n);
    const custom = (cfg.custom ?? []).map((s) => ({ key: s.key || `cus-${uid("r").slice(-6)}`, group: clean(s.group), label: clean(s.label) }));
    for (const s of custom) {
      if (!s.group) fail("Chaque rayon ajouté doit avoir un groupe (ex. Hygiène et soins).");
      if (!s.label) fail(`Rayon du groupe « ${s.group} » : donnez-lui un nom (ex. Chien, Toutes espèces).`);
    }
    const seen = new Set<string>();
    const base = shelvesFor({ renamed: cfg.renamed });
    for (const s of [...base, ...custom]) {
      const k = `${s.group.toLowerCase()}|${s.label.toLowerCase()}`;
      if (seen.has(k)) fail(`Le rayon « ${s.group} · ${s.label} » existe deux fois.`);
      seen.add(k);
    }
    const kept = new Set(custom.map((s) => s.key));
    const removed = (d.settings.shelves?.custom ?? []).filter((s) => !kept.has(s.key));
    for (const r of removed) {
      const n = d.products.filter((p) => p.shelf === r.key || (p.shelves ?? []).includes(r.key)).length;
      if (n) fail(`Le rayon « ${r.group} · ${r.label} » contient ${n} article(s) : déplacez-les ou masquez le rayon.`);
    }
    const renamed: Record<string, { group: string; label: string }> = {};
    for (const [k, v] of Object.entries(cfg.renamed ?? {})) {
      const orig = SHELVES.find((s) => s.key === k);
      if (!orig) continue;
      const g = clean(v.group), l = clean(v.label);
      if (g && l && (g !== orig.group || l !== orig.label)) renamed[k] = { group: g, label: l };
    }
    const all = new Set([...SHELVES.map((s) => s.key), ...custom.map((s) => s.key)]);
    const hidden = [...new Set(cfg.hidden ?? [])].filter((k) => all.has(k));
    d.settings.shelves = { custom: custom.length ? custom : undefined, renamed: Object.keys(renamed).length ? renamed : undefined, hidden: hidden.length ? hidden : undefined };
    audit(d, ctx, { module: "Pharmacie", action: "Rayons modifiés", target: `${custom.length} ajouté(s), ${Object.keys(renamed).length} renommé(s), ${hidden.length} masqué(s)` });
    return { message: "Rayons enregistrés." };
  });
