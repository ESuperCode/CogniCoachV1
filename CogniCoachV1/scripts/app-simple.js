// ==========================================================================
// Simpler app page (index.html):
//   - "How long?" as one-tap chips (20/30/45/60/90, Other opens the slider)
//   - "What do you want to work on?": one-tap chips (coach's pick + the sport's main areas), type or say your own
//   - where folded into a one-line summary with an Edit toggle
//   - the muscle list on the drill card folded behind an Edit toggle
// The real fields (#workoutLength, #location, #focus, the muscle checkboxes) stay in the page,
// so script.js, profile.js and the tour read and fill them exactly as before.
// ==========================================================================
(function () {
    'use strict';
    function $(id) { return document.getElementById(id); }

    // ------------------------------------------------------------------ length chips
    function paintLength() {
        var slider = $('workoutLength'), chips = $('qsLengthChips'), custom = $('qsCustomLength');
        if (!slider || !chips) { return; }
        var v = String(slider.value), matched = false;
        chips.querySelectorAll('[data-len]').forEach(function (b) {
            if (b.dataset.len === 'custom') { return; }
            var on = b.dataset.len === v;
            if (on) { matched = true; }
            b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        var other = chips.querySelector('[data-len="custom"]');
        var open = !custom.hidden;
        if (!matched) { custom.hidden = false; open = true; }
        other.setAttribute('aria-pressed', !matched ? 'true' : 'false');
        other.setAttribute('aria-expanded', open ? 'true' : 'false');
        other.textContent = matched ? 'Other' : 'Other: ' + v + ' min';
    }
    function wireLength() {
        var slider = $('workoutLength'), chips = $('qsLengthChips'), custom = $('qsCustomLength');
        if (!slider || !chips) { return; }
        chips.addEventListener('click', function (e) {
            var b = e.target.closest('[data-len]');
            if (!b) { return; }
            if (b.dataset.len === 'custom') {
                custom.hidden = !custom.hidden;
                paintLength();
                if (!custom.hidden) { slider.focus(); }
                return;
            }
            slider.value = b.dataset.len;
            slider.dispatchEvent(new Event('input', { bubbles: true }));   // updates the label and marks it edited
            custom.hidden = true;
            paintLength();
        });
        slider.addEventListener('input', paintLength);
        slider.addEventListener('change', paintLength);
    }

    // ------------------------------------------------------------------ where / what summary
    function paintDetails() {
        var out = $('qsDetailsSummary');
        if (!out) { return; }
        var loc = ($('location') || {}).value || '', focus = ($('focus') || {}).value || '';
        loc = loc.trim(); focus = focus.trim();
        var where = loc && !/^any(where)?$/i.test(loc) ? loc : 'Anywhere';
        out.innerHTML = '';
        [['Where', where]].forEach(function (pair, i) {
            if (i) { out.appendChild(document.createTextNode(' · ')); }
            var s = document.createElement('span');
            s.className = 'qs-sum-k';
            s.textContent = pair[0] + ': ';
            var b = document.createElement('b');
            b.textContent = pair[1];
            out.appendChild(s);
            out.appendChild(b);
        });
    }
    function wireDetails() {
        var btn = $('qsDetailsBtn'), panel = $('qsDetailsPanel');
        if (!btn || !panel) { return; }
        btn.addEventListener('click', function () {
            var open = panel.hidden;
            panel.hidden = !open;
            btn.setAttribute('aria-expanded', open ? 'true' : 'false');
            btn.textContent = open ? 'Done' : 'Edit';
            if (open) { var loc = $('location'); if (loc) { loc.focus(); } }
            paintDetails();
        });
        var l = $('location');
        if (l) { l.addEventListener('input', paintDetails); }
    }

    // ------------------------------------------------------------------ what to work on
    // One tap: the coach's pick (today's plan) or one of the sport's main areas; or type / say your own.
    // Everything writes the real #focus field, which the drill request reads.
    function sportNow() {
        try { return window.__quickStartSportOverride || (typeof loadProfile === 'function' && loadProfile().defaultSport) || ''; } catch (e) { return ''; }
    }
    function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function same(a, b) { return String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase(); }
    function paintFocus() {
        var host = $('qsFocusChips'), f = $('focus');
        if (!host || !f) { return; }
        var sport = sportNow(), CP = window.CogniCoachProfile;
        var plan = null, areas = [];
        try { plan = CP && sport ? CP.planToday(sport) : null; areas = CP ? CP.areas(sport) : []; } catch (e) {}
        var chips = [];
        if (plan) { chips.push({ v: plan.focus, label: 'Coach’s pick: ' + plan.focus, pick: true }); }
        areas.forEach(function (a) { if (!plan || !same(a, plan.focus)) { chips.push({ v: a, label: a }); } });
        chips.push({ v: '', label: 'All-round' });
        var cur = f.value.trim();
        var key = sport + '|' + chips.map(function (c) { return c.v; }).join('|');
        if (host._key !== key) {
            host._key = key;
            host.innerHTML = chips.map(function (c) {
                return '<button type="button" class="adapt-chip' + (c.pick ? ' qs-pick' : '') + '" data-focus="' + esc(c.v) + '" aria-pressed="false">' + esc(c.label) + '</button>';
            }).join('');
        }
        host.querySelectorAll('[data-focus]').forEach(function (b) {
            var v = b.getAttribute('data-focus');
            b.setAttribute('aria-pressed', (v ? same(v, cur) : (!cur || /^general$/i.test(cur))) ? 'true' : 'false');
        });
    }
    function setFocus(v) {
        var f = $('focus');
        f.value = v;
        f.dispatchEvent(new Event('input', { bubbles: true }));
        paintFocus();
    }
    function wireFocus() {
        var host = $('qsFocusChips'), f = $('focus');
        if (!host || !f) { return; }
        host.addEventListener('click', function (e) {
            var b = e.target.closest('[data-focus]');
            if (b) { setFocus(b.getAttribute('data-focus')); }
        });
        f.addEventListener('input', paintFocus);
        // the sport or the plan changed: new chips
        document.addEventListener('click', function (e) {
            if (e.target.closest && e.target.closest('[data-sport-pick], #sportSwitcherUse, [data-plan-use]')) { setTimeout(paintFocus, 80); }
        });
        document.addEventListener('cognicoach:coach', function () { setTimeout(paintFocus, 0); });
        wireVoice(f);
    }
    // Say it: the browser's own speech recognition (free, nothing to install); hidden where there is none.
    function wireVoice(f) {
        var btn = $('qsFocusMic'), status = $('qsFocusStatus');
        var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!btn || !SR) { return; }
        btn.hidden = false;
        var rec = null;
        function stop(msg) {
            btn.setAttribute('aria-pressed', 'false');
            btn.classList.remove('on');
            if (status) { status.textContent = msg || ''; }
            rec = null;
        }
        btn.addEventListener('click', function () {
            if (rec) { try { rec.stop(); } catch (e) {} return; }
            rec = new SR();
            rec.lang = document.documentElement.lang || 'en-US';
            rec.interimResults = false;
            rec.maxAlternatives = 1;
            var heard = '';
            rec.onresult = function (ev) { heard = (ev.results[0] && ev.results[0][0] && ev.results[0][0].transcript) || ''; };
            rec.onerror = function (ev) {
                stop(ev.error === 'not-allowed' || ev.error === 'service-not-allowed' ? 'Microphone blocked. Allow it in your browser, or type instead.' :
                    ev.error === 'no-speech' ? 'I did not hear anything. Tap the mic and try again.' : 'Voice did not work this time. Type it instead.');
            };
            rec.onend = function () {
                if (!rec) { return; }
                heard = heard.replace(/[.!?]+$/, '').trim().slice(0, 80);
                if (heard) { setFocus(heard.charAt(0).toUpperCase() + heard.slice(1)); stop('Got it: ' + heard + '.'); } else { stop(status && status.textContent ? status.textContent : ''); }
            };
            try {
                rec.start();
                btn.setAttribute('aria-pressed', 'true');
                btn.classList.add('on');
                if (status) { status.textContent = 'Listening… say what you want to work on.'; }
            } catch (e) { stop('Voice did not work this time. Type it instead.'); }
        });
    }

    // ------------------------------------------------------------------ muscle list toggle
    function wireMuscles() {
        var btn = $('muscleEditBtn'), list = $('muscleList');
        if (!btn || !list) { return; }
        btn.addEventListener('click', function () {
            var open = list.hidden;
            list.hidden = !open;
            btn.setAttribute('aria-expanded', open ? 'true' : 'false');
            btn.textContent = open ? 'Done' : 'Edit';
        });
    }

    // profile.js / script.js fill the fields without firing events: repaint after they do.
    function wrap(name) {
        var orig = window[name];
        if (typeof orig !== 'function' || orig.__simple) { return; }
        var w = function () { var r = orig.apply(this, arguments); paintLength(); paintDetails(); paintFocus(); return r; };
        w.__simple = true;
        window[name] = w;
    }

    function init() {
        if (!$('quickStartCard')) { return; }
        wireLength();
        wireDetails();
        wireMuscles();
        wireFocus();
        ['updateSliderValue', 'prefillQuickStartFields', 'refreshQuickStartUI', 'returnToSetup'].forEach(wrap);
        paintLength();
        paintDetails();
        paintFocus();
        setTimeout(function () { paintLength(); paintDetails(); paintFocus(); }, 400);   // after saved-state restore
        window.addEventListener('load', function () {
            paintFocus();
            // everything is filled in: the space kept for it while loading is no longer needed
            setTimeout(function () { document.documentElement.classList.add('cc-ready'); }, 60);
        });
    }
    window.CogniAppSimple = { repaint: function () { paintLength(); paintDetails(); paintFocus(); } };
    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', init); } else { init(); }

    // "Change today's workout" (index.html #qsAdjust): one line saying what the workout is now
    function paintAdjust() {
        var el = $('qsAdjustSummary'), f = $('focus'), l = $('workoutLength'), loc = $('location');
        if (!el || !f || !l) { return; }
        var where = loc && loc.value.trim();
        el.textContent = (f.value.trim() || 'All-round') + ' \u00b7 ' + l.value + ' min' + (where ? ' \u00b7 ' + where : '');
    }
    ['input', 'change', 'click'].forEach(function (t) { document.addEventListener(t, function () { setTimeout(paintAdjust, 0); }, true); });
    document.addEventListener('DOMContentLoaded', function () { paintAdjust(); setTimeout(paintAdjust, 400); });
    window.addEventListener('load', paintAdjust);
})();
