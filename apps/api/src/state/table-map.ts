// Fonctions pures de correspondance DemoDB ↔ lignes SQL.
// Aucun accès base ici : produit et consomme des objets simples, ce qui
// permet de tester la correspondance en entier sans base (test:rules).
import { COLLECTIONS, type CollectionSpec, type ScalarKind } from "./table-spec";

/** Champ pointé : "a.b.0.c" (index de tableau accepté). */
function dig(obj: unknown, path: string): unknown {
  let cur = obj;
  for (const part of path.split(".")) {
    if (cur == null || typeof cur !== "object") return undefined;
    cur = (cur as Record<string, unknown>)[part];
  }
  return cur;
}

const toText = (v: unknown): string | null => (typeof v === "string" && v !== "" ? v : null);
const toNum = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const toBool = (v: unknown): boolean | null => (typeof v === "boolean" ? v : null);
const toDate = (v: unknown): Date | null => {
  if (typeof v !== "string" || !v) return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : new Date(t);
};

const scalarValue = (kind: ScalarKind, v: unknown): unknown => {
  switch (kind) {
    case "text": return toText(v);
    case "int": { const n = toNum(v); return n === null ? null : Math.trunc(n); }
    case "float": return toNum(v);
    case "date": return toDate(v);
    case "bool": return toBool(v);
  }
};

/** snake_case SQL → camelCase du modèle Prisma (client_id → clientId). */
export const snakeToCamel = (s: string): string => s.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());

/** Délégué Prisma d'un modèle : DataClient → dataClient. */
export const delegateName = (model: string): string => model.charAt(0).toLowerCase() + model.slice(1);

// Candidats « auteur de la création » par ordre de préférence — le métier
// utilise des noms variés (authorId, requestedById, userId…).
const CREATED_BY_CANDIDATES = [
  "createdById", "authorId", "requestedById", "openedById", "preparedById",
  "addedById", "byId", "assignedById", "userId", "ownerId", "leaderId", "vetId",
];
const pickText = (entity: Record<string, unknown>, names: string[]): string | null => {
  for (const n of names) {
    const v = toText(entity[n]);
    if (v !== null) return v;
  }
  return null;
};

/** Identifiant d'une entité (« id » ou le champ idField de la collection). */
export const idOf = (spec: CollectionSpec, e: unknown): string => String((e as Record<string, unknown>)[spec.idField ?? "id"]);

type RowEntity = Record<string, unknown>;
const isRecord = (v: unknown): v is RowEntity => v !== null && typeof v === "object" && !Array.isArray(v);

/**
 * Entités d'une collection : le tableau tel quel, ou l'objet unique
 * (spec.objectRow) replié en une seule ligne dont l'id est synthétique.
 */
export const entitiesOf = (spec: CollectionSpec, v: unknown): RowEntity[] =>
  Array.isArray(v) ? (v as RowEntity[]) : spec.objectRow && isRecord(v) ? [{ ...v, id: spec.objectRow }] : [];

/** `data` stockée : l'entité sans l'id synthétique d'une ligne-objet. */
const dataOf = (spec: CollectionSpec, e: RowEntity): RowEntity =>
  spec.objectRow ? Object.fromEntries(Object.entries(e).filter(([k]) => k !== "id")) : e;

/** Ensembles d'identifiants des collections du NOUVEL état (résolution des FK). */
export type RefSets = ReadonlyMap<string, ReadonlySet<string>>;

export function buildRefSets(db: Record<string, unknown>): RefSets {
  const sets = new Map<string, Set<string>>();
  for (const spec of COLLECTIONS) {
    sets.set(spec.table, new Set(entitiesOf(spec, db[spec.key]).map((e) => idOf(spec, e))));
  }
  return sets;
}

/** Entité → ligne SQL (noms de champs = modèles Prisma, pas les colonnes SQL). */
export function entityToRow(
  spec: CollectionSpec,
  clinicId: string,
  entity: Record<string, unknown>,
  position: number,
  refSets: RefSets,
): Record<string, unknown> {
  const row: Record<string, unknown> = {
    clinicId,
    id: idOf(spec, entity),
    position,
    createdAt: toDate(entity.createdAt),
    createdBy: pickText(entity, CREATED_BY_CANDIDATES),
    updatedAt: toDate(entity.updatedAt),
    updatedBy: pickText(entity, ["updatedById"]),
    // deletedAt : suppression logique quand le métier la prévoit : closedAt des comptes de trésorerie, deletedAt de la
    // corbeille (moment où l'élément a été supprimé), deleted.at d'un article masqué (supprimé mais déjà utilisé :
    // la ligne reste dans « products », seul deleted_at la distingue — NULL = article vivant).
    deletedAt: toDate(entity.deletedAt ?? entity.closedAt ?? dig(entity, "deleted.at")),
    data: dataOf(spec, entity),
  };
  for (const s of spec.scalars) row[snakeToCamel(s.column)] = scalarValue(s.kind, dig(entity, s.field));
  for (const f of spec.fks) {
    const v = dig(entity, f.field);
    row[snakeToCamel(f.column)] = typeof v === "string" && refSets.get(f.ref)?.has(v) ? v : null;
  }
  return row;
}

export interface CollectionDiff {
  inserts: Record<string, unknown>[];
  updates: Record<string, unknown>[];
  deleteIds: string[];
}

/** Différence entre l'ancienne et la nouvelle collection (par id). */
export function diffEntities(
  spec: CollectionSpec,
  clinicId: string,
  oldArr: unknown,
  newArr: unknown,
  refSets: RefSets,
): CollectionDiff {
  const before = entitiesOf(spec, oldArr);
  const after = entitiesOf(spec, newArr);
  const oldById = new Map(before.map((e, i) => [idOf(spec, e), { e, i }]));
  const inserts: Record<string, unknown>[] = [];
  const updates: Record<string, unknown>[] = [];
  after.forEach((e, position) => {
    const prev = oldById.get(idOf(spec, e));
    const changed = !prev || prev.i !== position || JSON.stringify(prev.e) !== JSON.stringify(e);
    if (!prev) inserts.push(entityToRow(spec, clinicId, e, position, refSets));
    else if (changed) updates.push(entityToRow(spec, clinicId, e, position, refSets));
  });
  const newIds = new Set(after.map((e) => idOf(spec, e)));
  const deleteIds = before.filter((e) => !newIds.has(idOf(spec, e))).map((e) => idOf(spec, e));
  return { inserts, updates, deleteIds };
}

/** Différence de TOUT l'état, collection par collection. */
export function diffState(
  clinicId: string,
  before: Record<string, unknown>,
  after: Record<string, unknown>,
): Map<CollectionSpec, CollectionDiff> {
  const refSets = buildRefSets(after);
  const out = new Map<CollectionSpec, CollectionDiff>();
  for (const spec of COLLECTIONS) {
    const d = diffEntities(spec, clinicId, before[spec.key], after[spec.key], refSets);
    if (d.inserts.length || d.updates.length || d.deleteIds.length) out.set(spec, d);
  }
  return out;
}
