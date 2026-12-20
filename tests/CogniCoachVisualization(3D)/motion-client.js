/* What a page with the 3D viewer shares: starting Unity only when there is something to show, putting it to sleep when
   nobody can see it, and asking the motion service for a plan (the plan comes first, its cues after).
     var v = CogniClient.viewer({ canvas, build: "BuildV2", version: "?v=...", onProgress, onBanner });
     v.start() -> Promise(instance): the first call loads Unity, later ones get the same promise. v.warm(): the files only.
     CogniClient.plan(url, body, { headers, onCues }) -> Promise(plan) */
(function (root) {
  "use strict";
  function viewer(o) {
    var started = null, base = o.build, v = o.version || "", files = [base + "/Builds.loader.js" + v, base + "/Builds.framework.js" + v, base + "/Builds.wasm" + v, base + "/Builds.data" + v];
    // Fetching the files early costs no work on the page: nothing is unpacked or started until start().
    function warm() {
      if (started || warm.done) return; warm.done = true;
      var c = navigator.connection; if (c && (c.saveData || /2g/.test(c.effectiveType || ""))) return;
      files.forEach(function (f) { var l = document.createElement("link"); l.rel = "prefetch"; l.href = f; l.as = /\.js/.test(f) ? "script" : "fetch"; if (l.as === "fetch") l.crossOrigin = "anonymous"; document.head.appendChild(l); });
    }
    function start() {
      if (started) return started;
      started = new Promise(function (ok, no) {
        var tag = document.createElement("script"); tag.src = files[0];
        tag.onerror = function () { no(new Error("The 3D viewer could not be downloaded.")); };
        tag.onload = function () {
          root.createUnityInstance(o.canvas, {
            frameworkUrl: files[1], codeUrl: files[2], dataUrl: files[3], streamingAssetsUrl: "StreamingAssets", companyName: "CogniCoach", productName: "Builds", productVersion: "2.0",
            // Sharper than 1.5 cannot be seen in motion, and costs up to twice the drawing.
            devicePixelRatio: Math.min(root.devicePixelRatio || 1, 1.5), showBanner: o.onBanner
          }, o.onProgress || function () {}).then(function (instance) { watch(instance); return root.CogniEngine.attach(instance).then(function () { return instance; }); }).then(ok, no);
        };
        document.body.appendChild(tag);
      });
      started.catch(function () { started = null; });   // a failed download can be tried again
      return started;
    }
    // Off the screen or in a hidden tab, the viewer stops drawing. (?bg=1: tests run it covered.)
    function watch(instance) {
      if (/[?&]bg=/.test(root.location.search)) return;
      var seen = true, asleep = false;
      function tell() { var s = document.hidden || !seen; if (s !== asleep) { asleep = s; try { instance.SendMessage("CogniBridge", "Sleep", s ? "1" : "0"); } catch (e) {} } }
      document.addEventListener("visibilitychange", tell);
      if (root.IntersectionObserver) new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting; tell(); }).observe(o.canvas);
    }
    return { start: start, warm: warm, running: function () { return !!started; } };
  }

  // Plans already made in this browser: the same words again need no waiting.
  var KEY = "cognicoach_motion_plans_2", KEEP = 40;
  function saved() { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) { return []; } }
  function keep(id, plan) { try { var l = saved().filter(function (x) { return x[0] !== id; }); l.unshift([id, plan]); localStorage.setItem(KEY, JSON.stringify(l.slice(0, KEEP))); } catch (e) {} }
  function plan(url, body, o) {
    o = o || {}; var id = JSON.stringify([String(body.movement).toLowerCase(), body.dominant_side || "right", body.extra_instructions || ""]), old = body.use_cache === false ? null : saved().filter(function (x) { return x[0] === id; })[0];
    if (old) return Promise.resolve(Object.assign({}, old[1], { cached: true, timing: { total_seconds: 0, source: "this browser" } }));
    return fetch(url.replace(/\/$/, "") + "/generate", { method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, o.headers), body: JSON.stringify(Object.assign({ stream: true }, body)) }).then(function (r) {
      function read(t) { try { return t ? JSON.parse(t) : {}; } catch (e) { throw new Error("Motion service returned an invalid answer (HTTP " + r.status + ")."); } }
      function good(p) { if (r.ok) return p; var e = new Error(p.detail || "Motion service returned HTTP " + r.status); e.status = r.status; throw e; }
      function store(p) { var c = p.llm_calls && p.llm_calls[0]; if (p.script && !(c && /fallback/.test(c.stage || ""))) keep(id, p); }
      if (!r.ok || !r.body || !/ndjson/.test(r.headers.get("Content-Type") || "")) return r.text().then(function (t) { var p = good(read(t)); store(p); return p; });
      var rd = r.body.getReader(), dec = new TextDecoder(), buf = "", first = null;
      return new Promise(function (ok, no) {
        function line(t) {
          if (!t.trim()) return; var p = read(t);
          if (!first) { first = p; ok(p); return; }
          first = Object.assign({}, first, p); store(first); if (o.onCues) o.onCues(p.coaching_cues || []);
        }
        (function next() {
          rd.read().then(function (x) {
            if (x.value) buf += dec.decode(x.value, { stream: true });
            var at; while ((at = buf.indexOf("\n")) >= 0) { var l = buf.slice(0, at); buf = buf.slice(at + 1); line(l); }
            if (x.done) { line(buf); if (!first) no(new Error("The motion service's answer broke off.")); return; }
            next();
          }).catch(function (e) { if (!first) no(e); });
        })();
      });
    });
  }
  root.CogniClient = { viewer: viewer, plan: plan };
})(typeof self !== "undefined" ? self : this);
