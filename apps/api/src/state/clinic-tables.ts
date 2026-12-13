// Lecture et écriture de l'état d'une clinique dans les TABLES D'ÉTAT (S7).
//
// - `loadStateFromTables`  : reconstitue le DemoDB complet à partir des tables.
// - `writeAllToTables`     : réécriture complète (migration, seeds, restauration).
// - `writeStateDiff`       : n'écrit QUE les lignes ajoutées/modifiées/supprimées.
//
// Toutes ces fonctions acceptent un client Prisma OU un client de transaction —
// l'appelant choisit sa frontière transactionnelle.
//
// Enveloppe : `clinic_settings.data` contient
//   { seededAt, schemaVersion, settings, presentKeys }
// où `presentKeys` liste les clés de collections/kv PRÉSENTES dans l'état
// écrit — ainsi une collection optionnelle présente mais VIDE ([] ou {})
// survit à l'aller-retour, alors qu'une clé absente reste absente.
import type { DemoDB } from "../../../../src/lib/types";
import { COLLECTIONS, KV_TABLES, SINGLETONS, type CollectionSpec, type ScalarKind } from "./table-spec";
import { buildRefSets, delegateName, diffEntities, entitiesOf, entityToRow, snakeToCamel } from "./table-map";

// Type simple : tout objet exposant les délégués générés (PrismaService ou tx).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Client = Record<string, any>;

const delegate = (client: Client, model: string) => client[delegateName(model)];

type Entity = Record<string, unknown> & { id: string };
const asEntities = (spec: CollectionSpec, v: unknown): Entity[] => entitiesOf(spec, v) as Entity[];
const isRecord = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === "object" && !Array.isArray(v);

interface Envelope {
  seededAt?: unknown;
  schemaVersion?: unknown;
  settings?: unknown;
  presentKeys?: string[];
}

const envelopeOf = (db: Record<string, unknown>): Envelope => ({
  seededAt: db.seededAt,
  schemaVersion: db.schemaVersion,
  settings: db.settings,
  presentKeys: [
    ...COLLECTIONS.map((c) => c.key),
    ...KV_TABLES.map((k) => k.key),
  ].filter((k) => Object.prototype.hasOwnProperty.call(db, k)),
});

// UNE requête pour TOUT l'état : les tables sont listées depuis la spec
// (identifiants fiables, jamais d'entrée utilisateur — seul clinicId est
// paramétré). ~90 requêtes séquentielles sur Neon distant coûtaient ~10 s ;
// l'UNION ALL ramène tout en un aller-retour.
const LOAD_SQL = [
  ...COLLECTIONS.map(
    (c) => `SELECT '${c.key}' AS k, position, data FROM "${c.table}" WHERE clinic_id = $1`,
  ),
  // Singletons : position 0, préfixe « sg: » pour les distinguer des collections.
  ...SINGLETONS.map((s) => `SELECT 'sg:${s.key}' AS k, 0 AS position, data FROM "${s.table}" WHERE clinic_id = $1`),
  // KV : la paire (clé, valeur) est repliée en jsonb dans data.
  ...KV_TABLES.map(
    (k) => `SELECT 'kv:${k.key}' AS k, 0 AS position, jsonb_build_object('key', key, 'value', value) AS data FROM "${k.table}" WHERE clinic_id = $1`,
  ),
].join("\nUNION ALL\n") + "\nORDER BY k, position";

const jparse = (v: unknown): unknown => (typeof v === "string" ? JSON.parse(v) : v);

