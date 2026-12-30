// Accès à la base de TEST pour les tests navigateur (e2e/) : vieillir une session sans attendre 12 heures.
// Refuse de tourner ailleurs que sur cliva_test.
import { config } from "dotenv";
import path from "node:path";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "../src/generated/prisma/client";

config({ path: path.resolve(__dirname, "../.env") });

/** Vieillit toutes les sessions encore ouvertes du compte (début et/ou dernière activité). */
export async function ageOpenSessions(email: string, data: { startedAt?: Date; lastSeenAt?: Date }): Promise<number> {
  const url = process.env.DATABASE_URL_TEST;
  if (!url || new URL(url).pathname !== "/cliva_test") throw new Error("DATABASE_URL_TEST doit viser la base cliva_test.");
  const prisma = new PrismaClient({ adapter: new PrismaNeon({ connectionString: url }) });
  try {
    const account = await prisma.account.findUniqueOrThrow({ where: { email } });
    const r = await prisma.authSession.updateMany({ where: { accountId: account.id, revokedAt: null }, data });
    return r.count;
  } finally {
    await prisma.$disconnect();
  }
}

/** Sessions encore ouvertes du compte (contrôle de la déconnexion côté serveur). */
export async function openSessions(email: string): Promise<number> {
  const url = process.env.DATABASE_URL_TEST;
  if (!url || new URL(url).pathname !== "/cliva_test") throw new Error("DATABASE_URL_TEST doit viser la base cliva_test.");
  const prisma = new PrismaClient({ adapter: new PrismaNeon({ connectionString: url }) });
  try {
    const account = await prisma.account.findUniqueOrThrow({ where: { email } });
    return await prisma.authSession.count({ where: { accountId: account.id, revokedAt: null } });
  } finally {
    await prisma.$disconnect();
  }
}
