// Mesure du temps d'une opération typique, ancien vs nouveau chemin (S7).
// `pnpm --filter api perf:tables` — base de .env.
//
// Opération simulée : création d'un client (1 ligne clients + 1 ligne
// audit + compteurs) — le cas le plus courant.
//   AVANT : SELECT FOR UPDATE + réécriture du document JSON complet (~1 Mo).
//   APRÈS : SELECT FOR UPDATE + (reconstitution de l'état) + écriture des
//           SEULES lignes modifiées, version+1.
// Chaque mesure tourne dans une transaction annulée exprès : la base n'est
// pas modifiée, les mesures sont reproductibles.
import "dotenv/config";
import { PrismaNeon } from "@prisma/adapter-neon";
import { performance } from "node:perf_hooks";
import type { DemoDB } from "@cliva/core";
import { PrismaClient } from "../src/generated/prisma/client";
import { loadStateFromTables, writeStateDiff } from "../src/state/clinic-tables";

const ROLLBACK = "__mesure_annulee__";
const RUNS = 5;

// Simule « clients.creer » : un client + une entrée d'audit + un compteur.
function simulateOp(db: DemoDB): DemoDB {
  const after = JSON.parse(JSON.stringify(db)) as DemoDB;
  const id = `perf-${Date.now()}`;
  after.clients = [
    ...after.clients,
    {
      id,
      type: "particulier",
      code: "C-PERF",
      name: "Client Mesure",
      phone: "01 02 03 04 05",
      city: "Abidjan",
      createdAt: "2026-12-01T12:00:00",
      active: true,
    } as unknown as DemoDB["clients"][number],
  ];
  after.audit = [
    ...after.audit,
    { id: `a-${id}`, date: "2026-12-01", userId: "u-dg", module: "clients", action: "creer", target: id },
  ];
  after.counters = { ...after.counters, client: (after.counters?.client ?? 0) + 1 };
  return after;
}

async function measure(prisma: PrismaClient, clinicId: string, fn: (tx: unknown) => Promise<void>): Promise<number> {
  const t0 = performance.now();
  try {
    await prisma.$transaction(async (tx) => {
      await fn(tx);
      throw new Error(ROLLBACK);
    }, { timeout: 120_000 });
  } catch (e) {
    if ((e as Error).message !== ROLLBACK) throw e;
  }
  return performance.now() - t0;
}

async function main(): Promise<void> {
  const prisma = new PrismaClient({ adapter: new PrismaNeon({ connectionString: process.env.DATABASE_URL as string }) });
  try {
    const row = await prisma.clinicState.findFirstOrThrow({
      where: { tablesMigrated: true },
      select: { clinicId: true, data: true },
    });
    const clinicId = row.clinicId;
    const before = row.data as unknown as Record<string, unknown>;
    const after = simulateOp(before as unknown as DemoDB) as unknown as Record<string, unknown>;
    const bytes = Buffer.byteLength(JSON.stringify(before));
    console.log(`Clinique ${clinicId.slice(0, 8)}… — document ≈ ${Math.round(bytes / 1024)} Ko`);

    // Échauffement (connexion, pools).
    await measure(prisma, clinicId, async (tx) => {
      await (tx as PrismaClient).clinicState.update({ where: { clinicId }, data: { version: 0 } });
    });

    // AVANT : réécriture complète du document jsonb.
    const oldTimes: number[] = [];
    for (let i = 0; i < RUNS; i++) {
      oldTimes.push(await measure(prisma, clinicId, async (tx) => {
        const t = tx as PrismaClient;
        await t.$queryRaw`SELECT version FROM clinic_states WHERE clinic_id = ${clinicId}::uuid FOR UPDATE`;
        await t.clinicState.update({ where: { clinicId }, data: { data: after as object, version: 999 } });
        await t.operation.create({
          data: { clinicId, opKey: `perf-${i}`, name: "perf", input: {}, userId: "perf", clientNow: new Date(), status: "ok", resultVersion: 999 },
        });
      }));
    }

    // APRÈS (cache froid) : reconstitution de l'état + écriture du diff.
    const newColdTimes: number[] = [];
    for (let i = 0; i < RUNS; i++) {
      newColdTimes.push(await measure(prisma, clinicId, async (tx) => {
        const t = tx as PrismaClient;
        await t.$queryRaw`SELECT version FROM clinic_states WHERE clinic_id = ${clinicId}::uuid FOR UPDATE`;
        await loadStateFromTables(tx as never, clinicId);
        await writeStateDiff(tx as never, clinicId, before, after);
        await t.clinicState.update({ where: { clinicId }, data: { version: 999 } });
        await t.operation.create({
          data: { clinicId, opKey: `perf-${i}`, name: "perf", input: {}, userId: "perf", clientNow: new Date(), status: "ok", resultVersion: 999 },
        });
      }));
    }

    // APRÈS (cache chaud) : état déjà en mémoire, diff seul + version.
    const newWarmTimes: number[] = [];
    for (let i = 0; i < RUNS; i++) {
      newWarmTimes.push(await measure(prisma, clinicId, async (tx) => {
        const t = tx as PrismaClient;
        await t.$queryRaw`SELECT version FROM clinic_states WHERE clinic_id = ${clinicId}::uuid FOR UPDATE`;
        await writeStateDiff(tx as never, clinicId, before, after);
        await t.clinicState.update({ where: { clinicId }, data: { version: 999 } });
        await t.operation.create({
          data: { clinicId, opKey: `perf-${i}`, name: "perf", input: {}, userId: "perf", clientNow: new Date(), status: "ok", resultVersion: 999 },
        });
      }));
    }

    const avg = (a: number[]) => Math.round(a.reduce((x, y) => x + y, 0) / a.length);
    const med = (a: number[]) => Math.round(a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)]);
    console.log(`\nAVANT (document ~${Math.round(bytes / 1024)} Ko réécrit) : médiane ${med(oldTimes)} ms, moyenne ${avg(oldTimes)} ms — [${oldTimes.map(Math.round).join(", ")}]`);
    console.log(`APRÈS cache froid (reconstitution + diff) : médiane ${med(newColdTimes)} ms, moyenne ${avg(newColdTimes)} ms — [${newColdTimes.map(Math.round).join(", ")}]`);
    console.log(`APRÈS cache chaud (diff seul, cas courant)  : médiane ${med(newWarmTimes)} ms, moyenne ${avg(newWarmTimes)} ms — [${newWarmTimes.map(Math.round).join(", ")}]`);
  } finally {
    await prisma.$disconnect();
  }
}

void main();
