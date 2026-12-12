const CACHE_NAME = "muhdora-v16";
const FILES_TO_CACHE = ["./","./index.html","./admin.html","./admin.js?v=16","./provider.html","./provider.js","./provider.html","./provider.js","./reset-password.html","./signup.html","./login.html","./forgot-password.html","./styles.css","./app.js","./account.js","./supabase.js","./manifest.webmanifest","./icon.svg"];
self.addEventListener("install",event=>{event.waitUntil(caches.open(CACHE_NAME).then(cache=>cache.addAll(FILES_TO_CACHE)));self.skipWaiting();});
self.addEventListener("activate",event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key!==CACHE_NAME).map(key=>caches.delete(key)))));self.clients.claim();});
self.addEventListener("fetch",event=>{if(event.request.method!=="GET")return;event.respondWith(caches.match(event.request).then(cached=>cached||fetch(event.request)));});
