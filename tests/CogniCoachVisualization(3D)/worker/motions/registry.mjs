// The sports registry: def(id, words, wear, equip, moves, opts). Everything the app knows about a sport is in one entry:
//   words  how it is named in a request          wear   gear.js ids worn, ridden or stood on, and the scenery
//   equip  "prop:role[:hand or striker], ..."    moves  "phrase: script; phrase: script; motion_name"  ("|" = next line)
// opts: title, core (motion-pack's own rules choose the ball and striker), alt ([[script regex, {wear, equip}], ...]),
//   owns (motions that mean this sport when no sport is named), train (pool of exercises that tops the sport up to MIN).
import { SPORTS, MOTIONS } from "./kit.mjs";
import base from "./base_data.json" with { type: "json" };
export const MIN = 20;
const known = (n) => MOTIONS.has(n) || n in base.motions;
const POOLS = {
  run: "a_skip b_skip high_knees butt_kicks bounding straight_leg_kick pogo_hops leg_swing calf_raise hip_circles carioca ladder_quick_feet shuttle_touch single_leg_hop lunge calf_stretch quad_stretch hamstring_stretch",
  racket: "split_step shuffle crossover_step ladder_quick_feet lateral_lunge jump_rope medicine_ball_rotational_throw arm_circles skater_hop wrist_curl russian_twist plank lunge high_knees shuttle_touch triceps_stretch wrist_stretch hip_circles calf_stretch",
  ball: "shuffle backpedal high_knees carioca ladder_quick_feet cutting_step shuttle_touch skater_hop broad_jump lateral_bound single_leg_rdl lunge plank jump_rope leg_swing hip_circles hamstring_stretch quad_stretch",
  combat: "jump_rope bob_and_weave sprawl push_up sit_up shuffle plank burpee neck_rolls hip_circles battle_ropes mountain_climbers squat_thrust russian_twist hamstring_stretch butterfly_stretch",
  water: "arm_swings arm_circles straight_arm_pulldown lat_pulldown seated_cable_row russian_twist plank superman shoulder_dislocates band_pull_apart bent_over_row hollow_hold squat seated_twist triceps_stretch chest_opener",
  snow: "wall_sit lateral_bound skater_hop squat single_leg_rdl side_hops lunge plank jump single_leg_hop copenhagen_plank hip_circles quad_stretch hamstring_stretch box_squat",
  gym: "handstand hollow_hold front_split back_bridge v_up tuck_jump plank l_sit arch superman leg_raises straddle_jump releve shoulder_dislocates hamstring_stretch",
  strength: "back_squat deadlift bench_press overhead_press bent_over_row pull_up plank farmers_walk good_morning front_rack dips lunge shoulder_dislocates hip_flexor_stretch ankle_mobility",
  target: "arm_circles band_pull_apart forearm_plank lateral_raise face_pull wrist_curl single_leg_rdl plank shoulder_taps wrist_stretch neck_stretch chest_opener standing_side_stretch triceps_stretch torso_twist hinge lunge hip_circles",
  ride: "squat plank wall_sit hip_adduction side_plank single_leg_rdl hip_flexor_stretch calf_stretch seated_twist neck_stretch lunge glute_bridge bird_dog quad_stretch standing_forward_fold cat_cow"
};
export const key = (script) => script.replace(/\([^)]*\)/g, "").replace(/\s+/g, " ").trim();
const words = (n, id) => { const own = new Set(id.split("_").concat(["soccer", "cricket"])); const w = n.split("_"); const out = w.filter((x, i) => i > 0 || !own.has(x)); return (out.length ? out : w).join(" "); };
export const problems = [];
export function parseMoves(id, text) {
  const moves = {};
  for (let part of text.split(/;|\n/)) {
    part = part.trim(); if (!part) continue;
    const m = part.match(/^([a-z0-9' -]+):\s*(.+)$/s);
    if (!m && /^[^|(]*:/.test(part)) problems.push(`${id}: the move name in "${part.slice(0, 40)}" may only have letters, digits, spaces, hyphens and apostrophes`);
    const script = (m ? m[2] : part).split("|").map((l) => l.trim()).join("\n");
    const phrase = m ? m[1].trim() : words(script.replace(/\(.*$/s, "").trim(), id);
    for (const w of script.replace(/\([^)]*\)/g, " ").split(/[\s+]+/).filter(Boolean)) if (!known(w)) problems.push(`${id}: "${phrase}" uses unknown motion ${w}`);
    if (/^\d+$/.test(phrase)) problems.push(`${id}: a move called only "${phrase}" would jump to the front of the list`);
    if (!(phrase in moves)) moves[phrase] = script;
  }
  return moves;
}
const list = (s) => s.split(",").map((x) => x.trim()).filter(Boolean);
export function def(id, re, wear, equip, text, o = {}) {
  if (SPORTS.has(id)) problems.push(`${id} is defined twice`);
  SPORTS.set(id, { title: o.title || id.replace(/_/g, " "), words: re, wear: list(wear), equip: list(equip), core: !!o.core, first: !!o.first, alt: (o.alt || []).map(([r, k]) => [r.source, { ...(k.wear !== undefined ? { wear: list(k.wear) } : {}), ...(k.equip !== undefined ? { equip: list(k.equip) } : {}) }]), owns: o.owns, pool: o.train, moves: parseMoves(id, text), train: [] });
}
/** Adds moves, a training pool or owned motions to a sport. */
export function more(id, text = "", o = {}) {
  const s = SPORTS.get(id); if (!s) { problems.push(`more(): no sport ${id}`); return; }
  const add = parseMoves(id, text); for (const p in add) if (o.replace || !(p in s.moves)) s.moves[p] = add[p];
  if (o.train) s.pool = o.train; if (o.owns) s.owns = o.owns;
}
const BASE_STANCE = { combat: "fighting_stance", racket: "stance(width=wide, depth=0.4)", ball: "stance(width=wide, depth=0.3)" };
const entry = (n) => MOTIONS.get(n) || base.motions[n], GESTURE = /signal|wave|clap|stretch|fist_pump|celebrat|handshake|bow|salute|curl|raise|press|circles|swings|pull_apart|face_pull|ready_arms/;
/** Does this line move arms and trunk only, for a play (not a gesture or an exercise)? */
export function armsOnly(line) {
  const ns = line.replace(/\([^)]*\)/g, " ").match(/[a-z_][a-z0-9_]*/g) || [];
  return ns.length > 0 && ns.some((n) => /arm/.test(entry(n)?.parts?.join() || "") && !GESTURE.test(n)) && !ns.some((n) => (entry(n)?.parts || []).some((p) => /leg|body/.test(p)));
}
/** A punch with one hand: the other one stays up and guards. */
const oneArm = (l) => { const ps = new Set((l.replace(/\([^)]*\)/g, " ").match(/[a-z_][a-z0-9_]*/g) || []).flatMap((n) => entry(n)?.parts || [])); return ps.has("left_arm") !== ps.has("right_arm"); };
// A sport named on its own plays its first move (sport-kit.js signature()): that has to be the skill the sport is known
// for, done, not a stance or a ready position held still. Where the list starts with one, the move named here goes first.
// (motions/faults_test.mjs checks every sport's first move moves; the exceptions it allows are listed there.)
export const LEAD = {
  ski_jumping: "full jump", bmx_racing: "race", bmx_freestyle: "hop and tabletop", mountain_biking: "trail ride",
  snowboarding: "carving", sandboarding: "edge to edge", mountainboarding: "carve", kung_fu: "form", fencing: "advance lunge",
  kendo: "men strike", body_surfing: "catch a wave", windsurfing: "pump and sail", rifle_shooting: "raise and aim",
  shooting: "raise and aim", paintball: "run and shoot", crossbow: "raise and aim", pistol_shooting: "raise and aim",
};
/** Tops every sport up to MIN different moves with its training pool. */
export function finish() {
  for (const [id, s] of SPORTS) {
    const lead = LEAD[id];
    if (lead) { if (!(lead in s.moves)) problems.push(`${id}: the lead move "${lead}" is not one of its moves`); else s.moves = { [lead]: s.moves[lead], ...s.moves }; }
    const seen = new Set(Object.values(s.moves).map(key));
    for (const n of (POOLS[s.pool] || "").split(" ")) {
      if (seen.size >= MIN) break;
      if (!known(n) || seen.has(n)) continue;
      const phrase = "training " + n.replace(/_/g, " "); s.moves[phrase] = n; s.train.push(phrase); seen.add(n);
    }
    // An arm action is not done on locked legs with the feet together: the sport's stance goes under it.
    const base = BASE_STANCE[s.pool];
    if (base && !/wheelchair|sitting|para_/.test(id)) for (const p in s.moves) if (!s.train.includes(p)) s.moves[p] = s.moves[p].split("\n").map((l) => armsOnly(l) ? `${base} + ${s.pool === "combat" && !s.equip?.length && oneArm(l) ? "guard + " : ""}${l}` : l).join("\n");
    s.distinct = seen.size;
  }
}