/** Reconstitue le DemoDB complet d'une clinique depuis les tables d'état. */
export async function loadStateFromTables(client: Client, clinicId: string): Promise<DemoDB> {
  const rows = (await client.$queryRawUnsafe(LOAD_SQL, clinicId)) as {
    k: string;
    position: number;
    data: unknown;
  }[];
  const byKey = new Map<string, unknown[]>();
  const single = new Map<string, unknown>();
  const kvEntries = new Map<string, [string, unknown][]>();
  for (const r of rows) {
    const k = r.k;
    if (k.startsWith("sg:")) {
      single.set(k.slice(3), jparse(r.data));
    } else if (k.startsWith("kv:")) {
      const d = jparse(r.data) as { key: string; value: unknown };
      const list = kvEntries.get(k.slice(3)) ?? [];
      list.push([d.key, d.value]);
      kvEntries.set(k.slice(3), list);
    } else {
      const list = byKey.get(k) ?? [];
      list.push(jparse(r.data));
      byKey.set(k, list);
    }
  }
  const env = (isRecord(single.get("settings")) ? single.get("settings") : {}) as Envelope;
  const present = new Set(env.presentKeys ?? []);
  const db: Record<string, unknown> = {
    schemaVersion: env.schemaVersion,
    seededAt: env.seededAt,
    settings: env.settings,
  };
  for (const spec of COLLECTIONS) {
    const rows2 = byKey.get(spec.key) ?? [];
    if (spec.objectRow) {
      // Objet unique : une ligne, la donnée sans l'id synthétique.
      if (rows2.length || present.has(spec.key)) db[spec.key] = rows2[0] ?? {};
    } else if (rows2.length || present.has(spec.key)) db[spec.key] = rows2;
  }
  for (const s of SINGLETONS.slice(1)) {
    if (single.has(s.key)) db[s.key] = single.get(s.key);
  }
  for (const kv of KV_TABLES) {
    const entries = kvEntries.get(kv.key) ?? [];
    if (entries.length || present.has(kv.key)) {
      db[kv.key] = Object.fromEntries(entries.map(([key, v]) => [key, kv.value === "int" ? Number(v) : v]));
    }
  }
  return db as unknown as DemoDB;
}

// Réécriture complète : ~150 requêtes (deleteMany + createMany par collection)
// coûtent ~20 s en séquentiel sur Neon distant — les lots parallèles divisent
// le temps par ~10 (l'adaptateur Neon envoie chaque requête en HTTP).
const PARALLEL = 12;
async function inParallel<T>(arr: readonly T[], fn: (t: T) => Promise<unknown>): Promise<void> {
  for (let i = 0; i < arr.length; i += PARALLEL) {
    await Promise.all(arr.slice(i, i + PARALLEL).map(fn));
  }
}

/** Réécriture complète de l'état dans les tables (dans UNE transaction). */
export async function writeAllToTables(client: Client, clinicId: string, db: Record<string, unknown>): Promise<void> {
  const refSets = buildRefSets(db);
  await inParallel(COLLECTIONS, (spec) => delegate(client, spec.model).deleteMany({ where: { clinicId } }));
  await inParallel(
    COLLECTIONS.filter((spec) => asEntities(spec, db[spec.key]).length > 0),
    (spec) =>
      delegate(client, spec.model).createMany({
        data: asEntities(spec, db[spec.key]).map((e, i) => entityToRow(spec, clinicId, e, i, refSets)),
      }),
  );
  await writeSingletons(client, clinicId, db);
  await writeKv(client, clinicId, KV_TABLES[0], db.counters);
  await writeKv(client, clinicId, KV_TABLES[1], db.alertLog);
}

async function writeSingletons(client: Client, clinicId: string, db: Record<string, unknown>): Promise<void> {
  // Enveloppe settings (toujours écrite : porte seededAt/schemaVersion/presentKeys).
  await client.dataClinicSettings.upsert({
    where: { clinicId },
    update: { data: envelopeOf(db) },
    create: { clinicId, data: envelopeOf(db) },
  });
  for (const s of SINGLETONS.slice(1)) {
    if (Object.prototype.hasOwnProperty.call(db, s.key) && db[s.key] !== undefined) {
      await delegate(client, s.model).upsert({
        where: { clinicId },
        update: { data: db[s.key] },
        create: { clinicId, data: db[s.key] },
      });
    } else {
      await delegate(client, s.model).deleteMany({ where: { clinicId } });
    }
  }
}

