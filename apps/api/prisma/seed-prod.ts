// Seed de PRODUCTION : `pnpm --filter api seed:prod` (lit apps/api/.env.prod).
//
// Crée UNE clinique réelle VIDE :
//   - état initial = structure v24 complète SANS aucune donnée de
//     démonstration (createEmptyState, src/lib/emptyState.ts) ;
//   - un seul établissement, un seul utilisateur (le DG) + son Account ;
//   - membres d'équipe optionnels lus dans prisma/equipe-prod.json
//     ({ name, email, roleId, title, phone } — mot de passe temporaire
//     commun = PROD_TEAM_PASSWORD, changement obligatoire) ;
//   - numérotation FAC-/DEV-, compteurs à 0, contenus produit conservés
//     (prophylaxie, tutoriels, catégories).
//
// Sécurité : REFUSE de s'exécuter si une clinique existe déjà — aucun
// écrasement n'est possible. N'utilise JAMAIS createSeed() de démo.
import { existsSync, readFileSync } from "node:fs";
import { hash } from "@node-rs/argon2";
import { PrismaNeon } from "@prisma/adapter-neon";
import { config } from "dotenv";
import { createEmptyState, ROLE_LABELS, SCHEMA_VERSION, type DemoDB, type ProdTeamMember, type RoleId } from "@cliva/core";
import { PrismaClient } from "../src/generated/prisma/client";
import { writeAllToTables } from "../src/state/clinic-tables";

config({ path: ".env.prod", override: true });

const REQUIRED = [
  "DATABASE_URL",
  "PROD_CLINIC_NAME",
  "PROD_CLINIC_CITY",
  "PROD_CLINIC_PHONE",
  "PROD_CLINIC_EMAIL",
  "PROD_DG_NAME",
  "PROD_DG_EMAIL",
  "PROD_DG_PASSWORD",
] as const;

const TEAM_FILE = "prisma/equipe-prod.json";

/** Lit et valide l'équipe optionnelle (roleId existant, e-mails uniques). */
function loadTeam(dgEmail: string): ProdTeamMember[] {
  if (!existsSync(TEAM_FILE)) return [];
  const raw = JSON.parse(readFileSync(TEAM_FILE, "utf8")) as unknown;
  if (!Array.isArray(raw)) throw new Error(`${TEAM_FILE} : une liste d'objets est attendue.`);
  // Tous les rôles de clinique + confrère — jamais « editeur » (console plateforme).
  const validRoles = new Set<RoleId>((Object.keys(ROLE_LABELS) as RoleId[]).filter((r) => r !== "editeur"));
  const seen = new Set<string>([dgEmail]);
  return raw.map((entry, i) => {
    const m = entry as Partial<ProdTeamMember>;
    const where = `${TEAM_FILE}[${i}]`;
    if (!m.name?.trim() || !m.email?.trim()) throw new Error(`${where} : « name » et « email » sont obligatoires.`);
    const email = m.email.toLowerCase().trim();
    if (!m.roleId || !validRoles.has(m.roleId)) {
      throw new Error(`${where} : roleId « ${m.roleId} » inconnu — attendu : ${[...validRoles].join(", ")}.`);
    }
    if (seen.has(email)) throw new Error(`${where} : e-mail « ${email} » en double.`);
    seen.add(email);
    return { name: m.name.trim(), email, roleId: m.roleId as RoleId, title: m.title, phone: m.phone };
  });
}

async function main(): Promise<void> {
  const missing = REQUIRED.filter((name) => !process.env[name]?.trim());
  if (missing.length > 0) {
    throw new Error(`Variables manquantes dans apps/api/.env.prod : ${missing.join(", ")}`);
  }
  const dgPassword = process.env.PROD_DG_PASSWORD as string;
  if (dgPassword.length < 10) throw new Error("PROD_DG_PASSWORD : 10 caractères minimum (mot de passe temporaire).");

  const prisma = new PrismaClient({
    adapter: new PrismaNeon({ connectionString: process.env.DATABASE_URL as string }),
  });

  try {
    // Aucun écrasement possible : la base de production doit être vide.
    const existing = await prisma.clinic.count();
    if (existing > 0) {
      throw new Error(`Refus : ${existing} clinique(s) existe(nt) déjà dans cette base. Utilisez reset:prod pour repartir de zéro (supprime TOUT).`);
    }

    const input = {
      clinicName: process.env.PROD_CLINIC_NAME as string,
      city: process.env.PROD_CLINIC_CITY as string,
      phone: process.env.PROD_CLINIC_PHONE as string,
      email: process.env.PROD_CLINIC_EMAIL as string,
      dgName: process.env.PROD_DG_NAME as string,
      dgEmail: process.env.PROD_DG_EMAIL as string,
      team: loadTeam((process.env.PROD_DG_EMAIL as string).toLowerCase().trim()),
      today: new Date().toISOString().slice(0, 10),
    };
    if (input.team.length > 0 && !process.env.PROD_TEAM_PASSWORD?.trim()) {
      throw new Error("PROD_TEAM_PASSWORD requis : l'équipe de equipe-prod.json est non vide (10 caractères minimum).");
    }
    if (input.team.length > 0 && (process.env.PROD_TEAM_PASSWORD as string).length < 10) {
      throw new Error("PROD_TEAM_PASSWORD : 10 caractères minimum (mot de passe temporaire).");
    }

    // 1) Clinique + état vide (v24, sans données de démonstration).
    const clinic = await prisma.clinic.create({
      data: { name: input.clinicName, country: "CI", licenseStatus: "trial" },
    });
    const db: DemoDB = createEmptyState(input);
    // État natif en tables d'état (S7) : lignes par collection + document
    // inerte conservé dans clinic_states.data (colonne gardée pour l'instant).
    await prisma.$transaction(async (tx) => {
      await tx.clinicState.create({
        data: {
          clinicId: clinic.id,
          version: 1,
          schemaVersion: SCHEMA_VERSION,
          data: db as object,
          tablesMigrated: true,
        },
      });
      await writeAllToTables(tx, clinic.id, db as unknown as Record<string, unknown>);
    });
    console.log(`Clinique « ${clinic.name} » créée — état initial v${SCHEMA_VERSION} (vide, tables d'état).`);

    // 2) Comptes : DG + équipe (Argon2, changement de mot de passe obligatoire).
    const dgHash = await hash(dgPassword);
    const teamHash = input.team.length > 0 ? await hash(process.env.PROD_TEAM_PASSWORD as string) : "";
    for (const user of db.users) {
      await prisma.account.create({
        data: {
          clinicId: clinic.id,
          userId: user.id,
          email: user.email,
          passwordHash: user.roleId === "dg" ? dgHash : teamHash,
          roleId: user.roleId,
          active: true,
          mustChangePassword: true,
        },
      });
    }
    console.log(`${db.users.length} compte(s) créé(s) — mots de passe temporaires, changement obligatoire à la 1re connexion.`);
    console.log("Seed de production terminé.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("Échec du seed de production :", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
