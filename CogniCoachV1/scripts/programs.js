// ==========================================================================
// Training programs: a multi-week plan the coach follows.
//   - enrol on a program page (program-<id>.html, built by tools/build-programs.mjs); the program
//     is saved on this device with its sessions, so everything below works offline
//   - progress counts finished sessions, not calendar days: miss a day and the next session waits
//   - Your coach's plan for today (coach-profile.js planToday) and Your week (coach-week.js) use the
//     program's next sessions; a session started with that focus is a program session
//   - each drill request carries the session's key work, so the AI coach builds drills from it
//   - the Dashboard shows a progress card ([data-program-card]); the recap says what is next
// localStorage['cognicoach-program'] = { id, def, startedAt, done: [step, ...], finishedAt } or { left } after leaving.
// Synced to the athlete's account like history (scripts/account.js).
// ==========================================================================
(function () {
    'use strict';
    var KEY = 'cognicoach-program';

    function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function ic(n, z) { return window.CogniIcons ? window.CogniIcons.svg(n, { size: z || 16 }) : ''; }
    function same(a, b) { return String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase(); }
    function load() {
        try {
            var s = JSON.parse(localStorage.getItem(KEY) || 'null');
            if (!s || !s.def || !Array.isArray(s.def.phases)) { return null; }
            s.done = Array.isArray(s.done) ? s.done : [];
            return s;
        } catch (e) { return null; }
    }
    function save(s) {
        // leaving keeps a small marker instead of removing the key, so the change syncs to your other devices
        try { localStorage.setItem(KEY, JSON.stringify(s || { left: new Date().toISOString() })); } catch (e) {}
        try { document.dispatchEvent(new CustomEvent('cognicoach:program')); } catch (e) {}
        paint();
    }

    // every session in order: week 1 day 1, week 1 day 2, ...
    function sessions(def) {
        var out = [], week = 0;
        def.phases.forEach(function (ph) {
            for (var w = 0; w < ph.weeks; w++) {
                week++;
                ph.days.forEach(function (d, di) {
                    out.push({ step: out.length, week: week, day: di + 1, phase: ph.name, title: d.title, focus: d.focus, minutes: d.minutes, work: d.work || [], timer: d.timer || null });
                });
            }
        });
        return out;
    }
    function weeks(def) { return def.phases.reduce(function (a, p) { return a + p.weeks; }, 0); }
    function nextOf(s) {
        var list = sessions(s.def);
        for (var i = 0; i < list.length; i++) { if (s.done.indexOf(i) < 0) { return list[i]; } }
        return null;
    }
    function applies(s, sport) { return !s.def.sport || same(s.def.sport, sport); }
    // 'blend' (the default): the next program session rides inside whatever workout the athlete does,
    // so it needs no extra time. 'own': each program session is a workout of its own.
    function isBlend(s) { return s.mode !== 'own'; }
    function startUrl(s, n) {
        var q = new URLSearchParams();
        if (s.def.sport) { q.set('sport', s.def.sport); }
        if (!isBlend(s)) {
            q.set('focus', n.focus);
            q.set('workoutLength', String(n.minutes));
        }
        var qs = q.toString();
        return 'index.html' + (qs ? '?' + qs : '');
    }
    function timerUrl(t) { return 'timer.html?work=' + t.work + '&rest=' + t.rest + '&rounds=' + t.rounds; }
    function asPlan(s, n) {
        var total = sessions(s.def).length;
        return {
            focus: n.focus, minutes: n.minutes, tone: 'Week ' + n.week + ' of ' + weeks(s.def),
            why: s.def.name + ', session ' + (n.step + 1) + ' of ' + total + ': ' + n.title + '. Key work: ' + n.work.slice(0, 3).join('; ') + '.',
            program: true, step: n.step, title: n.title, blend: isBlend(s), name: s.def.name, week: n.week, weeks: weeks(s.def), work: n.work, minutes2: n.minutes
        };
    }

    // ------------------------------------------------------------------ API used by the coach
    // the next session as a plan for today, or null (no program, other sport, or finished)
    function today(sport) {
        var s = load();
        if (!s || !applies(s, sport) || isBlend(s)) { return null; }
        var n = nextOf(s);
        return n ? asPlan(s, n) : null;
    }
    // blend mode: the program session that today's workout will include, or null
    function blendFor(sport) {
        var s = load();
        if (!s || !applies(s, sport) || !isBlend(s)) { return null; }
        var n = nextOf(s);
        return n ? asPlan(s, n) : null;
    }
    // the next k sessions (for Your week)
    function upcoming(sport, k) {
        var s = load();
        if (!s || !applies(s, sport)) { return []; }
        return sessions(s.def).filter(function (x) { return s.done.indexOf(x.step) < 0; }).slice(0, k || 7).map(function (n) { return asPlan(s, n); });
    }
    // is this workout the program's next session? -> what script.js keeps on appState.setup.program
    function matchSetup(setup) {
        var s = load();
        if (!s || !setup || !applies(s, setup.sport)) { return null; }
        var n = nextOf(s);
        if (!n) { return null; }
        if (isBlend(s)) {
            // any workout carries it, except a recovery or game-day activation session
            if (/recover|mobility|activation|cool/i.test(setup.focus || '')) { return null; }
        } else if (!same(setup.focus, n.focus)) { return null; }
        return { id: s.id, step: n.step, week: n.week, weeks: weeks(s.def), title: n.title, work: n.work, blend: isBlend(s), name: s.def.name };
    }
    // blend mode: about half the main drills (at least one) each take one piece of the session's key
    // work, early in the main part while the athlete is fresh. Called by script.js when a session starts.
    function planDrills(drills, prog) {
        if (!prog || !prog.blend || !Array.isArray(drills)) { return; }
        var main = [];
        drills.forEach(function (d, i) { if (!/warm|cool|recover|stretch/i.test(d.sectionName || '')) { main.push(i); } });
        if (!main.length) { drills.forEach(function (d, i) { if (!/cool/i.test(d.sectionName || '') && i > 0) { main.push(i); } }); }
        var k = Math.max(1, Math.min(prog.work.length, Math.ceil(main.length / 2)));
        main.slice(0, k).forEach(function (i, j) { drills[i].programWork = prog.work[j % prog.work.length]; });
    }
    // the session's key work rides along with every drill request (in the focus field the backend reads)
    function applyRequest(req, prog, drill) {
        if (!req || !prog || !prog.work || !prog.work.length) { return req; }
        if (prog.blend && !(drill && drill.programWork)) { return req; }
        var copy = {};
        Object.keys(req).forEach(function (k) { copy[k] = req[k]; });
        copy.focus = prog.blend
            ? (req.focus || 'General') + ' (this drill is part of their ' + (prog.name || 'training program') + ', session "' + prog.title + '", week ' + prog.week + ' of ' + prog.weeks +
              ': make this drill "' + drill.programWork + '", fitted to their sport)'
            : (req.focus || 'General') + ' (program session "' + prog.title + '", week ' + prog.week + ' of ' + prog.weeks +
              '; build this drill around one of: ' + prog.work.join('; ') + ')';
        return copy;
    }
    // a finished program session (called by script.js when the session is logged)
    function complete(prog) {
        var s = load();
        if (!s || !prog || prog.id !== s.id) { return; }
        if (s.done.indexOf(prog.step) < 0) { s.done.push(prog.step); }
        s.lastAt = new Date().toISOString();
        if (!nextOf(s)) { s.finishedAt = s.lastAt; }
        save(s);
    }
    function enroll(def, mode) {
        if (!def || !def.id || !Array.isArray(def.phases)) { return null; }
        var s = { id: def.id, def: def, mode: mode === 'own' ? 'own' : 'blend', startedAt: new Date().toISOString(), done: [] };
        save(s);
        return s;
    }
    function setMode(mode) {
        var s = load();
        if (!s) { return; }
        s.mode = mode === 'own' ? 'own' : 'blend';
        save(s);
    }
    function leave() { save(null); }
    function progress() {
        var s = load();
        if (!s) { return null; }
        var list = sessions(s.def), n = nextOf(s);
        return { id: s.id, name: s.def.name, page: s.def.page, sport: s.def.sport, perWeek: s.def.perWeek, blend: isBlend(s), tests: s.def.tests || [], list: list, done: s.done.length, total: list.length, weeks: weeks(s.def), next: n, finished: !n, url: n ? startUrl(s, n) : '' };
    }

    // ------------------------------------------------------------------ recap line
    function recapHtml(rec) {
        var p = progress();
        if (!p || !rec || !rec.program || rec.program.id !== p.id) { return ''; }
        var line = p.finished
            ? 'Program complete: all ' + p.total + ' sessions done. Pick your next one on <a href="programs.html">Training programs</a>.'
            : 'Session ' + p.done + ' of ' + p.total + ' done. Next: <b>' + esc(p.next.title) + '</b> (week ' + p.next.week + ').';
        // the first session and test days: a nudge to log the program's tests
        var ses = p.list[rec.program.step], log = '';
        if (window.CogniTests && p.tests.length && ses && (ses.step === 0 || /test/i.test(ses.title) || p.finished)) {
            log = '<p class="pg-recap-log">' + (ses.step === 0 ? 'Log your starting numbers now, so at the end you can see how far you have come.' : 'Test day: log your results.') +
                ' <button type="button" class="btn-chip" data-test-log="' + esc(p.tests[0]) + '">' + ic('plus', 14) + ' Log a test result</button></p>';
        }
        return '<div class="pg-recap"><span class="recap-advice-label">' + esc(p.name) + '</span>' + line + bar(p) + log + '</div>';
    }
    function bar(p) {
        var pct = Math.round(100 * p.done / Math.max(1, p.total));
        return '<div class="pg-bar" role="progressbar" aria-label="' + esc(p.name) + ' progress" aria-valuemin="0" aria-valuemax="' + p.total + '" aria-valuenow="' + p.done + '" aria-valuetext="' + p.done + ' of ' + p.total + ' sessions"><span style="width:' + pct + '%"></span></div>';
    }

    // ------------------------------------------------------------------ Dashboard card
    function modeHtml(p) {
        return '<p class="pgc-mode">' + (p.blend
            ? 'Built into your workouts: every workout you do includes the next program session, so it takes no extra time.'
            : 'Separate sessions: each program session is a workout of its own.') +
            ' <button type="button" class="pgc-switch" data-program-mode="' + (p.blend ? 'own' : 'blend') + '">' + (p.blend ? 'Do it as separate sessions instead' : 'Fit it into my workouts instead') + '</button></p>';
    }
    // the program's tests (scripts/benchmarks.js): first result, latest, change
    function testsHtml(p) {
        var T = window.CogniTests;
        if (!T || !p.tests.length) { return ''; }
        var none = true;
        var rows = p.tests.map(function (id) {
            var t = T.def(id), sm = T.summary(id);
            if (!t) { return ''; }
            if (sm) { none = false; }
            var txt = !sm ? 'Not tested yet' : sm.list.length < 2 ? esc(sm.text) + ' (start)' :
                esc(sm.firstText) + ' ' + ic('arrow-right', 14) + ' ' + esc(sm.text) + ' <span class="' + (sm.improved ? 'tst-good' : sm.worse ? 'tst-bad' : '') + '">(' + esc(sm.deltaText) + ')</span>';
            return '<li><span><b>' + esc(t.name) + '</b> ' + txt + '</span><button type="button" class="btn-chip" data-test-log="' + esc(id) + '" aria-label="Log a ' + esc(t.name) + ' result">Log</button></li>';
        }).join('');
        return '<p class="pgc-nk">' + (none && !p.done ? 'Before session 1: log your starting numbers' : 'Your tests') + '</p><ul class="pgc-tests">' + rows + '</ul>';
    }
    var catalogue = null;
    function loadCatalogue(cb) {
        if (catalogue) { cb(catalogue); return; }
        fetch('data/programs.json').then(function (r) { return r.json(); }).then(function (d) { catalogue = d.programs || []; cb(catalogue); }).catch(function () { cb([]); });
    }
    function mySport() { try { return (JSON.parse(localStorage.getItem('cognicoach-profile') || '{}') || {}).defaultSport || ''; } catch (e) { return ''; } }
    function renderCard(host) {
        var p = progress();
        if (p) {
            var n = p.next;
            host.innerHTML =
                '<div class="pgc-head"><h2 class="card-title" id="pgcTitle">Your program</h2><a class="pgc-view" href="' + esc(p.page) + '">View plan</a></div>' +
                '<p class="pgc-name"><b>' + esc(p.name) + '</b> · ' + (p.finished ? 'complete' : 'week ' + n.week + ' of ' + p.weeks) + '</p>' +
                bar(p) +
                '<p class="pgc-meta">' + p.done + ' of ' + p.total + ' sessions done</p>' + testsHtml(p) +
                (p.finished
                    ? '<p class="pgc-done">You finished every session. Great work. Pick your next program and keep going.</p>' +
                      '<div class="pgc-actions"><a class="btn btn-primary" href="programs.html">Choose a new program</a><button type="button" class="btn-chip" data-program-leave>Clear</button></div>'
                    : '<div class="pgc-next"><span class="pgc-nk">' + (p.blend ? 'In your next workout' : 'Next session') + '</span><b>' + esc(n.title) + (p.blend ? '' : ' · ' + n.minutes + ' min') + '</b>' +
                      '<ul class="pgc-work">' + n.work.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join('') + '</ul></div>' +
                      modeHtml(p) +
                      '<div class="pgc-actions"><a class="btn btn-primary" href="' + esc(p.url) + '">' + (p.blend ? 'Start a workout' : 'Start next session') + '</a>' +
                      (n.timer ? '<a class="btn-chip" href="' + timerUrl(n.timer) + '">Interval timer ' + n.timer.work + '/' + n.timer.rest + '</a>' : '') +
                      '<button type="button" class="btn-chip" data-program-leave>Leave program</button></div>');
            host.setAttribute('aria-labelledby', 'pgcTitle');
            return;
        }
        loadCatalogue(function (all) {
            if (progress()) { return; }
            var sp = mySport();
            var mine = all.filter(function (x) { return x.sport && same(x.sport, sp); });
            // any-sport programs that list the sports they fit only show for those sports
            var fitsMe = function (x) { return !x.fits || !sp || x.fits.some(function (f) { return same(f, sp); }); };
            var pick = mine.concat(all.filter(function (x) { return !x.sport && fitsMe(x); })).slice(0, 3);
            host.innerHTML =
                '<div class="pgc-head"><h2 class="card-title" id="pgcTitle">Training programs</h2><a class="pgc-view" href="programs.html' + (sp ? '?sport=' + encodeURIComponent(String(sp).toLowerCase()) : '') + '">See all</a></div>' +
                (pick.length ? '<ul class="pgc-sugg">' + pick.map(function (x) {
                    return '<li><a href="' + esc(x.page) + '"><b>' + esc(x.name) + '</b><span>' + x.weeks + ' weeks · ' + x.perWeek + ' a week · ' + esc(x.level) + '</span></a></li>';
                }).join('') + '</ul>' : '');
            host.setAttribute('aria-labelledby', 'pgcTitle');
        });
    }

    // ------------------------------------------------------------------ program page
    function pageDef() {
        var el = document.getElementById('programData');
        if (!el) { return null; }
        try { return JSON.parse(el.textContent); } catch (e) { return null; }
    }
    function renderPage(box) {
        var def = pageDef();
        if (!def) { return; }
        var s = load(), status = box.querySelector('[data-program-status]'), btn = box.querySelector('[data-program-enroll]'), go = box.querySelector('[data-program-go]');
        if (s && s.id === def.id) {
            var p = progress();
            btn.hidden = true;
            go.hidden = false;
            var ch = box.querySelector('.pg-fit');
            if (ch) { ch.hidden = true; }
            go.textContent = p.finished ? 'See your dashboard' : p.blend ? 'Start a workout' : p.done ? 'Start session ' + (p.done + 1) : 'Start session 1';
            go.href = p.finished ? 'dashboard.html' : p.url;
            status.innerHTML = p.finished ? 'You finished this program. Well done.' : 'You are on this program: ' + p.done + ' of ' + p.total + ' sessions done. ' + modeHtml(p).replace(/^<p class="pgc-mode">|<\/p>$/g, '');
            box.classList.add('pg-on');
        } else {
            btn.hidden = false;
            go.hidden = true;
            var choice = box.querySelector('.pg-fit');
            if (choice) { choice.hidden = false; }
            status.textContent = s ? 'You are on the ' + s.def.name + ' now. Starting this one replaces it.' : 'Free. Your coach plans every session from it and adjusts to how you feel.';
            box.classList.remove('pg-on');
        }
    }

    // ------------------------------------------------------------------ wiring
    function renderHub(el) {
        var p = progress();
        el.hidden = !p;
        if (!p) { return; }
        el.innerHTML = p.finished
            ? 'You finished the <a href="' + esc(p.page) + '">' + esc(p.name) + '</a>. Pick your next one below.'
            : 'You are on the <a href="' + esc(p.page) + '">' + esc(p.name) + '</a>: ' + p.done + ' of ' + p.total + ' sessions done. <a href="' + esc(p.url) + '">Start the next session</a>.';
    }
    function paint() {
        document.querySelectorAll('[data-program-hub]').forEach(renderHub);
        document.querySelectorAll('[data-program-card]').forEach(renderCard);
        document.querySelectorAll('[data-program-box]').forEach(renderPage);
    }
    document.addEventListener('click', function (e) {
        var t = e.target.closest && e.target.closest('[data-program-enroll], [data-program-leave], [data-program-mode]');
        if (!t) { return; }
        if (t.hasAttribute('data-program-mode')) {
            setMode(t.getAttribute('data-program-mode'));
            var sw = document.querySelector('[data-program-mode]');
            if (sw) { sw.focus(); }
            return;
        }
        if (t.hasAttribute('data-program-leave')) {
            var cur = load();
            if (cur && !cur.finishedAt && !window.confirm('Leave the ' + cur.def.name + '? Your progress in it will be cleared.')) { return; }
            leave();
            var first = document.querySelector('[data-program-card] a, [data-program-card] button');
            if (first) { first.focus(); }
            return;
        }
        // a program follows you week by week: it needs the free account it is saved to
        var acct = null;
        try { acct = JSON.parse(localStorage.getItem('cognicoach-account') || 'null'); } catch (e) {}
        if (!(acct && acct.token) && window.CogniAccount && window.CogniAccount.open) {
            window.CogniAccount.open('signup');
            var sub = document.querySelector('#accountModal .acct-sub');
            if (sub) { sub.textContent = 'Programs follow you week by week, so they are saved to a free account. Make one, then start this program.'; }
            return;
        }
        var def = pageDef();
        var cur2 = load();
        if (!def) { return; }
        if (cur2 && cur2.id !== def.id && !cur2.finishedAt && cur2.done.length && !window.confirm('Switch from the ' + cur2.def.name + ' to the ' + def.name + '? Your progress in the ' + cur2.def.name + ' will be cleared.')) { return; }
        var fit = document.querySelector('input[name="pgFit"]:checked');
        enroll(def, fit ? fit.value : 'blend');
        var go = document.querySelector('[data-program-go]');
        if (go) { go.focus(); }
    });
    window.addEventListener('storage', function (e) { if (e.key === KEY) { paint(); } });
    window.addEventListener('cognicoach:synced', paint);   // pulled from the account on another device
    document.addEventListener('cognicoach:tests', function () { document.querySelectorAll('[data-program-card]').forEach(renderCard); });
    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', paint); } else { paint(); }

    window.CogniPrograms = { blendFor: blendFor, planDrills: planDrills, setMode: setMode, today: today, upcoming: upcoming, matchSetup: matchSetup, applyRequest: applyRequest, complete: complete, enroll: enroll, leave: leave, progress: progress, recapHtml: recapHtml, sessions: sessions, paint: paint };

    // programs.html: sport filter chips (hidden without JS, so every program stays listed)
    (function () {
        var bar = document.querySelector('[data-pg-filter]');
        if (!bar) { return; }
        bar.hidden = false;
        var count = document.querySelector('[data-pg-count]');
        function apply(sport) {
            var shown = 0;
            bar.querySelectorAll('[data-sport]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-sport') === sport ? 'true' : 'false'); });
            // a sideways chip row (phones): bring the chosen sport into view without moving the page
            var on = bar.querySelector('[aria-pressed="true"]');
            if (on && bar.scrollWidth > bar.clientWidth) { bar.scrollLeft = Math.max(0, on.offsetLeft - bar.offsetLeft - 16); }
            document.querySelectorAll('.pg-item[data-sports]').forEach(function (li) {
                var s = li.getAttribute('data-sports').split(' ');
                var ok = !sport || s.indexOf(sport) >= 0 || s.indexOf('all') >= 0;
                li.hidden = !ok; if (ok) { shown++; }
            });
            // a section with nothing left says so instead of showing an empty box
            document.querySelectorAll('.programs-hub .pg-list').forEach(function (ul) {
                var none = !ul.querySelector('.pg-item:not([hidden])'), sec = ul.closest('section');
                if (sec) { sec.hidden = none; }
            });
            // your sport's own programs first, under its name; All sports puts the list back
            var st = document.getElementById('sportTitle'), at = document.getElementById('anyTitle');
            var ss = st && st.closest('section'), as = at && at.closest('section');
            if (ss && as) {
                st.textContent = sport ? bar.querySelector('[data-sport="' + sport + '"]').textContent + ' programs' : 'Sport programs';
                if (sport) { as.parentNode.insertBefore(ss, as); } else { ss.parentNode.insertBefore(as, ss); }
            }
            if (count) { count.textContent = shown + ' program' + (shown === 1 ? '' : 's') + (sport ? ' for ' + bar.querySelector('[data-sport="' + sport + '"]').textContent : '') + '.'; }
        }
        bar.addEventListener('click', function (e) { var b = e.target.closest('[data-sport]'); if (b) { apply(b.getAttribute('data-sport')); } });
        // programs.html?sport=tennis opens filtered to that sport (links from the coach's plan)
        // ...and without one, on your own sport (programs for any sport stay listed; All is one tap away)
        var want = (new URLSearchParams(location.search).get('sport') || (/^general$/i.test(mySport()) ? '' : mySport())).toLowerCase();
        if (want && bar.querySelector('[data-sport="' + want.replace(/[^a-z]/g, '') + '"]')) { apply(want.replace(/[^a-z]/g, '')); }
    })();
})();
