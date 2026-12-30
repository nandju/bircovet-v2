// Sécurité des sessions (v133) — Chromium et WebKit.
// Les identifiants sont REDEMANDÉS à chaque réouverture de l'application ; F5 et un 2e onglet gardent la session ;
// 15 min d'inactivité (avertissement 1 min avant) ; 12 h maximum ; la file d'envoi hors ligne n'est jamais perdue.
import { randomUUID } from "node:crypto";
import { expect, request as apiRequest, test, type BrowserContext, type Page } from "@playwright/test";
import { ageOpenSessions } from "../apps/api/test/session-db";
import { EMAIL, PASSWORD, dismissTour, expectConnected, expectLoginPage, login, readKv, readQueue, requireCreds, writeQueue } from "./helpers";

test.beforeEach(() => requireCreds());

/** Jeton de renouvellement (cookie de session) tel que le navigateur le détient. */
const refreshCookie = async (ctx: BrowserContext) => (await ctx.cookies()).find((c) => c.name === "cliva_refresh");

/** Le serveur refuse ce cookie : la session est fermée en base. */
async function expectServerRefuses(raw: string, baseURL: string) {
  const api = await apiRequest.newContext({ baseURL });
  const res = await api.post("/api/auth/refresh", { headers: { Cookie: `cliva_refresh=${raw}` } });
  expect(res.status()).toBe(401);
  await api.dispose();
}

test("fermeture puis réouverture du navigateur : connexion demandée, session fermée côté serveur", async ({ browser, baseURL }) => {
  const c1 = await browser.newContext();
  const p1 = await c1.newPage();
  await login(p1);
  const cookie = await refreshCookie(c1);
  expect(cookie, "cookie de renouvellement posé").toBeTruthy();
  expect(cookie!.expires, "cookie de session : sans date d'expiration").toBe(-1);
  const state = await c1.storageState(); // un navigateur qui « reprend là où j'en étais » restaure les cookies de session
  await c1.close();

  const c2 = await browser.newContext({ storageState: state });
  const p2 = await c2.newPage();
  await p2.goto("/fr");
  await expectLoginPage(p2);
  await expect(p2.locator("header")).toHaveCount(0);
  await expectServerRefuses(cookie!.value, baseURL!);
  await c2.close();
});

test("navigateur qui restaure aussi sessionStorage (onglets rouverts) : un battement ancien suffit à redemander les identifiants", async ({ browser, baseURL }) => {
  const c1 = await browser.newContext();
  const p1 = await c1.newPage();
  await login(p1);
  const cookie = await refreshCookie(c1);
  const session = await p1.evaluate(() => JSON.stringify(Object.fromEntries(Object.entries(sessionStorage))));
  expect(session).toContain("cliva.session.alive");
  const state = await c1.storageState();
  await c1.close();

  const c2 = await browser.newContext({ storageState: state });
  await c2.addInitScript((s) => {
    for (const [k, v] of Object.entries(JSON.parse(s) as Record<string, string>)) sessionStorage.setItem(k, v);
  }, session);
  const p2 = await c2.newPage();
  await p2.clock.install({ time: Date.now() + 3 * 60_000 }); // trois minutes plus tard
  await p2.goto("/fr");
  await expectLoginPage(p2);
  await expectServerRefuses(cookie!.value, baseURL!);
  await c2.close();
});

test("rechargement (F5) dans le même onglet : on reste connecté, sans identifiants", async ({ page }) => {
  await login(page);
  const logins: string[] = [];
  page.on("request", (r) => {
    if (/\/auth\/(login|logout)$/.test(new URL(r.url()).pathname)) logins.push(r.url());
  });
  await page.reload();
  await expectConnected(page);
  await page.reload();
  await expectConnected(page);
  expect(logins, "aucune connexion ni déconnexion pendant les rechargements").toEqual([]);
});

test("deuxième onglet pendant qu'un onglet connecté est ouvert : il reçoit la session, sans identifiants", async ({ context, page }) => {
  await login(page);
  const second = await context.newPage();
  const calls: string[] = [];
  second.on("request", (r) => {
    if (/\/auth\/(login|logout)$/.test(new URL(r.url()).pathname)) calls.push(new URL(r.url()).pathname);
  });
  await second.goto("/fr");
  await expectConnected(second, 45_000);
  expect(calls).toEqual([]);
  // Le premier onglet est toujours connecté.
  await page.reload();
  await expectConnected(page);
});

