import { extendCoverage, linkAmount, pendingLinks } from "../platform";
import { isHttpUrl } from "../protocols";
import { addDays, uid } from "../format";
import type {
  ActionCtx,
  AdCampaign,
  DemoDB,
  PlatformClinic,
  PlatformOffer,
  PlatformState,
} from "../types";
import { fail, must, produce, type Service } from "./core";

function requireEditor(ctx: ActionCtx) {
  if (ctx.user.roleId !== "editeur")
    fail("Réservé à l'éditeur de la plateforme Cliva.");
}
const plat = (d: DemoDB): PlatformState =>
  must(d.platform, "Plateforme non initialisée.");

export type ClinicInput = Omit<
  PlatformClinic,
  "id" | "payments" | "usage" | "createdAt" | "isSelf"
> & { id?: string };

export const saveClinic: Service<ClinicInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireEditor(ctx);
    if (!input.name.trim()) fail("Nom de la clinique requis.");
    if (!(input.licencePrice >= 0) || !(input.maintenanceAmount >= 0))
      fail("Montants invalides.");
    const p = plat(d);
    const clean = {
      ...input,
      name: input.name.trim(),
      email: input.email.trim(),
      phone: input.phone.trim(),
    };
    if (input.id) {
      const c = must(p.clinics.find((x) => x.id === input.id));
      Object.assign(c, clean);
      return { message: "Clinique mise à jour.", data: c.id };
    }
    const id = uid("clin");
    p.clinics.push({
      ...clean,
      id,
      payments: [],
      usage: [],
      createdAt: ctx.now.slice(0, 10),
    });
    return { message: `${clean.name} ajoutée.`, data: id };
  });

type PayMethod = NonNullable<PlatformClinic["payments"][number]["method"]>;

/** Applique un encaissement à la fiche du cabinet (commun au paiement manuel et au paiement en ligne). */
function applyPayment(
  c: PlatformClinic,
  input: {
    kind: "licence" | "maintenance";
    amount: number;
    date: string;
    periods?: number;
    note?: string;
    method?: PayMethod;
    fee?: number;
    reference?: string;
  },
) {
  const pay = {
    id: uid("lpay"),
    date: input.date,
    amount: input.amount,
    kind: input.kind,
    note: input.note?.trim() || undefined,
    method: input.method,
    fee: input.fee || undefined,
    reference: input.reference,
  } as PlatformClinic["payments"][number];
  if (input.kind === "licence") {
    if (!c.soldAt) c.soldAt = pay.date;
    if (c.status === "prospect") c.status = "actif";
    // La vente de la licence ouvre la première période de maintenance si aucune n'existe.
    if (!c.paidUntil)
      c.paidUntil = extendCoverage({ ...c, paidUntil: undefined }, pay.date);
  } else {
    c.paidUntil = extendCoverage(c, pay.date, Math.max(1, input.periods ?? 1));
    pay.coversUntil = c.paidUntil;
    if (c.status === "suspendu") c.status = "actif";
  }
  c.payments.push(pay);
  return input.kind === "licence"
    ? "Paiement de licence enregistré."
    : `Maintenance prolongée jusqu'au ${c.paidUntil?.split("-").reverse().join("/")}.`;
}

/** Encaissement : licence (vente directe, éventuellement en plusieurs fois) ou maintenance (prolonge la couverture). */
export const recordPlatformPayment: Service<{
  clinicId: string;
  kind: "licence" | "maintenance";
  amount: number;
  date: string;
  periods?: number;
  note?: string;
  method?: PayMethod;
}> = (db, ctx, input) =>
  produce(db, (d) => {
    requireEditor(ctx);
    if (!(input.amount > 0)) fail("Montant requis.");
    const c = must(
      plat(d).clinics.find((x) => x.id === input.clinicId),
      "Clinique introuvable.",
    );
    return {
      message: applyPayment(c, {
        ...input,
        date: input.date || ctx.now.slice(0, 10),
      }),
    };
  });

/** L'éditeur, ou le DG du cabinet de cette démo pour sa propre maintenance. */
function linkActor(d: DemoDB, ctx: ActionCtx, clinicId: string) {
  const c = must(
    plat(d).clinics.find((x) => x.id === clinicId),
    "Clinique introuvable.",
  );
  const self = ctx.user.roleId === "dg" && !!c.isSelf;
  if (ctx.user.roleId !== "editeur" && !self)
    fail("Réservé à l'éditeur, ou au DG pour la maintenance de son cabinet.");
  return { c, self };
}

