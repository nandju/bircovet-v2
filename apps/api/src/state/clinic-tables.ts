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
import { COLLECTIONS, KV_TABLES, SINGLETONS } from "./table-spec";
import { buildRefSets, delegateName, diffEntities, entityToRow } from "./table-map";

// Type simple : tout objet exposant les délégués générés (PrismaService ou tx).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Client = Record<string, any>;

const delegate = (client: Client, model: string) => client[delegateName(model)];

type Entity = Record<string, unknown> & { id: string };
const asEntities = (v: unknown): Entity[] => (Array.isArray(v) ? (v as Entity[]) : []);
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

const CHUNK = 12;
async function* batches<T>(arr: readonly T[]): AsyncGenerator<T[]> {
  for (let i = 0; i < arr.length; i += CHUNK) yield arr.slice(i, i + CHUNK);
}

/** Reconstitue le DemoDB complet d'une clinique depuis les tables d'état. */
export async function loadStateFromTables(client: Client, clinicId: string): Promise<DemoDB> {
  // Collections (par lots pour limiter le parallélisme sur la connexion).
  const rowsByKey = new Map<string, unknown[]>();
  for await (const batch of batches(COLLECTIONS)) {
    await Promise.all(
      batch.map(async (spec) => {
        const rows = await delegate(client, spec.model).findMany({
          where: { clinicId },
          orderBy: { position: "asc" },
          select: { data: true },
        });
        rowsByKey.set(spec.key, (rows as { data: unknown }[]).map((r) => r.data));
      }),
    );
  }
  // Singletons : clinic_settings (enveloppe) + états optionnels.
  const [settingsRow, ...singleRows] = await Promise.all(
    SINGLETONS.map((s) =>
      delegate(client, s.model).findUnique({ where: { clinicId }, select: { data: true } }),
    ),
  );
  // Tables clé/valeur.
  const [counterRows, alertRows] = await Promise.all(
    KV_TABLES.map((kv) =>
      delegate(client, kv.model).findMany({ where: { clinicId }, select: { key: true, value: true } }),
    ),
  );

  const env = (isRecord(settingsRow?.data) ? settingsRow.data : {}) as Envelope;
  const present = new Set(env.presentKeys ?? []);
  const db: Record<string, unknown> = {
    schemaVersion: env.schemaVersion,
    seededAt: env.seededAt,
    settings: env.settings,
  };
  for (const spec of COLLECTIONS) {
    const rows = rowsByKey.get(spec.key)!;
    if (rows.length || present.has(spec.key)) db[spec.key] = rows;
  }
  SINGLETONS.slice(1).forEach((s, i) => {
    if (singleRows[i] != null) db[s.key] = singleRows[i].data;
  });
  const [counters, alerts] = [counterRows, alertRows] as { key: string; value: unknown }[][];
  if (counters.length || present.has("counters")) {
    db.counters = Object.fromEntries(counters.map((r) => [r.key, Number(r.value)]));
  }
  if (alerts.length || present.has("alertLog")) {
    db.alertLog = Object.fromEntries(alerts.map((r) => [r.key, r.value]));
  }
  return db as unknown as DemoDB;
}

/** Réécriture complète de l'état dans les tables (dans UNE transaction). */
export async function writeAllToTables(client: Client, clinicId: string, db: Record<string, unknown>): Promise<void> {
  const refSets = buildRefSets(db);
  for (const spec of COLLECTIONS) {
    await delegate(client, spec.model).deleteMany({ where: { clinicId } });
  }
  for (const spec of COLLECTIONS) {
    const arr = asEntities(db[spec.key]);
    if (arr.length) {
      await delegate(client, spec.model).createMany({
        data: arr.map((e, i) => entityToRow(spec, clinicId, e, i, refSets)),
      });
    }
  }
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
    for (const row of d.updates) {
      await del.update({ where: { clinicId_id: { clinicId, id: row.id as string } }, data: row });
    }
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
  for await (const batch of batches(COLLECTIONS)) {
    await Promise.all(
      batch.map(async (spec) => {
        collections[spec.key] = await delegate(client, spec.model).count({ where: { clinicId } });
      }),
    );
  }
  for (const k of KV_TABLES) {
    kv[k.key] = await delegate(client, k.model).count({ where: { clinicId } });
  }
  return { collections, kv };
}
