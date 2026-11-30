// ==========================================================================
// The session never stops for a lost connection: if the AI drill service cannot be reached (no
// signal at the field, the service is busy, the bot check fails), getDrill() in script.js asks this
// file for a drill from CogniCoach's own drill library (data/drills.json, built by
// tools/build-drills.mjs) that fits the sport, the part of the session and the focus.
//   - the library is fetched once when a session starts and kept on the device, so it also works
//     when the connection drops halfway through
//   - no drill repeats within a session; other sports fall back to the "any sport" drills
//   - the drill card says it came from the library
// ==========================================================================
(function () {
    'use strict';
    if (window.CogniDrillFallback) { return; }
    var KEY = 'cognicoach-drill-library';
    var lib = null, loading = null, used = {};
    var lastWarmup = '';
    try { lastWarmup = localStorage.getItem(KEY + '-last-warmup') || ''; } catch (e) {}

    function stored() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }
    function load() {
        if (lib) { return Promise.resolve(lib); }
        if (loading) { return loading; }
        var src = new URL('data/drills.json', document.baseURI).href;
        loading = fetch(src, { cache: 'no-cache' }).then(function (r) { if (!r.ok) { throw new Error('library ' + r.status); } return r.json(); })
            .then(function (d) {
                lib = d;
                try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {}
                return d;
            })
            .catch(function () { lib = stored(); loading = null; if (!lib) { throw new Error('drill library unavailable'); } return lib; });
        return loading;
    }
    var SPORT_ALIASES = { 'american football': 'football', 'gridiron': 'football', 'football (american)': 'football', 'swim': 'swimming',
        'ice hockey': 'hockey', 'track': 'running', 'track and field': 'running', 'cross country': 'running', 'sprinting': 'running', 'athletics': 'running',
        'fastpitch': 'softball', 'fastpitch softball': 'softball', 'lax': 'lacrosse', 'pickle ball': 'pickleball', 'pickleball doubles': 'pickleball', 'badmington': 'badminton', 'shuttlecock': 'badminton' };
    function sportKey(sport) {
        var s = String(sport || '').trim().toLowerCase();
        s = SPORT_ALIASES[s] || s;
        return lib && lib.sports[s] ? s : 'general';
    }
    function phaseOf(section) {
        var s = String(section || '').toLowerCase();
        return /warm/.test(s) ? 'warmup' : /cool|recover|stretch/.test(s) ? 'cooldown' : 'main';
    }
    function words(t) { return String(t || '').toLowerCase().split(/[^a-z]+/).filter(function (w) { return w.length > 3; }); }

    function pick(request, opts) {
        request = request || {};
        opts = opts || {};
        return load().then(function () {
            var key = sportKey(request.sport), phase = phaseOf(request.section);
            var focus = String(request.focus || '').split(' || ')[0];
            var want = words(focus);
            var pools = [lib.sports[key].drills, lib.sports.general.drills];
            var best = null, bestScore = -1e9;
            pools.forEach(function (pool, pi) {
                pool.forEach(function (d) {
                    if (d.phase !== phase) { return; }
                    var text = (d.name + ' ' + d.focus).toLowerCase();
                    var score = -pi * 10 - (used[d.id] ? 100 : 0) + Math.random() * 0.5;
                    if (opts.instant && d.id === lastWarmup) { score -= 4; }   // a different warm-up from last time
                    want.forEach(function (w) { if (text.indexOf(w.slice(0, 5)) >= 0) { score += 3; } });
                    if (score > bestScore) { bestScore = score; best = d; }
                });
            });
            if (!best) { return null; }
            used[best.id] = true;
            if (opts.instant) { lastWarmup = best.id; try { localStorage.setItem(KEY + '-last-warmup', best.id); } catch (e) {} }
            return {
                name: best.name,
                description: best.steps.join(' '),
                focus: best.focus,
                cues: best.cues.slice(0, 3),
                easier: best.easier,
                harder: best.harder,
                'targeted muscles': best.muscles.slice(),
                fromLibrary: !opts.instant
            };
        });
    }

    // fetch the library early (it is small and cached), so the first warm-up can start instantly
    if (document.getElementById('quickStartCard')) {
        var early = function () { load().catch(function () {}); };
        if ('requestIdleCallback' in window) { window.addEventListener('load', function () { requestIdleCallback(early, { timeout: 4000 }); }); }
        else { window.addEventListener('load', function () { setTimeout(early, 1500); }); }
    }
    // and again when a session starts, while the connection is still there
    document.addEventListener('cognicoach:drill-loading', function () { load().catch(function () {}); });
    document.addEventListener('cognicoach:session-end', function () { used = {}; });

    // say where the drill came from
    document.addEventListener('cognicoach:drill-rendered', function (e) {
        var d = e.detail && e.detail.drill, focusEl = document.getElementById('drillFocus');
        var note = document.getElementById('drillSourceNote');
        if (d && d.instantWarmup) {
            if (!note && focusEl) { note = document.createElement('p'); note.id = 'drillSourceNote'; focusEl.insertAdjacentElement('afterend', note); }
            if (note) { note.className = 'drill-source drill-source-instant'; note.textContent = 'Your warm-up routine, ready straight away. Your coach is writing the rest of your session while you warm up.'; }
            return;
        }
        if (!d || !d.fromLibrary) { if (note) { note.remove(); } return; }
        if (note) { note.className = 'drill-source'; }
        if (!note && focusEl) {
            note = document.createElement('p');
            note.id = 'drillSourceNote';
            note.className = 'drill-source';
            focusEl.insertAdjacentElement('afterend', note);
        }
        if (note) { note.textContent = 'From the CogniCoach drill library: the AI coach could not be reached, so your session carries on with a proven drill.'; }
    });

    window.CogniDrillFallback = { pick: pick, load: load };
})();
