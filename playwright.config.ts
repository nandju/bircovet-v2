// Tests navigateur (Chromium + WebKit) de la sécurité des sessions (v133).
// Ils s'exécutent contre une application DÉJÀ lancée EN LOCAL (front + API branchée sur la base de TEST) :
//   E2E_EMAIL / E2E_PASSWORD : un compte DG de la clinique de test ; E2E_BASE_URL (défaut http://localhost:3000).
// Les navigateurs ne sont jamais téléchargés par un build : installation locale seulement
//   pnpm exec playwright install chromium webkit
import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3000";
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(baseURL)) throw new Error("E2E_BASE_URL doit viser une application locale (jamais un site en ligne).");

export default defineConfig({
  testDir: "./e2e",
  timeout: 180_000,
  expect: { timeout: 20_000 },
  workers: 1,
  fullyParallel: false,
  retries: 0,
  reporter: [["list"]],
  use: { baseURL, locale: "fr-FR", trace: "off" },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
});
