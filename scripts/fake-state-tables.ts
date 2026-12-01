// Faux client Prisma en mémoire simulant les tables d'état (S7), pour tester
// clinic-tables.ts sans base. jsonb = clone JSON (undefined supprimé), les
// colonnes bigint sont préservées. Reproduit les formes d'appel utilisées :
// findMany/findUnique/createMany/update/upsert/deleteMany/count.
import { COLLECTIONS, KV_TABLES, SINGLETONS } from "../apps/api/src/state/table-spec";
import { delegateName, snakeToCamel } from "../apps/api/src/state/table-map";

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
  // Simule la requête UNION ALL de loadStateFromTables : toutes les lignes
  // étiquetées par collection, préfixes « sg: » (singletons) et « kv: ».
  client.$queryRawUnsafe = async (_sql: string, clinicId: string) => {
    const out: { k: string; position: number; data: unknown }[] = [];
    for (const c of COLLECTIONS) {
      for (const r of tbl(c.model).values()) {
        if (r.clinicId === clinicId) out.push({ k: c.key, position: Number(r.position), data: j(r.data) });
      }
    }
    for (const s of SINGLETONS) {
      for (const r of tbl(s.model).values()) {
        if (r.clinicId === clinicId) out.push({ k: `sg:${s.key}`, position: 0, data: j(r.data) });
      }
    }
    for (const k of KV_TABLES) {
      for (const r of tbl(k.model).values()) {
        if (r.clinicId === clinicId) out.push({ k: `kv:${k.key}`, position: 0, data: { key: r.key, value: r.value } });
      }
    }
    out.sort((a, b) => a.k.localeCompare(b.k) || a.position - b.position);
    return out;
  };
  // Simule l'UPDATE ... FROM jsonb_to_recordset de batchUpdate : applique le
  // lot de lignes (noms SQL snake_case → champs camelCase du délégué).
  client.$executeRawUnsafe = async (sql: string, payload: string) => {
    const m = /UPDATE "([a-z_]+)"/.exec(sql);
    const spec = m ? COLLECTIONS.find((c) => c.table === m[1]) : undefined;
    if (!spec) return 0;
    for (const r of JSON.parse(payload) as Record<string, unknown>[]) {
      const key = `${r.clinic_id}|${r.id}`;
      const cur = tbl(spec.model).get(key);
      if (!cur) continue;
      const next = { ...cur };
      for (const [k, v] of Object.entries(r)) {
        if (k === "clinic_id" || k === "id") continue;
        next[snakeToCamel(k)] = v;
      }
      tbl(spec.model).set(key, next);
    }
    return 0;
  };
  return client as never;
}
