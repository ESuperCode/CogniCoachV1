// ==========================================================================
// Cogni3D: small, dependency-free 3D scenes that show real data (scripts/viz3d.js, styles/viz3d.css).
// A canvas renderer (perspective, flat shading, depth sort) with drag-to-turn, tap-to-pick and
// gentle sway. Every scene also writes its data as text (legend), so it works for screen readers,
// search engines and without the canvas.
//
// Markup: <div class="v3d-slot" data-v3d="TYPE" [data-src="..."]><script type="application/json">{spec}</script></div>
// Types:  bars   {bars:[{label, value, note?, href?}], unit}
//         body   {muscles:{quads:3, abs:1, ...}}           muscles trained, stronger = more orange
//         field  {sport, space, gear}                       the sport's court/field, where a drill happens
//         stairs {steps:[{text, href?}]}                    a sequence you can step through
//         rings  {rings:[{label, value, max, note?}]}
//         plate  {slices:[{label, value, note?}]}
//         stack  {count, label}                             one block per day (streak)
// data-src fills the spec from this device's training: see SOURCES at the bottom.
// Animation runs only while a scene is on screen; none with "Reduce motion".
// ==========================================================================
(function () {
    'use strict';
    if (window.Cogni3D) { return; }
    var H = document.documentElement;
    var BLUE = [26, 109, 204], ORANGE = [255, 138, 52], SLATE = [74, 92, 122], LIGHT = norm([0.4, 0.9, 0.6]);

    // ------------------------------------------------------------------ math
    function norm(v) { var l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
    function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
    function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
    function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
    function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
    function rgb(c, k, a) { k = k == null ? 1 : k; return 'rgba(' + Math.round(Math.min(255, c[0] * k)) + ',' + Math.round(Math.min(255, c[1] * k)) + ',' + Math.round(Math.min(255, c[2] * k)) + ',' + (a == null ? 1 : a) + ')'; }
    function heat(t) { return mix(BLUE, ORANGE, Math.max(0, Math.min(1, t))); }
    function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function reduce() { return H.classList.contains('a11y-reduce-motion'); }

    // ------------------------------------------------------------------ geometry builders
    // A model is { polys: [{pts, color, id, flat, alpha, noCull}], lines: [{a, b, color, w}], labels: [{p, text, id, strong}] }
    function Model() { this.polys = []; this.lines = []; this.labels = []; this.u = 0; this.g = 0; this.inObj = false; }
    // every box, tube, sphere or wedge is one object: objects are drawn far to near, then their faces
    Model.prototype.obj = function (fn) { this.g++; this.inObj = true; fn.call(this); this.inObj = false; };
    Model.prototype.poly = function (pts, color, o) { o = o || {}; if (!this.inObj) { this.g++; } this.polys.push({ pts: pts, color: color, id: o.id, flat: o.flat, alpha: o.alpha, noCull: o.noCull, smooth: o.smooth, under: o.under ? ++this.u : 0, g: this.g }); };
    Model.prototype.box = function () { var a = arguments, self = this; this.obj(function () { self._box.apply(self, a); }); };
    Model.prototype._box = function (x, y, z, w, h, d, color, o) {
        var X = x - w / 2, Z = z - d / 2, P = [[X, y, Z], [X + w, y, Z], [X + w, y, Z + d], [X, y, Z + d], [X, y + h, Z], [X + w, y + h, Z], [X + w, y + h, Z + d], [X, y + h, Z + d]];
        var F = [[4, 5, 6, 7], [3, 2, 1, 0], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [3, 0, 4, 7]];   // top, bottom, front(-z), back, right, left
        var self = this, faces = (o && o.faces) || {};
        // the camera is always above the floor, so a box's underside is never seen: leaving it out keeps the depth order right
        F.forEach(function (f, i) { if (i === 1 && !(o && o.bottom)) { return; } self.poly(f.map(function (k) { return P[k]; }), faces[i] || color, o); });
    };
    // a tube from a to b (limbs), n sides
    Model.prototype.tube = function () { var a = arguments, self = this; this.obj(function () { self._tube.apply(self, a); }); };
    Model.prototype._tube = function (a, b, r, color, o, n) {
        n = n || 8;
        var ax = norm(sub(b, a)), up = Math.abs(ax[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], u = norm(cross(ax, up)), v = cross(ax, u), ra = [], rb = [];
        for (var i = 0; i < n; i++) {
            var t = i / n * Math.PI * 2, off = [u[0] * Math.cos(t) * r + v[0] * Math.sin(t) * r, u[1] * Math.cos(t) * r + v[1] * Math.sin(t) * r, u[2] * Math.cos(t) * r + v[2] * Math.sin(t) * r];
            ra.push([a[0] + off[0], a[1] + off[1], a[2] + off[2]]); rb.push([b[0] + off[0], b[1] + off[1], b[2] + off[2]]);
        }
        for (var j = 0; j < n; j++) { var k = (j + 1) % n; this.poly([ra[j], ra[k], rb[k], rb[j]], color, o); }
        this.poly(ra.slice().reverse(), color, o); this.poly(rb.slice(), color, o);
    };
    Model.prototype.sphere = function () { var a = arguments, self = this; this.obj(function () { self._sphere.apply(self, a); }); };
    Model.prototype._sphere = function (c, r, color, o, sy) {
        var la = 6, lo = 10, P = [];
        sy = sy || 1;
        for (var i = 0; i <= la; i++) {
            var th = i / la * Math.PI, row = [];
            for (var j = 0; j < lo; j++) { var ph = j / lo * Math.PI * 2; row.push([c[0] + r * Math.sin(th) * Math.cos(ph), c[1] + r * sy * Math.cos(th), c[2] + r * Math.sin(th) * Math.sin(ph)]); }
            P.push(row);
        }
        for (var a = 0; a < la; a++) { for (var b = 0; b < lo; b++) { var b2 = (b + 1) % lo; this.poly([P[a][b], P[a][b2], P[a + 1][b2], P[a + 1][b]], color, o); } }
    };
    // a ring or pie wedge: radii r0..r1, angles a0..a1, from y0 to y1
    Model.prototype.wedge = function () { var a = arguments, self = this; this.obj(function () { self._wedge.apply(self, a); }); };
    Model.prototype._wedge = function (r0, r1, a0, a1, y0, y1, color, o) {
        var n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 0.2)), inner = [], outer = [];
        for (var i = 0; i <= n; i++) { var t = a0 + (a1 - a0) * i / n; inner.push([Math.cos(t) * r0, Math.sin(t) * r0]); outer.push([Math.cos(t) * r1, Math.sin(t) * r1]); }
        for (var j = 0; j < n; j++) {
            var I0 = inner[j], I1 = inner[j + 1], O0 = outer[j], O1 = outer[j + 1];
            this.poly([[I0[0], y1, I0[1]], [O0[0], y1, O0[1]], [O1[0], y1, O1[1]], [I1[0], y1, I1[1]]], color, o);
            this.poly([[O0[0], y0, O0[1]], [O1[0], y0, O1[1]], [O1[0], y1, O1[1]], [O0[0], y1, O0[1]]], color, o);
            if (r0 > 0.001) { this.poly([[I1[0], y0, I1[1]], [I0[0], y0, I0[1]], [I0[0], y1, I0[1]], [I1[0], y1, I1[1]]], color, o); }
        }
        var e0 = [[inner[0][0], y0, inner[0][1]], [outer[0][0], y0, outer[0][1]], [outer[0][0], y1, outer[0][1]], [inner[0][0], y1, inner[0][1]]];
        var e1 = [[outer[n][0], y0, outer[n][1]], [inner[n][0], y0, inner[n][1]], [inner[n][0], y1, inner[n][1]], [outer[n][0], y1, outer[n][1]]];
        this.poly(e0, color, Object.assign({ noCull: true }, o)); this.poly(e1, color, Object.assign({ noCull: true }, o));
    };
    Model.prototype.ellipsoid = function () { var a = arguments, self = this; this.obj(function () { self._ellipsoid.apply(self, a); }); };
    Model.prototype._ellipsoid = function (c, rx, ry, rz, color, o) {
        var la = 7, lo = 12, P = [];
        for (var i = 0; i <= la; i++) {
            var th = i / la * Math.PI, row = [];
            for (var j = 0; j < lo; j++) { var ph = j / lo * Math.PI * 2; row.push([c[0] + rx * Math.sin(th) * Math.cos(ph), c[1] + ry * Math.cos(th), c[2] + rz * Math.sin(th) * Math.sin(ph)]); }
            P.push(row);
        }
        for (var a = 0; a < la; a++) { for (var b = 0; b < lo; b++) { var b2 = (b + 1) % lo; this.poly([P[a][b], P[a][b2], P[a + 1][b2], P[a + 1][b]], color, o); } }
    };
    Model.prototype.line = function (a, b, color, w, under) { this.lines.push({ a: a, b: b, color: color, w: w || 1.5, under: under }); };
    Model.prototype.path = function (pts, color, w, closed) { for (var i = 0; i < pts.length - 1; i++) { this.line(pts[i], pts[i + 1], color, w); } if (closed) { this.line(pts[pts.length - 1], pts[0], color, w); } };
    Model.prototype.arc = function (cx, cz, r, a0, a1, y, color, w) { var pts = [], n = 24; for (var i = 0; i <= n; i++) { var t = a0 + (a1 - a0) * i / n; pts.push([cx + Math.cos(t) * r, y, cz + Math.sin(t) * r]); } this.path(pts, color, w); };
    Model.prototype.label = function (p, text, o) { o = o || {}; this.labels.push({ p: p, text: text, id: o.id, strong: o.strong, small: o.small, n: o.n }); };

    // ------------------------------------------------------------------ the renderer
    function View(canvas, model, cam) {
        this.c = canvas; this.ctx = canvas.getContext('2d'); this.model = model;
        this.yaw = cam.yaw; this.pitch = cam.pitch; this.base = cam.yaw; this.dist = cam.dist || 4; this.fov = cam.fov || 2.3; this.cy = cam.cy || 0; this.sway = cam.sway == null ? 0.35 : cam.sway;
        this.hover = null; this.selected = null; this.t0 = performance.now(); this.userAt = 0; this.visible = false;
    }
    View.prototype.size = function () {
        var r = this.c.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
        this.w = r.width; this.h = r.height;
        if (this.c.width !== Math.round(r.width * dpr)) { this.c.width = Math.round(r.width * dpr); this.c.height = Math.round(r.height * dpr); }
        this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    View.prototype.xf = function (p) {
        var cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
        var x = p[0] * cy - p[2] * sy, z = p[0] * sy + p[2] * cy, y = p[1] - this.cy;
        var y2 = y * cp - z * sp, z2 = y * sp + z * cp;
        return [x, y2, z2 + this.dist];
    };
    View.prototype.proj = function (q) { var s = Math.min(this.w, this.h * 1.35) * 0.5 * this.fov / Math.max(0.1, q[2]); return [this.w / 2 + q[0] * s, this.h * 0.55 - q[1] * s]; };
    View.prototype.draw = function () {
        var ctx = this.ctx, self = this, m = this.model, items = [];
        this.size();
        ctx.clearRect(0, 0, this.w, this.h);
        var gd = {}, gn = {};
        m.polys.forEach(function (p) {
            var q = p.pts.map(function (v) { return self.xf(v); });
            q.forEach(function (v) { gd[p.g] = (gd[p.g] || 0) + v[2]; gn[p.g] = (gn[p.g] || 0) + 1; });
            p._q = q;
        });
        m.polys.forEach(function (p) {
            var q = p._q;
            if (q.some(function (v) { return v[2] < 0.15; })) { return; }
            var depth = 0; q.forEach(function (v) { depth += v[2]; }); depth /= q.length;
            var wn = norm(cross(sub(p.pts[1], p.pts[0]), sub(p.pts[2], p.pts[0])));
            var shade = p.flat ? 1 : 0.62 + 0.45 * Math.abs(dot(wn, LIGHT));
            items.push({ kind: 'p', depth: depth, gdepth: gd[p.g] / gn[p.g], under: p.under, smooth: p.smooth, s: q.map(function (v) { return self.proj(v); }), color: p.color, shade: shade, id: p.id, alpha: p.alpha });
        });
        m.lines.forEach(function (l) { var a = self.xf(l.a), b = self.xf(l.b); items.push({ kind: 'l', depth: (a[2] + b[2]) / 2 - 0.001, gdepth: (a[2] + b[2]) / 2 - 0.001, under: l.under ? 1e6 : 0, s: [self.proj(a), self.proj(b)], color: l.color, w: l.w }); });
        // floors, plates and court markings first (in the order they were added), then everything else far to near
        items.sort(function (a, b) { if (a.under || b.under) { return (a.under ? a.under : 2e6) - (b.under ? b.under : 2e6) || b.depth - a.depth; } return (b.gdepth - a.gdepth) || (b.depth - a.depth); });
        this.drawn = [];
        items.forEach(function (it) {
            if (it.kind === 'l') {
                ctx.strokeStyle = it.color; ctx.lineWidth = it.w; ctx.beginPath(); ctx.moveTo(it.s[0][0], it.s[0][1]); ctx.lineTo(it.s[1][0], it.s[1][1]); ctx.stroke(); return;
            }
            var lit = it.id != null && (it.id === self.hover || it.id === self.selected);
            ctx.fillStyle = rgb(it.color, it.shade * (lit ? 1.25 : 1), it.alpha);
            ctx.beginPath(); it.s.forEach(function (v, i) { if (i) { ctx.lineTo(v[0], v[1]); } else { ctx.moveTo(v[0], v[1]); } }); ctx.closePath(); ctx.fill();
            if (it.smooth) { ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 0.8; } else { ctx.strokeStyle = lit ? 'rgba(255,255,255,0.85)' : 'rgba(10,16,30,0.18)'; ctx.lineWidth = lit ? 1.6 : 0.6; }
            ctx.stroke();
            if (it.id != null) { self.drawn.push(it); }
        });
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        m.labels.forEach(function (l) {
            if (l.n && l.n[0] * Math.sin(self.yaw) + l.n[2] * Math.cos(self.yaw) > 0.15) { return; }
            var s = self.proj(self.xf(l.p)), lit = l.id != null && (l.id === self.hover || l.id === self.selected);
            ctx.font = (l.strong || lit ? '700 ' : '400 ') + (l.small ? 10 : 11.5) + 'px "Space Mono", monospace';
            var tw = ctx.measureText(l.text).width;
            if (l.strong || lit) { ctx.fillStyle = 'rgba(8,12,22,0.72)'; ctx.fillRect(s[0] - tw / 2 - 4, s[1] - 8, tw + 8, 16); }
            ctx.fillStyle = lit ? '#ffd2ad' : l.strong ? '#ffffff' : 'rgba(225,234,246,0.92)';
            ctx.fillText(l.text, s[0], s[1]);
        });
    };
    View.prototype.pick = function (x, y) {
        for (var i = this.drawn.length - 1; i >= 0; i--) {
            var s = this.drawn[i].s, inside = false;
            for (var a = 0, b = s.length - 1; a < s.length; b = a++) {
                if ((s[a][1] > y) !== (s[b][1] > y) && x < (s[b][0] - s[a][0]) * (y - s[a][1]) / (s[b][1] - s[a][1]) + s[a][0]) { inside = !inside; }
            }
            if (inside) { return this.drawn[i].id; }
        }
        return null;
    };

    // ------------------------------------------------------------------ scenes
    var SCENES = {};
    var SURFACE = { basketball: [196, 140, 86], volleyball: [214, 160, 92], tennis: [58, 118, 170], swimming: [40, 140, 200], hockey: [214, 232, 244], running: [176, 72, 56], golf: [70, 150, 80], general: [92, 108, 132] };
    function grass() { return [58, 138, 74]; }

    SCENES.bars = function (spec) {
        var m = new Model(), bars = spec.bars || [], n = bars.length || 1, max = spec.max || Math.max.apply(null, bars.map(function (b) { return b.value; }).concat([1]));
        var span = Math.min(3.2, 0.32 * n + 0.6), gap = span / n, w = gap * 0.62;
        m.poly([[-span / 2 - 0.2, 0, -0.5], [span / 2 + 0.2, 0, -0.5], [span / 2 + 0.2, 0, 0.5], [-span / 2 - 0.2, 0, 0.5]], [38, 54, 84], { flat: true, under: true });
        for (var g = 1; g <= 4; g++) { var gy = g / 4 * 1.25; m.line([-span / 2 - 0.2, gy, 0.5], [span / 2 + 0.2, gy, 0.5], 'rgba(143,208,255,0.12)', 1); }
        bars.forEach(function (b, i) {
            var x = -span / 2 + gap * (i + 0.5), h = Math.max(0.02, b.value / max * 1.25);
            m.box(x, 0, 0, w, h, w, b.value > 0 ? heat(b.value / max) : [70, 84, 108], { id: i });
            if (b.value > 0 && (n <= 16 || b.value === max)) { m.label([x, h + 0.12, 0], spec.short ? String(b.value) : String(b.value), { id: i, small: n > 10 }); }
            if (n <= 7 || (n > 10 && (i % Math.ceil(n / 5) === 0 || i === n - 1))) { m.label([x, -0.1, -0.35], b.short || b.label, { small: true }); }
        });
        return { model: m, cam: { yaw: -0.45, pitch: 0.42, dist: 3.6 + span * 0.35, cy: 0.5 } };
    };

    // the body: parts named after the muscle groups they show
    var PARTS = {
        quads: 'thighF', hamstrings: 'thighB', adductors: 'thighF', glutes: 'hips', calves: 'shin', abs: 'abs', obliques: 'abs', core: 'abs',
        pectorals: 'chest', chest: 'chest', deltoids: 'shoulder', shoulders: 'shoulder', biceps: 'upperArm', triceps: 'upperArm', forearms: 'forearm',
        lats: 'back', trapezius: 'back', traps: 'back', back: 'back', 'lower back': 'back', 'hip flexors': 'thighF', neck: 'back'
    };
    // the AI coach writes muscles many ways ("Quadriceps", "hip flexors", "full body")
    var ALIAS = [[/quad/, 'thighF'], [/hamstring/, 'thighB'], [/glute|hip extensor/, 'hips'], [/calf|calves|soleus|achilles|ankle/, 'shin'], [/adductor|groin|hip flexor|inner thigh/, 'thighF'],
        [/abdom|\babs?\b|core|oblique|trunk/, 'abs'], [/pec|chest/, 'chest'], [/delt|shoulder|rotator/, 'shoulder'], [/bicep|tricep|\barms?\b/, 'upperArm'], [/forearm|wrist|grip|hand/, 'forearm'],
        [/\blats?\b|latissimus|trap|back|rhomboid|spine|erector|neck/, 'back'], [/\blegs?\b|lower body/, 'thighF']];
    function partOf(k) { var n = String(k || '').toLowerCase().trim(); if (PARTS[n]) { return PARTS[n]; } for (var i = 0; i < ALIAS.length; i++) { if (ALIAS[i][0].test(n)) { return ALIAS[i][1]; } } return null; }
    SCENES.body = function (spec) {
        var full = Object.keys(spec.muscles || {}).some(function (k) { return /full body|whole body/i.test(k); });
        if (full) { spec = Object.assign({}, spec, { muscles: Object.assign({ quads: 1, hamstrings: 1, glutes: 1, calves: 1, abs: 1, pectorals: 1, deltoids: 1, biceps: 1, lats: 1 }, spec.muscles) }); }
        var m = new Model(), mus = spec.muscles || {}, w = {}, max = 0;
        Object.keys(mus).forEach(function (k) { var p = partOf(k); if (p) { w[p] = (w[p] || 0) + mus[k]; max = Math.max(max, w[p]); } });
        function col(part) { return w[part] ? heat(0.45 + 0.55 * w[part] / max) : SLATE; }
        var ids = { chest: 1, abs: 2, back: 3, shoulder: 4, upperArm: 5, forearm: 6, hips: 7, thighF: 8, thighB: 8, shin: 9 };
        m.poly([[-0.8, 0, -0.8], [0.8, 0, -0.8], [0.8, 0, 0.8], [-0.8, 0, 0.8]], [38, 54, 84], { flat: true, under: true });
        m.arc(0, 0, 0.6, 0, Math.PI * 2, 0.002, 'rgba(143,208,255,0.25)', 1);
        m.sphere([0, 1.78, 0], 0.13, SLATE);
        m.tube([0, 1.58, 0], [0, 1.66, 0], 0.06, SLATE);
        // torso: front faces = chest / abs, back faces = back
        m.box(0, 1.22, 0, 0.44, 0.36, 0.24, SLATE, { id: ids.chest, faces: { 2: col('chest'), 3: col('back'), 0: col('shoulder') } });
        m.box(0, 0.95, 0, 0.38, 0.27, 0.21, SLATE, { id: ids.abs, faces: { 2: col('abs'), 3: col('back'), 4: col('abs'), 5: col('abs') } });
        m.box(0, 0.82, 0, 0.4, 0.14, 0.23, col('hips'), { id: ids.hips });
        [-1, 1].forEach(function (s) {
            m.sphere([s * 0.27, 1.52, 0], 0.085, col('shoulder'), { id: ids.shoulder });
            m.tube([s * 0.28, 1.47, 0], [s * 0.34, 1.18, 0.02], 0.062, col('upperArm'), { id: ids.upperArm });
            m.tube([s * 0.34, 1.18, 0.02], [s * 0.37, 0.92, -0.06], 0.05, col('forearm'), { id: ids.forearm });
            m.sphere([s * 0.38, 0.88, -0.07], 0.045, SLATE);
            m.tube([s * 0.11, 0.84, 0], [s * 0.13, 0.48, -0.02], 0.085, w.thighF || w.thighB ? col(w.thighF >= (w.thighB || 0) ? 'thighF' : 'thighB') : SLATE, { id: ids.thighF });
            m.tube([s * 0.13, 0.48, -0.02], [s * 0.13, 0.1, 0.02], 0.06, col('shin'), { id: ids.shin });
            m.box(s * 0.13, 0.0, -0.04, 0.09, 0.07, 0.2, SLATE);
        });
        var names = { 1: 'Chest', 2: 'Core', 3: 'Back', 4: 'Shoulders', 5: 'Arms', 6: 'Forearms', 7: 'Glutes', 8: 'Thighs', 9: 'Calves' };
        var pos = { 1: [0.0, 1.32, -0.3], 2: [0.0, 0.98, -0.3], 4: [0.42, 1.58, 0], 5: [0.5, 1.3, 0], 7: [0, 0.8, 0.3], 8: [0.32, 0.6, -0.1], 9: [0.3, 0.25, 0], 3: [0, 1.3, 0.3], 6: [0.52, 1.0, 0] };
        Object.keys(ids).forEach(function (part) { if (w[part] && pos[ids[part]]) { m.label(pos[ids[part]], names[ids[part]], { id: ids[part], strong: w[part] === max }); } });
        return { model: m, cam: { yaw: 0.5, pitch: 0.18, dist: 4.4, cy: 1.05, sway: 0.9 }, names: names };
    };

    // the muscle map: a body with 14 muscle groups, each one its own shape you can tap
    // (scripts/muscle-3d.js). spec.state = { quads: 'ai' | 'manual' | 'both' }, the front faces -z.
    var ANAT = [
        ['pectorals', 'Chest', [[-0.08, 1.37, -0.085], [0.08, 1.37, -0.085]], [0.085, 0.06, 0.04]],
        ['deltoids', 'Shoulders', [[-0.215, 1.44, 0], [0.215, 1.44, 0]], [0.07, 0.075, 0.07]],
        ['biceps', 'Biceps', [[-0.255, 1.25, -0.035], [0.255, 1.25, -0.035]], [0.04, 0.09, 0.04]],
        ['triceps', 'Triceps', [[-0.255, 1.26, 0.035], [0.255, 1.26, 0.035]], [0.042, 0.1, 0.04]],
        ['forearms', 'Forearms', [[-0.285, 1.0, -0.01], [0.285, 1.0, -0.01]], [0.038, 0.11, 0.038]],
        ['abs', 'Abs', [[0, 1.13, -0.095]], [0.065, 0.13, 0.035]],
        ['obliques', 'Obliques', [[-0.125, 1.11, -0.055], [0.125, 1.11, -0.055]], [0.035, 0.1, 0.045]],
        ['trapezius', 'Traps', [[0, 1.47, 0.065]], [0.13, 0.06, 0.04]],
        ['lats', 'Lats', [[-0.11, 1.25, 0.085], [0.11, 1.25, 0.085]], [0.075, 0.13, 0.035]],
        ['glutes', 'Glutes', [[-0.08, 0.92, 0.09], [0.08, 0.92, 0.09]], [0.08, 0.085, 0.055]],
        ['quads', 'Quads', [[-0.1, 0.67, -0.045], [0.1, 0.67, -0.045]], [0.065, 0.17, 0.05]],
        ['hamstrings', 'Hamstrings', [[-0.1, 0.67, 0.045], [0.1, 0.67, 0.045]], [0.06, 0.16, 0.045]],
        ['adductors', 'Adductors', [[-0.045, 0.73, -0.005], [0.045, 0.73, -0.005]], [0.035, 0.12, 0.04]],
        ['calves', 'Calves', [[-0.1, 0.3, 0.035], [0.1, 0.3, 0.035]], [0.045, 0.11, 0.045]]
    ];
    SCENES.anatomy = function (spec, view) {
        var m = new Model(), st = spec.state || {}, SKIN = [66, 80, 104], MUS = [118, 136, 168], MAN = [80, 170, 255], hov = view && view.hover;
        m.ellipsoid([0, 0, 0], 0.5, 0.012, 0.5, [38, 54, 84], { under: true });
        m.ellipsoid([0, 1.69, 0], 0.1, 0.12, 0.105, SKIN, { smooth: true });
        m.tube([0, 1.52, 0], [0, 1.6, 0], 0.05, SKIN, { smooth: true });
        m.ellipsoid([0, 1.28, 0], 0.17, 0.25, 0.1, SKIN, { smooth: true });
        m.ellipsoid([0, 0.96, 0], 0.155, 0.11, 0.095, SKIN, { smooth: true });
        [-1, 1].forEach(function (k) {
            m.tube([k * 0.22, 1.42, 0], [k * 0.26, 1.13, 0], 0.045, SKIN, { smooth: true });
            m.tube([k * 0.26, 1.13, 0], [k * 0.29, 0.88, -0.02], 0.035, SKIN, { smooth: true });
            m.ellipsoid([k * 0.295, 0.83, -0.025], 0.03, 0.05, 0.02, SKIN, { smooth: true });
            m.tube([k * 0.1, 0.9, 0], [k * 0.1, 0.46, 0], 0.07, SKIN, { smooth: true });
            m.tube([k * 0.1, 0.46, 0], [k * 0.1, 0.07, 0.01], 0.05, SKIN, { smooth: true });
            m.box(k * 0.1, 0, -0.03, 0.08, 0.06, 0.18, SKIN, { smooth: true });
        });
        ANAT.forEach(function (a) {
            var s2 = st[a[0]], col = s2 === 'ai' || s2 === 'both' ? ORANGE : s2 === 'manual' ? MAN : MUS;
            if (a[0] === hov) { col = mix(col, [255, 255, 255], 0.3); }
            a[2].forEach(function (c) { m.ellipsoid(c, a[3][0], a[3][1], a[3][2], col, { id: a[0], smooth: true }); });
            if (s2 || a[0] === hov) { var c0 = a[2][a[2].length - 1]; m.label([c0[0] + (c0[0] >= 0 ? 0.16 : -0.16), c0[1], c0[2] < 0 ? c0[2] - 0.12 : c0[2] + 0.12], a[1], { id: a[0], strong: a[0] === hov, small: a[0] !== hov, n: [c0[0] >= 0 ? 0.3 : -0.3, 0, c0[2] < 0 ? -1 : 1] }); }
        });
        return { model: m, cam: { yaw: spec.yaw != null ? spec.yaw : 0.35, pitch: 0.1, dist: 2.35, cy: 0.92, sway: spec.sway == null ? 0.6 : spec.sway }, names: ANAT.reduce(function (o, a) { o[a[0]] = a[1]; return o; }, {}) };
    };

    SCENES.field = function (spec) {
        var m = new Model(), sp = String(spec.sport || 'general').toLowerCase(), space = String(spec.space || '').toLowerCase(), gear = String(spec.gear || '').toLowerCase();
        var W = 2.4, D = 1.3, L = 'rgba(255,255,255,0.85)', y = 0.003;
        if (/swim/.test(sp)) { W = 2.5; D = 1.2; }
        if (/tennis|volleyball/.test(sp)) { W = 2.2; D = 1.05; }
        if (/baseball|softball|cricket|golf/.test(sp)) { W = 2.2; D = 2.2; }
        var surf = SURFACE[sp] || (/soccer|football|rugby|lacrosse|baseball|softball|cricket/.test(sp) ? grass() : SURFACE.general);
        m.box(0, -0.06, 0, W + 0.08, 0.06, D + 0.08, [24, 32, 48], { under: true });
        m.poly([[-W / 2, 0, -D / 2], [W / 2, 0, -D / 2], [W / 2, 0, D / 2], [-W / 2, 0, D / 2]], surf, { flat: true, under: true });
        var hx = W / 2 - 0.04, hz = D / 2 - 0.04;
        function rect(x0, z0, x1, z1) { m.path([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], L, 1.4, true); }
        var mark = m.lines.length;
        if (/basketball/.test(sp)) {
            rect(-hx, -hz, hx, hz); m.line([0, y, -hz], [0, y, hz], L); m.arc(0, 0, 0.18, 0, Math.PI * 2, y, L);
            [-1, 1].forEach(function (s) { rect(s * hx, -0.25, s * (hx - 0.5), 0.25); m.arc(s * (hx - 0.5), 0, 0.18, s > 0 ? Math.PI / 2 : -Math.PI / 2, s > 0 ? Math.PI * 1.5 : Math.PI / 2, y, L); m.arc(s * (hx - 0.12), 0, 0.68, s > 0 ? Math.PI * 0.6 : -Math.PI * 0.4, s > 0 ? Math.PI * 1.4 : Math.PI * 0.4, y, L);
                m.tube([s * (hx + 0.06), 0, 0], [s * (hx + 0.06), 0.42, 0], 0.02, [200, 210, 220]); m.box(s * (hx + 0.02), 0.36, 0, 0.02, 0.16, 0.28, [240, 244, 250]); m.arc(s * (hx - 0.08), 0, 0.06, 0, Math.PI * 2, 0.34, 'rgba(255,120,40,0.95)', 2.2); });
        } else if (/soccer|lacrosse|hockey|football|rugby/.test(sp)) {
            rect(-hx, -hz, hx, hz); m.line([0, y, -hz], [0, y, hz], L); m.arc(0, 0, 0.2, 0, Math.PI * 2, y, L);
            if (/football/.test(sp)) { for (var yd = -4; yd <= 4; yd++) { m.line([yd * hx / 5, y, -hz], [yd * hx / 5, y, hz], 'rgba(255,255,255,0.5)', 1); } }
            [-1, 1].forEach(function (s) {
                if (/soccer|lacrosse|hockey/.test(sp)) { rect(s * hx, -0.32, s * (hx - 0.32), 0.32); m.path([[s * hx, 0, -0.1], [s * hx, 0.12, -0.1], [s * hx, 0.12, 0.1], [s * hx, 0, 0.1]], 'rgba(255,255,255,0.95)', 2); }
                else { m.path([[s * (hx + 0.02), 0, -0.08], [s * (hx + 0.02), 0.45, -0.08]], '#ffd84a', 2.2); m.path([[s * (hx + 0.02), 0, 0.08], [s * (hx + 0.02), 0.45, 0.08]], '#ffd84a', 2.2); m.line([s * (hx + 0.02), 0.18, -0.08], [s * (hx + 0.02), 0.18, 0.08], '#ffd84a', 2.2); }
            });
        } else if (/tennis|volleyball/.test(sp)) {
            rect(-hx, -hz, hx, hz); if (/tennis/.test(sp)) { rect(-hx * 0.55, -hz * 0.75, hx * 0.55, hz * 0.75); m.line([-hx * 0.55, y, 0], [hx * 0.55, y, 0], L); } else { m.line([-hx / 3, y, -hz], [-hx / 3, y, hz], L); m.line([hx / 3, y, -hz], [hx / 3, y, hz], L); }
            var nh = /volleyball/.test(sp) ? 0.4 : 0.14;
            m.poly([[0, nh * 0.55, -hz - 0.05], [0, nh, -hz - 0.05], [0, nh, hz + 0.05], [0, nh * 0.55, hz + 0.05]], [240, 244, 250], { flat: true, alpha: 0.55, noCull: true });
            m.tube([0, 0, -hz - 0.06], [0, nh, -hz - 0.06], 0.015, [200, 210, 220]); m.tube([0, 0, hz + 0.06], [0, nh, hz + 0.06], 0.015, [200, 210, 220]);
        } else if (/swim/.test(sp)) {
            for (var ln = 1; ln < 6; ln++) { var lz = -hz + ln * (2 * hz / 6); m.path([[-hx, 0.01, lz], [hx, 0.01, lz]], 'rgba(255,210,80,0.9)', 2); }
            m.line([-hx + 0.25, y, -hz], [-hx + 0.25, y, hz], 'rgba(255,255,255,0.5)'); m.line([hx - 0.25, y, -hz], [hx - 0.25, y, hz], 'rgba(255,255,255,0.5)');
        } else if (/running/.test(sp)) {
            [0.42, 0.52, 0.62].forEach(function (r, i) { m.arc(-0.5, 0, r, Math.PI / 2, Math.PI * 1.5, y, i ? 'rgba(255,255,255,0.6)' : L); m.arc(0.5, 0, r, -Math.PI / 2, Math.PI / 2, y, i ? 'rgba(255,255,255,0.6)' : L); m.line([-0.5, y, -r], [0.5, y, -r], i ? 'rgba(255,255,255,0.6)' : L); m.line([-0.5, y, r], [0.5, y, r], i ? 'rgba(255,255,255,0.6)' : L); });
            m.poly([[-0.5, 0.001, -0.38], [0.5, 0.001, -0.38], [0.5, 0.001, 0.38], [-0.5, 0.001, 0.38]], grass(), { flat: true });
        } else if (/baseball|softball/.test(sp)) {
            var b = 0.45; m.poly([[0, 0.002, -0.95], [b, 0.002, -0.95 + b], [0, 0.002, -0.95 + 2 * b], [-b, 0.002, -0.95 + b]], [190, 140, 90], { flat: true });
            m.path([[0, y, -0.95], [b, y, -0.95 + b], [0, y, -0.95 + 2 * b], [-b, y, -0.95 + b]], L, 1.4, true); m.line([0, y, -0.95], [1.05, y, 0.1], L); m.line([0, y, -0.95], [-1.05, y, 0.1], L);
            m.arc(0, -0.95, 1.9, Math.PI * 0.25, Math.PI * 0.75, y, 'rgba(255,255,255,0.5)');
        } else if (/cricket/.test(sp)) {
            m.arc(0, 0, 1.05, 0, Math.PI * 2, y, L); m.poly([[-0.07, 0.003, -0.35], [0.07, 0.003, -0.35], [0.07, 0.003, 0.35], [-0.07, 0.003, 0.35]], [196, 170, 110], { flat: true });
            [-0.33, 0.33].forEach(function (z) { [-0.03, 0, 0.03].forEach(function (x) { m.tube([x, 0, z], [x, 0.12, z], 0.006, [240, 230, 200]); }); });
        } else if (/golf/.test(sp)) {
            m.sphere([0.3, 0, 0.1], 0.6, [96, 180, 96], { }, 0.04); m.tube([0.3, 0, 0.1], [0.3, 0.5, 0.1], 0.01, [230, 230, 230]); m.poly([[0.3, 0.5, 0.1], [0.3, 0.4, 0.1], [0.48, 0.45, 0.1]], [230, 60, 60], { flat: true, noCull: true });
            m.arc(-0.7, -0.6, 0.25, 0, Math.PI * 2, y, 'rgba(255,255,255,0.6)');
        } else { rect(-hx, -hz, hx, hz); }

        // court markings lie on the surface: draw them straight after it
        m.lines.forEach(function (l) { if (l.a[1] <= 0.012 && l.b[1] <= 0.012) { l.under = true; } });
        // where this drill happens
        var zone = null;
        if (/half/.test(space)) { zone = [-hx, -hz, 0, hz]; }
        else if (/full|whole|length|field|pitch|court|rink|track|pool|course|range/.test(space)) { zone = [-hx, -hz, hx, hz]; }
        else if (/lane/.test(space)) { zone = [-hx, -0.2, hx, 0.2]; }
        else if (space) { var mt = /(\d+)\s*(?:x|by)\s*(\d+)/.exec(space), s1 = mt ? Math.min(1, Math.max(0.25, (+mt[1]) / 20)) : 0.35, s2 = mt ? Math.min(0.6, Math.max(0.2, (+mt[2]) / 20)) : 0.28; zone = [-s1, -s2, s1, s2]; }
        if (zone) {
            m.poly([[zone[0], 0.006, zone[1]], [zone[2], 0.006, zone[1]], [zone[2], 0.006, zone[3]], [zone[0], 0.006, zone[3]]], ORANGE, { flat: true, alpha: 0.28, id: 1 });
            m.path([[zone[0], 0.008, zone[1]], [zone[2], 0.008, zone[1]], [zone[2], 0.008, zone[3]], [zone[0], 0.008, zone[3]]], 'rgba(255,178,122,0.95)', 2, true);
            m.label([(zone[0] + zone[2]) / 2, 0.35, (zone[1] + zone[3]) / 2], spec.space, { strong: true });
        }
        if (/wall/.test(space)) { m.box(-hx + 0.02, 0, 0, 0.04, 0.5, 0.9, [150, 160, 180]); }
        var cx0 = zone ? zone[0] : -0.4, cx1 = zone ? zone[2] : 0.4, cz0 = zone ? zone[1] : -0.3, cz1 = zone ? zone[3] : 0.3;
        if (/cone|marker|disc/.test(gear) || /agility|shuttle|sprint|dribble|weave/.test(String(spec.name || '').toLowerCase())) {
            var pts = []; for (var c = 0; c < 5; c++) { var px = cx0 + (cx1 - cx0) * (0.15 + c * 0.175), pz = (c % 2 ? cz0 + (cz1 - cz0) * 0.3 : cz0 + (cz1 - cz0) * 0.7); pts.push([px, 0.01, pz]);
                m.tube([px, 0, pz], [px, 0.08, pz], 0.025, [255, 140, 40], {}, 6); }
            for (var pi = 0; pi < pts.length - 1; pi++) { if (pi % 1 === 0) { m.line(pts[pi], pts[pi + 1], 'rgba(143,208,255,0.9)', 1.6); } }
        }
        // the athlete
        var ax = cx0 + (cx1 - cx0) * 0.08, az = (cz0 + cz1) / 2;
        m.tube([ax, 0, az], [ax, 0.2, az], 0.03, BLUE); m.tube([ax, 0.2, az], [ax, 0.36, az], 0.045, BLUE); m.sphere([ax, 0.42, az], 0.04, [255, 200, 160]);
        if (/ball/.test(gear) || /basketball|soccer|volleyball|rugby|football/.test(sp)) { m.sphere([ax + 0.08, 0.04, az + 0.04], 0.035, /soccer/.test(sp) ? [240, 240, 240] : [230, 110, 40]); }
        return { model: m, cam: { yaw: -0.5, pitch: 0.62, dist: 3.4 + Math.max(W, D) * 0.3, cy: 0.1, sway: 0.45 } };
    };

    SCENES.stairs = function (spec, view) {
        var m = new Model(), st = spec.steps || [], n = st.length || 1, w = Math.min(0.5, 2.6 / n), sel = view ? view.selected : 0;
        m.poly([[-1.6, 0, -0.6], [1.6, 0, -0.6], [1.6, 0, 0.6], [-1.6, 0, 0.6]], [38, 54, 84], { flat: true, under: true });
        st.forEach(function (s, i) {
            var x = -w * n / 2 + w * (i + 0.5), h = 0.15 + i * (1.1 / n);
            m.box(x, 0, 0, w * 0.94, h, 0.7, i === sel ? ORANGE : i < sel ? mix(BLUE, ORANGE, 0.35) : BLUE, { id: i });
            m.label([x, h + 0.1, -0.1], String(i + 1), { id: i, strong: i === sel });
        });
        if (st.length) { var sx = -w * n / 2 + w * (sel + 0.5), sh = 0.15 + sel * (1.1 / n); m.tube([sx, sh, 0], [sx, sh + 0.18, 0], 0.04, [240, 244, 250]); m.sphere([sx, sh + 0.24, 0], 0.05, [255, 200, 160]); }
        return { model: m, cam: { yaw: -0.55, pitch: 0.42, dist: 5.2, cy: 0.55 } };
    };

    SCENES.rings = function (spec) {
        var m = new Model(), rs = spec.rings || [];
        rs.forEach(function (r, i) {
            var r1 = 1.05 - i * 0.3, r0 = r1 - 0.2, f = Math.max(0, Math.min(1, r.max ? r.value / r.max : 0)), y = 0.02 + i * 0.12;
            m.wedge(r0, r1, 0, Math.PI * 2, 0, y, [44, 58, 84], { under: true });
            if (f > 0) { m.wedge(r0, r1, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f, y, y + 0.12, i === 0 ? ORANGE : i === 1 ? BLUE : [150, 110, 220], { id: i }); }
            m.label([0, y + 0.3, -(r0 + r1) / 2], (r.label.length > 18 ? r.label.slice(0, 17) + '\u2026' : r.label) + ' ' + r.value + '/' + r.max, { id: i, strong: true, small: true });
        });
        return { model: m, cam: { yaw: 0.2, pitch: 0.95, dist: 4.3, cy: 0.1, sway: 0.5 } };
    };

    SCENES.plate = function (spec) {
        var m = new Model(), sl = (spec.slices || []).filter(function (s) { return s.value > 0; }), tot = sl.reduce(function (a, s) { return a + s.value; }, 0) || 1, a = -Math.PI / 2;
        var COLS = [[60, 170, 90], [255, 150, 60], [26, 120, 214], [220, 80, 90], [150, 110, 220], [240, 200, 70], [90, 200, 210]];
        m.wedge(0, 1.12, 0, Math.PI * 2, -0.05, 0, [230, 236, 244], { under: true });
        sl.forEach(function (s, i) {
            var span = s.value / tot * Math.PI * 2, mid = a + span / 2, h = 0.08 + 0.12 * (s.value / tot);
            var model = new Model(); model.wedge(0, 0.95, a, a + span, 0.0, h, COLS[i % COLS.length], { id: i });
            m.g++; model.polys.forEach(function (p) { p.g = m.g; p.pts = p.pts.map(function (v) { return [v[0] + Math.cos(mid) * 0.04, v[1], v[2] + Math.sin(mid) * 0.04]; }); m.polys.push(p); });
            m.label([Math.cos(mid) * 0.62, h + 0.12, Math.sin(mid) * 0.62], Math.round(s.value / tot * 100) + '%', { id: i, strong: true });
            a += span;
        });
        return { model: m, cam: { yaw: 0.3, pitch: 0.85, dist: 4.6, cy: 0.05, sway: 0.6 }, colors: COLS };
    };

    SCENES.stack = function (spec) {
        var m = new Model(), n = Math.max(0, Math.min(60, spec.count || 0)), per = 5, s = 0.24;
        m.poly([[-0.9, 0, -0.9], [0.9, 0, -0.9], [0.9, 0, 0.9], [-0.9, 0, 0.9]], [38, 54, 84], { flat: true, under: true });
        for (var i = 0; i < n; i++) {
            var layer = Math.floor(i / per), k = i % per, ang = k / per * Math.PI * 2 + layer * 0.4;
            m.box(Math.cos(ang) * 0.32, layer * s, Math.sin(ang) * 0.32, s * 0.9, s * 0.92, s * 0.9, heat(Math.min(1, layer / 5)), { id: i });
        }
        if (!n) { m.box(0, 0, 0, 0.3, 0.02, 0.3, [70, 84, 108]); }
        m.label([0, Math.ceil(n / per) * s + 0.25, 0], n + (n === 1 ? ' day' : ' days'), { strong: true });
        return { model: m, cam: { yaw: 0.4, pitch: 0.35, dist: 3.2 + Math.ceil(n / per) * 0.25, cy: Math.ceil(n / per) * s / 2 + 0.2, sway: 0.8 } };
    };

    // ------------------------------------------------------------------ legends (the same data as text)
    function legend(type, spec, scene) {
        if (type === 'bars') {
            var many = (spec.bars || []).length > 10;
            return '<ol class="v3d-list v3d-bars">' + (spec.bars || []).map(function (b, i) {
                if (many && !b.value) { return ''; }
                var t = '<span class="v3d-k">' + esc(b.label) + '</span> <b>' + esc(b.value) + (spec.unit ? ' ' + esc(spec.unit) : '') + '</b>' + (b.note ? ' <span class="v3d-n">' + esc(b.note) + '</span>' : '');
                return '<li data-i="' + i + '">' + (b.href ? '<a href="' + esc(b.href) + '">' + t + '</a>' : t) + '</li>';
            }).join('') + '</ol>';
        }
        if (type === 'body') {
            var k = Object.keys(spec.muscles || {}).sort(function (a, b) { return spec.muscles[b] - spec.muscles[a]; });
            return k.length ? '<p class="v3d-p">Works: ' + k.map(function (x) { return '<b>' + esc(x) + '</b>'; }).join(', ') + '.</p>' : '<p class="v3d-p">' + esc(spec.empty || 'Nothing to show yet.') + '</p>';
        }
        if (type === 'field') { return '<p class="v3d-p">' + esc(spec.caption || ('Where: ' + (spec.space || 'any open space') + (spec.gear ? '. Gear: ' + spec.gear : '') + '.')) + '</p>' + (spec.href ? '<p class="v3d-p"><a class="v3d-go" href="' + esc(spec.href) + '">' + esc(spec.go || 'Open') + '</a></p>' : ''); }
        if (type === 'stairs') {
            return '<ol class="v3d-list v3d-steps">' + (spec.steps || []).map(function (s, i) {
                return '<li data-i="' + i + '"><button type="button" class="v3d-step" data-step="' + i + '" aria-pressed="false">' + esc(s.text) + '</button>' + (s.href ? ' <a href="' + esc(s.href) + '" class="v3d-go">' + esc(s.go || 'Go') + '</a>' : '') + '</li>';
            }).join('') + '</ol>';
        }
        if (type === 'rings') { return '<ul class="v3d-list">' + (spec.rings || []).map(function (r, i) { return '<li data-i="' + i + '"><span class="v3d-dot d' + i + '"></span>' + esc(r.label) + ': <b>' + esc(r.value) + ' of ' + esc(r.max) + '</b>' + (r.note ? ' <span class="v3d-n">' + esc(r.note) + '</span>' : '') + '</li>'; }).join('') + '</ul>'; }
        if (type === 'plate') {
            var tot = (spec.slices || []).reduce(function (a, s) { return a + s.value; }, 0) || 1, cols = scene.colors;
            return '<ul class="v3d-list">' + (spec.slices || []).filter(function (s) { return s.value > 0; }).map(function (s, i) { return '<li data-i="' + i + '"><span class="v3d-dot" style="background:' + rgb(cols[i % cols.length]) + '"></span>' + esc(s.label) + ': <b>' + Math.round(s.value / tot * 100) + '%</b>' + (s.note ? ' <span class="v3d-n">' + esc(s.note) + '</span>' : '') + '</li>'; }).join('') + '</ul>';
        }
        if (type === 'anatomy') { return spec.legendHtml || ''; }
        if (type === 'stack') { return '<p class="v3d-p">' + esc(spec.caption || '') + '</p>'; }
        return '';
    }

    // ------------------------------------------------------------------ mounting
    var views = [], io = null, raf = 0;
    function loop(now) {
        raf = 0;
        var any = false;
        views = views.filter(function (v) { return v.c.isConnected; });
        views.forEach(function (v) {
            if (!v.visible) { return; }
            if (!reduce() && v.sway && now - v.userAt > 5000) { v.yaw = v.base + Math.sin((now - v.t0) / 2600) * v.sway * 0.5; any = true; v.draw(); }
            else if (v.dirty) { v.draw(); }
            if (v.auto && !reduce() && now - v.userAt > 6000 && now - v.autoAt > 3200) { v.autoAt = now; v.step((v.selected + 1) % v.auto); }
            if (v.auto && !reduce()) { any = true; }
            v.dirty = false;
        });
        if (any) { raf = requestAnimationFrame(loop); }
    }
    function kick() { if (!raf) { raf = requestAnimationFrame(loop); } }

    function mount(slot) {
        if (slot.getAttribute('data-v3d-on')) { return; }
        var type = slot.getAttribute('data-v3d'), spec = {};
        try { var js = slot.querySelector('script[type="application/json"]'); if (js) { spec = JSON.parse(js.textContent || '{}'); } } catch (e) {}
        var src = slot.getAttribute('data-src');
        if (src && SOURCES[src]) {
            slot.setAttribute('data-v3d-on', 'wait');
            Promise.resolve(SOURCES[src](spec, slot)).then(function (s) { slot.removeAttribute('data-v3d-on'); if (s) { build(slot, s.type || type, s); } else { slot.hidden = true; } }).catch(function () { slot.hidden = true; });
            return;
        }
        build(slot, type, spec);
    }
    function build(slot, type, spec) {
        if (!SCENES[type]) { return; }
        slot.setAttribute('data-v3d-on', '1');
        var scene = SCENES[type](spec, { selected: 0 });
        var title = spec.title || '', id = 'v3d' + Math.random().toString(36).slice(2, 8);
        slot.innerHTML =
            '<figure class="v3d" aria-labelledby="' + id + '">' +
            '<div class="v3d-stage"><canvas aria-hidden="true"></canvas><span class="v3d-tip" aria-hidden="true" hidden></span>' +
            '<div class="v3d-ctl"><button type="button" class="v3d-turn" data-turn="-1" aria-label="Turn left">&#8634;</button><button type="button" class="v3d-turn" data-turn="1" aria-label="Turn right">&#8635;</button></div></div>' +
            '<figcaption><span class="v3d-title" id="' + id + '">' + esc(title) + '</span>' + (spec.sub ? '<span class="v3d-sub">' + esc(spec.sub) + '</span>' : '') + legend(type, spec, scene) + '</figcaption></figure>';
        var canvas = slot.querySelector('canvas'), tip = slot.querySelector('.v3d-tip');
        var v = new View(canvas, scene.model, scene.cam);
        v.spec = spec; v.type = type; v.selected = type === 'stairs' ? 0 : null;
        views.push(v);
        function tipFor(i) {
            if (i == null) { return ''; }
            if (spec.tip) { return spec.tip(i); }
            if (type === 'bars') { var b = spec.bars[i]; return b.label + ': ' + b.value + (spec.unit ? ' ' + spec.unit : '') + (b.href ? ' (tap to open)' : ''); }
            if (type === 'body') { return scene.names[i] || ''; }
            if (type === 'rings') { var r = spec.rings[i]; return r.label + ': ' + r.value + ' of ' + r.max; }
            if (type === 'plate') { var s = spec.slices.filter(function (x) { return x.value > 0; })[i]; return s ? s.label : ''; }
            if (type === 'stairs') { return 'Step ' + (i + 1); }
            if (type === 'stack') { return 'Day ' + (i + 1); }
            if (type === 'field') { return spec.space || ''; }
            return '';
        }
        // stairs: one step at a time, shown on the stage and in the list
        if (type === 'stairs') {
            var list = slot.querySelector('.v3d-steps');
            v.auto = spec.auto === false ? 0 : (spec.steps || []).length; v.autoAt = performance.now();
            v.step = function (i) {
                v.selected = i; v.model = SCENES.stairs(spec, v).model; v.dirty = true;
                list.querySelectorAll('.v3d-step').forEach(function (b, k) { b.setAttribute('aria-pressed', k === i ? 'true' : 'false'); b.parentNode.classList.toggle('on', k === i); });
                tip.hidden = false; tip.textContent = (i + 1) + '. ' + (spec.steps[i] ? spec.steps[i].text : '');
                kick();
            };
            list.addEventListener('click', function (e) { var b = e.target.closest('[data-step]'); if (b) { v.userAt = performance.now(); v.step(+b.getAttribute('data-step')); } });
            v.step(Math.max(0, Math.min((spec.steps || []).length - 1, spec.start || 0)));
        }
        // turning: drag sideways on the stage (vertical drags still scroll the page), or the buttons
        var drag = null;
        canvas.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY, yaw: v.yaw, pitch: v.pitch, moved: false }; v.userAt = performance.now(); });
        canvas.addEventListener('pointermove', function (e) {
            var r = canvas.getBoundingClientRect();
            if (drag) {
                var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
                if (!drag.moved && Math.abs(dx) < 6 && Math.abs(dy) < 6) { return; }
                drag.moved = true;
                v.yaw = drag.yaw + dx * 0.012; v.base = v.yaw;
                if (e.pointerType === 'mouse') { v.pitch = Math.max(0.05, Math.min(1.3, drag.pitch + dy * 0.008)); }
                v.userAt = performance.now(); v.dirty = true; kick(); return;
            }
            if (e.pointerType !== 'mouse') { return; }
            var id2 = v.pick(e.clientX - r.left, e.clientY - r.top);
            if (id2 !== v.hover) { v.hover = id2; if (type === 'anatomy') { v.model = SCENES.anatomy(spec, v).model; } v.dirty = true; kick(); canvas.style.cursor = id2 != null && type === 'bars' && spec.bars[id2] && spec.bars[id2].href ? 'pointer' : 'grab'; if (type !== 'stairs') { tip.hidden = id2 == null; tip.textContent = tipFor(id2); } }
        });
        function up(e) {
            if (!drag) { return; }
            var moved = drag.moved; drag = null;
            if (moved) { return; }
            var r = canvas.getBoundingClientRect(), hit = v.pick(e.clientX - r.left, e.clientY - r.top);
            if (hit == null) { return; }
            if (spec.onPick) { spec.onPick(hit, v); return; }
            if (type === 'stairs') { v.step(hit); return; }
            if (type === 'bars' && spec.bars[hit] && spec.bars[hit].href) { location.href = spec.bars[hit].href; return; }
            v.selected = hit; v.dirty = true; kick(); tip.hidden = false; tip.textContent = tipFor(hit);
            slot.querySelectorAll('[data-i]').forEach(function (li) { li.classList.toggle('on', +li.getAttribute('data-i') === hit); });
        }
        canvas.addEventListener('pointerup', up);
        canvas.addEventListener('pointercancel', function () { drag = null; });
        canvas.addEventListener('pointerleave', function () { if (v.hover != null) { v.hover = null; v.dirty = true; kick(); if (type !== 'stairs') { tip.hidden = true; } } });
        slot.querySelector('.v3d-ctl').addEventListener('click', function (e) { var b = e.target.closest('[data-turn]'); if (!b) { return; } v.userAt = performance.now(); v.yaw += 0.5 * +b.getAttribute('data-turn'); v.base = v.yaw; v.dirty = true; kick(); });
        // the list highlights its piece of the scene
        slot.querySelector('figcaption').addEventListener('pointerover', function (e) { var li = e.target.closest('[data-i]'); if (li && type !== 'stairs') { v.hover = +li.getAttribute('data-i'); v.dirty = true; kick(); } });
        slot.querySelector('figcaption').addEventListener('focusin', function (e) { var li = e.target.closest('[data-i]'); if (li && type !== 'stairs') { v.hover = +li.getAttribute('data-i'); v.dirty = true; kick(); } });
        if (!io) {
            io = new IntersectionObserver(function (es) { es.forEach(function (en) { var vv = en.target.__v3d; if (vv) { vv.visible = en.isIntersecting; if (vv.visible) { vv.dirty = true; kick(); } } }); }, { rootMargin: '80px' });
            window.addEventListener('resize', function () { views.forEach(function (x) { x.dirty = true; }); kick(); });
            H.addEventListener && new MutationObserver(function () { views.forEach(function (x) { x.dirty = true; }); kick(); }).observe(H, { attributes: true, attributeFilter: ['class'] });
        }
        // a list taller than its box scrolls: keyboard users can reach it too
        slot.querySelectorAll('.v3d-list').forEach(function (l) {
            if (l.scrollHeight > l.clientHeight + 2 && !l.querySelector('a, button')) { l.tabIndex = 0; l.setAttribute('aria-label', (title || 'Details') + ', list'); }
        });
        canvas.__v3d = v; io.observe(canvas);
        v.update = function (ns) {
            spec = Object.assign({}, spec, ns); v.spec = spec;
            var sc = SCENES[type](spec, v); v.model = sc.model;
            var cap = slot.querySelector('figcaption'), lg = legend(type, spec, sc), tmp = document.createElement('div');
            tmp.innerHTML = lg;
            var old = cap.querySelector('.v3d-list, .v3d-p');
            if (old && tmp.firstChild && type !== 'stairs') { cap.querySelectorAll('.v3d-list, .v3d-p').forEach(function (x) { x.remove(); }); while (tmp.firstChild) { cap.appendChild(tmp.firstChild); } }
            var st = cap.querySelector('.v3d-sub'); if (st && ns.sub) { st.textContent = ns.sub; }
            v.dirty = true; kick();
        };
        slot.__v3d = v;
        // following the interval timer: rings fill, the steps show the phase you are in
        if (spec.live === 'timer' || spec.followTimer) {
            document.addEventListener('cognicoach:it', function (e) {
                var d = e.detail || {};
                if (!canvas.isConnected) { return; }
                if (type === 'rings') {
                    var roundsDone = d.kind === 'done' ? d.rounds : Math.max(0, d.kind === 'rest' ? d.round : d.round - 1);
                    v.update({ rings: [{ label: 'Rounds', value: roundsDone, max: d.rounds }, { label: 'Seconds done', value: d.done, max: d.total }],
                        sub: d.kind === 'idle' ? d.rounds + ' rounds of ' + d.work + ' s work' + (d.rest ? ' and ' + d.rest + ' s rest' : '') + '. Press Start.' : d.kind === 'done' ? 'Set finished. Nice work.' : (d.kind === 'prep' ? 'Get ready: ' : d.kind === 'work' ? 'Work: ' : 'Rest: ') + d.left + ' s left, round ' + d.round + ' of ' + d.rounds + '.' });
                } else if (type === 'stairs' && v.step) {
                    var k = { idle: 0, prep: 0, work: 1, rest: 2, done: 4 }[d.kind];
                    if (d.kind === 'work' && d.round > 1 && d.left <= 3) { k = 3; }
                    if (k != null && k !== v.selected) { v.userAt = performance.now(); v.step(k); }
                }
            });
        }
        v.draw();
    }
    // build (or rebuild) a scene in a slot from a spec, e.g. live in a workout
    function render(slot, type, spec) { slot.removeAttribute('data-v3d-on'); slot.setAttribute('data-v3d', type); build(slot, type, spec || {}); return slot.__v3d; }
    function scan(root) { (root || document).querySelectorAll('[data-v3d]').forEach(mount); }

    // ------------------------------------------------------------------ data from this device
    function read(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
    function history() { var h = read('cognicoach-history', []); return Array.isArray(h) ? h.filter(function (r) { return r && r.date; }) : []; }
    function minutes(r) { var len = Number(r.workoutLength) || Number(r.minutes) || 0; if (r.drillsTotal > 0 && !r.completed) { len = Math.round(len * (r.drillsCompleted || 0) / r.drillsTotal); } return len; }
    function dkey(t) { var d = new Date(t); return d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate(); }
    var WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    function profile() { return read('cognicoach-profile', {}) || {}; }
    var drillsP = null;
    function drills() { if (!drillsP) { drillsP = fetch('data/drills.json').then(function (r) { return r.json(); }).catch(function () { return { sports: {} }; }); } return drillsP; }
    function sportKey(name) { var n = String(name || '').toLowerCase(); return n || 'general'; }
    function sportPage(key, data) { var s = data.sports && data.sports[key]; return s && s.page ? s.page : null; }
    var SOURCES = {
        // minutes trained on each of the last N days
        'history-days': function (spec) {
            var n = spec.days || 14, h = history(), by = {};
            h.forEach(function (r) { var k = dkey(r.date); by[k] = (by[k] || 0) + minutes(r); });
            var bars = [], total = 0;
            for (var i = n - 1; i >= 0; i--) { var d = new Date(); d.setDate(d.getDate() - i); var v = by[dkey(d)] || 0; total += v; bars.push({ label: i === 0 ? 'Today' : WD[d.getDay()] + ' ' + d.getDate(), short: i === 0 ? 'Today' : WD[d.getDay()].charAt(0), value: v, href: 'dashboard.html#history' }); }
            return Object.assign({ unit: 'min', bars: bars, sub: total ? total + ' minutes in the last ' + n + ' days. Tap a day to see it.' : 'Your workouts fill this in. Train today to start it.' }, spec);
        },
        // minutes per sport (all time)
        'sport-split': function (spec) {
            var by = {};
            history().forEach(function (r) { var s = r.sport || 'Other'; by[s] = (by[s] || 0) + minutes(r); });
            var sl = Object.keys(by).map(function (k) { return { label: k, value: by[k], note: by[k] + ' min' }; }).sort(function (a, b) { return b.value - a.value; }).slice(0, 7);
            if (!sl.length) { var sp = profile().defaultSport || 'Your sport'; sl = [{ label: sp, value: 1, note: 'no minutes yet' }]; }
            return Object.assign({ slices: sl, sub: 'All your training minutes, by sport.' }, spec);
        },
        // this week against the goal, today's XP, the program
        'rings-me': function (spec) {
            var h = history(), t0 = new Date(); t0.setHours(0, 0, 0, 0); var wk = new Date(t0); wk.setDate(wk.getDate() - ((wk.getDay() + 6) % 7));
            var week = h.filter(function (r) { return new Date(r.date) >= wk; }).length, goal = profile().weeklyGoal || read('cognicoach-coach', {}).weeklyGoal || 3;
            var wallet = read('cognicoach-wallet', {}) || {}, todayXp = 0;
            h.filter(function (r) { return new Date(r.date) >= t0; }).forEach(function (r) { todayXp += typeof r.xp === 'number' ? r.xp : minutes(r) + (r.completed ? 25 : 10); });
            var rings = [{ label: 'This week', value: week, max: Math.max(goal, week), note: 'workouts' }, { label: 'XP today', value: Math.min(todayXp, wallet.dailyGoal || 50), max: wallet.dailyGoal || 50 }];
            var pg = read('cognicoach-program', null);
            if (pg && pg.def && Array.isArray(pg.def.phases)) { var tot = pg.def.phases.reduce(function (a, p) { return a + p.weeks * p.days.length; }, 0); rings.push({ label: 'Program', value: (pg.done || []).length, max: tot, note: pg.def.name }); }
            return Object.assign({ rings: rings, sub: 'Your week, today and your program at a glance.' }, spec);
        },
        // one block per streak day
        'streak': function (spec) {
            var days = {}; history().forEach(function (r) { days[dkey(r.date)] = 1; });
            var d = new Date(); if (!days[dkey(d)]) { d.setDate(d.getDate() - 1); } var n = 0; while (days[dkey(d)]) { n++; d.setDate(d.getDate() - 1); }
            return Object.assign({ count: n, caption: n ? 'A ' + n + '-day streak: one block for every day in a row you trained.' : 'No streak yet: every day in a row you train adds a block.' }, spec);
        },
        // XP of the last 7 days
        'xp-days': function (spec) {
            var by = {}; history().forEach(function (r) { var k = dkey(r.date); by[k] = (by[k] || 0) + (typeof r.xp === 'number' ? r.xp : minutes(r) + (r.completed ? 25 : 10)); });
            var bars = []; for (var i = 6; i >= 0; i--) { var dd = new Date(); dd.setDate(dd.getDate() - i); bars.push({ label: i === 0 ? 'Today' : WD[dd.getDay()], value: by[dkey(dd)] || 0 }); }
            return Object.assign({ unit: 'XP', bars: bars, sub: 'XP you earned each day this week.' }, spec);
        },
        // today's quests as rings
        'quests': function (spec) {
            var Q = window.CogniEconomy && window.CogniEconomy.quests ? window.CogniEconomy.quests() : null;
            var list = Q && (Q.list || Q.quests || (Array.isArray(Q) ? Q : null));
            if (!list || !list.length) { return null; }
            return Object.assign({ rings: list.slice(0, 3).map(function (q) { return { label: q.text, value: q.progress, max: q.goal, note: q.done ? 'done' : '' }; }), sub: 'Today\'s quests: fill a ring to finish one.' }, spec);
        },
        // the athlete's sport field, with today's focus
        'my-field': function (spec) {
            var sp = profile().defaultSport || 'General';
            return drills().then(function (data) {
                var key = sportKey(sp), page = sportPage(key, data);
                return Object.assign({ sport: key, space: spec.space || '', caption: 'Your sport: ' + sp + '. Drag to look around the ' + (/swim/.test(key) ? 'pool' : /run/.test(key) ? 'track' : 'playing area') + '.', title: spec.title || (sp + ' in 3D'), href: page && page !== 'programs.html' ? page : '', go: 'Free ' + sp.toLowerCase() + ' drills' }, spec, { sport: key });
            });
        },
        // the muscles a focus works, from the drill library
        'focus-body': function (spec) {
            var sp = sportKey(profile().defaultSport || 'general');
            var focus = (document.getElementById('focus') || {}).value || spec.focus || '';
            return drills().then(function (data) {
                var list = ((data.sports[sp] || data.sports.general || {}).drills || []), mus = {}, f = focus.toLowerCase();
                var pick = list.filter(function (d) { return f && (String(d.focus).toLowerCase().indexOf(f) >= 0 || f.indexOf(String(d.focus).toLowerCase()) >= 0); });
                if (!pick.length) { pick = list.filter(function (d) { return d.phase === 'main'; }); }
                pick.forEach(function (d) { (d.muscles || []).forEach(function (m) { mus[m] = (mus[m] || 0) + 1; }); });
                return Object.assign({ muscles: mus, sub: focus ? 'Muscles drills for "' + focus + '" usually work.' : 'Muscles your sport\'s main drills work.' }, spec);
            });
        },
        // the interval timer's current set, live (timer.html: scripts/interval-timer.js sends cognicoach:it)
        'timer-live': function (spec) {
            var c = read('cognicoach-interval-timer', {}) || {}, q = new URLSearchParams(location.search);
            var wk = +(q.get('work') || c.work || 20), rs = +(q.get('rest') || (c.rest != null ? c.rest : 10)), n = +(q.get('rounds') || c.rounds || 8);
            return Object.assign({ live: 'timer', rings: [{ label: 'Rounds', value: 0, max: n }, { label: 'Seconds done', value: 0, max: n * wk + (n - 1) * rs }], sub: n + ' rounds of ' + wk + ' s work' + (rs ? ' and ' + rs + ' s rest' : '') + '. Press Start: the rings fill as you go.' }, spec);
        },
        // the week your coach planned (scripts/coach-week.js)
        'week-plan': function (spec) {
            function fromPlan() {
                var W = window.CogniCoachWeek, p = null;
                try { p = W && W.plan ? W.plan() : null; } catch (e) {}
                var rows = p && p.days;
                if (!rows || !rows.length) { return SOURCES['history-days'](Object.assign({}, spec, { days: 7, title: 'Your last 7 days' })); }
                return Object.assign({}, spec, { unit: 'min', bars: rows.slice(0, 7).map(function (r) { return { label: r.label, short: String(r.label || '').slice(0, 3), value: r.kind === 'train' ? (r.minutes || 0) : 0, note: r.kind === 'done' ? 'done: ' + (r.focus || '') : r.kind === 'rest' ? 'rest' : r.kind === 'game' ? 'game day' : (r.focus || ''), href: 'dashboard.html#dashWeek' }; }),
                    sub: 'The next 7 days your coach planned' + (p.program ? ' (with ' + p.program + ')' : '') + '. Rest days are flat. Tap a day to see it.' });
            }
            // the Workout page does not load the week planner itself: fetch it (it needs the coach, loaded there)
            if (window.CogniCoachWeek || !window.CogniCoachProfile) { return fromPlan(); }
            return new Promise(function (res) { var sc = document.createElement('script'); sc.src = 'scripts/coach-week.js'; sc.onload = function () { res(fromPlan()); }; sc.onerror = function () { res(fromPlan()); }; document.head.appendChild(sc); });
        }
    };

    function boot() { scan(); }
    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', boot); } else { boot(); }
    window.Cogni3D = { scan: scan, mount: mount, render: render, scenes: SCENES, sources: SOURCES };
})();
