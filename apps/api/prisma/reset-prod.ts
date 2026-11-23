// REMISE À ZÉRO de la base de PRODUCTION : `pnpm --filter api reset:prod`
// (lit apps/api/.env.prod). Supprime TOUTES les données — clinics, accounts,
// clinic_states, operations, refresh_tokens, clinic_snapshots — sans toucher
// aux tables ni aux migrations.
//
// Double garde-fou :
//   1. REFUS si DATABASE_URL ne contient pas « prod » (nom du projet ou de
//      la base) — protection contre une erreur sur la base de dev ;
//   2. confirmation interactive : taper le nom exact de la clinique.
//
// APRÈS un reset + seed:prod : REDÉMARRER l'API sur Render — le cache en
// mémoire contient l'ancien état (cf. docs/DEPLOIEMENT.md).
import { createInterface } from "node:readline/promises";
import { PrismaNeon } from "@prisma/adapter-neon";
import { config } from "dotenv";
import { PrismaClient } from "../src/generated/prisma/client";

config({ path: ".env.prod", override: true });

async function main(): Promise<void> {
  const url = process.env.DATABASE_URL ?? "";
  if (!url.toLowerCase().includes("prod")) {
    throw new Error("Refus : DATABASE_URL ne contient pas « prod » — ce script ne cible que la base de production.");
  }
  const prisma = new PrismaClient({ adapter: new PrismaNeon({ connectionString: url }) });
  try {
    const clinics = await prisma.clinic.findMany({ select: { name: true } });
    if (clinics.length === 0) {
      console.log("Aucune clinique dans cette base : rien à supprimer.");
      return;
    }
    console.log(`Base de production — ${clinics.length} clinique(s) :`);
    for (const c of clinics) console.log(`  - ${c.name}`);
    console.log("ATTENTION : TOUTES les données de TOUTES les cliniques seront supprimées (comptes, états, opérations, sessions, sauvegardes).");
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const answer = (await rl.question("Pour confirmer, tapez le nom exact d'une des cliniques : ")).trim();
    rl.close();
    if (!clinics.some((c) => c.name === answer)) {
      throw new Error(`« ${answer} » ne correspond à aucune clinique — remise à zéro annulée.`);
    }
    // Ordre respectueux des clés étrangères (les CASCADE existent, mais on
    // reste explicite pour que la séquence soit lisible).
    const deleted = await prisma.$transaction([
      prisma.refreshToken.deleteMany(),
      prisma.operation.deleteMany(),
      prisma.clinicSnapshot.deleteMany(),
      prisma.clinicState.deleteMany(),
      prisma.account.deleteMany(),
      prisma.clinic.deleteMany(),
    ]);
    console.log(`Supprimé : ${deleted[0].count} session(s), ${deleted[1].count} opération(s), ${deleted[2].count} sauvegarde(s), ${deleted[3].count} état(s), ${deleted[4].count} compte(s), ${deleted[5].count} clinique(s).`);
    console.log("Base remise à zéro. Relancez seed:prod puis REDÉMARREZ l'API (cache mémoire).");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("Échec :", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
