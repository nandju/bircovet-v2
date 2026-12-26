/**
 * Substitut cabinet de licence.ts (le système de licences de l'éditeur n'est pas
 * déployé chez BIRCOVET). Aucune clé, aucun écran : seul `activeFeatures` est
 * fourni, pour `docMention.ts`. Comme chez le Docteur, une clinique SANS licence
 * installée est en usage propre : toutes les fonctions sont réputées actives, la
 * mention « Document édité avec Cliva » est imprimée par défaut et la direction
 * peut la retirer dans les Paramètres. Une licence définie mais échue (grace
 * dépassée) ou révoquée n'active plus rien.
 */
export type FeatureKey = "marque_seule";
const ALL_FEATURES: FeatureKey[] = ["marque_seule"];

export interface LicencePayload {
  id: string;
  features?: string[];
  expiresAt?: string;
  graceDays?: number;
}

export function activeFeatures(p: LicencePayload | undefined, today: string, revoked?: string[]): Set<string> {
  if (!p) return new Set<string>(ALL_FEATURES);
  if (revoked?.includes(p.id)) return new Set<string>();
  if (p.expiresAt) {
    const end = new Date(`${p.expiresAt}T00:00:00Z`);
    end.setUTCDate(end.getUTCDate() + (p.graceDays ?? 0));
    if (today > end.toISOString().slice(0, 10)) return new Set<string>();
  }
  return new Set<string>(p.features ?? []);
}
