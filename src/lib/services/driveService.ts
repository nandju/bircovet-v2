/** v101 : dossiers Drive de la clinique (Paramètres) et liens Drive posés sur une consultation, un séjour, un élevage. */
import { DRIVE_FOLDERS, isDriveUrl } from "../driveFolders";
import { audit, fail, must, produce, requireRole, type Service } from "./core";

export const setDriveFolders: Service<Partial<Record<string, string>>> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "dossiers Drive");
    const out: Record<string, string> = {};
    for (const f of DRIVE_FOLDERS) {
      const v = input[f.key]?.trim();
      if (!v) continue;
      if (!isDriveUrl(v)) fail(`${f.label} : collez le lien du dossier Google Drive (https://drive.google.com/…).`);
      out[f.key] = v;
    }
    d.settings.driveFolders = out;
    audit(d, ctx, { module: "Administration", action: "Dossiers Drive enregistrés", target: `${Object.keys(out).length} dossier(s)` });
    return { message: `${Object.keys(out).length} dossier(s) Drive enregistré(s).` };
  });

export type DriveLinkTarget = "consultation" | "hospitalisation" | "exploitation";

/**
 * Pose ou retire le lien Drive d'une fiche. Permis même sur une consultation validée : le lien ne change pas le contenu
 * médical, et la modification est tracée.
 */
export const setDriveLink: Service<{ target: DriveLinkTarget; id: string; url: string }> = (db, ctx, { target, id, url }) =>
  produce(db, (d) => {
    const u = url.trim();
    if (u && !/^https:\/\/\S+$/i.test(u)) fail("Le lien doit commencer par https:// (copiez-le depuis « Partager › Copier le lien »).");
    if (target === "consultation") {
      const c = must(d.consultations.find((x) => x.id === id), "Consultation introuvable.");
      const old = c.paperScanUrl;
      c.paperScanUrl = u || undefined;
      audit(d, ctx, { module: "Consultations", action: u ? "Fiche papier scannée liée" : "Lien de la fiche papier retiré", target: c.code, oldValue: old, newValue: u || undefined });
    } else if (target === "hospitalisation") {
      const h = must(d.hospitalizations?.find((x) => x.id === id), "Hospitalisation introuvable.");
      h.driveUrl = u || undefined;
      audit(d, ctx, { module: "Hospitalisation", action: u ? "Dossier Drive lié" : "Lien Drive retiré", target: h.code });
    } else {
      const f = must(d.farms.find((x) => x.id === id), "Exploitation introuvable.");
      f.driveUrl = u || undefined;
      audit(d, ctx, { module: "Exploitations", action: u ? "Dossier Drive lié" : "Lien Drive retiré", target: f.code });
    }
    return { message: u ? "Lien enregistré." : "Lien retiré." };
  });
