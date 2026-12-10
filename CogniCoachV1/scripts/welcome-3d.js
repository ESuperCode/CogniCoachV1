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
    var reduce = (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) || document.documentElement.classList.contains('a11y-reduce-motion');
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
        // drawn by the processor instead of a graphics chip: every frame would hold up the page, so keep the plain version
        if (gl && !FORCE) {
            try {
                var dbg = gl.getExtension('WEBGL_debug_renderer_info');
                var rn = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
                if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(rn)) { var lose = gl.getExtension('WEBGL_lose_context'); if (lose) { lose.loseContext(); } gl = null; }
            } catch (e) {}
        }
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
            drag = { x: e.clientX, y: e.clientY, yaw: self.yawT, t: performance.now(), moved: 0, last: self.yawT, v: 0 };
            self.vel = 0; self.touchedAt = performance.now();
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
            // the speed comes from the finger alone (no flick is applied while held), so letting go
            // never sends the scene back the way it came
            self.yawT = drag.yaw + dx * k;
            var v = (self.yawT - drag.last) / Math.max(8, now - drag.t) * 16;
            drag.v = drag.v * 0.5 + v * 0.5; drag.last = self.yawT; drag.t = now;
            self.touchedAt = now;
            self.wake();
        });
        function end(e) {
            if (!drag) { return; }
            if (drag.moved < 4 && self.opts.onTap) { var r = self.canvas.getBoundingClientRect(); self.opts.onTap(e.clientX - r.left, e.clientY - r.top, e); }
            // a flick keeps going a little; a finger that stopped before lifting does not
            self.vel = performance.now() - drag.t < 90 ? Math.max(-0.12, Math.min(0.12, drag.v)) : 0;
            self.touchedAt = performance.now();
            drag = null; self.canvas.classList.remove('is-drag'); self.wake();
        }
        this.canvas.addEventListener('pointerup', end);
        this.canvas.addEventListener('pointercancel', function () { drag = null; self.vel = 0; self.touchedAt = performance.now(); self.canvas.classList.remove('is-drag'); self.wake(); });
        this.dragging = function () { return !!drag; };
        this.canvas.addEventListener('pointerleave', function () { if (!drag) { self.pointer = null; self.wake(); } });
        this.canvas.addEventListener('keydown', function (e) {
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                e.preventDefault(); self.vel = 0;
                self.yawT += (e.key === 'ArrowLeft' ? -1 : 1) * 0.4; self.touchedAt = performance.now(); self.wake();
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
            if (!self.dragging() && Math.abs(self.vel) > 0.0005) { self.yawT += self.vel; self.vel *= 0.92; } else { self.vel = 0; }
            // left alone for 5 seconds after a turn: ease back to the starting view (the shorter way round)
            if (self.touchedAt && !self.dragging() && !self.vel && now - self.touchedAt > 5000) {
                var home = self.opts.yaw || 0, TAU = Math.PI * 2, off = ((self.yawT - home) % TAU + TAU) % TAU;
                if (off > Math.PI) { off -= TAU; }
                self.yaw -= self.yawT - (home + off); self.yawT = home; self.touchedAt = 0;
            }
            self.yaw += (self.yawT - self.yaw) * Math.min(1, dt / 16.7 * 0.14);
            var t = (now - self.t0) / 1000;
            self.opts.draw(self, t, dt);
            self.budget(dt);
            // still and untouched: stop drawing until something changes (unless the scene animates)
            if (!self.opts.animates() && Math.abs(self.yawT - self.yaw) < 0.0005 && !self.vel && !self.touchedAt) { self.running = false; return; }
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
        '  } else if (uMode < 2.5) {',
        '    vec3 tx = texture2D(uTex, vT).rgb;',
        '    col = tx * (0.45 + 0.8 * d1) + vec3(0.8, 0.9, 1.0) * s1 * 0.6 + rim * fr * (0.45 + uGlow);',
        '  } else {',
        // the logo whistle: glossy orange, lighter toward the top left like the logo's gradient
        '    float g = clamp(0.55 - vT.x * 0.22 + vT.y * 0.6, 0.0, 1.0);',
        '    vec3 base = mix(vec3(0.86, 0.3, 0.03), vec3(1.0, 0.74, 0.36), g);',
        '    vec3 R = reflect(-V, N);',
        '    vec3 env = mix(vec3(0.05, 0.07, 0.14), vec3(0.75, 0.88, 1.0), smoothstep(0.1, 0.95, R.y)) + ORANGE * exp(-pow(R.y * 5.0, 2.0)) * 0.5;',
        '    float s3 = pow(max(dot(N, normalize(normalize(vec3(0.2, 0.6, 1.0)) + V)), 0.0), 18.0);',
        '    col = base * (0.34 + 0.78 * d1 + 0.3 * d2) + vec3(1.0, 0.96, 0.88) * (s1 * 1.4 + s3 * 0.22) + vec3(1.0, 0.7, 0.4) * s2 * 0.7 + env * (0.16 + fr * 0.8) + rim * fr * (0.35 + uGlow);',
        '  }',
        '  if (uRefl > 0.5) { a *= 0.5 * (1.0 - smoothstep(0.0, 1.5, -vW.y)); }',
        '  gl_FragColor = vec4(col * a, a);',
        '}'
    ].join('\n');
    var FLOOR_VS = [
        'attribute vec3 aP; uniform mat4 uPV, uM; varying vec2 vL;',
        'void main() { vL = aP.xz; gl_Position = uPV * uM * vec4(aP, 1.0); }'
    ].join('\n');
    // fragment shaders run at mediump: on fp16 phones raw seconds lose their fraction after a few minutes and
    // the motion steps. Hand them each rate's phase already wrapped to one turn instead.
    function floorTime(gl, f, t) {
        var T = Math.PI * 2;
        gl.uniform3f(f.u.uW, (t * 0.3) % T, (t * 0.55) % T, (t * 0.42) % T);
    }
    var FLOOR_FS = [
        'uniform vec3 uW; uniform float uR; uniform vec3 uPh[3]; uniform vec2 uVP; varying vec2 vL;',   // uW: three time phases, wrapped on the CPU (see floorTime)
        'const vec3 BLUE = vec3(0.02, 0.61, 1.0); const vec3 ORANGE = vec3(1.0, 0.43, 0.02);',
        'void main() {',
        '  float r = length(vL); float ang = atan(vL.y, vL.x);',
        '  vec3 ringCol = mix(BLUE, ORANGE, 0.5 + 0.5 * sin(ang + uW.x));',
        '  float ring = exp(-pow((r - uR) * 22.0, 2.0)) * 1.3 + exp(-pow((r - uR) * 5.0, 2.0)) * 0.22;',
        '  float outer = exp(-pow((r - uR - 0.42) * 46.0, 2.0)) * step(0.45, fract(ang * 36.0 / 6.28318)) * 0.55;',
        '  float inner = exp(-pow((r - uR * 0.62) * 40.0, 2.0)) * 0.18;',
        '  vec2 g = abs(fract(vL * 1.4) - 0.5); float grid = (1.0 - smoothstep(0.0, 0.025, min(g.x, g.y))) * (1.0 - smoothstep(1.5, 7.5, r)) * 0.07;',
        '  float disc = 1.0 - smoothstep(uR - 0.04, uR + 0.02, r);',
        '  float h1 = mod(ang - uW.y, 6.28318); float h2 = mod(-ang - uW.z + 2.0, 6.28318);',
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
            floorTime(gl, floor, reduce ? t * 0.3 : t); gl.uniform1f(floor.u.uR, RING); gl.uniform2f(floor.u.uVP, st.canvas.width, st.canvas.height);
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
        if (!host) { return; }
        var section = host.closest('section');
        if (!window.WebGLRenderingContext) { section.classList.add('wl-map-flat'); return; }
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
                    '<a class="wl-map-open" href="' + esc(sp.page) + '">' + (sp.k === 'general' ? 'Open the first drill' : 'See them all') + ' <span aria-hidden="true">&rarr;</span></a>';   // "Any sport" has no public list page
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
                var asp = st.w / st.h, fov = 0.62, pitch = asp < 1.1 ? 1.02 : 0.86;
                var dist = Math.max(RO * (asp < 1.1 ? 0.9 : 1.06) / Math.tan(fov / 2) / asp, RO * 0.98 / Math.tan(fov / 2));
                var eye = [0, Math.sin(pitch) * dist, Math.cos(pitch) * dist];
                pv = mul(persp(fov, asp, 0.1, 80), lookAt(eye, [0, 0.1, asp < 1.1 ? 0.35 : 0.75], [0, 1, 0]));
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
                gl.uniform1f(floorP.u.uT, tt % (10 * Math.PI)); gl.uniform1f(floorP.u.uR, R);   // wrapped to the tint's period (mediump) gl.uniform1f(floorP.u.uRo, RO);
                var cl = [];
                centers.forEach(function (c, i) { cl.push(c[0], c[1], (hi === i || (sel >= 0 && pts[sel].s === i)) ? 1 : 0); });
                gl.uniform3fv(floorP.u.uCl, new Float32Array(cl));
                drawMesh(gl, floorMesh);
                // pillars and arcs, then the drills (additive light)
                gl.blendFunc(gl.ONE, gl.ONE);
                gl.useProgram(lineP.p); bindMesh(gl, lineP, lineMesh);
                gl.uniformMatrix4fv(lineP.u.uPV, false, pv); gl.uniformMatrix4fv(lineP.u.uM, false, M);
                gl.uniform1f(lineP.u.uT, tt % (100 / 9));   // one pulse period gl.uniform1f(lineP.u.uSel, sel >= 0 ? pts[sel].j : -9); gl.uniform1f(lineP.u.uHiA, hiA);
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
                    var focus = sel >= 0 ? pts[sel].s : hi, boxes = [];
                    centers.forEach(function (c, i) {
                        var s = project(pv, apply(M, [c[0], i === general ? 1.25 : 1.05, c[1]]));
                        var hw = labels[i].offsetWidth / 2, lw = hw + 6, lx = Math.max(lw, Math.min(st.w - lw, (s[0] + 1) / 2 * st.w)), ly = (1 - s[1]) / 2 * st.h;
                        labels[i].style.transform = 'translate(' + lx.toFixed(1) + 'px,' + ly.toFixed(1) + 'px) translate(-50%, -100%)';
                        labels[i].classList.toggle('is-on', focus === i);
                        labels[i].classList.toggle('is-off', focus >= 0 && focus !== i);
                        boxes.push({ i: i, x0: lx - hw + 5, x1: lx + hw - 5, y0: ly - labels[i].offsetHeight + 3, y1: ly - 3, rank: i === focus ? -2e6 : i === general ? -1e6 : -(count[i] || 0) * 1e4 - ly });
                    });
                    // a label whose text would cover one already placed is hidden (pill padding may touch): the chosen sport first, then
                    // Any sport, then sports with more drills, then the nearest; the sport list under the map names them all
                    boxes.sort(function (a, b) { return a.rank - b.rank; });
                    var kept = [];
                    boxes.forEach(function (b) {
                        var hit = kept.some(function (k) { return b.x0 < k.x1 && b.x1 > k.x0 && b.y0 < k.y1 && b.y1 > k.y0; });
                        labels[b.i].classList.toggle('is-hid', hit);
                        if (!hit) { kept.push(b); }
                    });
                }
                if (!section.classList.contains('wl-map-live')) { section.classList.add('wl-map-live'); }
            }
            stage.wake();
        }
    }

    // ------------------------------------------------------------------ the shape of a session: steps on an arc
    // The plan shape is the app's own (script.js useDefaultWorkout: 15 min = 3 drills, 30 = 6, 60 = 8, by section),
    // each slot filled with the next library drill of that phase for the sport (data/galaxy.json). Height = effort.
    var SESS_SECTIONS = [
        { name: 'Warm-up', phase: 0, h: 0.5, col: [0.16, 0.66, 1.0] },
        { name: 'Main work', phase: 1, h: 1.6, col: [1.0, 0.5, 0.1] },
        { name: 'Cool-down', phase: 2, h: 0.7, col: [0.3, 0.78, 1.0] },
        { name: 'Recovery', phase: 2, h: 0.36, col: [0.55, 0.86, 0.95] }
    ];
    var SESS_SHAPES = { 15: [0, 1, 1], 30: [0, 1, 1, 1, 2, 3], 60: [0, 0, 1, 1, 1, 1, 2, 3] };
    var BOX_VS = [
        'attribute vec3 aP; attribute vec3 aN; uniform mat4 uPV, uM; uniform mediump vec3 uS;',
        'varying vec3 vW, vN, vL;',
        'void main() { vec4 w = uM * vec4(aP, 1.0); vW = w.xyz; vN = (uM * vec4(aN / uS, 0.0)).xyz; vL = aP; gl_Position = uPV * w; }'
    ].join('\n');
    var BOX_FS = [
        'uniform vec3 uEye, uCol, uS; uniform float uSel, uDim;',
        'varying vec3 vW, vN, vL;',
        'void main() {',
        '  vec3 N = normalize(vN); vec3 V = normalize(uEye - vW);',
        '  vec3 L1 = normalize(vec3(-0.45, 0.9, 0.6)); float d1 = max(dot(N, L1), 0.0);',
        '  float sp = pow(max(dot(N, normalize(L1 + V)), 0.0), 60.0); float fr = pow(1.0 - max(dot(N, V), 0.0), 3.0);',
        '  vec3 e = (0.5 - abs(vL)) * uS;',
        '  vec3 k = 1.0 - smoothstep(0.0, 0.03, e);',
        '  float edge = max(max(k.x * k.y, k.x * k.z), k.y * k.z);',
        '  float top = smoothstep(0.5, 0.9, N.y);',
        '  float up = vL.y + 0.5;',
        '  vec3 body = uCol * (0.1 + 0.32 * up) * (0.55 + 0.6 * d1) + vec3(0.02, 0.03, 0.06);',
        '  vec2 g = abs(fract(vL.xz * vec2(uS.x, uS.z) * 3.0) - 0.5);',
        '  float grid = (1.0 - smoothstep(0.0, 0.04, min(g.x, g.y))) * top * 0.18;',
        '  vec3 cap = mix(uCol * 0.55, vec3(1.0), 0.12) * (0.75 + 0.4 * d1) + uCol * grid;',
        '  vec3 col = mix(body, cap, top) + uCol * fr * 0.55 + vec3(1.0, 0.95, 0.9) * sp * 0.5;',
        '  col += mix(uCol, vec3(1.0), 0.35 + uSel * 0.4) * edge * (0.9 + uSel * 0.8);',
        '  col *= 1.0 - uDim * 0.55;',
        '  gl_FragColor = vec4(col, 1.0);',
        '}'
    ].join('\n');
    var SESS_FLOOR_FS = [
        'uniform float uT, uR, uA0, uA1, uP; varying vec2 vL;',
        'const vec3 BLUE = vec3(0.02, 0.61, 1.0); const vec3 ORANGE = vec3(1.0, 0.43, 0.02);',
        'void main() {',
        '  float r = length(vL); float ang = atan(vL.y, vL.x);',
        '  float inArc = smoothstep(uA0 - 0.06, uA0 + 0.02, ang) * (1.0 - smoothstep(uA1 - 0.02, uA1 + 0.06, ang));',
        '  float f = clamp((ang - uA0) / max(0.001, uA1 - uA0), 0.0, 1.0);',
        '  vec3 tc = mix(BLUE, ORANGE, f);',
        '  float track = exp(-pow((r - uR) * 2.2, 2.0)) * inArc * 0.22;',
        '  float lineI = exp(-pow((r - uR + 0.5) * 30.0, 2.0)) * inArc; float lineO = exp(-pow((r - uR - 0.5) * 30.0, 2.0)) * inArc;',
        '  float pulse = exp(-pow((f - fract(uT * 0.12)) * 14.0, 2.0)) * (lineI + lineO) * uP;',
        '  vec2 g = abs(fract(vL * 1.6) - 0.5); float grid = (1.0 - smoothstep(0.0, 0.03, min(g.x, g.y))) * (1.0 - smoothstep(1.0, 6.0, length(vL + vec2(0.0, uR * 0.6)))) * 0.08;',
        '  vec3 col = tc * (track + (lineI + lineO) * 0.55 + pulse * 1.4) + vec3(0.35, 0.55, 0.9) * grid;',
        '  float a = clamp(track + (lineI + lineO) * 0.5 + pulse + grid, 0.0, 1.0);',
        '  gl_FragColor = vec4(col, a);',
        '}'
    ].join('\n');
    function boxGeometry() {
        var P = [], Nn = [], I = [];
        var faces = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
        [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].forEach(function (n) {
            var ax = n[0] ? 0 : n[1] ? 1 : 2, sg = n[ax], u = (ax + 1) % 3, v = (ax + 2) % 3, base = P.length / 3;
            [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (c) {
                var p = [0, 0, 0]; p[ax] = 0.5 * sg; p[u] = 0.5 * c[0]; p[v] = 0.5 * c[1];
                P.push(p[0], p[1], p[2]); Nn.push(n[0], n[1], n[2]);
            });
            if (sg > 0) { I.push(base, base + 1, base + 2, base, base + 2, base + 3); } else { I.push(base, base + 2, base + 1, base, base + 3, base + 2); }
        });
        void faces;
        return { aP: [3, new Float32Array(P)], aN: [3, new Float32Array(Nn)], idx: new Uint16Array(I) };
    }
    // translate * rotate about Y * scale (column-major)
    function trsS(tx, ty, tz, ry, sx, sy, sz) {
        var c = Math.cos(ry), s = Math.sin(ry);
        return new Float32Array([c * sx, 0, -s * sx, 0, 0, sy, 0, 0, s * sz, 0, c * sz, 0, tx, ty, tz, 1]);
    }

    function sessionStage() {
        var section = document.getElementById('session');
        var host = document.getElementById('wlSess'), list = document.getElementById('wlSessList'), live = document.getElementById('wlSessLive');
        if (!section || !host || !list) { return; }
        var G = null, sport = 'basketball', len = 30, feel = 0, slots = [], sel = -1, hov = -1, lastHov = -1, listHov = -1, changedAt = 0;
        var esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

        function plan() {
            var si = G.sports.findIndex(function (x) { return x.k === sport; });
            var gi = G.sports.findIndex(function (x) { return x.k === 'general'; });
            var used = {};
            return SESS_SHAPES[len].map(function (sec) {
                var S = SESS_SECTIONS[sec], j = -1;
                [si, gi].some(function (pool) {
                    j = G.drills.findIndex(function (d, k) { return d[0] === pool && d[3] === S.phase && !used[k]; });
                    return j >= 0;
                });
                if (j >= 0) { used[j] = true; }
                return { sec: sec, j: j };
            });
        }
        function effort(S) { return Math.max(0.25, S.h * (1 + feel * 0.25)); }
        function render() {
            slots = plan();
            sel = -1; changedAt = performance.now();
            list.innerHTML = slots.map(function (s, i) {
                var S = SESS_SECTIONS[s.sec], d = s.j >= 0 ? G.drills[s.j] : null;
                return '<li style="--h:' + effort(S).toFixed(2) + '" data-sec="' + s.sec + '"><a href="' + esc(d ? d[2] : '#') + '" data-step="' + i + '">' +
                    '<span class="wl-sess-n">' + (i + 1) + '</span><span class="wl-sess-sec">' + S.name + '</span>' +
                    '<span class="wl-sess-name">' + esc(d ? d[1] : S.name) + '</span></a></li>';
            }).join('');
            var name = G.sports.find(function (x) { return x.k === sport; }).name;
            live.textContent = name + ', ' + len + ' minutes, ' + (feel < 0 ? 'low energy' : feel > 0 ? 'fired up' : 'normal') + ': ' + slots.length + ' drills.';
            list.querySelectorAll('a[data-step]').forEach(function (a) {
                var i = +a.getAttribute('data-step');
                var on = function () { listHov = i; if (stage) { stage.wake(); } }, off = function () { listHov = -1; if (stage) { stage.wake(); } };
                a.addEventListener('mouseenter', on); a.addEventListener('focus', on);
                a.addEventListener('mouseleave', off); a.addEventListener('blur', off);
            });
            if (stage) { buildTags(); stage.wake(); }
        }
        function pick(group, attr, fn) {
            var g = document.getElementById(group);
            g.addEventListener('click', function (e) {
                var b = e.target.closest('button[' + attr + ']');
                if (!b || b.getAttribute('aria-pressed') === 'true') { return; }
                g.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
                fn(b.getAttribute(attr)); render();
            });
        }

        var stage = null, gl, boxP, floorP, boxMesh, floorMesh, tags = [], pv = null, lastKey = '', placed = [];
        function buildTags() {
            var box = host.querySelector('.wl-sess-tags');
            box.innerHTML = '';
            tags = slots.map(function (s, i) {
                var el = document.createElement('span'); el.className = 'wl-sess-tag'; el.setAttribute('data-sec', s.sec);
                el.innerHTML = '<b>' + (i + 1) + '</b><span>' + esc(s.j >= 0 ? G.drills[s.j][1] : SESS_SECTIONS[s.sec].name) + '</span>';
                box.appendChild(el); return el;
            });
            lastKey = '';
        }
        // an amphitheatre: the session runs left to right round the back of a ring, so the tall main work stands
        // behind and the short warm-up and cool-down steps in front never hide it
        var OFF = 2.2;
        function layout() {
            var n = slots.length, R = 3.4, step = Math.min(0.5, 2.5 / n), span = step * n;
            var a0 = -Math.PI / 2 - span / 2;
            placed = slots.map(function (s, i) {
                var a = a0 + step * (i + 0.5), S = SESS_SECTIONS[s.sec];
                return { x: Math.cos(a) * R, z: Math.sin(a) * R + OFF, a: a, len: R * step - 0.26, h: effort(S), col: S.col };
            });
            return { R: R, a0: a0, a1: a0 + span };
        }
        function nearest(x, y) {
            if (!pv) { return -1; }
            var best = -1, bd = 60 * 60, m = trsS(0, 0, 0, stage.yaw, 1, 1, 1);
            placed.forEach(function (p, i) {
                var sc = project(pv, apply(m, [p.x, p.h * 0.6, p.z]));
                var sx = (sc[0] + 1) / 2 * stage.w, sy = (1 - sc[1]) / 2 * stage.h, dd = (sx - x) * (sx - x) + (sy - y) * (sy - y);
                if (dd < bd) { bd = dd; best = i; }
            });
            return best;
        }
        function choose(i) {
            sel = i;
            if (i >= 0) {
                var s = slots[i], d = s.j >= 0 ? G.drills[s.j] : null;
                live.textContent = 'Step ' + (i + 1) + ' of ' + slots.length + ', ' + SESS_SECTIONS[s.sec].name + ': ' + (d ? d[1] : '') + '. Press Enter to open it.';
            }
            list.querySelectorAll('li').forEach(function (li, k) { li.classList.toggle('is-on', k === i); });
            stage.wake();
        }

        function draw(st, t) {
            st.resize();
            gl.viewport(0, 0, st.canvas.width, st.canvas.height);
            var L = layout();
            var asp = st.w / st.h, fov = 0.6, pitch = 0.74, half = asp < 1.2 ? 4.6 : asp < 1.8 ? 4.3 : 3.6;
            var dist = Math.max(half / Math.tan(fov / 2) / asp, 2.9 / Math.tan(fov / 2));
            var eye = [0, Math.sin(pitch) * dist, Math.cos(pitch) * dist];
            pv = mul(persp(fov, asp, 0.1, 80), lookAt(eye, asp < 1.2 ? [0, 0.6, -1.75] : [0, 0.55, -0.45], [0, 1, 0]));
            var M = trsS(0, 0, 0, st.yaw, 1, 1, 1);
            var eyeW = apply(trsS(0, 0, 0, -st.yaw, 1, 1, 1), eye);
            hov = st.pointer ? nearest(st.pointer.x, st.pointer.y) : -1;
            st.canvas.style.cursor = st.pointer && hov >= 0 ? 'pointer' : '';
            var focus = sel >= 0 ? sel : hov >= 0 ? hov : listHov;
            if (hov !== lastHov) { lastHov = hov; list.querySelectorAll('li').forEach(function (li, k) { li.classList.toggle('is-hov', k === hov); }); }
            var age = (performance.now() - changedAt) / 1000;

            gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
            gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
            gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
            gl.useProgram(floorP.p); bindMesh(gl, floorP, floorMesh);
            gl.uniformMatrix4fv(floorP.u.uPV, false, pv);
            gl.uniformMatrix4fv(floorP.u.uM, false, mul(M, trsS(0, 0, OFF, 0, 1, 1, 1)));
            gl.uniform1f(floorP.u.uT, t % (100 / 12));   // one pulse period: keeps mediump time exact on a long visit
            gl.uniform1f(floorP.u.uR, L.R); gl.uniform1f(floorP.u.uA0, L.a0); gl.uniform1f(floorP.u.uA1, L.a1); gl.uniform1f(floorP.u.uP, reduce ? 0 : 1);
            drawMesh(gl, floorMesh);

            gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND);
            gl.useProgram(boxP.p); bindMesh(gl, boxP, boxMesh);
            gl.uniformMatrix4fv(boxP.u.uPV, false, pv); gl.uniform3fv(boxP.u.uEye, eye);
            var rising = false;
            placed.forEach(function (p, i) {
                // one orchestrated moment: the steps rise in order whenever the plan changes
                var k = reduce ? 1 : Math.max(0, Math.min(1, (age - i * 0.07) / 0.5));
                if (k < 1) { rising = true; }
                var e = 1 - Math.pow(1 - k, 3), lift = i === focus ? 0.12 : 0;
                var h = Math.max(0.02, p.h * e);
                var dep = 0.7;
                gl.uniform3f(boxP.u.uS, p.len, h, dep);
                gl.uniformMatrix4fv(boxP.u.uM, false, mul(M, trsS(p.x, h / 2 + lift, p.z, Math.PI / 2 - p.a, p.len, h, dep)));
                gl.uniform3fv(boxP.u.uCol, p.col);
                gl.uniform1f(boxP.u.uSel, i === focus ? 1 : 0);
                gl.uniform1f(boxP.u.uDim, focus >= 0 && i !== focus ? 1 : 0);
                drawMesh(gl, boxMesh);
            });
            p0 = rising;
            void eyeW;

            // tags: the step number over each block; the focused one also names its drill
            var keyNow = st.yaw.toFixed(4) + st.w + 'x' + st.h + focus + (rising ? age.toFixed(2) : '');
            if (keyNow !== lastKey) {
                lastKey = keyNow;
                placed.forEach(function (p, i) {
                    var k = reduce ? 1 : Math.max(0, Math.min(1, (age - i * 0.07) / 0.5));
                    var sc = project(pv, apply(M, [p.x, p.h * k + (i === focus ? 0.12 : 0) + 0.08, p.z]));
                    var tg = tags[i]; if (!tg) { return; }
                    tg.classList.toggle('is-on', i === focus);
                    tg.classList.toggle('is-off', focus >= 0 && i !== focus);
                    var hw = tg.offsetWidth / 2 + 6, x = Math.max(hw, Math.min(st.w - hw, (sc[0] + 1) / 2 * st.w));
                    tg.style.transform = 'translate(' + x.toFixed(1) + 'px,' + ((1 - sc[1]) / 2 * st.h).toFixed(1) + 'px) translate(-50%, -100%)';
                    tg.style.opacity = k < 0.6 ? '0' : '';
                });
            }
            if (!section.classList.contains('wl-sess-live')) { section.classList.add('wl-sess-live'); }
        }
        var p0 = false;

        function mountStage() {
            if (!window.WebGLRenderingContext) { return; }
            section.classList.add('wl-sess-3d');   // the stage needs its size before the first frame
            stage = new Stage(host, {
                className: 'wl-map-gl wl-sess-gl',
                label: 'The session as 3D steps on a curved track, in order from left to right; taller steps are harder work. Drag sideways or use the left and right arrow keys to turn it; the up and down arrow keys step through the drills, and Enter opens the chosen drill. The same drills are listed below.',
                yaw: 0, maxDpr: 2,
                animates: function () { return p0 || !reduce; },
                draw: draw,
                onTap: function (x, y) { var i = nearest(x, y); if (i >= 0 && i === sel) { var a = list.querySelector('a[data-step="' + i + '"]'); if (a) { a.click(); return; } } choose(i); },
                onKey: function (e) {
                    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                        e.preventDefault();
                        var n = slots.length;
                        choose(sel < 0 ? (e.key === 'ArrowDown' ? 0 : n - 1) : (sel + (e.key === 'ArrowDown' ? 1 : -1) + n) % n);
                    } else if (e.key === 'Escape') { choose(-1); }
                    else if (e.key === 'Enter' && sel >= 0) { var a = list.querySelector('a[data-step="' + sel + '"]'); if (a) { a.click(); } }
                },
                onFail: function () { section.classList.remove('wl-sess-live', 'wl-sess-3d'); stage = null; }
            });
            if (stage.failed) { if (FORCE) { console.error('sess stage failed'); } section.classList.remove('wl-sess-3d'); stage = null; return; }
            gl = stage.gl;
            try { boxP = program(gl, BOX_VS, BOX_FS); floorP = program(gl, FLOOR_VS, SESS_FLOOR_FS); } catch (e) { if (FORCE) { console.error(e); } stage.fail(); stage = null; return; }
            var bg = boxGeometry();
            boxMesh = mesh(gl, { aP: bg.aP, aN: bg.aN }, bg.idx);
            floorMesh = mesh(gl, { aP: [3, new Float32Array([-7, 0, -7, 7, 0, -7, 7, 0, 7, -7, 0, 7])] }, new Uint16Array([0, 1, 2, 0, 2, 3]));
            buildTags();
            stage.wake();
        }

        function go(data) {
            G = data;
            pick('wlSessSport', 'data-sport', function (v) { sport = v; });
            pick('wlSessLen', 'data-len', function (v) { len = +v; });
            // the app's readiness check-in (scripts/coach-adapt.js) moves every drill's intensity by one level
            var NOTE = { '-1': 'Low energy: easier drills today. Recovery still counts.', '0': 'Standard intensity.', '1': 'Fired up: harder drills today.' };
            pick('wlSessFeel', 'data-feel', function (v) { feel = +v; var n = document.getElementById('wlSessNote'); if (n) { n.textContent = NOTE[v]; } });
            render();
            section.classList.add('wl-sess-ready');
            try { mountStage(); } catch (e) { stage = null; section.classList.remove('wl-sess-3d'); if (FORCE) { console.error(e); } }
        }
        var started = false;
        function start() { if (started) { return; } started = true; fetch('data/galaxy.json').then(function (r) { return r.json(); }).then(go).catch(function () {}); }
        if ('IntersectionObserver' in window) {
            var io = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { io.disconnect(); start(); } }, { rootMargin: '600px' });
            io.observe(section);
        } else { start(); }
    }

    // ------------------------------------------------------------------ the free programs as a ring of buildings
    // data/programs.json: one building per program, one floor per week, one block per session that week.
    // Blue buildings suit any sport, orange ones are for one sport. Nothing here is made up.
    function programStage() {
        var section = document.getElementById('programs');
        var host = document.getElementById('wlProg'), list = section && section.querySelector('.wl-prog-list'), live = document.getElementById('wlProgLive');
        if (!section || !host || !list || !window.WebGLRenderingContext) { return; }
        var P = [], placed = [], sel = -1, hov = -1, lastHov = -1, listHov = -1, bornAt = 0, rising = false, pv = null, lastKey = '';
        var stage = null, gl, boxP, floorP, boxMesh, floorMesh, tag = null;
        var BLUE = [0.05, 0.6, 1.0], ORANGE = [1.0, 0.45, 0.06];
        var R = 3.3, FOOT = 0.56, FLOOR = 0.17;

        function layout() {
            // any-sport programs first, so the ring reads as two arcs of colour
            var order = P.map(function (p, i) { return i; }).sort(function (a, b) { return (P[a].sport ? 1 : 0) - (P[b].sport ? 1 : 0) || a - b; });
            var n = order.length;
            placed = [];
            order.forEach(function (i, k) {
                var a = -Math.PI / 2 + (k + 0.5) / n * Math.PI * 2, p = P[i];
                placed[i] = { x: Math.cos(a) * R, z: Math.sin(a) * R, a: a, weeks: p.weeks, per: p.perWeek, col: p.sport ? ORANGE : BLUE, order: k };
            });
        }
        function nearest(x, y) {
            if (!pv) { return -1; }
            var best = -1, bd = 44 * 44, m = trsS(0, 0, 0, stage.yaw, 1, 1, 1);
            placed.forEach(function (p, i) {
                var sc = project(pv, apply(m, [p.x, p.weeks * FLOOR * 0.6, p.z]));
                var sx = (sc[0] + 1) / 2 * stage.w, sy = (1 - sc[1]) / 2 * stage.h, dd = (sx - x) * (sx - x) + (sy - y) * (sy - y);
                if (dd < bd) { bd = dd; best = i; }
            });
            return best;
        }
        function say(i) {
            var p = P[i];
            return p.name + ': ' + p.weeks + ' weeks, ' + p.perWeek + ' sessions a week, ' + (p.weeks * p.perWeek) + ' sessions' + (p.sport ? ' for ' + p.sport : ' for any sport');
        }
        function choose(i) {
            sel = i;
            if (i >= 0) { live.textContent = say(i) + '. Press Enter to open it.'; }
            list.querySelectorAll('a[data-prog]').forEach(function (a) { a.classList.toggle('is-on', +a.getAttribute('data-prog') === i); });
            stage.wake();
        }
        function step(dir) {
            var n = P.length, cur = sel < 0 ? -1 : placed[sel].order, k = cur < 0 ? (dir > 0 ? 0 : n - 1) : (cur + dir + n) % n;
            choose(placed.findIndex(function (p) { return p.order === k; }));
        }

        function draw(st, t) {
            st.resize();
            gl.viewport(0, 0, st.canvas.width, st.canvas.height);
            var asp = st.w / st.h, fov = 0.6, pitch = 0.9, half = asp < 1.2 ? 4.2 : 4.6;
            var dist = Math.max(half / Math.tan(fov / 2) / asp, (asp < 1.2 ? 2.6 : 4.0) / Math.tan(fov / 2));
            var eye = [0, Math.sin(pitch) * dist, Math.cos(pitch) * dist];
            pv = mul(persp(fov, asp, 0.1, 80), lookAt(eye, [0, 0.2, 0.25], [0, 1, 0]));
            var M = trsS(0, 0, 0, st.yaw, 1, 1, 1);
            hov = st.pointer ? nearest(st.pointer.x, st.pointer.y) : -1;
            st.canvas.style.cursor = st.pointer && hov >= 0 ? 'pointer' : '';
            var focus = sel >= 0 ? sel : hov >= 0 ? hov : listHov;
            var age = (performance.now() - bornAt) / 1000;

            gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
            // the floor: the same arc track as the session stage, here a full ring
            gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
            gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
            gl.useProgram(floorP.p); bindMesh(gl, floorP, floorMesh);
            gl.uniformMatrix4fv(floorP.u.uPV, false, pv);
            gl.uniformMatrix4fv(floorP.u.uM, false, mul(M, trsS(0, 0, 0, -Math.PI / 2, 1, 1, 1)));   // the blue end of the track starts under the first (blue) building
            gl.uniform1f(floorP.u.uT, t); gl.uniform1f(floorP.u.uR, R); gl.uniform1f(floorP.u.uA0, -Math.PI - 0.1); gl.uniform1f(floorP.u.uA1, Math.PI + 0.1); gl.uniform1f(floorP.u.uP, 0);
            drawMesh(gl, floorMesh);

            gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND);
            gl.useProgram(boxP.p); bindMesh(gl, boxP, boxMesh);
            gl.uniformMatrix4fv(boxP.u.uPV, false, pv); gl.uniform3fv(boxP.u.uEye, eye);
            rising = false;
            placed.forEach(function (p, i) {
                // one moment: the buildings go up floor by floor, round the ring, when the section first shows
                var k = reduce ? 1 : Math.max(0, Math.min(1, (age - p.order * 0.045) / 0.9));
                if (k < 1) { rising = true; }
                var floors = k * p.weeks, on = i === focus, lift = on ? 0.1 : 0;
                var bw = (FOOT - 0.05 * (p.per - 1)) / p.per;
                gl.uniform3fv(boxP.u.uCol, p.col);
                gl.uniform1f(boxP.u.uSel, on ? 1 : 0);
                gl.uniform1f(boxP.u.uDim, focus >= 0 && !on ? 1 : 0);
                for (var w = 0; w < Math.ceil(floors); w++) {
                    var fh = (FLOOR - 0.035) * Math.min(1, floors - w);
                    for (var s = 0; s < p.per; s++) {
                        // blocks sit side by side across the face that looks out from the ring's centre
                        var off = -FOOT / 2 + bw / 2 + s * (bw + 0.05);
                        var tx = p.x + Math.cos(p.a + Math.PI / 2) * off, tz = p.z + Math.sin(p.a + Math.PI / 2) * off;
                        gl.uniform3f(boxP.u.uS, bw, fh, FOOT);
                        gl.uniformMatrix4fv(boxP.u.uM, false, mul(M, trsS(tx, w * FLOOR + fh / 2 + lift, tz, Math.PI / 2 - p.a, bw, fh, FOOT)));
                        drawMesh(gl, boxMesh);
                    }
                }
            });

            var keyNow = st.yaw.toFixed(4) + st.w + 'x' + st.h + focus + '/' + sel + (rising ? age.toFixed(2) : '');
            if (keyNow !== lastKey) {
                lastKey = keyNow;
                if (hov !== lastHov) { lastHov = hov; list.querySelectorAll('a[data-prog]').forEach(function (a) { a.classList.toggle('is-hov', +a.getAttribute('data-prog') === hov); }); }
                // the label sits in the empty middle of the ring, so it never hides a building
                var c = project(pv, [0, 0.05, 0]);
                if (focus >= 0) {
                    var d = P[focus];
                    tag.innerHTML = '<b>' + esc(d.name.replace(/ Program$/, '')) + '</b><span>' + d.weeks + ' weeks &times; ' + d.perWeek + ' a week</span><span>' + (d.sport ? esc(d.sport) : 'Any sport') + '</span>' + (focus === sel ? '<i>Tap again to open</i>' : '');
                    tag.setAttribute('data-any', d.sport ? '0' : '1');
                    tag.classList.add('is-on');
                } else {
                    tag.innerHTML = '<b>' + P.length + ' programs</b><span>' + P.reduce(function (n, x) { return n + x.weeks * x.perWeek; }, 0) + ' sessions in all</span>';
                    tag.removeAttribute('data-any');
                    tag.classList.remove('is-on');
                }
                tag.style.maxWidth = Math.max(140, st.w * 0.54) + 'px';
                tag.style.transform = 'translate(' + ((c[0] + 1) / 2 * st.w).toFixed(1) + 'px,' + ((1 - c[1]) / 2 * st.h).toFixed(1) + 'px) translate(-50%, -50%)';
            }
            if (!section.classList.contains('wl-prog-live')) { section.classList.add('wl-prog-live'); }
        }
        var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

        function go(data) {
            P = data.programs || [];
            if (!P.length) { return; }
            layout();
            section.classList.add('wl-prog-3d');   // the stage needs its size before the first frame
            stage = new Stage(host, {
                className: 'wl-map-gl wl-prog-gl',
                label: 'The ' + P.length + ' free programs as a ring of buildings: each building is one program, with a floor for every week and a block for every session that week. Blue ones suit any sport, orange ones are for one sport. Drag sideways or use the left and right arrow keys to turn it; the up and down arrow keys step through the programs, and Enter opens the chosen one. The same programs are listed below.',
                yaw: 0, maxDpr: 2,
                animates: function () { return rising; },
                draw: draw,
                onTap: function (x, y) { var i = nearest(x, y); if (i >= 0 && i === sel) { location.href = P[i].page; return; } choose(i); },
                onKey: function (e) {
                    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); step(e.key === 'ArrowDown' ? 1 : -1); }
                    else if (e.key === 'Escape') { choose(-1); }
                    else if (e.key === 'Enter' && sel >= 0) { location.href = P[sel].page; }
                },
                onFail: function () { section.classList.remove('wl-prog-live', 'wl-prog-3d'); stage = null; }
            });
            if (stage.failed) { if (FORCE) { console.error('prog stage failed'); } section.classList.remove('wl-prog-3d'); stage = null; return; }
            gl = stage.gl;
            try { boxP = program(gl, BOX_VS, BOX_FS); floorP = program(gl, FLOOR_VS, SESS_FLOOR_FS); } catch (e) { if (FORCE) { console.error(e); } stage.fail(); stage = null; return; }
            var bg = boxGeometry();
            boxMesh = mesh(gl, { aP: bg.aP, aN: bg.aN }, bg.idx);
            floorMesh = mesh(gl, { aP: [3, new Float32Array([-7, 0, -7, 7, 0, -7, 7, 0, 7, -7, 0, 7])] }, new Uint16Array([0, 1, 2, 0, 2, 3]));
            tag = document.createElement('span'); tag.className = 'wl-prog-tag';
            host.querySelector('.wl-sess-tags').appendChild(tag);
            list.querySelectorAll('a[data-prog]').forEach(function (a) {
                var i = +a.getAttribute('data-prog');
                var on = function () { listHov = i; if (stage) { stage.wake(); } }, off = function () { listHov = -1; if (stage) { stage.wake(); } };
                a.addEventListener('mouseenter', on); a.addEventListener('focus', on);
                a.addEventListener('mouseleave', off); a.addEventListener('blur', off);
            });
            bornAt = performance.now(); rising = !reduce;
            stage.wake();
        }
        var started = false;
        function start() { if (started) { return; } started = true; fetch('data/programs.json').then(function (r) { return r.json(); }).then(function (d) { try { go(d); } catch (e) { if (FORCE) { console.error(e); } section.classList.remove('wl-prog-3d'); } }).catch(function () {}); }
        if ('IntersectionObserver' in window) {
            // start when it is close, so the buildings are still rising as it scrolls in
            var io = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { io.disconnect(); start(); } }, { rootMargin: '80px' });
            io.observe(section);
        } else { start(); }
    }

    // ------------------------------------------------------------------ the logo: the whistle from scripts/brand3d.js as a solid
    // 2D helpers for the outline (SVG units from brand3d.js: chamber circle at (38,56) r24, mouthpiece 38..106 x 32..52,
    // the slot cut into its top at x 70..84, the lanyard ring at (16,40) r6)
    function arcPts(cx, cy, r, a0, a1, n) {
        var o = [];
        for (var i = 0; i <= n; i++) { var a = a0 + (a1 - a0) * i / n; o.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
        return o;
    }
    function smoothstep(a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
    function area2(p) { var a = 0; for (var i = 0; i < p.length; i++) { var q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a / 2; }
    function cross2(o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }
    function segHit(a, b, c, d) {
        var d1 = cross2(c, d, a), d2 = cross2(c, d, b), d3_ = cross2(a, b, c), d4 = cross2(a, b, d);
        return ((d1 > 0) !== (d2 > 0)) && ((d3_ > 0) !== (d4 > 0)) && Math.abs(d1) > 1e-9 && Math.abs(d2) > 1e-9;
    }
    // ear clipping of an outer ring (counter-clockwise) with one hole (clockwise), joined by a bridge; returns index triples
    function triangulate(outer, hole) {
        var pts = outer.concat(hole), no = outer.length, hi = 0, i;
        for (i = 1; i < hole.length; i++) { if (hole[i][0] > hole[hi][0]) { hi = i; } }
        var H = hole[hi], best = -1, bd = 1e9;
        var edges = [];
        for (i = 0; i < no; i++) { edges.push([outer[i], outer[(i + 1) % no]]); }
        for (i = 0; i < hole.length; i++) { edges.push([hole[i], hole[(i + 1) % hole.length]]); }
        for (i = 0; i < no; i++) {
            var P = outer[i], d = Math.hypot(P[0] - H[0], P[1] - H[1]);
            if (P[0] <= H[0] || d >= bd) { continue; }
            if (edges.some(function (e) { return e[0] !== P && e[1] !== P && e[0] !== H && e[1] !== H && segHit(H, P, e[0], e[1]); })) { continue; }
            bd = d; best = i;
        }
        var ring = [];
        for (i = 0; i <= best; i++) { ring.push(i); }
        for (i = 0; i <= hole.length; i++) { ring.push(no + (hi + i) % hole.length); }
        for (i = best; i < no; i++) { ring.push(i); }
        var tris = [], guard = 0;
        while (ring.length > 3 && guard++ < 20000) {
            var n = ring.length, clipped = false;
            for (var k = 0; k < n; k++) {
                var ia = ring[(k + n - 1) % n], ib = ring[k], ic = ring[(k + 1) % n], A = pts[ia], B = pts[ib], C = pts[ic];
                if (cross2(A, B, C) <= 1e-9) { continue; }
                var inside = false;
                for (var j = 0; j < n && !inside; j++) {
                    var p = pts[ring[j]];
                    if ((p[0] === A[0] && p[1] === A[1]) || (p[0] === B[0] && p[1] === B[1]) || (p[0] === C[0] && p[1] === C[1])) { continue; }
                    inside = cross2(A, B, p) >= 0 && cross2(B, C, p) >= 0 && cross2(C, A, p) >= 0;
                }
                if (inside) { continue; }
                tris.push(ia, ib, ic); ring.splice(k, 1); clipped = true; break;
            }
            if (!clipped) { tris.push(ring[n - 1], ring[0], ring[1]); ring.splice(0, 1); }
        }
        if (ring.length === 3) { tris.push(ring[0], ring[1], ring[2]); }
        return { pts: pts, tris: tris };
    }
    function whistleGeometry(S, HD, B) {
        var cx = 58, cy = 56;
        function W(p) { return [(p[0] - cx) * S, (cy - p[1]) * S]; }
        var o = [[38, 32], [70, 32], [70, 39], [84, 39], [84, 32], [100, 32]];
        o = o.concat(arcPts(100, 38, 6, -Math.PI / 2, 0, 6).slice(1), arcPts(100, 46, 6, 0, Math.PI / 2, 6));
        var a0 = Math.atan2(-4, Math.sqrt(24 * 24 - 16));
        o = o.concat(arcPts(38, 56, 24, a0, Math.PI * 1.5, 64).slice(0, -1));
        var outer = o.map(W), hole = arcPts(38, 56, 9.5, 0, Math.PI * 2, 36).slice(0, -1).map(W);
        if (area2(outer) < 0) { outer.reverse(); }
        if (area2(hole) > 0) { hole.reverse(); }
        var P = [], Nn = [], T = [], I = [];
        function vtx(x, y, z, nx, ny, nz) { P.push(x, y, z); Nn.push(nx, ny, nz); T.push(x, y); return P.length / 3 - 1; }
        // each loop: edge normals point out of the solid; corners sharper than ~30 degrees keep their own normals
        function loopInfo(L) {
            var n = L.length, en = [], info = [];
            for (var i = 0; i < n; i++) { var a = L[i], b = L[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; en.push([dy / l, -dx / l]); }
            for (i = 0; i < n; i++) {
                var n1 = en[(i + n - 1) % n], n2 = en[i], dt = n1[0] * n2[0] + n1[1] * n2[1];
                var m = [(n1[0] + n2[0]) / (1 + dt), (n1[1] + n2[1]) / (1 + dt)];
                var sm = Math.hypot(n1[0] + n2[0], n1[1] + n2[1]) || 1;
                info.push({ p: L[i], miter: m, smooth: dt > 0.86 ? [(n1[0] + n2[0]) / sm, (n1[1] + n2[1]) / sm] : null });
            }
            return { en: en, info: info };
        }
        // the profile from the front face round the edge to the back face (a rounded bevel of radius B)
        var prof = [], steps = 4, k;
        for (k = 0; k <= steps; k++) { var th = k / steps * Math.PI / 2; prof.push([B * (1 - Math.sin(th)), HD - B * (1 - Math.cos(th)), Math.sin(th), Math.cos(th)]); }
        for (k = steps; k >= 0; k--) { var th2 = k / steps * Math.PI / 2; prof.push([B * (1 - Math.sin(th2)), -HD + B * (1 - Math.cos(th2)), Math.sin(th2), -Math.cos(th2)]); }
        function band(L) {
            var li = loopInfo(L), n = L.length;
            for (var i = 0; i < n; i++) {
                var A = li.info[i], Bq = li.info[(i + 1) % n], e = li.en[i];
                var na = A.smooth || e, nb = Bq.smooth || e;
                for (var s = 0; s < prof.length - 1; s++) {
                    var p0 = prof[s], p1 = prof[s + 1], base = P.length / 3;
                    [[A, na, p0], [Bq, nb, p0], [Bq, nb, p1], [A, na, p1]].forEach(function (v) {
                        var q = v[0], nn = n3([v[1][0] * v[2][2], v[1][1] * v[2][2], v[2][3]]);
                        vtx(q.p[0] - q.miter[0] * v[2][0], q.p[1] - q.miter[1] * v[2][0], v[2][1], nn[0], nn[1], nn[2]);
                    });
                    I.push(base, base + 1, base + 2, base, base + 2, base + 3);
                }
            }
            return li;
        }
        var lo = band(outer), lh = band(hole);
        // flat faces, inset by the bevel
        var inO = lo.info.map(function (q) { return [q.p[0] - q.miter[0] * B, q.p[1] - q.miter[1] * B]; });
        var inH = lh.info.map(function (q) { return [q.p[0] - q.miter[0] * B, q.p[1] - q.miter[1] * B]; });
        var tr = triangulate(inO, inH);
        [1, -1].forEach(function (side) {
            var base = P.length / 3;
            tr.pts.forEach(function (p) { vtx(p[0], p[1], HD * side, 0, 0, side); });
            for (var t = 0; t < tr.tris.length; t += 3) { I.push(base + tr.tris[t], base + tr.tris[t + 1], base + tr.tris[t + 2]); }
        });
        // the lanyard ring: a torus
        var rc = W([16, 40]), R1 = 6 * S, R2 = Math.min(1.9 * S, HD * 0.8), SU = 40, SV = 12;
        var tb = P.length / 3;
        for (var u = 0; u <= SU; u++) {
            var au = u / SU * Math.PI * 2, cu = Math.cos(au), su = Math.sin(au);
            for (var v = 0; v <= SV; v++) {
                var av = v / SV * Math.PI * 2, cv = Math.cos(av), sv = Math.sin(av);
                vtx(rc[0] + (R1 + R2 * cv) * cu, rc[1] + (R1 + R2 * cv) * su, R2 * sv, cv * cu, cv * su, sv);
            }
        }
        for (u = 0; u < SU; u++) {
            for (v = 0; v < SV; v++) { var a = tb + u * (SV + 1) + v, b = a + SV + 1; I.push(a, b, b + 1, a, b + 1, a + 1); }
        }
        return { P: new Float32Array(P), N: new Float32Array(Nn), T: new Float32Array(T), I: new Uint16Array(I) };
    }

    // the circuit board behind the whistle, like the logo: traces fan up and out, each ends in a node
    function boardTraces() {
        var out = [], i;
        for (i = -10; i <= 10; i++) {
            var a = Math.abs(i), dir = i < 0 ? -1 : 1, sx = 512 + i * 17, sy = 330;
            var y1 = 300 - a * 8, dx = i === 0 ? 0 : dir * Math.min(26 + a * 19, y1 - 84), y2 = y1 - Math.abs(dx);
            var pts = [[sx, sy], [sx, y1], [sx + dx, y2]];
            if (a < 5) { pts.push([sx + dx, Math.max(64, y2 - 70 - (a % 2) * 46)]); }
            else { var run = 60 + (a % 3) * 55; pts.push([sx + dx + dir * run, y2]); if (a % 2 && y2 > 80) { pts.push([sx + dx + dir * (run + 26), y2 - 26]); } }
            out.push(pts);
        }
        // side rows low down, running out from behind the chamber and the mouthpiece
        for (i = 0; i < 5; i++) {
            var y = 250 + i * 34, l = 300 - i * 30;
            out.push([[400, y + 30], [370, y], [370 - l * 0.45, y], [370 - l * 0.45 - 22, y - 22], [370 - l, y - 22]]);
            out.push([[624, y + 30], [654, y], [654 + l * 0.45, y], [654 + l * 0.45 + 22, y - 22], [654 + l, y - 22]]);
        }
        return out;
    }
    function boardCanvas(traces) {
        return potCanvas(null, 2048, 1024, function (c) {
            c.scale(2, 2); c.lineJoin = 'round'; c.lineCap = 'round';
            function paths() { traces.forEach(function (t) { c.moveTo(t[0][0], t[0][1]); for (var i = 1; i < t.length; i++) { c.lineTo(t[i][0], t[i][1]); } }); }
            c.beginPath(); paths(); c.shadowColor = 'rgba(31, 143, 255, 0.9)'; c.shadowBlur = 14; c.strokeStyle = 'rgba(80, 180, 255, 0.55)'; c.lineWidth = 3; c.stroke();
            c.shadowBlur = 0; c.beginPath(); paths(); c.strokeStyle = 'rgba(140, 210, 255, 0.9)'; c.lineWidth = 2; c.stroke();
            traces.forEach(function (t, k) {
                var e = t[t.length - 1];
                c.beginPath(); c.arc(e[0], e[1], k % 4 === 0 ? 6.5 : 5, 0, Math.PI * 2);
                c.fillStyle = k % 4 === 0 ? 'rgba(170, 225, 255, 1)' : 'rgba(5, 7, 13, 1)'; c.fill();
                c.lineWidth = 2.4; c.strokeStyle = 'rgba(90, 190, 255, 1)'; c.stroke();
            });
        });
    }
    var BOARD_VS = [
        'attribute vec3 aP; attribute vec2 aT; uniform mat4 uPV, uM; varying vec2 vT;',
        'void main() { vT = aT; gl_Position = uPV * uM * vec4(aP, 1.0); }'
    ].join('\n');
    var BOARD_FS = [
        'uniform sampler2D uTex; uniform float uT, uA; varying vec2 vT;',
        'void main() {',
        '  vec4 c = texture2D(uTex, vT);',
        '  float scan = 1.0 + 1.4 * exp(-pow((1.0 - vT.y - fract(uT * 0.16) * 1.3 + 0.15) * 9.0, 2.0));',
        '  float fade = smoothstep(0.0, 0.16, vT.x) * smoothstep(0.0, 0.16, 1.0 - vT.x) * smoothstep(0.02, 0.26, vT.y);',
        '  gl_FragColor = c * fade * uA * vec4(vec3(scan), 1.0);',
        '}'
    ].join('\n');
    var PULSE_VS = [
        'attribute vec3 aP; attribute float aA; uniform mat4 uPV, uM; uniform float uPx; varying float vA;',
        'void main() { gl_Position = uPV * uM * vec4(aP, 1.0); vA = aA; gl_PointSize = uPx * (0.5 + 0.5 * aA) / gl_Position.w; }'
    ].join('\n');
    var PULSE_FS = [
        'varying float vA;',
        'void main() { float d = length(gl_PointCoord - 0.5); float a = (smoothstep(0.5, 0.0, d) * 0.6 + smoothstep(0.16, 0.0, d)) * vA;',
        '  gl_FragColor = vec4(vec3(0.55, 0.85, 1.0) * a, a * 0.5); }'
    ].join('\n');

    function logoStage() {
        var host = document.getElementById('wlLogo');
        if (!host) { return; }
        function plain() { if (window.CogniBrand) { window.CogniBrand.mount(host); } host.classList.add('wl-logo-plain'); }
        if (!window.WebGLRenderingContext) { plain(); return; }
        var RING = 1.75, kick = 0;
        var stage = new Stage(host, {
            className: 'wl-logo-gl',
            label: 'The CogniCoachAI whistle logo in 3D, floating over a glowing platform in front of a circuit board. Drag sideways or use the left and right arrow keys to turn it.',
            yaw: -0.3, maxDpr: 2,
            animates: function () { return true; },
            draw: draw,
            onTap: function () { kick = 1; },
            onKey: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); kick = 1; stage.wake(); } },
            onFail: function () { plain(); }
        });
        if (stage.failed) { plain(); return; }
        var gl = stage.gl, lit, floor, spark, board, pulse;
        try {
            lit = program(gl, LIT_VS, LIT_FS); floor = program(gl, FLOOR_VS, FLOOR_FS); spark = program(gl, SPARK_VS, SPARK_FS);
            board = program(gl, BOARD_VS, BOARD_FS); pulse = program(gl, PULSE_VS, PULSE_FS);
        } catch (e) { stage.fail(); return; }

        var g = whistleGeometry(2.3 / 96, 0.12, 0.05);
        var whistle = mesh(gl, { aP: [3, g.P], aN: [3, g.N], aT: [2, g.T] }, g.I);
        var floorMesh = mesh(gl, { aP: [3, new Float32Array([-7, 0, -7, 7, 0, -7, 7, 0, 7, -7, 0, 7])] }, new Uint16Array([0, 1, 2, 0, 2, 3]));
        // the board: 1024 x 512 trace units on a 5 x 2.5 panel behind the whistle
        var BW = 5.0, BH = 2.5, BY = 0.4, BZ = -0.6;
        var bq = { P: new Float32Array([-BW / 2, BY, BZ, BW / 2, BY, BZ, BW / 2, BY + BH, BZ, -BW / 2, BY + BH, BZ]), T: new Float32Array([0, 1, 1, 1, 1, 0, 0, 0]) };
        var boardMesh = mesh(gl, { aP: [3, bq.P], aT: [2, bq.T] }, new Uint16Array([0, 1, 2, 0, 2, 3]));
        var traces = boardTraces(), boardTex = texture(gl, boardCanvas(traces));
        function bw(p) { return [-BW / 2 + p[0] / 1024 * BW, BY + BH - p[1] / 512 * BH, BZ + 0.004]; }
        var paths = traces.map(function (t) {
            var pts = t.map(bw), lens = [0];
            for (var i = 1; i < pts.length; i++) { lens.push(lens[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); }
            return { pts: pts, lens: lens, total: lens[lens.length - 1], off: Math.random(), speed: 0.22 + Math.random() * 0.2 };
        });
        var PP = new Float32Array(paths.length * 3), PA = new Float32Array(paths.length);
        var pulseMesh = mesh(gl, { aP: [3, PP], aA: [1, PA] });
        var NS = 90, SP = new Float32Array(NS * 4), SC = new Float32Array(NS);
        for (var i = 0; i < NS; i++) {
            SP[i * 4] = Math.random() * Math.PI * 2; SP[i * 4 + 1] = RING * (0.5 + Math.random() * 0.55);
            SP[i * 4 + 2] = (0.03 + Math.random() * 0.05) * (reduce ? 0.4 : 1); SP[i * 4 + 3] = Math.random(); SC[i] = Math.random() < 0.5 ? 0 : 1;
        }
        var sparks = mesh(gl, { aS: [4, SP], aC: [1, SC] });

        var eye = [0, 0, 0], phase = 0;
        function draw(st, t, dt) {
            st.resize();
            gl.viewport(0, 0, st.canvas.width, st.canvas.height);
            var asp = st.w / st.h, fov = 0.5, spanW = asp < 1.3 ? 3.2 : 4.5, spanH = 2.75;
            var dist = Math.max(spanH / 2 / Math.tan(fov / 2), spanW / 2 / Math.tan(fov / 2) / asp);
            var pitch = 0.2;
            eye = [0, 1.32 + Math.sin(pitch) * dist, Math.cos(pitch) * dist];
            var pv = mul(persp(fov, asp, 0.1, 60), lookAt(eye, [0, 1.32, 0], [0, 1, 0]));
            var M = trs(0, 0, 0, st.yaw);
            kick = Math.max(0, kick - dt / 900);
            var hop = Math.sin((1 - kick) * Math.PI) * (kick > 0 ? 0.28 : 0);
            var bob = reduce ? 0 : Math.sin(t * 1.1) * 0.05;
            var WM = mul(M, trs(0, 1.12 + bob + hop, 0, 0));
            phase += dt / 1000 * (reduce ? 0.35 : 1) * (1 + kick * 3);

            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
            gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
            gl.disable(gl.CULL_FACE);

            // reflection, then the platform, the board and its pulses, the whistle, the sparks
            gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
            drawWhistle(pv, mirrorY(WM), true);
            gl.clear(gl.DEPTH_BUFFER_BIT);
            gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
            gl.useProgram(floor.p); bindMesh(gl, floor, floorMesh);
            gl.uniformMatrix4fv(floor.u.uPV, false, pv); gl.uniformMatrix4fv(floor.u.uM, false, M);
            floorTime(gl, floor, phase); gl.uniform1f(floor.u.uR, RING); gl.uniform2f(floor.u.uVP, st.canvas.width, st.canvas.height);
            gl.uniform3fv(floor.u.uPh, new Float32Array([0, 0, hop * 0.5, 99, 99, 0, 99, 99, 0]));
            drawMesh(gl, floorMesh);

            gl.useProgram(board.p); bindMesh(gl, board, boardMesh);
            gl.uniformMatrix4fv(board.u.uPV, false, pv); gl.uniformMatrix4fv(board.u.uM, false, M);
            var face = smoothstep(0.2, 0.7, Math.abs(Math.cos(st.yaw)));
            gl.uniform1f(board.u.uT, phase); gl.uniform1f(board.u.uA, (0.85 + kick * 0.4) * face);
            gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, boardTex); gl.uniform1i(board.u.uTex, 0);
            drawMesh(gl, boardMesh);

            paths.forEach(function (p, k) {
                var f = (phase * p.speed + p.off) % 1, d = f * p.total, j = 1;
                while (j < p.lens.length - 1 && p.lens[j] < d) { j++; }
                var a = p.pts[j - 1], b = p.pts[j], u = (d - p.lens[j - 1]) / ((p.lens[j] - p.lens[j - 1]) || 1);
                PP[k * 3] = a[0] + (b[0] - a[0]) * u; PP[k * 3 + 1] = a[1] + (b[1] - a[1]) * u; PP[k * 3 + 2] = a[2];
                PA[k] = Math.sin(f * Math.PI) * face;
            });
            gl.bindBuffer(gl.ARRAY_BUFFER, pulseMesh.b.aP.buf); gl.bufferData(gl.ARRAY_BUFFER, PP, gl.DYNAMIC_DRAW);
            gl.bindBuffer(gl.ARRAY_BUFFER, pulseMesh.b.aA.buf); gl.bufferData(gl.ARRAY_BUFFER, PA, gl.DYNAMIC_DRAW);
            gl.blendFunc(gl.ONE, gl.ONE);
            gl.useProgram(pulse.p); bindMesh(gl, pulse, pulseMesh);
            gl.uniformMatrix4fv(pulse.u.uPV, false, pv); gl.uniformMatrix4fv(pulse.u.uM, false, M);
            gl.uniform1f(pulse.u.uPx, 0.16 * st.canvas.height);
            drawMesh(gl, pulseMesh, gl.POINTS);
            gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

            gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
            drawWhistle(pv, WM, false);

            gl.depthMask(false); gl.blendFunc(gl.ONE, gl.ONE);
            gl.useProgram(spark.p); bindMesh(gl, spark, sparks);
            gl.uniformMatrix4fv(spark.u.uPV, false, pv); gl.uniformMatrix4fv(spark.u.uM, false, M);
            gl.uniform1f(spark.u.uT, phase); gl.uniform1f(spark.u.uPx, 0.08 * st.canvas.height);
            drawMesh(gl, sparks, gl.POINTS);
            gl.depthMask(true);
            if (!host.classList.contains('wl-logo-3d')) {
                host.classList.add('wl-logo-3d');
                // the CSS whistle that stood in while this loaded fades out, then goes (its animations stop)
                setTimeout(function () { var b = host.querySelector(':scope > .brand3d'); if (b && !host.classList.contains('wl-logo-plain')) { b.remove(); } }, 700);
            }
        }
        function drawWhistle(pv, m, refl) {
            gl.useProgram(lit.p); bindMesh(gl, lit, whistle);
            gl.uniformMatrix4fv(lit.u.uPV, false, pv); gl.uniformMatrix4fv(lit.u.uM, false, m);
            gl.uniform3fv(lit.u.uEye, eye); gl.uniform1f(lit.u.uRefl, refl ? 1 : 0);
            gl.uniform1f(lit.u.uMode, 3); gl.uniform1f(lit.u.uGlow, kick * 0.8);
            drawMesh(gl, whistle);
        }
        stage.wake();
    }

    window.CogniGL = { Stage: Stage, program: program, mesh: mesh, bindMesh: bindMesh, drawMesh: drawMesh, texture: texture, persp: persp, lookAt: lookAt, mul: mul, trs: trs, project: project, apply: apply };

    function start() {
        try { heroStage(); } catch (e) { /* the plain CSS phones stay */ }
        try { sessionStage(); } catch (e) { /* the plain list stays */ }
        try { programStage(); } catch (e) { /* the plain list stays */ }
        try { drillMap(); } catch (e) { var m = document.getElementById('library'); if (m) { m.classList.add('wl-map-flat'); } }
        try { logoStage(); } catch (e) { var l = document.getElementById('wlLogo'); if (l && window.CogniBrand) { window.CogniBrand.mount(l); } }
    }
    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', start); } else { start(); }
})();
