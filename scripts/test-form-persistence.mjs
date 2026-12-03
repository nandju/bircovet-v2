/**
 * Test de persistance de la saisie — BUG « les champs se vident pendant la saisie ».
 *
 * Scénario : ouvre la vente au comptoir dans un vrai navigateur, saisit du
 * texte, provoque TROIS nouvelles versions de l'état depuis « un autre poste »
 * (opérations API directes), attend que le poste de travail les découvre par
 * son sondage, puis vérifie que le texte saisi est INTACT.
 *
 * Prérequis : front sur FRONT_URL (défaut http://localhost:3000, build+start),
 * API sur API_URL (défaut http://localhost:3001/api). Compte : DG_EMAIL /
 * DG_PASSWORD (défaut dg@cliva.demo / mot de passe du seed local).
 *
 * Lancer : node scripts/test-form-persistence.mjs
 */
import { spawn, execSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const FRONT = process.env.FRONT_URL ?? "http://localhost:3000";
const API = process.env.API_URL ?? "http://localhost:3001/api";
const EMAIL = process.env.DG_EMAIL ?? "dg@cliva.demo";
const PASSWORD = process.env.DG_PASSWORD ?? "demo1234567";
const POLL_WAIT_MS = 13_000; // sondage version ≈ 10 s + marge

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fail = (msg) => { console.error(`\n✘ ÉCHEC : ${msg}\n`); process.exit(1); };

function chromePath() {
  for (const p of [
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    `${process.env.LOCALAPPDATA}/Google/Chrome/Application/chrome.exe`,
  ]) {
    try { execSync(`"${p}" --version`, { stdio: "pipe" }); return p; } catch { /* suivant */ }
  }
  fail("Chrome introuvable — installez Chrome ou adaptez chromePath().");
}

/* ---- CDP minimal sur WebSocket natif Node ---- */
class Cdp {
  constructor(ws) { this.ws = ws; this.id = 0; this.pending = new Map(); }
  static async connect(url) {
    const ws = new WebSocket(url);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    const c = new Cdp(ws);
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && c.pending.has(m.id)) { c.pending.get(m.id)(m); c.pending.delete(m.id); }
    };
    return c;
  }
  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((res) => this.pending.set(id, res)).then((m) => {
      if (m.error) throw new Error(`${method}: ${m.error.message}`);
      return m.result;
    });
  }
  async eval(expr) {
    const r = await this.send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(`page: ${r.exceptionDetails.text} ${r.exceptionDetails.exception?.description ?? ""}`);
    return r.result.value;
  }
}

async function main() {
  console.log("Persistance de la saisie lors de rechargements d'état\n");
  // 1) Navigateur CDP.
  const profile = mkdtempSync(join(tmpdir(), "cliva-cdp-"));
  const chrome = spawn(chromePath(), [
    "--remote-debugging-port=9223", `--user-data-dir=${profile}`, "--headless=new",
    "--no-first-run", "--disable-extensions", "about:blank",
  ], { stdio: "ignore" });
  const cleanup = () => { try { chrome.kill(); } catch { /* */ } try { rmSync(profile, { recursive: true, force: true }); } catch { /* */ } };
  process.on("exit", cleanup);
  try {
    // 2) Onglet.
    let targets;
    for (let i = 0; i < 30; i++) {
      await sleep(400);
      try { targets = await (await fetch("http://127.0.0.1:9223/json/list")).json(); if (targets.length) break; } catch { /* démarrage */ }
    }
    const page = targets.find((t) => t.type === "page");
    if (!page) fail("onglet CDP introuvable");
    const cdp = await Cdp.connect(page.webSocketDebuggerUrl);
    await cdp.send("Page.enable");

    // 3) Connexion par le formulaire réel.
    await cdp.send("Page.navigate", { url: `${FRONT}/signin` });
    await sleep(4500);
    const typed = await cdp.eval(`(() => {
      const set = (el, v) => { const s = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set; s.call(el, v); el.dispatchEvent(new Event("input", { bubbles: true })); };
      const email = document.querySelector('input[type="email"], input[name="email"]');
      const pass = document.querySelector('input[type="password"]');
      if (!email || !pass) return "forme introuvable";
      set(email, ${JSON.stringify(EMAIL)}); set(pass, ${JSON.stringify(PASSWORD)});
      document.querySelector('form button[type="submit"]').click();
      return "ok";
    })()`);
    if (typed !== "ok") fail(`formulaire de connexion : ${typed}`);
    await sleep(6000);
    const url1 = await cdp.eval("location.pathname");
    if (!url1 || url1.includes("signin")) fail(`connexion refusée pour ${EMAIL} (url: ${url1}) — réglez DG_EMAIL/DG_PASSWORD`);
    console.log("  ✔ connecté");

    // 4) Vente au comptoir : saisie dans le formulaire.
    await cdp.send("Page.navigate", { url: `${FRONT}/stock/vente` });
    await sleep(5000);
    const typed2 = await cdp.eval(`(() => {
      const el = document.querySelector('input[aria-label="Problème rencontré"]');
      if (!el) return "champ introuvable";
      const s = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
      s.call(el, "toux persistante — saisie de test");
      el.dispatchEvent(new Event("input", { bubbles: true }));
      return document.querySelector('input[aria-label="Problème rencontré"]').value;
    })()`);
    if (typed2 !== "toux persistante — saisie de test") fail(`saisie impossible : ${typed2}`);
    console.log("  ✔ texte saisi dans le formulaire de vente");

    // 5) « Autre poste » : session API directe.
    const login = await (await fetch(`${API}/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: EMAIL, password: PASSWORD }) })).json();
    if (!login.accessToken) fail("connexion API directe impossible");
    const H = { "content-type": "application/json", authorization: `Bearer ${login.accessToken}` };
    const st = await (await fetch(`${API}/state`, { headers: H })).json();
    const dg = st.data.users.find((u) => u.roleId === "dg");
    const myId = st.data.users.find((u) => u.email === EMAIL)?.id ?? dg.id;

    // 6) Trois nouvelles versions, lecture du champ après chaque sondage.
    for (let round = 1; round <= 3; round++) {
      const op = {
        opKey: crypto.randomUUID(),
        name: "agenda.indisponibilite.ajouter",
        input: { userId: myId, start: "2030-01-0" + round + "T08:00", end: "2030-01-0" + round + "T09:00", reason: "test persistance (à supprimer)" },
        clientNow: new Date().toISOString(),
      };
      const res = await (await fetch(`${API}/ops`, { method: "POST", headers: H, body: JSON.stringify(op) })).json();
      if (!res.ok) fail(`opération du « second poste » refusée : ${res.error ?? JSON.stringify(res)}`);
      console.log(`  · version avancée par l'autre poste (tour ${round}/3), attente du sondage…`);
      await sleep(POLL_WAIT_MS);
      const v = await cdp.eval(`document.querySelector('input[aria-label="Problème rencontré"]')?.value ?? "CHAMP DISPARU"`);
      if (v !== "toux persistante — saisie de test") fail(`tour ${round} : la saisie a été effacée (valeur lue : « ${v} »)`);
      console.log(`  ✔ tour ${round}/3 : saisie intacte après rechargement de l'état`);
    }
    console.log("\n  ✔✔ TEST RÉUSSI : 3 rechargements d'état, saisie intacte.\n");
  } finally {
    cleanup();
  }
}

main().catch((e) => fail(e.message));
