export const MAX_LOGO_SIZE = 400 * 1024;

/** Lit et vérifie le fichier du logo (gardé dans les paramètres de la clinique). */
export async function readLogo(file?: File): Promise<{ dataUrl?: string; error?: string }> {
  if (!file) return {};
  if (!["image/png", "image/jpeg", "image/webp", "image/svg+xml"].includes(file.type)) return { error: "Format non pris en charge : PNG, JPG, WebP ou SVG." };
  if (file.size > MAX_LOGO_SIZE) return { error: "Fichier trop lourd : 400 Ko maximum." };
  return new Promise((ok) => {
    const r = new FileReader();
    r.onload = () => ok({ dataUrl: String(r.result) });
    r.onerror = () => ok({ error: "Image illisible." });
    r.readAsDataURL(file);
  });
}
