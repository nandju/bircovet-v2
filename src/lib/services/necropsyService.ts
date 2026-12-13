/** Fiches d'autopsie : animal suivi, cadavre apporté ou sujets d'un lot d'élevage. */
import { uid } from "../format";
import type { Necropsy } from "../types";
import { audit, fail, must, nextCode, produce, requireRole, type Service } from "./core";

export const MAX_NECROPSY_PHOTOS = 40;
export const MAX_LESION_PHOTOS = 6;

export type NecropsyInput = Omit<Necropsy, "id" | "code" | "establishmentId" | "authorId" | "status" | "validatedAt">;

function check(d: { patients: { id: string; species: string }[]; farms: { id: string }[] }, i: NecropsyInput) {
  if (!i.species) fail("Espèce requise.");
  if (!(i.subjects >= 1)) fail("Au moins un sujet.");
  if (i.patientId) must(d.patients.find((p) => p.id === i.patientId), "Animal introuvable.");
  if (i.farmId) must(d.farms.find((f) => f.id === i.farmId), "Exploitation introuvable.");
  if (!i.patientId && !i.farmId && !i.subjectLabel?.trim() && !i.clientId) fail("Indiquez l'animal, le lot ou le cadavre autopsié.");
  const all = [...(i.photos ?? []), ...i.findings.flatMap((f) => f.photos ?? [])];
  if (all.length > MAX_NECROPSY_PHOTOS) fail(`${MAX_NECROPSY_PHOTOS} photos au plus par autopsie (lésions comprises).`);
  if (i.findings.some((f) => (f.photos?.length ?? 0) > MAX_LESION_PHOTOS)) fail(`${MAX_LESION_PHOTOS} photos au plus par organe.`);
  for (const p of all) if (!/^data:image\/(jpeg|png|webp);base64,/.test(p.dataUrl) || p.dataUrl.length > 600_000) fail("Photo invalide ou trop lourde : reprenez-la depuis Cliva.");
}

export const saveNecropsy: Service<NecropsyInput & { id?: string }, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "gerant", "vet", "vet_consultant", "assistant"], "autopsie");
    check(d, input);
    d.necropsies ??= [];
    const { id: existing, ...rest } = input;
    if (existing) {
      const n = must(d.necropsies.find((x) => x.id === existing), "Fiche introuvable.");
      if (n.status === "valide" && ctx.user.roleId !== "dg") fail("Fiche validée : seul le DG peut la modifier.");
      Object.assign(n, rest);
      audit(d, ctx, { module: "Consultations", action: "Autopsie modifiée", target: n.code });
      return { message: "Fiche d'autopsie enregistrée.", data: n.id };
    }
    const id = uid("nec");
    const code = nextCode(d, "necropsy", "AUT");
    d.necropsies.unshift({ ...rest, id, code, establishmentId: ctx.establishmentId, authorId: ctx.user.id, status: "brouillon" });
    audit(d, ctx, { module: "Consultations", action: "Autopsie créée", target: code });
    return { message: `Fiche d'autopsie ${code} créée.`, data: id };
  });

export const validateNecropsy: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "gerant", "vet", "vet_consultant"], "validation d'autopsie");
    const n = must((d.necropsies ?? []).find((x) => x.id === id));
    if (!n.conclusion.trim() && !n.hypotheses.trim()) fail("Ajoutez au moins des hypothèses ou une conclusion.");
    n.status = "valide";
    n.validatedAt = ctx.now;
    audit(d, ctx, { module: "Consultations", action: "Autopsie validée", target: n.code });
    return { message: "Autopsie validée." };
  });
