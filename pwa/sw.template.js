/* Service worker del Cuaderno EAD (solo versión web; el Artifact de Claude no admite service workers).
 * Lo genera vite.config.ts al compilar: la versión y la lista de archivos se rellenan con los del build.
 * - Navegación: primero la red, y sin conexión la copia guardada de index.html.
 * - Archivos del build (con hash en el nombre): primero la copia guardada.
 * - Google Fonts: copia guardada y actualización en segundo plano.
 * - Supabase y la API de Claude nunca pasan por aquí (otro origen, no se interceptan). */
const VERSION = "__VERSION__";
const CACHE = `ead-${VERSION}`;
const PRECACHE = __PRECACHE__;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("ead-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (url.origin !== self.location.origin) {
    if (/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
      event.respondWith(
        caches.open(CACHE).then(async (c) => {
          const hit = await c.match(req, { ignoreVary: true });
          const net = fetch(req)
            .then((r) => {
              if (r.ok || r.type === "opaque") c.put(req, r.clone());
              return r;
            })
            .catch(() => hit);
          return hit || net;
        }),
      );
    }
    return;
  }

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((r) => {
          const copy = r.clone();
          caches.open(CACHE).then((c) => c.put("./index.html", copy));
          return r;
        })
        .catch(async () => (await caches.match("./index.html", { ignoreVary: true })) || (await caches.match("./", { ignoreVary: true })) || Response.error()),
    );
    return;
  }

  event.respondWith(
    // ignoreVary: los scripts de módulo llevan cabecera Origin y la copia guardada no; sin esto no coinciden.
    caches.match(req, { ignoreVary: true }).then(
      (hit) =>
        hit ||
        fetch(req).then((r) => {
          if (r.ok) {
            const copy = r.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return r;
        }),
    ),
  );
});
