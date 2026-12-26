/*
 * Cliva — ouverture rapide et sans réseau.
 * Fichiers de l'application (/_next/static/…) : leur nom change à chaque version, donc la copie de l'appareil est toujours juste ; on la sert tout de suite.
 * Pages : réseau d'abord (dernière version), copie de l'appareil si le réseau est coupé ou met plus de 3 secondes ; la page neuve est gardée pour l'ouverture suivante.
 * Les données ne passent pas par ici : elles sont dans IndexedDB ; les appels au serveur (/api/…) ne sont jamais mis en cache.
 */
const CACHE = "cliva-app-v2";
const SLOW_MS = 3000;
const MAX_FILES = 500;

self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(["/"]).catch(() => undefined)));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("cliva-app-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

/** Garde une copie, et retire les plus anciens fichiers d'anciennes versions. */
async function keep(req, res) {
  if (!res.ok || (res.type !== "basic" && res.type !== "default")) return;
  const c = await caches.open(CACHE);
  await c.put(req, res);
  const files = (await c.keys()).filter((r) => new URL(r.url).pathname.startsWith("/_next/static/"));
  await Promise.all(files.slice(0, Math.max(0, files.length - MAX_FILES)).map((r) => c.delete(r)));
}

/** Copie gardée. Pour une page entière, seulement du HTML : jamais les fragments internes de la même adresse (?_rsc=…). */
async function copyOf(req) {
  if (req.mode !== "navigate") return caches.match(req);
  const c = await caches.open(CACHE);
  const hits = [await c.match(req), ...(await c.matchAll(req, { ignoreSearch: true }))];
  return hits.find((r) => r && (r.headers.get("content-type") || "").includes("text/html"));
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  const network = () =>
    fetch(req).then((res) => {
      const copy = res.clone();
      e.waitUntil(keep(req, copy).catch(() => undefined));
      return res;
    });

  if (url.pathname.startsWith("/_next/static/")) {
    e.respondWith(copyOf(req).then((hit) => hit || network()));
    return;
  }

  const fresh = network();
  const offline = async () => {
    const hit = await copyOf(req);
    if (hit) return hit;
    if (req.mode === "navigate") return (await caches.match("/")) || (await caches.match("/index.html")) || Response.error();
    return Response.error();
  };
  if (req.mode !== "navigate") {
    e.respondWith(fresh.catch(offline));
    return;
  }
  // Réseau lent : la copie de cette page exacte s'ouvre après 3 secondes ; sinon on continue d'attendre le réseau.
  const slow = new Promise((ok) => setTimeout(ok, SLOW_MS)).then(() => copyOf(req)).then((hit) => hit || fresh);
  e.respondWith(Promise.race([fresh, slow]).catch(offline));
  e.waitUntil(fresh.catch(() => undefined));
});

/* v114 : appui sur une alerte de l'appareil → Cliva revient au premier plan, sur le bon écran. */
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "/";
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      const open = list[0];
      if (!open) return self.clients.openWindow(url);
      open.postMessage({ type: "cliva-open", url });
      return open.focus();
    }),
  );
});
