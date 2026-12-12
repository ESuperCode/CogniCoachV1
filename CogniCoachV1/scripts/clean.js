// ==========================================================================
// Training page layout (html.clean; ?classic=1 shows the old layout): the drill steps first with
// "Why this drill" folded away, and the rating chips only once the drill is running.
// It only rearranges the drill text and sets a class, so the session logic (script.js) is unchanged.
// (The drill tool row - Hands-free, Listen, 3D demo, Muscles, Form check - was removed in Dec 2026.)
// ==========================================================================
(function () {
    'use strict';
    var H = document.documentElement;
    if (!H.classList.contains('clean') || window.CogniClean) { return; }

    // the drill text: steps first, "why this drill" folded away
    function foldWhy() {
        var d = document.getElementById('drillDescription');
        if (!d || d.querySelector('.clean-why')) { return; }
        var html = d.innerHTML, i = html.search(/This drill helps/i);
        if (i <= 0) { d.innerHTML = html.replace(/\n/g, '<br>'); return; }
        var steps = html.slice(0, i).trim(), why = html.slice(i).trim();
        d.innerHTML = steps.replace(/\n/g, '<br>') +
            '<details class="clean-why"><summary>Why this drill</summary><p>' + why.replace(/\n/g, '<br>') + '</p></details>';
    }
    document.addEventListener('cognicoach:drill-rendered', function () {
        setTimeout(function () { foldWhy(); H.classList.remove('clean-running'); }, 0);
    });
    // rating chips show once the drill is running (nothing to rate before that)
    document.addEventListener('cognicoach:timer', function (e) {
        var st = e.detail && e.detail.state;
        if (st === 'running' || st === 'tick' || st === 'complete') { H.classList.add('clean-running'); }
    });
    window.CogniClean = {};
})();
