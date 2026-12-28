/** v121 : réglage d'ouverture reçu de l'éditeur et avis sur les fonctions à l'essai. */
import { cleanPolicy, RATING_LABEL, type OpeningPolicy, type PilotFeedback, type Rating } from "../opening";
import { APP_VERSION } from "../incidents";
import { uid } from "../format";
import { roleLabel } from "../permissions";
import { audit, fail, produce, requireRole, type Service } from "./core";

/** La signature est vérifiée avant l'appel (clé publique de l'éditeur). */
export const installOpening: Service<{ policy: OpeningPolicy }, boolean> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "réglage de l'éditeur");
    const p = cleanPolicy(input.policy);
    if (!p) return fail("Réglage illisible.");
    const mine = (d.settings.licence?.payload as { clinicId?: string } | undefined)?.clinicId ?? d.settings.opening?.policy.clinicId;
    if (mine && mine !== p.clinicId) fail("Ce réglage est destiné à une autre clinique.");
    const prev = d.settings.opening?.policy;
    if (prev && p.issuedAt < prev.issuedAt) fail("Ce réglage est plus ancien que celui déjà installé.");
    if (prev?.issuedAt === p.issuedAt) return { message: "Ce réglage est déjà installé.", data: false };
    d.settings.opening = { policy: p, installedAt: ctx.now };
    audit(d, ctx, { module: "Administration", action: "Réglage de l'éditeur installé", target: `${p.closed.length} élément(s) fermé(s), ${p.pilots.length} à l'essai` });
    return { message: "Réglage de l'éditeur installé : le menu est à jour.", data: true };
  });

export const sendPilotFeedback: Service<{ entryId: string; label: string; rating: Rating; text: string }, PilotFeedback> = (db, ctx, input) =>
  produce(db, (d) => {
    if (!d.settings.opening?.policy.pilots.some((p) => p.id === input.entryId)) fail("Cette fonction n'est plus à l'essai.");
    if (!(input.rating in RATING_LABEL)) fail("Choisissez une réponse.");
    const text = input.text.trim();
    if (input.rating !== "bien" && !text) fail("Dites en quelques mots ce qui ne va pas.");
    if (text.length > 2000) fail("Message trop long (2 000 caractères au plus).");
    const f: PilotFeedback = { id: uid("avis"), entryId: input.entryId, label: input.label, rating: input.rating, text, at: new Date(ctx.now).toISOString(), appVersion: APP_VERSION, clinicId: d.settings.opening?.policy.clinicId ?? "", clinicName: d.settings.clinicName, role: roleLabel(ctx.user.roleId) };
    (d.pilotFeedback = d.pilotFeedback ?? []).unshift(f);
    d.pilotFeedback = d.pilotFeedback.slice(0, 200);
    return { message: "Merci, votre avis est enregistré.", data: f };
  });
export const markFeedbackSent: Service<{ ids: string[] }> = (db, ctx, input) =>
  produce(db, (d) => {
    for (const f of d.pilotFeedback ?? []) if (input.ids.includes(f.id)) f.sentAt = ctx.now;
  });
