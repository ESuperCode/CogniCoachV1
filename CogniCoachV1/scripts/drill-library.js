// ==========================================================================
// Drill library pages (the sport guides' "Free ... drills" section and drills.html):
//   - focus filter chips on a sport page (All, Shooting, Ball handling, ...)
//   - search and sport chips on the hub page
//   - a link to #drill-<id> opens that drill and scrolls to it
// All content is in the HTML already (built by tools/build-drills.mjs); this only filters and opens.
// ==========================================================================
(function () {
    'use strict';
    function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

    // open the drill a link points at
    function openFromHash() {
        var id = decodeURIComponent((location.hash || '').slice(1));
        if (id.indexOf('drill-') !== 0) { return; }
        var d = document.getElementById(id);
        if (!d) { return; }
        d.open = true;
        d.hidden = false;
        var sec = d.closest('.hub-sport');
        if (sec) { sec.hidden = false; }
        setTimeout(function () {
            d.scrollIntoView({ block: 'start' });
            var s = d.querySelector('summary');
            if (s) { s.focus({ preventScroll: true }); }
        }, 50);
    }
    window.addEventListener('hashchange', openFromHash);

    // sport page: focus chips
    $$('.drill-library').forEach(function (sec) {
        var bar = sec.querySelector('.drill-filter');
        if (!bar) { return; }
        bar.hidden = false;
        bar.addEventListener('click', function (e) {
            var b = e.target.closest('[data-filter]');
            if (!b) { return; }
            var f = b.getAttribute('data-filter');
            $$('[data-filter]', bar).forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
            $$('.drill-card', sec).forEach(function (c) { c.hidden = !!f && c.getAttribute('data-focus') !== f; });
        });
    });

    // hub: search + sport chips. "no equipment" finds drills that need nothing.
    var input = document.getElementById('drillSearch');
    if (input) {
        var count = document.getElementById('drillCount'), sport = '';
        var apply = function () {
            var q = input.value.trim().toLowerCase();
            var noGear = q.indexOf('no equipment') >= 0;
            var words = q.replace('no equipment', '').split(/\s+/).filter(Boolean);
            var shown = 0;
            $$('.hub-sport').forEach(function (sec) {
                var okSport = !sport || sec.getAttribute('data-sport') === sport, any = 0;
                $$('li[data-text], .drill-card', sec).forEach(function (item) {
                    var text = (item.getAttribute('data-text') || item.textContent).toLowerCase();
                    var hit = okSport && words.every(function (w) { return text.indexOf(w) >= 0; }) &&
                        (!noGear || (item.getAttribute('data-gear') || '').toLowerCase() === 'none');
                    item.hidden = !hit;
                    if (hit) { any++; }
                });
                sec.hidden = !any;
                shown += any;
            });
            count.textContent = q || sport ? shown + ' drill' + (shown === 1 ? '' : 's') + ' found' : '';
        };
        input.addEventListener('input', apply);
        var chips = document.querySelector('.hub-chips');
        if (chips) {
            chips.addEventListener('click', function (e) {
                var b = e.target.closest('[data-sport-filter]');
                if (!b) { return; }
                sport = b.getAttribute('data-sport-filter');
                $$('[data-sport-filter]').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
                apply();
            });
        }
    }
    // drill page: "Read it to me" (the browser's own voice; hidden where there is none)
    var readBtn = document.querySelector('[data-read-drill]');
    // shown from the start (no jump when the page loads); removed where the browser has no voice
    if (readBtn && !(window.speechSynthesis && window.SpeechSynthesisUtterance)) { readBtn.remove(); readBtn = null; }
    if (readBtn && window.speechSynthesis && window.SpeechSynthesisUtterance) {
        readBtn.hidden = false;
        var synth = window.speechSynthesis;
        var stopRead = function () {
            synth.cancel();
            readBtn.setAttribute('aria-pressed', 'false');
            readBtn.textContent = 'Read it to me';
        };
        readBtn.addEventListener('click', function () {
            if (readBtn.getAttribute('aria-pressed') === 'true') { stopRead(); return; }
            var parts = [document.querySelector('h1').textContent + '.'];
            $$('.dp-steps li').forEach(function (li, i) { parts.push('Step ' + (i + 1) + '. ' + li.textContent); });
            var cues = $$('.dp-cues li').map(function (li) { return li.textContent; });
            if (cues.length) { parts.push('Coach cues: ' + cues.join('. ') + '.'); }
            synth.cancel();
            var u = new SpeechSynthesisUtterance(parts.join(' '));
            u.rate = 0.98;
            u.onend = stopRead;
            u.onerror = stopRead;
            readBtn.setAttribute('aria-pressed', 'true');
            readBtn.textContent = 'Stop reading';
            synth.speak(u);
        });
        window.addEventListener('pagehide', function () { synth.cancel(); });
    }
    // drill page: a countdown for the drill's length (start / pause / reset, beeps for the last 3 seconds and at the end,
    // the screen stays on while it runs). Announced to screen readers only when it starts, pauses and finishes.
    var tWrap = document.querySelector('[data-drill-timer]');
    if (tWrap) {
        var mins = Math.max(1, parseInt(tWrap.getAttribute('data-drill-timer'), 10) || 5);
        var go = tWrap.querySelector('.dp-timer-go'), clock = tWrap.querySelector('.dp-clock'), reset = tWrap.querySelector('.dp-timer-reset');
        var left = mins * 60, endAt = 0, tick = 0, lastBeep = -1, lock = null, ac = null;
        var live = document.createElement('span'); live.className = 'a11y-sr-only'; live.setAttribute('aria-live', 'polite'); tWrap.appendChild(live);
        var fmtT = function (x) { x = Math.max(0, Math.ceil(x)); return Math.floor(x / 60) + ':' + String(x % 60).padStart(2, '0'); };
        var beep = function (hz, ms) {
            try {
                ac = ac || new (window.AudioContext || window.webkitAudioContext)();
                var o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = hz; o.connect(g); g.connect(ac.destination);
                g.gain.setValueAtTime(0.18, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + ms / 1000);
                o.start(); o.stop(ac.currentTime + ms / 1000);
            } catch (e) {}
        };
        var keepAwake = function (on) {
            try {
                if (on && navigator.wakeLock && !lock) { navigator.wakeLock.request('screen').then(function (l) { lock = l; }).catch(function () {}); }
                if (!on && lock) { lock.release(); lock = null; }
            } catch (e) {}
        };
        var paint = function () { clock.textContent = fmtT(left); };
        var stop = function () { clearInterval(tick); tick = 0; keepAwake(false); };
        var finish = function () {
            stop(); left = 0; paint(); beep(660, 700);
            go.textContent = 'Done! Start again'; live.textContent = 'Time is up. Nice work.';
            try { if (navigator.vibrate) { navigator.vibrate([200, 100, 200]); } } catch (e) {}
        };
        var step = function () {
            left = (endAt - Date.now()) / 1000;
            var whole = Math.ceil(left);
            if (whole <= 3 && whole > 0 && whole !== lastBeep) { lastBeep = whole; beep(880, 150); }
            if (left <= 0) { finish(); } else { paint(); }
        };
        tWrap.hidden = false;
        go.addEventListener('click', function () {
            if (tick) {   // pause
                stop(); left = (endAt - Date.now()) / 1000; paint();
                go.textContent = 'Resume'; live.textContent = 'Paused at ' + fmtT(left) + '.'; return;
            }
            if (left <= 0) { left = mins * 60; }
            endAt = Date.now() + left * 1000; lastBeep = -1;
            clock.hidden = false; reset.hidden = false; paint(); beep(660, 120);
            tick = setInterval(step, 250); keepAwake(true);
            go.textContent = 'Pause'; live.textContent = 'Timer started: ' + fmtT(left) + '.';
        });
        reset.addEventListener('click', function () {
            stop(); left = mins * 60; paint(); clock.hidden = true; reset.hidden = true;
            go.textContent = 'Start ' + mins + '-minute timer'; live.textContent = 'Timer reset.'; go.focus();
        });
        document.addEventListener('visibilitychange', function () { if (!document.hidden && tick) { keepAwake(true); } });
    }
    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', openFromHash); } else { openFromHash(); }
})();
