// ==========================================================================
// Search or ask: one box that finds any page, program, guide, sport, drill or setting
// (data/search.json, written by tools/build-drills.mjs), or sends the question to Ask your coach.
// Opened by the search button in the nav, the More sheet, "/" or Ctrl/Cmd+K (scripts/nav.js).
// Accessible combobox: arrow keys move, Enter opens, Escape closes and returns focus.
// ==========================================================================
(function () {
    'use strict';
    var data = null, box = null, input = null, list = null, back = null, results = [], active = 0;
    var QUICK = [
        { t: 'Workout: start today\'s session', u: 'index.html', k: 'Page' },
        { t: 'Training programs', u: 'programs.html', k: 'Page' },
        { t: 'Ask your coach a question', u: 'guides.html?ask', k: 'Ask' },
        { t: 'Your week', u: 'dashboard.html#dashWeek', k: 'Dashboard' },
        { t: 'Your tests: jump, sprint, push-ups', u: 'dashboard.html#dashTests', k: 'Dashboard' },
        { t: 'Interval timer: Tabata, HIIT, EMOM', u: 'timer.html', k: 'Tool' },
        { t: 'Guides', u: 'guides.html', k: 'Page' }
    ];
    function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function ic(n, s) { return window.CogniIcons ? window.CogniIcons.svg(n, { size: s || 18 }) : ''; }
    function load() {
        if (data) { return Promise.resolve(data); }
        return fetch('data/search.json').then(function (r) { return r.json(); }).then(function (d) { data = d; return d; }).catch(function () { data = QUICK; return data; });
    }
    function stem(w) {
        if (w.length > 5 && /ing$/.test(w)) { w = w.slice(0, -3); }
        else if (w.length > 4 && /ed$/.test(w)) { w = w.slice(0, -2); }
        else if (w.length > 3 && /[^s]s$/.test(w)) { w = w.slice(0, -1); }
        if (w.length > 4 && /e$/.test(w)) { w = w.slice(0, -1); }
        return w;
    }
    function stemRe(w) { return new RegExp('\\b' + stem(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')); }
    function score(item, words, q) {
        var t = item.t.toLowerCase(), s = (item.s || '') + ' ' + item.k.toLowerCase(), sc = 0, miss = 0;
        for (var i = 0; i < words.length; i++) {
            var w = words[i], alt = ALT[w];
            // a word people use for the same thing ("vertical" for jumping higher) counts as a match in the title
            if (alt && t.indexOf(w) < 0 && s.indexOf(w) < 0) {
                if (alt.some(function (a) { return t.indexOf(a) >= 0; })) { sc += 3; continue; }
                if (alt.some(function (a) { return s.indexOf(a) >= 0; })) { sc += 1; continue; }
            }
            if (t.indexOf(w) === 0) { sc += 6; } else if (new RegExp('\\b' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(t)) { sc += 4; } else if (t.indexOf(w) >= 0) { sc += 2; }
            else if (s.indexOf(w) >= 0) { sc += 1; }
            // word endings: "dribbling" finds "dribble", "layups" finds "layup", "drills" finds "drill" (only at the start of a word)
            else if (stemRe(w).test(t)) { sc += 3; } else if (stemRe(w).test(s)) { sc += 1; } else { miss++; }
        }
        // questions in plain words: a word or two may be missing, but most of them have to match
        if (miss > Math.floor(words.length / 3)) { return 0; }
        sc -= miss * 3;
        if (t === q) { sc += 10; }
        if (/^(Page|Ask|Dashboard|Tool|Settings)$/.test(item.k)) { sc += 1.5; }
        // a guide or program is a better first stop than one drill; your own sport comes first
        if (/^(Program|Guide|Sport)$/.test(item.k)) { sc += 2.5; }
        if (MY && (t.indexOf(MY) >= 0 || item.k.toLowerCase().indexOf(MY) >= 0)) { sc += 3; }
        return sc;
    }
    var ALT = { vertical: ['jump'], vert: ['jump'], hops: ['jump'], dunk: ['jump'], speed: ['faster', 'sprint', 'speed'], quicker: ['faster', 'quick'], quick: ['faster', 'agility'],
        endurance: ['stamina', 'conditioning'], cardio: ['stamina', 'conditioning'], fitness: ['stamina', 'conditioning'], stronger: ['strength'], muscle: ['strength'],
        stretch: ['flexib', 'mobility'], stretching: ['flexib', 'mobility'], flexible: ['flexib'], tired: ['recover', 'rest'], sore: ['recover'], diet: ['eat', 'nutrition'], food: ['eat', 'nutrition'],
        nerves: ['nervous', 'mental', 'confidence'], nervous: ['nerves', 'mental', 'confidence'], focus: ['mental', 'focus'],
        // body parts people type ('hamstring', 'ankles'): the drills and guides that train them
        hamstring: ['mobility', 'flexib', 'glute', 'bridge'], hamstrings: ['mobility', 'flexib', 'glute', 'bridge'], hammy: ['mobility', 'flexib', 'glute'],
        ankle: ['balance', 'single-leg', 'mobility', 'landing'], ankles: ['balance', 'single-leg', 'mobility', 'landing'],
        knee: ['landing', 'balance', 'split squat'], knees: ['landing', 'balance', 'split squat'],
        shoulder: ['arm care', 'mobility', 'throwing'], shoulders: ['arm care', 'mobility', 'throwing'], arm: ['arm care', 'throwing'],
        calf: ['pogo', 'jump', 'calf'], calves: ['pogo', 'jump', 'calf'], hip: ['mobility', 'lateral', 'glute'], hips: ['mobility', 'lateral', 'glute'],
        core: ['core', 'stability'], abs: ['core', 'stability'] };
    // little words people type in questions ("how do I get faster?") that should not have to match
    var STOP = /^(how|do|does|i|im|i'm|my|me|to|the|a|an|is|are|can|what|which|should|for|of|in|on|at|and|or|with|get|you|your|it|be|best|way|ways|tips|increase|improve|improving|better|build|boost|raise|more|need|want)$/;
    var MY = (function () { try { return String(JSON.parse(localStorage.getItem('cognicoach-profile') || '{}').defaultSport || '').toLowerCase(); } catch (e) { return ''; } })();
    if (MY === 'general') { MY = ''; }
    // pain and injury words: point to rest and recovery, and say plainly when to see a professional
    var PAIN = /\b(sore|soreness|pain|painful|hurt|hurts|injury|injured|ache|aching|sprain|sprained|strain|swollen)\b/;
    var PAIN_ITEMS = [
        { t: 'Pain that is sharp, swollen or lasts more than a few days: stop and see a doctor or physio', u: 'guide-signs-of-overtraining.html', k: 'Safety' },
        { t: 'How to recover after training', u: 'guide-recovery-after-training.html', k: 'Guide' },
        { t: 'Rest days', u: 'guide-rest-days.html', k: 'Guide' },
        { t: 'Signs of overtraining', u: 'guide-signs-of-overtraining.html', k: 'Guide' }
    ];
    function search(q) {
        q = q.trim().toLowerCase();
        if (!q) { return QUICK.slice(); }
        var all = q.replace(/[?!.,]/g, ' ').split(/\s+/).filter(Boolean);
        var words = all.filter(function (w) { return !STOP.test(w); });
        if (!words.length) { words = all; }
        var out = (data || []).map(function (it) { return { it: it, sc: score(it, words, q) }; }).filter(function (x) { return x.sc > 0; })
            .sort(function (a, b) { return b.sc - a.sc; }).slice(0, 7).map(function (x) { return x.it; });
        if (PAIN.test(q)) { out = PAIN_ITEMS.concat(out.filter(function (x) { return !PAIN_ITEMS.some(function (p) { return p.u === x.u; }); })).slice(0, 7); }
        if (q.length >= 3) { out.push({ t: 'Ask your coach: “' + q + '”', u: 'guides.html?ask=' + encodeURIComponent(q), k: 'Ask', ask: true, q: q }); }
        if (q.length >= 3 && !out.some(function (x) { return !x.ask; })) { out = out.filter(function (x) { return x.ask; }); }
        return out;
    }
    function iconFor(k) { return /^Ask/.test(k) ? 'message' : /^Drill/.test(k) ? 'dumbbell' : k === 'Program' ? 'calendar' : k === 'Guide' ? 'idea' : k === 'Sport' ? 'runner' : k === 'Tool' ? 'stopwatch' : k === 'Safety' ? 'heart' : (k === 'Dashboard' || k === 'Progress') ? 'trend-up' : k === 'Settings' ? 'sliders' : 'chevron-right'; }
    function paint() {
        results = search(input.value);
        active = Math.min(active, Math.max(0, results.length - 1));
        list.innerHTML = results.length ? results.map(function (r, i) {
            return '<li role="option" id="srch-' + i + '" class="srch-opt' + (r.ask ? ' srch-ask' : '') + '" aria-selected="' + (i === active ? 'true' : 'false') + '" data-i="' + i + '">' +
                '<span class="srch-ic" aria-hidden="true">' + ic(iconFor(r.k), 18) + '</span><span class="srch-t">' + esc(r.t) + '</span><span class="srch-k">' + esc(r.k) + '</span></li>';
        }).join('') : '<li class="srch-none" role="presentation">Nothing found. Try other words.</li>';
        input.setAttribute('aria-activedescendant', results.length ? 'srch-' + active : '');
        var a = list.querySelector('[aria-selected="true"]');
        if (a && a.scrollIntoView) { a.scrollIntoView({ block: 'nearest' }); }
        box.querySelector('.srch-hint').textContent = input.value.trim() ? results.length + ' result' + (results.length === 1 ? '' : 's') : 'Popular';
    }
    function go(i) {
        var r = results[i];
        if (!r) { return; }
        close(false);
        // questions go to Ask your coach over this page (scripts/app-shell.js) instead of leaving it
        if (r.k === 'Ask' && window.CogniShell) { window.CogniShell.open('coach', back, r.ask ? input.value.trim() : ''); return; }
        location.href = r.u;
    }
    function close(restore) {
        if (!box) { return; }
        box.hidden = true;
        document.documentElement.classList.remove('srch-open');
        if (restore !== false && back && back.focus) { try { back.focus(); } catch (e) {} }
    }
    function build() {
        box = document.createElement('div');
        box.className = 'srch';
        box.hidden = true;
        box.innerHTML =
            '<div class="srch-panel" role="dialog" aria-modal="true" aria-labelledby="srchTitle">' +
            '<h2 class="a11y-sr-only" id="srchTitle">Search or ask your coach</h2>' +
            '<div class="srch-bar">' + ic('search', 20) +
            '<input type="text" id="srchInput" role="combobox" aria-expanded="true" aria-controls="srchList" aria-autocomplete="list" autocomplete="off" spellcheck="false" placeholder="Search anything, or ask your coach..." aria-label="Search or ask your coach">' +
            '<button type="button" class="srch-x" aria-label="Close">' + ic('close', 18) + '</button></div>' +
            '<p class="srch-hint" aria-live="polite"></p>' +
            '<ul class="srch-list" id="srchList" role="listbox" aria-label="Results"></ul>' +
            '<p class="srch-keys" aria-hidden="true"><kbd>Up</kbd><kbd>Down</kbd> to move, <kbd>Enter</kbd> to open, <kbd>Esc</kbd> to close</p></div>';
        document.body.appendChild(box);
        input = box.querySelector('input');
        list = box.querySelector('.srch-list');
        input.addEventListener('input', function () { active = 0; paint(); });
        input.addEventListener('keydown', function (e) {
            if (e.key === 'ArrowDown') { e.preventDefault(); active = Math.min(results.length - 1, active + 1); paint(); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); active = Math.max(0, active - 1); paint(); }
            else if (e.key === 'Enter') { e.preventDefault(); go(active); }
            else if (e.key === 'Escape') { e.preventDefault(); close(); }
            else if (e.key === 'Tab') { e.preventDefault(); box.querySelector('.srch-x').focus(); }
        });
        box.querySelector('.srch-x').addEventListener('keydown', function (e) {
            if (e.key === 'Tab') { e.preventDefault(); input.focus(); }
            if (e.key === 'Escape') { e.preventDefault(); close(); }
        });
        list.addEventListener('click', function (e) { var o = e.target.closest('[data-i]'); if (o) { go(Number(o.getAttribute('data-i'))); } });
        list.addEventListener('mousemove', function (e) { var o = e.target.closest('[data-i]'); if (o && Number(o.getAttribute('data-i')) !== active) { active = Number(o.getAttribute('data-i')); paint(); } });
        box.addEventListener('click', function (e) { if (e.target === box || e.target.closest('.srch-x')) { close(); } });
    }
    function open(from) {
        back = from && from.focus ? from : document.activeElement;
        if (!box) { build(); }
        box.hidden = false;
        document.documentElement.classList.add('srch-open');
        input.value = '';
        active = 0;
        paint();
        input.focus();
        load().then(function () { if (!box.hidden) { paint(); } });
    }
    window.CogniSearch = { open: open, close: close };
})();
