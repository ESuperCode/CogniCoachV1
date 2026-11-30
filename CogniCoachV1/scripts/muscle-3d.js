// ==========================================================================
// The workout's muscle map in 3D ("Muscles worked" on the drill card; drawn by scripts/viz3d.js).
//   - 14 muscle groups on a 3D body: orange = this drill works it, blue = you added it
//   - turn it (drag sideways, the arrow buttons, or Front / Back) to see both sides
//   - tap a muscle to add or remove it, exactly like tapping it on the flat map or in the Edit list
//     (script.js toggleManualMuscle), so the list, the flat map and the 3D body always agree
//   - "Flat view" switches back to the 2D drawing (remembered on this device)
// ==========================================================================
(function () {
    'use strict';
    var KEY = 'cognicoach-muscle-view', slot = null, view = null, box = null;
    var IDS = ['biceps', 'deltoids', 'forearms', 'triceps', 'trapezius', 'lats', 'abs', 'obliques', 'pectorals', 'adductors', 'calves', 'hamstrings', 'glutes', 'quads'];
    var NAMES = { biceps: 'Biceps', deltoids: 'Shoulders', forearms: 'Forearms', triceps: 'Triceps', trapezius: 'Traps', lats: 'Lats', abs: 'Abs', obliques: 'Obliques', pectorals: 'Chest', adductors: 'Adductors', calves: 'Calves', hamstrings: 'Hamstrings', glutes: 'Glutes', quads: 'Quads' };
    function flat() { try { return localStorage.getItem(KEY) === 'flat'; } catch (e) { return false; } }
    function state() {
        var st = {};
        IDS.forEach(function (id) {
            var el = document.getElementById(id);
            if (!el) { return; }
            var ai = el.dataset.aiSelected === 'true', mine = el.dataset.manualSelected === 'true';
            if (ai || mine) { st[id] = ai && mine ? 'both' : ai ? 'ai' : 'manual'; }
        });
        return st;
    }
    function legend(st) {
        var ai = IDS.filter(function (id) { return st[id] === 'ai' || st[id] === 'both'; }).map(function (id) { return NAMES[id]; });
        var mine = IDS.filter(function (id) { return st[id] === 'manual'; }).map(function (id) { return NAMES[id]; });
        return '<p class="v3d-p"><span class="v3d-dot"></span>This drill: ' + (ai.length ? '<b>' + ai.join(', ') + '</b>' : 'none listed') + '</p>' +
            (mine.length ? '<p class="v3d-p"><span class="v3d-dot d1"></span>Added by you: <b>' + mine.join(', ') + '</b></p>' : '') +
            '<p class="v3d-p v3d-n">Tap a muscle to add or remove it, or use Edit for the list.</p>';
    }
    function tip(id) {
        var st = state()[id];
        return (NAMES[id] || id) + (st === 'ai' || st === 'both' ? ': this drill works it' : st === 'manual' ? ': added by you' : '') + '. Tap to ' + (st === 'manual' || st === 'both' ? 'remove' : 'add') + '.';
    }
    function pick(id) {
        if (typeof toggleManualMuscle === 'function') { toggleManualMuscle(id); }
        var t = slot && slot.querySelector('.v3d-tip');
        if (t) { t.hidden = false; t.textContent = tip(id); }
    }
    function paint() {
        if (!slot || !window.Cogni3D || flat()) { return; }
        var st = state();
        if (!view || !view.c.isConnected) {
            view = window.Cogni3D.render(slot, 'anatomy', { title: '3D muscle map', state: st, legendHtml: legend(st), tip: tip, onPick: pick });
        } else {
            view.update({ state: st, legendHtml: legend(st) });
        }
    }
    var timer = 0;
    function later() { clearTimeout(timer); timer = setTimeout(paint, 30); }
    function face(back) { if (!view) { return; } view.userAt = performance.now(); view.yaw = back ? Math.PI : 0; view.base = view.yaw; view.dirty = true; view.draw(); }
    function setMode(isFlat) {
        try { localStorage.setItem(KEY, isFlat ? 'flat' : '3d'); } catch (e) {}
        var g = document.querySelector('#drillContent .muscle-groups');
        if (g) { g.classList.toggle('m3d-on', !isFlat); }
        var b = document.getElementById('m3dMode');
        if (b) { b.textContent = isFlat ? '3D view' : 'Flat view'; b.setAttribute('aria-pressed', isFlat ? 'false' : 'true'); }
        if (!isFlat) { later(); }
    }
    function build() {
        var g = document.querySelector('#drillContent .muscle-groups'), host = document.getElementById('muscleSvgHost');
        if (!g || !host || document.getElementById('m3dBox')) { return; }
        box = document.createElement('div');
        box.id = 'm3dBox';
        box.className = 'm3d';
        box.innerHTML = '<div class="m3d-face" role="group" aria-label="Turn the body"><button type="button" class="btn-chip" data-face="0">Front</button><button type="button" class="btn-chip" data-face="1">Back</button></div><div class="v3d-slot m3d-slot"></div>';
        host.parentNode.insertBefore(box, host);
        slot = box.querySelector('.m3d-slot');
        box.querySelector('.m3d-face').addEventListener('click', function (e) { var b = e.target.closest('[data-face]'); if (b) { face(b.getAttribute('data-face') === '1'); } });
        var head = g.querySelector('.muscle-head');
        if (head && !document.getElementById('m3dMode')) {
            var mb = document.createElement('button');
            mb.type = 'button'; mb.className = 'btn-chip m3d-mode'; mb.id = 'm3dMode';
            mb.addEventListener('click', function () { setMode(!flat()); });
            head.insertBefore(mb, head.querySelector('#muscleEditBtn'));
        }
        setMode(flat());
        // the drill's muscles, the Edit list and the flat map all go through these two
        ['toggleManualMuscle', 'syncMuscleSelectionState'].forEach(function (fn) {
            var orig = window[fn];
            if (typeof orig !== 'function' || orig.__m3d) { return; }
            var wrapped = function () { var r = orig.apply(this, arguments); later(); return r; };
            wrapped.__m3d = true;
            window[fn] = wrapped;
        });
    }
    function ready(fn) {
        if (window.Cogni3D) { fn(); return; }
        var n = 0, iv = setInterval(function () { if (window.Cogni3D || ++n > 100) { clearInterval(iv); if (window.Cogni3D) { fn(); } } }, 100);
    }
    function boot() { build(); ready(paint); }
    document.addEventListener('cognicoach:drill-rendered', function () { build(); ready(later); });
    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', boot); } else { boot(); }
})();
