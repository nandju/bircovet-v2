// `pnpm --filter api migrate:tables:prod` : bascule les états de la base de
// PRODUCTION décrite dans apps/api/.env.prod (ignoré par Git) vers les tables
// d'état (S7). Wrapper : charge .env.prod puis exécute migrate-tables.ts
// dans un sous-processus (même garde-fou « prod » que migrate:deploy:prod).
import { execSync } from "node:child_process";
import { config } from "dotenv";

config({ path: ".env.prod", override: true });
const url = process.env.DATABASE_URL ?? "";
if (!url.toLowerCase().includes("prod")) {
  throw new Error("Refus : DATABASE_URL de .env.prod ne contient pas « prod » — vérifiez le fichier.");
}
execSync("tsx prisma/migrate-tables.ts", { stdio: "inherit", env: process.env });
