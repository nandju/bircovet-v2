/**
 * Consentements signés sur papier : on garde la trace (type, date, signataire) avec la photo du papier ou le lien du scan.
 */
import { uid } from "../format";
import type { SignedConsent } from "../types";
import { audit, fail, must, produce, requireRole, type Service } from "./core";

const ROLES = ["dg", "gerant", "associe", "vet", "vet_consultant", "assistant", "accueil"] as const;

export const addSignedConsent: Service<{ patientId: string; consent: Omit<SignedConsent, "id" | "byId" | "at"> }, string> = (db, ctx, { patientId, consent }) =>
  produce(db, (d) => {
    requireRole(ctx, [...ROLES], "enregistrer un consentement signé");
    const p = must(d.patients.find((x) => x.id === patientId), "Animal introuvable.");
    if (!consent.title.trim()) fail("Indiquez le type de consentement.");
    if (!consent.signedBy.trim()) fail("Indiquez qui a signé.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(consent.date)) fail("Date de signature invalide.");
    const url = consent.url?.trim();
    if (url && !/^https:\/\//.test(url)) fail("Le lien doit commencer par https://");
    if (!url && !consent.photo) fail("Ajoutez la photo du papier signé ou le lien du scan.");
    const id = uid("csg");
    p.signedConsents = [{ ...consent, title: consent.title.trim(), signedBy: consent.signedBy.trim(), url: url || undefined, note: consent.note?.trim() || undefined, id, byId: ctx.user.id, at: ctx.now }, ...(p.signedConsents ?? [])];
    audit(d, ctx, { module: "Patients", action: "Consentement signé enregistré", target: p.name, newValue: `${consent.title} · ${consent.date}` });
    return { message: "Consentement signé enregistré.", data: id };
  });

export const removeSignedConsent: Service<{ patientId: string; id: string; reason: string }> = (db, ctx, { patientId, id, reason }) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "gerant", "vet"], "retirer un consentement signé");
    if (!reason.trim()) fail("Motif requis.");
    const p = must(d.patients.find((x) => x.id === patientId), "Animal introuvable.");
    const c = must((p.signedConsents ?? []).find((x) => x.id === id), "Consentement introuvable.");
    p.signedConsents = (p.signedConsents ?? []).filter((x) => x.id !== id);
    audit(d, ctx, { module: "Patients", action: "Consentement signé retiré", target: p.name, oldValue: `${c.title} · ${c.date}`, reason });
    return { message: "Consentement retiré." };
  });
