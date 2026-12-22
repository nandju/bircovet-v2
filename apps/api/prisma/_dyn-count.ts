// Comptage des lignes Operation du cabinet de test depuis un instant donné.
// Usage : DATABASE_URL=... SINCE=2026-01-01T00:00:00Z npx tsx prisma/_dyn-count.ts
import "dotenv/config";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "../src/generated/prisma/client";

const CLINIC = "00000000-0000-4000-8000-000000000001";
const since = process.env.SINCE ? new Date(process.env.SINCE) : null;
const prisma = new PrismaClient({ adapter: new PrismaNeon({ connectionString: process.env.DATABASE_URL! }) });

(async () => {
  const now = new Date().toISOString();
  const rows = since
    ? await prisma.operation.findMany({ where: { clinicId: CLINIC, serverAt: { gt: since } }, select: { name: true, status: true } })
    : [];
  const by: Record<string, number> = {};
  for (const r of rows) {
    const k = `${r.name}:${r.status}`;
    by[k] = (by[k] ?? 0) + 1;
  }
  console.log("COUNT " + JSON.stringify({ now, total: rows.length, by }));
  await prisma.$disconnect();
})();
