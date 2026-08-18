/* GiveBlood PWA service worker.
 * Precaches the offline shell (Centres, FAQ, Profile, /offline) so donors can still
 * read them without a connection. Navigations use network-first with an offline
 * fallback; static assets use cache-first. Authenticated API routes are never
 * cached and always pass through. */

const VERSION = "v4";
const CACHE_NAME = `giveblood-${VERSION}`;

const PRECACHE_URLS = ["/offline", "/centres", "/faq", "/profile"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      await Promise.all(
        PRECACHE_URLS.map(async (url) => {
          try {
            await cache.add(new Request(url, { cache: "reload" }));
          } catch {
            // a precache miss shouldn't fail the install step
          }
        }),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)),
      );
      await self.clients.claim();
    })(),
  );
});

function isStaticAsset(url) {
  // Never cache Next.js / Turbopack bundles. Chunk URL paths can be reused
  // across rebuilds in dev, so cache-first would serve stale client code.
  if (url.pathname.startsWith("/_next/")) return false;
  return /\.(png|jpg|jpeg|webp|svg|ico|css|js|woff2?|ttf)$/i.test(url.pathname);
}

function shouldBypass(url) {
  if (url.origin !== self.location.origin) return true;
  if (url.pathname.startsWith("/api/")) return true;
  if (url.pathname.endsWith("/mockServiceWorker.js")) return true;
  // Always hit the network for Next/Turbopack runtime assets.
  if (url.pathname.startsWith("/_next/")) return true;
  return false;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (shouldBypass(url)) return;

  if (request.mode === "navigate") {
    event.respondWith(handleNavigate(request));
    return;
  }

  if (isStaticAsset(url)) {
    event.respondWith(handleStatic(request));
    return;
  }
});

async function handleNavigate(request) {
  // Never cache HTML documents. Next/Turbopack embeds chunk URLs that change
  // across rebuilds; a cached shell can hydrate against missing/stale JS and
  // render a blank page (especially on /dashboard after deploys or `next dev`).
  try {
    return await fetch(request);
  } catch {
    const cached = await caches.match(request);
    if (cached) return cached;
    const offline = await caches.match("/offline");
    if (offline) return offline;
    return new Response("Offline", { status: 503, statusText: "Offline" });
  }
}

async function handleStatic(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(CACHE_NAME);
      cache.put(request, response.clone()).catch(() => {});
    }
    return response;
  } catch {
    return cached ?? Response.error();
  }
}
