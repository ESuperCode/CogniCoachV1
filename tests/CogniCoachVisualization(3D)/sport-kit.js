/* Which sport a request is about, and what that sport wears, rides and plays with. The sports themselves are data
   (worker/motions/sports_*.mjs -> CogniSports in motion-phrases.js); this file only reads them.
   Two rules keep the picture honest whatever is typed:
     - a sport's own name beats a skill word ("bandy slap shot" is bandy), and the first and fullest name wins
       ("wheelchair basketball" is not basketball, "water polo" is not polo);
     - a boat, bike, board or horse is only there when the script has moves that are done on it. */
(function (root) {
  "use strict";
  var sports = null, rideMoves = null;
  // Moves of the older library that belong on a ride but are in no sport's own list.
  var ALSO = [[/bike$|hand_cycle/, /^cycling/], [/^(slalom_)?kayak$|surf_ski/, /^paddling$/], [/canoe|dragon_boat|outrigger|raft|sup_board/, /^single_blade_paddle$/],
    [/skis$|water_ski/, /^(ski_|downhill_tuck|carving_turns|double_pole)/], [/board$/, /^(board_|downhill_tuck|carving_turns)/], [/skates$/, /skating|^skater|stick|_shot$|hockey/], [/^(horse|bull)$/, /^(horse_|jockey|riding_posture|rising_trot|sitting_trot|polo_|rodeo_)/], [/scull|sweep_shell/, /^(rowing|sweep)_/]];
  // Poses that fit anywhere: they neither bring a ride in nor rule it out.
  var NEUTRAL = /^(stand|stance|ready_arms|arms_hang|arms_overhead|loop|hold|wave|point|celebrat\w*|split_step)$/;

  function names(script) {
    return (String(script || "").toLowerCase().replace(/\([^)]*\)/g, " ").match(/[a-z_][a-z0-9_]*/g) || []).filter(function (n) { return n !== "loop" && n !== "x"; });
  }
  function list() {
    if (sports) return sports;
    var src = root.CogniSports;
    if (!src) return [];
    sports = Object.keys(src).map(function (id) {
      var s = src[id], own = {}, real = s.moves.slice(0, s.moves.length);
      real.forEach(function (m) { if (!/^training /.test(m[0])) names(m[1]).forEach(function (n) { own[n] = 1; }); });
      return { id: id, title: s.title, words: new RegExp(s.words), owns: s.owns ? new RegExp(s.owns) : null, core: !!s.core, first: !!s.first, wear: s.wear || [], equip: s.equip || [],
        alt: (s.alt || []).map(function (a) { return { when: new RegExp(a[0]), wear: a[1].wear, equip: a[1].equip }; }), moves: s.moves, own: own };
    });
    return sports;
  }
  // The sport a text names -> { sport, at, text } or null
  // script: of several sports the words could mean, one that has the moves of this script comes first.
  // "two boxers", "fencers": the people of a sport name it as well as one of them does. Sparring with no sport said is boxing.
  function named(text, script) {
    var hit = namedAs(text, script); if (hit) return hit;
    var one = String(text || "").toLowerCase().replace(/\b([a-z]{2,}[^s\W])s\b/g, "$1");
    if (/\bspar(?:s|ring)?\b/.test(one)) one += " boxing";
    return one !== String(text || "").toLowerCase() ? namedAs(one, script) : null;
  }
  function namedAs(text, script) {
    // The page adds the motion's own name to the words ("quad race motocross_standing script"): that is not the sport.
    var full = String(text || "").toLowerCase(), t = full.replace(/\b[a-z0-9]*_\w*\b/g, " ").replace(/ script\s*$/, " "); if (!/[a-z]/.test(t)) t = full;
    var best = null, ns = script ? names(script).filter(function (n) { return !NEUTRAL.test(n); }) : [];
    function has(s) { return ns.some(function (n) { return s.own[n]; }); }
    list().forEach(function (s) {
      var m = s.words.exec(t), i = t.indexOf(s.title), title = i >= 0 && (i === 0 || !/[a-z]/.test(t[i - 1])) && !/[a-z]/.test(t[i + s.title.length] || "");
      if (!m || !m[0]) return;
      var c = title ? { sport: s, at: i, text: s.title, title: true } : { sport: s, at: m.index, text: m[0], title: false };
      if (ns.length) c.fits = has(s);
      if (best && !best.title && !c.title && best.fits !== c.fits) { if (c.fits) best = c; return; }
      if (!best || c.title !== best.title ? !best || c.title : c.title && c.at !== best.at ? c.at < best.at : c.text.length > best.text.length) best = c;
    });
    // The whole word: "skateboarding" must not leave "ing" behind as if it were a move.
    if (best) best.text += /^[a-z]*/.exec(t.slice(best.at + best.text.length))[0];
    return best;
  }
  function ownedBy(script) {
    var n = names(script);
    for (var i = 0; i < n.length; i++) for (var j = 0, l = list(); j < l.length; j++) if (l[j].owns && l[j].owns.test(n[i])) return l[j];
    return null;
  }
  function parse(ids) {
    return ids.map(function (x) {
      var p = x.split(":"), role = p[1] || "station", third = p[2] || "", two = third === "both";
      return { prop: p[0], role: role, hand: two ? "both" : "right", by: two ? "" : third || (role === "kicked" ? "right_foot" : "") };
    });
  }
  function kitOf(s, script) {
    var wear = s.wear, equip = s.equip, sc = String(script || "").replace(/\n/g, " | ");
    for (var i = 0; i < s.alt.length; i++) if (s.alt[i].when.test(sc)) { if (s.alt[i].wear) wear = s.alt[i].wear; if (s.alt[i].equip) equip = s.alt[i].equip; break; }
    return { wear: wear, equip: equip };
  }
  // ride -> the moves done on it, collected from every sport that has it.
  function movesOn(ride) {
    if (!rideMoves) {
      rideMoves = {};
      var rides = root.CogniGear ? root.CogniGear.rides : [];
      list().forEach(function (s) {
        s.moves.forEach(function (m) {
          if (/^training /.test(m[0])) return;
          kitOf(s, m[1]).wear.forEach(function (w) { if (rides.indexOf(w) >= 0) names(m[1]).forEach(function (n) { (rideMoves[w] = rideMoves[w] || {})[n] = 1; }); });
        });
      });
    }
    return rideMoves[ride] || {};
  }
  function rideFits(ride, script) {
    var on = movesOn(ride), n = names(script).filter(function (x) { return !NEUTRAL.test(x); });
    if (!n.length) return names(script).some(function (x) { return on[x]; });
    var fit = n.filter(function (x) { return on[x] || ALSO.some(function (a) { return a[0].test(ride) && a[1].test(x); }); }).length;
    return fit >= n.length / 2;
  }
  // What is worn, ridden and played with for these words and this script, or null when no sport is recognised.
  function kitFor(text, script) {
    var hit = named(text, script), s = hit ? hit.sport : null, theirs = ownedBy(script);
    // A word that could be anything ("sprint") does not take a move away from the one sport that has it.
    if (theirs && (!s || !hit.title && !names(script).some(function (x) { return s.own[x] || s.owns && s.owns.test(x); }))) { s = theirs; hit = null; }
    if (!s) return null;
    var k = kitOf(s, script), rides = root.CogniGear ? root.CogniGear.rides : [], n = names(script).filter(function (x) { return !NEUTRAL.test(x); });
    // A training exercise (squats for a rifle shooter) is done without the rifle, the horse or the boat.
    var plays = !n.length || n.some(function (x) { return s.own[x] || s.owns && s.owns.test(x); });
    var off = k.wear.filter(function (w) { return rides.indexOf(w) >= 0 && !rideFits(w, script); });
    // Words that only looked like the sport ("bicycle crunches") bring nothing of it.
    if (hit && !hit.title && !s.core && !plays && n.length) return null;
    var wear = k.wear.filter(function (w) { return off.indexOf(w) < 0 && !(off.length && /^(water|wave|lane_buoys|slalom_poles|snow|horse_fence|moguls|halfpipe|rail|ski_jump|slalom_gates)$/.test(w)); });
    if (/half ?pipe|\bvert ramp/.test(String(text)) && /^(snowboarding|freestyle_skiing|skateboarding|bmx_freestyle|bmx_racing|roller_skating|inline_skating|scootering)$/.test(s.id) && plays && wear.indexOf("halfpipe") < 0) wear = wear.concat("halfpipe");
    return { sport: s.id, title: s.title, core: s.core, wear: wear, dropped: off, equip: plays ? parse(k.equip) : [], plays: plays };
  }

  // ---------------------------------------------------------------------------------------------- words -> a move
  // The registry's own move for a request: of the sport that is named, or (no sport named) one that only one sport has.
  // tokens: the page's word splitter. -> { script, size, sport } or null
  var index = null;
  function owned(s, script) { return !!s.owns && names(script).some(function (n) { return s.owns.test(n); }); }
  var UNNAMED_FILL = /^(a|an|the|do|doing|perform|show|me|my|your|how|to|please|drill|drills|practice|practise|training|technique|form|move|motion|movement|exercise|basic|simple|proper|good|perfect|times?|twice|once|\d+|one|two|three|four|five|six|reps?|again|slow|slowly|fast|quick|quickly|in|on|with|of|and|it|then)$/;
  function moveFor(text, tokens) {
    var hit = named(text), tk, best = null, bs = 0;
    if (hit) {
      tk = tokens(text.slice(0, hit.at) + " " + text.slice(hit.at + hit.text.length));
      var all = tokens(text);
      hit.sport.moves.forEach(function (m, i) {
        var k = tokens(m[0].replace(/^training /, "")).filter(function (w, j, a) { return a.indexOf(w) === j; }), inRest = k.length && k.every(function (w) { return tk.indexOf(w) >= 0; }), inAll = inRest || k.length > 1 && k.join(" ") === all.join(" ") || k.length > 1 && (!hit.title || k.some(function (w) { return tk.indexOf(w) >= 0; })) && k.every(function (w) { return all.indexOf(w) >= 0; });
        if (!inAll) return;
        var same = inRest && tk.every(function (w) { return k.indexOf(w) >= 0; }), sc = k.length * 10 + (tokens(m[0]).join(" ") === tk.join(" ") ? 600 : same ? 500 : inRest ? 2 : 0) + k.join("").length * 0.1 - i * 0.001;
        if (sc > bs) { bs = sc; best = { script: m[1], size: k.length, sport: hit.sport, exact: same, phrase: m[0] }; }
      });
      if (best) { best.owned = owned(best.sport, best.script); return best; }
      // Said with fewer words than the move has ("gymnastics rings" for "rings support hold").
      // A noun of the sport itself ("horse dressage") is not a move ("pat the horse").
      var GEN = /^(horse?|bike?|board|ski|ball|team|men|women|olympic|sport|event|competition|game)s?$/;
      hit.sport.moves.forEach(function (m) {
        var k = tokens(m[0].replace(/^training /, ""));
        if (!best && tk.length && !tk.every(function (w) { return GEN.test(w); }) && tk.every(function (w) { return k.indexOf(w) >= 0; })) best = { script: m[1], size: tk.length, loose: true, sport: hit.sport, owned: owned(hit.sport, m[1]) };
      });
      // The words around it only say that it is practised ("rifle prone shooting drill"): what is left is the move.
      if (!best) {
        var FILL = /^(shoot|shooting|shot|drill|practice|practise|training|position|form|technique|exercise|motion|movement|session|work|basic|simple|proper|horse?|bike?|board|ski|team|men|women|olympic|sport|event|competition|game)s?$/, core = tokens(text.slice(0, hit.at) + " " + text.slice(hit.at + hit.text.length)).filter(function (w) { return !FILL.test(w); });
        if (core.length && core.length < tk.length) hit.sport.moves.forEach(function (m) {
          if (best || /^training /.test(m[0])) return;
          var k = tokens(m[0]);
          if (core.every(function (w) { return k.indexOf(w) >= 0; }) && k.length <= core.length + 1) best = { script: m[1], size: core.length, sport: hit.sport, owned: owned(hit.sport, m[1]), phrase: m[0] };
        });
      }
      return best;
    }
    if (!index) {
      index = [];
      list().forEach(function (s) {
        s.moves.forEach(function (m) { if (!/^training /.test(m[0]) && s.owns && names(m[1]).some(function (n) { return s.owns.test(n); })) index.push({ k: tokens(m[0]), script: m[1], sport: s }); });
      });
      // A move name that sports play differently ("start", "finish", "warm up") says nothing about which sport is
      // meant; one that sister sports play alike ("nollie", "cutback") still does.
      var plays = {};
      list().forEach(function (s) { s.moves.forEach(function (m) { var w = tokens(m[0].replace(/^training /, "")).join(" "), n = names(m[1])[0] || ""; (plays[w] = plays[w] || {})[n] = 1; }); });
      index = index.filter(function (p) { return Object.keys(plays[p.k.join(" ")] || {}).length < 2; });
    }
    tk = tokens(text);
    index.forEach(function (p) {
      if (!p.k.length || !p.k.every(function (w) { return tk.indexOf(w) >= 0; }) || p.k.length < 2 && tk.length > 1) return;
      // No sport said, so the move's name must be all that was asked ("one leg balance" is not hula hoop's "one leg").
      if (tk.some(function (w) { return p.k.indexOf(w) < 0 && !UNNAMED_FILL.test(w); })) return;
      var sc = p.k.length * 10 + p.k.join("").length * 0.1;
      if (sc > bs) { bs = sc; best = { script: p.script, size: p.k.length, sport: p.sport, owned: true, unnamed: true }; }
    });
    return best;
  }
  // What a sport is best known for: the first move of its list.
  function signature(text) { var hit = named(text); return hit ? { script: hit.sport.moves[0][1], core: hit.sport.core, first: hit.sport.first, bare: String(text).trim().length === hit.text.length } : null; }
  // Every word the sports and their moves are written with, so that the spelling corrector leaves them alone.
  function vocabulary() {
    var out = {};
    list().forEach(function (s) {
      (s.title + " " + s.words.source.replace(/\\[bwsd]/g, " ")).toLowerCase().split(/[^a-z]+/).forEach(function (w) { if (w.length > 2) out[w] = 1; });
      s.moves.forEach(function (m) { m[0].toLowerCase().split(/[^a-z]+/).forEach(function (w) { if (w.length > 2) out[w] = 1; }); });
    });
    return out;
  }
  root.CogniKit = { list: list, named: named, kitFor: kitFor, kitOf: kitOf, moveFor: moveFor, signature: signature, vocabulary: vocabulary, rideFits: rideFits, names: names };
})(typeof self !== "undefined" ? self : this);
