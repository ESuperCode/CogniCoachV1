// Workout page: under "Start workout", what you are about to get - the session's shape as a strip of blocks
// (warm-up, main work, cool-down, recovery) and "6 drills · about 30 min". Knowing exactly what follows the tap
// makes it an easy one. Same shapes as script.js useDefaultWorkout; a plan built by hand is shown as it is.
(function () {
    'use strict';
    var NAMES = ['Warm-up', 'Main work', 'Cool-down', 'Recovery'];
    function shapeFor(len) { return len <= 15 ? [0, 1, 1] : len <= 20 ? [0, 1, 1, 2] : len <= 30 ? [0, 1, 1, 1, 2, 3] : [0, 0, 1, 1, 1, 1, 2, 3]; }
    function boot() {
        var btn = document.getElementById('quickStartBtn');
        var lenEl = document.getElementById('workoutLength');
        if (!btn || !lenEl) { return; }
        var box = document.createElement('div');
        box.className = 'qs-preview';
        box.id = 'qsPreview';
        box.innerHTML = '<div class="qs-pv-strip" aria-hidden="true"></div><p class="qs-pv-text"></p>';
        btn.parentNode.insertBefore(box, btn);
        var strip = box.firstChild, text = box.lastChild, last = '';
        function paint() {
            var len = Number(lenEl.value) || 30;
            var st = typeof appState !== 'undefined' && appState && appState.setup;
            var shape = st && st.timeline && st.timeline.length && !st.timelineAuto ? st.timeline.map(function (d) { return d.section; }) : shapeFor(len);
            var key = len + ':' + shape.join('');
            if (key === last) { return; }
            last = key;
            strip.innerHTML = shape.map(function (s) { return '<i data-sec="' + s + '"></i>'; }).join('');
            strip.title = shape.map(function (s) { return NAMES[s]; }).join(', ');
            text.textContent = shape.length + ' drills · about ' + len + ' min';
        }
        var queued = false;
        function soon() { if (queued) { return; } queued = true; requestAnimationFrame(function () { queued = false; paint(); }); }
        ['input', 'change', 'click', 'keyup'].forEach(function (t) { document.addEventListener(t, soon, true); });
        window.addEventListener('cognicoach:profile', soon);
        var lv = document.getElementById('workoutLengthValue');
        if (lv && 'MutationObserver' in window) { new MutationObserver(soon).observe(lv, { childList: true, characterData: true, subtree: true }); }
        paint();
        setTimeout(paint, 600);   // after the coach's plan is applied
    }
    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', boot); } else { boot(); }
})();
