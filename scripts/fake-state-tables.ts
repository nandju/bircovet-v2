// Faux client Prisma en mémoire simulant les tables d'état (S7), pour tester
// clinic-tables.ts sans base. jsonb = clone JSON (undefined supprimé), les
// colonnes bigint sont préservées. Reproduit les formes d'appel utilisées :
// findMany/findUnique/createMany/update/upsert/deleteMany/count.
import { COLLECTIONS, KV_TABLES, SINGLETONS } from "../apps/api/src/state/table-spec";
import { delegateName } from "../apps/api/src/state/table-map";

export function fakeTables() {
  const entityModels = new Set<string>(COLLECTIONS.map((c) => c.model));
  const singleModels = new Set<string>(SINGLETONS.map((s) => s.model));
  const kvModels = new Set<string>(KV_TABLES.map((k) => k.model));
  const store = new Map<string, Map<string, Record<string, unknown>>>();
  const tbl = (m: string) => {
    let t = store.get(m);
    if (!t) { t = new Map(); store.set(m, t); }
    return t;
  };
  const pkOf = (m: string, w: { clinicId?: string; id?: string; key?: string; clinicId_id?: { clinicId: string; id: string } }) =>
    singleModels.has(m) ? `${w.clinicId}` : `${w.clinicId_id?.clinicId ?? w.clinicId}|${w.clinicId_id?.id ?? w.id ?? w.key}`;
  // Clone façon jsonb (undefined supprimé) en préservant les colonnes bigint.
  const j = <T,>(v: T): T =>
    JSON.parse(
      JSON.stringify(v, (_k, x) => (typeof x === "bigint" ? `\0b:${x.toString()}` : x)),
      (_k, x) => (typeof x === "string" && x.startsWith("\0b:") ? BigInt(x.slice(3)) : x),
    ) as T;
  const match = (row: Record<string, unknown>, where: Record<string, unknown> = {}): boolean =>
    Object.entries(where).every(([k, v]) => {
      if (k === "OR" || v === undefined) return true;
      if (typeof v === "object" && v !== null && "in" in v) return (v as { in: unknown[] }).in.includes(row[k]);
      return row[k] === v;
    });
  const make = (model: string) => ({
    findMany: async (args: { where?: Record<string, unknown>; orderBy?: { position?: string }; select?: Record<string, boolean> } = {}) => {
      let rows = [...tbl(model).values()].filter((r) => match(r, args.where));
      if (args.orderBy?.position) rows = rows.slice().sort((a, b) => Number(a.position) - Number(b.position));
      if (args.select) rows = rows.map((r) => Object.fromEntries(Object.entries(args.select!).filter(([, on]) => on).map(([k]) => [k, r[k]])));
      return j(rows);
    },
    findUnique: async (args: { where: Record<string, unknown>; select?: Record<string, boolean> }) => {
      const row = tbl(model).get(pkOf(model, args.where as { clinicId: string }));
      if (!row) return null;
      return j(args.select ? Object.fromEntries(Object.entries(args.select).filter(([, on]) => on).map(([k]) => [k, row[k]])) : row);
    },
    createMany: async (args: { data: Record<string, unknown>[] }) => {
      for (const row of args.data) tbl(model).set(pkOf(model, row as { clinicId: string }), j(row));
      return { count: args.data.length };
    },
    update: async (args: { where: { clinicId_id: { clinicId: string; id: string } }; data: Record<string, unknown> }) => {
      const key = pkOf(model, args.where.clinicId_id);
      tbl(model).set(key, j({ ...tbl(model).get(key), ...args.data }));
      return tbl(model).get(key);
    },
    upsert: async (args: { where: { clinicId: string }; update: Record<string, unknown>; create: Record<string, unknown> }) => {
      const key = pkOf(model, args.where);
      const cur = tbl(model).get(key);
      tbl(model).set(key, j(cur ? { ...cur, ...args.update } : args.create));
      return tbl(model).get(key);
    },
    deleteMany: async (args: { where?: Record<string, unknown> } = {}) => {
      let n = 0;
      for (const [k, r] of tbl(model)) if (match(r, args.where)) { tbl(model).delete(k); n++; }
      return { count: n };
    },
    count: async (args: { where?: Record<string, unknown> } = {}) =>
      [...tbl(model).values()].filter((r) => match(r, args.where)).length,
  });
  const client: Record<string, unknown> = {};
  for (const m of [...entityModels, ...singleModels, ...kvModels]) client[delegateName(m)] = make(m);
  return client as never;
}
