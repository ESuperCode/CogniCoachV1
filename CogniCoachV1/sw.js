// CogniCoach service worker: fast repeat visits and the app shell offline. Registered by scripts/pwa.js.
//   pages (navigations)        network first; the saved copy only when offline (so nobody is stuck on an old page)
//   ?v= tagged CSS/JS/images   cache first: every release changes the tag, so a saved copy is never stale
//   other same-origin files    stale-while-revalidate (data/drills.json, logos, manifest)
//   Google Fonts               stale-while-revalidate
//   never cached               AI and account services, the bot check, the pose model (assets/pose), POSTs
// Bump VERSION to drop every saved copy.
const VERSION = 'cc-20261210zzh';
const PAGES = VERSION + '-pages';
const ASSETS = VERSION + '-assets';
const SHELL = ['./', 'index.html', 'welcome.html', 'programs.html', 'guides.html', 'timer.html', 'data/drills.json', 'logo-192.png', 'logo-48.webp', 'logo-192.webp', 'manifest.webmanifest'];

// Also save the styles, scripts and fonts those pages use (and the extras scripts/nav.js loads), so the app
// works offline right after the first visit, not only after a second one.
async function precacheAssets() {
    const pages = await caches.open(PAGES), assets = await caches.open(ASSETS), urls = new Set();
    for (const page of ['index.html', 'programs.html', 'guides.html', 'timer.html']) {
        const res = await pages.match(page);
        if (!res) continue;
        const html = await res.text();
        for (const m of html.matchAll(/(?:href|src)="([^"#:]+?(?:\?v=[\w]+|\.woff2))"/g)) urls.add(m[1]);
    }
    const nav = [...urls].find((u) => /^scripts\/nav\.js\?v=/.test(u));
    if (nav) {
        const res = await fetch(nav).catch(() => null);
        const text = res && res.ok ? await res.text() : '';
        const tag = (/'v=(\w+)'/.exec(text) || [])[1];
        if (tag) for (const m of text.matchAll(/'((?:styles|scripts)\/[\w.-]+\.(?:css|js))'/g)) urls.add(m[1] + '?v=' + tag);
    }
    await Promise.all([...urls].map((u) => assets.match(u).then((hit) => hit || assets.add(u)).catch(() => {})));
}
self.addEventListener('install', (event) => {
    event.waitUntil(caches.open(PAGES).then((c) => c.addAll(SHELL).catch(() => {})).then(precacheAssets).catch(() => {}).then(() => self.skipWaiting()));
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
