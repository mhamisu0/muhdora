const CACHE_NAME = "muhdora-v43";
const CORE_FILES = ["./","./index.html","./styles.css","./app.js","./account.js","./supabase.js","./notifications.js","./wallet.js","./wallet.html","./requests.html","./requests-page.js","./profile.html","./profile-page.js","./settings.html","./settings.js","./notifications-page.html","./notifications-page.js","./portal-menu.js","./manifest.webmanifest","./icon.svg"];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(CORE_FILES);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET" || new URL(event.request.url).origin !== self.location.origin) return;
  const url = new URL(event.request.url);
  const isDocumentOrCode = url.pathname.endsWith(".html") || url.pathname.endsWith(".js") || url.pathname.endsWith(".css");
  if (isDocumentOrCode) {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(event.request, {cache:"no-store"});
        if (fresh && fresh.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(event.request, fresh.clone());
        }
        return fresh;
      } catch (error) {
        const cached = await caches.match(event.request);
        if (cached) return cached;
        throw error;
      }
    })());
    return;
  }
  event.respondWith((async () => {
    const cached = await caches.match(event.request);
    if (cached) return cached;
    const fresh = await fetch(event.request);
    if (fresh && fresh.ok) {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(event.request, fresh.clone());
    }
    return fresh;
  })());
});