// Guest trial (Workout page). A visitor who starts from the landing page (localStorage cognicoach-guest) gets ONE
// workout without an account, kept on this device. The inline gate in index.html adds html.guest-mode while at most
// that one session is saved (so a reload keeps them here, with Start asking for the account); other pages send them to sign-up. Here: a banner over the setup, a line in the
// session, a "Save this workout" card on the recap, and sign-up (with the reason, and a working close button) for
// anything past the free workout: stats, programs, guides, the timer, another session. Nothing fake: no errors,
// no hidden close buttons. On sign-up account.js merges this device's history into the account.
(function () {
    'use strict';
    var root = document.documentElement;
    if (!root.classList.contains('guest-mode')) { return; }
    function trained() { try { return (JSON.parse(localStorage.getItem('cognicoach-history') || '[]') || []).length > 0; } catch (e) { return false; } }
    var WHY = {
        save: 'Create your free account to save this workout. It also unlocks your stats, programs and guides.',
        stats: 'Your stats, streak and week plan live in your account. Create one free to see them.',
        programs: 'Programs follow you week by week, so they need a free account.',
        guides: 'The guides library is part of your free account.',
        timer: 'The interval timer is part of your free account.',
        another: 'That was your free guest workout. Create your free account to save it and start the next one.'
    };
    function signup(why, from) {
        if (window.CogniAccount && window.CogniAccount.open) {
            window.CogniAccount.open('signup');
            var sub = document.querySelector('#accountModal .acct-sub');
            if (sub && WHY[why]) { sub.textContent = WHY[why]; }
            // the sport they just trained (or picked) is already chosen
            var sel = document.querySelector('#accountModal select[name="sport"]');
            if (sel && !sel.value) {
                var sp = '';
                try { var h = JSON.parse(localStorage.getItem('cognicoach-history') || '[]') || []; sp = (h[h.length - 1] || {}).sport || ''; } catch (e) {}
                if (!sp) { try { sp = (JSON.parse(localStorage.getItem('cognicoach-profile') || '{}') || {}).defaultSport || ''; } catch (e) {} }
                sp = String(sp); sp = sp.charAt(0).toUpperCase() + sp.slice(1);
                if (sp && [].some.call(sel.options, function (o) { return o.value === sp; })) { sel.value = sp; sel.dispatchEvent(new Event('change', { bubbles: true })); }
            }
        } else {
            location.href = 'welcome.html?guest=1&next=index.html';
        }
    }
    function btn(label, why, cls) { return '<button type="button" class="' + (cls || 'btn btn-primary') + '" data-guest-signup="' + why + '">' + label + '</button>'; }

    function boot() {
        // 1. over the setup
        var qs = document.getElementById('quickStartCard');
        if (qs && !document.querySelector('.guest-bar')) {
            var bar = document.createElement('div');
            bar.className = 'guest-bar';
            bar.innerHTML = (trained()
                ? '<p><b>Your free workout is done.</b> It is saved on this device only. Create your free account to keep it and get your next session.</p>'
                : '<p><b>Free guest workout.</b> No account needed. A free account saves it and unlocks stats, programs and guides.</p>') +
                '<div class="guest-bar-actions">' + btn(trained() ? 'Create free account and save' : 'Create free account', 'save', 'btn-chip guest-bar-go') +
                '<button type="button" class="guest-bar-in" data-guest-login>Sign in</button></div>';
            qs.insertBefore(bar, qs.firstChild);
        }
        // 2. in the session, one quiet line above the drill
        var tl = document.getElementById('sessionTimeline');
        if (tl && !document.querySelector('.guest-sess')) {
            var line = document.createElement('p');
            line.className = 'guest-sess';
            line.innerHTML = 'Guest workout: it is saved on this device only. ' + btn('Create a free account', 'save', 'guest-link');
            tl.parentNode.insertBefore(line, tl);
        }
        // 3. the recap: save it
        var done = document.getElementById('sessionComplete');
        if (done && 'MutationObserver' in window) {
            var put = function () {
                if (done.classList.contains('hidden') || !root.classList.contains('guest-mode')) { return; }
                // 'See your progress' and 'Start another session' would only open sign-up: the save card is the one honest way on
                done.querySelectorAll('.recap-actions a[href="dashboard.html"], .recap-actions button[onclick*="returnToSetup"]').forEach(function (b) { if (!b.hidden) { b.hidden = true; } });
                if (done.querySelector('.guest-save')) { return; }
                var box = document.createElement('div');
                box.className = 'guest-save';
                box.innerHTML = '<h2 class="guest-save-h">Save this workout</h2><p>It is only on this device right now. Create your free account to keep it, see your stats and get your next session planned.</p>' +
                    btn('Create free account and save', 'save') +
                    '<button type="button" class="guest-bar-in" data-guest-login>I already have an account</button>';
                // after the celebration and the numbers, before the coach's note
                var grid = done.querySelector('.recap-grid');
                if (grid) { grid.parentNode.insertBefore(box, grid.nextSibling); }
                else { var host = done.querySelector('.card') || done; host.insertBefore(box, host.firstChild); }
            };
            new MutationObserver(put).observe(done, { attributes: true, childList: true, subtree: true });
            put();
        }
    }

    // anything past the free workout asks for the account first (capture: before the page's own handlers)
    document.addEventListener('click', function (e) {
        if (!root.classList.contains('guest-mode')) { return; }
        var t = e.target.closest && e.target.closest('[data-guest-signup], [data-guest-login], a[href], #quickStartBtn, [onclick*="returnToSetup"]');
        if (!t) { return; }
        if (t.hasAttribute('data-guest-login')) { e.preventDefault(); if (window.CogniAccount) { window.CogniAccount.open('login'); } return; }
        if (t.hasAttribute('data-guest-signup')) { e.preventDefault(); signup(t.getAttribute('data-guest-signup'), t); return; }
        if (t.tagName === 'A') {
            var m = /^(dashboard|programs|guides|timer)\.html/.exec(t.getAttribute('href') || '');
            if (m) { e.preventDefault(); e.stopPropagation(); signup({ dashboard: 'stats', programs: 'programs', guides: 'guides', timer: 'timer' }[m[1]], t); }
            return;
        }
        if (trained()) { e.preventDefault(); e.stopImmediatePropagation(); signup('another', t); }
    }, true);

    // signed up or in: the trial is over, everything opens
    window.addEventListener('cognicoach:account', function (e) {
        if (!e.detail || !e.detail.signedIn) { return; }
        try { localStorage.removeItem('cognicoach-guest'); } catch (x) {}
        root.classList.remove('guest-mode');
        document.querySelectorAll('.guest-bar, .guest-sess, .guest-save').forEach(function (el) { el.remove(); });
        document.querySelectorAll('.recap-actions [hidden]').forEach(function (el) { el.hidden = false; });
    });

    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', boot); } else { boot(); }
})();
