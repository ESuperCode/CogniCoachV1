// ==========================================================================
// Ask your coach: a question box ([data-ask-coach], on the guides) answered by the motion Worker's
// POST /ask (gpt-5.6-luna at minimal effort: a few hundred tokens per answer).
//   - sends what the coach knows (scripts/coach-profile.js context: profile, goals, program, tests,
//     form checks, next game, competition notes), so the answer is personal
//   - the answer can point to one guide or program on this site (#askOptions, written by the builder)
//   - recent questions are remembered by the coach (cognicoach-coach.asks), so drills and Competition
//     Mode know what the athlete is curious about
// ==========================================================================
(function () {
    'use strict';
    var params = new URLSearchParams(location.search);
    var API = (params.get('motionApi') || 'https://cognicoach-motion.bodhishanbhag.workers.dev').replace(/\/$/, '');

    function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function sport() { try { return (JSON.parse(localStorage.getItem('cognicoach-profile') || '{}') || {}).defaultSport || ''; } catch (e) { return ''; } }
    function options() { try { return JSON.parse((document.getElementById('askOptions') || {}).textContent || '[]'); } catch (e) { return []; } }
    function remember(q) {
        var CP = window.CogniCoachProfile;
        if (!CP || !CP.load || !CP.save) { return; }
        try {
            var c = CP.load();
            if (c.learn === false) { return; }
            c.asks = (Array.isArray(c.asks) ? c.asks : []).filter(function (a) { return a && a.q !== q; }).concat([{ q: q.slice(0, 160), t: Date.now() }]).slice(-5);
            CP.save(c);
        } catch (e) {}
    }

    function wire(host) {
        if (!host || host.getAttribute('data-wired')) { return; }
        host.setAttribute('data-wired', '1');
        var form = host.querySelector('.ask-form'), ta = host.querySelector('textarea'), go = host.querySelector('.ask-go'), out = host.querySelector('.ask-out');
        var busy = false;
        function submit() {
            var q = ta.value.trim();
            if (busy) { return; }
            if (q.length < 3) { out.innerHTML = '<p class="ask-err">Type a question first.</p>'; ta.focus(); return; }
            busy = true;
            // aria-disabled, not disabled: a disabled button drops keyboard focus out of the coach panel
            go.setAttribute('aria-disabled', 'true'); go.textContent = 'Thinking...';
            host.setAttribute('aria-busy', 'true');
            var sp = sport(), athlete = '';
            try { athlete = window.CogniCoachProfile ? window.CogniCoachProfile.context(sp) : ''; } catch (e) {}
            // the Worker reads at most 30 options: send the 30 that fit this question and sport best
            var qWords = (q + ' ' + sp).toLowerCase().split(/[^a-z0-9]+/).filter(function (w) { return w.length > 3; });
            var scored = options().map(function (o, i) {
                var t = String(o.title || '').toLowerCase() + ' ' + String(o.id || '').replace(/-/g, ' ');
                var sc = qWords.reduce(function (n, w) { return n + (t.indexOf(w.slice(0, 5)) >= 0 ? 1 : 0); }, 0);
                return { o: o, sc: sc, i: i };
            }).sort(function (a, b) { return b.sc - a.sc || a.i - b.i; });
            var opts = scored.slice(0, 30).map(function (x) { return x.o; });
            // if the coach cannot answer, these pages on the site are the next best thing
            var near = scored.filter(function (x) { return x.sc > 0 && x.o.url; }).slice(0, 3).map(function (x) { return x.o; });
            var ctrl = window.AbortController ? new AbortController() : null;
            var timer = setTimeout(function () { if (ctrl) { ctrl.abort(); } }, 12000);
            fetch(API + '/ask', {
                method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctrl ? ctrl.signal : undefined,
                body: JSON.stringify({ question: q, sport: sp, athlete: athlete, page: document.title.replace(/\s*\|.*$/, ''), options: opts.map(function (o) { return { id: o.id, title: o.title }; }) })
            }).then(function (r) {
                return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok) { throw new Error(d.detail || ('HTTP ' + r.status)); } return d; });
            }).then(function (d) {
                remember(q);
                var link = opts.filter(function (o) { return o.id === d.suggest; })[0];
                var item = document.createElement('div');
                item.className = 'ask-answer';
                item.innerHTML = '<p class="ask-q"><span class="a11y-sr-only">You asked: </span>' + esc(q) + '</p>' +
                    '<p class="ask-a">' + esc(d.answer) + '</p>' +
                    (d.steps && d.steps.length ? '<ol class="ask-steps">' + d.steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>' : '') +
                    (link ? '<p class="ask-link">Read more: <a href="' + esc(link.url) + '">' + esc(link.title) + '</a></p>' : '') +
                    '<p class="ask-note">AI answer, general advice only. For pain or health worries, talk to a coach or doctor.</p>';
                var err = out.querySelector('.ask-err');
                if (err) { err.remove(); }
                out.insertBefore(item, out.firstChild);
                ta.value = '';
            }).catch(function (e) {
                var msg = e && e.name === 'AbortError' ? 'Your coach took too long to answer. Try again.' :
                    (e && /limit|too many/i.test(e.message || '') ? e.message : 'Your coach could not answer just now. Check your connection and try again.');
                var old = out.querySelector('.ask-err');
                if (old) { old.remove(); }
                out.insertAdjacentHTML('afterbegin', '<div class="ask-err"><p>' + esc(msg) + '</p>' + (near.length
                    ? '<p>These may help now:</p><ul>' + near.map(function (o) { return '<li><a href="' + esc(o.url) + '">' + esc(o.title) + '</a></li>'; }).join('') + '</ul>'
                    : '<p><a href="guides.html">Browse the training guides</a></p>') + '</div>');
            }).then(function () {
                clearTimeout(timer);
                busy = false;
                go.removeAttribute('aria-disabled'); go.textContent = 'Ask';
                host.removeAttribute('aria-busy');
            });
        }
        form.addEventListener('submit', function (e) { e.preventDefault(); submit(); });
        ta.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); } });
        // the box grows with the question, so a long one is never cut off
        var grow = function () { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight + 2, 220) + 'px'; };
        ta.addEventListener('input', grow);
        ta._grow = grow;
        host.addEventListener('click', function (e) {
            var b = e.target.closest('[data-ask-example]');
            if (!b) { return; }
            ta.value = b.textContent;
            grow();
            submit();
        });
    }
    function init() {
        document.querySelectorAll('[data-ask-coach]').forEach(wire);
        // guides.html?ask (the Ask tab) focuses the box; ?ask=<question> (from search) asks it right away
        if (params.has('ask')) {
            var host = document.querySelector('[data-ask-coach]');
            if (!host) { return; }
            var ta = host.querySelector('textarea'), q = (params.get('ask') || '').trim().slice(0, 500);
            host.scrollIntoView({ block: 'start' });
            ta.focus({ preventScroll: true });
            if (q) { ta.value = q; if (ta._grow) { ta._grow(); } host.querySelector('.ask-form').requestSubmit ? host.querySelector('.ask-form').requestSubmit() : host.querySelector('.ask-go').click(); }
        }
    }
    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', init); } else { init(); }
    window.CogniAsk = { wire: wire };
})();
