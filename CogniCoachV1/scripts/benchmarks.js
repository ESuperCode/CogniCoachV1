// ==========================================================================
// Your tests: log a jump, a sprint time, push-ups... and watch the numbers move.
//   - a fixed list of common tests (plus your own), each with how to do it
//   - one tile per test: latest result, change since your first one, best, a small trend line
//     (hover a point for its date and value) and every result in a table (keyboard and screen reader)
//   - [data-tests] hosts render the tiles (Dashboard > Stats); any [data-test-log="<id>"] button
//     opens the log dialog (the program card, the recap and the tiles use it)
//   - training programs name their tests (scripts/programs.js shows first -> latest)
// localStorage['cognicoach-tests'] = { entries: [{ id, test, value, at }], custom: [{ id, name, unit, better }], units: { length }, removed: [id] }
// Values are stored in cm (length), seconds (time, duration) or a count; synced like history (scripts/account.js).
// ==========================================================================
(function () {
    'use strict';
    // usual ranges in stored units (cm, seconds, counts), only for a gentle "check the unit" note
    var USUAL = { 'vertical-jump': [8, 110], 'broad-jump': [50, 360], 'sprint-10m': [1.4, 4], 'sprint-20m': [2.5, 6], 'dash-40yd': [4, 10],
        'pro-agility': [3.8, 9], 'lane-agility': [9, 20], 'spider': [12, 30], 'mile': [240, 1200], 'push-ups': [0, 150], 'plank': [5, 900] };
    var KEY = 'cognicoach-tests';
    var TESTS = [
        { id: 'vertical-jump', name: 'Vertical jump', kind: 'length', better: 'higher', group: 'Power', how: 'Stand side-on to a wall and mark your standing reach. Jump from both feet and touch as high as you can. The gap is your jump. Best of 3.' },
        { id: 'broad-jump', name: 'Standing broad jump', kind: 'length', better: 'higher', group: 'Power', how: 'Feet behind a line, swing your arms and jump forward. Stick the landing and measure to the back of your heels. Best of 3.' },
        { id: 'sprint-10m', name: '10 m sprint', kind: 'time', better: 'lower', group: 'Speed', how: 'Standing start, 10 m. A friend starts the watch on your first movement, or film it and count frames. Best of 3, full rest.' },
        { id: 'sprint-20m', name: '20 m sprint', kind: 'time', better: 'lower', group: 'Speed', how: 'Standing start, 20 m, timed from your first movement. Best of 3 with full rest.' },
        { id: 'dash-40yd', name: '40-yard dash', kind: 'time', better: 'lower', group: 'Speed', how: 'Three-point or two-point start, 40 yards, timed from your first movement. Best of 2.' },
        { id: 'pro-agility', name: '5-10-5 shuttle', kind: 'time', better: 'lower', group: 'Agility', how: 'Start on the middle line, sprint 5 yards one way, 10 back, 5 to the middle. Touch each line. Best of 2, one each way.' },
        { id: 'lane-agility', name: 'Lane agility (basketball)', kind: 'time', better: 'lower', group: 'Agility', how: 'Around the key: sprint, slide, backpedal, slide, then back the other way. Best of 2.' },
        { id: 'spider', name: 'Spider drill (court sprint)', kind: 'time', better: 'lower', group: 'Agility', how: 'From the middle of the baseline, touch the five lines of your half (corners, T and middle) and come back after each. Best of 2.' },
        { id: 'mile', name: '1 mile run', kind: 'duration', better: 'lower', group: 'Endurance', how: 'Four laps of a 400 m track (or 1.6 km) at your best steady pace.' },
        { id: 'push-ups', name: 'Push-ups in a row', kind: 'reps', unit: 'reps', better: 'higher', group: 'Strength', how: 'Chest to a fist-height from the floor, body straight. Stop when your form breaks.' },
        { id: 'plank', name: 'Plank hold', kind: 'duration', better: 'higher', group: 'Strength', how: 'Forearms down, body in a straight line. Stop when your hips sag or lift.' },
        { id: 'free-throws', name: 'Free throws (makes of 20)', kind: 'reps', unit: 'of 20', better: 'higher', group: 'Sport skills', how: '20 free throws in sets of two, walking to the baseline and back between sets.' },
        { id: 'five-spot', name: 'Five-spot shooting (makes of 50)', kind: 'reps', unit: 'of 50', better: 'higher', group: 'Sport skills', how: '10 catch-and-shoot attempts from each of the five spots. Count the makes.' },
        { id: 'juggling', name: 'Juggling record (soccer)', kind: 'reps', unit: 'touches', better: 'higher', group: 'Sport skills', how: 'Most touches in a row without the ball hitting the ground. Best of 3 tries.' },
        { id: 'serve-in', name: 'First serves in (of 20)', kind: 'reps', unit: 'of 20', better: 'higher', group: 'Sport skills', how: '20 first serves at match pace, 10 to each side. Count the ones that land in.' }
    ];
    var SUGGEST = { basketball: ['vertical-jump', 'free-throws', 'lane-agility'], soccer: ['sprint-10m', 'juggling', 'pro-agility'], tennis: ['spider', 'serve-in', 'sprint-10m'],
        football: ['dash-40yd', 'pro-agility', 'vertical-jump'], volleyball: ['vertical-jump', 'broad-jump', 'push-ups'], rugby: ['sprint-10m', 'pro-agility', 'push-ups'],
        running: ['sprint-20m', 'mile', 'broad-jump'], hockey: ['broad-jump', 'sprint-10m', 'push-ups'], lacrosse: ['sprint-10m', 'pro-agility', 'push-ups'], softball: ['sprint-20m', 'broad-jump', 'push-ups'], pickleball: ['serve-in', 'pro-agility', 'sprint-10m'], badminton: ['spider', 'pro-agility', 'serve-in'] };
    var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function ic(n, s) { return window.CogniIcons ? window.CogniIcons.svg(n, { size: s || 16 }) : ''; }
    function load() {
        var s;
        try { s = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { s = {}; }
        s.entries = Array.isArray(s.entries) ? s.entries.filter(function (x) { return x && x.test && isFinite(x.value); }) : [];
        s.custom = Array.isArray(s.custom) ? s.custom : [];
        s.units = s.units || {};
        s.removed = Array.isArray(s.removed) ? s.removed : [];   // ids of removed results, so a sync does not bring them back
        if (!s.units.length) { s.units.length = /^en-(US|LR|MM)$/i.test(navigator.language || '') ? 'in' : 'cm'; }
        return s;
    }
    function save(s) {
        try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
        try { document.dispatchEvent(new CustomEvent('cognicoach:tests')); } catch (e) {}
        paint();
    }
    function def(id, s) {
        var t = TESTS.filter(function (x) { return x.id === id; })[0];
        if (t) { return t; }
        var c = (s || load()).custom.filter(function (x) { return x.id === id; })[0];
        return c ? { id: c.id, name: c.name, kind: 'custom', unit: c.unit, better: c.better === 'lower' ? 'lower' : 'higher', group: 'Your own', how: '' } : null;
    }
    function dayLabel(iso) { var d = new Date(iso); return d.getDate() + ' ' + MONTHS[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''); }
    function today() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

    // ------------------------------------------------------------------ units
    function fmt(t, v, s) {
        if (t.kind === 'length') {
            return (s || load()).units.length === 'in' ? (Math.round(v / 2.54 * 10) / 10) + ' in' : Math.round(v) + ' cm';
        }
        if (t.kind === 'time') { return v.toFixed(2) + ' s'; }
        if (t.kind === 'duration') { var m = Math.floor(v / 60), sec = Math.round(v % 60); if (sec === 60) { m++; sec = 0; } return m ? m + ':' + String(sec).padStart(2, '0') : sec + ' s'; }
        return (Math.round(v * 10) / 10) + (t.unit ? ' ' + t.unit : '');
    }
    function fmtDelta(t, d, s) {
        var sign = d > 0 ? '+' : d < 0 ? '-' : '';
        var a = Math.abs(d);
        if (t.kind === 'length') { return sign + ((s || load()).units.length === 'in' ? (Math.round(a / 2.54 * 10) / 10) + ' in' : Math.round(a) + ' cm'); }
        if (t.kind === 'time') { return sign + a.toFixed(2) + ' s'; }
        if (t.kind === 'duration') { return sign + (a >= 60 ? Math.floor(a / 60) + ':' + String(Math.round(a % 60)).padStart(2, '0') : Math.round(a) + ' s'); }
        return sign + (Math.round(a * 10) / 10) + (t.unit && !/^of /.test(t.unit) ? ' ' + t.unit : '');
    }
    // text the athlete typed -> stored value, or NaN
    function parse(t, text, unit) {
        text = String(text || '').trim().replace(',', '.');
        if (!text) { return NaN; }
        if (t.kind === 'duration') {
            var m = /^(\d+):(\d{1,2}(?:\.\d+)?)$/.exec(text);
            if (m) { return Number(m[1]) * 60 + Number(m[2]); }
        }
        var v = Number(text);
        if (!isFinite(v) || v < 0) { return NaN; }
        if (t.kind === 'length' && unit === 'in') { v = v * 2.54; }
        return v;
    }

    // ------------------------------------------------------------------ results
    function results(id, s) { return (s || load()).entries.filter(function (x) { return x.test === id; }).sort(function (a, b) { return new Date(a.at) - new Date(b.at); }); }
    function summary(id, s) {
        s = s || load();
        var t = def(id, s), r = results(id, s);
        if (!t || !r.length) { return null; }
        var better = function (a, b) { return t.better === 'lower' ? a < b : a > b; };
        var best = r.reduce(function (a, x) { return better(x.value, a.value) ? x : a; }, r[0]);
        var first = r[0], latest = r[r.length - 1], d = latest.value - first.value;
        return { test: t, list: r, first: first, latest: latest, best: best, delta: d, improved: r.length > 1 && better(latest.value, first.value), worse: r.length > 1 && better(first.value, latest.value),
            text: fmt(t, latest.value, s), firstText: fmt(t, first.value, s), bestText: fmt(t, best.value, s), deltaText: fmtDelta(t, d, s) };
    }

    // ------------------------------------------------------------------ tiles
    function spark(sm) {
        var pts = sm.list.slice(-12), W = 220, H = 48, P = 7;
        var vals = pts.map(function (x) { return x.value; }), lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
        if (hi === lo) { hi = lo + 1; lo = lo - 1; }
        var xy = pts.map(function (x, i) { return [P + (pts.length === 1 ? (W - 2 * P) / 2 : i * (W - 2 * P) / (pts.length - 1)), P + (1 - (x.value - lo) / (hi - lo)) * (H - 2 * P)]; });
        var d = xy.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' ');
        return '<div class="tst-spark" data-points="' + esc(JSON.stringify(pts.map(function (x, i) { return [xy[i][0] / W, xy[i][1] / H, dayLabel(x.at) + ' · ' + fmt(sm.test, x.value)]; }))) + '">' +
            '<svg viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true" focusable="false">' +
            '<path d="' + d + '" fill="none" stroke="#8db4e4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
            xy.slice(0, -1).map(function (p) { return '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="3" fill="#8db4e4"/>'; }).join('') +
            '<circle cx="' + xy[xy.length - 1][0].toFixed(1) + '" cy="' + xy[xy.length - 1][1].toFixed(1) + '" r="4.5" fill="#1a6dcc" stroke="#fff" stroke-width="2"/>' +
            '</svg><div class="tst-tip" hidden></div></div>';
    }
    function tile(sm) {
        var t = sm.test, n = sm.list.length;
        var delta = n < 2 ? '<span class="tst-delta">First result · test again in a few weeks</span>'
            : sm.delta === 0 ? '<span class="tst-delta">No change since ' + dayLabel(sm.first.at) + '</span>'
            : '<span class="tst-delta ' + (sm.improved ? 'tst-good' : 'tst-bad') + '">' + ic(sm.improved ? 'trend-up' : 'trend-down', 16) + ' ' + esc(sm.deltaText) + ' since ' + dayLabel(sm.first.at) + (sm.improved ? ' (better)' : ' (worse)') + '</span>';
        return '<li class="tst-tile">' +
            '<div class="tst-top"><span class="tst-label">' + esc(t.name) + '</span><button type="button" class="btn-chip tst-log" data-test-log="' + esc(t.id) + '" aria-label="Log a ' + esc(t.name) + ' result">' + ic('plus', 14) + ' Log</button></div>' +
            '<b class="tst-value">' + esc(sm.text) + '</b>' + delta +
            (sm.best !== sm.latest ? '<span class="tst-best">Best ' + esc(sm.bestText) + ' on ' + dayLabel(sm.best.at) + '</span>' : (n > 1 ? '<span class="tst-best">' + ic('star', 14) + ' Your best yet</span>' : '')) +
            (n > 1 ? spark(sm) : '') +
            '<details class="tst-all"><summary>All results (' + n + ')</summary><table><thead><tr><th scope="col">Date</th><th scope="col">Result</th><th scope="col"><span class="a11y-sr-only">Remove</span></th></tr></thead><tbody>' +
            sm.list.slice().reverse().map(function (x) {
                return '<tr><td>' + dayLabel(x.at) + '</td><td>' + esc(fmt(t, x.value)) + '</td><td><button type="button" class="tst-del" data-test-del="' + esc(x.id) + '" aria-label="Remove ' + esc(fmt(t, x.value)) + ' from ' + dayLabel(x.at) + '">' + ic('close', 14) + '</button></td></tr>';
            }).join('') + '</tbody></table></details>' +
            '</li>';
    }
    function mySport() { try { return String((JSON.parse(localStorage.getItem('cognicoach-profile') || '{}') || {}).defaultSport || '').toLowerCase(); } catch (e) { return ''; } }
    function render(host) {
        var s = load();
        // results tables that were open stay open
        var wasOpen = Array.prototype.map.call(host.querySelectorAll('.tst-tile'), function (t) { var d = t.querySelector('.tst-all'); return d && d.open ? t.querySelector('.tst-log').getAttribute('data-test-log') : null; }).filter(Boolean);
        var ids = [];
        // tiles stay in the order you first tested them, so nothing jumps around as you log or remove results
        s.entries.slice().sort(function (a, b) { return new Date(a.at) - new Date(b.at); }).forEach(function (x) { if (ids.indexOf(x.test) < 0 && def(x.test, s)) { ids.push(x.test); } });
        var head = '<div class="tst-head"><h2 class="card-title" id="tstTitle">Your tests</h2><button type="button" class="btn-chip" data-test-log="">' + ic('plus', 14) + ' Log a result</button></div>';
        if (!ids.length) {
            // the tests of the program you follow come first, so the program and this list name the same test
            var pr = null; try { pr = window.CogniPrograms && window.CogniPrograms.progress(); } catch (e) { pr = null; }
            var ids0 = (pr && pr.tests && pr.tests.length ? pr.tests : []).concat(SUGGEST[mySport()] || ['vertical-jump', 'sprint-10m', 'push-ups']);
            var sug = ids0.filter(function (id, i) { return ids0.indexOf(id) === i && def(id, s); }).slice(0, 3).map(function (id) { return def(id, s); });
            host.innerHTML = head + '<p class="tst-sub">Pick a test to log your first result.</p>' +
                '<div class="tst-sugg">' + sug.map(function (t) { return '<button type="button" class="btn-chip" data-test-log="' + t.id + '">' + esc(t.name) + '</button>'; }).join('') + '</div>';
        } else {
            host.innerHTML = head + '<p class="tst-sub">Latest result, change since your first test, and your best.</p><ul class="tst-grid">' + ids.map(function (id) { return tile(summary(id, s)); }).join('') + '</ul>';
        }
        host.setAttribute('aria-labelledby', 'tstTitle');
        wasOpen.forEach(function (id) { var l = host.querySelector('.tst-log[data-test-log="' + id + '"]'); if (l) { l.closest('.tst-tile').querySelector('.tst-all').open = true; } });
    }
    function paint() { document.querySelectorAll('[data-tests]').forEach(render); }

    // hover a trend line: the nearest point's date and value (the table has every value too)
    document.addEventListener('pointermove', function (e) {
        var box = e.target.closest && e.target.closest('.tst-spark');
        document.querySelectorAll('.tst-tip:not([hidden])').forEach(function (tp) { if (!box || tp.parentNode !== box) { tp.hidden = true; } });
        if (!box) { return; }
        var pts; try { pts = JSON.parse(box.getAttribute('data-points')); } catch (err) { return; }
        var r = box.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, best = pts[0];
        pts.forEach(function (p) { if (Math.abs(p[0] - fx) < Math.abs(best[0] - fx)) { best = p; } });
        var tip = box.querySelector('.tst-tip');
        tip.textContent = best[2];
        tip.hidden = false;
        var x = Math.max(0, Math.min(r.width - tip.offsetWidth, best[0] * r.width - tip.offsetWidth / 2));
        tip.style.left = x + 'px';
        tip.style.top = Math.max(-34, best[1] * r.height - 38) + 'px';
    });

    // ------------------------------------------------------------------ log dialog
    var dlg = null, back = null;
    function close() {
        if (!dlg) { return; }
        dlg.remove(); dlg = null;
        document.removeEventListener('keydown', onKey, true);
        if (back && back.isConnected && back.focus) { try { back.focus(); } catch (e) {} }
        else { var h = document.querySelector('[data-tests] [data-test-log]'); if (h) { h.focus(); } }
    }
    function onKey(e) {
        if (!dlg) { return; }
        if (e.key === 'Escape') { e.preventDefault(); close(); return; }
        if (e.key === 'Tab') {
            var list = Array.prototype.filter.call(dlg.querySelectorAll('button, input, select, [href]'), function (x) { return !x.disabled && x.offsetParent !== null; });
            if (!list.length) { return; }
            var first = list[0], last = list[list.length - 1];
            if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
    }
    function options(s, pick) {
        var groups = {};
        TESTS.concat(s.custom.map(function (c) { return def(c.id, s); })).forEach(function (t) { (groups[t.group] = groups[t.group] || []).push(t); });
        return Object.keys(groups).map(function (g) {
            return '<optgroup label="' + esc(g) + '">' + groups[g].map(function (t) { return '<option value="' + esc(t.id) + '"' + (t.id === pick ? ' selected' : '') + '>' + esc(t.name) + '</option>'; }).join('') + '</optgroup>';
        }).join('') + '<option value="__new"' + (pick === '__new' ? ' selected' : '') + '>Your own test...</option>';
    }
    function open(id) {
        if (dlg) { close(); }
        back = document.activeElement;
        var s = load();
        var last = s.entries.length ? s.entries[s.entries.length - 1].test : '';
        var pick = id && def(id, s) ? id : (last && def(last, s) ? last : TESTS[0].id);
        dlg = document.createElement('div');
        dlg.className = 'coach-overlay';
        dlg.innerHTML =
            '<div class="coach-dialog tst-dialog" role="dialog" aria-modal="true" aria-labelledby="tstDlgTitle">' +
            '  <div class="coach-head"><h2 id="tstDlgTitle">Log a test result</h2><button type="button" class="coach-x" data-tst-close aria-label="Close">' + ic('close', 20) + '</button></div>' +
            '  <form class="tst-form" novalidate>' +
            '  <label class="coach-label" for="tstTest">Test</label><select id="tstTest">' + options(s, pick) + '</select>' +
            '  <p class="coach-muted tst-how" id="tstHow"></p>' +
            '  <div class="tst-new" hidden>' +
            '    <label class="coach-label" for="tstNewName">Test name</label><input id="tstNewName" type="text" maxlength="40" placeholder="e.g. Pull-ups, 3-point makes of 25">' +
            '    <label class="coach-label" for="tstNewUnit">Unit</label><input id="tstNewUnit" type="text" maxlength="16" placeholder="e.g. reps, s, kg">' +
            '    <fieldset class="tst-radios"><legend class="coach-label">Better is</legend><label><input type="radio" name="tstBetter" value="higher" checked> Higher</label><label><input type="radio" name="tstBetter" value="lower"> Lower</label></fieldset>' +
            '  </div>' +
            '  <label class="coach-label" for="tstValue" id="tstValueLabel">Result</label>' +
            '  <div class="tst-valrow"><input id="tstValue" type="text" inputmode="decimal" autocomplete="off" aria-describedby="tstErr">' +
            '    <fieldset class="tst-radios tst-units" hidden><legend class="a11y-sr-only">Unit</legend><label><input type="radio" name="tstUnit" value="cm"> cm</label><label><input type="radio" name="tstUnit" value="in"> in</label></fieldset></div>' +
            '  <p class="tst-err" id="tstErr" aria-live="polite"></p>' +
            '  <label class="coach-label" for="tstDate">Date</label><input id="tstDate" type="date" value="' + today() + '" max="' + today() + '">' +
            '  <div class="coach-actions"><button type="button" class="btn btn-secondary" data-tst-close>Cancel</button><button type="submit" class="btn btn-primary">Save</button></div>' +
            '  </form>' +
            '</div>';
        document.body.appendChild(dlg);
        var sel = dlg.querySelector('#tstTest'), val = dlg.querySelector('#tstValue'), err = dlg.querySelector('#tstErr');
        function sync() {
            var isNew = sel.value === '__new', t = isNew ? { kind: 'custom' } : def(sel.value, s);
            dlg.querySelector('.tst-new').hidden = !isNew;
            dlg.querySelector('#tstHow').textContent = isNew ? 'Any number you want to track. Give it a name and a unit.' : (t.how || '');
            dlg.querySelector('.tst-units').hidden = t.kind !== 'length';
            dlg.querySelectorAll('[name="tstUnit"]').forEach(function (r) { r.checked = r.value === s.units.length; });
            var lab = { length: 'Result', time: 'Time in seconds (e.g. 1.92)', duration: 'Time (minutes:seconds, e.g. ' + (t.better === 'higher' ? '1:30' : '6:45') + ')', reps: 'Result' + (t.unit ? ' (' + t.unit + ')' : ''), custom: 'Result' };
            dlg.querySelector('#tstValueLabel').textContent = lab[t.kind] || 'Result';
            val.setAttribute('inputmode', t.kind === 'duration' ? 'text' : t.kind === 'reps' ? 'numeric' : 'decimal');
            err.textContent = '';
        }
        sync();
        sel.addEventListener('change', sync);
        dlg.addEventListener('click', function (e) {
            if (e.target === dlg || (e.target.closest && e.target.closest('[data-tst-close]'))) { close(); }
        });
        dlg.querySelector('form').addEventListener('submit', function (e) {
            e.preventDefault();
            s = load();
            var tid = sel.value, t;
            if (tid === '__new') {
                var name = dlg.querySelector('#tstNewName').value.trim();
                if (!name) { err.textContent = 'Give your test a name.'; dlg.querySelector('#tstNewName').focus(); return; }
                var c = { id: 'c-' + Date.now().toString(36), name: name.slice(0, 40), unit: dlg.querySelector('#tstNewUnit').value.trim().slice(0, 16), better: (dlg.querySelector('[name="tstBetter"]:checked') || {}).value || 'higher' };
                s.custom.push(c);
                tid = c.id;
            }
            t = def(tid, s);
            var unitEl = dlg.querySelector('[name="tstUnit"]:checked');
            if (t.kind === 'length' && unitEl) { s.units.length = unitEl.value; }
            var v = parse(t, val.value, s.units.length);
            if (!isFinite(v)) { err.textContent = t.kind === 'duration' ? 'Type the time like 6:45.' : 'Type a number, like ' + (t.kind === 'time' ? '1.92' : '50') + '.'; val.focus(); return; }
            // a value far outside what athletes usually score is most often the wrong unit: say so once, Save again keeps it
            var R = USUAL[tid];
            if (R && (v < R[0] || v > R[1]) && dlg.getAttribute('data-checked') !== tid + ':' + val.value) {
                dlg.setAttribute('data-checked', tid + ':' + val.value);
                err.textContent = 'That is outside the usual range for this test' + (t.kind === 'length' ? ' - check cm or inches' : '') + '. Press Save again to keep it.';
                val.focus(); return;
            }
            var before = summary(tid, s);
            var dateVal = dlg.querySelector('#tstDate').value || today();
            var at = new Date(dateVal + 'T12:00:00').toISOString();
            s.entries.push({ id: 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), test: tid, value: Math.round(v * 100) / 100, at: at });
            save(s);
            var after = summary(tid, s);
            var msg;
            if (!before) { msg = 'First ' + t.name.toLowerCase() + ' result saved: ' + after.text + '. Test again in a few weeks to see how far you have come.'; }
            else if (after.best.at === at && after.best.value !== before.best.value && (t.better === 'lower' ? after.best.value < before.best.value : after.best.value > before.best.value)) { msg = 'New personal best: ' + fmt(t, v, s) + '. Your previous best was ' + before.bestText + '.'; }
            else { msg = 'Saved: ' + fmt(t, v, s) + '. ' + (after.list.length > 1 ? 'Since your first test: ' + after.deltaText + '.' : ''); }
            var box = dlg.querySelector('.tst-dialog');
            box.querySelector('form').remove();
            var done = document.createElement('div');
            done.className = 'tst-done';
            done.innerHTML = '<p class="tst-done-msg" role="status"></p><div class="coach-actions"><button type="button" class="btn btn-secondary" data-tst-again>Log another</button><button type="button" class="btn btn-primary" data-tst-close>Done</button></div>';
            done.querySelector('.tst-done-msg').textContent = msg;
            box.appendChild(done);
            done.querySelector('[data-tst-close]').focus();
            done.querySelector('[data-tst-again]').addEventListener('click', function () { var b = back; open(''); back = b; });
        });
        document.addEventListener('keydown', onKey, true);
        setTimeout(function () { if (dlg) { (id ? val : sel).focus(); } }, 30);
    }

    // ------------------------------------------------------------------ wiring
    document.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('[data-test-log], [data-test-del]');
        if (!b) { return; }
        if (b.hasAttribute('data-test-del')) {
            var s = load(), rid = b.getAttribute('data-test-del');
            var gone = s.entries.filter(function (x) { return x.id === rid; })[0];
            s.entries = s.entries.filter(function (x) { return x.id !== rid; });
            s.removed.push(rid);
            save(s);
            // focus stays with the same test: its next result, else its Log button, else the card's
            var log = gone && document.querySelector('[data-tests] .tst-log[data-test-log="' + gone.test + '"]');
            var tileEl = log && log.closest('.tst-tile');
            var f = (tileEl && (tileEl.querySelector('.tst-all[open] .tst-del') || log)) || document.querySelector('[data-tests] [data-test-log]');
            if (f) { f.focus(); }
            return;
        }
        open(b.getAttribute('data-test-log'));
    });
    window.addEventListener('storage', function (e) { if (e.key === KEY) { paint(); } });
    window.addEventListener('cognicoach:synced', paint);
    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', paint); } else { paint(); }

    window.CogniTests = { open: open, summary: summary, def: def, list: function () { return TESTS.slice(); }, paint: paint };
})();
