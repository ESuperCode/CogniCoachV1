// ==========================================================================
// CogniCoach as an app: registers the service worker (sw.js: fast repeat visits, opens without a
// connection) and shows "Install the app" where the browser allows it (Chrome / Edge / Android).
// On iPhone and iPad, where there is no install prompt, it shows how: Share, then Add to Home Screen.
// Buttons: any [data-install-app] (the site footer has one). Loaded on every page by nav.js.
// ==========================================================================
(function () {
    'use strict';
    if (window.__cogniPwa) { return; }
    window.__cogniPwa = true;

    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
        window.addEventListener('load', function () {
            navigator.serviceWorker.register(new URL('sw.js', document.baseURI).href, { scope: new URL('./', document.baseURI).pathname }).catch(function () {});
        });
    }

    // Offline and this page was never saved: the service worker answered with the Workout page instead. Say so.
    function offlineNote() {
        var c = document.querySelector('link[rel="canonical"]');
        if (navigator.onLine || !c) { return; }
        var strip = function (p) { return p.replace(/index\.html$/, ''); };
        if (strip(new URL(c.href).pathname) === strip(location.pathname)) { return; }
        var n = document.createElement('p');
        n.className = 'offline-note'; n.setAttribute('role', 'status');
        n.textContent = 'You are offline and that page is not saved on this device yet, so here is your workout instead. Workouts work offline.';
        n.style.cssText = 'margin:12px auto;max-width:900px;padding:10px 14px;border-radius:12px;background:#fff4e8;border:1px solid #f3c79c;color:#6b3a12;font-size:0.85rem;line-height:1.45;';
        var main = document.querySelector('main') || document.body;
        main.insertBefore(n, main.firstChild);
    }
    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', offlineNote); } else { offlineNote(); }

    var installed = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
    var deferred = null;
    var ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

    function buttons() { return Array.prototype.slice.call(document.querySelectorAll('[data-install-app]')); }
    function paint() {
        buttons().forEach(function (b) {
            var wrap = b.closest('[data-install-wrap]') || b;
            if (installed) { wrap.hidden = true; return; }
            if (deferred) { wrap.hidden = false; b.hidden = false; return; }
            if (ios) {
                wrap.hidden = false; b.hidden = true;
                var tip = wrap.querySelector('[data-install-ios]');
                if (tip) { tip.hidden = false; }
                return;
            }
            wrap.hidden = true;
        });
    }
    window.addEventListener('beforeinstallprompt', function (e) {
        e.preventDefault();
        deferred = e;
        paint();
    });
    window.addEventListener('appinstalled', function () { installed = true; deferred = null; paint(); });
    document.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('[data-install-app]');
        if (!b || !deferred) { return; }
        var ev = deferred;
        deferred = null;
        ev.prompt();
        if (ev.userChoice) { ev.userChoice.then(function () { paint(); }); }
    });
    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', paint); } else { paint(); }
})();