let linkSeq = 0;
function newLink(
  c: PlatformClinic,
  kind: "licence" | "maintenance",
  periods: number,
  amount: number,
  date: string,
  by: "editeur" | "clinique",
) {
  const reference = `CLV${Date.now().toString(36).toUpperCase()}${(++linkSeq).toString(36).toUpperCase()}`;
  const id = uid("plink");
  c.links = [
    ...(c.links ?? []),
    {
      id,
      kind,
      periods: kind === "maintenance" ? periods : 0,
      amount,
      reference,
      url: `https://paiement.simule.cliva/${reference}`,
      status: "en_attente",
      createdAt: date,
      createdBy: by,
    },
  ];
  return id;
}

/** Relance : un lien de maintenance pour chaque cabinet actif dont l'échéance tombe dans `days` jours (sans lien déjà en attente). */
export const remindDueClinics: Service<{ days: number }, number> = (
  db,
  ctx,
  { days },
) =>
  produce(db, (d) => {
    requireEditor(ctx);
    if (!plat(d).offer.online?.enabled)
      fail("Le paiement en ligne n'est pas activé (Console éditeur → Offre).");
    const limit = addDays(ctx.now.slice(0, 10), Math.max(0, Math.round(days)));
    const due = plat(d).clinics.filter(
      (c) =>
        !c.isSelf &&
        c.status === "actif" &&
        c.maintenanceAmount > 0 &&
        c.paidUntil &&
        c.paidUntil <= limit &&
        !pendingLinks(c).some((l) => l.kind === "maintenance"),
    );
    for (const c of due)
      newLink(
        c,
        "maintenance",
        1,
        c.maintenanceAmount,
        ctx.now.slice(0, 10),
        "editeur",
      );
    return {
      message: due.length
        ? `${due.length} lien(s) de paiement préparé(s) ; en production, chaque DG le reçoit par SMS ou WhatsApp.`
        : "Aucune échéance à relancer.",
      data: due.length,
    };
  });

/**
 * Lien de paiement en ligne (Mobile Money, carte) sur le compte marchand de l'éditeur.
 * En production, le serveur crée le lien chez l'intégrateur et constate le paiement par sa confirmation signée.
 */
export const createLicenceLink: Service<
  { clinicId: string; kind: "licence" | "maintenance"; periods?: number },
  string
> = (db, ctx, input) =>
  produce(db, (d) => {
    const { c, self } = linkActor(d, ctx, input.clinicId);
    const online = plat(d).offer.online;
    if (!online?.enabled)
      fail("Le paiement en ligne n'est pas activé (Console éditeur → Offre).");
    if (self && input.kind !== "maintenance")
      fail("Le cabinet ne peut payer en ligne que sa maintenance.");
    const periods = Math.max(1, Math.round(input.periods ?? 1));
    const amount = linkAmount(c, input.kind, periods);
    if (!(amount > 0))
      fail(
        input.kind === "licence"
          ? "La licence de ce cabinet est déjà réglée."
          : "Ce cabinet n'a pas de maintenance.",
      );
    if (pendingLinks(c).some((l) => l.kind === input.kind))
      fail(
        "Un lien de paiement est déjà en attente pour ce cabinet : annulez-le ou attendez le paiement.",
      );
    const id = newLink(
      c,
      input.kind,
      periods,
      amount,
      ctx.now.slice(0, 10),
      self ? "clinique" : "editeur",
    );
    return {
      message: self
        ? "Lien de paiement prêt : payez par Mobile Money ou carte."
        : "Lien créé : envoyez-le au DG du cabinet (SMS, WhatsApp).",
      data: id,
    };
  });

/** Démonstration : le client paie sur la page de l'intégrateur, la confirmation arrive. */
export const simulateLinkPaid: Service<{ clinicId: string; linkId: string }> = (
  db,
  ctx,
  input,
) =>
  produce(db, (d) => {
    const { c } = linkActor(d, ctx, input.clinicId);
    const l = must(
      c.links?.find((x) => x.id === input.linkId),
      "Lien introuvable.",
    );
    if (l.status !== "en_attente") fail("Ce lien n'est plus en attente.");
    const rate = plat(d).offer.online?.feeRate ?? 0;
    const date = ctx.now.slice(0, 10);
    l.status = "paye";
    l.paidAt = date;
    l.fee = Math.round((l.amount * rate) / 100);
    const msg = applyPayment(c, {
      kind: l.kind,
      amount: l.amount,
      date,
      periods: l.periods,
      method: "en_ligne",
      fee: l.fee,
      reference: l.reference,
      note: `Paiement en ligne ${l.reference}`,
    });
    return { message: `Paiement reçu (simulation). ${msg}` };
  });

