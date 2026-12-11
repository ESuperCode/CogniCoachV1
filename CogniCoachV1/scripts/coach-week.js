// ==========================================================================
// Your week: the coach plans the next 7 days, so the athlete never has to.
//   - how many sessions: the weekly goal (Dashboard "This week", cognicoach-dashboard.weeklyGoal)
//   - which days: the athlete's training days if they set them, otherwise spread out with rest between
//   - what each day works on: today is Your coach's plan for today (coach-profile.js planToday);
//     later days rotate through the sport's main areas, goals and weak spots first, never the same
//     focus twice in a row, a lighter day after two hard ones
//   - game day: two days out is short and sharp, the day before is a light activation, game day has
//     no training (Competition Mode instead), the day after is recovery
//   - one tap starts a day's session (Quick Start pre-filled); "Add to calendar" downloads the week
//     as a calendar file (.ics) that any phone or computer calendar can open
// Rule-based, in the browser: no AI calls, nothing to pay for. Settings live in Your coach
// (localStorage 'cognicoach-coach' .week = { days: [0-6], time: 'HH:MM', game: 'YYYY-MM-DD' }), synced.
// Renders into [data-coach-week] (the Dashboard home tab).
// ==========================================================================
(function () {
    'use strict';
    if (window.CogniCoachWeek) { return; }
    var DAY = 864e5;
    var WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    var WD_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

    function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function ic(n, s) { return window.CogniIcons ? window.CogniIcons.svg(n, { size: s || 18 }) : ''; }
    function CP() { return window.CogniCoachProfile || null; }
    function readJSON(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
    function sport() { var p = readJSON('cognicoach-profile', {}); return (p && p.defaultSport) || ''; }
    function goal() { var d = readJSON('cognicoach-dashboard', {}); var g = parseInt(d && d.weeklyGoal, 10); return Math.max(1, Math.min(7, g || 3)); }
    function settings() {
        var c = CP() ? CP().load() : readJSON('cognicoach-coach', {});
        var w = (c && c.week) || {};
        return { days: Array.isArray(w.days) ? w.days.filter(function (d) { return d >= 0 && d <= 6; }) : [], time: /^\d\d:\d\d$/.test(w.time || '') ? w.time : '17:00', game: /^\d{4}-\d\d-\d\d$/.test(w.game || '') ? w.game : '' };
    }
    function saveSettings(w) {
        if (!CP() || !CP().save) { return; }
        var c = CP().load();
        c.week = w;
        CP().save(c);
    }
    function dayStart(t) { var d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }
    function iso(t) { var d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
    function parseDay(s) { var p = String(s).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]).getTime(); }
    function same(a, b) { return String(a || '').toLowerCase() === String(b || '').toLowerCase(); }

    // ------------------------------------------------------------------ the plan
    function plan(sp) {
        sp = sp || sport();
        if (!sp) { return null; }
        var cp = CP(), set = settings(), n = goal();
        // a training program sets how many days a week and what each one is (scripts/programs.js)
        var prog = window.CogniPrograms ? window.CogniPrograms.upcoming(sp, 7) : [], pi = 0;
        if (prog.length) { var pp = window.CogniPrograms.progress(); if (pp && pp.perWeek) { n = pp.blend ? Math.max(n, pp.perWeek) : pp.perWeek; } }
        var today = dayStart(Date.now());
        var h = cp && cp.history ? cp.history() : readJSON('cognicoach-history', []);
        var trainedOn = {};
        h.forEach(function (r) { trainedOn[iso(r.date)] = r; });
        var days = [];
        for (var i = 0; i < 7; i++) { var t = today + i * DAY; t = dayStart(t + 3 * 3600e3); days.push({ t: t, iso: iso(t), wd: new Date(t).getDay(), i: i }); }
        var doneToday = !!trainedOn[days[0].iso];

        // which days train
        var pick = [];
        if (set.days.length) {
            days.forEach(function (d) { if (set.days.indexOf(d.wd) >= 0) { pick.push(d.i); } });
        } else {
            var start = doneToday ? 1 : 0, span = 7 - start, k = Math.min(n, span);
            for (var j = 0; j < k; j++) { var at = start + Math.round(j * span / k); if (pick.indexOf(at) < 0 && at < 7) { pick.push(at); } }
        }
        // game week
        var game = set.game ? days.filter(function (d) { return d.iso === set.game; })[0] : null;
        var gameIn = game ? game.i : -1;

        var areas = cp ? cp.areas(sp) : ['Skill technique', 'Speed and agility', 'Strength and power', 'Endurance'];
        var first = cp ? cp.planToday(sp) : null;
        // later days use the athlete's usual length (today's may be shortened for today's reasons)
        var hs = h.filter(function (r) { return same(r.sport, sp); }).slice(-6);
        var usual = hs.length ? Math.round(hs.reduce(function (a, r) { return a + (Number(r.workoutLength) || 45); }, 0) / hs.length / 5) * 5 : 45;
        usual = Math.max(20, Math.min(120, usual));
        // order the areas the way the coach would: today's pick first, then goals / weak spots (planToday's
        // own order puts them first), then the rest
        var order = areas.slice();
        if (first && order.some(function (a) { return same(a, first.focus); })) { order = order.filter(function (a) { return !same(a, first.focus); }); order.unshift(first.focus); }
        var rot = 0, lastFocus = '', hardInRow = 0;
        if (doneToday) { lastFocus = trainedOn[days[0].iso].focus || ''; }

        var out = days.map(function (d) {
            var row = { iso: d.iso, t: d.t, wd: d.wd, label: d.i === 0 ? 'Today' : d.i === 1 ? 'Tomorrow' : WD[d.wd] + ' ' + new Date(d.t).getDate(), kind: 'rest' };
            if (d.i === 0 && doneToday) { var r = trainedOn[d.iso]; row.kind = 'done'; row.focus = r.focus || 'Training'; return row; }
            if (gameIn >= 0) {
                if (d.i === gameIn) { row.kind = 'game'; return row; }
                if (d.i === gameIn - 1) { row.kind = 'train'; row.focus = 'Activation and sharpness'; row.minutes = 20; row.tone = 'Light'; row.why = 'Game tomorrow: short and sharp, nothing that leaves you sore.'; lastFocus = row.focus; return row; }
                if (d.i === gameIn + 1 && pick.indexOf(d.i) >= 0) { row.kind = 'train'; row.focus = 'Recovery and mobility'; row.minutes = 25; row.tone = 'Recovery'; row.why = 'The day after the game: loosen up.'; lastFocus = row.focus; return row; }
            }
            if (pick.indexOf(d.i) < 0) { hardInRow = 0; return row; }
            row.kind = 'train';
            if (d.i === 0 && first) {
                row.focus = first.focus; row.minutes = first.minutes; row.tone = first.tone; row.why = first.why;
                if (first.program || first.programBlend) { pi = 1; }
            } else if (pi < prog.length && !prog[pi].blend) {
                var ps = prog[pi++];
                row.focus = ps.focus; row.minutes = ps.minutes; row.tone = ps.tone; row.why = ps.title;
            } else {
                if (pi < prog.length && prog[pi].blend) { row.prog = prog[pi++].title; }
                var f = order[rot % order.length], guard = 0;
                while (same(f, lastFocus) && guard++ < order.length) { rot++; f = order[rot % order.length]; }
                rot++;
                row.focus = f; row.minutes = usual; row.tone = 'Build';
                if (hardInRow >= 2) { row.minutes = Math.max(20, usual - 15); row.tone = 'Lighter'; }
                if (gameIn >= 0 && d.i === gameIn - 2) { row.minutes = Math.min(row.minutes, 30); row.tone = 'Sharp'; row.why = 'Two days to the game: quality over quantity.'; }
            }
            if (row.prog) { row.why = (row.why ? row.why + ' ' : '') + 'Includes program: ' + row.prog + '.'; }
            hardInRow = row.tone === 'Build' ? hardInRow + 1 : 0;
            lastFocus = row.focus;
            return row;
        });
        var pr = prog.length ? window.CogniPrograms.progress() : null;
        return { sport: sp, goal: n, days: out, settings: set, hasGame: gameIn >= 0, program: pr ? pr.name : '' };
    }

    // ------------------------------------------------------------------ links and calendar
    function startUrl(sp, row) {
        var q = new URLSearchParams({ sport: sp, focus: row.focus || '', workoutLength: String(row.minutes || 45) });
        return 'index.html?' + q.toString();
    }
    function siteUrl(path) { try { return new URL(path, location.href).href; } catch (e) { return path; } }
    function icsText(p) {
        var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//CogniCoach//Your week//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
        var stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
        var hm = p.settings.time.replace(':', '') + '00';
        function fold(s) { return s.replace(/[\\,;]/g, function (c) { return '\\' + c; }).replace(/\n/g, '\\n'); }
        p.days.forEach(function (d) {
            var ymd = d.iso.replace(/-/g, '');
            if (d.kind === 'train') {
                var end = new Date(parseDay(d.iso)); var hh = +p.settings.time.slice(0, 2), mm = +p.settings.time.slice(3);
                end.setHours(hh, mm + (d.minutes || 45), 0, 0);
                var endS = iso(end.getTime()).replace(/-/g, '') + 'T' + String(end.getHours()).padStart(2, '0') + String(end.getMinutes()).padStart(2, '0') + '00';
                lines.push('BEGIN:VEVENT', 'UID:cognicoach-' + ymd + '-' + Math.random().toString(36).slice(2, 8) + '@cognicoachai.com', 'DTSTAMP:' + stamp,
                    'DTSTART:' + ymd + 'T' + hm, 'DTEND:' + endS,
                    'SUMMARY:' + fold('CogniCoach: ' + d.focus + ' (' + d.minutes + ' min)'),
                    'DESCRIPTION:' + fold((d.why ? d.why + '\n' : '') + 'Start it in one tap: ' + siteUrl(startUrl(p.sport, d))),
                    'BEGIN:VALARM', 'TRIGGER:-PT15M', 'ACTION:DISPLAY', 'DESCRIPTION:' + fold('Training in 15 minutes: ' + d.focus), 'END:VALARM',
                    'END:VEVENT');
            } else if (d.kind === 'game') {
                var next = iso(parseDay(d.iso) + 36e5 * 26).replace(/-/g, '');
                lines.push('BEGIN:VEVENT', 'UID:cognicoach-game-' + ymd + '@cognicoachai.com', 'DTSTAMP:' + stamp,
                    'DTSTART;VALUE=DATE:' + ymd, 'DTEND;VALUE=DATE:' + next, 'SUMMARY:' + fold('Game day (' + p.sport + ')'),
                    'DESCRIPTION:' + fold('Your game notes: ' + siteUrl('competition.html')), 'END:VEVENT');
            }
        });
        lines.push('END:VCALENDAR');
        // RFC 5545: lines longer than 75 characters are folded (CRLF, then a space)
        var fold = function (l) { var out = []; while (l.length > 74) { out.push(l.slice(0, 74)); l = ' ' + l.slice(74); } out.push(l); return out.join('\r\n'); };
        return lines.map(fold).join('\r\n') + '\r\n';
    }
    function downloadIcs(p) {
        var blob = new Blob([icsText(p)], { type: 'text/calendar;charset=utf-8' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'cognicoach-week.ics';
        document.body.appendChild(a);
        a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    }

    // ------------------------------------------------------------------ the card
    function rowHtml(p, d) {
        var what, cls = 'wk-' + d.kind, action = '';
        if (d.kind === 'train') {
            what = '<b>' + esc(d.focus) + '</b><small>' + d.minutes + ' min · ' + esc(d.tone) + (d.why ? ' · ' + esc(d.why) : '') + '</small>';
            action = '<a class="btn-chip wk-go" href="' + esc(startUrl(p.sport, d)) + '" aria-label="Start ' + esc(d.label) + ': ' + esc(d.focus) + '">' + 'Start</a>';
        } else if (d.kind === 'done') {
            what = '<b>' + ic('check-circle', 16) + ' Done</b><small>' + esc(d.focus) + '</small>';
        } else if (d.kind === 'game') {
            what = '<b>' + ic('trophy', 16) + ' Game day</b><small>No training. Your game notes are ready.</small>';
            action = '<a class="btn-chip wk-go" href="competition.html">Game notes</a>';
        } else {
            what = '<b>Rest day</b>';   // one short line: a week with 4 rest days stays easy to scan
        }
        return '<li class="wk-row ' + cls + '"><span class="wk-day">' + esc(d.label) + '</span><span class="wk-what">' + what + '</span>' + action + '</li>';
    }
    function render(host) {
        var p = plan();
        if (!p) {
            host.innerHTML = '<h2 class="card-title">Your week</h2><p class="wk-sub">Pick your sport on the Train page and your coach plans your week.</p>';
            return;
        }
        var s = p.settings, open = host._open;
        var trainN = p.days.filter(function (d) { return d.kind === 'train'; }).length;
        host.innerHTML =
            '<div class="wk-head"><h2 class="card-title">Your week</h2>' +
            '<button type="button" class="btn-chip wk-change" aria-expanded="' + (open ? 'true' : 'false') + '" aria-controls="wkSettings">' + (open ? 'Done' : 'Change') + '</button></div>' +
            '<p class="wk-sub">Planned by your coach: ' + trainN + ' ' + esc(p.sport) + ' session' + (trainN === 1 ? '' : 's') + ' in the next 7 days' + (p.program ? ' from your ' + esc(p.program) : '') + (p.hasGame ? ', built around your game' : '') + '.</p>' +
            '<div class="wk-settings" id="wkSettings"' + (open ? '' : ' hidden') + '>' +
            '<fieldset class="wk-days"><legend>Days you can train <span>(none picked: your coach spreads ' + p.goal + ' sessions out)</span></legend>' +
            [1, 2, 3, 4, 5, 6, 0].map(function (w) { return '<label class="wk-daypick"><input type="checkbox" value="' + w + '"' + (s.days.indexOf(w) >= 0 ? ' checked' : '') + '><span>' + WD[w] + '</span><span class="a11y-sr-only">' + WD_LONG[w] + '</span></label>'; }).join('') +
            '</fieldset>' +
            '<div class="wk-fields"><label>Usual time <input type="time" class="wk-time" value="' + esc(s.time) + '"></label>' +
            '<label>Next game <input type="date" class="wk-game" value="' + esc(s.game) + '" min="' + iso(Date.now()) + '"></label></div>' +
            '<p class="wk-note">Sessions per week: ' + p.goal + (p.program ? ' (set by your program).' : ' (change it under This week).') + '</p>' +
            '</div>' +
            '<ol class="wk-list">' + p.days.map(function (d) { return rowHtml(p, d); }).join('') + '</ol>' +
            '<div class="wk-actions"><button type="button" class="btn btn-secondary wk-ics">' + ic('calendar', 18) + ' Add to calendar</button>' +
            '<span class="wk-hint">Each session gets a reminder 15 minutes before, with a link that starts it.</span></div>';
        host.querySelector('.wk-change').addEventListener('click', function () { host._open = !host._open; render(host); var b = host.querySelector('.wk-change'); if (b) { b.focus(); } });
        host.querySelector('.wk-ics').addEventListener('click', function () { downloadIcs(plan()); });
        var setEl = host.querySelector('.wk-settings');
        setEl.addEventListener('change', function (e) {
            var w = settings();
            if (e.target.matches('.wk-days input')) { w.days = Array.prototype.map.call(setEl.querySelectorAll('.wk-days input:checked'), function (x) { return Number(x.value); }); }
            if (e.target.matches('.wk-time') && e.target.value) { w.time = e.target.value; }
            if (e.target.matches('.wk-game')) { w.game = e.target.value || ''; }
            saveSettings(w);
            var sel = e.target.matches('.wk-days input') ? '.wk-days input[value="' + e.target.value + '"]' : e.target.matches('.wk-time') ? '.wk-time' : '.wk-game';
            render(host);
            var again = host.querySelector(sel); if (again) { again.focus(); }
        });
    }
    function paint() { document.querySelectorAll('[data-coach-week]').forEach(render); }
    document.addEventListener('cognicoach:coach', function () { /* settings saved from here repaint themselves */ });
    window.addEventListener('cognicoach:synced', paint);
    window.addEventListener('storage', function (e) { if (/cognicoach-(history|dashboard|coach|profile|program)/.test(e.key || '')) { paint(); } });
    document.addEventListener('cognicoach:program', paint);   // joined or left a training program
    document.addEventListener('change', function (e) { if (e.target && e.target.id === 'weeklyGoalInput') { setTimeout(paint, 50); } });
    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', paint); } else { paint(); }

    window.CogniCoachWeek = { plan: plan, ics: icsText, paint: paint, startUrl: startUrl };
})();
