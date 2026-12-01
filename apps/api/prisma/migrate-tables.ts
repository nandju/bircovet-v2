// Basculement du stockage de l'état : document JSON unique → TABLES D'ÉTAT (S7).
//
// `pnpm --filter api migrate:tables`        → base de .env (dev / test)
// `pnpm --filter api migrate:tables:prod`   → base de .env.prod (script d'env
//                                             dédié, voir migrate-tables-prod.ts)
//
// Pour CHAQUE clinique dont tables_migrated est false, dans UNE transaction :
//   1. verrou SELECT … FOR UPDATE sur clinic_states ;
//   2. copie de l'ancien document dans clinic_snapshots
//      (motif « avant passage en tables ») ;
//   3. remplissage des tables d'état (writeAllToTables) ;
//   4. vérification des COMPTAGES par collection (avant = après) —
//      la moindre différence fait échouer la transaction : rien n'est écrit ;
//   5. version+1, tables_migrated = true, ligne Operation « systeme.tables ».
//
// RELANÇABLE sans doublon : les cliniques déjà basculées sont ignorées.
// clinic_states.data est conservée telle quelle (inerte après bascule).
import "dotenv/config";
import { PrismaNeon } from "@prisma/adapter-neon";
import type { DemoDB } from "@cliva/core";
import { PrismaClient } from "../src/generated/prisma/client";
import { COLLECTIONS, KV_TABLES } from "../src/state/table-spec";
import { countStateRows, loadStateFromTables, writeAllToTables } from "../src/state/clinic-tables";

const TX_TIMEOUT = 60_000; // états volumineux : comptages + réécriture complète

interface Counts { collections: Record<string, number>; kv: Record<string, number>; }

/** Comptages attendus depuis le document source (avant bascule). */
function expectedCounts(data: Record<string, unknown>): Counts {
  const collections: Record<string, number> = {};
  for (const spec of COLLECTIONS) {
    collections[spec.key] = Array.isArray(data[spec.key]) ? (data[spec.key] as unknown[]).length : 0;
  }
  const kv: Record<string, number> = {};
  for (const k of KV_TABLES) {
    const rec = data[k.key];
    kv[k.key] = rec !== null && typeof rec === "object" && !Array.isArray(rec) ? Object.keys(rec).length : 0;
  }
  return { collections, kv };
}

function diffCounts(expected: Counts, actual: Counts): string[] {
  const bad: string[] = [];
  for (const k of Object.keys(expected.collections)) {
    if (expected.collections[k] !== actual.collections[k]) {
      bad.push(`${k} : attendu ${expected.collections[k]}, en table ${actual.collections[k]}`);
    }
  }
  for (const k of Object.keys(expected.kv)) {
    if (expected.kv[k] !== actual.kv[k]) {
      bad.push(`${k} : attendu ${expected.kv[k]}, en table ${actual.kv[k]}`);
    }
  }
  return bad;
}

async function migrateClinic(prisma: PrismaClient, clinicId: string): Promise<"migrated" | "skipped" | "empty"> {
  return prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<{ version: number; tables_migrated: boolean; data: DemoDB }[]>`
      SELECT version, tables_migrated, data FROM clinic_states WHERE clinic_id = ${clinicId}::uuid FOR UPDATE
    `;
    const cur = rows[0];
    if (!cur) return "empty";
    if (cur.tables_migrated) return "skipped";

    const data = cur.data as unknown as Record<string, unknown>;
    const expected = expectedCounts(data);

    // 1) Sauvegarde de l'ancien document : retour arrière possible.
    await tx.clinicSnapshot.create({
      data: { clinicId, version: cur.version, data: data as object, reason: "avant passage en tables" },
    });

    // 2) Remplissage des tables d'état.
    await writeAllToTables(tx, clinicId, data);

    // 3) Comptages obligatoirement identiques — sinon tout est annulé.
    const actual = await countStateRows(tx, clinicId);
    const bad = diffCounts(expected, actual);
    if (bad.length > 0) {
      throw new Error(`comptages différents pour ${clinicId} :\n  ${bad.join("\n  ")}`);
    }

    // 4) Bascule + trace : version+1 (les postes rechargent, le contenu est
    //    strictement identique) et ligne Operation idempotente par version.
    const version = cur.version + 1;
    await tx.clinicState.update({
      where: { clinicId },
      data: { version, tablesMigrated: true },
    });
    await tx.operation.create({
      data: {
        clinicId,
        opKey: `systeme.tables.v${cur.version}`,
        name: "systeme.tables",
        input: { collections: Object.keys(expected.collections).length } as object,
        userId: "systeme",
        clientNow: new Date(),
        status: "ok",
        resultVersion: version,
      },
    });
    return "migrated";
  }, { timeout: TX_TIMEOUT });
}

async function main(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL manquante (chargez .env ou .env.prod).");
  const prisma = new PrismaClient({ adapter: new PrismaNeon({ connectionString: url }) });
  try {
    const states = await prisma.clinicState.findMany({
      select: { clinicId: true, tablesMigrated: true },
      orderBy: { clinicId: "asc" },
    });
    if (states.length === 0) {
      console.log("Aucune clinique — rien à faire.");
      return;
    }
    let migrated = 0;
    let skipped = 0;
    for (const s of states) {
      if (s.tablesMigrated) {
        skipped++;
        console.log(`— ${s.clinicId.slice(0, 8)}… déjà en tables, ignorée.`);
        continue;
      }
      // Pré-comptage hors transaction pour un message clair.
      const row = await prisma.clinicState.findUniqueOrThrow({
        where: { clinicId: s.clinicId },
        select: { data: true },
      });
      const expected = expectedCounts(row.data as Record<string, unknown>);
      const total = Object.values(expected.collections).reduce((a, b) => a + b, 0);
      const r = await migrateClinic(prisma, s.clinicId);
      if (r === "migrated") {
        migrated++;
        console.log(`✔ ${s.clinicId.slice(0, 8)}… basculée (${total} lignes sur ${Object.keys(expected.collections).length} collections).`);
      }
    }
    // Vérification finale hors transaction : chaque clinique basculée se
    // reconstitue sans erreur.
    for (const s of states) {
      const after = await prisma.clinicState.findUniqueOrThrow({
        where: { clinicId: s.clinicId },
        select: { tablesMigrated: true },
      });
      if (!after.tablesMigrated) throw new Error(`${s.clinicId} : tables_migrated toujours false après bascule`);
      await loadStateFromTables(prisma, s.clinicId); // lève en cas de corruption
    }
    console.log(`\nTerminé : ${migrated} clinique(s) basculée(s), ${skipped} déjà en tables.`);
  } finally {
    await prisma.$disconnect();
  }
}

void main();
