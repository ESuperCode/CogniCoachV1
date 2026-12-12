// ==========================================================================
// The interval timer inside workouts.
//   - Conditioning drills (sprints, shuttles, circuits...) run as work / rest rounds automatically;
//     any main drill can be switched to intervals (20/10, 30/15, 40/20) from the timer card.
//   - The drill's own clock keeps running (script.js); this splits it into work and rest with beeps,
//     optional voice cues and a big "Work 0:12 · Round 2 of 6" display, on the card, the phone
//     timer dock and in Coach Mode.
//   - The coach writes interval drills for them (applyRequest adds it to the drill request).
//   - Settings are shared with the Interval timer page (timer.html): cognicoach-interval-timer
//     { sound, voice, wMode: auto | all | off, wPattern: fit | 20/10 | 30/15 | 40/20 | 30/30 }.
// ==========================================================================
(function () {
    'use strict';
    var KEY = 'cognicoach-interval-timer';
    var PATTERNS = ['20/10', '30/15', '40/20'];
    var SKIP = /warm|cool|stretch|recover|mobility|activation|breath|prep/i;
    var COND = /condition|endurance|fitness|stamina|speed|agility|sprint|interval|hiit|cardio|engine|shuttle|gasser|suicide|tabata|emom|circuit|burpee|repeat|quick feet|footwork|explosive/i;

    function prefs() {
        var p = { sound: true, voice: true, wMode: 'auto', wPattern: 'fit' };
        try { var s = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; Object.keys(p).forEach(function (k) { if (k in s) { p[k] = s[k]; } }); } catch (e) {}
        if (['auto', 'all', 'off'].indexOf(p.wMode) < 0) { p.wMode = 'auto'; }
        return p;
    }
    function savePrefs(change) {
        try {
            var s = JSON.parse(localStorage.getItem(KEY) || '{}') || {};
            Object.keys(change).forEach(function (k) { s[k] = change[k]; });
            localStorage.setItem(KEY, JSON.stringify(s));
        } catch (e) {}
        document.dispatchEvent(new CustomEvent('cognicoach:intervals-prefs'));
    }
    // the pattern for a drill of `t` seconds: the athlete's choice, or one that fits the drill
    function fit(t, choice) {
        var c = choice && choice !== 'fit' ? choice : t <= 90 ? '20/10' : t <= 300 ? '30/15' : '40/20';
        var m = /^(\d+)\/(\d+)$/.exec(c) || [0, 30, 15];
        var work = +m[1], rest = +m[2], cycle = work + rest;
        return { work: work, rest: rest, rounds: Math.max(1, Math.ceil(t / cycle)), label: c };
    }
    function mainDrill(d) { return d && !SKIP.test(d.sectionName || ''); }

    // ---------------------------------------------------------------- planning (script.js calls these)
    function planDrills(drills, setup) {
        var p = prefs();
        if (!Array.isArray(drills) || p.wMode === 'off') { return; }
        var condSession = COND.test((setup && setup.focus) || '');
        drills.forEach(function (d) {
            if (!mainDrill(d) || d.drillTime < 40) { return; }
            if (p.wMode === 'all' || condSession || COND.test(d.sectionName || '')) {
                d.intervals = fit(d.drillTime, p.wPattern);
            }
        });
    }
    function applyRequest(req, drill) {
        if (!req || !drill || !drill.intervals) { return req; }
        var iv = drill.intervals, copy = {};
        Object.keys(req).forEach(function (k) { copy[k] = req[k]; });
        copy.focus = (req.focus || 'General') + ' (set this drill up as intervals: ' + iv.work + ' s work, ' + iv.rest + ' s rest, ' + iv.rounds + ' rounds; say what to do in each work burst)';
        return copy;
    }
    var used = 0;   // interval rounds finished this session (saved with the session)
    function sessionSummary() { return used ? { intervals: used } : {}; }

    // ---------------------------------------------------------------- sound and voice
    var audio = null;
    function beep(freq, ms) {
        if (!prefs().sound) { return; }
        try {
            if (!audio) { audio = new (window.AudioContext || window.webkitAudioContext)(); }
            if (audio.state === 'suspended') { audio.resume(); }
            var o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
            o.frequency.value = freq; o.type = 'sine';
            g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
            o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + ms / 1000 + 0.05);
        } catch (e) {}
    }
    function say(text) {
        if (!prefs().voice || !window.speechSynthesis || !window.SpeechSynthesisUtterance) { return; }
        try { var u = new SpeechSynthesisUtterance(text); u.rate = 1.05; window.speechSynthesis.speak(u); } catch (e) {}
    }

    // ---------------------------------------------------------------- the timer card
    var box = null, drill = null, last = null;
    function S() { return (typeof appState !== 'undefined' && appState.session) || null; }
    function current() { var s = S(); return s && s.drills ? s.drills[s.currentDrillIndex] : null; }
    function fmt(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
    function phaseAt(iv, elapsed) {
        var cycle = iv.work + iv.rest, pos = elapsed % cycle, round = Math.floor(elapsed / cycle) + 1;
        return pos < iv.work ? { kind: 'work', left: iv.work - pos, round: round } : { kind: 'rest', left: cycle - pos, round: round };
    }
    function build() {
        var tc = document.querySelector('#drillContent .timer-container');
        if (!tc) { return null; }
        box = tc.querySelector('.wi');
        if (box) { return box; }
        box = document.createElement('div');
        box.className = 'wi';
        box.innerHTML =
            '<div class="wi-head"><span class="wi-k" id="wiLabel">Interval timer</span>' +
            '<div class="wi-seg" role="group" aria-labelledby="wiLabel">' +
            '<button type="button" data-wi="off" aria-pressed="false">Off</button>' +
            PATTERNS.map(function (p) { return '<button type="button" data-wi="' + p + '" aria-pressed="false"><span class="a11y-sr-only">Intervals </span>' + p + '</button>'; }).join('') +
            '</div></div>' +
            '<div class="wi-live" aria-hidden="true"><span class="wi-phase">Work</span><span class="wi-left">0:00</span><span class="wi-round"></span></div>' +
            '<p class="wi-note"></p><p class="a11y-sr-only wi-sr" aria-live="polite"></p>';
        var row = tc.querySelector('.flex-center');
        tc.insertBefore(box, row || tc.firstChild);
        box.querySelector('.wi-seg').addEventListener('click', function (e) {
            var b = e.target.closest('[data-wi]');
            var d = current();
            if (!b || !d) { return; }
            var v = b.getAttribute('data-wi');
            if (v === 'off') { d.intervals = null; d.intervalsOff = true; }
            else { d.intervals = fit(d.drillTime, v); d.intervalsOff = false; savePrefs({ wPattern: v }); }
            if (typeof saveState === 'function') { try { saveState(); } catch (err) {} }
            last = null;
            paint();
            var s = S();
            if (s && s.timerStarted) { tick(s.timeRemaining, s.totalTime, true); }
        });
        return box;
    }
    function paint() {
        if (!build()) { return; }
        var d = current(), iv = d && d.intervals;
        box.hidden = !d || !mainDrill(d) || d.drillTime < 40;
        box.classList.toggle('wi-on', !!iv);
        box.querySelectorAll('[data-wi]').forEach(function (b) {
            var v = b.getAttribute('data-wi');
            b.setAttribute('aria-pressed', (iv ? iv.label === v : v === 'off') ? 'true' : 'false');
        });
        box.querySelector('.wi-note').textContent = iv
            ? iv.work + ' s work, ' + iv.rest + ' s rest, ' + iv.rounds + ' rounds. A beep tells you when to switch.'
            : 'Turn on to split this drill into work and rest rounds with beeps.';
        if (iv) {
            var s = S(), el = s ? Math.max(0, s.totalTime - s.timeRemaining) : 0, ph = phaseAt(iv, el);
            show(ph, iv);
        } else {
            setPhase(null);
        }
    }
    function show(ph, iv) {
        box.querySelector('.wi-phase').textContent = ph.kind === 'work' ? 'Work' : 'Rest';
        box.querySelector('.wi-left').textContent = fmt(ph.left);
        box.querySelector('.wi-round').textContent = 'Round ' + Math.min(ph.round, iv.rounds) + ' of ' + iv.rounds;
        setPhase(ph);
        var dock = document.querySelector('.session-dock');
        if (dock) {
            var tag = dock.querySelector('.sd-phase');
            if (!tag) { tag = document.createElement('span'); tag.className = 'sd-phase'; tag.setAttribute('aria-hidden', 'true'); dock.insertBefore(tag, dock.firstChild); }
            tag.textContent = (ph.kind === 'work' ? 'Work ' : 'Rest ') + fmt(ph.left) + ' · ' + Math.min(ph.round, iv.rounds) + '/' + iv.rounds;
        }
        var cm = document.querySelector('.coach-mode');
        if (cm) {
            var t = cm.querySelector('.wi-cm');
            if (!t) { t = document.createElement('div'); t.className = 'wi-cm'; t.setAttribute('aria-hidden', 'true'); (cm.querySelector('.cm-center') || cm).appendChild(t); }
            t.textContent = (ph.kind === 'work' ? 'WORK ' : 'REST ') + fmt(ph.left) + ' · ' + Math.min(ph.round, iv.rounds) + '/' + iv.rounds;
        }
    }
    function setPhase(ph) {
        var h = document.documentElement;
        if (ph) { h.setAttribute('data-wi', ph.kind); } else { h.removeAttribute('data-wi'); }
        if (box) { box.setAttribute('data-phase', ph ? ph.kind : 'idle'); }
        if (!ph) {
            var tag = document.querySelector('.session-dock .sd-phase'); if (tag) { tag.remove(); }
            var t = document.querySelector('.wi-cm'); if (t) { t.remove(); }
        }
    }
    function tick(remaining, total, quiet) {
        var d = current(), iv = d && d.intervals;
        if (!iv || !box) { return; }
        var ph = phaseAt(iv, Math.max(0, total - remaining));
        show(ph, iv);
        if (!last || last.kind !== ph.kind || last.round !== ph.round) {
            if (last && !quiet && remaining > 0) {
                beep(ph.kind === 'work' ? 1046 : 660, 420);
                say(ph.kind === 'work' ? 'Work' : 'Rest');
                if (ph.kind === 'rest') { used++; }
            }
            box.querySelector('.wi-sr').textContent = (ph.kind === 'work' ? 'Work' : 'Rest') + ', round ' + Math.min(ph.round, iv.rounds) + ' of ' + iv.rounds;
        } else if (!quiet && ph.left <= 3 && ph.left >= 1 && remaining > ph.left) {
            beep(880, 140);
        }
        last = ph;
    }

    document.addEventListener('cognicoach:drill-rendered', function () {
        last = null;
        var d = current();
        // a conditioning drill the coach wrote (sprints, shuttles...) runs as intervals unless switched off
        if (d && !d.intervals && !d.intervalsOff && mainDrill(d) && d.drillTime >= 40 && prefs().wMode === 'auto') {
            var g = d.generatedDrill || {};
            if (COND.test((g.name || '') + ' ' + String(g.description || '').slice(0, 300))) { d.intervals = fit(d.drillTime, prefs().wPattern); }
        }
        setTimeout(paint, 0);
    });
    document.addEventListener('cognicoach:timer', function (e) {
        var dt = e.detail || {};
        if (dt.state === 'complete') { if (current() && current().intervals) { used++; } setPhase(null); last = null; return; }
        if (dt.state === 'running' && !last) { if (current() && current().intervals) { tick(dt.remaining, dt.total, true); beep(1046, 300); say('Work'); } return; }
        if (dt.state === 'tick') { tick(dt.remaining, dt.total, false); }
    });
    document.addEventListener('cognicoach:session-end', function () { setPhase(null); last = null; setTimeout(function () { used = 0; }, 1000); });

    // ---------------------------------------------------------------- the choice on the Workout page
    function paintChoice(host) {
        var p = prefs();
        host.querySelectorAll('[data-wi-mode]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-wi-mode') === p.wMode ? 'true' : 'false'); });
        var n = host.querySelector('.qs-wi-note');
        if (n) {
            n.textContent = p.wMode === 'all' ? 'Every main drill runs as work and rest rounds with beeps.'
                : p.wMode === 'off' ? 'Drills run on one clock. You can still turn intervals on for any drill.'
                : 'Sprint, conditioning and circuit drills run as work and rest rounds with beeps.';
        }
    }
    function addChoice() {
        var body = document.querySelector('#qsAdjust .qs-adjust-body');
        if (!body || body.querySelector('.qs-wi')) { return; }
        var g = document.createElement('div');
        g.className = 'form-group qs-wi';
        g.setAttribute('role', 'group');
        g.setAttribute('aria-labelledby', 'qsWiLabel');
        g.innerHTML = '<div class="qs-label" id="qsWiLabel">Interval timer in drills</div>' +
            '<div class="qs-length-chips">' +
            '<button type="button" class="adapt-chip" data-wi-mode="auto" aria-pressed="false">Conditioning drills</button>' +
            '<button type="button" class="adapt-chip" data-wi-mode="all" aria-pressed="false">Every drill</button>' +
            '<button type="button" class="adapt-chip" data-wi-mode="off" aria-pressed="false">Off</button></div>' +
            '<p class="qs-wi-note"></p>';
        var len = body.querySelector('.qs-length');
        body.insertBefore(g, len ? len.nextSibling : null);
        g.addEventListener('click', function (e) {
            var b = e.target.closest('[data-wi-mode]');
            if (!b) { return; }
            savePrefs({ wMode: b.getAttribute('data-wi-mode') });
            paintChoice(g);
        });
        document.addEventListener('cognicoach:intervals-prefs', function () { paintChoice(g); });
        paintChoice(g);
    }
    function boot() { addChoice(); }
    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', boot); } else { boot(); }

    window.CogniIntervals = { planDrills: planDrills, applyRequest: applyRequest, sessionSummary: sessionSummary, prefs: prefs, savePrefs: savePrefs, fit: fit };
})();
