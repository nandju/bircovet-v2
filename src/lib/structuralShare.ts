/**
 * Partage structurel : reconstruit `next` en réutilisant les références de
 * `prev` pour toutes les parties strictement identiques. Après un
 * rechargement de l'état serveur, les fiches et listes NON modifiées gardent
 * donc la même identité d'objet — les useEffect des formulaires ouverts ne
 * se déclenchent pas et la saisie en cours est préservée.
 *
 * L'état ne contient que du JSON (objets, tableaux, chaînes, nombres) :
 * l'égalité structurelle suffit.
 */
export function structuralShare<T>(prev: T, next: T): T {
  if (prev === next) return prev;
  if (typeof prev !== "object" || typeof next !== "object" || prev === null || next === null) return next;
  if (Array.isArray(prev) !== Array.isArray(next)) return next;
  if (Array.isArray(prev) && Array.isArray(next)) {
    // Les collections métier sont des listes de fiches à identifiant, souvent
    // insérées en tête : la correspondance se fait par « id » (sinon l'index).
    const byId = new Map<string, unknown>();
    let keyed = next.length > 0;
    for (const item of prev) {
      if (item && typeof item === "object" && typeof (item as { id?: unknown }).id === "string") byId.set((item as { id: string }).id, item);
    }
    for (const item of next) {
      if (!(item && typeof item === "object" && typeof (item as { id?: unknown }).id === "string")) { keyed = false; break; }
    }
    if (keyed && byId.size > 0) {
      let same = prev.length === next.length;
      const arr = next.map((v, i) => {
        const old = byId.get((v as { id: string }).id);
        const shared = old !== undefined ? structuralShare(old, v) : v;
        if (shared !== prev[i]) same = false;
        return shared;
      });
      return (same ? prev : arr) as T;
    }
    let same = prev.length === next.length;
    const arr = next.map((v, i) => {
      if (i >= prev.length) { same = false; return v; }
      const shared = structuralShare(prev[i], v);
      if (shared !== prev[i]) same = false;
      return shared;
    });
    return (same ? prev : arr) as T;
  }
  const keysA = Object.keys(prev as object);
  const keysB = Object.keys(next as object);
  if (keysA.length !== keysB.length) {
    // Clés différentes : partage propriété par propriété.
    const out: Record<string, unknown> = {};
    const rec = prev as Record<string, unknown>;
    for (const k of keysB) out[k] = k in rec ? structuralShare(rec[k], (next as Record<string, unknown>)[k]) : (next as Record<string, unknown>)[k];
    return out as T;
  }
  let same = true;
  const out: Record<string, unknown> = {};
  const recA = prev as Record<string, unknown>;
  const recB = next as Record<string, unknown>;
  for (const k of keysB) {
    if (!(k in recA)) { same = false; out[k] = recB[k]; continue; }
    const shared = structuralShare(recA[k], recB[k]);
    if (shared !== recA[k]) same = false;
    out[k] = shared;
  }
  return (same ? prev : out) as T;
}
