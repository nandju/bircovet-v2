import type { Client, DemoDB, Settings } from "./types";

/** Classement manuel des clients (1 à 5), décidé par la clinique. Usage interne : jamais imprimé ni envoyé au client. */
export type StarLevel = 1 | 2 | 3 | 4 | 5;
export interface StarSettings {
  symbol: string;
  /** Noms des niveaux, du 1er au 5e. */
  labels: string[];
}
export const STAR_SYMBOLS = ["★", "♥", "◆", "●", "👑"];
export const DEFAULT_STARS: StarSettings = { symbol: "★", labels: ["À fidéliser", "Régulier", "Fidèle", "Premium", "VIP"] };

export function starSettings(s: Pick<Settings, "clientStars"> | undefined): StarSettings {
  const c = s?.clientStars;
  return { symbol: c?.symbol || DEFAULT_STARS.symbol, labels: DEFAULT_STARS.labels.map((d, i) => c?.labels?.[i]?.trim() || d) };
}
export const starCount = (c?: Pick<Client, "stars"> | null) => (c?.stars && c.stars >= 1 && c.stars <= 5 ? Math.floor(c.stars) : 0);
/** « ★★★ » à placer près du nom dans une liste déroulante. */
export function starText(db: Pick<DemoDB, "settings">, c?: Pick<Client, "stars"> | null) {
  const n = starCount(c);
  return n ? starSettings(db.settings).symbol.repeat(n) : "";
}
