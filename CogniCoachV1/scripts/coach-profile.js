// ==========================================================================
// Your coach: what CogniCoach knows about the athlete, so it coaches the person, not just the sport.
//   - "About you": the athlete's own words (position, level, goals, injuries), up to 400 characters
//   - what the coach has learned from training: drill ratings, readiness check-ins, how often
//     sessions are finished, how hard drills end up, recent focus areas. Worked out here in the
//     browser from saved history (no extra AI calls), shown to the athlete, and each item can be
//     forgotten. Learning can be switched off.
//   - context(sport): a short text added to drill requests and Competition Mode (notes + chat)
//     through fields the live backend already accepts (the request's focus / message), with
//     strip() so callers can retry without it if the backend ever rejects the longer text.
// Stored in localStorage 'cognicoach-coach' (synced by account.js as "coach").
// ==========================================================================
(function () {
    'use strict';
    if (window.CogniCoachProfile) { return; }
    var KEY = 'cognicoach-coach';
    var MAX_ABOUT = 400, MAX_CTX = 590, MARK = ' || About the athlete: ';

    function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function ic(n, s) { return window.CogniIcons ? window.CogniIcons.svg(n, { size: s || 18 }) : ''; }
    function load() {
        var c;
        try { c = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { c = {}; }
        c.about = typeof c.about === 'string' ? c.about : '';
        c.learn = c.learn !== false;
        c.forget = Array.isArray(c.forget) ? c.forget : [];
        c.drills = Array.isArray(c.drills) ? c.drills : [];
        c.seen = Array.isArray(c.seen) ? c.seen : [];
        c.efforts = Array.isArray(c.efforts) ? c.efforts : [];   // [{ at: session date, sport, rpe 1-10 }]
        c.notes = Array.isArray(c.notes) ? c.notes : [];         // [{ t, sport, text }] the athlete's own post-session notes
        c.form = Array.isArray(c.form) ? c.form : [];           // [{ t, sport, drill, pattern, view, score, reps, faults: [rule ids] }] camera form checks
        return c;
    }
    function save(c) {
        c.updatedAt = Date.now();
        try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) {}
        document.dispatchEvent(new CustomEvent('cognicoach:coach'));
    }
    // oldest first, whatever order a sync, merge or import left it in
    function history() {
        try {
            var h = JSON.parse(localStorage.getItem('cognicoach-history') || '[]');
            if (!Array.isArray(h)) { return []; }
            return h.filter(function (r) { return r && r.date; }).map(function (r, i) { return [new Date(r.date).getTime() || 0, i, r]; })
                .sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (x) { return x[2]; });
        } catch (e) { return []; }
    }
    function same(a, b) { return String(a || '').toLowerCase() === String(b || '').toLowerCase(); }
    // ------------------------------------------------------------------ learning
    // Each insight: { id, sport ('' = every sport), text (shown to the athlete), ctx (sent to the AI, optional) }
    // Everything else saved on the platform that a coach should know: the training program, test
    // results, the next game (Your week) and the Competition Mode focus notes. These come first, so
    // they are the last to be cut when the context gets long.
    function platform(c) {
        var out = [], DAY = 864e5;
        try {
            var P = window.CogniPrograms && window.CogniPrograms.progress ? window.CogniPrograms.progress() : null;
            if (P && !P.finished && P.next) {
                out.push({ id: 'program:' + P.id, sport: P.sport || '', text: 'You are on the ' + P.name + ': week ' + P.next.week + ' of ' + P.weeks + ', next session ' + P.next.title + '.',
                    ctx: 'following the ' + P.name + ' (week ' + P.next.week + ' of ' + P.weeks + ', next: ' + P.next.title + ': ' + P.next.work.slice(0, 2).join(', ') + '), support it' });
            }
        } catch (e) {}
        try {
            var g = c.week && /^\d{4}-\d\d-\d\d$/.test(c.week.game || '') ? c.week.game.split('-') : null;
            if (g) {
                var gd = new Date(+g[0], +g[1] - 1, +g[2]).getTime(), t0 = new Date(); t0.setHours(0, 0, 0, 0);
                var inDays = Math.round((gd - t0.getTime()) / DAY);
                if (inDays >= 0 && inDays <= 14) {
                    out.push({ id: 'game:' + c.week.game, sport: '', text: inDays === 0 ? 'You have a game today.' : 'Your next game is in ' + inDays + ' day' + (inDays === 1 ? '' : 's') + '.',
                        ctx: inDays === 0 ? 'has a game today, keep it light and sharp' : 'has a game in ' + inDays + ' day' + (inDays === 1 ? '' : 's') + (inDays <= 2 ? ', keep the load low' : '') });
                }
            }
        } catch (e) {}
        try {
            var T = window.CogniTests, ts = JSON.parse(localStorage.getItem('cognicoach-tests') || '{}') || {};
            if (T && Array.isArray(ts.entries) && ts.entries.length) {
                var seen = [];
                ts.entries.slice().sort(function (x, y) { return new Date(y.at) - new Date(x.at); }).forEach(function (x) { if (seen.indexOf(x.test) < 0) { seen.push(x.test); } });
                seen.slice(0, 3).forEach(function (id) {
                    var sm = T.summary(id);
                    if (!sm) { return; }
                    var ch = sm.list.length > 1 && sm.delta ? ' (' + sm.deltaText + ' since ' + sm.firstText + ')' : '';
                    out.push({ id: 'test:' + id, sport: '', text: 'Your ' + sm.test.name.toLowerCase() + ': ' + sm.text + ch + '.', ctx: sm.test.name.toLowerCase() + ' ' + sm.text + ch });
                });
            }
        } catch (e) {}
        // how they like the interval timer in workouts (timer.html, scripts/workout-intervals.js)
        try {
            var iv = JSON.parse(localStorage.getItem('cognicoach-interval-timer') || '{}') || {};
            if (iv.wMode === 'all') { out.push({ id: 'intervals', sport: '', text: 'You like every drill as work and rest intervals' + (iv.wPattern && iv.wPattern !== 'fit' ? ' (' + iv.wPattern + ')' : '') + '.', ctx: 'likes interval-style drills' + (iv.wPattern && iv.wPattern !== 'fit' ? ' (' + iv.wPattern + ' s work/rest)' : '') }); }
        } catch (e) {}
        // what the athlete asked the coach lately (scripts/ask-coach.js)
        var asks = (Array.isArray(c.asks) ? c.asks : []).filter(function (a) { return a && a.q && Date.now() - a.t < 30 * DAY; }).slice(-3);
        if (asks.length) {
            out.push({ id: 'asks', sport: '', text: 'You recently asked: ' + asks.map(function (a) { return '\u201c' + a.q + '\u201d'; }).join(', '),
                ctx: 'recently asked the coach: ' + asks.map(function (a) { return a.q.slice(0, 80); }).join('; ') });
        }
        try {
            var cn = JSON.parse(localStorage.getItem('cognicoach-competition-notes') || '{}') || {};
            Object.keys(cn).forEach(function (sp) {
                var n = cn[sp] && Array.isArray(cn[sp].notes) ? cn[sp].notes.slice(0, 2) : [];
                if (n.length) { out.push({ id: 'compnotes:' + sp, sport: sp, text: 'Game day focus for ' + sp + ': ' + n.join('; '), ctx: 'competition focus: ' + n.join('; ').slice(0, 160) }); }
            });
        } catch (e) {}
        return out;
    }

    function insights(c) {
        c = c || load();
        if (!c.learn) { return []; }
        var out = platform(c), h = history();
        var sports = {};
        h.forEach(function (r) { if (r.sport) { sports[r.sport] = (sports[r.sport] || 0) + 1; } });

        Object.keys(sports).forEach(function (sport) {
            var rs = h.filter(function (r) { return same(r.sport, sport); });
            var last = rs.slice(-8);
            // drill ratings, by part of the session and by drill focus
            var ratings = c.drills.filter(function (d) { return same(d.sport, sport); }).slice(-30);
            var groups = {};
            ratings.forEach(function (d) {
                [['part', d.section], ['focus', d.focus]].forEach(function (g) {
                    if (!g[1] || /^general$/i.test(g[1])) { return; }
                    var k = g[0] + ':' + g[1].toLowerCase();
                    groups[k] = groups[k] || { kind: g[0], name: g[1], easy: 0, hard: 0, right: 0 };
                    groups[k][d.fb] = (groups[k][d.fb] || 0) + 1;
                });
            });
            Object.keys(groups).forEach(function (k) {
                var g = groups[k], n = g.easy + g.hard + g.right, what = g.name.toLowerCase() + ' drills';
                if (n < 3) { return; }
                if (g.easy - g.hard >= 2 && g.easy >= n / 2) { out.push({ id: 'easy:' + k + ':' + sport, sport: sport, text: 'You find ' + sport + ' ' + what + ' too easy, so those get harder.', ctx: 'finds ' + what + ' too easy, make them harder' }); }
                else if (g.hard - g.easy >= 2 && g.hard >= n / 2) { out.push({ id: 'hard:' + k + ':' + sport, sport: sport, text: 'You find ' + sport + ' ' + what + ' too hard, so those get easier.', ctx: 'finds ' + what + ' too hard, make them easier' }); }
            });
            // how hard sessions end up after ratings and check-ins
            var ints = last.map(function (r) { return r.intensity; }).filter(function (v) { return typeof v === 'number'; });
            if (ints.length >= 3) {
                var avg = ints.reduce(function (a, b) { return a + b; }, 0) / ints.length;
                if (avg >= 0.9) { out.push({ id: 'harder:' + sport, sport: sport, text: 'In ' + sport + ' you handle harder drills than standard for your level.', ctx: 'handles harder drills than standard for their level' }); }
                else if (avg <= -0.9) { out.push({ id: 'easier:' + sport, sport: sport, text: 'In ' + sport + ' easier drills than standard suit you best right now.', ctx: 'does best with easier drills than standard for their level' }); }
            }
            // recent focus areas
            var foc = {};
            rs.slice(-6).forEach(function (r) { var f = String(r.focus || '').trim(); if (f && !/^general$/i.test(f)) { foc[f] = (foc[f] || 0) + 1; } });
            var top = Object.keys(foc).sort(function (a, b) { return foc[b] - foc[a]; }).slice(0, 2);
            if (top.length && rs.length >= 2) { out.push({ id: 'focus:' + sport, sport: sport, text: 'Lately you have been working on ' + top.join(' and ') + ' in ' + sport + '.', ctx: 'recently working on ' + top.join(' and ') }); }
            // usual session length
            if (rs.length >= 3) {
                var mins = Math.round(rs.slice(-6).reduce(function (a, r) { return a + (Number(r.plannedLength || r.workoutLength) || 0); }, 0) / Math.min(6, rs.length) / 5) * 5;
                if (mins) { out.push({ id: 'len:' + sport, sport: sport, text: 'You usually train ' + sport + ' for about ' + mins + ' minutes.' }); }
            }
        });

        // how hard the last sessions felt (post-session check-in)
        var DAY = 864e5, recentE = c.efforts.filter(function (e) { return Date.now() - new Date(e.at).getTime() < 14 * DAY; }).slice(-3);
        if (recentE.length >= 2) {
            var avgE = Math.round(recentE.reduce(function (a, e) { return a + e.rpe; }, 0) / recentE.length * 10) / 10;
            if (avgE >= 8) { out.push({ id: 'effort:high', sport: '', text: 'Your last sessions felt very hard (' + avgE + '/10 effort).', ctx: 'last sessions felt very hard (' + avgE + '/10 effort), keep the load moderate' }); }
            else if (avgE <= 4) { out.push({ id: 'effort:low', sport: '', text: 'Your last sessions felt easy (' + avgE + '/10 effort), so you are ready to push.', ctx: 'last sessions felt easy (' + avgE + '/10 effort), can push harder' }); }
        }
        // what the athlete told the coach after recent sessions (three weeks)
        c.notes.filter(function (n) { return Date.now() - n.t < 21 * DAY; }).slice(-2).forEach(function (n) {
            out.push({ id: 'note:' + n.t, sport: n.sport || '', text: 'You said after a ' + (n.sport || '') + ' session: \u201c' + n.text + '\u201d', ctx: 'said after a recent session: "' + n.text + '"' });
        });
        out = out.filter(function (i) {
            var m = /^(easy|hard):part:/.exec(i.id);
            return !m || !out.some(function (o) { return o.sport === i.sport && o.id.indexOf(m[1] + ':focus:') === 0; });
        });
        // camera form checks: a fault seen in 2 or more of the last checks of the same movement
        var FORM_WHAT = { shallow: 'not squatting to depth', knees_in: 'knees caving inward', chest_drop: 'chest dropping forward', uneven: 'shifting weight to one side',
            rushed: 'rushing the way down', lunge_shallow: 'shallow lunges', lean: 'leaning forward in lunges', knee_dominant: 'bending the knees instead of hinging',
            hinge_short: 'a small hip hinge', pushup_shallow: 'not lowering far enough', hips_sag: 'hips sagging', hips_pike: 'hips piking up',
            stiff_landing: 'landing with stiff knees', no_lockout: 'not reaching full extension overhead', arch: 'arching the back overhead',
            wallsit_high: 'holding wall sits too high', small_reps: 'reps shrinking' };
        var PAT = { squat: 'squats', lunge: 'lunges', hinge: 'hip hinges', jump: 'jumps', pushup: 'push-ups', overhead: 'overhead work', plank: 'planks', wallsit: 'wall sits', general: 'drills' };
        var since = Date.now() - 45 * 864e5, byPat = {};
        c.form.filter(function (f) { return f.t > since; }).forEach(function (f) { var k = (f.sport || '') + '|' + f.pattern; (byPat[k] = byPat[k] || []).push(f); });
        Object.keys(byPat).forEach(function (k) {
            var checks = byPat[k].slice(-4), sport = k.split('|')[0], pat = k.split('|')[1], counts = {};
            checks.forEach(function (f) { (f.faults || []).forEach(function (id) { counts[id] = (counts[id] || 0) + 1; }); });
            Object.keys(counts).filter(function (id) { return counts[id] >= 2 && FORM_WHAT[id]; }).slice(0, 2).forEach(function (id) {
                out.push({ id: 'form:' + pat + ':' + id, sport: sport,
                    text: 'Form check: ' + FORM_WHAT[id] + ' on ' + (PAT[pat] || 'drills') + ' (' + counts[id] + ' of your last ' + checks.length + ' checks).',
                    ctx: 'camera form check shows ' + FORM_WHAT[id] + ' on ' + (PAT[pat] || 'drills') + ', build in work and cues to fix it' });
            });
        });
        // across sports: energy and finishing
        var ready = h.slice(-8).map(function (r) { return r.readiness; }).filter(Boolean);
        if (ready.length >= 4) {
            var low = ready.filter(function (v) { return v === 'low'; }).length, high = ready.filter(function (v) { return v === 'high'; }).length;
            if (low >= ready.length / 2) { out.push({ id: 'energy:low', sport: '', text: 'You often start sessions low on energy.', ctx: 'often starts low on energy, favour quality over volume' }); }
            else if (high >= ready.length / 2) { out.push({ id: 'energy:high', sport: '', text: 'You usually come in fired up.', ctx: 'usually fired up, welcomes intense work' }); }
        }
        var lastS = h.slice(-6);
        if (lastS.length >= 4) {
            var done = lastS.filter(function (r) { return r.completed; }).length / lastS.length;
            if (done < 0.5) { out.push({ id: 'finish:low', sport: '', text: 'You often stop before the end, so key work comes earlier.', ctx: 'often ends sessions early, put the most important work first' }); }
            else if (done >= 0.9) { out.push({ id: 'finish:high', sport: '', text: 'You finish almost every session you start.' }); }
        }
        return out.filter(function (i) { return c.forget.indexOf(i.id) < 0; });
    }

    // Short text for the AI: the athlete's own words, then what the coach learned for this sport.
    function context(sport) {
        var c = load();
        var about = c.about.trim().replace(/\s+/g, ' ').slice(0, MAX_ABOUT);
        var notes = insights(c).filter(function (i) { return i.ctx && (!i.sport || same(i.sport, sport)); }).map(function (i) { return i.ctx; });
        var text = about;
        if (notes.length) {
            var rest = 'Coach notes: ' + notes.join('; ') + '.';
            while (notes.length && (text + ' ' + rest).length > MAX_CTX) { notes.pop(); rest = notes.length ? 'Coach notes: ' + notes.join('; ') + '.' : ''; }
            if (rest) { text = (text ? text + ' ' : '') + rest; }
        }
        return text.slice(0, MAX_CTX).trim();
    }
    var refused = false;   // the backend refused the longer request once: plain requests for this visit
    function apply(req, sport) {
        if (refused) { return req; }
        var ctx = context(sport || (req && req.sport));
        if (!ctx || !req) { return req; }
        var copy = {};
        Object.keys(req).forEach(function (k) { copy[k] = req[k]; });
        copy.focus = (req.focus || 'General') + MARK + ctx;
        return copy;
    }
    function strip(req) {
        refused = true;
        if (!req || typeof req.focus !== 'string' || req.focus.indexOf(MARK) < 0) { return null; }
        var copy = {};
        Object.keys(req).forEach(function (k) { copy[k] = req[k]; });
        copy.focus = req.focus.slice(0, req.focus.indexOf(MARK));
        return copy;
    }
    function forChat(message, sport) {
        var ctx = refused ? '' : context(sport);
        return ctx ? '(About me: ' + ctx + ')\n\n' + message : message;
    }

    // ------------------------------------------------------------------ learning inputs
    document.addEventListener('cognicoach:feedback', function (e) {
        var c = load();
        if (!c.learn) { return; }
        try {
            var s = appState.session, d = s.drills[s.currentDrillIndex], fb = e.detail && e.detail.feedback;
            var at = s.startedAt || 0, idx = s.currentDrillIndex;
            c.drills = c.drills.filter(function (x) { return !(x.at === at && x.i === idx); });   // re-rating replaces
            if (fb) {
                c.drills.push({ at: at, i: idx, sport: appState.setup.sport || '', section: d.sectionName || '',
                    focus: (d.generatedDrill && d.generatedDrill.focus) || '', fb: fb, t: Date.now() });
            }
            c.drills = c.drills.slice(-80);
            save(c);
        } catch (err) {}
    });

    // A camera form check finished (scripts/form-check.js): keep the fault names, not any video.
    function recordForm(entry) {
        var c = load();
        if (!c.learn || !entry || !entry.pattern) { return; }
        c.form.push({ t: Date.now(), sport: String(entry.sport || ''), drill: String(entry.drill || '').slice(0, 80), pattern: String(entry.pattern),
            view: entry.view || '', score: typeof entry.score === 'number' ? entry.score : null, reps: entry.reps || 0, hold: entry.hold || 0,
            faults: Array.isArray(entry.faults) ? entry.faults.slice(0, 6).map(String) : [] });
        c.form = c.form.slice(-40);
        save(c);
    }

    // New things learned since last time (for the session recap).
    function takeNew() {
        var c = load();
        var now = insights(c), fresh = now.filter(function (i) { return c.seen.indexOf(i.id) < 0; });
        c.seen = now.map(function (i) { return i.id; }).concat(c.seen.filter(function (id) { return !now.some(function (i) { return i.id === id; }); })).slice(0, 60);
        save(c);
        return fresh;
    }
    // After a session: how hard it felt (1-10) and an optional note for the coach.
    function checkoutHtml() {
        var nums = [];
        for (var i = 1; i <= 10; i++) { nums.push('<button type="button" class="co-n" data-rpe="' + i + '" aria-pressed="false">' + i + '</button>'); }
        return '<form class="coach-checkout" data-coach-checkout>' +
            '<div class="co-q" id="coRpeLabel">How hard was that session?</div>' +
            '<div class="co-scale" role="group" aria-labelledby="coRpeLabel">' + nums.join('') + '</div>' +
            '<div class="co-ends" aria-hidden="true"><span>Very easy</span><span>All-out</span></div>' +
            '<label class="co-q" for="coNote">Anything your coach should know? <span>(optional)</span></label>' +
            '<textarea id="coNote" rows="2" maxlength="200" placeholder="e.g. Left calf felt tight. Loved the passing drills."></textarea>' +
            '<div class="co-row"><button type="submit" class="btn-chip">Tell your coach</button><span class="co-done" aria-live="polite"></span></div>' +
            '</form>';
    }
    function saveCheckout(form) {
        var c = load();
        var h = history(), rec = h[h.length - 1];
        if (!rec) { return; }
        var pressed = form.querySelector('[data-rpe][aria-pressed="true"]');
        var note = form.querySelector('textarea').value.replace(/\s+/g, ' ').trim().slice(0, 200);
        if (!pressed && !note) { form.querySelector('.co-done').textContent = 'Pick a number or write a note first.'; return; }
        if (pressed) {
            c.efforts = c.efforts.filter(function (e) { return e.at !== rec.date; });
            c.efforts.push({ at: rec.date, sport: rec.sport || '', rpe: Number(pressed.getAttribute('data-rpe')) });
            c.efforts = c.efforts.slice(-30);
        }
        if (note) { c.notes.push({ t: Date.now(), sport: rec.sport || '', text: note }); c.notes = c.notes.slice(-10); }
        save(c);
        form.querySelector('.co-done').textContent = 'Thanks. Your coach will use this to plan your next sessions.';
        form.querySelector('button[type="submit"]').textContent = 'Update';
    }
    document.addEventListener('click', function (e) {
        var n = e.target.closest && e.target.closest('[data-coach-checkout] [data-rpe]');
        if (!n) { return; }
        n.parentNode.querySelectorAll('[data-rpe]').forEach(function (b) { b.setAttribute('aria-pressed', b === n ? 'true' : 'false'); });
    });
    document.addEventListener('submit', function (e) {
        var f = e.target.closest && e.target.closest('[data-coach-checkout]');
        if (f) { e.preventDefault(); saveCheckout(f); }
    });

    function recapHtml() {
        return checkoutHtml() + learnedRecapHtml();
    }
    function learnedRecapHtml() {
        var c = load();
        var fresh = takeNew();
        if (!c.about.trim()) {
            return '<div class="coach-recap"><span class="coach-recap-label">' + ic('user', 16) + ' Your coach</span>' +
                '<p>Tell your coach about you (position, level, goals, injuries) and every drill gets more personal.</p>' +
                '<button type="button" class="btn-chip" data-coach-edit>Tell your coach</button></div>';
        }
        if (!fresh.length) { return ''; }
        return '<div class="coach-recap"><span class="coach-recap-label">' + ic('idea', 16) + ' Your coach learned</span><ul>' +
            fresh.slice(0, 3).map(function (i) { return '<li>' + esc(i.text) + '</li>'; }).join('') + '</ul>' +
            '<button type="button" class="btn-chip" data-coach-edit>See everything</button></div>';
    }

    // ------------------------------------------------------------------ coach's plan for today
    // A suggestion for today's session from history, effort ratings, rest days, weak spots and the
    // athlete's own goals. One tap fills Quick Start's focus and length.
    var AREAS = {
        basketball: ['Shooting', 'Ball handling', 'Finishing and passing', 'Footwork and defense', 'Conditioning'],
        soccer: ['Ball control', 'Passing and finishing', 'Shooting and defending', 'Speed and agility', 'Endurance'],
        tennis: ['Footwork', 'Groundstrokes', 'Serve and power', 'Volleys and return', 'Recovery and mobility'],
        football: ['Speed and starts', 'Agility', 'Position skills', 'Conditioning'],
        baseball: ['Hitting', 'Throwing', 'Fielding', 'Speed'],
        volleyball: ['Passing', 'Setting', 'Serving', 'Jumping'],
        swimming: ['Technique', 'Endurance', 'Speed', 'Dryland strength'],
        cricket: ['Batting', 'Bowling', 'Fielding', 'Fitness'],
        rugby: ['Handling', 'Tackle technique', 'Speed and agility', 'Conditioning'],
        golf: ['Full swing', 'Short game', 'Putting', 'Mobility and power'],
        running: ['Speed', 'Running form', 'Endurance', 'Strength and mobility'],
        hockey: ['Stickhandling', 'Shooting', 'Skating power', 'Conditioning'],
        lacrosse: ['Stick skills', 'Shooting', 'Dodging and footwork', 'Conditioning'],
        softball: ['Hitting', 'Throwing and pitching', 'Fielding', 'Speed'],
        pickleball: ['Soft game', 'Serve and return', 'Volleys', 'Footwork'],
        badminton: ['Footwork', 'Overhead shots', 'Net play', 'Defence']
    };
    AREAS['ice hockey'] = AREAS.hockey; AREAS.track = AREAS['track and field'] = AREAS['cross country'] = AREAS.running;
    var GENERIC = ['Skill technique', 'Speed and agility', 'Strength and power', 'Endurance'];
    function words(t) { return String(t || '').toLowerCase().split(/[^a-z]+/).filter(function (w) { return w.length > 3 && w !== 'and'; }); }
    // the athlete's goals in their own words -> the words the focus areas use ("faster" -> speed, "stronger" -> strength)
    var GOAL_WORDS = [[/fast|quick|speed|sprint|explosive/, 'speed sprint acceleration'], [/agil|change direction|footwork|cut/, 'agility footwork'],
        [/strong|strength|power|muscle/, 'strength power'], [/jump|vertical|dunk|spike/, 'jumping jump'], [/stamina|fitness|endurance|tired|last longer|conditioning|cardio/, 'endurance conditioning fitness'],
        [/shoot|score|scoring|finish/, 'shooting finishing'], [/dribbl|handl/, 'ball handling'], [/serv/, 'serve serving'], [/pass/, 'passing'], [/defen/, 'defense defence defending'],
        [/hit|bat/, 'hitting batting'], [/throw|pitch/, 'throwing pitching'], [/catch|field/, 'fielding'], [/putt/, 'putting'], [/short game|chip/, 'short'], [/swing|drive/, 'swing'], [/technique|form/, 'technique form']];
    function goalText(about) {
        var t = String(about || '').toLowerCase(), extra = [];
        GOAL_WORDS.forEach(function (g) { if (g[0].test(t)) { extra.push(g[1]); } });
        return t + ' ' + extra.join(' ');
    }
    function matches(area, text) { var t = String(text || '').toLowerCase(); return words(area).some(function (w) { return t.indexOf(w.slice(0, 5)) >= 0; }); }

    // Today's plan, plus (when a training program is fitted into workouts) the program session it includes.
    function planToday(sport) {
        var p = planTodayBase(sport);
        // already trained today: the plan is still there, but say it is an extra
        try {
            var t0 = new Date(); t0.setHours(0, 0, 0, 0);
            if (p && !/recovery/i.test(p.tone) && history().some(function (r) { return new Date(r.date) >= t0; })) {
                p = Object.assign({}, p, { tone: 'Extra session', why: 'You already trained today, so this one is optional. ' + p.why });
            }
        } catch (e) {}
        var b = p && !/recovery/i.test(p.tone) && window.CogniPrograms && window.CogniPrograms.blendFor ? window.CogniPrograms.blendFor(sport) : null;
        if (b) {
            p.minutes = Math.max(p.minutes, 30);
            p.why = p.why + ' It includes ' + b.name + ' session ' + (b.step + 1) + ': ' + b.title + ' (' + b.work.slice(0, 2).join(', ') + ').';
            p.programBlend = true;
        }
        return p;
    }
    function planTodayBase(sport) {
        if (!sport) { return null; }
        var c = load(), h = history(), DAY = 864e5;
        var areas = AREAS[String(sport).toLowerCase()] || GENERIC;
        var hs = h.filter(function (r) { return same(r.sport, sport); });
        var last = h[h.length - 1];
        var days = last ? Math.floor((Date.now() - new Date(last.date).getTime()) / DAY) : null;
        var usual = hs.length ? Math.round(hs.slice(-6).reduce(function (a, r) { return a + (Number(r.plannedLength || r.workoutLength) || 45); }, 0) / Math.min(6, hs.length) / 5) * 5 : 45;
        var lastE = c.efforts.length ? c.efforts[c.efforts.length - 1] : null;
        var lastHard = lastE && lastE.rpe >= 8 && Date.now() - new Date(lastE.at).getTime() < 2 * DAY;
        var weekStart = new Date(); weekStart.setHours(0, 0, 0, 0); weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
        var thisWeek = h.filter(function (r) { return new Date(r.date) >= weekStart; }).length;

        // On a training program (scripts/programs.js): the program's next session, unless the last
        // session was very hard yesterday or today; then recovery first and the program waits.
        var prog = window.CogniPrograms && window.CogniPrograms.today ? window.CogniPrograms.today(sport) : null;
        if (prog) {
            if (lastHard && days !== null && days <= 1) {
                return { focus: 'Recovery and mobility', minutes: Math.min(30, usual), tone: 'Recovery day', why: 'Your last session felt very hard (' + lastE.rpe + '/10), so a lighter one today. Your program picks up again next session.' };
            }
            return prog;
        }
        if (!hs.length) {
            return { focus: areas[0], minutes: 30, tone: 'First session', why: 'A shorter ' + sport + ' session built around ' + String(areas[0]).toLowerCase() + ', to see where you are. Your coach plans the rest from here.' };
        }
        if (lastHard && days !== null && days <= 1) {
            return { focus: 'Recovery and mobility', minutes: Math.min(30, usual), tone: 'Recovery day', why: 'Your last session felt very hard (' + lastE.rpe + '/10). A lighter one today helps you come back stronger.' };
        }
        // weak spots, goals and variety
        var recentFoci = hs.slice(-2).map(function (r) { return r.focus || ''; });
        var about = goalText(c.about);
        var weak = insights(c).filter(function (i) { return /^hard:focus:/.test(i.id) && same(i.sport, sport); }).map(function (i) { return i.id.split(':')[2]; });
        var scored = areas.map(function (a, idx) {
            var score = 0, why = [];
            if (!recentFoci.some(function (f) { return matches(a, f); })) { score += 2; } else { why.push('repeat'); }
            if (matches(a, about)) { score += 3; why.push('goal'); }
            if (weak.some(function (w) { return matches(a, w); })) { score += 2; why.push('weak'); }
            var lastAt = hs.map(function (r, i) { return matches(a, r.focus) ? i : -1; }).filter(function (i) { return i >= 0; }).pop();
            if (lastAt === undefined) { score += 1; why.push('new'); }
            return { a: a, score: score - idx * 0.01, why: why };
        }).sort(function (x, y) { return y.score - x.score; });
        var pick = scored[0];
        var reasons = [];
        if (pick.why.indexOf('goal') >= 0) { reasons.push('it is one of your goals'); }
        if (pick.why.indexOf('weak') >= 0) { reasons.push('those drills have felt hard, so it needs work'); }
        if (recentFoci.filter(Boolean).length && pick.why.indexOf('repeat') < 0) { var uf = recentFoci.filter(function (f, i, a) { return f && a.indexOf(f) === i; }); reasons.push(uf.length === 1 && recentFoci.length > 1 ? 'your last ' + recentFoci.length + ' sessions were all ' + uf[0] : 'your last sessions were ' + uf.join(' and ')); }
        if (!reasons.length && pick.why.indexOf('new') >= 0) { reasons.push('you have not trained it yet'); }
        var minutes = usual, tone = 'Build';
        if (days !== null && days >= 4) { minutes = Math.max(20, usual - 15); tone = 'Ease back in'; reasons.push('it has been ' + days + ' days, so a bit shorter'); }
        else if (thisWeek >= 5) { minutes = Math.max(20, usual - 10); tone = 'Steady'; reasons.push('you have trained ' + thisWeek + ' times this week, so keep it shorter'); }
        var why = reasons.length ? 'Because ' + reasons.join(', ') + '.' : 'A balanced session for today.';
        return { focus: pick.a, minutes: minutes, tone: tone, why: why.charAt(0).toUpperCase() + why.slice(1) };
    }

    var planAutoApplied = false;
    function paintPlan() {
        document.querySelectorAll('[data-coach-plan]').forEach(function (hostEl) {
            var sport = '';
            try { sport = window.__quickStartSportOverride || (typeof loadProfile === 'function' && loadProfile().defaultSport) || ''; } catch (e) {}
            var p = planToday(sport);
            if (!p) { hostEl.hidden = true; return; }
            hostEl.hidden = false;
            var f = document.getElementById('focus'), l = document.getElementById('workoutLength');
            // The coach's plan is filled in by default (once per page load), unless the athlete came with
            // their own focus or length in the link or has already typed one.
            var qp = new URLSearchParams(location.search);
            if (!planAutoApplied && f && l && !f.value.trim() && !qp.get('focus') && !qp.get('workoutLength')) {
                planAutoApplied = true;
                f.value = p.focus; f.dispatchEvent(new Event('input', { bubbles: true }));
                l.value = String(Math.max(15, Math.min(180, p.minutes))); l.dispatchEvent(new Event('input', { bubbles: true }));
            }
            var using = f && l && f.value === p.focus && Number(l.value) === p.minutes;
            // came from a link with its own focus (a drill page's "Train this in a session"): show that, one plan only
            if (!using && f && qp.get('focus') && f.value === qp.get('focus')) {
                hostEl.innerHTML = '<div class="qp-text"><span class="qp-k">Today’s workout</span>' +
                    '<b>' + esc(f.value) + ' · ' + esc(l.value) + ' min</b><span class="qp-why">Built around the drill you picked. Your coach plans the rest of the session around it.</span></div>' +
                    '<button type="button" class="btn-chip" data-plan-use>Use the coach’s plan instead</button>';
                hostEl._plan = p;
                return;
            }
            hostEl.innerHTML = '<div class="qp-text"><span class="qp-k">Coach’s plan for today · ' + esc(p.tone) + '</span>' +
                '<b>' + esc(p.focus) + ' · ' + p.minutes + ' min</b><span class="qp-why">' + esc(p.why) + '</span>' +
                '<span class="qp-links"><a class="qp-week" href="dashboard.html#home">See your whole week</a>' +
                (/ease back/i.test(p.tone) ? '<a class="qp-week" href="guide-coming-back-after-a-break.html">Coming back after a break</a>' :
                    /recovery/i.test(p.tone) ? '<a class="qp-week" href="guide-recovery-after-training.html">How to recover</a>' : '') +
                (p.program ? '' : '<a class="qp-week" href="programs.html' + (sport ? '?sport=' + encodeURIComponent(String(sport).toLowerCase()) : '') + '">Follow a program</a>') + '</span></div>' +
                (using ? '<span class="qp-using a11y-sr-only">Using this plan</span>'   // said to screen readers (and focused after Use this plan); the card itself is the plan
                    : '<button type="button" class="btn-chip" data-plan-use>Use this plan</button>');
            hostEl._plan = p;
        });
    }
    document.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('[data-plan-use]');
        if (!b) { return; }
        var p = b.closest('[data-coach-plan]')._plan;
        var f = document.getElementById('focus'), l = document.getElementById('workoutLength');
        if (!p || !f || !l) { return; }
        f.value = p.focus; f.dispatchEvent(new Event('input', { bubbles: true }));
        l.value = String(Math.max(15, Math.min(180, p.minutes))); l.dispatchEvent(new Event('input', { bubbles: true }));
        paintPlan();
        var nb = document.querySelector('[data-coach-plan] .qp-using'); if (nb) { nb.setAttribute('tabindex', '-1'); nb.focus(); }
    });
    document.addEventListener('click', function (e) {   // sport changed on Quick Start
        if (e.target.closest && e.target.closest('[data-sport-pick], #sportSwitcherUse')) { setTimeout(paintPlan, 50); }
    });

    // ------------------------------------------------------------------ summary line + card
    function summary() {
        var c = load(), n = insights(c).length, about = c.about.trim();
        if (!about) { return { empty: true, html: 'nothing yet. Tell it your position, level and goals.' }; }
        var short = about.length > 70 ? about.slice(0, 68).replace(/\s+\S*$/, '') + '…' : about;
        return { empty: false, html: '<b>' + esc(short) + '</b>' + (n ? ' · ' + n + ' thing' + (n === 1 ? '' : 's') + ' learned' : '') };
    }
    function paintHosts() {
        var s = summary();
        document.querySelectorAll('[data-coach-summary]').forEach(function (host) {
            host.classList.toggle('coach-empty', s.empty);
            host.innerHTML = (s.empty ? '<p class="coach-sum">Tell your coach your position, level and goals, and every drill gets more personal.</p>'
                : '<p class="coach-sum"><span class="qs-sum-k">Your coach knows:</span> ' + s.html + '</p>') +
                '<button type="button" class="btn-chip" data-coach-edit aria-haspopup="dialog">' + (s.empty ? 'Tell your coach' : 'Edit') + '</button>';
        });
    }

    // ------------------------------------------------------------------ dialog
    var dlg = null, lastFocus = null, lastHost = null;
    function close() {
        if (!dlg) { return; }
        dlg.remove();
        dlg = null;
        document.removeEventListener('keydown', onKey, true);
        var back = lastFocus;
        if (back && !back.isConnected && lastHost) { back = lastHost.querySelector('[data-coach-edit]'); }
        if (back && back.focus) { try { back.focus(); } catch (e) {} }
    }
    function onKey(e) {
        if (!dlg) { return; }
        if (e.key === 'Escape') { e.preventDefault(); close(); return; }
        if (e.key === 'Tab') {   // keep focus inside
            var f = dlg.querySelectorAll('button, textarea, input, [href]');
            var list = Array.prototype.filter.call(f, function (x) { return !x.disabled && x.offsetParent !== null; });
            if (!list.length) { return; }
            var first = list[0], lastEl = list[list.length - 1];
            if (e.shiftKey && document.activeElement === first) { e.preventDefault(); lastEl.focus(); }
            else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); first.focus(); }
        }
    }
    function learnedHtml(c) {
        var list = insights(c);
        if (!c.learn) { return '<p class="coach-muted">Learning is off. Your coach only uses what you wrote above.</p>'; }
        if (!list.length) { return '<p class="coach-muted">Nothing yet. It learns from your sessions, how you feel before training and how you rate drills.</p>'; }
        return '<ul class="coach-learned">' + list.map(function (i) {
            return '<li><span>' + esc(i.text) + '</span><button type="button" class="coach-forget" data-forget="' + esc(i.id) + '" aria-label="Forget: ' + esc(i.text) + '">' + ic('close', 16) + '</button></li>';
        }).join('') + '</ul>';
    }
    // opts.start: asked because a workout is starting and nothing is filled in yet.
    // "Save and start" / "Not now" both continue to the workout; Escape or the X cancels.
    var onContinue = null;
    function open(opts) {
        opts = opts || {};
        if (dlg) { return; }
        onContinue = opts.start ? opts.onContinue : null;
        lastFocus = document.activeElement;
        lastHost = lastFocus && lastFocus.closest ? lastFocus.closest('[data-coach-summary], .coach-recap') : null;
        var c = load();
        dlg = document.createElement('div');
        dlg.className = 'coach-overlay';
        dlg.innerHTML =
            '<div class="coach-dialog" role="dialog" aria-modal="true" aria-labelledby="coachDlgTitle">' +
            '  <div class="coach-head"><h2 id="coachDlgTitle">Your coach</h2><button type="button" class="coach-x" data-coach-close aria-label="Close">' + ic('close', 20) + '</button></div>' +
            (opts.start ? '  <p class="coach-ask">Before you start: tell your coach a little about you, so every drill fits you.</p>' : '') +
            '  <p class="coach-intro">What you write here and what your coach learns go into every drill, so it coaches you, not just your sport.</p>' +
            '  <label for="coachAbout" class="coach-label">About you as an athlete</label>' +
            '  <textarea id="coachAbout" maxlength="' + MAX_ABOUT + '" rows="4" aria-describedby="coachAboutHint coachCount" placeholder="e.g. 16, point guard on my school team. Good shooter, want a quicker first step. Coming back from a sprained left ankle.">' + esc(c.about) + '</textarea>' +
            '  <div class="coach-row"><span id="coachAboutHint" class="coach-muted">Position, level, goals, injuries, anything a coach should know.</span><span id="coachCount" class="coach-muted" aria-live="polite"></span></div>' +
            // before a first workout there is nothing learned yet: leave the empty list out (shorter on a phone)
            (opts.start && !insights(c).length ? '' :
            '  <h3 class="coach-label">What your coach has learned</h3>' +
            '  <div class="coach-learned-host">' + learnedHtml(c) + '</div>') +
            '  <label class="coach-check"><input type="checkbox" id="coachLearn"' + (c.learn ? ' checked' : '') + '> Learn from my training</label>' +
            '  <p class="coach-muted coach-privacy">Friends never see this. It is sent to the AI with your requests, so leave out anything private.</p>' +
            (opts.start
                ? '  <div class="coach-actions"><button type="button" class="btn btn-secondary" data-coach-skip>Not now</button><button type="button" class="btn btn-primary" data-coach-save>Save and start</button></div>'
                : '  <div class="coach-actions"><button type="button" class="btn btn-secondary" data-coach-close>Cancel</button><button type="button" class="btn btn-primary" data-coach-save>Save</button></div>') +
            '</div>';
        document.body.appendChild(dlg);
        var ta = dlg.querySelector('#coachAbout'), count = dlg.querySelector('#coachCount'), learn = dlg.querySelector('#coachLearn');
        var forgotten = [];
        function paintCount() { count.textContent = ta.value.length + '/' + MAX_ABOUT; }
        paintCount();
        ta.addEventListener('input', paintCount);
        dlg.addEventListener('click', function (e) {
            if (e.target === dlg || e.target.closest('[data-coach-close]')) { close(); return; }
            var fg = e.target.closest('[data-forget]');
            if (fg) {
                forgotten.push(fg.getAttribute('data-forget'));
                var li = fg.closest('li'), next = li.nextElementSibling || li.previousElementSibling;
                li.remove();
                var nb = next && next.querySelector('button');
                (nb || learn).focus();
                return;
            }
            if (e.target.closest('[data-coach-skip]')) { var go0 = onContinue; close(); if (go0) { go0(); } return; }
            if (e.target.closest('[data-coach-save]')) {
                var go = onContinue;
                var cur = load();
                cur.about = ta.value.slice(0, MAX_ABOUT);
                cur.learn = learn.checked;
                cur.forget = cur.forget.concat(forgotten.filter(function (id) { return cur.forget.indexOf(id) < 0; }));
                close();
                save(cur);   // repaints the summary; close() already noted where focus goes back
                var h = lastHost && lastHost.isConnected ? lastHost.querySelector('[data-coach-edit]') : null;
                if (h) { h.focus(); }
                if (go) { go(); }
            }
        });
        document.addEventListener('keydown', onKey, true);
        ta.focus();
    }
    document.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('[data-coach-edit]');
        if (b) { e.preventDefault(); open(); }
    });

    // Starting a workout never stops to ask: the Tell your coach chip on the Workout page and the recap after
    // the first session ask instead (Dec 2026: the form in front of the first Start put people off).

    document.addEventListener('cognicoach:coach', function () { paintHosts(); paintPlan(); });
    ['focus', 'workoutLength'].forEach(function (id) { document.addEventListener('input', function (e) { if (e.target && e.target.id === id) { paintPlan(); } }); });
    // Finishing the first-run welcome refreshes Quick Start (profile.js refreshQuickStartUI), which puts back the
    // sport's default focus and length and left the card saying 'Using this plan' over an All-round 60 min form.
    // Put the coach's plan back when it had been filled in automatically, then repaint the card from the real fields.
    if (typeof window.refreshQuickStartUI === 'function') {
        var origRefresh = window.refreshQuickStartUI;
        window.refreshQuickStartUI = function () {
            var host = document.querySelector('[data-coach-plan]'), p = host && host._plan;
            var f = document.getElementById('focus'), l = document.getElementById('workoutLength');
            var wasPlan = !!(p && f && l && f.value === p.focus && Number(l.value) === p.minutes);
            var r = origRefresh.apply(this, arguments);
            if (wasPlan) {
                var np = host._plan && host._plan.focus ? host._plan : p;
                setTimeout(function () {
                    paintPlan();
                    var q = host._plan || np;
                    if (q && f && l && !f.dataset.userEdited) {
                        f.value = q.focus; f.dispatchEvent(new Event('input', { bubbles: true }));
                        l.value = String(Math.max(15, Math.min(180, q.minutes))); l.dispatchEvent(new Event('input', { bubbles: true }));
                    }
                    paintPlan();
                }, 0);
            } else { setTimeout(paintPlan, 0); }
            return r;
        };
    }
    // The tour opens 'Change today's workout' to point at what is inside; close it again when the tour ends
    // (it is folded by default so the first screen shows the plan and one Start button).
    (function () {
        var adj = document.getElementById('qsAdjust');
        if (!adj || !window.MutationObserver) { return; }
        // the athlete's own choice: open/closed as last toggled outside the tour (the tour opens it just before it starts)
        var root = document.documentElement, wasOn = root.classList.contains('tour-on'), openBefore = adj.open;
        adj.addEventListener('toggle', function () { if (!root.classList.contains('tour-on') && !document.querySelector('.tour-root, #tourRoot')) { openBefore = adj.open; } });
        new MutationObserver(function () {
            var on = root.classList.contains('tour-on');
            if (!on && wasOn && !openBefore) { adj.open = false; }
            wasOn = on;
        }).observe(root, { attributes: true, attributeFilter: ['class'] });
    })();
    window.addEventListener('cognicoach:synced', paintPlan);
    document.addEventListener('cognicoach:program', paintPlan);
    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', function () { setTimeout(paintPlan, 300); }); } else { setTimeout(paintPlan, 300); }
    window.addEventListener('cognicoach:synced', paintHosts);
    // after a session the plan moves on (it is no longer the first session, the focus rotates): show the new
    // plan, and if the form still holds the old one untouched, fill in the new one
    var planAtStart = null;
    document.addEventListener('cognicoach:drill-loading', function () {
        if (planAtStart) { return; }
        try { planAtStart = planToday(window.__quickStartSportOverride || (typeof loadProfile === 'function' && loadProfile().defaultSport) || ''); } catch (e) {}
    });
    document.addEventListener('cognicoach:session-end', function () {
        setTimeout(function () {
            paintHosts();
            var f = document.getElementById('focus'), l = document.getElementById('workoutLength'), old = planAtStart;
            planAtStart = null;
            var sport = ''; try { sport = window.__quickStartSportOverride || (typeof loadProfile === 'function' && loadProfile().defaultSport) || ''; } catch (e) {}
            var p = planToday(sport);
            if (p && old && f && l && f.value === old.focus && Number(l.value) === old.minutes && (p.focus !== old.focus || p.minutes !== old.minutes)) {
                f.value = p.focus; f.dispatchEvent(new Event('input', { bubbles: true }));
                l.value = String(Math.max(15, Math.min(180, p.minutes))); l.dispatchEvent(new Event('input', { bubbles: true }));
            }
            paintPlan();
        }, 100);
    });
    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', paintHosts); } else { paintHosts(); }

    window.CogniCoachProfile = { context: context, apply: apply, strip: strip, forChat: forChat, insights: insights,
        recapHtml: recapHtml, open: open, planToday: planToday, load: load, save: save, recordForm: recordForm, MARK: MARK,
        areas: function (sport) { return (AREAS[String(sport || '').toLowerCase()] || GENERIC).slice(); }, history: history };
})();
