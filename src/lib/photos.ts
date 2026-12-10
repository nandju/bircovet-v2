import type { AttachedPhoto } from "./types";

/** Nettoie des photos reçues (images seulement, nombre limité, légende courte). */
export function cleanPhotos(list: AttachedPhoto[] | undefined, max = 12): AttachedPhoto[] {
  return (list ?? [])
    .filter((p) => typeof p.dataUrl === "string" && p.dataUrl.startsWith("data:image/"))
    .slice(0, max)
    .map((p) => ({ id: p.id, dataUrl: p.dataUrl, caption: (p.caption ?? "").slice(0, 120), at: p.at }));
}
