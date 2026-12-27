const CACHE_NAME = "muhdora-v60";
const CORE_FILES = ["./","./index.html","./explore.html","./styles.css","./app.js","./account.js","./supabase.js","./notifications.js","./push-notifications.js","./wallet.js","./wallet.html","./requests.html","./requests-page.js","./profile.html","./profile-page.js","./settings.html","./settings.js","./notifications-page.html","./notifications-page.js","./portal-menu.js","./provider.html","./provider-jobs.html","./provider-earnings.html","./provider.js","./provider.css","./manifest.webmanifest","./icon.svg"];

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
self.addEventListener("push", event => {
  event.waitUntil((async () => {
    let payload = {};
    try { payload = event.data ? event.data.json() : {}; }
    catch (_) { payload = { body: event.data ? event.data.text() : "You have a new MUHDORA update." }; }

    const clientsList = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const visibleClient = clientsList.find(client => client.visibilityState === "visible");
    if (visibleClient) {
      visibleClient.postMessage({ type: "MUHDORA_PUSH_NOTIFICATION", payload });
    }

    // Always display an Android/browser notification, even when the MUHDORA
    // page is open. The in-page message above is an additional convenience.
    await self.registration.showNotification(payload.title || "MUHDORA update", {
      body: payload.body || "You have a new service update.",
      icon: payload.icon || "./icon.svg",
      badge: payload.badge || "./icon.svg",
      tag: payload.tag || "muhdora-update",
      renotify: true,
      data: { url: payload.url || "./notifications-page.html" }
    });
  })());
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "./notifications-page.html", self.location.origin).href;
  event.waitUntil((async () => {
    const clientsList = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of clientsList) {
      if (new URL(client.url).origin === self.location.origin) {
        await client.navigate(target);
        return client.focus();
      }
    }
    return self.clients.openWindow(target);
  })());
});
