/* Service worker de Cliva.
 *
 * Met en cache l'INTERFACE uniquement (pages, scripts, styles, icônes, sons).
 * JAMAIS /api : les données métier passent toujours par le réseau (ou par la
 * copie locale de l'application), elles ne sont jamais copiées ici.
 *
 * Navigation hors ligne « douce » : chaque changement d'écran demande au
 * serveur la charge RSC de la page (?_rsc + en-tête RSC). Hors ligne, si
 * elle échoue, Next recharge toute la page. On garde donc, pour CHAQUE route,
 * le HTML ET la charge RSC complète (clé normalisée = type + chemin, sans le
 * paramètre _rsc ni les en-têtes du routeur) :
 * - préchargés à l'installation et à chaque nouveau build (liste lue dans
 *   /offline-manifest.json, tirée du manifeste du build) ; les routes vues en
 *   ligne et absentes du cache y sont ajoutées ;
 * - routes dynamiques ([id]) : un MODÈLE est préchargé avec un identifiant
 *   factice, remplacé à la volée par l'identifiant demandé (les fiches lisent
 *   leurs données dans la copie locale côté navigateur) ;
 * - en ligne : toujours le réseau d'abord (HTML et RSC), le cache ne sert que
 *   hors ligne ; jamais la coquille « / » à la place d'une autre page.
 * - /_next/static (versionnés) et ressources publiques : cache d'abord.
 * - Préchargements du routeur (Next-Router-Prefetch) hors ligne : refus
 *   immédiat (non bloquant) — la navigation retombe sur la charge en cache.
 * - Push : affiche la notification envoyée par l'API ; un clic ouvre l'écran.
 *
 * En développement (enregistré avec ?dev=1), aucun cache : seul le push sert.
 */
const DEV = new URL(self.location.href).searchParams.has("dev");
// Suffixe v2 : les téléphones déjà installés reçoivent le nouveau logo et le
// nouveau CSS (les anciens caches « cliva-* » sont supprimés à l'activation).
const META = "cliva-meta-v2";
const STATIC = "cliva-static-v2";
const PAGES_PREFIX = "cliva-pages-v2-";
const BUILD_KEY = "/__cliva/build";
const MANIFEST_URL = "/offline-manifest.json";
// Identifiant factice des modèles de routes dynamiques ([id]).
const TPL_ID = "cliva-offline-tpl";
const STATIC_RE = /^\/(_next\/static\/|icons\/|images\/|sounds\/|favicon\.ico$|manifest\.webmanifest$)/;
const PUBLIC_ASSETS = [
  "/manifest.webmanifest",
  "/favicon.ico",
  "/images/logo/cliva-192.png",
  "/images/logo/cliva-512.png",
  "/sounds/notification.wav",
];
// En-têtes à ne pas recopier : le corps servi depuis le cache est déjà décodé
// et sa longueur change quand l'identifiant du modèle est remplacé.
const DROP_HEADERS = ["content-length", "content-encoding", "transfer-encoding"];

const normPath = (p) => (p.length > 1 && p.endsWith("/") ? p.slice(0, -1) : p);
/** Pages publiques : jamais interceptées ni mises en cache (le lien porte
 *  les données du cabinet — rien ne doit être servi depuis un cache). */
const PUBLIC_ONLY = /^\/(?:[a-z]{2}\/)?inscription$/;
const pageKey = (kind, p) => `/__cliva/${kind}${p}`;
const tplPath = (route) => route.replace(/\[[^\]]+\]/g, TPL_ID);
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Modèles des routes dynamiques à un seul paramètre (/clients/[id], /clients/[id]/modifier…). */
function compileTemplates(routes) {
  return routes
    .filter((r) => (r.match(/\[/g) || []).length === 1 && !r.includes("[..."))
    .map((r) => ({
      re: new RegExp("^" + r.split("/").map((s) => (/^\[[^\]]+\]$/.test(s) ? "([^/]+)" : escapeRe(s))).join("/") + "$"),
      path: tplPath(r),
    }));
}

/* ---------- Build courant ---------- */

let current = null; // { buildId, cache, routes, templates }

async function getCurrent() {
  if (current) return current;
  const res = await (await caches.open(META)).match(BUILD_KEY);
  if (!res) return null;
  const m = await res.json();
  current = { buildId: m.buildId, cache: PAGES_PREFIX + m.buildId, routes: m.routes, templates: compileTemplates(m.routes) };
  return current;
}