async function writeKv(client: Client, clinicId: string, kv: (typeof KV_TABLES)[number], record: unknown): Promise<void> {
  const del = delegate(client, kv.model);
  await del.deleteMany({ where: { clinicId } });
  const entries = isRecord(record) ? Object.entries(record) : [];
  if (!entries.length) return;
  await del.createMany({
    data: entries.map(([key, value]) => ({
      clinicId,
      key,
      value: kv.value === "int" ? BigInt(Math.trunc(Number(value))) : String(value),
    })),
  });
}

/**
 * Écriture par différence : n'écrit que les lignes ajoutées/modifiées/supprimées
 * (par id dans chaque collection), plus l'enveloppe et les clés/valeurs
 * modifiées. À appeler dans la MÊME transaction que Operation + version+1.
 */
// Type SQL de chaque kind de colonne typée (identique à gen-tables).
const KIND_SQL: Record<ScalarKind, string> = {
  text: "TEXT",
  int: "BIGINT",
  float: "DOUBLE PRECISION",
  date: "TIMESTAMPTZ",
  bool: "BOOLEAN",
};

/** Colonnes modifiables d'une table (hors PK clinic_id/id), noms SQL. */
function sqlColumns(spec: CollectionSpec): { sql: string; type: string; field: string }[] {
  const cols = [
    { sql: "position", type: "INTEGER", field: "position" },
    { sql: "created_at", type: "TIMESTAMPTZ", field: "createdAt" },
    { sql: "created_by", type: "TEXT", field: "createdBy" },
    { sql: "updated_at", type: "TIMESTAMPTZ", field: "updatedAt" },
    { sql: "updated_by", type: "TEXT", field: "updatedBy" },
    { sql: "deleted_at", type: "TIMESTAMPTZ", field: "deletedAt" },
    { sql: "data", type: "JSONB", field: "data" },
  ];
  for (const s of spec.scalars) cols.push({ sql: s.column, type: KIND_SQL[s.kind], field: snakeToCamel(s.column) });
  for (const f of spec.fks) cols.push({ sql: f.column, type: "TEXT", field: snakeToCamel(f.column) });
  return cols;
}

// Une requête pour tout un lot de lignes modifiées : un UPDATE par entité
// coûte un aller-retour (~150 ms sur Neon) et fait expirer la transaction
// (15 s) dès ~90 lignes. jsonb_to_recordset reçoit le lot en un paramètre.
async function batchUpdate(client: Client, spec: CollectionSpec, rows: Record<string, unknown>[]): Promise<void> {
  const cols = sqlColumns(spec);
  const recDef = ['"clinic_id" UUID', '"id" TEXT', ...cols.map((c) => `"${c.sql}" ${c.type}`)].join(", ");
  const setClause = cols.map((c) => `"${c.sql}" = v."${c.sql}"`).join(", ");
  const payload = JSON.stringify(
    rows.map((r) => {
      const o: Record<string, unknown> = { clinic_id: r.clinicId, id: r.id };
      for (const c of cols) o[c.sql] = r[c.field] ?? null;
      return o;
    }),
  );
  await client.$executeRawUnsafe(
    `UPDATE "${spec.table}" AS t SET ${setClause} FROM jsonb_to_recordset($1::jsonb) AS v(${recDef}) WHERE t."clinic_id" = v."clinic_id" AND t."id" = v."id"`,
    payload,
  );
}

