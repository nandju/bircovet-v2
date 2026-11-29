/* Service worker de Cliva.
 *
 * Met en cache l'INTERFACE uniquement (pages, scripts, styles, icônes, sons).
 * JAMAIS /api : les données métier passent toujours par le réseau (ou par le
 * stockage local de l'application), elles ne sont jamais copiées ici.
 *
 * - /_next/static (fichiers versionnés) et ressources publiques : cache d'abord.
 * - Pages : réseau d'abord, dernière version en cache si hors ligne.
 * - Push : affiche la notification envoyée par l'API ; un clic ouvre l'écran.
 *
 * En développement (enregistré avec ?dev=1), aucun cache : seul le push sert.
 */
const DEV = new URL(self.location.href).searchParams.has("dev");
const CACHE = "cliva-ui-v1";
const STATIC_RE = /^\/(_next\/static\/|icons\/|images\/|sounds\/|favicon\.ico$|manifest\.webmanifest$)/;

self.addEventListener("install", () => self.skipWaiting());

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

  if (STATIC_RE.test(url.pathname)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok && res.type === "basic") cache.put(req, res.clone());
        return res;
      })(),
    );
    return;
  }

  if (req.mode === "navigate") {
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
