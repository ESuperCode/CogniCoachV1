// ==========================================================================
// Drill library pages (the sport guides' "Free ... drills" section and drills.html):
//   - focus filter chips on a sport page (All, Shooting, Ball handling, ...)
//   - search and sport chips on the hub page
//   - a link to #drill-<id> opens that drill and scrolls to it
// All content is in the HTML already (built by tools/build-drills.mjs); this only filters and opens.
// ==========================================================================
(function () {
    'use strict';
    function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

    // open the drill a link points at
    function openFromHash() {
        var id = decodeURIComponent((location.hash || '').slice(1));
        if (id.indexOf('drill-') !== 0) { return; }
        var d = document.getElementById(id);
        if (!d) { return; }
        d.open = true;
        d.hidden = false;
        var sec = d.closest('.hub-sport');
        if (sec) { sec.hidden = false; }
        setTimeout(function () {
            d.scrollIntoView({ block: 'start' });
            var s = d.querySelector('summary');
            if (s) { s.focus({ preventScroll: true }); }
        }, 50);
    }
    window.addEventListener('hashchange', openFromHash);

    // sport page: focus chips
    $$('.drill-library').forEach(function (sec) {
        var bar = sec.querySelector('.drill-filter');
        if (!bar) { return; }
        bar.hidden = false;
        bar.addEventListener('click', function (e) {
            var b = e.target.closest('[data-filter]');
            if (!b) { return; }
            var f = b.getAttribute('data-filter');
            $$('[data-filter]', bar).forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
            $$('.drill-card', sec).forEach(function (c) { c.hidden = !!f && c.getAttribute('data-focus') !== f; });
        });
    });

    // hub: search + sport chips. "no equipment" finds drills that need nothing.
    var input = document.getElementById('drillSearch');
    if (input) {
        var count = document.getElementById('drillCount'), sport = '';
        var apply = function () {
            var q = input.value.trim().toLowerCase();
            var noGear = q.indexOf('no equipment') >= 0;
            var words = q.replace('no equipment', '').split(/\s+/).filter(Boolean);
            var shown = 0;
            $$('.hub-sport').forEach(function (sec) {
                var okSport = !sport || sec.getAttribute('data-sport') === sport, any = 0;
                $$('li[data-text], .drill-card', sec).forEach(function (item) {
                    var text = (item.getAttribute('data-text') || item.textContent).toLowerCase();
                    var hit = okSport && words.every(function (w) { return text.indexOf(w) >= 0; }) &&
                        (!noGear || (item.getAttribute('data-gear') || '').toLowerCase() === 'none');
                    item.hidden = !hit;
                    if (hit) { any++; }
                });
                sec.hidden = !any;
                shown += any;
            });
            count.textContent = q || sport ? shown + ' drill' + (shown === 1 ? '' : 's') + ' found' : '';
        };
        input.addEventListener('input', apply);
        var chips = document.querySelector('.hub-chips');
        if (chips) {
            chips.addEventListener('click', function (e) {
                var b = e.target.closest('[data-sport-filter]');
                if (!b) { return; }
                sport = b.getAttribute('data-sport-filter');
                $$('[data-sport-filter]').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
                apply();
            });
        }
    }
    // drill page: "Read it to me" (the browser's own voice; hidden where there is none)
    var readBtn = document.querySelector('[data-read-drill]');
    if (readBtn && window.speechSynthesis && window.SpeechSynthesisUtterance) {
        readBtn.hidden = false;
        var synth = window.speechSynthesis;
        var stopRead = function () {
            synth.cancel();
            readBtn.setAttribute('aria-pressed', 'false');
            readBtn.textContent = 'Read it to me';
        };
        readBtn.addEventListener('click', function () {
            if (readBtn.getAttribute('aria-pressed') === 'true') { stopRead(); return; }
            var parts = [document.querySelector('h1').textContent + '.'];
            $$('.dp-steps li').forEach(function (li, i) { parts.push('Step ' + (i + 1) + '. ' + li.textContent); });
            var cues = $$('.dp-cues li').map(function (li) { return li.textContent; });
            if (cues.length) { parts.push('Coach cues: ' + cues.join('. ') + '.'); }
            synth.cancel();
            var u = new SpeechSynthesisUtterance(parts.join(' '));
            u.rate = 0.98;
            u.onend = stopRead;
            u.onerror = stopRead;
            readBtn.setAttribute('aria-pressed', 'true');
            readBtn.textContent = 'Stop reading';
            synth.speak(u);
        });
        window.addEventListener('pagehide', function () { synth.cancel(); });
    }
    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', openFromHash); } else { openFromHash(); }
})();
