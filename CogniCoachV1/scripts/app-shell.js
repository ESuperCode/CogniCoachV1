// ==========================================================================
// The app shell's two panels (opened from scripts/nav.js):
//   Menu  (phones): every part of CogniCoach in one list, each with what it is for and where you
//                   are with it (last workout, program week, streak, Grit), plus sports and settings.
//   Coach (all sizes): Ask your coach over any page. A sheet on phones, a side panel on computers.
//                   Uses scripts/ask-coach.js (gpt-5-nano on the motion Worker) with what the coach
//                   knows (scripts/coach-profile.js), loaded the first time it opens.
// Both are dialogs: focus moves in, Tab stays inside, Escape closes and returns focus.
// ==========================================================================
(function () {
    'use strict';
    var V = 'v=20261211u';
    var path = location.pathname.split('/').pop() || 'index.html';
    var SPORTS = [['basketball-drills.html', 'Basketball'], ['soccer-training.html', 'Soccer'], ['tennis-workout.html', 'Tennis'], ['football-drills.html', 'Football'],
        ['baseball-practice.html', 'Baseball'], ['volleyball-training.html', 'Volleyball'], ['swimming-training.html', 'Swimming'], ['cricket-practice.html', 'Cricket'],
        ['rugby-training.html', 'Rugby'], ['golf-training.html', 'Golf'], ['running-training.html', 'Running'], ['hockey-training.html', 'Hockey'],
        ['lacrosse-drills.html', 'Lacrosse'], ['softball-practice.html', 'Softball'], ['pickleball-drills.html', 'Pickleball'], ['badminton-drills.html', 'Badminton']];
    var open = null, back = null;

    function ic(n, s) { return window.CogniIcons ? window.CogniIcons.svg(n, { size: s || 20 }) : ''; }
    function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function read(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
    function reduce() { return document.documentElement.classList.contains('a11y-reduce-motion'); }

    // ------------------------------------------------------------------ where you are (Menu status)
    function dayKey(t) { var d = new Date(t); return d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate(); }
    function status() {
        var h = read('cognicoach-history', []), out = {};
        h = Array.isArray(h) ? h.filter(function (r) { return r && r.date; }) : [];
        if (h.length) {
            var lastT = Math.max.apply(null, h.map(function (r) { return new Date(r.date).getTime() || 0; }));
            var t0 = new Date(); t0.setHours(0, 0, 0, 0);
            var ago = Math.floor((t0.getTime() - new Date(new Date(lastT).setHours(0, 0, 0, 0)).getTime()) / 864e5);
            out.workout = ago <= 0 ? 'Trained today' : ago === 1 ? 'Last: yesterday' : 'Last: ' + ago + ' days ago';
            var days = {}; h.forEach(function (r) { days[dayKey(r.date)] = 1; });
            var d = new Date(); if (!days[dayKey(d)]) { d.setDate(d.getDate() - 1); }
            var n = 0; while (days[dayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
            out.dash = n > 1 ? n + '-day streak' : h.length + ' workout' + (h.length === 1 ? '' : 's');
        } else {
            out.workout = 'Start here';
            out.dash = 'Fills in after a workout';
        }
        try {
            var P = window.CogniPrograms && window.CogniPrograms.progress ? window.CogniPrograms.progress() : null;
            if (P && P.name) { out.program = P.finished ? 'Finished: ' + P.name : (P.next ? 'Week ' + P.next.week + ' of ' + P.weeks : P.name); }
            else {
                var s = read('cognicoach-program', null);
                if (s && s.def && s.def.name) { out.program = s.def.name.replace(/ Program$/, '') + ' · ' + (s.done || []).length + ' done'; }
            }
        } catch (e) {}
        var w = read('cognicoach-wallet', null);
        if (w && w.coins) { out.arena = w.coins + ' Grit'; }
        var iv = read('cognicoach-interval-timer', {}) || {};
        out.timer = iv.wMode === 'off' ? 'Off in workouts' : iv.wMode === 'all' ? 'In every drill' : 'In conditioning drills';
        return out;
    }

    // ------------------------------------------------------------------ dialogs
    function trap(root, e) {
        if (e.key === 'Escape') { e.preventDefault(); close(true); return; }
        if (e.key !== 'Tab') { return; }
        var f = Array.prototype.filter.call(root.querySelectorAll('a[href], button:not([disabled]), textarea, input, summary'), function (x) { return x.offsetParent !== null || x === document.activeElement; });
        if (!f.length) { return; }
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
    function show(el, first) {
        if (open && open !== el) { close(false); }
        open = el;
        el.hidden = false;
        document.documentElement.classList.add('sheet-open');
        var mb = document.getElementById('navMenuOpen');
        if (mb) { mb.setAttribute('aria-expanded', el.id === 'appMenu' ? 'true' : 'false'); }
        requestAnimationFrame(function () { el.classList.add('in'); });
        if (first) { try { first.focus({ preventScroll: true }); } catch (e) { first.focus(); } }
    }
    function close(restore) {
        if (!open) { return; }
        var el = open;
        open = null;
        el.classList.remove('in');
        document.documentElement.classList.remove('sheet-open');
        var mb = document.getElementById('navMenuOpen');
        if (mb) { mb.setAttribute('aria-expanded', 'false'); }
        setTimeout(function () { if (open !== el) { el.hidden = true; } }, reduce() ? 0 : 220);
        if (restore !== false && back && back.focus && document.contains(back)) {
            // leaving a text field: the dock comes back first (mobile.js hides it while typing), so focus can land on it
            document.documentElement.classList.remove('kb-open');
            try { back.focus({ preventScroll: true }); } catch (e) {}
        }
    }
    function sheet(id, cls, label) {
        var el = document.createElement('div');
        el.id = id;
        el.className = 'as-sheet ' + cls;
        el.hidden = true;
        el.innerHTML = '<div class="as-panel" role="dialog" aria-modal="true" aria-labelledby="' + id + 'Title"></div>';
        document.body.appendChild(el);
        el.addEventListener('click', function (e) { if (e.target === el || e.target.closest('[data-close]')) { close(true); } });
        el.addEventListener('keydown', function (e) { trap(el.querySelector('.as-panel'), e); });
        // swipe the sheet down to close it (phones)
        // (only from the handle or header; a mostly-sideways or tiny movement does nothing, so taps never twitch it)
        var y0 = null, x0 = 0, panel = null;
        el.addEventListener('touchstart', function (e) {
            panel = el.querySelector('.as-panel');
            var grab = e.target.closest('.as-grab, .as-head');
            y0 = grab && e.touches.length === 1 && !e.target.closest('button') ? e.touches[0].clientY : null;
            x0 = y0 == null ? 0 : e.touches[0].clientX;
        }, { passive: true });
        el.addEventListener('touchmove', function (e) {
            if (y0 == null) { return; }
            var dy = e.touches[0].clientY - y0, dx = Math.abs(e.touches[0].clientX - x0);
            panel.style.transform = dy > 12 && dy > dx ? 'translateY(' + (dy - 12) + 'px)' : '';
        }, { passive: true });
        function end(e) {
            if (y0 == null) { return; }
            var t = e.changedTouches && e.changedTouches[0];
            var dy = (t ? t.clientY : y0) - y0, dx = Math.abs((t ? t.clientX : x0) - x0);
            y0 = null;
            panel.style.transform = '';
            if (e.type === 'touchend' && dy > 90 && dy > dx * 1.5) { close(true); }
        }
        el.addEventListener('touchend', end);
        el.addEventListener('touchcancel', end);
        return el;
    }

    // ------------------------------------------------------------------ Menu
    var menu = null;
    function row(o) {
        var tag = o.btn ? 'button type="button"' : 'a href="' + o.href + '"';
        var here = o.href && o.href.split('#')[0] === path && !/#/.test(o.href);
        return '<li><' + tag + ' class="am-row' + (here ? ' here' : '') + '"' + (o.attr || '') + (here ? ' aria-current="page"' : '') + '>' +
            '<span class="am-ic" aria-hidden="true">' + ic(o.icon, 22) + '</span>' +
            '<span class="am-txt"><span class="am-t">' + o.title + (o.stat ? ' <span class="am-stat">' + esc(o.stat) + '</span>' : '') + '</span><span class="am-d">' + o.desc + '</span></span>' +
            '<span class="am-go" aria-hidden="true">' + ic('chevron-right', 18) + '</span></' + (o.btn ? 'button' : 'a') + '></li>';
    }
    function group(title, rows) { return '<h3 class="am-h">' + title + '</h3><ul class="am-list">' + rows.map(row).join('') + '</ul>'; }
    function paintMenu() {
        var st = status();
        menu.querySelector('.as-panel').innerHTML =
            '<div class="as-grab" aria-hidden="true"></div>' +
            '<div class="as-head"><h2 id="appMenuTitle">Menu</h2><button type="button" class="as-x" data-close aria-label="Close menu">' + ic('close', 20) + '</button></div>' +
            '<div class="as-scroll">' +
            '<button type="button" class="am-search" data-open-search>' + ic('search', 18) + '<span>Search anything or ask your coach</span></button>' +
            '<a class="am-hero" href="index.html"><span class="am-hero-k">' + esc(st.workout) + '</span><span class="am-hero-t">Start today\'s workout</span><span class="am-hero-d">Your coach plans every drill. Press Start and follow along.</span><span class="am-hero-go" aria-hidden="true">' + ic('play', 22) + '</span></a>' +
            group('Train', [
                { href: 'index.html', icon: 'play', title: 'Workout', desc: 'Today\'s session, planned for you. Change the focus, time or place.', stat: st.workout === 'Start here' ? '' : st.workout },
                { href: 'programs.html', icon: 'calendar', title: 'Programs', desc: '4 to 6 week plans (jump higher, get faster, preseason) built into your workouts.', stat: st.program },
                { href: 'timer.html', icon: 'stopwatch', title: 'Interval timer', desc: 'Tabata, HIIT and EMOM. Also splits your drills into work and rest.', stat: st.timer },
                { href: 'competition.html', icon: 'flag', title: 'Game day', desc: 'Before a game: your coach\'s notes for your sport, a warm-up and a chat.' }
            ]) +
            group('Track', [
                { href: 'dashboard.html', icon: 'trend-up', title: 'Dashboard', desc: 'Your streak, week plan, Athlete Card, stats and every past session.', stat: st.dash },
                { href: 'dashboard.html#dashTests', icon: 'target', title: 'Your tests', desc: 'Log a vertical jump, sprint or push-up test and watch it improve.' },
                { href: 'arena.html', icon: 'trophy', title: 'Arena', desc: 'Daily quests, leagues, friends and the shop. Workouts earn XP and Grit.', stat: st.arena }
            ]) +
            group('Learn', [
                { btn: true, attr: ' data-open-coach', icon: 'message', title: 'Ask your coach', desc: 'Ask anything about training, food, sleep or game day. Answers in seconds.' },
                { href: 'guides.html', icon: 'idea', title: 'Guides', desc: '19 short guides: training, home workouts, sleep, food and game day.' }
            ]) +
            '<h3 class="am-h">Sports</h3><div class="am-sports">' + SPORTS.map(function (s) { return '<a href="' + s[0] + '"' + (s[0] === path ? ' aria-current="page"' : '') + '>' + s[1] + '</a>'; }).join('') + '</div>' +
            group('Settings and help', [
                { btn: true, attr: ' data-am="display"', icon: 'accessibility', title: 'Display and reading', desc: 'Text size, contrast, easier reading, motion and the reading voice.' },
                { btn: true, attr: ' data-am="account"', icon: 'user', title: 'Your account', desc: 'Free account: keep your training on every device.' },
                { href: 'dashboard.html#settings', icon: 'sliders', title: 'Your profile and data', desc: 'Sport, age, goals, what your coach knows, export or delete.' },
                { href: 'index.html?tour=1', icon: 'compass', title: 'Show me how it works', desc: 'A short tour of the Workout page.' }
            ]) +
            '<p class="am-foot"><a href="about.html">About</a><a href="contact.html">Contact</a></p>' +
            '</div>';
    }
    function openMenu(from) {
        back = from || document.activeElement;
        if (!menu) {
            menu = sheet('appMenu', 'am', 'Menu');
            menu.addEventListener('click', function (e) {
                var b = e.target.closest('[data-am]');
                if (b) {
                    var what = b.getAttribute('data-am');
                    close(false);
                    var target = what === 'display' ? document.querySelector('.a11y-btn') : document.querySelector('#navAccount button');
                    if (target) { target.click(); if (what === 'display') { setTimeout(function () { var p = document.getElementById('a11yPanel'); var f = p && p.querySelector('button, input, select'); if (f) { f.focus(); } }, 50); } }
                    return;
                }
                if (e.target.closest('a[href]')) { close(false); }
            });
        }
        paintMenu();
        show(menu, menu.querySelector('.as-x'));
    }

    // ------------------------------------------------------------------ Ask your coach
    var coach = null, ready = null;
    var EXAMPLES = [
        [/^(index\.html)?$/, ['What should I train today?', 'How do I warm up properly?', 'How long should I rest between drills?']],
        [/^programs?[.-]/, ['Which program fits me?', 'Can I follow a program in season?', 'How many days a week should I train?']],
        [/^dashboard/, ['How do I keep a training streak going?', 'Am I training too much?', 'What should I work on next?']],
        [/^competition/, ['How do I handle pre-game nerves?', 'What should I eat before a game?', 'How should I warm up on game day?']],
        [/^timer/, ['What is a good Tabata workout for my sport?', 'How do I get fitter for my sport?', 'How much rest between sprints?']],
        [/^drill-/, ['How do I make this drill harder?', 'What should I do after this drill?', 'How often should I practise this?']],
        [/./, ['What should I do today if my legs are sore?', 'What should I eat after practice?', 'How do I get faster at home?']]
    ];
    function load(src) {
        return new Promise(function (res) {
            if (document.querySelector('script[src^="' + src + '"]')) { res(); return; }
            var s = document.createElement('script'); s.src = src + '?' + V; s.onload = res; s.onerror = res; document.head.appendChild(s);
        });
    }
    function deps() {
        if (ready) { return ready; }
        // what the coach knows comes from these (in this order); then the ask box itself
        ready = ['scripts/benchmarks.js', 'scripts/programs.js', 'scripts/coach-profile.js', 'scripts/ask-coach.js'].reduce(function (p, src) {
            return p.then(function () { return load(src); });
        }, Promise.resolve());
        return ready;
    }
    function options(host) {
        if (document.getElementById('askOptions')) { return; }
        fetch('data/search.json').then(function (r) { return r.json(); }).then(function (d) {
            var list = (d || []).filter(function (x) { return x.k === 'Guide' || x.k === 'Program'; }).map(function (x) {
                var m = /^(guide|program)-(.+)\.html$/.exec(x.u);
                return m ? { id: (m[1] === 'guide' ? 'g-' : 'p-') + m[2], title: x.t, url: x.u } : null;
            }).filter(Boolean);
            var s = document.createElement('script'); s.type = 'application/json'; s.id = 'askOptions'; s.textContent = JSON.stringify(list);
            host.appendChild(s);
        }).catch(function () {});
    }
    function buildCoach() {
        coach = sheet('appCoach', 'cs', 'Ask your coach');
        var ex = EXAMPLES.filter(function (x) { return x[0].test(path); })[0][1].slice();
        // one question about your own sport first (not on drill pages, which already ask about that drill)
        var mine = ''; try { mine = String(JSON.parse(localStorage.getItem('cognicoach-profile') || '{}').defaultSport || ''); } catch (e) {}
        if (mine && !/^general$/i.test(mine) && !/^drill-/.test(path)) { ex = ['What should I work on to get better at ' + mine.toLowerCase() + '?'].concat(ex.slice(0, 2)); }
        coach.querySelector('.as-panel').innerHTML =
            '<div class="as-grab" aria-hidden="true"></div>' +
            '<div class="as-head"><span class="cs-av" aria-hidden="true">' + ic('whistle', 22) + '</span><div class="cs-hd"><h2 id="appCoachTitle">Ask your coach</h2>' +
            '<p class="cs-sub">Knows your sport, program, tests and workouts</p></div><button type="button" class="as-x" data-close aria-label="Close">' + ic('close', 20) + '</button></div>' +
            '<div class="cs-host" data-ask-coach>' +
            '<div class="as-scroll cs-scroll"><div class="cs-hello"><p>Ask anything about training, practising at home, game day, rest or food. Try one of these:</p>' +
            '<div class="ask-ex" role="group" aria-label="Example questions">' + ex.map(function (q) { return '<button type="button" class="ask-chip" data-ask-example>' + esc(q) + '</button>'; }).join('') + '</div></div>' +
            '<div class="ask-out" aria-live="polite"></div>' +
            '<p class="cs-more"><a href="guides.html">Browse all the guides</a></p></div>' +
            '<form class="ask-form cs-form" novalidate><label class="a11y-sr-only" for="csQ">Your question</label>' +
            '<textarea id="csQ" rows="1" maxlength="500" placeholder="Ask your coach..." enterkeyhint="send"></textarea>' +
            '<button type="submit" class="ask-go cs-send">Ask</button></form>' +
            '</div>';
        var host = coach.querySelector('[data-ask-coach]');
        var ta = host.querySelector('textarea');
        ta.addEventListener('input', function () { ta.style.height = 'auto'; ta.style.height = Math.min(140, ta.scrollHeight) + 'px'; });
        // a new answer: scroll it into view
        new MutationObserver(function () { var sc = coach.querySelector('.cs-scroll'); if (sc) { sc.scrollTop = 0; } host.classList.toggle('cs-has', !!host.querySelector('.ask-answer')); })
            .observe(host.querySelector('.ask-out'), { childList: true });
        options(host);
        deps().then(function () { if (window.CogniAsk) { window.CogniAsk.wire(host); } });
    }
    function openCoach(from, question) {
        back = from || document.activeElement;
        if (!coach) { buildCoach(); }
        var ta = coach.querySelector('textarea');
        var fine = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
        show(coach, fine || question ? ta : coach.querySelector('.as-x'));
        if (question) {
            ta.value = question.slice(0, 500);
            deps().then(function () {
                var f = coach.querySelector('.ask-form');
                if (f.requestSubmit) { f.requestSubmit(); } else { coach.querySelector('.ask-go').click(); }
            });
        } else {
            deps();
        }
    }

    window.CogniShell = {
        open: function (what, from, q) { if (what === 'coach') { openCoach(from, q); } else { openMenu(from); } },
        close: close
    };
})();
