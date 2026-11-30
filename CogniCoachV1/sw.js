// CogniCoach service worker: fast repeat visits and the app shell offline. Registered by scripts/pwa.js.
//   pages (navigations)        network first; the saved copy only when offline (so nobody is stuck on an old page)
//   ?v= tagged CSS/JS/images   cache first: every release changes the tag, so a saved copy is never stale
//   other same-origin files    stale-while-revalidate (data/drills.json, logos, manifest)
//   Google Fonts               stale-while-revalidate
//   never cached               AI and account services, the bot check, the pose model (assets/pose), POSTs
// Bump VERSION to drop every saved copy.
const VERSION = 'cc-2026-11-30c';
const PAGES = VERSION + '-pages';
const ASSETS = VERSION + '-assets';
const SHELL = ['./', 'index.html', 'programs.html', 'guides.html', 'timer.html', 'data/drills.json', 'logo-192.png', 'logo-48.webp', 'logo-192.webp', 'manifest.webmanifest'];

self.addEventListener('install', (event) => {
    event.waitUntil(caches.open(PAGES).then((c) => c.addAll(SHELL).catch(() => {})).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (event) => {
    event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
        .then(() => self.clients.claim()));
});

function networkFirst(req) {
    return fetch(req).then((res) => {
        if (res && res.ok) { const copy = res.clone(); caches.open(PAGES).then((c) => c.put(req, copy)); }
        return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || caches.match('./') || caches.match('index.html')));
}
function cacheFirst(req) {
    return caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(ASSETS).then((c) => c.put(req, copy)); }
        return res;
    }));
}
function staleWhileRevalidate(req) {
    return caches.match(req).then((hit) => {
        const net = fetch(req).then((res) => {
            if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(ASSETS).then((c) => c.put(req, copy)); }
            return res;
        }).catch(() => hit);
        return hit || net;
    });
}

self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;
    const url = new URL(req.url);
    if (url.origin === self.location.origin) {
        if (!url.pathname.startsWith(new URL('./', self.location).pathname)) return;   // outside the app (e.g. the 3D viewer)
        if (url.pathname.includes('/assets/pose/')) return;                              // 20 MB model: the browser's own cache
        if (req.mode === 'navigate') { event.respondWith(networkFirst(req)); return; }
        if (url.searchParams.has('v')) { event.respondWith(cacheFirst(req)); return; }
        event.respondWith(staleWhileRevalidate(req));
        return;
    }
    if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') { event.respondWith(staleWhileRevalidate(req)); }
    // everything else (AI, accounts, Turnstile, analytics) goes straight to the network
});