/** Réponse servie depuis le cache : nouvelle Response (URL = celle demandée). */
function rebuild(res, body) {
  const headers = new Headers(res.headers);
  DROP_HEADERS.forEach((h) => headers.delete(h));
  return new Response(body, { status: res.status, statusText: res.statusText, headers });
}

async function putIfOk(cache, key, res) {
  if (res && res.ok && res.type === "basic" && !res.redirected) await cache.put(key, res);
}

/** Enregistre le HTML et la charge RSC COMPLÈTE d'une route (sans état du routeur). */
async function savePage(cache, p) {
  const [html, rsc] = await Promise.all([
    fetch(p, { cache: "no-store" }),
    // Sans en-tête d'état du routeur, le paramètre attendu par Next est vide (« ?_rsc »).
    fetch(`${p}?_rsc`, { cache: "no-store", headers: { RSC: "1" } }),
  ]);
  await putIfOk(cache, pageKey("html", p), html);
  if ((rsc.headers.get("content-type") || "").startsWith("text/x-component")) await putIfOk(cache, pageKey("rsc", p), rsc);
}

/** Exécute des tâches avec un parallélisme borné (le serveur n'est pas inondé). */
async function pool(tasks, size) {
  let i = 0;
  const worker = async () => {
    while (i < tasks.length) {
      const task = tasks[i++];
      await task().catch(() => {});
    }
  };
  await Promise.all(Array.from({ length: size }, worker));
}

/** Précharge toutes les pages du build (HTML + RSC) et ses fichiers, puis bascule dessus. */
async function precache(manifest) {
  const pages = await caches.open(PAGES_PREFIX + manifest.buildId);
  const statics = await caches.open(STATIC);
  await pool(
    [
      ...manifest.routes.filter((r) => !PUBLIC_ONLY.test(tplPath(r))).map((r) => () => savePage(pages, tplPath(r))),
      ...[...manifest.assets, ...PUBLIC_ASSETS].map((a) => async () => {
        if (!(await statics.match(a))) await putIfOk(statics, a, await fetch(a, { cache: "reload" }));
      }),
    ],
    6,
  );
  await (await caches.open(META)).put(BUILD_KEY, Response.json({ buildId: manifest.buildId, routes: manifest.routes }));
  current = null;
  await prune(manifest);
}

/** Supprime les caches des anciens builds et les fichiers /_next/static disparus. */
async function prune(manifest) {
  const keep = [META, STATIC, PAGES_PREFIX + manifest.buildId];
  const keys = await caches.keys();
  await Promise.all(keys.filter((k) => k.startsWith("cliva-") && !keep.includes(k)).map((k) => caches.delete(k)));
  if (!manifest.assets.length) return;
  const wanted = new Set(manifest.assets);
  const statics = await caches.open(STATIC);
  for (const req of await statics.keys()) {
    const p = new URL(req.url).pathname;
    if (p.startsWith("/_next/static/") && !wanted.has(p)) await statics.delete(req);
  }
}

async function fetchManifest() {
  const res = await fetch(MANIFEST_URL, { cache: "no-store" });
  if (!res.ok) throw new Error("manifeste hors ligne indisponible");
  return res.json();
}

// Nouveau déploiement : sw.js ne change pas forcément, on compare donc
// l'identifiant de build (au plus une fois par minute, en ligne seulement).
let lastCheck = 0;
let updating = null;
function checkForUpdate() {
  if (updating || Date.now() - lastCheck < 60_000) return updating || Promise.resolve();
  lastCheck = Date.now();
  updating = (async () => {
    const manifest = await fetchManifest();
    const cur = await getCurrent();
    if (!cur || cur.buildId !== manifest.buildId) await precache(manifest);
  })()
    .catch(() => {})
    .finally(() => (updating = null));
  return updating;
}

/** Route vue en ligne mais absente du cache (ni page, ni modèle) : on l'ajoute. */
async function rememberVisit(p) {
  const cur = await getCurrent();
  if (!cur || cur.templates.some((t) => t.re.test(p))) return;
  const cache = await caches.open(cur.cache);
  if (!(await cache.match(pageKey("rsc", p)))) await savePage(cache, p).catch(() => {});
}

