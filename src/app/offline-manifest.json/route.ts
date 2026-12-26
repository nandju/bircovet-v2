import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

/** Chargement à la demande (ex. table Ciqual, 1,1 Mo) : jamais préchargé — le
 *  précache garde l'interface de base, pas les données consultées rarement.
 *  Le chunk qui l'embarque est repéré par le libellé de version du fichier. */
const LAZY_MARKERS = ["Ciqual 2025 (Anses"];
function isLazyChunk(absPath: string): boolean {
  if (!absPath.endsWith(".js")) return false;
  try {
    const c = readFileSync(absPath, "utf8");
    return LAZY_MARKERS.some((m) => c.includes(m));
  } catch {
    return false;
  }
}

/**
 * Manifeste hors ligne lu par public/sw.js : identifiant du build, routes de
 * l'application (tirées du manifeste du build Next) et fichiers /_next/static.
 * Calculé UNE fois au build (statique) : le service worker précharge ces pages
 * (HTML + charge RSC) et ces fichiers, et refait le préchargement quand
 * l'identifiant de build change (nouveau déploiement).
 */
export const dynamic = "force-static";

const NEXT_DIR = path.join(/* turbopackIgnore: true */ process.cwd(), ".next");

function listFiles(dir: string, base: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? listFiles(path.join(dir, e.name), `${base}/${e.name}`)
      : e.name.endsWith(".map") || isLazyChunk(path.join(dir, e.name))
        ? []
        : [`${base}/${e.name}`],
  );
}

export function GET() {
  let buildId = "inconnu";
  let routes: string[] = [];
  let assets: string[] = [];
  try {
    buildId = readFileSync(path.join(NEXT_DIR, "BUILD_ID"), "utf8").trim();
    const manifest = JSON.parse(readFileSync(path.join(NEXT_DIR, "app-path-routes-manifest.json"), "utf8")) as Record<string, string>;
    // Pages localisées uniquement (/[locale]/…) ; préfixe retiré (localePrefix: "never").
    routes = [...new Set(Object.values(manifest).filter((r) => r === "/[locale]" || r.startsWith("/[locale]/")).map((r) => r.slice("/[locale]".length) || "/"))].sort();
    assets = listFiles(path.join(NEXT_DIR, "static"), "/_next/static");
  } catch {
    /* build incomplet : le service worker se contente de mettre en cache les pages visitées */
  }
  return Response.json({ buildId, routes, assets });
}
