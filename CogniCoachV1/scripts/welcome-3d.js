// ==========================================================================
// Landing page 3D (welcome.html): a small WebGL renderer with no libraries, and the scenes built on it.
//   - Hero stage: the three REAL app screenshots on 3D phones standing on a glowing platform, with
//     reflections and rising sparks. It never spins by itself: drag sideways (mouse or finger) or use the
//     arrow keys to turn it; the camera tilt stays fixed (the site's rule for 3D scenes).
// Rules it keeps: draws only while on screen and the tab is visible; drops to a lower resolution, then back
// to the plain CSS phones, on a slow device; the screenshots stay in the page (with their alt text) for
// screen readers; no motion of its own with reduced motion except the slow sparks.
// ==========================================================================
(function () {
    'use strict';
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // ?wl3d=1 (tests): allow software WebGL and skip the frame budget
    var FORCE = /[?&]wl3d=1\b/.test(location.search);
    var BLUE = [0.02, 0.61, 1.0], ORANGE = [1.0, 0.43, 0.02];

    // ------------------------------------------------------------------ math (column-major 4x4)
    function n3(v) { var l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
    function c3(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
    function d3(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
    function persp(fovy, asp, near, far) {
        var t = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
        return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
    }
    function lookAt(e, c, u) {
        var z = n3([e[0] - c[0], e[1] - c[1], e[2] - c[2]]), x = n3(c3(u, z)), y = c3(z, x);
        return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -d3(x, e), -d3(y, e), -d3(z, e), 1]);
    }
    function mul(a, b) {
        var o = new Float32Array(16);
        for (var c = 0; c < 4; c++) { for (var r = 0; r < 4; r++) { var s = 0; for (var k = 0; k < 4; k++) { s += a[k * 4 + r] * b[c * 4 + k]; } o[c * 4 + r] = s; } }
        return o;
    }
    // translate * rotateY * scale
    function trs(tx, ty, tz, ry, s) {
        var c = Math.cos(ry), sn = Math.sin(ry); s = s == null ? 1 : s;
        return new Float32Array([c * s, 0, -sn * s, 0, 0, s, 0, 0, sn * s, 0, c * s, 0, tx, ty, tz, 1]);
    }
    function mirrorY(m) { var o = new Float32Array(m); o[1] = -o[1]; o[5] = -o[5]; o[9] = -o[9]; o[13] = -o[13]; return o; }
    function project(pv, p) {
        var x = pv[0] * p[0] + pv[4] * p[1] + pv[8] * p[2] + pv[12], y = pv[1] * p[0] + pv[5] * p[1] + pv[9] * p[2] + pv[13],
            w = pv[3] * p[0] + pv[7] * p[1] + pv[11] * p[2] + pv[15];
        return [x / w, y / w, w];
    }
    function apply(m, p) { return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]]; }

    // ------------------------------------------------------------------ GL helpers
    function makeGL(canvas) {
        var opts = { alpha: true, antialias: true, premultipliedAlpha: true, depth: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: !FORCE };
        var gl = null;
        try { gl = canvas.getContext('webgl', opts) || canvas.getContext('experimental-webgl', opts); } catch (e) { gl = null; }
        return gl;
    }
    function program(gl, vs, fs) {
        function sh(type, src) {
            var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
            if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { throw new Error(gl.getShaderInfoLog(s)); }
            return s;
        }
        var p = gl.createProgram();
        gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, 'precision mediump float;\n' + fs));
        gl.linkProgram(p);
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { throw new Error(gl.getProgramInfoLog(p)); }
        var info = { p: p, a: {}, u: {} }, i, n;
        n = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES);
        for (i = 0; i < n; i++) { var at = gl.getActiveAttrib(p, i); info.a[at.name] = gl.getAttribLocation(p, at.name); }
        n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
        for (i = 0; i < n; i++) { var un = gl.getActiveUniform(p, i), nm = un.name.replace(/\[0\]$/, ''); info.u[nm] = gl.getUniformLocation(p, un.name); }
        return info;
    }
    // a mesh: {attr: {name: [size, Float32Array]}, idx: Uint16Array}
    function mesh(gl, attrs, idx) {
        var m = { b: {}, n: idx ? idx.length : 0 };
        Object.keys(attrs).forEach(function (k) {
            var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, attrs[k][1], gl.STATIC_DRAW);
            m.b[k] = { buf: buf, size: attrs[k][0] };
            if (!idx) { m.n = attrs[k][1].length / attrs[k][0]; }
        });
        if (idx) { m.ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); }
        return m;
    }
    function bindMesh(gl, prog, m) {
        Object.keys(prog.a).forEach(function (name) {
            var loc = prog.a[name], b = m.b[name];
            if (!b) { gl.disableVertexAttribArray(loc); return; }
            gl.bindBuffer(gl.ARRAY_BUFFER, b.buf); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, b.size, gl.FLOAT, false, 0, 0);
        });
        if (m.ib) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib); }
    }
    function drawMesh(gl, m, mode) {
        if (m.ib) { gl.drawElements(mode == null ? gl.TRIANGLES : mode, m.n, gl.UNSIGNED_SHORT, 0); } else { gl.drawArrays(mode == null ? gl.TRIANGLES : mode, 0, m.n); }
    }
    function texture(gl, source) {
        var t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        var an = gl.getExtension('EXT_texture_filter_anisotropic') || gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
        if (an) { gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); }
        return t;
    }
    // an image redrawn on a power-of-two canvas (WebGL 1 needs that for mipmaps)
    function potCanvas(img, w, h, draw) {
        var c = document.createElement('canvas'); c.width = w; c.height = h;
        var g = c.getContext('2d');
        if (draw) { draw(g, w, h); } else { g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, w, h); }
        return c;
    }
    function whenLoaded(img, fn) {
        if (img.complete && img.naturalWidth) { fn(img); return; }
        img.addEventListener('load', function () { fn(img); }, { once: true });
    }

    // ------------------------------------------------------------------ a scene runner: size, visibility, drag/keys to turn, frame budget
    function Stage(host, opts) {
        var self = this;
        this.host = host; this.opts = opts;
        this.canvas = document.createElement('canvas');
        this.canvas.className = opts.className;
        this.canvas.setAttribute('role', 'img');
        this.canvas.setAttribute('aria-label', opts.label);
        this.canvas.tabIndex = 0;
        this.gl = makeGL(this.canvas);
        if (!this.gl) { this.failed = true; return; }
        this.yaw = opts.yaw || 0; this.yawT = this.yaw; this.vel = 0;
        this.dpr = Math.min(window.devicePixelRatio || 1, opts.maxDpr || 2);
        this.visible = false; this.running = false; this.t0 = performance.now(); this.frames = []; this.slowSteps = 0;
        this.pointer = null;
        host.appendChild(this.canvas);
        this.canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); self.fail(); });

        // drag sideways to turn (touch keeps vertical scrolling: touch-action pan-y in the CSS)
        var drag = null;
        this.canvas.addEventListener('pointerdown', function (e) {
            drag = { x: e.clientX, y: e.clientY, yaw: self.yawT, t: performance.now(), moved: 0 };
            self.vel = 0;
            try { self.canvas.setPointerCapture(e.pointerId); } catch (er) {}
            self.canvas.classList.add('is-drag');
        });
        this.canvas.addEventListener('pointermove', function (e) {
            var r = self.canvas.getBoundingClientRect();
            self.pointer = { x: e.clientX - r.left, y: e.clientY - r.top };
            if (!drag) { self.wake(); return; }
            var dx = e.clientX - drag.x, now = performance.now();
            drag.moved = Math.max(drag.moved, Math.abs(dx));
            var k = 3.2 / Math.max(320, r.width);
            var before = self.yawT;
            self.yawT = drag.yaw + dx * k;
            self.vel = (self.yawT - before) / Math.max(8, now - drag.t) * 16; drag.t = now;
            self.wake();
        });
        function end(e) {
            if (!drag) { return; }
            if (drag.moved < 4 && self.opts.onTap) { var r = self.canvas.getBoundingClientRect(); self.opts.onTap(e.clientX - r.left, e.clientY - r.top, e); }
            drag = null; self.canvas.classList.remove('is-drag'); self.wake();
        }
        this.canvas.addEventListener('pointerup', end);
        this.canvas.addEventListener('pointercancel', function () { drag = null; self.canvas.classList.remove('is-drag'); });
        this.canvas.addEventListener('pointerleave', function () { if (!drag) { self.pointer = null; self.wake(); } });
        this.canvas.addEventListener('keydown', function (e) {
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                e.preventDefault(); self.vel = 0;
                self.yawT += (e.key === 'ArrowLeft' ? -1 : 1) * 0.4; self.wake();
            } else if (self.opts.onKey) { self.opts.onKey(e); }
        });

        if ('ResizeObserver' in window) { new ResizeObserver(function () { self.resize(); self.wake(); }).observe(this.canvas); }
        else { window.addEventListener('resize', function () { self.resize(); self.wake(); }); }
        if ('IntersectionObserver' in window) {
            new IntersectionObserver(function (en) { self.visible = en[0].isIntersecting; self.wake(); }, { rootMargin: '80px' }).observe(this.canvas);
        } else { this.visible = true; }
        document.addEventListener('visibilitychange', function () { self.wake(); });
        this.resize();
    }
    Stage.prototype.resize = function () {
        var r = this.canvas.getBoundingClientRect();
        this.w = Math.max(1, r.width); this.h = Math.max(1, r.height);
        var W = Math.round(this.w * this.dpr), H = Math.round(this.h * this.dpr);
        if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    };
    Stage.prototype.wake = function () {
        var self = this;
        if (this.running || this.failed || !this.visible || document.hidden) { return; }
        this.running = true; this.prev = performance.now();
        requestAnimationFrame(function loop(now) {
            if (self.failed || !self.visible || document.hidden) { self.running = false; return; }
            var dt = Math.min(64, now - self.prev); self.prev = now;
            // turning: eases toward the target, a flick keeps going a little
            if (Math.abs(self.vel) > 0.0005) { self.yawT += self.vel; self.vel *= 0.92; } else { self.vel = 0; }
            self.yaw += (self.yawT - self.yaw) * Math.min(1, dt / 16.7 * 0.14);
            var t = (now - self.t0) / 1000;
            self.opts.draw(self, t, dt);
            self.budget(dt);
            // still and untouched: stop drawing until something changes (unless the scene animates)
            if (!self.opts.animates() && Math.abs(self.yawT - self.yaw) < 0.0005 && !self.vel) { self.running = false; return; }
            requestAnimationFrame(loop);
        });
    };
    // a slow device: lower resolution first, then give up on 3D (the page keeps its plain version)
    Stage.prototype.budget = function (dt) {
        if (FORCE) { return; }
        this.frames.push(dt);
        if (this.frames.length < 90) { return; }
        var avg = this.frames.reduce(function (a, b) { return a + b; }, 0) / this.frames.length;
        this.frames = [];
        if (avg < 30) { return; }
        if (this.dpr > 1) { this.dpr = 1; this.resize(); return; }
        if (++this.slowSteps >= 2) { this.fail(); }
    };
    Stage.prototype.fail = function () {
        this.failed = true;
        if (this.opts.onFail) { this.opts.onFail(); }
        if (this.canvas.parentNode) { this.canvas.parentNode.removeChild(this.canvas); }
    };

    // ------------------------------------------------------------------ shaders
    var LIT_VS = [
        'attribute vec3 aP; attribute vec3 aN; attribute vec2 aT;',
        'uniform mat4 uPV, uM;',
        'varying vec3 vW, vN; varying vec2 vT;',
        'void main() { vec4 w = uM * vec4(aP, 1.0); vW = w.xyz; vN = (uM * vec4(aN, 0.0)).xyz; vT = aT; gl_Position = uPV * w; }'
    ].join('\n');
    // uMode: 0 phone body, 1 screen (texture, rounded corners, glass), 2 back (texture, lit)
    var LIT_FS = [
        'uniform vec3 uEye; uniform float uMode, uRefl, uGlow, uSweep, uR; uniform vec2 uSize; uniform sampler2D uTex;',
        'varying vec3 vW, vN; varying vec2 vT;',
        'const vec3 BLUE = vec3(0.02, 0.61, 1.0); const vec3 ORANGE = vec3(1.0, 0.43, 0.02);',
        'void main() {',
        '  vec3 N = normalize(vN); vec3 W = vW;',
        '  if (uRefl > 0.5) { N.y = -N.y; W.y = -W.y; }',
        '  vec3 V = normalize(uEye - W); float ndv = max(dot(N, V), 0.0); float fr = pow(1.0 - ndv, 3.0);',
        '  vec3 L1 = normalize(vec3(-0.5, 0.9, 0.75)); vec3 L2 = normalize(vec3(0.85, 0.35, -0.5));',
        '  float d1 = max(dot(N, L1), 0.0); float d2 = max(dot(N, L2), 0.0);',
        '  float s1 = pow(max(dot(N, normalize(L1 + V)), 0.0), 70.0); float s2 = pow(max(dot(N, normalize(L2 + V)), 0.0), 36.0);',
        '  vec3 rim = mix(BLUE, ORANGE, smoothstep(-1.6, 1.6, W.x));',
        '  vec3 col; float a = 1.0;',
        '  if (uMode < 0.5) {',
        '    vec3 base = vec3(0.07, 0.08, 0.105);',
        '    col = base * (0.4 + 0.9 * d1) + vec3(0.8, 0.9, 1.0) * s1 + vec3(1.0, 0.55, 0.22) * (d2 * 0.22 + s2 * 0.7) + rim * fr * (0.5 + uGlow);',
        '  } else if (uMode < 1.5) {',
        '    vec3 tx = texture2D(uTex, vT).rgb;',
        '    vec2 p = (vT - 0.5) * uSize; vec2 q = abs(p) - (uSize * 0.5 - vec2(uR));',
        '    float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uR;',
        '    a = 1.0 - smoothstep(-0.006, 0.0, sd);',
        '    float band = exp(-pow((vT.x * 0.7 + (1.0 - vT.y) * 0.45 - uSweep) * 6.0, 2.0)) * 0.09;',
        '    col = tx * (0.92 + 0.08 * d1) + vec3(band) + vec3(0.6, 0.75, 1.0) * pow(1.0 - ndv, 4.0) * 0.35 + rim * uGlow * 0.06;',
        '  } else {',
        '    vec3 tx = texture2D(uTex, vT).rgb;',
        '    col = tx * (0.45 + 0.8 * d1) + vec3(0.8, 0.9, 1.0) * s1 * 0.6 + rim * fr * (0.45 + uGlow);',
        '  }',
        '  if (uRefl > 0.5) { a *= 0.5 * (1.0 - smoothstep(0.0, 1.5, -vW.y)); }',
        '  gl_FragColor = vec4(col * a, a);',
        '}'
    ].join('\n');
    var FLOOR_VS = [
        'attribute vec3 aP; uniform mat4 uPV, uM; varying vec2 vL;',
        'void main() { vL = aP.xz; gl_Position = uPV * uM * vec4(aP, 1.0); }'
    ].join('\n');
    var FLOOR_FS = [
        'uniform float uT, uR; uniform vec3 uPh[3]; uniform vec2 uVP; varying vec2 vL;',
        'const vec3 BLUE = vec3(0.02, 0.61, 1.0); const vec3 ORANGE = vec3(1.0, 0.43, 0.02);',
        'void main() {',
        '  float r = length(vL); float ang = atan(vL.y, vL.x);',
        '  vec3 ringCol = mix(BLUE, ORANGE, 0.5 + 0.5 * sin(ang + uT * 0.3));',
        '  float ring = exp(-pow((r - uR) * 22.0, 2.0)) * 1.3 + exp(-pow((r - uR) * 5.0, 2.0)) * 0.22;',
        '  float outer = exp(-pow((r - uR - 0.42) * 46.0, 2.0)) * step(0.45, fract(ang * 36.0 / 6.28318)) * 0.55;',
        '  float inner = exp(-pow((r - uR * 0.62) * 40.0, 2.0)) * 0.18;',
        '  vec2 g = abs(fract(vL * 1.4) - 0.5); float grid = (1.0 - smoothstep(0.0, 0.025, min(g.x, g.y))) * (1.0 - smoothstep(1.5, 7.5, r)) * 0.07;',
        '  float disc = 1.0 - smoothstep(uR - 0.04, uR + 0.02, r);',
        '  float h1 = mod(ang - uT * 0.55, 6.28318); float h2 = mod(-ang - uT * 0.42 + 2.0, 6.28318);',
        '  float comet = exp(-pow((r - uR) * 26.0, 2.0)) * (exp(-h1 * 2.2) + exp(-h2 * 2.2)) * 1.6;',
        '  vec3 col = comet * mix(vec3(0.5, 0.85, 1.0), vec3(1.0, 0.7, 0.35), step(exp(-h1 * 2.2), exp(-h2 * 2.2))) + vec3(0.022, 0.032, 0.06) * disc + ringCol * (ring + outer) + mix(BLUE, ORANGE, 0.5 + 0.5 * vL.x / uR) * (inner + 0.05 * disc * (1.0 - r / uR)) + vec3(0.35, 0.55, 0.9) * grid;',
        '  float sh = 0.0;',
        '  for (int i = 0; i < 3; i++) { vec2 d = (vL - uPh[i].xy) / vec2(0.78, 0.3); sh = max(sh, (1.0 - smoothstep(0.0, 1.0, length(d))) * (1.0 - uPh[i].z * 4.0)); }',
        '  col *= 1.0 - sh * 0.75;',
        '  vec2 sc = gl_FragCoord.xy / uVP; float edge = smoothstep(0.0, 0.14, sc.x) * smoothstep(0.0, 0.14, 1.0 - sc.x) * smoothstep(0.0, 0.12, sc.y);',
        '  float fade = (1.0 - smoothstep(3.6, 6.0, r)) * edge;',
        '  float a = clamp(disc * (0.5 + sh * 0.4) + (ring + outer + inner + comet) * 0.7 + grid, 0.0, 1.0) * fade;',
        '  gl_FragColor = vec4(col * fade, a);',
        '}'
    ].join('\n');
    var SPARK_VS = [
        'attribute vec4 aS; attribute float aC; uniform mat4 uPV, uM; uniform float uT, uPx;',
        'varying float vA, vC;',
        'void main() {',
        '  float life = fract(uT * aS.z + aS.w); float ang = aS.x + life * 0.5;',
        '  vec3 p = vec3(cos(ang) * aS.y, 0.05 + life * 3.4, sin(ang) * aS.y);',
        '  gl_Position = uPV * uM * vec4(p, 1.0);',
        '  vA = sin(life * 3.14159); vC = aC;',
        '  gl_PointSize = uPx * (0.55 + 0.45 * vA) / gl_Position.w;',
        '}'
    ].join('\n');
    var SPARK_FS = [
        'varying float vA, vC;',
        'void main() { float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * vA;',
        '  vec3 c = mix(vec3(0.35, 0.75, 1.0), vec3(1.0, 0.6, 0.25), vC); gl_FragColor = vec4(c * a, a * 0.4); }'
    ].join('\n');

    // ------------------------------------------------------------------ geometry
    // a phone: a rounded slab with soft bevelled edges; front and back caps are separate meshes
    function phoneGeometry(hw, hh, hd, rr, bev) {
        var out = [], nrm = [], seg = 8;
        var corners = [[hw - rr, hh - rr, 0], [-hw + rr, hh - rr, Math.PI / 2], [-hw + rr, -hh + rr, Math.PI], [hw - rr, -hh + rr, Math.PI * 1.5]];
        corners.forEach(function (c) {
            for (var i = 0; i <= seg; i++) { var a = c[2] + i / seg * Math.PI / 2; out.push([c[0] + Math.cos(a) * rr, c[1] + Math.sin(a) * rr]); nrm.push([Math.cos(a), Math.sin(a)]); }
        });
        var N = out.length, P = [], Nn = [], T = [], I = [];
        // rings: inset front, full front, full back, inset back
        var rings = [[-bev, hd, 0.35, 1], [0, hd - bev, 1, 0.3], [0, -hd + bev, 1, -0.3], [-bev, -hd, 0.35, -1]];
        rings.forEach(function (rg) {
            for (var i = 0; i < N; i++) {
                var o = out[i], n = nrm[i];
                P.push(o[0] + n[0] * rg[0], o[1] + n[1] * rg[0], rg[1]);
                var nn = n3([n[0] * rg[2], n[1] * rg[2], rg[3]]); Nn.push(nn[0], nn[1], nn[2]);
                T.push(0, 0);
            }
        });
        for (var r = 0; r < 3; r++) {
            for (var i = 0; i < N; i++) {
                var a = r * N + i, b = r * N + (i + 1) % N, c = (r + 1) * N + (i + 1) % N, d = (r + 1) * N + i;
                I.push(a, b, c, a, c, d);
            }
        }
        // caps: fans from the centre
        function cap(z, nz, inset) {
            var base = P.length / 3;
            P.push(0, 0, z); Nn.push(0, 0, nz); T.push(0.5, 0.5);
            for (var i = 0; i < N; i++) {
                var x = out[i][0] - nrm[i][0] * inset, y = out[i][1] - nrm[i][1] * inset;
                P.push(x, y, z); Nn.push(0, 0, nz); T.push(nz > 0 ? (x / hw + 1) / 2 : 1 - (x / hw + 1) / 2, 1 - (y / hh + 1) / 2);
            }
            var idx = [];
            for (var j = 0; j < N; j++) { idx.push(base, base + 1 + j, base + 1 + (j + 1) % N); }
            return idx;
        }
        var front = cap(hd, 1, bev), back = cap(-hd, -1, bev);
        return { P: new Float32Array(P), N: new Float32Array(Nn), T: new Float32Array(T), body: new Uint16Array(I.concat(front)), back: new Uint16Array(back) };
    }
    function quadGeometry(hw, hh, z) {
        return {
            P: new Float32Array([-hw, -hh, z, hw, -hh, z, hw, hh, z, -hw, hh, z]), N: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]),
            T: new Float32Array([0, 1, 1, 1, 1, 0, 0, 0]), I: new Uint16Array([0, 1, 2, 0, 2, 3])
        };
    }

    // ------------------------------------------------------------------ hero stage
    function heroStage() {
        var host = document.querySelector('.wl-phones');
        if (!host || !window.WebGLRenderingContext) { return; }
        var imgs = [host.querySelector('.wl-phone-l img'), host.querySelector('.wl-phone-c img'), host.querySelector('.wl-phone-r img')];
        if (imgs.some(function (i) { return !i; })) { return; }

        var PW = 0.5, PH = 2 * PW * 1298 / 600, PD = 0.045, BEZ = 0.032, RING = 2.75;
        var phones = [
            { x: -1.32, z: -0.28, ry: 0.42, img: imgs[0], tex: null, lift: 0 },
            { x: 0, z: 0.3, ry: 0, img: imgs[1], tex: null, lift: 0 },
            { x: 1.32, z: -0.28, ry: -0.42, img: imgs[2], tex: null, lift: 0 }
        ];
        var hover = -1, ready = 0, backTex = null;

        var stage = new Stage(host, {
            className: 'wl-stage',
            label: 'Three real screens from the CogniCoachAI app shown on 3D phones: a drill in progress, the workout screen and the session recap. Drag sideways or use the left and right arrow keys to turn them.',
            yaw: 0, maxDpr: 2,
            animates: function () { return true; },
            draw: draw,
            onFail: function () { host.classList.remove('wl-3d'); }
        });
        if (stage.failed) { return; }
        var gl = stage.gl, lit, floor, spark;
        try {
            lit = program(gl, LIT_VS, LIT_FS);
            floor = program(gl, FLOOR_VS, FLOOR_FS);
            spark = program(gl, SPARK_VS, SPARK_FS);
        } catch (e) { stage.fail(); return; }

        var g = phoneGeometry(PW, PH / 2, PD, 0.075, 0.022);
        var body = mesh(gl, { aP: [3, g.P], aN: [3, g.N], aT: [2, g.T] }, g.body);
        var back = mesh(gl, { aP: [3, g.P], aN: [3, g.N], aT: [2, g.T] }, g.back);
        var SW = PW - BEZ, SH = PH / 2 - BEZ;
        var q = quadGeometry(SW, SH, PD + 0.0015);
        var screen = mesh(gl, { aP: [3, q.P], aN: [3, q.N], aT: [2, q.T] }, q.I);
        var floorMesh = mesh(gl, { aP: [3, new Float32Array([-9, 0, -9, 9, 0, -9, 9, 0, 9, -9, 0, 9])] }, new Uint16Array([0, 1, 2, 0, 2, 3]));
        // sparks rising from the platform edge
        var NS = 150, S = new Float32Array(NS * 4), C = new Float32Array(NS);
        for (var i = 0; i < NS; i++) {
            S[i * 4] = Math.random() * Math.PI * 2; S[i * 4 + 1] = RING * (0.55 + Math.random() * 0.5);
            S[i * 4 + 2] = (0.035 + Math.random() * 0.06) * (reduce ? 0.4 : 1); S[i * 4 + 3] = Math.random();
            C[i] = Math.random() < 0.55 ? 0 : 1;
        }
        var sparks = mesh(gl, { aS: [4, S], aC: [1, C] });

        // textures: the real screenshots, and a brushed back with the logo
        phones.forEach(function (ph) {
            whenLoaded(ph.img, function (img) { ph.tex = texture(gl, potCanvas(img, 512, 1024)); ready++; stage.wake(); });
        });
        var logo = new Image();
        logo.src = 'logo-192.png';
        whenLoaded(logo, function () {
            backTex = texture(gl, potCanvas(null, 256, 512, function (c, w, h) {
                var gr = c.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#1d2638'); gr.addColorStop(0.55, '#0d121c'); gr.addColorStop(1, '#151b27');
                c.fillStyle = gr; c.fillRect(0, 0, w, h);
                for (var k = 0; k < h; k += 2) { c.fillStyle = 'rgba(255,255,255,' + (0.012 + 0.012 * Math.sin(k * 0.7)) + ')'; c.fillRect(0, k, w, 1); }
                c.globalAlpha = 0.95; c.drawImage(logo, w / 2 - 46, h * 0.38 - 46, 92, 92);
            }));
            stage.wake();
        });
        stage.canvas.addEventListener('pointerdown', function () { host.classList.add('wl-touched'); });

        var cam = { eye: [0, 0, 0] };
        function phoneMatrix(stageM, ph, i, t) {
            var bob = reduce ? 0 : Math.sin(t * 0.9 + i * 2.1) * 0.035;
            return mul(stageM, trs(ph.x, PH / 2 + 0.08 + bob + ph.lift, ph.z, ph.ry));
        }
        function draw(st, t) {
            st.resize();
            gl.viewport(0, 0, st.canvas.width, st.canvas.height);
            var asp = st.w / st.h;
            // fit the three phones: from slightly above, a fixed tilt
            var fov = 0.5, spanW = asp < 1.2 ? 3.9 : 4.25, spanH = asp < 1.2 ? 3.0 : 3.35;
            var dist = Math.max(spanH / 2 / Math.tan(fov / 2), spanW / 2 / Math.tan(fov / 2) / asp) * 1.04;
            var pitch = 0.22;
            cam.eye = [0, 0.95 + Math.sin(pitch) * dist, Math.cos(pitch) * dist];
            var view = lookAt(cam.eye, [0, 0.95, 0], [0, 1, 0]);
            var pv = mul(persp(fov, asp, 0.1, 60), view);
            var stageM = trs(0, 0, 0, st.yaw);

            // which phone is under the pointer (lifts a little)
            hover = -1;
            if (st.pointer) {
                var best = 1e9;
                phones.forEach(function (ph, i) {
                    var m = phoneMatrix(stageM, ph, i, t), quad = [[-PW, -PH / 2, PD], [PW, -PH / 2, PD], [PW, PH / 2, PD], [-PW, PH / 2, PD]].map(function (p) {
                        var s = project(pv, apply(m, p)); return [(s[0] + 1) / 2 * st.w, (1 - s[1]) / 2 * st.h, s[2]];
                    });
                    if (inQuad(st.pointer, quad) && quad[0][2] < best) { best = quad[0][2]; hover = i; }
                });
            }
            phones.forEach(function (ph, i) { ph.lift += ((i === hover ? 0.1 : 0) - ph.lift) * 0.15; });
            st.canvas.style.cursor = hover >= 0 ? 'grab' : '';

            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
            gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
            gl.disable(gl.CULL_FACE);

            // 1. reflections in the platform
            gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
            drawPhones(pv, stageM, t, true);
            gl.clear(gl.DEPTH_BUFFER_BIT);

            // 2. the platform
            gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
            gl.useProgram(floor.p); bindMesh(gl, floor, floorMesh);
            gl.uniformMatrix4fv(floor.u.uPV, false, pv); gl.uniformMatrix4fv(floor.u.uM, false, stageM);
            gl.uniform1f(floor.u.uT, reduce ? t * 0.3 : t); gl.uniform1f(floor.u.uR, RING); gl.uniform2f(floor.u.uVP, st.canvas.width, st.canvas.height);
            var ph3 = [];
            phones.forEach(function (ph) { ph3.push(ph.x, ph.z, ph.lift); });
            gl.uniform3fv(floor.u.uPh, new Float32Array(ph3));
            drawMesh(gl, floorMesh);

            // 3. the phones
            gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
            drawPhones(pv, stageM, t, false);

            // 4. sparks
            gl.depthMask(false); gl.blendFunc(gl.ONE, gl.ONE);
            gl.useProgram(spark.p); bindMesh(gl, spark, sparks);
            gl.uniformMatrix4fv(spark.u.uPV, false, pv); gl.uniformMatrix4fv(spark.u.uM, false, stageM);
            gl.uniform1f(spark.u.uT, t); gl.uniform1f(spark.u.uPx, 0.09 * st.canvas.height);
            drawMesh(gl, sparks, gl.POINTS);
            gl.depthMask(true);

            if (ready === 3 && !host.classList.contains('wl-3d')) { host.classList.add('wl-3d'); }
        }
        function drawPhones(pv, stageM, t, refl) {
            gl.useProgram(lit.p);
            gl.uniformMatrix4fv(lit.u.uPV, false, pv);
            gl.uniform3fv(lit.u.uEye, cam.eye);
            gl.uniform1f(lit.u.uRefl, refl ? 1 : 0);
            gl.uniform1f(lit.u.uSweep, 0.55 + stage.yaw * 0.6);
            gl.uniform2f(lit.u.uSize, SW * 2, SH * 2); gl.uniform1f(lit.u.uR, 0.055);
            gl.activeTexture(gl.TEXTURE0); gl.uniform1i(lit.u.uTex, 0);
            phones.forEach(function (ph, i) {
                var m = phoneMatrix(stageM, ph, i, t);
                if (refl) { m = mirrorY(m); }
                gl.uniformMatrix4fv(lit.u.uM, false, m);
                gl.uniform1f(lit.u.uGlow, ph.lift * 5);
                gl.uniform1f(lit.u.uMode, 0); bindMesh(gl, lit, body); drawMesh(gl, body);
                if (backTex) { gl.bindTexture(gl.TEXTURE_2D, backTex); gl.uniform1f(lit.u.uMode, 2); bindMesh(gl, lit, back); drawMesh(gl, back); }
                if (ph.tex) { gl.bindTexture(gl.TEXTURE_2D, ph.tex); gl.uniform1f(lit.u.uMode, 1); bindMesh(gl, lit, screen); drawMesh(gl, screen); }
            });
        }
        function inQuad(p, q) {
            var sign = 0;
            for (var i = 0; i < 4; i++) {
                var a = q[i], b = q[(i + 1) % 4], c = (b[0] - a[0]) * (p.y - a[1]) - (b[1] - a[1]) * (p.x - a[0]);
                if (c !== 0) { if (sign && Math.sign(c) !== sign) { return false; } sign = Math.sign(c); }
            }
            return true;
        }
        stage.wake();
    }

    // ------------------------------------------------------------------ drill map: the whole library on a disc, viewed from above
    var MAP_POINT_VS = [
        'attribute vec3 aP; attribute vec3 aC; attribute vec3 aD;',   // aD: sport, drill index, size
        'uniform mat4 uPV, uM; uniform float uT, uPx, uHi, uSel, uHov;',
        'varying vec3 vC; varying float vRing, vA;',
        'void main() {',
        '  float sel = max(step(abs(aD.y - uSel), 0.5), step(abs(aD.y - uHov), 0.5));',
        '  float dim = (uHi < -0.5 || abs(aD.x - uHi) < 0.5) ? 1.0 : 0.25;',
        '  float tw = 0.78 + 0.22 * sin(uT * 1.7 + aD.y * 1.93);',
        '  gl_Position = uPV * uM * vec4(aP, 1.0);',
        '  gl_PointSize = uPx * aD.z * (1.0 + 1.1 * sel) / gl_Position.w;',
        '  vC = aC * dim * tw; vRing = sel; vA = dim;',
        '}'
    ].join('\n');
    var MAP_POINT_FS = [
        'varying vec3 vC; varying float vRing, vA;',
        'void main() { float d = length(gl_PointCoord - 0.5);',
        '  float glow = exp(-d * d * 22.0); float core = smoothstep(0.16, 0.0, d);',
        '  float ring = vRing * smoothstep(0.05, 0.0, abs(d - 0.4));',
        '  vec3 c = vC * glow + vec3(1.0) * (core * 0.7 * vA + ring);',
        '  gl_FragColor = vec4(c, (glow * 0.6 + ring) * 0.6); }'
    ].join('\n');
    var MAP_LINE_VS = [
        'attribute vec3 aP; attribute vec4 aC; attribute vec4 aL;',   // aL: t along the arc (or -1 for a pillar), seed, drill a, drill b
        'uniform mat4 uPV, uM; uniform float uSel, uHi;',
        'varying vec4 vC; varying vec2 vL; varying float vS;',
        'void main() { gl_Position = uPV * uM * vec4(aP, 1.0); vC = aC; vL = aL.xy;',
        '  vS = max(step(abs(aL.z - uSel), 0.5), step(abs(aL.w - uSel), 0.5)) * step(-0.5, aL.x); }'
    ].join('\n');
    var MAP_LINE_FS = [
        'uniform float uT, uHiA; varying vec4 vC; varying vec2 vL; varying float vS;',
        'void main() {',
        '  float a = vC.a;',
        '  if (vL.x > -0.5) { float ph = fract(uT * 0.09 + vL.y); float pulse = exp(-pow((ph - vL.x) * 11.0, 2.0)); a = a * uHiA + pulse * 0.5 * uHiA + vS * 0.55; }',
        '  gl_FragColor = vec4(vC.rgb * a, a * 0.5);',
        '}'
    ].join('\n');
    var MAP_FLOOR_FS = [
        'uniform float uT, uR, uRo; uniform vec3 uCl[17]; varying vec2 vL;',
        'const vec3 BLUE = vec3(0.02, 0.61, 1.0); const vec3 ORANGE = vec3(1.0, 0.43, 0.02);',
        'void main() {',
        '  float r = length(vL); float ang = atan(vL.y, vL.x);',
        '  float rings = exp(-pow((r - uR) * 30.0, 2.0)) * 0.35 + exp(-pow((r - 1.15) * 34.0, 2.0)) * 0.3 + exp(-pow((r - uRo) * 50.0, 2.0)) * step(0.5, fract(ang * 48.0 / 6.28318)) * 0.4;',
        '  float sp = abs(sin((ang + 1.5708) * 8.0)) * r; float spokes = (1.0 - smoothstep(0.0, 0.02, sp)) * smoothstep(1.15, 1.4, r) * (1.0 - smoothstep(uR - 0.7, uR - 0.3, r)) * 0.25;',
        '  vec3 col = vec3(0.02, 0.03, 0.055) * (1.0 - smoothstep(uRo - 0.2, uRo + 0.3, r));',
        '  vec3 tint = mix(BLUE, ORANGE, 0.5 + 0.5 * sin(ang * 2.0 + uT * 0.2));',
        '  col += tint * (rings + spokes);',
        '  float pads = 0.0;',
        '  for (int i = 0; i < 17; i++) { vec2 d = vL - uCl[i].xy; float g = exp(-dot(d, d) * 3.2) * (0.07 + uCl[i].z * 0.3); col += (mod(float(i), 2.0) < 0.5 ? BLUE : ORANGE) * g; pads += g; }',
        '  float a = clamp((1.0 - smoothstep(uRo - 0.2, uRo + 0.3, r)) * 0.55 + rings + spokes + pads, 0.0, 1.0) * (1.0 - smoothstep(uRo + 0.2, uRo + 1.4, r));',
        '  gl_FragColor = vec4(col * (1.0 - smoothstep(uRo + 0.2, uRo + 1.4, r)), a);',
        '}'
    ].join('\n');
    var PHASES = ['Warm-up', 'Main', 'Cool-down'];

    function drillMap() {
        var host = document.getElementById('wlMap');
        if (!host || !window.WebGLRenderingContext) { return; }
        var section = host.closest('section');
        var started = false;
        function go() {
            if (started) { return; } started = true;
            fetch('data/galaxy.json').then(function (r) { return r.json(); }).then(build).catch(function () { section.classList.add('wl-map-flat'); });
        }
        if ('IntersectionObserver' in window) {
            var io = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { io.disconnect(); go(); } }, { rootMargin: '600px' });
            io.observe(host);
        } else { go(); }

        function build(G) {
            var NS = G.sports.length, R = 3.35, RO = 4.55;
            var general = G.sports.findIndex(function (x) { return x.k === 'general'; });
            var ring = G.sports.map(function (x, i) { return i; }).filter(function (i) { return i !== general; });
            var centers = [];
            G.sports.forEach(function (x, i) {
                if (i === general) { centers[i] = [0, 0]; return; }
                var k = ring.indexOf(i), a = k / ring.length * Math.PI * 2 + Math.PI / 2;
                centers[i] = [Math.cos(a) * R, Math.sin(a) * R];
            });
            var colOf = function (i) { return i === general ? [1, 0.82, 0.6] : (ring.indexOf(i) % 2 ? ORANGE : BLUE); };
            // drills: a sunflower spiral inside each sport's patch, pillar height from the drill's minutes
            var count = {}, pts = [];
            G.drills.forEach(function (d, j) {
                var si = d[0], k = count[si] = (count[si] || 0) + 1, c = centers[si];
                var rr = (si === general ? 0.21 : 0.19) * Math.sqrt(k - 0.5), th = k * 2.39996;
                var y = 0.22 + Math.min(25, d[4]) * 0.034;
                pts.push({ x: c[0] + Math.cos(th) * rr, y: y, z: c[1] + Math.sin(th) * rr, s: si, j: j });
            });

            var stage = new Stage(host, {
                className: 'wl-map-gl',
                label: 'A 3D map of all ' + G.drills.length + ' drills in the library, grouped by sport, with arcs between drills that the programs train together. Drag sideways or use the left and right arrow keys to turn it; the up and down arrow keys step through the sports. The same drills are listed by sport below.',
                yaw: -0.35, maxDpr: 2,
                animates: function () { return true; },
                draw: draw,
                onTap: tap,
                onKey: key,
                onFail: function () { section.classList.add('wl-map-flat'); }
            });
            if (stage.failed) { section.classList.add('wl-map-flat'); return; }
            var gl = stage.gl, pointP, lineP, floorP;
            try {
                pointP = program(gl, MAP_POINT_VS, MAP_POINT_FS);
                lineP = program(gl, MAP_LINE_VS, MAP_LINE_FS);
                floorP = program(gl, FLOOR_VS, MAP_FLOOR_FS);
            } catch (e) { stage.fail(); return; }

            // points
            var P = new Float32Array(pts.length * 3), C = new Float32Array(pts.length * 3), D = new Float32Array(pts.length * 3);
            pts.forEach(function (p, i) {
                var c = colOf(p.s), ph = G.drills[p.j][3], k = ph === 1 ? 1 : 0.7, w = ph === 1 ? 0.25 : 0;
                P.set([p.x, p.y, p.z], i * 3);
                C.set([(c[0] + (1 - c[0]) * w) * k, (c[1] + (1 - c[1]) * w) * k, (c[2] + (1 - c[2]) * w) * k], i * 3);
                D.set([p.s, p.j, 0.26 + G.drills[p.j][4] * 0.006], i * 3);
            });
            var pointMesh = mesh(gl, { aP: [3, P], aC: [3, C], aD: [3, D] });

            // lines: a pillar under every drill, then an arc for every program link
            var LP = [], LC = [], LL = [];
            pts.forEach(function (p) {
                var c = colOf(p.s);
                LP.push(p.x, 0, p.z, p.x, p.y, p.z); LC.push(c[0], c[1], c[2], 0.0, c[0], c[1], c[2], 0.55); LL.push(-1, 0, -1, -1, -1, 0, -1, -1);
            });
            var SEG = 22;
            G.links.forEach(function (l, li) {
                var a = pts[l[0]], b = pts[l[1]], dist = Math.hypot(a.x - b.x, a.z - b.z), lift = 0.06 + dist * 0.36, seed = (li * 0.618) % 1;
                var ca = colOf(a.s), cb = colOf(b.s), prev = null;
                for (var k = 0; k <= SEG; k++) {
                    var t = k / SEG, u = 1 - t;
                    var x = a.x * u + b.x * t, z = a.z * u + b.z * t, y = a.y * u + b.y * t + 4 * lift * t * u;
                    var c = [ca[0] * u + cb[0] * t, ca[1] * u + cb[1] * t, ca[2] * u + cb[2] * t];
                    var cur = [x, y, z, c, t];
                    if (prev) {
                        [prev, cur].forEach(function (q) { LP.push(q[0], q[1], q[2]); LC.push(q[3][0], q[3][1], q[3][2], 0.11); LL.push(q[4], seed, l[0], l[1]); });
                    }
                    prev = cur;
                }
            });
            var lineMesh = mesh(gl, { aP: [3, new Float32Array(LP)], aC: [4, new Float32Array(LC)], aL: [4, new Float32Array(LL)] });
            var floorMesh = mesh(gl, { aP: [3, new Float32Array([-6.5, 0, -6.5, 6.5, 0, -6.5, 6.5, 0, 6.5, -6.5, 0, 6.5])] }, new Uint16Array([0, 1, 2, 0, 2, 3]));

            // sport labels over the map
            var labelBox = host.querySelector('.wl-map-labels');
            var labels = G.sports.map(function (x, i) {
                var el = document.createElement('span'); el.className = 'wl-map-label' + (i === general ? ' is-center' : ''); el.textContent = x.name;
                labelBox.appendChild(el); return el;
            });
            var card = document.getElementById('wlMapCard'), live = document.getElementById('wlMapLive');
            var hi = -1, sel = -1, hov = -1, pv = null, lastKey = '';
            var esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

            function showDrill(j) {
                sel = j; hi = -1;
                if (j < 0) { card.hidden = true; return; }
                var d = G.drills[j], sp = G.sports[d[0]];
                card.innerHTML = '<p class="wl-map-meta">' + esc(sp.name) + ' &middot; ' + PHASES[d[3]] + ' &middot; ' + d[4] + ' min</p><p class="wl-map-name">' + esc(d[1]) + '</p>' +
                    '<a class="wl-map-open" href="' + esc(d[2]) + '">Open the drill <span aria-hidden="true">&rarr;</span></a>';
                card.hidden = false;
                live.textContent = d[1] + ', ' + sp.name + ', ' + d[4] + ' minutes.';
            }
            function showSport(i) {
                hi = i; sel = -1;
                if (i < 0) { card.hidden = true; return; }
                var sp = G.sports[i];
                card.innerHTML = '<p class="wl-map-meta">' + sp.n + ' drills</p><p class="wl-map-name">' + esc(sp.name) + '</p>' +
                    '<a class="wl-map-open" href="' + esc(sp.page) + '">See them all <span aria-hidden="true">&rarr;</span></a>';
                card.hidden = false;
                live.textContent = sp.name + ': ' + sp.n + ' drills.';
            }
            function tap(x, y) {
                var j = nearest(x, y, 22);
                if (j >= 0) { showDrill(j); } else { showDrill(-1); }
                stage.wake();
            }
            function key(e) {
                if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                    e.preventDefault();
                    var n = (hi < 0 ? (e.key === 'ArrowDown' ? 0 : NS - 1) : (hi + (e.key === 'ArrowDown' ? 1 : -1) + NS) % NS);
                    showSport(n); stage.wake();
                } else if (e.key === 'Escape') { showSport(-1); stage.wake(); }
                else if (e.key === 'Enter' && !card.hidden) { var a = card.querySelector('a'); if (a) { a.click(); } }
            }
            function nearest(x, y, within) {
                if (!pv) { return -1; }
                var best = -1, bd = within * within, m = trs(0, 0, 0, stage.yaw);
                pts.forEach(function (p, i) {
                    var w = apply(m, [p.x, p.y, p.z]), s = project(pv, w);
                    var sx = (s[0] + 1) / 2 * stage.w, sy = (1 - s[1]) / 2 * stage.h, dd = (sx - x) * (sx - x) + (sy - y) * (sy - y);
                    if (dd < bd) { bd = dd; best = i; }
                });
                return best;
            }
            // the legend highlights its sport on the map
            section.querySelectorAll('[data-map-sport]').forEach(function (a) {
                var i = +a.getAttribute('data-map-sport');
                var on = function () { hi = i; stage.wake(); }, off = function () { if (sel < 0 && card.hidden) { hi = -1; } stage.wake(); };
                a.addEventListener('mouseenter', on); a.addEventListener('focus', on);
                a.addEventListener('mouseleave', off); a.addEventListener('blur', off);
            });

            var hiA = 1;
            function draw(st, t) {
                st.resize();
                gl.viewport(0, 0, st.canvas.width, st.canvas.height);
                var asp = st.w / st.h, fov = 0.62, pitch = 0.86;
                var dist = Math.max(RO * (asp < 1.1 ? 0.9 : 1.06) / Math.tan(fov / 2) / asp, RO * 0.98 / Math.tan(fov / 2));
                var eye = [0, Math.sin(pitch) * dist, Math.cos(pitch) * dist];
                pv = mul(persp(fov, asp, 0.1, 80), lookAt(eye, [0, 0.1, 0.75], [0, 1, 0]));
                var M = trs(0, 0, 0, st.yaw);
                hov = st.pointer ? nearest(st.pointer.x, st.pointer.y, 16) : -1;
                st.canvas.style.cursor = hov >= 0 ? 'pointer' : '';
                var target = sel >= 0 || hi >= 0 ? 0.35 : 1;
                hiA += (target - hiA) * 0.12;
                var tt = reduce ? t * 0.35 : t;

                gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
                gl.enable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
                // floor
                gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
                gl.useProgram(floorP.p); bindMesh(gl, floorP, floorMesh);
                gl.uniformMatrix4fv(floorP.u.uPV, false, pv); gl.uniformMatrix4fv(floorP.u.uM, false, M);
                gl.uniform1f(floorP.u.uT, tt); gl.uniform1f(floorP.u.uR, R); gl.uniform1f(floorP.u.uRo, RO);
                var cl = [];
                centers.forEach(function (c, i) { cl.push(c[0], c[1], (hi === i || (sel >= 0 && pts[sel].s === i)) ? 1 : 0); });
                gl.uniform3fv(floorP.u.uCl, new Float32Array(cl));
                drawMesh(gl, floorMesh);
                // pillars and arcs, then the drills (additive light)
                gl.blendFunc(gl.ONE, gl.ONE);
                gl.useProgram(lineP.p); bindMesh(gl, lineP, lineMesh);
                gl.uniformMatrix4fv(lineP.u.uPV, false, pv); gl.uniformMatrix4fv(lineP.u.uM, false, M);
                gl.uniform1f(lineP.u.uT, tt); gl.uniform1f(lineP.u.uSel, sel >= 0 ? pts[sel].j : -9); gl.uniform1f(lineP.u.uHiA, hiA);
                drawMesh(gl, lineMesh, gl.LINES);
                gl.useProgram(pointP.p); bindMesh(gl, pointP, pointMesh);
                gl.uniformMatrix4fv(pointP.u.uPV, false, pv); gl.uniformMatrix4fv(pointP.u.uM, false, M);
                gl.uniform1f(pointP.u.uT, tt); gl.uniform1f(pointP.u.uPx, 0.5 * st.canvas.height);
                gl.uniform1f(pointP.u.uHi, sel >= 0 ? pts[sel].s : hi); gl.uniform1f(pointP.u.uSel, sel >= 0 ? pts[sel].j : -9); gl.uniform1f(pointP.u.uHov, hov >= 0 ? pts[hov].j : -9);
                drawMesh(gl, pointMesh, gl.POINTS);

                // labels follow the map when it turns or resizes
                var keyNow = st.yaw.toFixed(4) + st.w + 'x' + st.h + hi + (sel >= 0 ? pts[sel].s : -1);
                if (keyNow !== lastKey) {
                    lastKey = keyNow;
                    var focus = sel >= 0 ? pts[sel].s : hi;
                    centers.forEach(function (c, i) {
                        var s = project(pv, apply(M, [c[0], i === general ? 1.25 : 1.05, c[1]]));
                        var lw = labels[i].offsetWidth / 2 + 6, lx = Math.max(lw, Math.min(st.w - lw, (s[0] + 1) / 2 * st.w));
                        labels[i].style.transform = 'translate(' + lx.toFixed(1) + 'px,' + ((1 - s[1]) / 2 * st.h).toFixed(1) + 'px) translate(-50%, -100%)';
                        labels[i].classList.toggle('is-on', focus === i);
                        labels[i].classList.toggle('is-off', focus >= 0 && focus !== i);
                    });
                }
                if (!section.classList.contains('wl-map-live')) { section.classList.add('wl-map-live'); }
            }
            stage.wake();
        }
    }

    window.CogniGL = { Stage: Stage, program: program, mesh: mesh, bindMesh: bindMesh, drawMesh: drawMesh, texture: texture, persp: persp, lookAt: lookAt, mul: mul, trs: trs, project: project, apply: apply };

    function start() {
        try { heroStage(); } catch (e) { /* the plain CSS phones stay */ }
        try { drillMap(); } catch (e) { var m = document.getElementById('library'); if (m) { m.classList.add('wl-map-flat'); } }
    }
    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', start); } else { start(); }
})();
