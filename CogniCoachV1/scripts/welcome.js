// Landing page (welcome.html) for visitors who are not signed in.
//   - the interactive background: a field of short strokes that follows a flow and swirls around the
//     pointer (or a drifting point on touch screens); a tap or click sends out a ripple
//   - three 2D pose figures in the style of the motion engine's tracking overlay (joints and bones):
//     the hero jump, the "type a drill" panel and the Form Check squat with live readouts
//   - sign up / sign in through the site's account window (scripts/account.js); once signed in the
//     visitor goes on to the page they first asked for (?next=) or the app
(function () {
    'use strict';
    var doc = document.documentElement;
    doc.classList.add('wl-js');
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var BLUE = [5, 155, 255], ORANGE = [255, 109, 5];

    // ------------------------------------------------------------ where to go after signing in
    function nextPage() {
        var n = '';
        try { n = new URLSearchParams(location.search).get('next') || ''; } catch (e) {}
        // only a page of this site, never another address
        return /^[a-z0-9][a-z0-9-]*\.html(?:[?#][^\s]*)?$/i.test(n) && !/^welcome\.html/i.test(n) ? n : 'index.html';
    }
    function signedIn() {
        try { var s = JSON.parse(localStorage.getItem('cognicoach-account') || 'null'); return !!(s && s.token); } catch (e) { return false; }
    }
    function openAccount(mode) {
        if (window.CogniAccount && window.CogniAccount.open) { window.CogniAccount.open(mode); }
    }
    document.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('[data-wl]');
        if (!b) { return; }
        var mode = b.getAttribute('data-wl');
        if (mode === 'app') { location.href = nextPage(); return; }
        openAccount(mode === 'login' ? 'login' : 'signup');
    });
    window.addEventListener('cognicoach:account', function (e) {
        if (e.detail && e.detail.signedIn) { setTimeout(function () { location.replace(nextPage()); }, 900); }
    });
    // already signed in (for example came back to this page): the buttons open the app instead
    function markSignedIn() {
        if (!signedIn()) { return; }
        document.querySelectorAll('[data-wl="signup"]').forEach(function (b) {
            b.setAttribute('data-wl', 'app');
            b.innerHTML = 'Open CogniCoach <span aria-hidden="true">&rarr;</span>';
        });
        document.querySelectorAll('[data-wl="login"]').forEach(function (b) { b.hidden = true; });
    }
    markSignedIn();

    // ------------------------------------------------------------ pointer
    var W = 0, H = 0, dpr = 1;
    var ptr = { x: innerWidth * 0.5, y: innerHeight * 0.35, tx: innerWidth * 0.5, ty: innerHeight * 0.35, active: false, last: 0 };
    function setPtr(x, y) { ptr.tx = x; ptr.ty = y; ptr.active = true; ptr.last = performance.now(); }
    window.addEventListener('pointermove', function (e) { setPtr(e.clientX, e.clientY); }, { passive: true });
    window.addEventListener('pointerdown', function (e) { setPtr(e.clientX, e.clientY); ripple(e.clientX, e.clientY); }, { passive: true });

    // ------------------------------------------------------------ background field
    var field = document.getElementById('wlField');
    var fctx = field && field.getContext('2d');
    var pts = [], GAP = 30, ripples = [];
    function ripple(x, y) { if (!reduce) { ripples.push({ x: x, y: y, t0: performance.now() }); if (ripples.length > 4) { ripples.shift(); } } }
    function sizeField() {
        if (!field) { return; }
        dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        W = innerWidth; H = innerHeight;
        field.width = Math.round(W * dpr); field.height = Math.round(H * dpr);
        fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        GAP = W < 700 ? 26 : 30;
        pts = [];
        for (var y = GAP / 2; y < H + GAP; y += GAP) {
            for (var x = GAP / 2; x < W + GAP; x += GAP) { pts.push(x, y); }
        }
    }
    var BUCKETS = 7;
    function mix(a, b, k) { return [Math.round(a[0] + (b[0] - a[0]) * k), Math.round(a[1] + (b[1] - a[1]) * k), Math.round(a[2] + (b[2] - a[2]) * k)]; }
    var bucketStyle = [];
    for (var i = 0; i < BUCKETS; i++) {
        var k = i / (BUCKETS - 1), c = mix(BLUE, ORANGE, Math.max(0, k * 1.15 - 0.15));
        bucketStyle.push('rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (0.13 + k * 0.8).toFixed(2) + ')');
    }
    function drawField(t) {
        if (!fctx) { return; }
        // with no mouse (phones) the swirl drifts slowly by itself
        if (!ptr.active || t - ptr.last > 4000) {
            ptr.tx = W * (0.5 + 0.32 * Math.sin(t * 0.00021)); ptr.ty = H * (0.42 + 0.26 * Math.sin(t * 0.00033 + 1));
        }
        ptr.x += (ptr.tx - ptr.x) * 0.08; ptr.y += (ptr.ty - ptr.y) * 0.08;
        doc.style.setProperty('--mx', ptr.x.toFixed(0) + 'px');
        doc.style.setProperty('--my', ptr.y.toFixed(0) + 'px');
        fctx.clearRect(0, 0, W, H);
        fctx.lineCap = 'round';
        var paths = [];
        for (var b = 0; b < BUCKETS; b++) { paths.push(new Path2D()); }
        var shift = (window.scrollY * 0.18) % GAP;
        var R = Math.max(180, Math.min(W, H) * 0.32), R2 = R * R;
        var now = t, live = [];
        for (var r = 0; r < ripples.length; r++) { var age = (now - ripples[r].t0) / 1000; if (age < 1.6) { live.push({ x: ripples[r].x, y: ripples[r].y, rad: age * 520, a: 1 - age / 1.6 }); } }
        ripples = ripples.filter(function (q) { return now - q.t0 < 1600; });
        for (var p = 0; p < pts.length; p += 2) {
            var x = pts[p], y = pts[p + 1] - shift;
            var ang = Math.sin(x * 0.0042 + t * 0.00028) * Math.cos(y * 0.0051 - t * 0.0002) * Math.PI * 1.3;
            var dx = x - ptr.x, dy = y - ptr.y, d2 = dx * dx + dy * dy, f = 0;
            if (d2 < R2) {
                f = 1 - Math.sqrt(d2) / R; f = f * f * (3 - 2 * f);
                var sw = Math.atan2(dy, dx) + Math.PI / 2 + 0.5;
                // blend the flow angle toward the swirl around the pointer
                var da = Math.atan2(Math.sin(sw - ang), Math.cos(sw - ang));
                ang += da * f;
            }
            var ox = 0, oy = 0;
            for (var q = 0; q < live.length; q++) {
                var rx = x - live[q].x, ry = y - live[q].y, rd = Math.sqrt(rx * rx + ry * ry) || 1, band = 1 - Math.abs(rd - live[q].rad) / 60;
                if (band > 0) { var push = band * live[q].a; ox += rx / rd * push * 14; oy += ry / rd * push * 14; f = Math.max(f, push * 0.9); }
            }
            var len = 3 + f * 11;
            var cx = x + ox, cy = y + oy, ca = Math.cos(ang) * len, sa = Math.sin(ang) * len;
            var bi = Math.min(BUCKETS - 1, Math.round(f * (BUCKETS - 1)));
            paths[bi].moveTo(cx - ca / 2, cy - sa / 2);
            paths[bi].lineTo(cx + ca / 2, cy + sa / 2);
        }
        for (var j = 0; j < BUCKETS; j++) {
            fctx.strokeStyle = bucketStyle[j];
            fctx.lineWidth = 1.4 + j * 0.22;
            fctx.stroke(paths[j]);
        }
    }

    // ------------------------------------------------------------ pose figures (2D joints and bones)
    var L = { thigh: 0.25, shin: 0.25, torso: 0.3, neck: 0.05, head: 0.055, upper: 0.15, fore: 0.14, foot: 0.07 };
    var RAD = Math.PI / 180;
    function sinD(a) { return Math.sin(a * RAD); }
    function cosD(a) { return Math.cos(a * RAD); }
    // pose: b = torso lean (deg, + forward); legs [{t: thigh from vertical (+ forward), s: knee bend}];
    // arms [{u: shoulder angle from hanging (+ forward), e: elbow bend}]; lift = height off the ground
    function solve(pose) {
        var hip = [0, 0];
        var legs = pose.legs.map(function (g) {
            var knee = [hip[0] + L.thigh * sinD(g.t), hip[1] + L.thigh * cosD(g.t)];
            var sa = g.t - g.s;
            var ankle = [knee[0] + L.shin * sinD(sa), knee[1] + L.shin * cosD(sa)];
            var toe = [ankle[0] + L.foot * cosD(sa * 0.4), ankle[1] + L.foot * Math.max(0, sinD(-sa * 0.4)) * 0.6];
            return { knee: knee, ankle: ankle, toe: toe, angle: 180 - g.s };
        });
        var sh = [hip[0] + L.torso * sinD(pose.b), hip[1] - L.torso * cosD(pose.b)];
        var neck = [sh[0] + L.neck * sinD(pose.b * 0.6), sh[1] - L.neck * cosD(pose.b * 0.6)];
        var head = [neck[0] + L.head * 1.15 * sinD(pose.b * 0.4), neck[1] - L.head * 1.15 * cosD(pose.b * 0.4)];
        var arms = pose.arms.map(function (a) {
            var el = [sh[0] + L.upper * sinD(a.u), sh[1] + L.upper * cosD(a.u)];
            var wr = [el[0] + L.fore * sinD(a.u + a.e), el[1] + L.fore * cosD(a.u + a.e)];
            return { elbow: el, wrist: wr };
        });
        // stand on the ground: the lowest foot point at y = 0, feet centred on x = 0
        var low = -Infinity, sx = 0;
        legs.forEach(function (g) { low = Math.max(low, g.ankle[1], g.toe[1]); sx += g.ankle[0]; });
        sx /= legs.length;
        var dy = -low - (pose.lift || 0), dx = -sx;
        function mv(p) { return [p[0] + dx, p[1] + dy]; }
        return {
            hip: mv(hip), sh: mv(sh), neck: mv(neck), head: mv(head),
            legs: legs.map(function (g) { return { knee: mv(g.knee), ankle: mv(g.ankle), toe: mv(g.toe), angle: g.angle }; }),
            arms: arms.map(function (a) { return { elbow: mv(a.elbow), wrist: mv(a.wrist) }; }),
            lift: pose.lift || 0
        };
    }
    function lerp(a, b, k) {
        if (typeof a === 'number') { return a + (b - a) * k; }
        if (Array.isArray(a)) { return a.map(function (v, i) { return lerp(v, b[i], k); }); }
        var o = {};
        Object.keys(a).forEach(function (key) { o[key] = lerp(a[key], b[key], k); });
        return o;
    }
    function ease(k) { return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; }
    // keys: [[time, pose], ...] with the last time = loop length; returns the pose at time t
    function sample(keys, t) {
        var len = keys[keys.length - 1][0];
        t = ((t % len) + len) % len;
        for (var i = 0; i < keys.length - 1; i++) {
            if (t <= keys[i + 1][0]) {
                var k = (t - keys[i][0]) / ((keys[i + 1][0] - keys[i][0]) || 1);
                return lerp(keys[i][1], keys[i + 1][1], ease(k));
            }
        }
        return keys[0][1];
    }
    function P(b, l1, l2, a1, a2, lift) { return { b: b, legs: [{ t: l1[0], s: l1[1] }, { t: l2[0], s: l2[1] }], arms: [{ u: a1[0], e: a1[1] }, { u: a2[0], e: a2[1] }], lift: lift || 0 }; }

    var STAND = P(3, [4, 6], [-4, 4], [8, 15], [-6, 12]);
    var JUMP = [
        [0, STAND],
        [0.7, P(32, [58, 100], [52, 96], [-55, 20], [-60, 18])],
        [1.0, P(-4, [-6, 4], [-10, 2], [165, 5], [170, 4], 0.05)],
        [1.32, P(-2, [12, 28], [8, 24], [172, 8], [168, 6], 0.24)],
        [1.68, P(10, [6, 10], [2, 8], [70, 30], [60, 28])],
        [2.0, P(28, [50, 88], [46, 84], [40, 34], [30, 34])],
        [2.8, STAND]
    ];
    var SQ_TOP = P(4, [2, 4], [-2, 4], [12, 12], [8, 10]);
    var SQUAT = [
        [0, SQ_TOP],
        [1.3, P(40, [88, 122], [84, 120], [90, 2], [86, 2])],
        [1.7, P(40, [88, 122], [84, 120], [90, 2], [86, 2])],
        [3.0, SQ_TOP],
        [3.3, SQ_TOP],
        [4.5, P(24, [48, 72], [44, 70], [80, 4], [76, 4])],
        [4.8, P(24, [48, 72], [44, 70], [80, 4], [76, 4])],
        [6.0, SQ_TOP],
        [6.3, SQ_TOP]
    ];
    var LUNGE = [
        [0, STAND],
        [1.1, P(4, [80, 86], [-30, 70], [20, 40], [-20, 40])],
        [1.6, P(4, [80, 86], [-30, 70], [20, 40], [-20, 40])],
        [2.7, STAND],
        [3.0, STAND]
    ];
    var KNEES = [
        [0, P(6, [80, 92], [-6, 10], [-40, 80], [60, 80], 0.03)],
        [0.28, P(6, [30, 50], [30, 50], [10, 80], [10, 80], 0.06)],
        [0.56, P(6, [-6, 10], [80, 92], [60, 80], [-40, 80], 0.03)],
        [0.84, P(6, [30, 50], [30, 50], [10, 80], [10, 80], 0.06)],
        [1.12, P(6, [80, 92], [-6, 10], [-40, 80], [60, 80], 0.03)]
    ];

    function draw(ctx, w, h, pose, opt) {
        var s = h * (opt.scale || 0.62), ox = w / 2, oy = h * (opt.ground || 0.86);
        function X(p) { return ox + p[0] * s; }
        function Y(p) { return oy + p[1] * s; }
        ctx.clearRect(0, 0, w, h);
        // ground and shadow
        ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(w * 0.12, oy); ctx.lineTo(w * 0.88, oy); ctx.stroke();
        var sh = Math.max(0.25, 1 - pose.lift * 2.4);
        var g = ctx.createRadialGradient(X(pose.hip), oy, 0, X(pose.hip), oy, s * 0.3 * sh);
        g.addColorStop(0, 'rgba(' + opt.main.join(',') + ',0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(X(pose.hip), oy, s * 0.3 * sh, s * 0.05 * sh, 0, 0, Math.PI * 2); ctx.fill();
        // trails
        if (opt.trail) {
            opt.trail.forEach(function (tr) {
                for (var i = 1; i < tr.length; i++) {
                    ctx.strokeStyle = 'rgba(' + opt.alt.join(',') + ',' + (i / tr.length * 0.5).toFixed(2) + ')';
                    ctx.lineWidth = 2;
                    ctx.beginPath(); ctx.moveTo(X(tr[i - 1]), Y(tr[i - 1])); ctx.lineTo(X(tr[i]), Y(tr[i])); ctx.stroke();
                }
            });
        }
        var lw = Math.max(2.5, s * 0.022), jr = Math.max(3, s * 0.016);
        function bone(a, b, col, alpha) {
            ctx.strokeStyle = 'rgba(' + col.join(',') + ',' + alpha + ')';
            ctx.lineWidth = lw; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(X(a), Y(a)); ctx.lineTo(X(b), Y(b)); ctx.stroke();
        }
        function joint(p, col, alpha) {
            ctx.fillStyle = 'rgba(' + col.join(',') + ',' + alpha + ')';
            ctx.shadowColor = 'rgba(' + col.join(',') + ',0.9)'; ctx.shadowBlur = 10;
            ctx.beginPath(); ctx.arc(X(p), Y(p), jr, 0, Math.PI * 2); ctx.fill();
            ctx.shadowBlur = 0;
        }
        function limbSet(i, col, alpha) {
            var lg = pose.legs[i], am = pose.arms[i];
            bone(pose.hip, lg.knee, col, alpha); bone(lg.knee, lg.ankle, col, alpha); bone(lg.ankle, lg.toe, col, alpha);
            bone(pose.sh, am.elbow, col, alpha); bone(am.elbow, am.wrist, col, alpha);
            [lg.knee, lg.ankle, lg.toe, am.elbow, am.wrist].forEach(function (p) { joint(p, col, alpha); });
        }
        limbSet(1, opt.alt, 0.6);   // far side
        bone(pose.hip, pose.sh, [238, 243, 251], 0.9); bone(pose.sh, pose.neck, [238, 243, 251], 0.9);
        ctx.strokeStyle = 'rgba(238,243,251,0.9)'; ctx.lineWidth = lw;
        ctx.beginPath(); ctx.arc(X(pose.head), Y(pose.head), L.head * s, 0, Math.PI * 2); ctx.stroke();
        joint(pose.hip, opt.main, 1); joint(pose.sh, opt.main, 1);
        limbSet(0, opt.main, 1);    // near side
        // knee angle arc on the near leg
        if (opt.arc) {
            var lg = pose.legs[0];
            var a1 = Math.atan2(pose.hip[1] - lg.knee[1], pose.hip[0] - lg.knee[0]);
            var a2 = Math.atan2(lg.ankle[1] - lg.knee[1], lg.ankle[0] - lg.knee[0]);
            ctx.strokeStyle = 'rgba(' + opt.alt.join(',') + ',0.95)'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(X(lg.knee), Y(lg.knee), s * 0.07, Math.min(a1, a2), Math.max(a1, a2)); ctx.stroke();
        }
    }
    function fit(cv) {
        var r = cv.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2);
        var w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d));
        if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
        return { w: w, h: h };
    }

    // hero: the jump, with trails on the near wrist and ankle
    var hero = document.getElementById('wlHeroPose'), heroKnee = document.getElementById('wlHeroKnee'), heroPhase = document.getElementById('wlHeroPhase');
    var trailW = [], trailA = [];
    function phaseAt(t) { t = t % 2.8; return t < 0.7 ? 'Load' : t < 1.0 ? 'Drive' : t < 1.68 ? 'Flight' : t < 2.1 ? 'Land' : 'Reset'; }
    var lastHud = '';
    function drawHero(t) {
        if (!hero) { return; }
        var sz = fit(hero), pose = solve(sample(JUMP, t));
        trailW.push(pose.arms[0].wrist); trailA.push(pose.legs[0].ankle);
        if (trailW.length > 18) { trailW.shift(); trailA.shift(); }
        draw(hero.getContext('2d'), sz.w, sz.h, pose, { main: ORANGE, alt: BLUE, trail: [trailW, trailA], scale: 0.6, ground: 0.84, arc: true });
        var hud = Math.round(pose.legs[0].angle) + '°|' + phaseAt(t);
        if (hud !== lastHud) { lastHud = hud; heroKnee.textContent = hud.split('|')[0]; heroPhase.textContent = hud.split('|')[1]; }
    }

    // "type a drill": prompts are typed, then the figure performs it
    var gen = document.getElementById('wlGenPose'), promptEl = document.getElementById('wlPrompt'), genTag = document.getElementById('wlGenTag');
    var DEMOS = [
        { text: 'Reverse lunge, 10 each leg', keys: LUNGE },
        { text: 'Jump squat, 3 sets of 8', keys: JUMP },
        { text: 'High knees, 30 seconds', keys: KNEES },
        { text: 'Bodyweight squat, slow', keys: SQUAT }
    ];
    var demo = { i: 0, start: 0 };
    var TYPE = 1.6, THINK = 0.7, PLAY = 5.2;
    function drawGen(t) {
        if (!gen) { return; }
        var d = DEMOS[demo.i], el = t - demo.start;
        if (el > TYPE + THINK + PLAY) { demo.i = (demo.i + 1) % DEMOS.length; demo.start = t; d = DEMOS[demo.i]; el = 0; }
        var n = Math.min(d.text.length, Math.floor(el / TYPE * d.text.length));
        var shown = d.text.slice(0, n);
        if (promptEl.textContent !== shown) { promptEl.textContent = shown; }
        var sz = fit(gen), ctx = gen.getContext('2d');
        var tag = el < TYPE ? 'Waiting for a drill' : el < TYPE + THINK ? 'Generating…' : '3D preview';
        if (genTag.textContent !== tag) { genTag.textContent = tag; }
        if (el < TYPE + THINK) {
            draw(ctx, sz.w, sz.h, solve(STAND), { main: BLUE, alt: ORANGE, scale: 0.72, ground: 0.9 });
            ctx.fillStyle = 'rgba(5,7,13,' + (el < TYPE ? 0.55 : 0.55 - (el - TYPE) / THINK * 0.55).toFixed(2) + ')';
            ctx.fillRect(0, 0, sz.w, sz.h);
        } else {
            draw(ctx, sz.w, sz.h, solve(sample(d.keys, el - TYPE - THINK)), { main: BLUE, alt: ORANGE, scale: 0.72, ground: 0.9 });
        }
    }

    // Form Check: squats with a rep count, knee angle, depth and spoken-style cues
    var form = document.getElementById('wlFormPose'), repsEl = document.getElementById('wlReps'), kneeEl = document.getElementById('wlKnee'),
        depthEl = document.getElementById('wlDepth'), cueEl = document.getElementById('wlCue');
    var reps = 0, lastCycle = -1, cueText = '', minKnee = 180;
    function cue(text, good) {
        if (text === cueText) { return; }
        cueText = text; cueEl.textContent = text; cueEl.classList.toggle('good', !!good);
        cueEl.classList.add('pop'); setTimeout(function () { cueEl.classList.remove('pop'); }, 220);
    }
    function drawForm(t) {
        if (!form) { return; }
        var sz = fit(form), pose = solve(sample(SQUAT, t)), knee = Math.round(pose.legs[0].angle);
        draw(form.getContext('2d'), sz.w, sz.h, pose, { main: ORANGE, alt: BLUE, scale: 0.72, ground: 0.9, arc: true });
        kneeEl.textContent = knee + '°';
        var c = t % 6.3, cycle = Math.floor(t / 3.15);
        minKnee = Math.min(minKnee, knee);
        if (cycle !== lastCycle) {   // a rep finished
            if (lastCycle >= 0) { reps++; repsEl.textContent = String(reps); }
            lastCycle = cycle; minKnee = 180;
        }
        var deep = c < 3.15;
        if (c % 3.15 < 0.9) { cue(reps ? 'Chest up, brace' : 'Sit back and down'); depthEl.textContent = '-'; }
        else if (c % 3.15 < 1.9) {
            if (deep) { cue('Good depth', true); depthEl.textContent = 'Full'; } else { cue('Go lower', false); depthEl.textContent = 'Half'; }
        } else { cue('Drive up through your heels'); }
    }

    // ------------------------------------------------------------ cards tilt toward the pointer
    if (!reduce) {
        document.querySelectorAll('[data-tilt]').forEach(function (card) {
            card.addEventListener('pointermove', function (e) {
                if (e.pointerType !== 'mouse') { return; }
                var r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
                card.style.setProperty('--ry', ((x - 0.5) * 8).toFixed(2) + 'deg');
                card.style.setProperty('--rx', ((0.5 - y) * 8).toFixed(2) + 'deg');
                card.style.setProperty('--cx', (x * 100).toFixed(1) + '%');
                card.style.setProperty('--cy', (y * 100).toFixed(1) + '%');
            });
            card.addEventListener('pointerleave', function () { card.style.setProperty('--rx', '0deg'); card.style.setProperty('--ry', '0deg'); });
        });
        var frame = document.querySelector('.wl-scan-frame');
        if (frame) {
            window.addEventListener('pointermove', function (e) {
                if (e.pointerType !== 'mouse' || innerWidth < 720) { return; }
                frame.style.setProperty('--ry', ((e.clientX / innerWidth - 0.5) * 14 - 4).toFixed(2) + 'deg');
                frame.style.setProperty('--rx', ((0.5 - e.clientY / innerHeight) * 8 + 2).toFixed(2) + 'deg');
            }, { passive: true });
        }
    }

    // ------------------------------------------------------------ reveal sections as they scroll in
    var revealables = document.querySelectorAll('.wl-section, .wl-panel, .wl-card, .wl-how li, .wl-final, .wl-vs-col');
    if ('IntersectionObserver' in window && !reduce) {
        var io = new IntersectionObserver(function (entries) {
            entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
        }, { rootMargin: '0px 0px -8% 0px' });
        revealables.forEach(function (el, i) {
            if (el.getBoundingClientRect().top < innerHeight) { return; }   // already on screen: no hiding
            el.classList.add('wl-reveal');
            el.style.transitionDelay = (el.classList.contains('wl-card') || el.tagName === 'LI' ? (i % 3) * 0.08 : 0) + 's';
            io.observe(el);
        });
    }

    // ------------------------------------------------------------ run
    var visible = { hero: true, gen: true, form: true };
    if ('IntersectionObserver' in window) {
        var vo = new IntersectionObserver(function (entries) {
            entries.forEach(function (en) { visible[en.target.getAttribute('data-vis')] = en.isIntersecting; });
        });
        [[hero, 'hero'], [gen, 'gen'], [form, 'form']].forEach(function (p) { if (p[0]) { p[0].setAttribute('data-vis', p[1]); vo.observe(p[0]); } });
    }
    sizeField();
    var rt;
    window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { sizeField(); if (reduce) { still(); } }, 120); });

    function still() {   // reduced motion: one calm frame of each
        drawField(0);
        drawHero(0.75);
        if (gen) { demo.start = -(TYPE + THINK + 1); drawGen(0); promptEl.textContent = DEMOS[0].text; genTag.textContent = '3D preview'; }
        drawForm(1.5);
    }
    if (reduce) { still(); return; }

    var t0 = performance.now();
    function loop(now) {
        var t = (now - t0) / 1000;
        if (!document.hidden) {
            drawField(now);
            if (visible.hero) { drawHero(t); }
            if (visible.gen) { drawGen(t); }
            if (visible.form) { drawForm(t); }
        }
        requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
})();
