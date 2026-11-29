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
