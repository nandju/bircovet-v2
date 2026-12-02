/* Service worker de Cliva.
 *
 * Met en cache l'INTERFACE uniquement (pages, scripts, styles, icônes, sons).
 * JAMAIS /api : les données métier passent toujours par le réseau (ou par le
 * stockage local de l'application), elles ne sont jamais copiées ici.
 *
 * - À l'installation : précharge les pages de l'application ET tous les
 *   fichiers du build qu'elles référencent (/_next/static — JS, CSS, polices).
 *   Un démarrage à froid hors ligne peut donc servir l'application complète.
 * - /_next/static (fichiers versionnés) et ressources publiques : cache d'abord
 *   (les noms changent à chaque build, un fichier en cache reste valide).
 * - Pages : réseau d'abord ; hors ligne, la page demandée en cache, sinon la
 *   page d'accueil (coquille de l'application) — toute navigation hors ligne
 *   reçoit une page de l'application.
 * - Requêtes de données du routeur (?_rsc=…) : jamais interceptées. Hors ligne
 *   elles échouent ; le routeur retombe alors sur UNE navigation classique,
 *   servie depuis le cache — un seul rechargement, jamais de boucle.
 * - Changement de version : nouveau nom de cache, préchargement des nouveaux
 *   fichiers, suppression des anciens caches, prise de contrôle des pages —
 *   sans aucun rechargement forcé.
 * - Push : affiche la notification envoyée par l'API ; un clic ouvre l'écran.
 *
 * En développement (enregistré avec ?dev=1), aucun cache : seul le push sert.
 */
const DEV = new URL(self.location.href).searchParams.has("dev");
const CACHE = "cliva-ui-v2";
const STATIC_RE = /^\/(_next\/static\/|icons\/|images\/|sounds\/|favicon\.ico$|manifest\.webmanifest$)/;
// Pages de l'application préchargées : la coquille (/) et l'écran de connexion
// réel (/signin — indispensable : hors ligne, servir « / » à /signin afficherait
// l'arbre des pages protégées au lieu du formulaire de connexion).
const APP_PAGES = ["/", "/signin"];
const APP_ASSETS = [
  "/manifest.webmanifest",
  "/favicon.ico",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-192.png",
  "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png",
  "/icons/badge-96.png",
  "/sounds/notification.wav",
];

/** Met en cache une réponse si elle est propre (200, même origine). */
async function putIfOk(cache, key, res) {
  if (res && res.ok && res.type === "basic") await cache.put(key, res);
}

/** Précharge les pages de l'application puis les fichiers du build cités dans leur HTML. */
async function precache() {
  const cache = await caches.open(CACHE);
  // 1. Pages + petites ressources publiques (réseau direct, en parallèle).
  await Promise.allSettled(
    [...APP_PAGES, ...APP_ASSETS].map(async (path) => {
      await putIfOk(cache, path, await fetch(path, { cache: "reload" }));
    }),
  );
  // 2. Fichiers du build référencés par les pages (balises script/link).
  const assets = new Set();
  for (const page of APP_PAGES) {
    const res = await cache.match(page);
    if (!res) continue;
    const html = await res.clone().text();
    for (const m of html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g)) {
      assets.add(m[1].replace(/&amp;/g, "&"));
    }
  }
  await Promise.allSettled(
    [...assets].map(async (url) => {
      await putIfOk(cache, url, await fetch(url, { cache: "reload" }));
    }),
  );
}

self.addEventListener("install", (event) => {
  // En dev aucun préchargement ; en prod, précharger puis prendre la relève
  // immédiatement (sans rechargement de page : seul le réseau est intercepté).
  event.waitUntil((DEV ? Promise.resolve() : precache().catch(() => {})).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith("cliva-") && (DEV || k !== CACHE)).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  if (DEV) return;
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // Autre origine (API distante, polices Google…) ou API : jamais interceptés.
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname === "/api") return;
  if (req.headers.has("range")) return;
  // Données du routeur (RSC/prefetch) : pas de cache — un échec hors ligne
  // déclenche au plus une navigation classique, servie depuis le cache.
  if (url.searchParams.has("_rsc")) return;

  if (STATIC_RE.test(url.pathname)) {
    // Fichiers versionnés du build et ressources publiques : cache d'abord.
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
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
    // Pages : réseau d'abord ; hors ligne, la page demandée en cache, sinon la
    // coquille de l'application — toute navigation reçoit une page servie.
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        try {
          const res = await fetch(req);
          if (res.ok && res.type === "basic" && !res.redirected) cache.put(req, res.clone());
          return res;
        } catch {
          return (await cache.match(req)) || (await cache.match("/")) || Response.error();
        }
      })(),
    );
  }
});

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
        icon: "/icons/icon-192.png",
        badge: "/icons/badge-96.png",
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