/** Page (HTML ou RSC) depuis le cache : la route elle-même, sinon son modèle [id]. */
async function fromPages(kind, p) {
  const cur = await getCurrent();
  if (!cur) return null;
  const cache = await caches.open(cur.cache);
  const hit = await cache.match(pageKey(kind, p));
  if (hit) return rebuild(hit, hit.body);
  for (const t of cur.templates) {
    const m = p.match(t.re);
    if (!m) continue;
    const id = decodeURIComponent(m[1]);
    // Identifiants de l'application : lettres, chiffres, tirets (sans risque dans le JSON/JS du modèle).
    if (!/^[\w.-]+$/.test(id)) return null;
    const tpl = await cache.match(pageKey(kind, t.path));
    if (!tpl) return null;
    return rebuild(tpl, (await tpl.text()).split(TPL_ID).join(id));
  }
  return null;
}

/** Hors ligne, page jamais enregistrée : message clair, JAMAIS la coquille « / ». */
function offlinePage() {
  return new Response(
    `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Hors ligne | Cliva</title></head>` +
      `<body style="font-family:system-ui,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0;padding:1rem;text-align:center">` +
      `<div><h1 style="font-size:1.25rem">Page indisponible hors ligne</h1><p>Cette page n'a pas encore été enregistrée sur cet appareil.</p>` +
      `<p><a href="/" style="color:#465fff">Retour à l'accueil</a></p></div></body></html>`,
    { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
}

/* ---------- Cycle de vie ---------- */

self.addEventListener("install", (event) => {
  // Préchargement complet puis relève immédiate — sans rechargement de page.
  event.waitUntil((DEV ? Promise.resolve() : fetchManifest().then(precache).catch(() => {})).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const cur = DEV ? null : await getCurrent();
      const keep = DEV ? [] : [META, STATIC, cur ? cur.cache : ""];
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith("cliva-") && !keep.includes(k)).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

/* ---------- Requêtes ---------- */

self.addEventListener("fetch", (event) => {
  if (DEV) return;
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // Autre origine (API distante, polices Google…) ou API : jamais interceptés.
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname === "/api") return;
  if (req.headers.has("range")) return;
  const p = normPath(url.pathname);
  // Page publique : réseau direct, aucun passage par le cache.
  if (PUBLIC_ONLY.test(p)) return;

  // Charge RSC du routeur (changement d'écran ou préchargement d'un lien).
  if (req.headers.get("rsc") === "1" || url.searchParams.has("_rsc")) {
    const prefetch = req.headers.has("next-router-prefetch") || req.headers.has("next-router-segment-prefetch");
    event.respondWith(
      (async () => {
        try {
          const res = await fetch(req);
          if (!prefetch && res.ok) event.waitUntil(rememberVisit(p));
          return res;
        } catch {
          // Préchargement : refus immédiat, la navigation utilisera la charge en cache.
          if (prefetch) return new Response(null, { status: 503 });
          return (await fromPages("rsc", p)) || new Response(null, { status: 503 });
        }
      })(),
    );
    return;
  }

  if (STATIC_RE.test(url.pathname)) {
    // Fichiers versionnés du build et ressources publiques : cache d'abord.
    event.respondWith(
      (async () => {
        const cache = await caches.open(STATIC);
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        await putIfOk(cache, req, res.clone());
        return res;
      })(),
    );
    return;
  }

  if (req.mode === "navigate") {
    // Pages : réseau d'abord ; hors ligne, la page (ou son modèle) en cache.
    event.respondWith(
      (async () => {
        try {
          const res = await fetch(req);
          if (res.ok) event.waitUntil(Promise.all([rememberVisit(p), checkForUpdate()]));
          return res;
        } catch {
          return (await fromPages("html", p)) || offlinePage();
        }
      })(),
    );
  }
});

/* ---------- Push ---------- */

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "Cliva";
  event.waitUntil(
    (async () => {
      // Cliva ouverte et visible : la fenêtre dans l'application suffit.
      const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      if (wins.some((w) => w.visibilityState === "visible" && w.focused)) return;
      // Le SON de cette notification est celui du téléphone ou de l'ordinateur
      // (réglages système), pas celui de Cliva.
      await self.registration.showNotification(title, {
        body: data.body || "",
        tag: data.tag,
        icon: "/images/logo/cliva-192.png",
        badge: "/images/logo/cliva-192.png",
        data: { url: data.url || "/" },
      });
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL((event.notification.data && event.notification.data.url) || "/", self.location.origin);
  if (target.origin !== self.location.origin) return;
  event.waitUntil(
    (async () => {
      const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const win = wins.find((w) => new URL(w.url).origin === self.location.origin);
      if (win) {
        await win.focus();
        if ("navigate" in win) return win.navigate(target.href);
        return;
      }
      return self.clients.openWindow(target.href);
    })(),
  );
});