test("inactivité : avertissement 1 min avant, « Rester connecté » prolonge, 15 min → déconnecté (serveur compris)", async ({ browser, baseURL }) => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.clock.install();
  await login(page);
  const cookie = (await refreshCookie(ctx))!;
  await page.evaluate(() => sessionStorage.setItem("cliva.off.unlock", JSON.stringify({ accountId: "x", salt: "x", raw: "x" }))); // clé du PIN en mémoire d'onglet

  await page.clock.fastForward("14:10");
  await expect(page.getByTestId("idle-warning")).toBeVisible();
  await expect(page.getByText("Vous allez être déconnecté")).toBeVisible();
  const left = Number(await page.getByTestId("idle-seconds").innerText());
  expect(left).toBeGreaterThan(0);
  expect(left).toBeLessThanOrEqual(60);

  await page.getByTestId("idle-stay").click(); // prolonge
  await expect(page.getByTestId("idle-warning")).toHaveCount(0);
  await page.clock.fastForward("13:00");
  await expect(page.getByTestId("idle-warning")).toHaveCount(0); // pas encore 14 min depuis le clic
  await page.clock.fastForward("01:30");
  await expect(page.getByTestId("idle-warning")).toBeVisible();

  await page.clock.fastForward("01:10"); // 15 min sans action
  await expectLoginPage(page);
  await expect(page.getByText(/période d'inactivité/)).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem("cliva.off.unlock")), "le code PIN est reverrouillé").toBeNull();
  expect(await page.evaluate(() => sessionStorage.getItem("cliva.session.alive"))).toBeNull();
  await expectServerRefuses(cookie.value, baseURL!);
  await ctx.close();
});

test("session de plus de 12 h : refusée par le serveur, même active — retour à la connexion", async ({ page }) => {
  await login(page);
  const n = await ageOpenSessions(EMAIL, { startedAt: new Date(Date.now() - 13 * 3600_000) });
  expect(n).toBeGreaterThan(0);
  // Le sondage de l'application (toutes les 10 s) est refusé : plus de renouvellement possible.
  await expectLoginPage(page, 60_000);
});

async function queueScenario(page: Page, ctx: BrowserContext, how: "inactivite" | "manuel", baseURL: string) {
  await login(page);
  await expect.poll(() => readKv(page, "off.last"), { timeout: 30_000 }).not.toBeNull();
  const accountId = ((await readKv(page, "off.last")) as { accountId: string }).accountId;
  const name = `E2E file hors ligne ${Date.now()}`;
  const phone = `07 ${String(Math.floor(Math.random() * 1e8)).padStart(8, "0").replace(/(..)(..)(..)(..)/, "$1 $2 $3 $4")}`;
  await writeQueue(page, accountId, [
    {
      opKey: randomUUID(),
      name: "clients.creer",
      input: { type: "particulier", name, phoneCode: "+225", phone, email: "", address: "", city: "Abidjan", contacts: [], commPrefs: { sms: true, whatsapp: false, email: false, call: false }, segment: "standard", payerName: name, payerTaxId: "" },
      clientNow: new Date().toISOString(),
    },
  ]);
  expect(await readQueue(page, accountId)).toHaveLength(1);

  if (how === "inactivite") {
    await page.clock.fastForward("14:10");
    await expect(page.getByTestId("idle-warning")).toBeVisible();
    await page.clock.fastForward("01:10");
  } else {
    await dismissTour(page);
    await page.locator("header button[aria-expanded]").last().click();
    await page.getByRole("button", { name: /se déconnecter/i }).click();
  }
  await expectLoginPage(page);
  expect(await readQueue(page, accountId), "la file d'envoi survit à la déconnexion").toHaveLength(1);

  // Nouvelle connexion du même compte : la file est rejouée et l'opération arrive au serveur.
  await login(page);
  await expect.poll(() => readQueue(page, accountId), { timeout: 60_000 }).toHaveLength(0);
  const api = await apiRequest.newContext({ baseURL });
  const token = ((await (await api.post("/api/auth/login", { data: { email: EMAIL, password: PASSWORD } })).json()) as { accessToken: string }).accessToken;
  const st = (await (await api.get("/api/state", { headers: { Authorization: `Bearer ${token}` } })).json()) as { data: { clients: { name: string }[] } };
  expect(st.data.clients.some((c) => c.name === name), "l'action mise en file est bien arrivée").toBe(true);
  await api.dispose();
  await ctx.close();
}

test("file hors ligne intacte après une déconnexion pour inactivité, puis rejouée à la reconnexion", async ({ browser, baseURL }) => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.clock.install();
  await queueScenario(page, ctx, "inactivite", baseURL!);
});

test("file hors ligne intacte après une déconnexion manuelle, puis rejouée à la reconnexion", async ({ browser, baseURL }) => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await queueScenario(page, ctx, "manuel", baseURL!);
});

test("hors ligne : à la réouverture le code PIN est exigé, la session n'est jamais reprise en silence", async ({ browser }) => {
  const ctx = await browser.newContext({ serviceWorkers: "allow" });
  const page = await ctx.newPage();
  await login(page);
  await expect
    .poll(() => page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.active && (await caches.keys()).some((k) => k.startsWith("cliva-pages"))), { timeout: 90_000 })
    .toBe(true);
  await expect.poll(() => readKv(page, "off.last"), { timeout: 30_000 }).not.toBeNull();

  // « Fermeture » (plus de marqueur de session dans l'onglet) puis réouverture SANS réseau.
  await ctx.setOffline(true);
  await page.evaluate(() => sessionStorage.clear());
  await page.reload();
  await expect(page.getByText(/code pin|protégez votre travail hors ligne/i).first()).toBeVisible({ timeout: 45_000 });
  await expect(page.locator("header")).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("cliva.logout.pending")), "fermeture à terminer dès le retour du réseau").toBe("1");

  // Le réseau revient : le cookie ne rouvre rien, les identifiants sont demandés.
  await ctx.setOffline(false);
  await page.reload();
  await expectLoginPage(page, 45_000);
  expect(await page.evaluate(() => localStorage.getItem("cliva.logout.pending"))).toBeNull();
  await ctx.close();
});
