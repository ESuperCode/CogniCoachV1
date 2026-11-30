// ==========================================================================
// 3D during and after a workout (index.html; drawn by scripts/viz3d.js).
//   During: "Your session" (a staircase of every drill: done, now, next) and "This drill works"
//           (a body with the current drill's muscles), updated as each drill loads.
//   After:  "Muscles you trained" (every drill finished, added up) and "Minutes per drill".
// ==========================================================================
(function () {
    'use strict';
    function S() { return (typeof appState !== 'undefined' && appState.session) || null; }
    function nameOf(d) { var g = d && d.generatedDrill; if (g && typeof g === 'object' && g.name) { return g.name; } return null; }
    // one name per muscle group, however the coach wrote it
    var CANON = [[/quad/, 'quads'], [/hamstring/, 'hamstrings'], [/glute/, 'glutes'], [/calf|calves/, 'calves'], [/abdom|^abs?$|core/, 'abs'], [/oblique/, 'obliques'],
        [/pec|chest/, 'chest'], [/delt|shoulder/, 'shoulders'], [/bicep/, 'biceps'], [/tricep/, 'triceps'], [/forearm|grip/, 'forearms'], [/\blats?\b|latissimus/, 'lats'], [/trap/, 'traps'], [/adductor|groin/, 'adductors'], [/hip flexor/, 'hip flexors']];
    function canon(x) { x = String(x || '').toLowerCase().trim(); for (var i = 0; i < CANON.length; i++) { if (CANON[i][0].test(x)) { return CANON[i][1]; } } return x; }
    function musclesOf(d) {
        var g = d && d.generatedDrill, list = g && typeof g === 'object' ? (g['targeted muscles'] || g.targeted_muscles || g.muscles || []) : [];
        if (!Array.isArray(list)) { list = String(list).split(','); }
        var m = {};
        list.forEach(function (x, i) { x = canon(x); if (x) { m[x] = (m[x] || 0) + Math.max(1, 3 - i * 0.5); } });
        return m;
    }
    function steps(s) {
        return s.drills.map(function (d, i) {
            var n = nameOf(d), part = d.sectionName || 'Drill';
            return { text: (i < s.currentDrillIndex ? 'Done: ' : i === s.currentDrillIndex ? 'Now: ' : 'Next: ') + (n && i <= s.currentDrillIndex ? n : part) + ' (' + Math.round((d.drillTime || 0) / 60) + ' min)' };
        });
    }
    function host(id, after, cls, title, intro) {
        var el = document.getElementById(id);
        if (el) { return el; }
        el = document.createElement('section');
        el.id = id;
        el.className = 'card v3d-live ' + cls;
        el.setAttribute('aria-labelledby', id + 'T');
        el.innerHTML = '<h2 id="' + id + 'T">' + title + '</h2><p class="v3d-intro">' + intro + '</p><div class="v3d-grid v3d-grid-2"><div class="v3d-slot" data-k="a"></div><div class="v3d-slot" data-k="b"></div></div>';
        after.parentNode.insertBefore(el, after.nextSibling);
        return el;
    }
    var live = { a: null, b: null };
    function paintLive() {
        var s = S(), C = window.Cogni3D, card = document.querySelector('#drillContent > .card');
        if (!s || !C || !card || !s.drills || !s.drills.length) { return; }
        var el = host('sessionV3d', card, '', 'Your session in 3D', 'Turn the scenes to look around. The staircase is your whole session: you are on the orange step.');
        var a = el.querySelector('[data-k="a"]'), b = el.querySelector('[data-k="b"]');
        var st = { title: 'Your session', sub: 'Drill ' + (s.currentDrillIndex + 1) + ' of ' + s.drills.length + '.', steps: steps(s), auto: false, start: s.currentDrillIndex };
        live.a = C.render(a, 'stairs', st);
        var cur = s.drills[s.currentDrillIndex], mus = musclesOf(cur);
        live.b = C.render(b, 'body', { title: 'This drill works', sub: nameOf(cur) || 'Loading the drill...', muscles: mus, empty: 'Muscles show here once the drill loads.' });
    }
    function paintRecap() {
        var s = S(), C = window.Cogni3D, done = document.getElementById('sessionComplete');
        if (!s || !C || !done || !s.drills || !s.drills.length) { return; }
        if (done.classList.contains('hidden')) { return; }
        var finished = s.drills.slice(0, Math.min(s.currentDrillIndex, s.drills.length));
        if (!finished.length) { return; }
        var all = {};
        finished.forEach(function (d) { var m = musclesOf(d); Object.keys(m).forEach(function (k) { all[k] = (all[k] || 0) + m[k]; }); });
        var card = done.querySelector('.card') || done.firstElementChild;
        if (!card) { return; }
        var el = host('recapV3d', card, 'recap-v3d', 'Your workout in 3D', 'What you just trained. Brighter orange: worked in more drills.');
        C.render(el.querySelector('[data-k="a"]'), 'body', { title: 'Muscles you trained', sub: finished.length + ' drill' + (finished.length === 1 ? '' : 's') + ' finished.', muscles: all, empty: 'No muscle data for these drills.' });
        C.render(el.querySelector('[data-k="b"]'), 'bars', { title: 'Minutes per drill', unit: 'min', bars: finished.map(function (d, i) { var n = nameOf(d) || d.sectionName || 'Drill ' + (i + 1); return { label: n, short: String(i + 1), value: Math.max(1, Math.round((d.drillTime || 0) / 60)), note: d.sectionName || '' }; }) });
    }
    document.addEventListener('cognicoach:drill-rendered', function () { var r = document.getElementById('recapV3d'); if (r) { r.remove(); } setTimeout(paintLive, 0); });
    document.addEventListener('cognicoach:session-end', function () {
        var el = document.getElementById('sessionV3d'); if (el) { el.remove(); }
        setTimeout(paintRecap, 400);
    });
})();