export const cancelLicenceLink: Service<{
  clinicId: string;
  linkId: string;
}> = (db, ctx, input) =>
  produce(db, (d) => {
    const { c } = linkActor(d, ctx, input.clinicId);
    const l = must(
      c.links?.find((x) => x.id === input.linkId),
      "Lien introuvable.",
    );
    if (l.status !== "en_attente") fail("Ce lien n'est plus en attente.");
    l.status = "annule";
    return { message: "Lien annulé." };
  });

export const setClinicStatus: Service<{
  id: string;
  status: PlatformClinic["status"];
  note?: string;
}> = (db, ctx, { id, status, note }) =>
  produce(db, (d) => {
    requireEditor(ctx);
    const c = must(plat(d).clinics.find((x) => x.id === id));
    if (status === "suspendu" && !note?.trim())
      fail("Indiquez le motif de la suspension.");
    c.status = status;
    if (note?.trim())
      c.notes = `${c.notes ? `${c.notes}\n` : ""}${ctx.now.slice(0, 10)} : ${note.trim()}`;
    return {
      message:
        status === "suspendu"
          ? "Clinique suspendue (le support et les mises à jour sont arrêtés ; ses données restent les siennes)."
          : "Clinique réactivée.",
    };
  });

export type CampaignInput = Omit<AdCampaign, "id" | "stats" | "createdAt"> & {
  id?: string;
};

export const saveCampaign: Service<CampaignInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireEditor(ctx);
    if (!input.title.trim()) fail("Titre requis.");
    if (!input.placements.length) fail("Choisissez au moins un emplacement.");
    if (input.link && !input.link.startsWith("/") && !isHttpUrl(input.link))
      fail("Lien invalide (https://… ou une page de l'application).");
    if (input.from && input.to && input.to < input.from)
      fail("La date de fin précède la date de début.");
    const p = plat(d);
    const clean = {
      ...input,
      title: input.title.trim(),
      sponsor: input.sponsor.trim(),
      text: input.text.trim(),
      link: input.link?.trim() || undefined,
    };
    if (input.id) {
      const c = must(p.campaigns.find((x) => x.id === input.id));
      Object.assign(c, clean);
      return { message: "Campagne mise à jour.", data: c.id };
    }
    const id = uid("cmp");
    p.campaigns.unshift({
      ...clean,
      id,
      stats: {},
      createdAt: ctx.now.slice(0, 10),
    });
    return {
      message: "Campagne créée : elle s'affiche dans les cliniques ciblées.",
      data: id,
    };
  });

export const deleteCampaign: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    requireEditor(ctx);
    const p = plat(d);
    p.campaigns = p.campaigns.filter((c) => c.id !== id);
    return { message: "Campagne supprimée." };
  });

/** Vue ou clic d'une campagne dans une clinique (comptage seulement). */
export const trackCampaign: Service<{
  id: string;
  clinicId: string;
  kind: "view" | "click";
}> = (db, _ctx, { id, clinicId, kind }) =>
  produce(db, (d) => {
    const c = d.platform?.campaigns.find((x) => x.id === id);
    if (!c) return;
    const s = (c.stats[clinicId] = c.stats[clinicId] ?? {
      views: 0,
      clicks: 0,
    });
    if (kind === "view") s.views += 1;
    else s.clicks += 1;
  });

export const saveOffer: Service<PlatformOffer> = (db, ctx, input) =>
  produce(db, (d) => {
    requireEditor(ctx);
    if (!(input.licencePrice >= 0) || !(input.maintenanceAmount >= 0))
      fail("Montants invalides.");
    if (
      input.online &&
      !(input.online.feeRate >= 0 && input.online.feeRate <= 10)
    )
      fail("Taux de frais invalide (0 à 10 %).");
    plat(d).offer = {
      ...input,
      graceDays: Math.max(0, Math.round(input.graceDays)),
    };
    return {
      message: "Offre enregistrée : elle sert de base aux nouvelles cliniques.",
    };
  });
