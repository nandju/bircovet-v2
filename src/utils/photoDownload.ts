import { downloadBlob } from "./export";
import { makeZip } from "./zip";

type Ph = { dataUrl: string; caption?: string };

function bytesOf(dataUrl: string): { data: Uint8Array; ext: string } {
  const [head, b64] = dataUrl.split(",");
  const ext = /image\/png/.test(head ?? "") ? "png" : /image\/webp/.test(head ?? "") ? "webp" : "jpg";
  const bin = atob(b64 ?? "");
  const data = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) data[i] = bin.charCodeAt(i);
  return { data, ext };
}

/** Nom de fichier lisible à partir de la légende (sans accents ni signes). */
export function photoFileName(base: string, i: number, caption?: string) {
  const slug = (s: string) => s.replace(/æ/g, "ae").replace(/Æ/g, "Ae").replace(/œ/g, "oe").replace(/Œ/g, "Oe").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50);
  return [slug(base) || "photo", String(i + 1).padStart(2, "0"), caption ? slug(caption) : ""].filter(Boolean).join("_");
}

export function downloadPhoto(ph: Ph, base: string, i = 0) {
  const { data, ext } = bytesOf(ph.dataUrl);
  downloadBlob(new Blob([data as BlobPart], { type: ext === "png" ? "image/png" : "image/jpeg" }), `${photoFileName(base, i, ph.caption)}.${ext === "webp" ? "jpg" : ext}`);
}

/** Toutes les photos d'un dossier dans un seul fichier .zip. */
export function downloadPhotosZip(list: Ph[], base: string) {
  if (!list.length) return;
  if (list.length === 1) return downloadPhoto(list[0]!, base, 0);
  const files = list.map((ph, i) => {
    const { data, ext } = bytesOf(ph.dataUrl);
    return { name: `${photoFileName(base, i, ph.caption)}.${ext}`, data };
  });
  downloadBlob(makeZip(files), `${photoFileName(base, 0).replace(/_01$/, "")}_photos.zip`);
}
