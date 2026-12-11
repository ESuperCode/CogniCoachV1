// ==========================================================================
// Training page layout (html.clean; ?classic=1 shows the old layout). The drill, the timer, then the
// tool row instead of a long page: a Hands-free coach bar with a Listen switch, and "Look closer"
// segments (3D demo, Muscles, Form check). The muscle map and the 3D preview open on demand right under
// the row, the "why this drill" part folds away, and the rating chips appear once the drill is running.
// The session timeline stays on top.
//
// It only moves and hides the existing elements and presses the existing buttons, so the session
// logic (script.js), Your coach, Coach Mode, Form check and the rest work unchanged.
// ==========================================================================
(function () {
    'use strict';
    var H = document.documentElement;
    if (!H.classList.contains('clean') || window.CogniClean) { return; }

    function $(id) { return document.getElementById(id); }
    function ic(n, s) { return window.CogniIcons ? window.CogniIcons.svg(n, { size: s || 22 }) : ''; }

    // ================================================================== SESSION
    var tools = null;
    // Two kinds of tool, shown as two kinds of control: the coach that runs the drill for you
    // (Hands-free, full screen) with a read-aloud switch beside it, then "Look closer" segments that
    // open one panel at a time right under the row (3D demo, Muscles) or the camera sheet (Form check).
    var LOOK = [
        { k: '3d', icon: 'cube', label: '3D demo', hint: 'Watch it done', controls: 'motionViewer' },
        { k: 'muscles', icon: 'target', label: 'Muscles', hint: 'What it trains', controls: 'cleanMuscles' },
        { k: 'form', icon: 'camera', label: 'Form check', hint: 'Camera coaching', controls: 'formCheckPanel' }
    ];
    function panelFor(k) { return k === '3d' ? $('motionViewer') : k === 'muscles' ? document.querySelector('#drillContent .muscle-groups') : null; }
    function buildSession() {
        // The drill tool row (Hands-free, Listen, 3D demo, Muscles, Form check) was removed in Dec 2026 to keep the
        // drill screen to the drill, the timer and the rating. Its panels stay hidden (styles/clean.css).
        if (true) { return; }
        var card = document.querySelector('#drillContent > .card');
        var timer = document.querySelector('#drillContent .timer-container');
        if (!card || !timer || tools) { return; }
        tools = document.createElement('div');
        tools.className = 'clean-tools';
        tools.setAttribute('role', 'group');
        tools.setAttribute('aria-label', 'Drill tools');
        tools.innerHTML =
            '<div class="ct-run">' +
            '<button type="button" class="clean-tool ct-hf" data-tool="handsfree">' +
            '<span class="ct-hf-icon" aria-hidden="true">' + ic('play', 22) + '</span>' +
            '<span class="ct-hf-text"><b>Hands-free coach</b><small class="ct-hf-sub">Reads, times and moves on for you</small></span>' +
            '<span class="ct-hf-go" aria-hidden="true">' + ic('arrow-right', 20) + '</span></button>' +
            '<button type="button" class="clean-tool ct-listen" data-tool="listen" aria-pressed="false">' +
            ic('volume', 20) + '<span class="ct-listen-label">Listen</span><span class="ct-switch" aria-hidden="true"></span></button>' +
            '</div>' +
            '<div class="ct-look" role="group" aria-label="Look closer">' +
            LOOK.map(function (t) {
                return '<button type="button" class="clean-tool ct-seg" data-tool="' + t.k + '" aria-expanded="false" aria-controls="' + t.controls + '">' +
                    '<span class="ct-seg-icon" aria-hidden="true">' + ic(t.icon, 20) + '</span>' +
                    '<span class="ct-seg-text"><b>' + t.label + '</b><small>' + t.hint + '</small></span></button>';
            }).join('') +
            '</div>';
        // the row sits after "Next drill", and the panels it opens sit right under it
        var after = $('nextDrillContainer') || timer;
        after.insertAdjacentElement('afterend', tools);
        var mg = panelFor('muscles');
        if (mg) { mg.id = mg.id || 'cleanMuscles'; mg.classList.add('ct-panel'); }
        var mv = panelFor('3d');
        if (mv) { mv.classList.add('ct-panel'); }
        [mv, mg].forEach(function (el) { if (el) { tools.insertAdjacentElement('afterend', el); } });
        tools.addEventListener('click', function (e) {
            var b = e.target.closest('[data-tool]');
            if (!b) { return; }
            var k = b.getAttribute('data-tool');
            if (k === 'listen') { if (window.CogniReadAloud) { window.CogniReadAloud.toggle(); } }
            else if (k === 'handsfree') { if (window.CogniCoachMode) { window.CogniCoachMode.open(); } }
            else if (k === 'form') { if (window.CogniFormCheck) { window.CogniFormCheck.toggle(); } }
            else if (k === '3d') { reveal(k, b, function (v) { var g = v.querySelector('.motion-generate'); if (g && v.getAttribute('data-mode') === 'idle') { g.click(); } }); }
            else if (k === 'muscles') { reveal(k, b); }
        });
        // arrow keys move along the "Look closer" segments
        tools.querySelector('.ct-look').addEventListener('keydown', function (e) {
            if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') { return; }
            var list = Array.prototype.filter.call(this.querySelectorAll('.ct-seg'), function (x) { return !x.hidden; });
            var i = list.indexOf(document.activeElement);
            if (i < 0) { return; }
            e.preventDefault();
            list[(i + (e.key === 'ArrowRight' ? 1 : list.length - 1)) % list.length].focus();
        });
        if (!(window.CogniReadAloud && window.CogniReadAloud.supported)) { tools.querySelector('[data-tool="listen"]').hidden = true; }
        if (!window.CogniFormCheck) { tools.querySelector('[data-tool="form"]').hidden = true; }
        if (!window.CogniCoachMode) { tools.querySelector('[data-tool="handsfree"]').hidden = true; }
        tools.classList.toggle('ct-solo', tools.querySelector('[data-tool="listen"]').hidden);
    }
    // 3D demo and Muscles share the space under the row: opening one closes the other
    function setOpen(k, open) {
        var el = panelFor(k), b = tools && tools.querySelector('[data-tool="' + k + '"]');
        if (!el) { return; }
        el.classList.toggle('clean-show', open);
        if (b) { b.setAttribute('aria-expanded', open ? 'true' : 'false'); }
    }
    function reveal(k, btn, then) {
        var el = panelFor(k);
        if (!el) { return; }
        var open = !el.classList.contains('clean-show');
        ['3d', 'muscles'].forEach(function (o) { if (o !== k) { setOpen(o, false); } });
        setOpen(k, open);
        if (open) {
            var r = btn.getBoundingClientRect();
            // keep the row in view with the panel under it, instead of jumping past the buttons
            if (r.top < 0 || r.top > window.innerHeight * 0.45) {
                window.scrollBy({ top: r.top - 90, behavior: H.classList.contains('a11y-reduce-motion') ? 'auto' : 'smooth' });
            }
            if (then) { then(el); }
        }
    }
    // the drill text: steps first, "why this drill" folded away
    function foldWhy() {
        var d = $('drillDescription');
        if (!d || d.querySelector('.clean-why')) { return; }
        var html = d.innerHTML, i = html.search(/This drill helps/i);
        if (i <= 0) { d.innerHTML = html.replace(/\n/g, '<br>'); return; }
        var steps = html.slice(0, i).trim(), why = html.slice(i).trim();
        d.innerHTML = steps.replace(/\n/g, '<br>') +
            '<details class="clean-why"><summary>Why this drill</summary><p>' + why.replace(/\n/g, '<br>') + '</p></details>';
    }
    // the Hands-free bar says what it will run: the drills left in this session
    function hfCount() {
        var sub = tools && tools.querySelector('.ct-hf-sub');
        var cur = +(($('currentDrill') || {}).textContent || 0), tot = +(($('totalDrills') || {}).textContent || 0);
        if (!sub || !tot || !cur) { return; }
        var left = tot - cur + 1;
        if (left <= 1) { sub.textContent = 'Runs this last drill for you: reads and times it'; return; }
        sub.textContent = (cur === 1 ? 'Runs all ' + tot + ' drills' : 'Runs the ' + left + ' drills left') + ' for you: reads, times, moves on';
    }
    function onDrill() {
        buildSession();
        hfCount();
        foldWhy();
        H.classList.remove('clean-running');
    }
    document.addEventListener('cognicoach:drill-rendered', function () { setTimeout(onDrill, 0); });
    // rating chips show once the drill is running (nothing to rate before that)
    document.addEventListener('cognicoach:timer', function (e) {
        var st = e.detail && e.detail.state;
        if (st === 'running' || st === 'tick' || st === 'complete') { H.classList.add('clean-running'); }
    });
    document.addEventListener('cognicoach:read-aloud', function (e) {
        var b = tools && tools.querySelector('[data-tool="listen"]');
        if (b) { b.setAttribute('aria-pressed', e.detail && e.detail.state && e.detail.state !== 'idle' ? 'true' : 'false'); }
    });
    document.addEventListener('cognicoach:form-check', function (e) {
        var b = tools && tools.querySelector('[data-tool="form"]');
        if (b) { b.setAttribute('aria-expanded', e.detail && e.detail.open ? 'true' : 'false'); }
    });

    // the tour opens and closes the muscle map and the 3D preview while it explains them
    function show(k, on) {
        buildSession();
        setOpen(k, !!on);
    }
    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', buildSession); } else { buildSession(); }

    window.CogniClean = { show: show };
})();
