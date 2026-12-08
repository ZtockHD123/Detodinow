// Service worker de Detodinow.
// - Páginas: red primero; sin conexión muestra /offline.
// - Archivos estáticos de Next (/_next/static): caché primero (tienen hash en el nombre).
// - Imágenes: se sirven desde caché y se actualizan en segundo plano.
// Los datos de precios NO se guardan en caché para no mostrar precios viejos como actuales.

const VERSION = "v1";
const CACHE_PAGINAS = `detodinow-paginas-${VERSION}`;
const CACHE_ESTATICOS = `detodinow-estaticos-${VERSION}`;
const CACHE_IMAGENES = `detodinow-imagenes-${VERSION}`;
const PAGINA_OFFLINE = "/offline";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_PAGINAS)
      .then((cache) => cache.add(new Request(PAGINA_OFFLINE, { cache: "reload" })))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  const vigentes = [CACHE_PAGINAS, CACHE_ESTATICOS, CACHE_IMAGENES];
  event.waitUntil(
    caches
      .keys()
      .then((nombres) =>
        Promise.all(
          nombres
            .filter((n) => n.startsWith("detodinow-") && !vigentes.includes(n))
            .map((n) => caches.delete(n)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const cache = await caches.open(CACHE_PAGINAS);
        return (await cache.match(PAGINA_OFFLINE)) ?? Response.error();
      }),
    );
    return;
  }

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.open(CACHE_ESTATICOS).then(async (cache) => {
        const enCache = await cache.match(request);
        if (enCache) return enCache;
        const respuesta = await fetch(request);
        if (respuesta.ok) cache.put(request, respuesta.clone());
        return respuesta;
      }),
    );
    return;
  }

  if (request.destination === "image") {
    event.respondWith(
      caches.open(CACHE_IMAGENES).then(async (cache) => {
        const enCache = await cache.match(request);
        const deRed = fetch(request)
          .then((respuesta) => {
            if (respuesta.ok) cache.put(request, respuesta.clone());
            return respuesta;
          })
          .catch(() => enCache ?? Response.error());
        return enCache ?? deRed;
      }),
    );
  }
});
