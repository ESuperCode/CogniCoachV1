// ==========================================================================
// Interval timer (timer.html): Tabata, HIIT, EMOM, sprint repeats or your own work / rest / rounds.
//   - time comes from the clock (performance.now), so it stays right even if the phone slows the tab
//   - beeps (Web Audio) on the last 3 seconds and at every switch; spoken "Work" / "Rest" if wanted
//   - the screen stays awake while it runs (Wake Lock, where the browser has it)
//   - Space starts / pauses; your custom settings are remembered on this device
//   - share a set-up with ?work=40&rest=20&rounds=8
// ==========================================================================
(function () {
    'use strict';
    var $ = function (id) { return document.getElementById(id); };
    var KEY = 'cognicoach-interval-timer';
    var PRESETS = {
        tabata: { work: 20, rest: 10, rounds: 8, label: 'Tabata' },
        hiit30: { work: 30, rest: 30, rounds: 10, label: 'HIIT 30/30' },
        hiit40: { work: 40, rest: 20, rounds: 8, label: 'HIIT 40/20' },
        emom: { work: 60, rest: 0, rounds: 10, label: 'EMOM 10' },
        sprints: { work: 15, rest: 45, rounds: 8, label: 'Sprint repeats' }
    };
    var PREP = 10;
    var cfg = load(), plan = [], idx = 0, phaseEnd = 0, remainingAtPause = 0, running = false, raf = 0, lastWhole = -1;
    var audio = null, wake = null, CIRC = 2 * Math.PI * 88;

    function load() {
        var c = { work: 20, rest: 10, rounds: 8, sound: true, voice: true };
        try { var s = JSON.parse(localStorage.getItem(KEY) || '{}'); Object.keys(c).forEach(function (k) { if (k in s) { c[k] = s[k]; } }); } catch (e) {}
        var q = new URLSearchParams(location.search);
        ['work', 'rest', 'rounds'].forEach(function (k) { var v = parseInt(q.get(k), 10); if (v >= 0) { c[k] = v; } });
        return clamp(c);
    }
    function clamp(c) {
        c.work = Math.max(5, Math.min(600, parseInt(c.work, 10) || 20));
        c.rest = Math.max(0, Math.min(600, parseInt(c.rest, 10) || 0));
        c.rounds = Math.max(1, Math.min(50, parseInt(c.rounds, 10) || 1));
        return c;
    }
    function save() {
        // merge: the same key also holds how workouts use intervals (scripts/workout-intervals.js)
        try { var s = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; Object.keys(cfg).forEach(function (k) { s[k] = cfg[k]; }); localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
    }
    function stored() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
    function setStored(k, v) { try { var s = stored(); s[k] = v; localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
    // "In your workouts": which drills run as intervals, and with which work / rest
    function paintWorkout() {
        var box = $('itWorkout');
        if (!box) { return; }
        var s = stored(), mode = ['auto', 'all', 'off'].indexOf(s.wMode) >= 0 ? s.wMode : 'auto', pat = s.wPattern || 'fit';
        box.querySelectorAll('[data-wmode]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-wmode') === mode ? 'true' : 'false'); });
        var mine = cfg.work + '/' + cfg.rest;
        $('itUseMine').textContent = 'Use ' + mine + ' in my workouts';
        $('itUseMine').setAttribute('aria-pressed', pat === mine ? 'true' : 'false');
        $('itUseFit').setAttribute('aria-pressed', pat === 'fit' ? 'true' : 'false');
        $('itWorkoutNote').textContent = (mode === 'off' ? 'Drills run on one clock (you can still switch intervals on for any drill). ' :
            mode === 'all' ? 'Every main drill runs as work and rest rounds. ' : 'Sprint, conditioning and circuit drills run as work and rest rounds. ') +
            (pat === 'fit' ? 'Your coach picks 20/10, 30/15 or 40/20 to fit each drill.' : 'Each one uses ' + pat.replace('/', ' s work, ') + ' s rest.');
    }
    function fmt(s) { s = Math.max(0, Math.ceil(s)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }
    function total() { return PREP + cfg.rounds * cfg.work + (cfg.rounds - 1) * cfg.rest; }

    function build() {
        plan = [{ kind: 'prep', len: PREP, round: 0 }];
        for (var r = 1; r <= cfg.rounds; r++) {
            plan.push({ kind: 'work', len: cfg.work, round: r });
            if (cfg.rest > 0 && r < cfg.rounds) { plan.push({ kind: 'rest', len: cfg.rest, round: r }); }
        }
    }

    // ---------------------------------------------------------------- sound and voice
    function beep(freq, ms) {
        if (!cfg.sound) { return; }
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
        if (!cfg.voice || !window.speechSynthesis || !window.SpeechSynthesisUtterance) { return; }
        try { window.speechSynthesis.cancel(); var u = new SpeechSynthesisUtterance(text); u.rate = 1.05; window.speechSynthesis.speak(u); } catch (e) {}
    }
    function lock() {
        if (!('wakeLock' in navigator) || wake) { return; }
        navigator.wakeLock.request('screen').then(function (l) { wake = l; l.addEventListener('release', function () { wake = null; }); }).catch(function () {});
    }
    function unlock() { if (wake) { try { wake.release(); } catch (e) {} wake = null; } }

    // ---------------------------------------------------------------- running
    function start() {
        if (!plan.length || idx >= plan.length) { build(); idx = 0; remainingAtPause = plan[0].len; }
        running = true;
        phaseEnd = performance.now() + remainingAtPause * 1000;
        lastWhole = -1;
        lock();
        announce(plan[idx]);
        tick();
        paintButtons();
        showClock();
    }
    // Keep the countdown on screen once it is running (phones on their side, short windows)
    function showClock() {
        var st = document.querySelector('.it-stage');
        if (!st || !st.getBoundingClientRect) { return; }
        var r = st.getBoundingClientRect(), bar = 76, vh = window.innerHeight;
        if (r.top >= bar && r.bottom <= vh) { return; }
        var calm = document.documentElement.classList.contains('a11y-reduce-motion') || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
        var y = window.scrollY + r.top - bar - Math.max(0, (vh - bar - r.height - 130) / 2);
        try { window.scrollTo({ top: Math.max(0, y), behavior: calm ? 'auto' : 'smooth' }); } catch (e) { window.scrollTo(0, Math.max(0, y)); }
    }
    function pause() {
        running = false;
        cancelAnimationFrame(raf);
        remainingAtPause = Math.max(0, (phaseEnd - performance.now()) / 1000);
        unlock();
        $('itPhase').textContent = 'Paused';
        paintButtons();
    }
    function reset() {
        running = false;
        cancelAnimationFrame(raf);
        unlock();
        build();
        idx = 0;
        remainingAtPause = plan[0].len;
        paintIdle();
        paintButtons();
    }
    function tick() {
        if (!running) { return; }
        var now = performance.now(), left = (phaseEnd - now) / 1000;
        if (left <= 0) {
            idx++;
            if (idx >= plan.length) { finish(); return; }
            phaseEnd += plan[idx].len * 1000;
            left = (phaseEnd - now) / 1000;
            lastWhole = -1;
            beep(plan[idx].kind === 'work' ? 1046 : 660, 420);
            announce(plan[idx]);
        }
        var whole = Math.ceil(left);
        if (whole !== lastWhole) {
            lastWhole = whole;
            if (whole <= 3 && whole >= 1) { beep(880, 140); }
        }
        paint(plan[idx], left);
        raf = requestAnimationFrame(tick);
    }
    function finish() {
        running = false;
        unlock();
        beep(1318, 700);
        say('Done. Great work.');
        $('itPhase').textContent = 'Done';
        $('itClock').textContent = '00:00';
        $('itRound').textContent = cfg.rounds + ' of ' + cfg.rounds + ' rounds';
        $('itNext').textContent = 'Nice work. Press Start to go again.';
        setRing(1, 'done');
        $('itLive').textContent = 'Done. ' + cfg.rounds + ' rounds finished.';
        idx = plan.length;
        emit('done', cfg.rounds, 0);
        paintButtons();
    }
    function announce(p) {
        var word = p.kind === 'prep' ? 'Get ready' : p.kind === 'work' ? 'Work' : 'Rest';
        if (p.kind === 'work') { say(cfg.rest === 0 && p.round > 1 ? 'Round ' + p.round : 'Work'); }
        else if (p.kind === 'rest') { say('Rest'); }
        else { say('Get ready'); }
        $('itLive').textContent = word + (p.round ? ', round ' + p.round + ' of ' + cfg.rounds : '');
    }

    // ---------------------------------------------------------------- live state for the 3D scenes (scripts/viz3d.js 'timer-live')
    var lastEmit = '';
    function emit(kind, round, left) {
        var done = kind === 'done' ? total() - PREP : Math.max(0, plan.slice(1, idx).reduce(function (a, p) { return a + p.len; }, 0) + (kind === 'prep' || kind === 'idle' ? 0 : (plan[idx] ? plan[idx].len - Math.ceil(left) : 0)));
        var key = kind + round + Math.ceil(left);
        if (key === lastEmit) { return; }
        lastEmit = key;
        try { document.dispatchEvent(new CustomEvent('cognicoach:it', { detail: { kind: kind, round: round, rounds: cfg.rounds, left: Math.ceil(left), work: cfg.work, rest: cfg.rest, done: done, total: total() - PREP, running: running } })); } catch (e) {}
    }

    // ---------------------------------------------------------------- display
    function setRing(frac, kind) {
        var fg = $('itRingFg');
        fg.style.strokeDashoffset = String(CIRC * (1 - Math.max(0, Math.min(1, frac))));
        document.querySelector('.it-stage').setAttribute('data-phase', kind);
    }
    function paint(p, left) {
        $('itClock').textContent = fmt(left);
        $('itPhase').textContent = p.kind === 'prep' ? 'Get ready' : p.kind === 'work' ? 'Work' : 'Rest';
        $('itRound').textContent = p.round ? 'Round ' + p.round + ' of ' + cfg.rounds : cfg.rounds + ' rounds';
        var nxt = plan[idx + 1];
        $('itNext').textContent = nxt ? 'Next: ' + (nxt.kind === 'work' ? 'work ' + nxt.len + ' s' : 'rest ' + nxt.len + ' s') : 'Last one. Finish strong.';
        setRing(1 - left / p.len, p.kind);
        emit(p.kind, p.round, left);
    }
    function paintIdle() {
        $('itClock').textContent = fmt(cfg.work);
        $('itPhase').textContent = 'Ready';
        $('itRound').textContent = cfg.rounds + ' rounds · ' + fmt(total()) + ' total';
        $('itNext').textContent = cfg.work + ' s work' + (cfg.rest ? ', ' + cfg.rest + ' s rest' : ', no rest (every minute on the minute)') + '. A 10-second count-in first.';
        setRing(0, 'idle');
        emit('idle', 0, cfg.work);
    }
    function paintButtons() {
        var b = $('itStart');
        b.textContent = running ? 'Pause' : idx > 0 && idx < plan.length ? 'Resume' : 'Start';
        b.setAttribute('aria-pressed', running ? 'true' : 'false');
    }
    function paintInputs() {
        $('itWork').value = cfg.work; $('itRest').value = cfg.rest; $('itRounds').value = cfg.rounds;
        $('itSound').checked = !!cfg.sound; $('itVoice').checked = !!cfg.voice;
        document.querySelectorAll('[data-preset]').forEach(function (b) {
            var p = PRESETS[b.getAttribute('data-preset')];
            b.setAttribute('aria-pressed', p && p.work === cfg.work && p.rest === cfg.rest && p.rounds === cfg.rounds ? 'true' : 'false');
        });
    }

    // ---------------------------------------------------------------- wiring
    function init() {
        if (!$('itStart')) { return; }
        $('itRingFg').style.strokeDasharray = CIRC;
        build();
        remainingAtPause = plan[0].len;
        paintInputs();
        paintIdle();
        paintButtons();
        $('itStart').addEventListener('click', function () { if (running) { pause(); } else { start(); } });
        $('itReset').addEventListener('click', reset);
        document.querySelector('.it-presets').addEventListener('click', function (e) {
            var b = e.target.closest('[data-preset]');
            if (!b) { return; }
            var p = PRESETS[b.getAttribute('data-preset')];
            cfg.work = p.work; cfg.rest = p.rest; cfg.rounds = p.rounds;
            save(); paintInputs(); reset(); paintWorkout();
        });
        ['itWork', 'itRest', 'itRounds'].forEach(function (id) {
            $(id).addEventListener('change', function () {
                cfg.work = $('itWork').value; cfg.rest = $('itRest').value; cfg.rounds = $('itRounds').value;
                clamp(cfg); save(); paintInputs(); reset(); paintWorkout();
            });
        });
        var wk = $('itWorkout');
        if (wk) {
            wk.addEventListener('click', function (e) {
                var b = e.target.closest('[data-wmode], #itUseMine, #itUseFit');
                if (!b) { return; }
                if (b.hasAttribute('data-wmode')) { setStored('wMode', b.getAttribute('data-wmode')); }
                else if (b.id === 'itUseFit') { setStored('wPattern', 'fit'); }
                else { setStored('wPattern', cfg.work + '/' + (cfg.rest || 0)); if (stored().wMode === 'off') { setStored('wMode', 'auto'); } }
                paintWorkout();
            });
            paintWorkout();
        }
        $('itSound').addEventListener('change', function () { cfg.sound = $('itSound').checked; save(); });
        $('itVoice').addEventListener('change', function () { cfg.voice = $('itVoice').checked; save(); });
        document.addEventListener('keydown', function (e) {
            if (e.key !== ' ' || /INPUT|SELECT|TEXTAREA|BUTTON|SUMMARY|A/.test(e.target.tagName)) { return; }
            e.preventDefault();
            if (running) { pause(); } else { start(); }
        });
        document.addEventListener('visibilitychange', function () { if (running && document.visibilityState === 'visible') { lock(); } });
    }
    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', init); } else { init(); }
})();
