// Landing page (welcome.html) for visitors who are not signed in.
//   - the moving background: a few hundred streaks that drift along a slow flow field in brand blue and
//     orange, swirl away from the pointer and scatter on a click or tap. One canvas, a handful of draw
//     calls per frame, fewer streaks on slow devices. It keeps moving (slower) with reduced motion, like
//     the site's loaders.
//   - a soft glow that follows the pointer (transform only, no repaint of the page)
//   - the motion engine clips play only while on screen
//   - sign up / sign in through the site's account window (scripts/account.js); once signed in the
//     visitor goes on to the page they first asked for (?next=) or the app
(function () {
    'use strict';
    var doc = document.documentElement;
    doc.classList.add('wl-js');
    var reduce = (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) || document.documentElement.classList.contains('a11y-reduce-motion');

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
    document.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('[data-wl]');
        if (!b) { return; }
        var mode = b.getAttribute('data-wl');
        if (mode === 'app') { location.href = nextPage(); return; }
        if (window.CogniAccount && window.CogniAccount.open) { window.CogniAccount.open(mode === 'login' ? 'login' : 'signup'); }
        // a sport tile: sign-up opens with that sport already chosen (one less decision)
        var sp = b.getAttribute('data-sport');
        var sel = sp && document.querySelector('#accountModal select[name="sport"]');
        if (sel) {
            sel.value = sp; sel.dispatchEvent(new Event('change', { bubbles: true }));
            var sub = document.querySelector('#accountModal .acct-sub');
            if (sub && sp !== '__other__') { sub.textContent = 'Free. Your ' + sp.toLowerCase() + ' coach plans your first session as soon as you are in.'; }
        }
    });
    window.addEventListener('cognicoach:account', function (e) {
        if (e.detail && e.detail.signedIn) { setTimeout(function () { location.replace(nextPage()); }, 900); }
    });
    // already signed in (for example came back to this page): the buttons open the app instead
    if (signedIn()) {
        document.querySelectorAll('[data-wl="signup"]').forEach(function (b) {
            b.setAttribute('data-wl', 'app');
            if (b.classList.contains('wl-sp')) { return; }
            b.innerHTML = 'Open CogniCoach <span aria-hidden="true">&rarr;</span>';
        });
        document.querySelectorAll('[data-wl="login"]').forEach(function (b) { b.hidden = true; });
    }

    // ------------------------------------------------------------ sticky call to action on phones
    // shows once the hero's buttons have scrolled away, hides again over the sport picker and the final call (they have their own)
    (function () {
        var bar = document.getElementById('wlDock');
        if (!bar || !('IntersectionObserver' in window)) { return; }
        var seen = {};
        var watch = [document.querySelector('.wl-hero .wl-cta-row'), document.querySelector('.wl-pick-grid'), document.querySelector('.wl-final'), document.querySelector('.wl-intro'), document.querySelector('.wl-foot')].filter(Boolean);
        var io = new IntersectionObserver(function (es) {
            es.forEach(function (e) { seen[watch.indexOf(e.target)] = e.isIntersecting; });
            var any = Object.keys(seen).some(function (k) { return seen[k]; });
            bar.classList.toggle('is-on', !any && scrollY > 200);
        });
        watch.forEach(function (el) { io.observe(el); });
    })();

    // ------------------------------------------------------------ pointer
    var W = innerWidth, H = innerHeight;
    var ptr = { x: W * 0.6, y: H * 0.4, tx: W * 0.6, ty: H * 0.4, last: -1e9 };
    window.addEventListener('pointermove', function (e) { ptr.tx = e.clientX; ptr.ty = e.clientY; ptr.last = performance.now(); }, { passive: true });
    window.addEventListener('pointerdown', function (e) { ptr.tx = e.clientX; ptr.ty = e.clientY; ptr.last = performance.now(); burst(e.clientX, e.clientY); }, { passive: true });
    var glow = document.getElementById('wlGlow');

    // ------------------------------------------------------------ background streaks
    var cv = document.getElementById('wlField');
    var ctx = cv && cv.getContext('2d');
    var P = [], want = 0, dpr = 1;
    var SPEED = reduce ? 0.35 : 1;
    function spawn(p, anywhere) {
        p.x = Math.random() * W; p.y = anywhere ? Math.random() * H : (Math.random() < 0.5 ? -10 : H + 10);
        p.vx = 0; p.vy = 0; p.s = 0.6 + Math.random() * 0.9; p.c = Math.random() < 0.58 ? 0 : 1;
        return p;
    }
    function size() {
        if (!ctx) { return; }
        W = innerWidth; H = innerHeight;
        dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        want = Math.max(80, Math.min(240, Math.round(W * H / 7500)));
        while (P.length < want) { P.push(spawn({}, true)); }
        P.length = want;
    }
    function burst(x, y) {
        for (var i = 0; i < P.length; i++) {
            var dx = P[i].x - x, dy = P[i].y - y, d = Math.sqrt(dx * dx + dy * dy) || 1;
            if (d < 260) { var k = (1 - d / 260) * 9; P[i].vx += dx / d * k; P[i].vy += dy / d * k; }
        }
    }
    var lastScroll = window.scrollY;
    var COLORS = ['rgba(5,155,255,0.55)', 'rgba(255,109,5,0.55)', 'rgba(150,215,255,0.95)', 'rgba(255,170,100,0.95)'];
    function frame(t, dt) {
        // with no mouse (phones), the swirl point wanders slowly by itself
        if (t - ptr.last > 3500) {
            ptr.tx = W * (0.5 + 0.35 * Math.sin(t * 0.00018)); ptr.ty = H * (0.45 + 0.3 * Math.sin(t * 0.00027 + 1));
        }
        ptr.x += (ptr.tx - ptr.x) * 0.1; ptr.y += (ptr.ty - ptr.y) * 0.1;
        if (glow) { glow.style.transform = 'translate3d(' + ptr.x.toFixed(1) + 'px,' + ptr.y.toFixed(1) + 'px,0)'; }
        if (!ctx) { return; }
        var sc = window.scrollY, sdy = (sc - lastScroll) * 0.35; lastScroll = sc;
        var paths = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
        var R = 170, f = dt / 16.7;
        for (var i = 0; i < P.length; i++) {
            var p = P[i];
            var a = (Math.sin(p.x * 0.0032 + t * 0.00013) + Math.cos(p.y * 0.0041 - t * 0.0001)) * Math.PI * 0.9;
            var fx = Math.cos(a) * 1.1 * p.s, fy = Math.sin(a) * 1.1 * p.s - 0.25 * p.s;   // a gentle upward drift
            var dx = p.x - ptr.x, dy = p.y - ptr.y, d2 = dx * dx + dy * dy, near = 0;
            if (d2 < R * R) {
                var d = Math.sqrt(d2) || 1; near = 1 - d / R;
                fx += (dx / d * 2.2 - dy / d * 2.6) * near; fy += (dy / d * 2.2 + dx / d * 2.6) * near;   // push away and swirl
            }
            p.vx += (fx - p.vx) * 0.06 * f; p.vy += (fy - p.vy) * 0.06 * f;
            p.x += p.vx * SPEED * f; p.y += p.vy * SPEED * f - sdy;
            if (p.x < -20) { p.x = W + 15; } else if (p.x > W + 20) { p.x = -15; }
            if (p.y < -30) { spawn(p, false); p.y = H + 10; } else if (p.y > H + 30) { spawn(p, false); p.y = -10; }
            var k = 7 + near * 6, path = paths[p.c + (near > 0.25 ? 2 : 0)];
            path.moveTo(p.x - p.vx * k, p.y - p.vy * k);
            path.lineTo(p.x, p.y);
        }
        ctx.clearRect(0, 0, W, H);
        ctx.lineCap = 'round';
        for (var j = 0; j < 4; j++) { ctx.strokeStyle = COLORS[j]; ctx.lineWidth = j < 2 ? 1.6 : 2.2; ctx.stroke(paths[j]); }
    }
    size();
    var rt;
    window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(size, 150); });

    var prev = performance.now(), slow = 0;
    function loop(now) {
        var dt = Math.min(50, now - prev); prev = now;
        if (!document.hidden) {
            frame(now, dt);
            // a struggling device: fewer streaks
            slow = dt > 24 ? slow + 1 : Math.max(0, slow - 1);
            if (slow > 40 && P.length > 60) { P.length = Math.round(P.length * 0.7); slow = 0; }
        }
        requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);

    // ------------------------------------------------------------ motion engine clips: play while on screen
    var vids = document.querySelectorAll('.wl-clip video');
    if ('IntersectionObserver' in window && !reduce) {
        var vo = new IntersectionObserver(function (entries) {
            entries.forEach(function (en) {
                var v = en.target;
                if (en.isIntersecting) { v.preload = 'auto'; var pr = v.play(); if (pr && pr.catch) { pr.catch(function () {}); } } else { v.pause(); }
            });
        }, { threshold: 0.25 });
        vids.forEach(function (v) { vo.observe(v); });
    } else {
        // reduced motion: the clips wait for a tap
        vids.forEach(function (v) { v.controls = true; });
    }

    // ------------------------------------------------------------ cards tilt toward the mouse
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
    }

    // ------------------------------------------------------------ reveal sections as they scroll in
    if ('IntersectionObserver' in window && !reduce) {
        var io = new IntersectionObserver(function (entries) {
            entries.forEach(function (en) {
                if (!en.isIntersecting) { return; }
                var t = en.target;
                t.classList.add('in'); io.unobserve(t);
                // once it has landed, drop the reveal classes so hover effects use their own timing again
                t.addEventListener('transitionend', function done(e) {
                    if (e.target !== t || e.propertyName !== 'transform') { return; }
                    t.removeEventListener('transitionend', done);
                    t.classList.remove('wl-reveal', 'in'); t.style.transitionDelay = '';
                });
            });
        }, { rootMargin: '0px 0px -8% 0px' });
        document.querySelectorAll('.wl-section, .wl-card, .wl-clip, .wl-how li, .wl-final, .wl-vs-col').forEach(function (el, i) {
            if (el.getBoundingClientRect().top < innerHeight) { return; }   // already on screen: no hiding
            el.classList.add('wl-reveal');
            if (el.classList.contains('wl-card') || el.classList.contains('wl-clip') || el.tagName === 'LI') { el.style.transitionDelay = (i % 3) * 0.08 + 's'; }
            io.observe(el);
        });
    }

    // ------------------------------------------------------------ top bar: mark the section in view
    var navLinks = [].slice.call(document.querySelectorAll('.wl-top-links a[href^="#"]'));
    if (navLinks.length && 'IntersectionObserver' in window) {
        var byId = {};
        navLinks.forEach(function (a) { byId[a.getAttribute('href').slice(1)] = a; });
        var mark = function (id) { navLinks.forEach(function (a) { if (a === byId[id]) { a.setAttribute('aria-current', 'true'); } else { a.removeAttribute('aria-current'); } }); };
        var hero = document.querySelector('.wl-hero');
        // a section counts as "in view" when it crosses the middle of the screen; in the hero nothing is marked
        var so = new IntersectionObserver(function (entries) {
            entries.forEach(function (en) { if (en.isIntersecting) { mark(en.target === hero ? '' : en.target.id); } });
        }, { rootMargin: '-45% 0px -50% 0px' });
        Object.keys(byId).forEach(function (id) { var sec = document.getElementById(id); if (sec) { so.observe(sec); } });
        if (hero) { so.observe(hero); }
    }

    // ------------------------------------------------------------ hero numbers count up once
    // Screen readers get the final number straight away (a hidden copy); the counting copy is hidden from them.
    // Each number keeps its final width while it counts, so nothing beside it moves.
    var stats = document.querySelectorAll('.wl-stats b');
    if (stats.length && !reduce && window.requestAnimationFrame) {
        var countUp = function () {
            stats.forEach(function (b) {
                var txt = b.textContent.trim(), m = txt.match(/^(\d+)(.*)$/);
                if (!m || +m[1] < 2) { return; }
                var end = +m[1], tail = m[2];
                b.style.minWidth = b.getBoundingClientRect().width + 'px';
                var sr = document.createElement('span'); sr.className = 'wl-sr'; sr.textContent = txt;
                b.parentNode.insertBefore(sr, b); b.setAttribute('aria-hidden', 'true');
                var t0 = 0, dur = 1300;
                var tick = function (t) {
                    if (!t0) { t0 = t; }
                    var k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
                    b.textContent = Math.round(end * e) + (k >= 1 ? tail : '');
                    if (k < 1) { requestAnimationFrame(tick); }
                };
                b.textContent = '0'; requestAnimationFrame(tick);
            });
        };
        var go = function () { setTimeout(countUp, 250); };
        if (document.fonts && document.fonts.ready) { document.fonts.ready.then(go, go); } else { go(); }
    }

    // ------------------------------------------------------------ before the 3D arrives (slow network)
    // the final logo starts as the CSS 3D whistle; welcome-3d.js fades it out once its WebGL logo draws
    var logoHost = document.getElementById('wlLogo');
    if (logoHost && window.CogniBrand) { window.CogniBrand.mount(logoHost); }

    // ------------------------------------------------------------ the Athlete Card turns on a sideways drag or the arrow keys
    // Only the turn changes (its tilt stays the same); 5 s after a turn it eases back; the sheen slides with the turn.
    var acard = document.getElementById('wlCard');
    if (acard) {
        var acInner = acard.querySelector('.wl-acard-card'), acSheen = acard.querySelector('.wl-acard-sheen');
        var acYaw = -18, acDrag = null, acHome = null;
        // left alone for 5 seconds after a turn, the card eases back to where it started
        var acRest = function () { clearTimeout(acHome); acHome = setTimeout(function () { if (!acDrag) { acSet(-18); } }, 5000); };
        var acSet = function (v, instant) {
            acYaw = Math.max(-40, Math.min(40, v));
            acInner.style.transition = instant ? 'none' : '';
            acInner.style.transform = 'rotateX(9deg) rotateY(' + acYaw.toFixed(1) + 'deg)';
            if (acSheen) { acSheen.style.backgroundPosition = (50 - acYaw * 1.55).toFixed(1) + '% 0'; }
        };
        var acDone = function () {
            if (!acDrag) { return; }
            acDrag = null; acard.classList.remove('is-drag'); acInner.style.transition = '';
            acRest();
        };
        acard.addEventListener('pointerdown', function (e) {
            if (e.button) { return; }
            acDrag = { x: e.clientX, yaw: acYaw };
            acard.classList.add('is-drag');
            try { acard.setPointerCapture(e.pointerId); } catch (er) {}
        });
        acard.addEventListener('pointermove', function (e) {
            if (!acDrag) { return; }
            acSet(acDrag.yaw + (e.clientX - acDrag.x) * 0.32, true);
            acard.classList.add('wl-touched');
        });
        acard.addEventListener('pointerup', acDone);
        acard.addEventListener('pointercancel', acDone);
        acard.addEventListener('lostpointercapture', acDone);
        acard.addEventListener('keydown', function (e) {
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') { return; }
            e.preventDefault();
            acSet(acYaw + (e.key === 'ArrowLeft' ? -10 : 10));
            acard.classList.add('wl-touched');
            acRest();
        });
        acard.addEventListener('dragstart', function (e) { e.preventDefault(); });
    }

    // ------------------------------------------------------------ a real app screen, full length, in a phone you can scroll
    // The hero phones (3D or flat) and the Workout / Drill / Recap buttons open it.
    var SCREENS = {
        home: { title: 'Workout screen', h: 6009, src: 'assets/welcome/screen-home.webp',
            note: 'Where every session starts: the coach’s plan for today, how you feel, and changes to today’s workout.',
            alt: 'The whole workout screen: Start a workout with the coach’s plan for today (shooting, 30 minutes), how you feel today, change today’s workout, training guides by sport, common questions and your week in 3D.' },
        session: { title: 'A drill in progress', h: 4610, src: 'assets/welcome/screen-session.webp',
            note: 'Drill 2 of 6, written by the coach for a guard working on shooting.',
            alt: 'The whole drill screen: drill 2 of 6, Blitz-Release Gate Drill, written for a guard working on shooting, with the steps, coach cues, the timer, an interval timer, the hands-free coach and the session in 3D.' },
        recap: { title: 'Session recap', h: 3966, src: 'assets/welcome/screen-recap.webp',
            note: 'What you see when the last drill ends.',
            alt: 'The whole recap: session complete, 6 of 6 drills, 30 minutes, XP and Grit earned, a note from the coach, how hard the session was, what the coach learned and your workout in 3D.' }
    };
    var dlg = document.getElementById('wlScreen');
    if (dlg && typeof dlg.showModal === 'function') {
        var dImg = document.getElementById('wlScreenImg'), dScroll = dlg.querySelector('.wl-screen-scroll'), opener = null;
        var show = function (key) {
            var S = SCREENS[key]; if (!S) { return; }
            document.getElementById('wlScreenTitle').textContent = S.title;
            document.getElementById('wlScreenNote').textContent = S.note;
            dImg.alt = S.alt; dImg.height = S.h; dImg.src = S.src;
            dScroll.scrollTop = 0;
            dlg.querySelectorAll('.wl-screen-tabs button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-screen') === key ? 'true' : 'false'); });
        };
        var open = function (key, from) {
            show(key);
            opener = from || document.activeElement;
            document.documentElement.classList.add('wl-screen-on');
            dlg.showModal();
            dScroll.focus({ preventScroll: true });
        };
        dlg.addEventListener('close', function () {
            document.documentElement.classList.remove('wl-screen-on');
            if (opener && opener.focus) { try { opener.focus({ preventScroll: true }); } catch (e) {} }
        });
        dlg.addEventListener('click', function (e) {
            if (e.target === dlg || e.target.closest('[data-screen-close]')) { dlg.close(); return; }
            var b = e.target.closest('.wl-screen-tabs button'); if (b) { show(b.getAttribute('data-screen')); dScroll.focus({ preventScroll: true }); }
        });
        document.querySelectorAll('.wl-screen-open button').forEach(function (b) { b.addEventListener('click', function () { open(b.getAttribute('data-screen'), b); }); });
        // the flat phones (no 3D) open with a click as well
        [['.wl-phone-l', 'session'], ['.wl-phone-c', 'home'], ['.wl-phone-r', 'recap']].forEach(function (x) {
            var f = document.querySelector(x[0]); if (f) { f.addEventListener('click', function () { open(x[1]); }); }
        });
        window.CogniScreens = { open: open };
    }

    // ------------------------------------------------------------ scroll effects
    // ------------------------------------------------------------ scroll intro: the session dial
    // By progress ip through the pinned stretch: 0-0.26 the ring of sports turns and stops on basketball (picked from
    // 0.2); 0-0.55 the camera rises from a low angle to straight above; 0.32-0.54 the dial fills to 45 minutes; 0.58-0.74
    // it splits into the session's blocks; 0.8-0.96 the view dives through the middle; the last 7% fades to the page.
    // With the device's reduced-motion setting (html.wl-intro-soft) it all still runs, as it moves only while you scroll,
    // except the dive. With the app's own Reduce motion setting (html.wl-intro-calm) the steps still follow the scroll,
    // but nothing moves: CSS drops the
    // camera, the turn, the split and the dive, and the lines only fade.
    var root = document.documentElement;
    var clamp01 = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };
    var ease = function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
    var lerp = function (a, b, t) { return a + (b - a) * t; };
    var intro = root.classList.contains('wl-intro-live') ? document.querySelector('.wl-intro') : null;
    var introLines = intro ? [].slice.call(intro.querySelectorAll('.wl-intro-lines p')) : [], introLine = 0;
    var dialFill = intro && intro.querySelector('.wl-dial-fill'), dialNum = intro && intro.querySelector('.wl-dial-num'), dialLines = intro && intro.querySelector('.wl-intro-lines');
    var calm = root.classList.contains('wl-intro-calm'), soft = root.classList.contains('wl-intro-soft'), lastMin = -1;
    var heroEl = document.getElementById('start'), lastHand = -1;
    var setHand = function (f) {
        if (f === lastHand) { return; }
        lastHand = f;
        intro.style.setProperty('--fade', f.toFixed(3));
        intro.classList.toggle('is-done', f >= 1);
        if (heroEl) { heroEl.style.opacity = f >= 1 ? '' : f.toFixed(3); }
    };
    var introFrame = function (vh) {
        var ir = intro.getBoundingClientRect(), irun = ir.height - vh;
        if (ir.bottom < -20 || irun <= 0) { setHand(1); return; }
        var ip = clamp01(-ir.top / irun), st = intro.style;
        // the hero sits under the last screen of the pin (see welcome.css): cross-fade dial out, hero in
        setHand(clamp01((ip - 0.86) / 0.14));
        // before the pin reaches the top, its foot is below the window by the top bar's height: lift the Skip link and cue
        st.setProperty('--lift', Math.max(0, Math.round(ir.top)) + 'px');
        var minr = clamp01((ip - 0.32) / 0.22), mins = 45 * ease(minr), zt = calm || soft ? 0 : ease(clamp01((ip - 0.8) / 0.16));
        st.setProperty('--ip', ip.toFixed(4));
        st.setProperty('--tilt', (calm ? 0 : lerp(58, 0, ease(clamp01(ip / 0.55)))).toFixed(2) + 'deg');
        st.setProperty('--rot', (calm ? 0 : lerp(216, 0, ease(clamp01(ip / 0.26)))).toFixed(2) + 'deg');
        st.setProperty('--pick', clamp01((ip - 0.2) / 0.08).toFixed(3));
        st.setProperty('--minr', minr.toFixed(3));
        st.setProperty('--split', ease(clamp01((ip - 0.58) / 0.16)).toFixed(3));
        st.setProperty('--zoom', lerp(1, 9, zt * zt).toFixed(3));
        st.setProperty('--zoom-out', (zt * 4).toFixed(3));
        dialFill.setAttribute('stroke-dasharray', mins.toFixed(2) + ' 60');
        var m = Math.round(mins);
        if (m !== lastMin) { lastMin = m; dialNum.textContent = m; }
        var li = ip < 0.3 ? 0 : ip < 0.56 ? 1 : 2;
        if (li !== introLine) { introLine = li; introLines.forEach(function (el, i) { el.classList.toggle('is-on', i === li); el.classList.toggle('is-past', i < li); }); }
        dialLines.classList.toggle('is-gone', ip > 0.8);
    };
    if (intro && dialFill && window.requestAnimationFrame) {
        var introTick = false;
        var introRun = function () { introTick = false; introFrame(window.innerHeight || 800); };
        var introOn = function () { if (!introTick) { introTick = true; window.requestAnimationFrame(introRun); } };
        window.addEventListener('scroll', introOn, { passive: true });
        window.addEventListener('resize', introOn);
        introRun();
        // tabbing into the hero while it is still faded under the dial: jump to where it stands in full
        if (heroEl) { heroEl.addEventListener('focusin', function () { if (lastHand < 1) { window.scrollTo({ top: heroEl.getBoundingClientRect().top + window.pageYOffset, behavior: 'instant' }); } }); }
    }

    // Skip intro: jump straight to the hero (a smooth scroll would race through the whole dial) and move focus there
    var skip = document.querySelector('.wl-intro-skip'), heroStart = document.getElementById('start');
    if (skip && heroStart) {
        skip.addEventListener('click', function (e) {
            e.preventDefault();
            window.scrollTo({ top: heroStart.getBoundingClientRect().top + window.pageYOffset - (parseFloat(getComputedStyle(heroStart).scrollMarginTop) || 0), behavior: 'instant' });
            heroStart.focus({ preventScroll: true });
        });
    }

    // The scroll-linked parallax below moves only while you scroll, so like the intro it runs with the device's
    // reduced-motion setting too; only the app's own Reduce motion setting turns it off. One rAF-throttled handler:
    // the hero words drift up faster than the phones; the motion clips move at different speeds.
    if (!root.classList.contains('a11y-reduce-motion') && window.requestAnimationFrame) {
        var hero = document.querySelector('.wl-hero'), clips = document.querySelector('.wl-clips');
        var ticking = false;
        root.classList.add('wl-par');
        var frame = function () {
            ticking = false;
            var vh = window.innerHeight || 800;
            if (hero) { root.style.setProperty('--hy', clamp01(-hero.getBoundingClientRect().top / vh).toFixed(3)); }
            if (clips) {
                var r = clips.getBoundingClientRect();
                if (r.bottom > -100 && r.top < vh + 100) { clips.style.setProperty('--py', Math.max(-1, Math.min(1, ((r.top + r.height / 2) - vh / 2) / vh)).toFixed(3)); }
            }
        };
        var onScroll = function () { if (!ticking) { ticking = true; window.requestAnimationFrame(frame); } };
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', onScroll);
        frame();
    }
})();
