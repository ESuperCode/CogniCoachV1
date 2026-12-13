// ==========================================================================
// Dashboard tabs (dashboard.html): Home, Stats, History, Settings.
// One section at a time instead of a long page. The URL hash keeps the tab
// (dashboard.html#stats), old links like #athleteCard still work, and the
// arrow keys move between tabs. Also renders the Home tab's welcome card.
// window.CogniTabs.select(name) is used by the page tour (scripts/tour.js).
// ==========================================================================
(function () {
    'use strict';
    var TABS = ['home', 'stats', 'history', 'settings'];
    var ALIAS = { athleteCard: 'stats', card: 'stats', myStats: 'stats', dashTests: 'stats', dashProgram: 'home', dashWeek: 'home', sessions: 'history', badges: 'history', account: 'settings' };
    var current = '';

    function $(s) { return document.querySelector(s); }
    function ic(n, s) { return window.CogniIcons ? window.CogniIcons.svg(n, { size: s || 18 }) : ''; }
    function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

    function select(tab, focus) {
        tab = ALIAS[tab] || tab;
        if (TABS.indexOf(tab) < 0) { tab = 'home'; }
        current = tab;
        TABS.forEach(function (t) {
            var b = $('#tab-' + t), p = $('#panel-' + t);
            if (!b || !p) { return; }
            var on = t === tab;
            b.setAttribute('aria-selected', on ? 'true' : 'false');
            b.tabIndex = on ? 0 : -1;
            p.hidden = !on;
        });
        // the 3D scenes are about training stats, so they sit with the Stats tab only
        var v3 = $('.v3d-sec');
        if (v3) { v3.hidden = tab !== 'stats'; }
        if (focus) { $('#tab-' + tab).focus(); }
        if (location.hash.slice(1) !== tab) { try { history.replaceState(null, '', '#' + tab); } catch (e) {} }
        // charts measure themselves when they become visible
        try { window.dispatchEvent(new Event('resize')); } catch (e) {}
        document.dispatchEvent(new CustomEvent('cognicoach:tab', { detail: { tab: tab } }));
    }

    // ---- Home: a friendly first line and the one thing to do next ----
    function name() {
        try { var s = (window.CogniAccount && window.CogniAccount.session()) || JSON.parse(localStorage.getItem('cognicoach-account') || 'null'); if (s && s.username) { return s.username; } } catch (e) {}
        try { var d = JSON.parse(localStorage.getItem('cognicoach-dashboard') || '{}'); if (d && d.username) { return d.username; } } catch (e) {}
        return '';
    }
    // days in a row with a session, counting today only once trained (else from yesterday)
    function streak(hist) {
        var key = function (d) { return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
        var act = {};
        hist.forEach(function (r) { var d = new Date(r.date); if (!isNaN(d)) { act[key(d)] = true; } });
        var d = new Date(), today = key(d), n = 0;
        if (!act[today]) { d.setDate(d.getDate() - 1); }
        while (act[key(d)]) { n++; d.setDate(d.getDate() - 1); }
        return { current: n, trainedToday: !!act[today] };
    }
    function welcome() {
        var el = $('#dashWelcome');
        if (!el) { return; }
        var h = new Date().getHours();
        var hello = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
        var n = name();
        var line, trained = false;
        var hist = [];
        try { hist = JSON.parse(localStorage.getItem('cognicoach-history') || '[]') || []; } catch (e) {}
        if (!hist.length) {
            line = 'Your first session starts your streak and your stats.';
        } else {
            var st = streak(hist);
            trained = st.trainedToday;
            if (st.trainedToday) { line = 'Nice work today. ' + (st.current > 1 ? 'That’s ' + st.current + ' days in a row.' : 'Come back tomorrow to start a streak.'); }
            else if (st.current) { line = 'You’re on a ' + st.current + '-day streak. Train today to keep it going.'; }
            else { line = 'Ready when you are. One session starts a new streak.'; }
            // and where you stand: sessions so far and when the last one was
            var last = new Date(hist[hist.length - 1].date), days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(last).setHours(0, 0, 0, 0)) / 86400000);
            var when = days <= 0 ? 'today' : days === 1 ? 'yesterday' : days + ' days ago';
            line += ' ' + hist.length + ' session' + (hist.length === 1 ? '' : 's') + ' so far, the last one ' + when + '.';
        }
        var steps = hist.length ? '' : '<ol class="dw-steps">' +
            '<li><span class="dw-n">1</span>Do your first workout: your coach has it planned, just press Start.</li>' +
            '<li><span class="dw-n">2</span>Come back here for your week plan, streak and progress.</li></ol>';
        // one main action: carry on an unfinished workout, or start today's
        var resume = '';
        try {
            var saved = JSON.parse(localStorage.getItem('cognicoach-state') || 'null');
            if (saved && saved.session && saved.session.drills && saved.session.drills.length) {
                resume = (saved.setup && saved.setup.sport) || 'your';
                line = 'Your ' + resume + ' workout is waiting where you left it.';
            }
        } catch (e) {}
        el.innerHTML = '<div class="dw-text"><h2>' + esc(hello) + (n ? ', ' + esc(n) : '') + '</h2><p>' + esc(line) + '</p>' + steps + '</div>' +
            (trained && !resume ? '' : '<div class="dw-actions"><a class="btn btn-primary dw-start" href="index.html">' + ic('play', 16) + (resume ? ' Resume workout' : hist.length ? ' Start today’s workout' : ' Start training') + '</a></div>');
    }

    function boot() {
        var tabs = Array.prototype.slice.call(document.querySelectorAll('.page-tabs [role="tab"]'));
        if (!tabs.length) { return; }
        tabs.forEach(function (b, i) {
            b.addEventListener('click', function () { select(b.dataset.tab); });
            b.addEventListener('keydown', function (e) {
                var n = null;
                if (e.key === 'ArrowRight') { n = tabs[(i + 1) % tabs.length]; } else if (e.key === 'ArrowLeft') { n = tabs[(i - 1 + tabs.length) % tabs.length]; }
                else if (e.key === 'Home') { n = tabs[0]; } else if (e.key === 'End') { n = tabs[tabs.length - 1]; }
                if (n) { e.preventDefault(); select(n.dataset.tab, true); }
            });
        });
        select(location.hash.slice(1) || 'home');
        window.addEventListener('hashchange', function () { var t = location.hash.slice(1); if ((ALIAS[t] || t) !== current) { select(t); } });
        welcome();
        document.addEventListener('cognicoach:wallet', welcome);
        window.addEventListener('cognicoach:account', function () { setTimeout(welcome, 300); });
        window.addEventListener('cognicoach:synced', welcome);
    }
    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', boot); } else { boot(); }

    window.CogniTabs = { select: select, current: function () { return current; } };
})();
