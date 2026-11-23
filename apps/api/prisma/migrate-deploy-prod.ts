// `pnpm --filter api migrate:deploy:prod` : applique les migrations sur la
// base de production décrite dans apps/api/.env.prod (ignoré par Git).
// Petit wrapper : le CLI Prisma ne lit que .env, on charge donc .env.prod
// nous-mêmes avant de lancer migrate deploy dans un sous-processus.
import { execSync } from "node:child_process";
import { config } from "dotenv";

config({ path: ".env.prod", override: true });
const url = process.env.DATABASE_URL ?? "";
if (!url.toLowerCase().includes("prod")) {
  throw new Error("Refus : DATABASE_URL de .env.prod ne contient pas « prod » — vérifiez le fichier.");
}
execSync("prisma migrate deploy", { stdio: "inherit", env: process.env });