export async function writeStateDiff(
  client: Client,
  clinicId: string,
  before: Record<string, unknown>,
  after: Record<string, unknown>,
): Promise<void> {
  const refSets = buildRefSets(after);
  for (const spec of COLLECTIONS) {
    const d = diffEntities(spec, clinicId, before[spec.key], after[spec.key], refSets);
    if (!d.inserts.length && !d.updates.length && !d.deleteIds.length) continue;
    const del = delegate(client, spec.model);
    if (d.deleteIds.length) await del.deleteMany({ where: { clinicId, id: { in: d.deleteIds } } });
    if (d.inserts.length) await del.createMany({ data: d.inserts });
    if (d.updates.length) await batchUpdate(client, spec, d.updates);
  }
  // Enveloppe : réécrite si l'enveloppe a changé (réglages, présence des clés).
  const envBefore = JSON.stringify(envelopeOf(before));
  const envAfter = envelopeOf(after);
  if (envBefore !== JSON.stringify(envAfter)) {
    await client.dataClinicSettings.upsert({
      where: { clinicId },
      update: { data: envAfter },
      create: { clinicId, data: envAfter },
    });
  }
  for (const s of SINGLETONS.slice(1)) {
    const changed = JSON.stringify(before[s.key] ?? null) !== JSON.stringify(after[s.key] ?? null);
    const presentNow = Object.prototype.hasOwnProperty.call(after, s.key) && after[s.key] !== undefined;
    if (!changed && presentNow === Object.prototype.hasOwnProperty.call(before, s.key)) continue;
    if (presentNow) {
      await delegate(client, s.model).upsert({
        where: { clinicId },
        update: { data: after[s.key] },
        create: { clinicId, data: after[s.key] },
      });
    } else {
      await delegate(client, s.model).deleteMany({ where: { clinicId } });
    }
  }
  await writeKvDiff(client, clinicId, KV_TABLES[0], before.counters, after.counters);
  await writeKvDiff(client, clinicId, KV_TABLES[1], before.alertLog, after.alertLog);
}

async function writeKvDiff(
  client: Client,
  clinicId: string,
  kv: (typeof KV_TABLES)[number],
  before: unknown,
  after: unknown,
): Promise<void> {
  const b = isRecord(before) ? before : {};
  const a = isRecord(after) ? after : {};
  const changed = Object.entries(a).filter(([k, v]) => JSON.stringify(b[k]) !== JSON.stringify(v)).map(([k]) => k);
  const removed = Object.keys(b).filter((k) => !(k in a));
  if (!changed.length && !removed.length) return;
  const del = delegate(client, kv.model);
  const keys = [...changed, ...removed];
  await del.deleteMany({ where: { clinicId, key: { in: keys } } });
  if (changed.length) {
    await del.createMany({
      data: changed.map((key) => ({
        clinicId,
        key,
        value: kv.value === "int" ? BigInt(Math.trunc(Number(a[key]))) : String(a[key]),
      })),
    });
  }
}

/**
 * Écrit le nouvel état après une opération réussie, dans la transaction :
 * tables d'état par différence quand `tablesMigrated`, sinon `data` jsonb
 * comme avant (comportement inchangé pour les cliniques non migrées).
 * version+1 et schemaVersion sont écrits sur clinic_states dans les deux cas.
 */
export async function persistNewState(
  tx: Client,
  clinicId: string,
  before: Record<string, unknown>,
  after: Record<string, unknown>,
  tablesMigrated: boolean,
  version: number,
  schemaVersion: number,
): Promise<void> {
  if (tablesMigrated) {
    await writeStateDiff(tx, clinicId, before, after);
    await tx.clinicState.update({
      where: { clinicId },
      data: { version, schemaVersion },
    });
  } else {
    await tx.clinicState.update({
      where: { clinicId },
      data: { version, schemaVersion, data: after as object },
    });
  }
}

/** Comptages par collection (vérification avant/après de migrate:tables). */
export async function countStateRows(
  client: Client,
  clinicId: string,
): Promise<{ collections: Record<string, number>; kv: Record<string, number> }> {
  const collections: Record<string, number> = {};
  const kv: Record<string, number> = {};
  await Promise.all(
    COLLECTIONS.map(async (spec) => {
      collections[spec.key] = await delegate(client, spec.model).count({ where: { clinicId } });
    }),
  );
  for (const k of KV_TABLES) {
    kv[k.key] = await delegate(client, k.model).count({ where: { clinicId } });
  }
  return { collections, kv };
}
