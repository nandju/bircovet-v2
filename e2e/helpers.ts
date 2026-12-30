import { expect, type Page } from "@playwright/test";

export const EMAIL = process.env.E2E_EMAIL ?? "";
export const PASSWORD = process.env.E2E_PASSWORD ?? "";

/** Compte DG de la clinique de TEST (variables d'environnement, jamais écrites dans le dépôt). */
export function requireCreds(): void {
  if (!EMAIL || !PASSWORD) throw new Error("Renseignez E2E_EMAIL et E2E_PASSWORD (compte DG de la clinique de test).");
}

export const loginField = (page: Page) => page.locator("#login-email");

/** Page de connexion affichée. */
export async function expectLoginPage(page: Page, timeout = 30_000): Promise<void> {
  await expect(loginField(page)).toBeVisible({ timeout });
}

/** Application ouverte et connectée (en-tête affiché, pas la page de connexion). */
export async function expectConnected(page: Page, timeout = 30_000): Promise<void> {
  await expect(page.locator("header").first()).toBeVisible({ timeout });
  await expect(loginField(page)).toHaveCount(0);
}

/** Connexion par l'écran de connexion. */
export async function login(page: Page): Promise<void> {
  requireCreds();
  await page.goto("/fr/signin");
  await expectLoginPage(page);
  await loginField(page).fill(EMAIL);
  await page.locator("#login-password").fill(PASSWORD);
  await page.getByRole("button", { name: /se connecter/i }).click();
  await expectConnected(page, 45_000);
  // Visite guidée de bienvenue (première connexion d'un navigateur) : fermée pour ne pas gêner les clics.
  await dismissTour(page, 4_000);
}

/** Ferme la visite guidée si elle s'affiche (elle peut apparaître quelques secondes après l'ouverture). */
export async function dismissTour(page: Page, timeout = 15_000): Promise<void> {
  await page.getByRole("dialog").getByRole("button", { name: "Passer", exact: true }).click({ timeout }).catch(() => undefined);
}

/** Lit une valeur du magasin IndexedDB de l'application (base « cliva », magasin « kv »). */
export const readKv = (page: Page, key: string) =>
  page.evaluate(
    (k) =>
      new Promise<unknown>((resolve) => {
        const req = indexedDB.open("cliva", 1);
        req.onupgradeneeded = () => {
          if (!req.result.objectStoreNames.contains("kv")) req.result.createObjectStore("kv");
        };
        req.onsuccess = () => {
          const db = req.result;
          const get = db.transaction("kv", "readonly").objectStore("kv").get(k);
          get.onsuccess = () => {
            db.close();
            resolve(get.result ?? null);
          };
          get.onerror = () => resolve(null);
        };
        req.onerror = () => resolve(null);
      }),
    key,
  );

/** File d'envoi persistée d'un compte (base « cliva-api », magasin « opQueue »). */
export const readQueue = (page: Page, accountId: string) =>
  page.evaluate(
    (id) =>
      new Promise<unknown[]>((resolve) => {
        const req = indexedDB.open("cliva-api", 1);
        req.onupgradeneeded = () => {
          if (!req.result.objectStoreNames.contains("opQueue")) req.result.createObjectStore("opQueue");
        };
        req.onsuccess = () => {
          const db = req.result;
          const get = db.transaction("opQueue", "readonly").objectStore("opQueue").get(`opq:${id}`);
          get.onsuccess = () => {
            db.close();
            resolve(Array.isArray(get.result) ? (get.result as unknown[]) : []);
          };
          get.onerror = () => resolve([]);
        };
        req.onerror = () => resolve([]);
      }),
    accountId,
  );

/** Place des opérations dans la file persistée d'un compte (comme après un travail hors ligne). */
export const writeQueue = (page: Page, accountId: string, ops: unknown[]) =>
  page.evaluate(
    ([id, list]) =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open("cliva-api", 1);
        req.onupgradeneeded = () => {
          if (!req.result.objectStoreNames.contains("opQueue")) req.result.createObjectStore("opQueue");
        };
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction("opQueue", "readwrite");
          tx.objectStore("opQueue").put(list, `opq:${id as string}`);
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
        req.onerror = () => reject(req.error);
      }),
    [accountId, ops] as const,
  );
