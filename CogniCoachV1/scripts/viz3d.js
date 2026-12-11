// ==========================================================================
// Cogni3D: small, dependency-free 3D scenes that show real data (scripts/viz3d.js, styles/viz3d.css).
// A canvas renderer (perspective, flat shading, depth sort). Scenes hold still; dragging sideways
// (mouse or finger) turns them, the tilt stays fixed. Every scene also writes its data as text (legend), so it works for screen readers,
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
    // low to high: blue, violet, coral, orange (stops chosen so the middle stays vivid instead of a grey mix)
    var HEAT = [[0, [35, 115, 240]], [0.45, [120, 92, 240]], [0.72, [250, 96, 84]], [1, [255, 142, 40]]];
    function heat(t) {
        t = Math.max(0, Math.min(1, t));
        for (var i = 1; i < HEAT.length; i++) { if (t <= HEAT[i][0]) { return mix(HEAT[i - 1][1], HEAT[i][1], (t - HEAT[i - 1][0]) / (HEAT[i][0] - HEAT[i - 1][0])); } }
        return HEAT[HEAT.length - 1][1];
    }
    function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function reduce() { return H.classList.contains('a11y-reduce-motion'); }
    // a list that has to scroll gets a tab stop (unless it already holds links); one that fits loses it
    function focusLists(root) {
        root.querySelectorAll('.v3d-list[data-v3d-label]').forEach(function (l) {
            var over = l.scrollHeight > l.clientHeight + 2 && !l.querySelector('a, button');
            if (over && l.getAttribute('tabindex') !== '0') { l.tabIndex = 0; l.setAttribute('aria-label', l.getAttribute('data-v3d-label')); }
            else if (!over && l.hasAttribute('tabindex')) { l.removeAttribute('tabindex'); l.removeAttribute('aria-label'); }
            // a list with more below fades at its foot, so it does not look cut off
            var more = function () { l.classList.toggle('v3d-more', l.scrollTop + l.clientHeight < l.scrollHeight - 2); };
            if (!l.v3dMore) { l.v3dMore = true; l.addEventListener('scroll', more, { passive: true }); }
            more();
        });
    }

    // ------------------------------------------------------------------ geometry builders
    // A model is { polys: [{pts, color, id, flat, alpha, noCull}], lines: [{a, b, color, w}], labels: [{p, text, id, strong}] }
    function Model() { this.polys = []; this.lines = []; this.labels = []; this.u = 0; this.g = 0; this.inObj = false; }
    // every box, tube, sphere or wedge is one object: objects are drawn far to near, then their faces
    Model.prototype.obj = function (fn) { this.g++; this.inObj = true; fn.call(this); this.inObj = false; };
    Model.prototype.poly = function (pts, color, o) { o = o || {}; if (!this.inObj) { this.g++; } this.polys.push({ pts: pts, color: color, id: o.id, flat: o.flat, alpha: o.alpha, noCull: o.noCull, smooth: o.smooth, nrm: o.nrm, floor: o.floor, glow: o.glow, under: o.under ? ++this.u : 0, g: this.g }); };
    // with WebGL (HQ) shapes get exact normals, finer curves and rounded edges; the canvas fallback keeps the light versions
    function withN(o, n) { var r = {}; for (var k in o) { if (Object.prototype.hasOwnProperty.call(o, k)) { r[k] = o[k]; } } r.nrm = n; return r; }
    Model.prototype.box = function () { var a = arguments, self = this; this.obj(function () { self._box.apply(self, a); }); };
    Model.prototype._box = function (x, y, z, w, h, d, color, o) {
        if (HQ() && !(o && o.sharp)) { return this._rbox(x, y, z, w, h, d, color, o); }
        var X = x - w / 2, Z = z - d / 2, P = [[X, y, Z], [X + w, y, Z], [X + w, y, Z + d], [X, y, Z + d], [X, y + h, Z], [X + w, y + h, Z], [X + w, y + h, Z + d], [X, y + h, Z + d]];
        var F = [[4, 5, 6, 7], [3, 2, 1, 0], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [3, 0, 4, 7]];   // top, bottom, front(-z), back, right, left
        var self = this, faces = (o && o.faces) || {};
        // the camera is always above the floor, so a box's underside is never seen: leaving it out keeps the depth order right
        F.forEach(function (f, i) { if (i === 1 && !(o && o.bottom)) { return; } self.poly(f.map(function (k) { return P[k]; }), faces[i] || color, o); });
    };
    // a box with rounded edges: each face is a grid whose outer rows bend round a radius r (normals are exact)
    Model.prototype._rbox = function (x, y, z, w, h, d, color, o) {
        o = o || {};
        var E = [w / 2, h / 2, d / 2], C = [x, y + h / 2, z], r = Math.min(0.06, Math.min(w, h, d) * 0.16), k = r > 0.004 ? 3 : 0;
        var I = E.map(function (e) { return e - r; }), faces = o.faces || {}, self = this;
        function axis(e, i) { var a = [], j; if (!k) { return [-e, e]; } for (j = 0; j <= k; j++) { a.push(-i - r * (1 - j / k)); } for (j = 0; j <= k; j++) { a.push(i + r * j / k); } return a; }
        function map(p) {
            var q = [Math.max(-I[0], Math.min(I[0], p[0])), Math.max(-I[1], Math.min(I[1], p[1])), Math.max(-I[2], Math.min(I[2], p[2]))];
            var dd = [p[0] - q[0], p[1] - q[1], p[2] - q[2]], l = Math.hypot(dd[0], dd[1], dd[2]);
            var n = l > 1e-6 ? [dd[0] / l, dd[1] / l, dd[2] / l] : [0, 1, 0];
            return { p: [C[0] + q[0] + n[0] * r, C[1] + q[1] + n[1] * r, C[2] + q[2] + n[2] * r], n: n };
        }
        // face index as in _box: top, bottom, front(-z), back(+z), right(+x), left(-x)
        [[1, 1, 0, 2, 0], [1, -1, 0, 2, 1], [2, -1, 0, 1, 2], [2, 1, 0, 1, 3], [0, 1, 2, 1, 4], [0, -1, 2, 1, 5]].forEach(function (F) {
            if (F[4] === 1 && !o.bottom) { return; }
            var ax = F[0], sg = F[1], ua = F[2], va = F[3], U = axis(E[ua], I[ua]), V = axis(E[va], I[va]), col = faces[F[4]] || color;
            for (var a = 0; a < U.length - 1; a++) {
                for (var b = 0; b < V.length - 1; b++) {
                    var pts = [], ns = [];
                    [[a, b], [a + 1, b], [a + 1, b + 1], [a, b + 1]].forEach(function (ij) { var p = [0, 0, 0]; p[ax] = sg * E[ax]; p[ua] = U[ij[0]]; p[va] = V[ij[1]]; var m = map(p); pts.push(m.p); ns.push(m.n); });
                    self.poly(pts, col, withN(o, ns));
                }
            }
        });
    };
    // a tube from a to b (limbs), n sides
    Model.prototype.tube = function () { var a = arguments, self = this; this.obj(function () { self._tube.apply(self, a); }); };
    Model.prototype._tube = function (a, b, r, color, o, n) {
        n = HQ() ? Math.max(18, (n || 8) * 2) : n || 8; o = o || {};
        var ax = norm(sub(b, a)), up = Math.abs(ax[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], u = norm(cross(ax, up)), v = cross(ax, u), ra = [], rb = [];
        for (var i = 0; i < n; i++) {
            var t = i / n * Math.PI * 2, off = [u[0] * Math.cos(t) * r + v[0] * Math.sin(t) * r, u[1] * Math.cos(t) * r + v[1] * Math.sin(t) * r, u[2] * Math.cos(t) * r + v[2] * Math.sin(t) * r];
            ra.push([a[0] + off[0], a[1] + off[1], a[2] + off[2]]); rb.push([b[0] + off[0], b[1] + off[1], b[2] + off[2]]);
        }
        for (var j = 0; j < n; j++) {
            var k = (j + 1) % n, nj = norm(sub(ra[j], a)), nk = norm(sub(ra[k], a));
            this.poly([ra[j], ra[k], rb[k], rb[j]], color, withN(o, [nj, nk, nk, nj]));
        }
        var na = [-ax[0], -ax[1], -ax[2]], nA = [], nB = [];
        for (var q = 0; q < n; q++) { nA.push(na); nB.push(ax); }
        this.poly(ra.slice().reverse(), color, withN(o, nA)); this.poly(rb.slice(), color, withN(o, nB));
    };
    Model.prototype.sphere = function () { var a = arguments, self = this; this.obj(function () { self._sphere.apply(self, a); }); };
    Model.prototype._sphere = function (c, r, color, o, sy) {
        var la = HQ() ? 18 : 6, lo = HQ() ? 32 : 10, P = [];
        sy = sy || 1; o = o || {};
        for (var i = 0; i <= la; i++) {
            var th = i / la * Math.PI, row = [];
            for (var j = 0; j < lo; j++) { var ph = j / lo * Math.PI * 2; row.push([c[0] + r * Math.sin(th) * Math.cos(ph), c[1] + r * sy * Math.cos(th), c[2] + r * Math.sin(th) * Math.sin(ph)]); }
            P.push(row);
        }
        var nf = function (v) { return norm([v[0] - c[0], (v[1] - c[1]) / (sy * sy), v[2] - c[2]]); };
        for (var a = 0; a < la; a++) { for (var b = 0; b < lo; b++) { var b2 = (b + 1) % lo, Q = [P[a][b], P[a][b2], P[a + 1][b2], P[a + 1][b]]; this.poly(Q, color, withN(o, Q.map(nf))); } }
    };
    // a ring or pie wedge: radii r0..r1, angles a0..a1, from y0 to y1
    Model.prototype.wedge = function () { var a = arguments, self = this; this.obj(function () { self._wedge.apply(self, a); }); };
    Model.prototype._wedge = function (r0, r1, a0, a1, y0, y1, color, o) {
        var n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / (HQ() ? 0.05 : 0.2))), inner = [], outer = [];
        o = o || {};
        var up = [0, 1, 0], upN = [up, up, up, up];
        for (var i = 0; i <= n; i++) { var t = a0 + (a1 - a0) * i / n; inner.push([Math.cos(t) * r0, Math.sin(t) * r0]); outer.push([Math.cos(t) * r1, Math.sin(t) * r1]); }
        for (var j = 0; j < n; j++) {
            var I0 = inner[j], I1 = inner[j + 1], O0 = outer[j], O1 = outer[j + 1];
            var t0 = a0 + (a1 - a0) * j / n, t1 = a0 + (a1 - a0) * (j + 1) / n, o0 = [Math.cos(t0), 0, Math.sin(t0)], o1 = [Math.cos(t1), 0, Math.sin(t1)], i0 = [-o0[0], 0, -o0[2]], i1 = [-o1[0], 0, -o1[2]];
            this.poly([[I0[0], y1, I0[1]], [O0[0], y1, O0[1]], [O1[0], y1, O1[1]], [I1[0], y1, I1[1]]], color, withN(o, upN));
            this.poly([[O0[0], y0, O0[1]], [O1[0], y0, O1[1]], [O1[0], y1, O1[1]], [O0[0], y1, O0[1]]], color, withN(o, [o0, o1, o1, o0]));
            if (r0 > 0.001) { this.poly([[I1[0], y0, I1[1]], [I0[0], y0, I0[1]], [I0[0], y1, I0[1]], [I1[0], y1, I1[1]]], color, withN(o, [i1, i0, i0, i1])); }
        }
        var e0 = [[inner[0][0], y0, inner[0][1]], [outer[0][0], y0, outer[0][1]], [outer[0][0], y1, outer[0][1]], [inner[0][0], y1, inner[0][1]]];
        var e1 = [[outer[n][0], y0, outer[n][1]], [inner[n][0], y0, inner[n][1]], [inner[n][0], y1, inner[n][1]], [outer[n][0], y1, outer[n][1]]];
        this.poly(e0, color, Object.assign({ noCull: true }, o)); this.poly(e1, color, Object.assign({ noCull: true }, o));
    };
    Model.prototype.ellipsoid = function () { var a = arguments, self = this; this.obj(function () { self._ellipsoid.apply(self, a); }); };
    Model.prototype._ellipsoid = function (c, rx, ry, rz, color, o) {
        var la = HQ() ? 20 : 7, lo = HQ() ? 36 : 12, P = [];
        o = o || {};
        for (var i = 0; i <= la; i++) {
            var th = i / la * Math.PI, row = [];
            for (var j = 0; j < lo; j++) { var ph = j / lo * Math.PI * 2; row.push([c[0] + rx * Math.sin(th) * Math.cos(ph), c[1] + ry * Math.cos(th), c[2] + rz * Math.sin(th) * Math.sin(ph)]); }
            P.push(row);
        }
        var nf = function (v) { return norm([(v[0] - c[0]) / (rx * rx || 1), (v[1] - c[1]) / (ry * ry || 1), (v[2] - c[2]) / (rz * rz || 1)]); };
        for (var a = 0; a < la; a++) { for (var b = 0; b < lo; b++) { var b2 = (b + 1) % lo, Q = [P[a][b], P[a][b2], P[a + 1][b2], P[a + 1][b]]; this.poly(Q, color, withN(o, Q.map(nf))); } }
    };
    Model.prototype.line = function (a, b, color, w, under) { this.lines.push({ a: a, b: b, color: color, w: w || 1.5, under: under }); };
    Model.prototype.path = function (pts, color, w, closed) { for (var i = 0; i < pts.length - 1; i++) { this.line(pts[i], pts[i + 1], color, w); } if (closed) { this.line(pts[pts.length - 1], pts[0], color, w); } };
    Model.prototype.arc = function (cx, cz, r, a0, a1, y, color, w) { var pts = [], n = 24; for (var i = 0; i <= n; i++) { var t = a0 + (a1 - a0) * i / n; pts.push([cx + Math.cos(t) * r, y, cz + Math.sin(t) * r]); } this.path(pts, color, w); };
    Model.prototype.label = function (p, text, o) { o = o || {}; this.labels.push({ p: p, text: text, id: o.id, strong: o.strong, small: o.small, n: o.n }); };


    // ------------------------------------------------------------------ WebGL renderer
    // One shared WebGL context draws every scene (browsers cap live contexts), then each scene copies its picture into
    // its own canvas, where the labels are drawn on top. Light is fixed to the camera: a warm key light from the upper
    // left, a sky/ground fill, a soft orange fill from the right, a blue rim on the edges and a glossy floor that
    // reflects the models, with soft contact shadows. ?v3d=2d (or no WebGL) uses the canvas renderer below instead.
    var glS = null, lightBuild = false;
    // the text pass builds scenes light; the detailed model is built when the scene first comes into view
    function HQ() { return !lightBuild && !!getGL(); }
    function getGL() {
        if (glS !== null) { return glS || null; }
        glS = false;
        if (/[?&]v3d=2d/.test(location.search)) { return null; }
        var cv = document.createElement('canvas'), gl = null;
        try { gl = cv.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: false }); } catch (e) {}
        if (!gl) { return null; }
        // software WebGL (no GPU) is slow: the canvas renderer draws there instead, unless ?v3d=gl asks for WebGL
        try {
            var dbg = gl.getExtension('WEBGL_debug_renderer_info'), rn = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
            if (/swiftshader|llvmpipe|softpipe|software/i.test(rn) && !/[?&]v3d=gl/.test(location.search)) { return null; }
        } catch (e) {}
        var VIEW = [
            'uniform vec2 uYaw; uniform vec2 uPit; uniform float uDist; uniform float uCy; uniform vec2 uK; uniform float uMir;',
            'vec3 toView(vec3 p) { if (uMir > 0.5) { p.y = -p.y; } float x = p.x * uYaw.x - p.z * uYaw.y; float z = p.x * uYaw.y + p.z * uYaw.x; float y = p.y - uCy;',
            '  return vec3(x, y * uPit.x + z * uPit.y, z * uPit.x - y * uPit.y + uDist); }',
            'vec3 rotN(vec3 n) { if (uMir > 0.5) { n.y = -n.y; } float x = n.x * uYaw.x - n.z * uYaw.y; float z = n.x * uYaw.y + n.z * uYaw.x; return vec3(x, n.y * uPit.x + z * uPit.y, z * uPit.x - n.y * uPit.y); }',
            'vec4 toClip(vec3 q) { float n = 0.05, f = uDist + 12.0; return vec4(q.x * uK.x, q.y * uK.y + 0.06 * q.z, (q.z * (f + n) - 2.0 * f * n) / (f - n), q.z); }'
        ].join('\n');
        function prog(vs, fs) {
            function sh(t, src) { var x = gl.createShader(t); gl.shaderSource(x, src); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) { throw new Error(gl.getShaderInfoLog(x)); } return x; }
            var p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, 'precision mediump float;\n' + fs)); gl.linkProgram(p);
            if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { throw new Error(gl.getProgramInfoLog(p)); }
            var u = {}, a = {}, i, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
            for (i = 0; i < n; i++) { var un = gl.getActiveUniform(p, i).name; u[un] = gl.getUniformLocation(p, un); }
            n = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES);
            for (i = 0; i < n; i++) { var an = gl.getActiveAttrib(p, i).name; a[an] = gl.getAttribLocation(p, an); }
            return { p: p, u: u, a: a };
        }
        var P;
        try {
            P = {
                mesh: prog(VIEW + '\nattribute vec3 aP; attribute vec3 aN; attribute vec4 aC; attribute float aF;\nvarying vec3 vN; varying vec3 vV; varying vec4 vC; varying float vF; varying vec3 vW;\n' +
                    'void main() { vec3 q = toView(aP); vV = q; vN = rotN(aN); vC = aC; vF = aF; vW = aP; gl_Position = toClip(q); }',
                    'varying vec3 vN; varying vec3 vV; varying vec4 vC; varying float vF; varying vec3 vW; uniform float uAlpha; uniform float uFloorRF; uniform float uMirF;\n' +
                    'void main() {\n' +
                    '  if (uMirF > 0.5 && length(vW.xz) > uFloorRF * 0.98) { discard; }\n' +
                    '  float a = vC.a * uAlpha; vec3 c = vC.rgb;\n' +
                    '  if (vF > 0.5 && vF < 1.5) { gl_FragColor = vec4(c * a, a); return; }\n' +
                    '  vec3 N = normalize(vN); vec3 V = normalize(-vV);\n' +
                    '  if (vF < 0.5 && dot(N, V) < 0.0) { N = -N; }\n' +
                    '  vec3 L = normalize(vec3(-0.5, 0.85, -0.45)); vec3 L2 = normalize(vec3(0.85, 0.25, -0.2));\n' +
                    '  float d = max(dot(N, L), 0.0); float d2 = max(dot(N, L2), 0.0); float hemi = N.y * 0.5 + 0.5;\n' +
                    '  vec3 amb = mix(vec3(0.13, 0.14, 0.22), vec3(0.40, 0.48, 0.64), hemi);\n' +
                    '  float sp = pow(max(dot(N, normalize(L + V)), 0.0), 42.0);\n' +
                    '  float fr = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.6);\n' +
                    '  vec3 col = c * (amb * 0.8 + d * vec3(1.0, 0.96, 0.9) * 0.72 + d2 * vec3(1.0, 0.56, 0.24) * 0.16) + sp * 0.42 * (0.35 + 0.65 * d) + fr * vec3(0.2, 0.55, 1.0) * 0.42;\n' +
                    '  if (vF > 2.5) { col = max(col, c * 1.02) + c * 0.12; }\n' +
                    '  col = min(col, vec3(1.0)) - max(col - vec3(1.0), 0.0) * 0.0;\n' +
                    '  gl_FragColor = vec4(col * a, a); }'),
                line: prog(VIEW + '\nattribute vec3 aA; attribute vec3 aB; attribute vec2 aS; attribute vec4 aC; attribute float aW; uniform vec2 uRes; uniform float uPx;\nvarying vec4 vC; varying float vS; varying float vW;\n' +
                    'void main() { vec4 ca = toClip(toView(aA)); vec4 cb = toClip(toView(aB)); vec2 sa = ca.xy / ca.w * uRes; vec2 sb = cb.xy / cb.w * uRes;\n' +
                    '  vec2 dir = sb - sa; dir = length(dir) > 0.0001 ? normalize(dir) : vec2(1.0, 0.0); vec2 nr = vec2(-dir.y, dir.x);\n' +
                    '  vec4 c = aS.x < 0.5 ? ca : cb; float w = aW * uPx + 1.0; c.xy += nr * aS.y * w / uRes * c.w; c.z -= 0.002 * c.w;\n' +
                    '  vC = aC; vS = aS.y; vW = w; gl_Position = c; }',
                    'varying vec4 vC; varying float vS; varying float vW; uniform float uAlpha;\n' +
                    'void main() { float e = clamp((1.0 - abs(vS)) * vW * 0.5, 0.0, 1.0); float a = vC.a * e * uAlpha; gl_FragColor = vec4(vC.rgb * a, a); }'),
                floor: prog(VIEW + '\nattribute vec2 aQ; uniform float uFloorR; varying vec2 vQ;\nvoid main() { vQ = aQ; gl_Position = toClip(toView(vec3(aQ.x * uFloorR, 0.0, aQ.y * uFloorR))); }',
                    'varying vec2 vQ; uniform float uFloorRF;\n' +
                    'void main() { float r = length(vQ); if (r > 1.0) { discard; }\n' +
                    '  vec3 base = mix(vec3(0.11, 0.17, 0.30), vec3(0.04, 0.07, 0.14), smoothstep(0.0, 1.0, r));\n' +
                    '  float rings = 1.0 - smoothstep(0.0, 0.012 * 5.0 / uFloorRF, abs(fract(r * uFloorRF * 2.0 + 0.5) - 0.5) / (uFloorRF * 2.0));\n' +
                    '  float ang = atan(vQ.y, vQ.x); float sp = 1.0 - smoothstep(0.0, 0.02, abs(fract(ang / 6.2831853 * 24.0 + 0.5) - 0.5) * r);\n' +
                    '  vec3 col = base + vec3(0.22, 0.5, 0.9) * (rings * 0.10 + sp * 0.035) * (1.0 - r * 0.5);\n' +
                    '  float edge = smoothstep(0.94, 0.985, r) * (1.0 - smoothstep(0.985, 1.0, r)); col += vec3(0.3, 0.65, 1.0) * edge * 0.6;\n' +
                    '  float a = 0.84 * (1.0 - smoothstep(0.985, 1.0, r)); gl_FragColor = vec4(col * a, a); }'),
                shadow: prog(VIEW + '\nattribute vec3 aP; attribute vec2 aQ; attribute float aA; varying vec2 vQ; varying float vA;\nvoid main() { vQ = aQ; vA = aA; gl_Position = toClip(toView(aP)); }',
                    'varying vec2 vQ; varying float vA;\nvoid main() { float r = length(vQ); float a = vA * (1.0 - smoothstep(0.25, 1.0, r)); gl_FragColor = vec4(0.0, 0.0, 0.02, 1.0) * a; }')
            };
        } catch (e) { if (window.console) { console.warn('Cogni3D: WebGL shaders failed, using the canvas renderer', e); } return null; }
        // the floor disc
        var disc = [0, 0], NS = 96;
        for (var i = 0; i <= NS; i++) { disc.push(Math.cos(i / NS * Math.PI * 2) * 1.01, Math.sin(i / NS * Math.PI * 2) * 1.01); }
        var discB = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, discB); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(disc), gl.STATIC_DRAW);
        cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); glS = false; });
        glS = { gl: gl, cv: cv, P: P, discB: discB, discN: NS + 2, cache: typeof WeakMap === 'function' ? new WeakMap() : null };
        return glS;
    }
    var CSSC = {};
    function cssColor(c) {
        if (Array.isArray(c)) { return [c[0] / 255, c[1] / 255, c[2] / 255, 1]; }
        if (CSSC[c]) { return CSSC[c]; }
        var m = /rgba?\(([^)]+)\)/.exec(c), r = [1, 1, 1, 1];
        if (m) { var p = m[1].split(',').map(parseFloat); r = [p[0] / 255, p[1] / 255, p[2] / 255, p.length > 3 ? p[3] : 1]; }
        else if (/^#[0-9a-f]{3,6}$/i.test(c)) { var h = c.slice(1); if (h.length === 3) { h = h.replace(/./g, '$&$&'); } r = [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255, 1]; }
        CSSC[c] = r; return r;
    }
    // turn a model into vertex buffers (kept until the model is replaced)
    function glModel(S, m) {
        var hit = S.cache && S.cache.get(m); if (hit) { return hit; }
        var gl = S.gl, G = { under: [], solid: [], clear: [], ulines: [], lines: [], shadows: [] };
        function push(dst, p) {
            var pts = p.pts, n0 = norm(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]))), col = cssColor(p.color), a = p.alpha == null ? 1 : p.alpha;
            if (!isFinite(n0[0])) { n0 = [0, 1, 0]; }
            var flag = p.flat ? 1 : p.glow ? 3 : p.nrm ? 2 : 0;
            for (var t = 1; t < pts.length - 1; t++) {
                [0, t, t + 1].forEach(function (k) { var v = pts[k], nn = p.nrm ? p.nrm[k] : n0; dst.push(v[0], v[1], v[2], nn[0], nn[1], nn[2], col[0], col[1], col[2], col[3] * a, flag); });
            }
        }
        var groups = {};
        m.polys.forEach(function (p) {
            if (p.floor) { return; }
            if (p.under) { push(G.under, p); return; }
            push(p.alpha != null && p.alpha < 0.99 ? G.clear : G.solid, p);
            if (p.alpha != null && p.alpha < 0.5) { return; }
            var b = groups[p.g] || (groups[p.g] = [1e9, 1e9, -1e9, -1e9, 1e9]);
            p.pts.forEach(function (v) { b[0] = Math.min(b[0], v[0]); b[1] = Math.min(b[1], v[2]); b[2] = Math.max(b[2], v[0]); b[3] = Math.max(b[3], v[2]); b[4] = Math.min(b[4], v[1]); });
        });
        m.lines.forEach(function (l) {
            var c = cssColor(l.color), dst = l.under ? G.ulines : G.lines;
            [[0, -1], [1, -1], [1, 1], [0, -1], [1, 1], [0, 1]].forEach(function (s) { dst.push(l.a[0], l.a[1], l.a[2], l.b[0], l.b[1], l.b[2], s[0], s[1], c[0], c[1], c[2], c[3], l.w || 1.5); });
        });
        // a soft dark patch under everything that stands on (or just above) the floor
        Object.keys(groups).forEach(function (k) {
            var b = groups[k], lift = Math.max(0, b[4]); if (lift > 0.7) { return; }
            var cx = (b[0] + b[2]) / 2, cz = (b[1] + b[3]) / 2, hx = (b[2] - b[0]) / 2 * 1.35 + 0.05 + lift * 0.3, hz = (b[3] - b[1]) / 2 * 1.35 + 0.05 + lift * 0.3, a = 0.42 * (1 - lift / 0.7);
            [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]].forEach(function (q) { G.shadows.push(cx + q[0] * hx, 0.002, cz + q[1] * hz, q[0], q[1], a); });
        });
        var out = {};
        Object.keys(G).forEach(function (k) { if (G[k].length) { var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(G[k]), gl.STATIC_DRAW); out[k] = { b: b, n: G[k].length }; } });
        if (S.cache) { S.cache.set(m, out); }
        return out;
    }
    function glDraw(v, bw, bh, dpr) {
        var S = getGL(); if (!S) { return false; }
        var gl = S.gl, cv = S.cv, m = v.model;
        if (gl.isContextLost()) { return false; }
        if (cv.width < bw || cv.height < bh) { cv.width = Math.max(cv.width, bw); cv.height = Math.max(cv.height, bh); }
        var B = glModel(S, m), fr = m.floorR || 0;
        gl.viewport(0, 0, bw, bh); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, bw, bh);
        gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.CULL_FACE);
        var K = Math.min(v.w, v.h * 1.35) * 0.5 * v.fov;
        function common(pr, mir) {
            gl.useProgram(pr.p); var u = pr.u;
            gl.uniform2f(u.uYaw, Math.cos(v.yaw), Math.sin(v.yaw)); gl.uniform2f(u.uPit, Math.cos(v.pitch), Math.sin(v.pitch));
            gl.uniform1f(u.uDist, v.dist); gl.uniform1f(u.uCy, v.cy); gl.uniform2f(u.uK, 2 * K / v.w, 2 * K / v.h); gl.uniform1f(u.uMir, mir ? 1 : 0);
            if (u.uFloorR) { gl.uniform1f(u.uFloorR, fr || 1); }
            if (u.uFloorRF) { gl.uniform1f(u.uFloorRF, fr || 1); }
            if (u.uMirF) { gl.uniform1f(u.uMirF, mir ? 1 : 0); }
            if (u.uAlpha) { gl.uniform1f(u.uAlpha, 1); }
        }
        function attrs(pr, list, stride) { var off = 0; list.forEach(function (x) { var loc = pr.a[x[0]]; if (loc != null && loc >= 0) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, x[1], gl.FLOAT, false, stride * 4, off * 4); } off += x[1]; }); }
        function off(pr) { Object.keys(pr.a).forEach(function (k) { gl.disableVertexAttribArray(pr.a[k]); }); }
        function mesh(buf, alpha, mir) {
            if (!buf) { return; } var pr = S.P.mesh; common(pr, mir); gl.uniform1f(pr.u.uAlpha, alpha);
            gl.bindBuffer(gl.ARRAY_BUFFER, buf.b); attrs(pr, [['aP', 3], ['aN', 3], ['aC', 4], ['aF', 1]], 11); gl.drawArrays(gl.TRIANGLES, 0, buf.n / 11); off(pr);
        }
        function lines(buf, alpha) {
            if (!buf) { return; } var pr = S.P.line; common(pr); gl.uniform1f(pr.u.uAlpha, alpha); gl.uniform2f(pr.u.uRes, bw / 2, bh / 2); gl.uniform1f(pr.u.uPx, dpr);
            gl.bindBuffer(gl.ARRAY_BUFFER, buf.b); attrs(pr, [['aA', 3], ['aB', 3], ['aS', 2], ['aC', 4], ['aW', 1]], 13); gl.drawArrays(gl.TRIANGLES, 0, buf.n / 13); off(pr);
        }
        if (fr) {
            // reflection: the models mirrored under the floor, faint, then the floor over them
            gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
            mesh(B.solid, 0.26, true);
            gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST);
            var pf = S.P.floor; common(pf); gl.bindBuffer(gl.ARRAY_BUFFER, S.discB); attrs(pf, [['aQ', 2]], 2); gl.drawArrays(gl.TRIANGLE_FAN, 0, S.discN); off(pf);
        }
        gl.disable(gl.DEPTH_TEST);
        mesh(B.under, 1); lines(B.ulines, 1);
        if (B.shadows) { var ps = S.P.shadow; common(ps); gl.bindBuffer(gl.ARRAY_BUFFER, B.shadows.b); attrs(ps, [['aP', 3], ['aQ', 2], ['aA', 1]], 6); gl.drawArrays(gl.TRIANGLES, 0, B.shadows.n / 6); off(ps); }
        gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
        mesh(B.solid, 1); lines(B.lines, 1);
        gl.depthMask(false); mesh(B.clear, 1); gl.depthMask(true);
        return true;
    }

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
        // camera above the scene looking down: near points sit lower on screen, tops face the viewer
        var y2 = y * cp + z * sp, z2 = z * cp - y * sp;
        return [x, y2, z2 + this.dist];
    };
    View.prototype.proj = function (q) { var s = Math.min(this.w, this.h * 1.35) * 0.5 * this.fov / Math.max(0.1, q[2]); return [this.w / 2 + q[0] * s, this.h * 0.47 - q[1] * s]; };
    View.prototype.draw = function () {
        if (!this.hq && this.rebuild && HQ()) { this.model = this.rebuild(); }
        this.hq = true;
        var ctx = this.ctx, self = this, m = this.model, items = [];
        this.size();
        ctx.clearRect(0, 0, this.w, this.h);
        if (this.w > 0 && this.h > 0 && glDraw(this, this.c.width, this.c.height, Math.min(2, window.devicePixelRatio || 1))) {
            var S = getGL();
            ctx.drawImage(S.cv, 0, S.cv.height - this.c.height, this.c.width, this.c.height, 0, 0, this.w, this.h);
            // what a tap can pick (the projected faces that carry an id, far to near) is worked out only when asked
            this.drawn = null;
            this.labels();
            return;
        }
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
            var lit = it.id != null && it.id === self.hover;
            ctx.fillStyle = rgb(it.color, it.shade * (lit ? 1.25 : 1), it.alpha);
            ctx.beginPath(); it.s.forEach(function (v, i) { if (i) { ctx.lineTo(v[0], v[1]); } else { ctx.moveTo(v[0], v[1]); } }); ctx.closePath(); ctx.fill();
            if (it.smooth) { ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 0.8; } else { ctx.strokeStyle = lit ? 'rgba(255,255,255,0.85)' : 'rgba(10,16,30,0.18)'; ctx.lineWidth = lit ? 1.6 : 0.6; }
            ctx.stroke();
            if (it.id != null) { self.drawn.push(it); }
        });
        this.labels();
    };
    View.prototype.labels = function () {
        var ctx = this.ctx, self = this, m = this.model;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        // labels never pile up: the hovered one first, then the bold ones, then the rest; a label that would
        // cover one already placed is left out (every scene lists the same facts in text under it)
        var placed = [], rank = function (l) { return l.id != null && l.id === self.hover ? 0 : l.strong ? 1 : 2; };
        m.labels.map(function (l, i) { return [l, i]; }).sort(function (a, b) { return rank(a[0]) - rank(b[0]) || a[1] - b[1]; }).forEach(function (pair) {
            var l = pair[0];
            if (l.n && l.n[0] * Math.sin(self.yaw) + l.n[2] * Math.cos(self.yaw) > 0.15) { return; }
            var s = self.proj(self.xf(l.p)), lit = l.id != null && l.id === self.hover;
            ctx.font = (l.strong || lit ? '700 ' : '400 ') + (l.small ? 10 : 11.5) + 'px "Space Mono", monospace';
            var tw = ctx.measureText(l.text).width;
            s = [Math.max(tw / 2 + 6, Math.min(self.w - tw / 2 - 6, s[0])), Math.max(10, Math.min(self.h - 10, s[1]))];   // keep labels inside the stage
            var box = [s[0] - tw / 2 - 5, s[1] - 9, s[0] + tw / 2 + 5, s[1] + 9];
            if (!lit && placed.some(function (q) { return box[0] < q[2] && box[2] > q[0] && box[1] < q[3] && box[3] > q[1]; })) { return; }
            placed.push(box);
            if (l.strong || lit) { ctx.fillStyle = 'rgba(8,12,22,0.72)'; ctx.fillRect(s[0] - tw / 2 - 4, s[1] - 8, tw + 8, 16); }
            else { ctx.lineJoin = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(8,12,22,0.8)'; ctx.strokeText(l.text, s[0], s[1]); }   // a dark halo keeps plain labels readable over light models
            ctx.fillStyle = lit ? '#ffd2ad' : l.strong ? '#ffffff' : 'rgba(225,234,246,0.92)';
            ctx.fillText(l.text, s[0], s[1]);
        });
    };
    View.prototype.picks = function () {
        var self = this, m = this.model;
        var pk = [];
        m.polys.forEach(function (p) {
            if (p.id == null || p.floor) { return; }
            var q = p.pts.map(function (v) { return self.xf(v); });
            if (q.some(function (v) { return v[2] < 0.15; })) { return; }
            var d = 0; q.forEach(function (v) { d += v[2]; });
            pk.push({ depth: d / q.length, s: q.map(function (v) { return self.proj(v); }), id: p.id });
        });
        pk.sort(function (x, y) { return y.depth - x.depth; });
        return pk;
    };
    View.prototype.pick = function (x, y) {
        if (!this.drawn) { this.drawn = this.picks(); }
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
    var SURFACE = { badminton: [44, 120, 96], pickleball: [46, 110, 90], basketball: [196, 140, 86], volleyball: [214, 160, 92], tennis: [58, 118, 170], swimming: [40, 140, 200], hockey: [214, 232, 244], running: [176, 72, 56], golf: [70, 150, 80], general: [92, 108, 132] };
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

    SCENES.field = function (spec) {
        var m = new Model(), sp = String(spec.sport || 'general').toLowerCase(), space = String(spec.space || '').toLowerCase(), gear = String(spec.gear || '').toLowerCase();
        var W = 2.4, D = 1.3, L = 'rgba(255,255,255,0.85)', y = 0.003;
        if (/swim/.test(sp)) { W = 2.5; D = 1.2; }
        if (/tennis|volleyball/.test(sp)) { W = 2.2; D = 1.05; }
        if (/pickleball/.test(sp)) { W = 2.0; D = 1.0; }
        if (/badminton/.test(sp)) { W = 2.2; D = 1.0; }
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
        } else if (/badminton/.test(sp)) {
            rect(-hx, -hz, hx, hz); rect(-hx, -hz * 0.86, hx, hz * 0.86);
            [-1, 1].forEach(function (s) { m.line([s * hx * 0.27, y, -hz], [s * hx * 0.27, y, hz], L); m.line([s * hx * 0.92, y, -hz], [s * hx * 0.92, y, hz], L); m.line([s * hx * 0.27, y, 0], [s * hx, y, 0], L); });
            m.poly([[0, 0.24, -hz - 0.05], [0, 0.34, -hz - 0.05], [0, 0.34, hz + 0.05], [0, 0.24, hz + 0.05]], [240, 244, 250], { flat: true, alpha: 0.55, noCull: true });
            m.tube([0, 0, -hz - 0.06], [0, 0.34, -hz - 0.06], 0.015, [200, 210, 220]); m.tube([0, 0, hz + 0.06], [0, 0.34, hz + 0.06], 0.015, [200, 210, 220]);
        } else if (/pickleball/.test(sp)) {
            rect(-hx, -hz, hx, hz); m.line([0, y, -hz], [0, y, hz], L);
            [-1, 1].forEach(function (s) { m.line([s * hx * 0.32, y, -hz], [s * hx * 0.32, y, hz], L); m.line([s * hx * 0.32, y, 0], [s * hx, y, 0], L); });
            m.poly([[-hx * 0.32, 0.001, -hz], [hx * 0.32, 0.001, -hz], [hx * 0.32, 0.001, hz], [-hx * 0.32, 0.001, hz]], [70, 120, 170], { flat: true, alpha: 0.35 });
            m.poly([[0, 0.05, -hz - 0.05], [0, 0.13, -hz - 0.05], [0, 0.13, hz + 0.05], [0, 0.05, hz + 0.05]], [240, 244, 250], { flat: true, alpha: 0.55, noCull: true });
            m.tube([0, 0, -hz - 0.06], [0, 0.13, -hz - 0.06], 0.015, [200, 210, 220]); m.tube([0, 0, hz + 0.06], [0, 0.13, hz + 0.06], 0.015, [200, 210, 220]);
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
        // standing rings, one inside the other: the dim track all the way round, the done part a thick glowing tube
        var m = new Model(), rs = (spec.rings || []).slice(0, 3), cy = 1.0;
        floor(m, 1.3);
        rs.forEach(function (r, i) {
            var R = 0.92 - i * 0.27, f = Math.max(0, Math.min(1, r.max ? r.value / r.max : 0)), col = i === 0 ? ORANGE : i === 1 ? [40, 150, 255] : [170, 120, 255];
            torus(m, R, 0.055, 0, Math.PI * 2, cy, mix([40, 52, 78], col, 0.22), { id: i });
            if (f > 0) { torus(m, R, 0.085, Math.PI / 2, Math.PI / 2 - Math.PI * 2 * Math.min(f, 0.999), cy, col, { id: i, glow: true }, true); }
            m.label([0.62, cy + R, -0.05], (r.label.length > 18 ? r.label.slice(0, 17) + '…' : r.label) + ' ' + r.value + '/' + r.max, { id: i, strong: true, small: true });
        });
        return { model: m, cam: { yaw: 0.25, pitch: 0.18, dist: 4.1, cy: 0.95, sway: 0.5 } };
    };

    SCENES.plate = function (spec) {
        var m = new Model(), sl = (spec.slices || []).filter(function (s) { return s.value > 0; }), tot = sl.reduce(function (a, s) { return a + s.value; }, 0) || 1, a = -Math.PI / 2;
        var COLS = [[60, 170, 90], [255, 150, 60], [26, 120, 214], [220, 80, 90], [150, 110, 220], [240, 200, 70], [90, 200, 210]];
        m.wedge(0, 1.12, 0, Math.PI * 2, -0.05, 0, [230, 236, 244], { under: true });
        sl.forEach(function (s, i) {
            var span = s.value / tot * Math.PI * 2, mid = a + span / 2, h = 0.08 + 0.12 * (s.value / tot);
            var model = new Model(); model.wedge(0, 0.95, a, a + span, 0.0, spec.empty ? 0.06 : h, spec.empty ? [128, 142, 164] : COLS[i % COLS.length], { id: i });
            m.g++; model.polys.forEach(function (p) { p.g = m.g; p.pts = p.pts.map(function (v) { return [v[0] + Math.cos(mid) * 0.04, v[1], v[2] + Math.sin(mid) * 0.04]; }); m.polys.push(p); });
            m.label(spec.empty ? [0, 0.2, 0] : [Math.cos(mid) * 0.62, h + 0.12, Math.sin(mid) * 0.62], spec.empty ? '0 min' : Math.round(s.value / tot * 100) + '%', { id: i, strong: true });
            a += span;
        });
        return { model: m, cam: { yaw: 0.3, pitch: 0.85, dist: 4.6, cy: 0.05, sway: 0.6 }, colors: COLS };
    };

    SCENES.stack = function (spec) {
        // a tower of rounded blocks, one per day in a row, turning as it climbs; the newest block glows
        var m = new Model(), n = Math.max(0, Math.min(60, spec.count || 0)), per = 4, s = 0.3, layers = Math.ceil(n / per);
        floor(m, 1.05);
        for (var i = 0; i < n; i++) {
            var layer = Math.floor(i / per), k = i % per, ang = k / per * Math.PI * 2 + layer * 0.5;
            m.box(Math.cos(ang) * 0.2, layer * s, Math.sin(ang) * 0.2, s * 0.92, s * 0.92, s * 0.92, heat(Math.min(1, layer / 6)), { id: i, glow: i === n - 1 });
        }
        if (!n) {
            // waiting for the first day: an empty pedestal with a glowing ring where the first block goes
            m.tube([0, 0, 0], [0, 0.05, 0], 0.32, [60, 74, 104], {}, 24);
            torus(m, 0.24, 0.012, 0, Math.PI * 2, 0.06, [80, 170, 255], { glow: true }, false, true);
        }
        m.label([0, Math.max(1, layers) * s + 0.25, 0], n + (n === 1 ? ' day' : ' days'), { strong: true });
        return { model: m, cam: { yaw: 0.4, pitch: 0.42, dist: 2.6 + layers * 0.3, cy: layers * s / 2 + 0.12, sway: 0.8 } };
    };

    // ------------------------------------------------------------------ more scenes: each a different kind of object
    var DIM = [60, 74, 100], WHITE = [240, 244, 250], GOLD = [240, 190, 60], SILVER = [190, 200, 215], BRONZE = [200, 120, 60];
    var PAL = [[26, 120, 214], [255, 138, 52], [60, 170, 90], [150, 110, 220], [240, 200, 70], [90, 200, 210], [220, 80, 90]];
    // the stage floor: a flat disc in the canvas renderer; WebGL draws its own glossy floor (with reflections) instead
    function floor(m, r) { m.floorR = r; if (HQ()) { return; } m.ellipsoid([0, -0.012, 0], r, 0.012, r, [36, 52, 82], { under: true, smooth: true, floor: true }); }
    function sphPath(m, c, r, fn, color, w) { var pts = []; for (var i = 0; i <= 72; i++) { var p = fn(i / 72 * Math.PI * 2); var l = Math.hypot(p[0], p[1], p[2]) || 1; pts.push([c[0] + p[0] / l * r, c[1] + p[1] / l * r, c[2] + p[2] / l * r]); } m.path(pts, color, w); }
    // a ring of tube from angle a0 to a1 of radius R: standing up (in the x-y plane, centre at height cy) or, with
    // flat, lying on the floor at height cy (centred on c); rounded ends when it is not a full turn
    function torus(m, R, r, a0, a1, cy, color, o, ends, flat, c) {
        c = c || [0, 0, 0];
        var seg = Math.max(8, Math.ceil(Math.abs(a1 - a0) / (HQ() ? 0.07 : 0.3))), pts = [];
        for (var i = 0; i <= seg; i++) { var t = a0 + (a1 - a0) * i / seg; pts.push(flat ? [c[0] + Math.cos(t) * R, cy, c[2] + Math.sin(t) * R] : [c[0] + Math.cos(t) * R, cy + Math.sin(t) * R, c[2]]); }
        m.obj(function () {
            for (var k = 0; k < seg; k++) { m._tube(pts[k], pts[k + 1], r, color, o, HQ() ? 10 : 6); }
            if (ends) { m._sphere(pts[0], r, color, o); m._sphere(pts[seg], r, color, o); }
        });
    }
    function maxOf(list, k) { return Math.max.apply(null, list.map(function (x) { return x[k || 'value'] || 0; }).concat([1])); }

    // the sport's ball (or puck), with facts orbiting it
    SCENES.ball = function (spec) {
        var m = new Model(), sp = String(spec.sport || 'general').toLowerCase(), c = [0, 0.78, 0], r = 0.48;
        var COL = { basketball: [214, 110, 40], soccer: [240, 240, 240], tennis: [205, 225, 60], volleyball: [245, 240, 225], baseball: [245, 245, 240], softball: [235, 240, 90], pickleball: [240, 215, 40], football: [140, 74, 38], rugby: [205, 150, 95], golf: [250, 250, 250], hockey: [34, 34, 40], cricket: [176, 30, 40], lacrosse: [245, 245, 245], swimming: [40, 150, 220], running: [255, 138, 52] };
        var col = COL[sp] || [26, 109, 204];
        floor(m, 1.3);
        if (/football|rugby/.test(sp)) {
            m.ellipsoid(c, 0.62, 0.36, 0.36, col, { smooth: true });
            m.line([-0.2, c[1] + 0.36, 0], [0.2, c[1] + 0.36, 0], '#ffffff', 3);
            for (var k = -3; k <= 3; k++) { m.line([k * 0.055, c[1] + 0.36, -0.05], [k * 0.055, c[1] + 0.36, 0.05], '#ffffff', 2.5); }
        } else if (/badminton/.test(sp)) {
            m.ellipsoid([0, 0.42, 0], 0.17, 0.17, 0.17, [245, 245, 240], { smooth: true });
            m.tube([0, 0.45, 0], [0, 0.56, 0], 0.15, [40, 40, 50], {}, 16);
            for (var fk = 0; fk < 16; fk++) { var fa = fk / 16 * Math.PI * 2, fb = (fk + 1) / 16 * Math.PI * 2; m.poly([[Math.cos(fa) * 0.15, 0.56, Math.sin(fa) * 0.15], [Math.cos(fb) * 0.15, 0.56, Math.sin(fb) * 0.15], [Math.cos(fb) * 0.42, 1.18, Math.sin(fb) * 0.42], [Math.cos(fa) * 0.42, 1.18, Math.sin(fa) * 0.42]], [248, 248, 252], { noCull: true, alpha: 0.92 }); }
            m.arc(0, 0, 0.42, 0, Math.PI * 2, 1.18, 'rgba(160,170,190,0.9)', 1.5);
        } else if (/hockey/.test(sp)) {
            m.tube([0, 0.55, 0], [0, 0.78, 0], 0.46, col, { smooth: true }, 24);
            m.arc(0, 0, 0.44, 0, Math.PI * 2, 0.785, 'rgba(255,255,255,0.35)', 1.5);
        } else {
            if (/golf/.test(sp)) { c = [0, 0.62, 0]; r = 0.36; m.tube([0, 0, 0], [0, 0.26, 0], 0.05, [240, 210, 160]); m.ellipsoid([0, 0.27, 0], 0.11, 0.02, 0.11, [240, 210, 160]); }
            m.ellipsoid(c, r, r, r, col, { smooth: true });
            var R = r * 1.01;
            if (/basketball/.test(sp)) {
                ['#2a1408'].forEach(function (s) {
                    sphPath(m, c, R, function (t) { return [Math.cos(t), 0, Math.sin(t)]; }, s, 2.2);
                    sphPath(m, c, R, function (t) { return [0, Math.cos(t), Math.sin(t)]; }, s, 2.2);
                    sphPath(m, c, R, function (t) { return [0.6 + 0.4 * Math.cos(t), Math.sin(t), 0.55 * Math.cos(t) - 0.5]; }, s, 2);
                    sphPath(m, c, R, function (t) { return [-0.6 - 0.4 * Math.cos(t), Math.sin(t), 0.55 * Math.cos(t) - 0.5]; }, s, 2);
                });
            } else if (/tennis|baseball|softball|lacrosse/.test(sp)) {
                var a = 0.75, b = 0.25, sc = /baseball/.test(sp) ? '#c8202a' : /softball/.test(sp) ? '#c8202a' : '#f6f6f6';
                sphPath(m, c, R, function (t) { return [a * Math.cos(t) + b * Math.cos(3 * t), a * Math.sin(t) - b * Math.sin(3 * t), 2 * Math.sqrt(a * b) * Math.sin(2 * t)]; }, sc, /lacrosse/.test(sp) ? 0.01 : 2.4);
            } else if (/pickleball/.test(sp)) {
                for (var hi = 0; hi < 14; hi++) { var th = Math.acos(1 - 2 * (hi + 0.5) / 14), ph2 = hi * 2.39996; m.ellipsoid([c[0] + R * Math.sin(th) * Math.cos(ph2), c[1] + R * Math.cos(th), c[2] + R * Math.sin(th) * Math.sin(ph2)], 0.06, 0.06, 0.06, [150, 120, 10], { smooth: true }); }
            } else if (/cricket/.test(sp)) {
                sphPath(m, c, R, function (t) { return [Math.cos(t), Math.sin(t), 0]; }, '#f0d9a0', 3);
            } else if (/volleyball/.test(sp)) {
                sphPath(m, c, R, function (t) { return [Math.cos(t), 0, Math.sin(t)]; }, '#1a6dcc', 2.2);
                sphPath(m, c, R, function (t) { return [Math.cos(t), Math.sin(t), 0]; }, '#e8b400', 2.2);
                sphPath(m, c, R, function (t) { return [0, Math.cos(t), Math.sin(t)]; }, '#1a6dcc', 2.2);
            } else if (/soccer/.test(sp)) {
                var g = (1 + Math.sqrt(5)) / 2, V = [[0, 1, g], [0, -1, g], [0, 1, -g], [0, -1, -g], [1, g, 0], [-1, g, 0], [1, -g, 0], [-1, -g, 0], [g, 0, 1], [-g, 0, 1], [g, 0, -1], [-g, 0, -1]];
                V.forEach(function (v) {
                    var n = norm(v), u = norm(cross(n, Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), w = cross(n, u), pts = [];
                    for (var i = 0; i < 5; i++) { var t = i / 5 * Math.PI * 2, q = [n[0] + (u[0] * Math.cos(t) + w[0] * Math.sin(t)) * 0.33, n[1] + (u[1] * Math.cos(t) + w[1] * Math.sin(t)) * 0.33, n[2] + (u[2] * Math.cos(t) + w[2] * Math.sin(t)) * 0.33]; q = norm(q); pts.push([c[0] + q[0] * R, c[1] + q[1] * R, c[2] + q[2] * R]); }
                    m.poly(pts, [28, 28, 34], { smooth: true, noCull: true });
                });
            } else if (/swim/.test(sp)) {
                for (var wv = -2; wv <= 2; wv++) { (function (h) { sphPath(m, c, R, function (t) { return [Math.cos(t), h + 0.08 * Math.sin(6 * t), Math.sin(t)]; }, 'rgba(255,255,255,0.7)', 1.6); })(wv * 0.3); }
            } else {
                sphPath(m, c, R, function (t) { return [Math.cos(t), 0, Math.sin(t)]; }, 'rgba(255,255,255,0.6)', 2);
            }
        }
        var tags = (spec.tags || []).slice(0, 6);
        tags.forEach(function (t, i) {
            var a2 = i / tags.length * Math.PI * 2, y = 0.5 + (i % 2 ? 0.55 : 0.15), p = [Math.cos(a2) * 1.05, y, Math.sin(a2) * 1.05];
            m.ellipsoid(p, 0.04, 0.04, 0.04, PAL[i % PAL.length], { smooth: true });
            m.line([Math.cos(a2) * 0.55, c[1], Math.sin(a2) * 0.55], p, 'rgba(143,208,255,0.35)', 1);
            m.label([p[0], y + 0.12, p[2]], t, { n: [Math.cos(a2), 0, Math.sin(a2)], small: true });
        });
        return { model: m, cam: { yaw: 0, pitch: 0.28, dist: 3.7, cy: 0.62 } };
    };

    // a dial with a needle: value 0..1 from spec.low to spec.high
    SCENES.gauge = function (spec) {
        // a half ring of segments; the done ones rise and glow from blue to orange, an orb rides the needle
        var m = new Model(), f = Math.max(0, Math.min(1, spec.value || 0)), n = 16;
        floor(m, 1.25);
        for (var i = 0; i < n; i++) {
            var a0 = Math.PI + Math.PI * i / n + 0.02, a1 = Math.PI + Math.PI * (i + 1) / n - 0.02, on = (i + 0.5) / n <= f;
            m.wedge(0.6, 0.95, a0, a1, 0, on ? 0.12 + i * 0.016 : 0.045, on ? heat(i / (n - 1)) : [48, 60, 88], { glow: on });
        }
        var a = Math.PI + Math.PI * f, tip = [Math.cos(a) * 0.78, 0.2 + (f > 0 ? 0.12 + f * n * 0.016 : 0.04), Math.sin(a) * 0.78];
        m.tube([0, 0.1, 0], [tip[0] * 0.92, 0.12, tip[2] * 0.92], 0.022, WHITE);
        m.ellipsoid([0, 0.1, 0], 0.1, 0.07, 0.1, [36, 46, 70]);
        m.ellipsoid(tip, 0.075, 0.075, 0.075, ORANGE, { glow: true });
        if (spec.low) { m.label([-1.05, 0.1, -0.1], spec.low, { small: true }); }
        if (spec.high) { m.label([1.05, 0.1, -0.1], spec.high, { small: true }); }
        m.label([0, 0.55, 0.15], spec.valueText || Math.round(f * 100) + '%', { strong: true });
        return { model: m, cam: { yaw: 0, pitch: 0.72, dist: 3.2, cy: 0.15 } };
    };

    // a clock face: how many minutes (or hours) out of a full turn
    SCENES.clock = function (spec) {
        // a dark glass dial in a bright bezel: the time is a glowing orange wedge, the ticks are lit
        var m = new Model(), mx = spec.max || 60, f = Math.max(0, Math.min(1, (spec.value || 0) / mx));
        floor(m, 1.2);
        m.tube([0, 0, 0], [0, 0.12, 0], 1.0, [200, 214, 232], { under: true }, 48);
        m.tube([0, 0.12, 0], [0, 0.13, 0], 0.93, [18, 26, 44], { under: true }, 48);
        if (f > 0) { m.wedge(0.05, 0.84, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(f, 0.999), 0.13, 0.19, ORANGE, { under: true, glow: true }); }
        for (var k = 0; k < 60; k++) {
            var t = -Math.PI / 2 + k / 60 * Math.PI * 2, big = k % 5 === 0, r0 = big ? 0.76 : 0.82, lit = k / 60 < f;
            m.line([Math.cos(t) * r0, 0.135, Math.sin(t) * r0], [Math.cos(t) * 0.89, 0.135, Math.sin(t) * 0.89], lit ? 'rgba(255,200,150,0.95)' : big ? 'rgba(200,225,255,0.95)' : 'rgba(150,180,220,0.5)', big ? 2.4 : 1.1, true);
        }
        var e = -Math.PI / 2 + Math.PI * 2 * f;
        m.tube([0, 0.26, 0], [Math.cos(e) * 0.72, 0.26, Math.sin(e) * 0.72], 0.022, WHITE);
        m.ellipsoid([Math.cos(e) * 0.72, 0.26, Math.sin(e) * 0.72], 0.04, 0.04, 0.04, WHITE, { glow: true });
        m.ellipsoid([0, 0.26, 0], 0.07, 0.05, 0.07, WHITE);
        m.label([0, 0.62, 0], spec.valueText || (spec.value + ' ' + (spec.unit || 'min')), { strong: true });
        return { model: m, cam: { yaw: 0, pitch: 0.82, dist: 3.2, cy: 0.15 } };
    };

    // a calendar of days: one column per day, taller = more minutes, newest at the end
    SCENES.heat = function (spec) {
        // a calendar of days: one rounded column per day, taller and warmer = more minutes, training days glow
        var m = new Model(), days = spec.days || [], n = days.length, mx = maxOf(days), cols = 7, rows = Math.ceil(n / cols), s = 0.27;
        floor(m, 1.35);
        days.forEach(function (d, i) {
            var col = i % cols, row = Math.floor(i / cols), x = (col - (cols - 1) / 2) * s, z = (row - (rows - 1) / 2) * s, h = d.value ? 0.08 + d.value / mx * 0.55 : 0.035;
            m.box(x, 0, z, s * 0.8, h, s * 0.8, d.value ? heat(d.value / mx) : [50, 62, 90], { id: i, glow: !!d.value });
            if (i === n - 1) {
                m.label([x, h + 0.12, z], 'Today', { strong: true, small: true });
                m.path([[x - s * 0.48, 0.004, z - s * 0.48], [x + s * 0.48, 0.004, z - s * 0.48], [x + s * 0.48, 0.004, z + s * 0.48], [x - s * 0.48, 0.004, z + s * 0.48]], 'rgba(120,200,255,0.95)', 1.6, true);
            }
        });
        (spec.weekdays || []).forEach(function (w, i) { m.label([(i - (cols - 1) / 2) * s, 0.02, -(rows / 2) * s - 0.16], w, { small: true }); });
        return { model: m, cam: { yaw: 0, pitch: 0.78, dist: 3.3, cy: 0.12 } };
    };

    // a ribbon: a value over time as a solid band
    SCENES.ribbon = function (spec) {
        // a value over time: rounded pillars standing on a gentle arc, joined by a glowing line over their tops
        var m = new Model(), pts = spec.points || [], n = pts.length, mx = spec.max || maxOf(pts), R = 1.3, span = Math.min(1.75, 0.3 * Math.max(1, n - 1));
        floor(m, 1.45);
        var A = function (i) { return n > 1 ? -Math.PI / 2 - span / 2 + span * i / (n - 1) : -Math.PI / 2; };
        var P = function (i) { return [Math.cos(A(i)) * R, 0, Math.sin(A(i)) * R + R * 0.62]; };
        var Y = function (i) { return 0.05 + (pts[i].value || 0) / mx * 1.0; };
        var w = Math.max(0.05, Math.min(0.2, 2.2 / Math.max(1, n) * 0.6)), tops = [];
        pts.forEach(function (p, i) {
            var q = P(i), y = Y(i), on = (p.value || 0) > 0;
            m.box(q[0], 0, q[2], w, y, w, on ? heat((p.value || 0) / mx) : [50, 62, 90], { id: i, glow: on && p.value === mx });
            if (on) { m.ellipsoid([q[0], y + 0.04, q[2]], 0.03, 0.03, 0.03, WHITE, { glow: true }); }
            tops.push([q[0], 0.006, q[2]]);
            if (n <= 8 || p.value === mx) { m.label([q[0], y + 0.16, q[2]], String(p.value), { small: true, strong: p.value === mx }); }
            if (n <= 8 || i === 0 || i === n - 1) { m.label([q[0], -0.02, q[2] - 0.26], p.short || p.label, { small: true }); }
        });
        if (tops.length > 1) { m.path(tops, 'rgba(140,210,255,0.7)', 2); }   // a lit track on the floor joins the days
        return { model: m, cam: { yaw: 0, pitch: 0.42, dist: 3.7, cy: 0.45 } };
    };

    // the top three on a podium, with a trophy on first place
    SCENES.podium = function (spec) {
        var m = new Model(), it = (spec.items || []).slice().sort(function (a, b) { return b.value - a.value; }).slice(0, 3);
        floor(m, 1.25);
        var place = [[0, 0, 0.78, GOLD], [1, -0.56, 0.52, SILVER], [2, 0.56, 0.32, BRONZE]];   // first place on the tall gold block in the middle
        if (!it.some(function (x) { return x.value > 0; })) {   // nothing earned yet: an empty grey podium waiting to be filled
            place.forEach(function (p) { m.box(p[1], 0, 0, 0.52, p[2], 0.52, [92, 106, 130], {}); m.label([p[1], p[2] * 0.5, -0.3], String(p[0] + 1), { strong: true, n: [0, 0, -1] }); });
            m.label([0, 1.05, 0], spec.emptyLabel || 'Nothing yet', { strong: true });
            return { model: m, cam: { yaw: 0, pitch: 0.3, dist: 3.4, cy: 0.5 } };
        }
        place.forEach(function (p) {
            var item = it[p[0]];
            if (!item) { return; }
            m.box(p[1], 0, 0, 0.52, p[2], 0.52, p[3], {});
            m.label([p[1], p[2] * 0.5, -0.3], String(p[0] + 1), { strong: true, n: [0, 0, -1] });
            m.label([p[1], p[2] + (p[0] === 0 ? 0.5 : 0.14), 0], item.label, { small: p[0] !== 0, strong: p[0] === 0 });
        });
        if (it[0]) {
            m.box(0, 0.78, 0, 0.16, 0.04, 0.16, GOLD);
            m.tube([0, 0.82, 0], [0, 0.92, 0], 0.025, GOLD);
            m.ellipsoid([0, 1.02, 0], 0.1, 0.1, 0.1, GOLD, { smooth: true });
        }
        return { model: m, cam: { yaw: 0, pitch: 0.3, dist: 3.4, cy: 0.5 } };
    };

    // bubbles: one sphere per item, bigger = more
    // a short name never ends on a filler word ("Jump and" -> "Jump"); short full names are kept whole
    function tidyShort(short, label) {
        label = String(label || ''); if (label.length <= 14) { return label; }
        var w = String(short || label).split(' ');
        while (w.length > 1 && /^(and|the|a|an|to|of|on|with|for|in|at|or|&)$/i.test(w[w.length - 1])) { w.pop(); }
        return w.join(' ');
    }
    SCENES.bubbles = function (spec) {
        var m = new Model(), it = (spec.items || []).slice(0, 14), mx = maxOf(it), ga = Math.PI * (3 - Math.sqrt(5));
        floor(m, 1.3);
        it.forEach(function (b, i) {
            var r = 0.07 + 0.2 * Math.sqrt((b.value || 0) / mx), rad = it.length > 1 ? 0.2 + 0.85 * Math.sqrt(i / (it.length - 1)) : 0, a = i * ga;
            var p = [Math.cos(a) * rad, 0.25 + r + (i % 3) * 0.18, Math.sin(a) * rad];
            m.ellipsoid(p, r, r, r, PAL[i % PAL.length], { smooth: true, id: i });
            m.line([p[0], 0, p[2]], [p[0], p[1] - r, p[2]], 'rgba(143,208,255,0.3)', 1);
            if (i < 8) { m.label([p[0], p[1] + r + 0.08, p[2]], tidyShort(b.short, b.label), { small: true, strong: i === 0 }); }
        });
        return { model: m, cam: { yaw: 0, pitch: 0.38, dist: 3.6, cy: 0.55 } };
    };

    // a pyramid of layers, bottom to top; spec.mark is the one to light up
    SCENES.pyramid = function (spec) {
        var m = new Model(), L = spec.layers || [], n = L.length || 1, h = Math.min(0.3, 1.2 / n);
        floor(m, 1.3);
        L.forEach(function (l, i) {
            var w = 1.8 - (1.3 * i / Math.max(1, n - 1)), y = i * h;
            m.box(0, y, 0, w, h * 0.92, w * 0.7, i === spec.mark ? ORANGE : mix(BLUE, [120, 170, 240], i / Math.max(1, n - 1)), {});
            m.label([0, y + h * 0.5, -w * 0.35 - 0.06], l.label, { small: i !== spec.mark, strong: i === spec.mark });
        });
        return { model: m, cam: { yaw: 0, pitch: 0.35, dist: 3.7, cy: 0.2 + n * h / 2 } };
    };

    // a glass of water filled to spec.value of spec.max
    SCENES.glass = function (spec) {
        // a clear glass filled to spec.value of spec.max: the water has a bright surface, the marks ring the glass
        var m = new Model(), f = Math.max(0, Math.min(1, (spec.value || 0) / (spec.max || 1))), H = 1.3, top = 0.05 + H;
        floor(m, 1.1);
        m.tube([0, 0, 0], [0, 0.06, 0], 0.5, [190, 210, 235], {}, 40);
        if (f > 0) {
            var wy = 0.06 + (H - 0.08) * f;
            m.tube([0, 0.06, 0], [0, wy, 0], 0.45, [30, 140, 235], { alpha: 0.82 }, 40);
            m.tube([0, wy, 0], [0, wy + 0.004, 0], 0.452, [150, 215, 255], { glow: true }, 40);
            [[0.12, 0.3, 0.1], [-0.18, 0.5, -0.05], [0.05, 0.75, -0.2], [-0.1, 0.95, 0.15]].forEach(function (b) { if (b[1] < wy - 0.06) { m.ellipsoid([b[0], b[1], b[2]], 0.03, 0.03, 0.03, [200, 235, 255], { alpha: 0.7 }); } });
        }
        m.tube([0, 0.06, 0], [0, top, 0], 0.5, [200, 225, 255], { alpha: 0.16 }, 40);
        m.arc(0, 0, 0.5, 0, Math.PI * 2, top, 'rgba(225,240,255,0.95)', 2);
        (spec.marks || []).forEach(function (mk) { var y = 0.06 + (H - 0.08) * mk.at / (spec.max || 1); m.arc(0, 0, 0.505, -Math.PI * 0.95, -Math.PI * 0.05, y, 'rgba(255,200,110,0.95)', 1.8); m.label([0.78, y, -0.25], mk.label, { small: true }); });
        m.label([0, top + 0.18, 0], spec.valueText || '', { strong: true });
        return { model: m, cam: { yaw: 0, pitch: 0.3, dist: 3.4, cy: 0.72 } };
    };

    // a spiral of steps around a pole: the current one is orange (view.selected)
    SCENES.spiral = function (spec, view) {
        // a spiral of round platforms climbing a lit pole: done steps blue-orange, the current one glows orange
        var m = new Model(), st = spec.steps || [], n = st.length || 1, sel = view ? view.selected || 0 : 0, centers = [];
        floor(m, 1.2);
        m.tube([0, 0, 0], [0, 0.35 + 1.1, 0], 0.045, [120, 150, 200]);
        m.ellipsoid([0, 1.47, 0], 0.07, 0.07, 0.07, [140, 200, 255], { glow: true });
        st.forEach(function (s, i) {
            var a = i * (Math.PI * 2 / Math.max(5, n)) - Math.PI / 2, y = 0.12 + i * (1.1 / n), p = [Math.cos(a) * 0.72, y, Math.sin(a) * 0.72], on = i === sel;
            m.tube([p[0], y - 0.06, p[2]], [p[0], y + 0.03, p[2]], on ? 0.2 : 0.16, on ? ORANGE : i < sel ? mix(BLUE, ORANGE, 0.4) : [40, 120, 230], { id: i, glow: on }, 28);
            m.tube([Math.cos(a) * 0.06, y - 0.02, Math.sin(a) * 0.06], [Math.cos(a) * 0.56, y - 0.02, Math.sin(a) * 0.56], 0.014, [110, 135, 180]);
            if (on) { torus(m, 0.27, 0.01, 0, Math.PI * 2, y - 0.015, [255, 180, 110], { glow: true }, false, true, p); }
            m.label([p[0], y + 0.17, p[2]], String(i + 1), { strong: on, small: !on });
            centers.push([p[0], y + 0.04, p[2]]);
        });
        if (centers.length > 1) { m.path(centers, 'rgba(255,178,122,0.65)', 1.6); }
        return { model: m, cam: { yaw: 0, pitch: 0.36, dist: 4.3, cy: 0.74 } };   // framed a little low: the current step is written over the top of the stage
    };

    // ------------------------------------------------------------------ legends (the same data as text)
    function list(items, fn, ordered) { var t = ordered ? 'ol' : 'ul'; return '<' + t + ' class="v3d-list">' + items.map(function (x, i) { var body = fn(x, i); return '<li data-i="' + i + '">' + (x.href ? '<a href="' + esc(x.href) + '">' + body + '</a>' : body) + '</li>'; }).join('') + '</' + t + '>'; }
    function kv(label, value, unit, note) { if (unit && Number(value) === 1 && /[^s]s$/.test(unit)) { unit = unit.slice(0, -1); } return '<span class="v3d-k">' + esc(label) + '</span> <b>' + esc(value) + (unit ? ' ' + esc(unit) : '') + '</b>' + (note ? ' <span class="v3d-n">' + esc(note) + '</span>' : ''); }
    function legend(type, spec, scene) {
        var p = function (t) { return '<p class="v3d-p">' + t + '</p>'; };
        if (type === 'bars') { var many = (spec.bars || []).length > 10; return list((spec.bars || []).filter(function (b) { return !many || b.value; }), function (b) { return kv(b.label, b.value, spec.unit, b.note); }, true).replace('class="v3d-list"', 'class="v3d-list v3d-bars"'); }
        if (type === 'ribbon') { var mny = (spec.points || []).length > 10; return list((spec.points || []).filter(function (b) { return !mny || b.value; }), function (b) { return kv(b.label, b.value, spec.unit, b.note); }, true).replace('class="v3d-list"', 'class="v3d-list v3d-bars"'); }
        if (type === 'stairs' || type === 'spiral') { return '<ol class="v3d-list v3d-steps">' + (spec.steps || []).map(function (s, i) { return '<li data-i="' + i + '"><span class="v3d-num" aria-hidden="true">' + (i + 1) + '</span><span class="v3d-st">' + esc(s.text) + '</span>' + (s.href ? ' <a href="' + esc(s.href) + '" class="v3d-go">' + esc(s.go || 'Go') + '</a>' : '') + '</li>'; }).join('') + '</ol>'; }
        if (type === 'rings') { return '<ul class="v3d-list">' + (spec.rings || []).map(function (r, i) { return '<li data-i="' + i + '"><span class="v3d-dot d' + i + '"></span>' + esc(r.label) + ': <b>' + esc(r.value) + ' of ' + esc(r.max) + '</b>' + (r.note ? ' <span class="v3d-n">' + esc(r.note) + '</span>' : '') + '</li>'; }).join('') + '</ul>'; }
        if (type === 'plate') {
            var tot = (spec.slices || []).reduce(function (a, s) { return a + s.value; }, 0) || 1, cols = scene.colors;
            return '<ul class="v3d-list">' + (spec.slices || []).filter(function (s) { return s.value > 0; }).map(function (s, i) { return '<li data-i="' + i + '"><span class="v3d-dot" style="background:' + rgb(spec.empty ? [128, 142, 164] : cols[i % cols.length]) + '"></span>' + esc(s.label) + (spec.empty ? '' : ': <b>' + Math.round(s.value / tot * 100) + '%</b>') + (s.note ? ' <span class="v3d-n">' + esc(s.note) + '</span>' : '') + '</li>'; }).join('') + '</ul>';
        }
        if (type === 'podium') { return list((spec.items || []).slice().sort(function (a, b) { return b.value - a.value; }), function (x) { return kv(x.label, x.value, spec.unit, x.note); }, true); }
        if (type === 'bubbles') { return list(spec.items || [], function (x, i) { return '<span class="v3d-dot" style="background:' + rgb(PAL[i % PAL.length]) + '"></span>' + kv(x.label, x.value, spec.unit, x.note); }); }
        if (type === 'pyramid') { return list((spec.layers || []).slice().reverse(), function (x, i) { return (spec.layers.length - 1 - i === spec.mark ? '<b class="v3d-mark">' + esc(x.label) + '</b>' : '<span class="v3d-k">' + esc(x.label) + '</span>') + (x.note ? ': <span class="v3d-n">' + esc(x.note) + '</span>' : ''); }); }
        if (type === 'ball') { return (spec.caption ? p(esc(spec.caption)) : '') + ((spec.tags || []).length ? p('<b>' + (spec.tags || []).map(esc).join('</b> · <b>') + '</b>') : '') + (spec.href ? p('<a class="v3d-go" href="' + esc(spec.href) + '">' + esc(spec.go || 'Open') + '</a>') : ''); }
        if (type === 'gauge' || type === 'clock' || type === 'glass' || type === 'heat' || type === 'stack') { return spec.caption ? p(esc(spec.caption)) : ''; }
        if (type === 'field') { return p(esc(spec.caption || ('Where: ' + (spec.space || 'any open space') + (spec.gear ? '. Gear: ' + spec.gear : '') + '.'))) + (spec.href ? p('<a class="v3d-go" href="' + esc(spec.href) + '">' + esc(spec.go || 'Open') + '</a>') : ''); }
        if (type === 'body') { var k = Object.keys(spec.muscles || {}); return k.length ? p('Works: ' + k.map(function (x) { return '<b>' + esc(x) + '</b>'; }).join(', ') + '.') : ''; }
        return '';
    }

    // ------------------------------------------------------------------ mounting: scenes hold still; drag sideways to turn them (the tilt never changes)
    var views = [], io = null, raf = 0;
    function loop(now) {
        raf = 0;
        var any = false, still = reduce();
        views = views.filter(function (v) { return v.c.isConnected; });
        views.forEach(function (v) {
            if (!v.visible) { return; }
            if (v.auto && !still) {
                any = true;
                if (now - v.autoAt > 3400) { v.autoAt = now; v.step((v.selected + 1) % v.auto); }
            }
            if (v.dirty) { v.draw(); }
            v.dirty = false;
        });
        if (any) { raf = requestAnimationFrame(loop); }
    }
    // mouse, pen or finger: only sideways movement turns the scene; touch-action pan-y leaves vertical swipes to page scrolling
    function dragToTurn(stage, v) {
        var id = null, lastX = 0;
        stage.addEventListener('pointerdown', function (e) {
            if (e.button > 0) { return; }
            id = e.pointerId; lastX = e.clientX;
            try { stage.setPointerCapture(id); } catch (err) {}
            stage.classList.add('v3d-grabbing');
        });
        stage.addEventListener('pointermove', function (e) {
            if (e.pointerId !== id) { return; }
            var dx = e.clientX - lastX; lastX = e.clientX;
            if (!dx) { return; }
            v.yaw += dx * Math.PI / Math.max(200, v.w || 300);   // dragging across the whole stage turns it half way round
            v.dirty = true; kick();
            if (!stage.classList.contains('v3d-turned')) { stage.classList.add('v3d-turned'); }
        });
        function end(e) { if (e.pointerId !== id) { return; } id = null; stage.classList.remove('v3d-grabbing'); }
        stage.addEventListener('keydown', function (e) {
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') { return; }
            e.preventDefault();
            v.yaw += e.key === 'ArrowLeft' ? -0.2 : 0.2;
            v.dirty = true; kick(); stage.classList.add('v3d-turned');
        });
        stage.addEventListener('pointerup', end);
        stage.addEventListener('pointercancel', end);
        stage.addEventListener('lostpointercapture', end);
    }
    function kick() { if (!raf) { raf = requestAnimationFrame(loop); } }

    function mount(slot) {
        if (slot.getAttribute('data-v3d-on')) { return; }
        var type = slot.getAttribute('data-v3d'), spec = {};
        try { var js = slot.querySelector('script[type="application/json"]'); if (js) { spec = JSON.parse(js.textContent || '{}'); } } catch (e) {}
        // kept for a rebuild (building replaces the slot's contents, settings script included)
        if (slot.__spec0) { spec = JSON.parse(slot.__spec0); } else { slot.__spec0 = JSON.stringify(spec); }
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
        var start = Math.max(0, spec.start || 0);
        lightBuild = true;
        var scene; try { scene = SCENES[type](spec, { selected: start }); } finally { lightBuild = false; }
        var title = spec.title || '', id = 'v3d' + Math.random().toString(36).slice(2, 8);
        slot.innerHTML =
            '<figure class="v3d" aria-labelledby="' + id + '">' +
            '<div class="v3d-stage" tabindex="0" role="img" aria-label="3D view of ' + esc(title || 'the data below') + '. Turn it with the left and right arrow keys."><canvas aria-hidden="true"></canvas><span class="v3d-tip" aria-hidden="true" hidden></span><span class="v3d-hint" aria-hidden="true">Drag to turn</span></div>' +
            '<figcaption><span class="v3d-title" id="' + id + '">' + esc(title) + '</span>' + (spec.sub ? '<span class="v3d-sub">' + esc(spec.sub) + '</span>' : '') + legend(type, spec, scene) + '</figcaption></figure>';
        var canvas = slot.querySelector('canvas'), tip = slot.querySelector('.v3d-tip');
        var v = new View(canvas, scene.model, scene.cam);
        v.rebuild = function () { return SCENES[type](v.spec, v).model; };
        v.spec = spec; v.type = type; v.selected = type === 'stairs' || type === 'spiral' ? start : null; v.t0 = performance.now() - Math.random() * 6000;
        views.push(v);
        dragToTurn(slot.querySelector('.v3d-stage'), v);
        // steps (stairs, spiral) play through one at a time, shown on the stage and in the list
        if (type === 'stairs' || type === 'spiral') {
            var lst = slot.querySelector('.v3d-steps');
            v.auto = spec.auto === false ? 0 : (spec.steps || []).length; v.autoAt = performance.now();
            v.step = function (i) {
                v.selected = i; lightBuild = !v.hq; try { v.model = SCENES[type](spec, v).model; } finally { lightBuild = false; } v.dirty = true;
                lst.querySelectorAll('li').forEach(function (li, k) { li.classList.toggle('on', k === i); });
                tip.hidden = false; tip.textContent = (i + 1) + '. ' + (spec.steps[i] ? spec.steps[i].text : '');
                kick();
            };
            v.step(Math.min(start, Math.max(0, (spec.steps || []).length - 1)));
        }
        if (!io) {
            io = new IntersectionObserver(function (es) { es.forEach(function (en) { var vv = en.target.__v3d; if (vv) { vv.visible = en.isIntersecting; if (vv.visible) { vv.dirty = true; kick(); } } }); }, { rootMargin: '80px' });
            window.addEventListener('resize', function () { views.forEach(function (x) { x.dirty = true; }); kick(); focusLists(document); });
            new MutationObserver(function () { views.forEach(function (x) { x.dirty = true; }); kick(); focusLists(document); }).observe(H, { attributes: true, attributeFilter: ['class'] });
        }
        // a list taller than its box scrolls: keyboard users can reach it too (checked again when text size or contrast changes)
        slot.querySelectorAll('.v3d-list').forEach(function (l) { l.setAttribute('data-v3d-label', (title || 'Details') + ', list'); });
        focusLists(slot);
        canvas.__v3d = v; io.observe(canvas);
        v.update = function (ns) {
            spec = Object.assign({}, spec, ns); v.spec = spec;
            var sc = SCENES[type](spec, v); v.model = sc.model;
            var cap = slot.querySelector('figcaption'), tmp = document.createElement('div');
            tmp.innerHTML = legend(type, spec, sc);
            if (type !== 'stairs' && type !== 'spiral') { cap.querySelectorAll('.v3d-list, .v3d-p').forEach(function (x) { x.remove(); }); while (tmp.firstChild) { cap.appendChild(tmp.firstChild); } }
            var st = cap.querySelector('.v3d-sub'); if (st && ns.sub) { st.textContent = ns.sub; }
            cap.querySelectorAll('.v3d-list:not([data-v3d-label])').forEach(function (l) { l.setAttribute('data-v3d-label', (title || 'Details') + ', list'); });
            focusLists(slot);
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
                } else if (v.step) {
                    v.auto = 0;
                    var k = { idle: 0, prep: 0, work: 1, rest: 2, done: 4 }[d.kind];
                    if (d.kind === 'work' && d.round > 1 && d.left <= 3) { k = 3; }
                    if (k != null && k !== v.selected) { v.step(k); }
                }
            });
        }
        v.dirty = true;   // drawn (and given its detailed model) once it is on screen
        kick();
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
        // the last 5 weeks as a calendar of columns, ending today
        'history-heat': function (spec) {
            var n = spec.days || 35, h = history(), by = {}, total = 0, active = 0;
            if (spec.hideEmpty && !h.length) { return null; }   // nothing to show a brand-new athlete yet
            h.forEach(function (r) { var k = dkey(r.date); by[k] = (by[k] || 0) + minutes(r); });
            var days = [], wd = [];
            for (var i = n - 1; i >= 0; i--) { var d = new Date(); d.setDate(d.getDate() - i); var v = by[dkey(d)] || 0; total += v; if (v) { active++; } days.push({ label: d.toDateString(), value: v }); if (i < 7) { wd.push(WD[d.getDay()].charAt(0)); } }
            return Object.assign({ type: 'heat', days: days, weekdays: wd, caption: active ? active + ' training days and ' + total + ' minutes in the last ' + Math.round(n / 7) + ' weeks. Taller and more orange: longer workouts.' : 'Every workout you finish adds a column here.' }, spec);
        },
        // minutes on each of the last N days, as a ribbon
        'history-ribbon': function (spec) {
            var n = spec.days || 7, h = history(), by = {}, pts = [], total = 0;
            if (spec.hideEmpty && !h.length) { return null; }
            h.forEach(function (r) { var k = dkey(r.date); by[k] = (by[k] || 0) + minutes(r); });
            for (var i = n - 1; i >= 0; i--) { var d = new Date(); d.setDate(d.getDate() - i); var v = by[dkey(d)] || 0; total += v; pts.push({ label: i === 0 ? 'Today' : WD[d.getDay()] + ' ' + d.getDate(), short: i === 0 ? 'Today' : WD[d.getDay()].charAt(0), value: v }); }
            return Object.assign({ type: 'ribbon', unit: 'min', points: pts, sub: total ? total + ' minutes in the last ' + n + ' days.' : 'Your workouts draw this line.' }, spec);
        },
        // this week's workouts against the weekly goal
        'week-gauge': function (spec) {
            var h = history(), t0 = new Date(); t0.setHours(0, 0, 0, 0); var wk = new Date(t0); wk.setDate(wk.getDate() - ((wk.getDay() + 6) % 7));
            var n = h.filter(function (r) { return new Date(r.date) >= wk; }).length, goal = profile().weeklyGoal || 3;
            return Object.assign({ type: 'gauge', value: Math.min(1, n / goal), low: '0', high: String(goal), valueText: n >= goal ? n + ' done' : n + ' of ' + goal, caption: n >= goal ? 'Weekly goal done: ' + n + ' workouts this week.' : n + ' of your ' + goal + ' workouts this week. ' + (goal - n) + ' to go.' }, spec);
        },
        // today's XP against the daily goal
        'xp-gauge': function (spec) {
            var h = history(), t0 = new Date(); t0.setHours(0, 0, 0, 0), xp = 0, goal = (read('cognicoach-wallet', {}) || {}).dailyGoal || 50;
            h.filter(function (r) { return new Date(r.date) >= t0; }).forEach(function (r) { xp += typeof r.xp === 'number' ? r.xp : minutes(r) + (r.completed ? 25 : 10); });
            return Object.assign({ type: 'gauge', value: Math.min(1, xp / goal), low: '0', high: goal + ' XP', valueText: xp + ' XP', caption: xp >= goal ? 'Daily goal reached: ' + xp + ' XP today.' : xp + ' of ' + goal + ' XP today.' }, spec);
        },
        // your three best days by XP (last 30 days)
        'xp-podium': function (spec) {
            if (spec.hideEmpty && !history().length) { return null; }
            var by = {}, lab = {};
            history().forEach(function (r) { var t = new Date(r.date); if (Date.now() - t > 30 * 864e5) { return; } var k = dkey(t); by[k] = (by[k] || 0) + (typeof r.xp === 'number' ? r.xp : minutes(r) + (r.completed ? 25 : 10)); lab[k] = WD[t.getDay()] + ' ' + t.getDate(); });
            var items = Object.keys(by).map(function (k) { return { label: lab[k], value: by[k] }; });
            if (!items.length) { items = [{ label: 'Your best day', value: 0 }]; }
            return Object.assign({ type: 'podium', unit: 'XP', items: items, emptyLabel: 'No XP yet', sub: items[0].value ? 'Your best days of the last 30, by XP.' : 'Your best days of the last 30, by XP. Finish a session to put one on the podium.' }, spec);
        },
        // your sport's ball, with its main focus areas orbiting it
        'my-ball': function (spec) {
            var sp = profile().defaultSport || 'General';
            return drills().then(function (data) {
                var key = sportKey(sp), page = sportPage(key, data), ds = ((data.sports[key] || data.sports.general || {}).drills || []);
                var tags = []; ds.forEach(function (d) { if (d.focus && tags.indexOf(d.focus) < 0 && !/warm|cool/i.test(d.phase || '') && !/warm|cool/i.test(d.focus)) { tags.push(d.focus); } });
                return Object.assign({ type: 'ball', sport: key, tags: tags.slice(0, 6), caption: 'Your sport: ' + sp + '. Around it: what its drills work on.', href: page && page !== 'programs.html' ? page : '', go: 'Free ' + sp.toLowerCase() + ' drills' }, spec);
            });
        },
        // minutes per sport (all time)
        'sport-split': function (spec) {
            var by = {};
            if (spec.hideEmpty && !history().length) { return null; }
            history().forEach(function (r) { var s = r.sport || 'Other'; by[s] = (by[s] || 0) + minutes(r); });
            if (spec.hideEmpty && Object.keys(by).length < 2) { return null; }   // one sport at 100% says nothing
            var sl = Object.keys(by).map(function (k) { return { label: k, value: by[k], note: by[k] + ' min' }; }).sort(function (a, b) { return b.value - a.value; }).slice(0, 7);
            if (!sl.length) { var sp = String(profile().defaultSport || 'Your sport'); sp = sp.charAt(0).toUpperCase() + sp.slice(1); sl = [{ label: sp, value: 1, note: 'no minutes yet' }]; }
            return Object.assign({ slices: sl, empty: !Object.keys(by).length, sub: 'All your training minutes, by sport.' }, spec);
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
            if (spec.hideEmpty && !history().length) { return null; }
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
                if (!rows || !rows.length) { return SOURCES['history-ribbon'](Object.assign({}, spec, { days: 7, title: 'Your last 7 days' })); }
                return Object.assign({}, spec, { type: 'ribbon', unit: 'min', points: rows.slice(0, 7).map(function (r) { return { label: r.label, short: r.label === 'Today' ? 'Today' : r.wd != null ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][r.wd] : String(r.label || '').slice(0, 3), value: r.kind === 'train' ? (r.minutes || 0) : 0, note: r.kind === 'done' ? 'done: ' + (r.focus || '') : r.kind === 'rest' ? 'rest' : r.kind === 'game' ? 'game day' : (r.focus || ''), href: 'dashboard.html#dashWeek' }; }),
                    sub: 'The next 7 days your coach planned' + (p.program ? ' (with ' + p.program + ')' : '') + '. Rest days dip to the floor.' });
            }
            // the Workout page does not load the week planner itself: fetch it (it needs the coach, loaded there)
            if (window.CogniCoachWeek || !window.CogniCoachProfile) { return fromPlan(); }
            return new Promise(function (res) { var sc = document.createElement('script'); sc.src = 'scripts/coach-week.js'; sc.onload = function () { res(fromPlan()); }; sc.onerror = function () { res(fromPlan()); }; document.head.appendChild(sc); });
        }
    };

    // scenes about your sport are rebuilt when it changes (e.g. picked in the first-run welcome after the page drew them)
    var SPORT_SOURCES = ['my-ball', 'sport-split', 'my-field', 'focus-body'], lastSport = null;
    document.addEventListener('cognicoach:profile', function (e) {
        var sp = String((e.detail && e.detail.sport) || '');
        if (lastSport === null) { lastSport = String(profile().defaultSport || ''); }
        if (sp === lastSport) { return; }
        lastSport = sp;
        SPORT_SOURCES.forEach(function (src) {
            document.querySelectorAll('[data-src="' + src + '"]').forEach(function (slot) {
                if (slot.getAttribute('data-v3d-on') === 'wait') { return; }
                if (slot.__v3d) { var i = views.indexOf(slot.__v3d); if (i >= 0) { views.splice(i, 1); } slot.__v3d = null; }
                slot.removeAttribute('data-v3d-on'); slot.hidden = false;
                mount(slot);
            });
        });
    });
    function boot() { lastSport = String(profile().defaultSport || ''); scan(); }
    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', boot); } else { boot(); }
    window.Cogni3D = { scan: scan, mount: mount, render: render, scenes: SCENES, sources: SOURCES };
})();
