// Purge des cliniques de test e2e (DATABASE_URL forcée sur cliva_test par run.cjs).
import "dotenv/config";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "../src/generated/prisma/client";

const suffixes = ["c1", "c2", "c3", "c5", "c6", "c7", "d6", "d7", "d8", "d9", "77", "99"];
const ids = suffixes.map((s) => "00000000-0000-4000-8000-0000000000" + s);
const prisma = new PrismaClient({ adapter: new PrismaNeon({ connectionString: process.env.DATABASE_URL! }) });

(async () => {
  const ops = await prisma.operation.count({ where: { clinicId: { in: ids } } });
  const clinics = await prisma.clinic.count({ where: { id: { in: ids } } });
  await prisma.clinic.deleteMany({ where: { id: { in: ids } } });
  console.log("purge: cliniques", clinics, "ops", ops);
  await prisma.$disconnect();
})();
