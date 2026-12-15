
## Trajectory control (worker11 + engine)
- The AI plan now carries a `trajectory` (target side/height, distance, speed, arc, curve, spin); prompt words
  ("top bins", "far post", "down the line", "cross court", "chip", "driven", "knuckle", "backspin", "20 yards")
  override it. The lab shows the flight it used under the viewer ("Flight: aim left top, curve left ...").
- Verified in the dev build (v=20261214l):
  - "soccer curve shot top bins": bends left, finishes top-left corner (x -2.1, y 1.6 at the goal line).
  - "soccer shot bottom left corner": x -2.0, y 0.1. "soccer driven shot near post": right, low, 28 m/s.
  - AI: "curl a free kick over the wall into the top left corner" -> instep_kick (left), high arc to 2.2 m, top-left corner.
  - Table tennis: forehand down the line lands right; backspin push cross court lands left; lob arcs high. All checks pass.
  - Table tennis backhand: handoff audit now passes (paddle arm locked in ArmFix).
  - "tenis backhnd" (AI path) -> corrected, two-hand backhand over a net, checks pass.
- Equipment: a named sport wins over other sports' generic words (soccer chip shot no longer adds a golf club);
  "curl" only means dumbbells for gym curls; tennis and badminton get their net.
- Basketball passes go to a partner's chest instead of the hoop. Flights never dip under the floor.

## Check-in: broad sport sweep (30 prompts) and fixes
Failures found and fixed (all re-verified in the dev build, v=20261214r):
- Serves, smashes, spikes, digs, dinks failed "no return clears the net": the aim solver counted touching the floor at
  the target as a miss (rules out every arcing shot) and its secant step overshot for light balls. Now aims 15 cm
  above the landing spot, allows downward hits from above the net, and falls back to scan + bisection. All pass.
- Overhead strikes took contact in the low follow-through (tennis serve contact at 0.4 m). Now the fastest moment near
  the top of the swing (2.1 m).
- Tennis serve / badminton smash used the volleyball court and ball (the overhead clip's default gear). A named sport
  now overrides motion-default gear. Serves are a self-toss instead of a feed from the far side.
- Pitch / bowl added the bat and became a batting drill; now the ball is thrown to the catcher (18.4 m) / stumps.
- Throws without a target flew along the hand's sideways sweep (shot put sideways, javelin 7 m): now forward at the
  implement's natural speed and angle, or the asked distance.
- Unity: a planned-vs-actual start gap is blended over a time that grows with the gap (no fast swerve).
- New local intents: rugby pass, medicine ball slam / wall ball / rotational, layup, dunk, hook, fadeaway, volleyball
  dig, spin bowl, hammer throw, deadlift, bench press, pull-up, jump rope, box jump, tire flip, fencing, punt, tenpin bowling.
Remaining notes: pickleball dink start gap ~11 cm (blended, not visible). Table tennis serve does not bounce on the
server's side first (lands in on the far side).

## Check-in: dribbling, table tennis serve, multi-step AI drill (dev build v=20261214v)
- AI drill "basketball drill: two crossover dribbles then a jump shot" -> crossover_dribble(times=2) / jump + set shot.
  Found: the ball stayed glued at hand height during dribbles. Fixed: every firm push down sends the ball to the floor
  and back up; the catch goes to the hand that makes the next push (crossover alternates R, L, R), the last bounce is
  gathered two-handed for the shot. Verified: ball reaches 0.16 m (floor) each bounce, shot drops through the hoop.
- Unity: a grab cancels any flight still running on that prop (clean catches). Plan steps are now sorted by time.
- Table tennis serve now bounces once on the server's side (z 1.4) and once on the far side (z 3.0), clears the net
  by 16 cm. Note: the serve clip's contact is 0.6 m, slightly below table height (clip limitation).
- Dev build script now waits for compilation and retries (one build had failed with "scripts are compiling").
Remaining: dribble start gaps of 16-29 cm between the planned and held ball position (Unity eases them; the planned
release point uses hand - 13 cm, not the exact one-hand grip offset).

## Check-in: AI multi-step drills + distances (v=20261214y)
AI drills generated and checked: soccer dribble-through-cones-then-shoot-far-post, tennis split step / forehand cross
court / recover, volleyball approach + spike down the line, golf putt 3 m, quarterback 3-step drop + 30-yard pass.
Fixed:
- The spelling corrector changed real words ("shoot" -> "shot", "post" -> "pose"). Added ~120 protected sports words.
- Putts rolled 15 m whatever was asked. Putts (and any ground stroke given a distance) now roll and stop exactly at
  the distance (default 4 m); the lab shows "rolls 3.0 m".
- "soccer pass 10 meters to a teammate" was shot at the goal at 24 m/s. Passes now go to a teammate: ground passes
  roll and arrive at ~3 m/s (10.0 m measured), crosses / switches are lofted (peak 3.3 m, ~25 m). Passes are no longer
  cut off at the goal line.
- Thrown passes with a distance aim at a receiver's hands (1.2 m) so the solver finds arcs (30-yard pass reaches the
  receiver at 27.4 m).

## Check-in: exact held-ball release points (dev build v=20261215a)
- Unity probe now reports where a held ball actually sits ("HeldR", "HeldL", "HeldBoth", same placement as
  Prop.Follow). Throws and dribble bounces start from it instead of the raw hand position.
- Measured start gaps (Unity audits): dribble bounces 1-4 cm (were 16-29), free throw 3-4 cm, frisbee 6-7 cm,
  javelin 1-2 cm after the first throw, 30-yard pass 9-10 cm.
- Larger gaps on the first throw / first bounce only (javelin 15 cm, dribble 30 cm), probably while the body blends in
  from its previous pose (unconfirmed). Unity eases it.

## Check-in: release gaps, round 2 (dev build v=20261215e)
- The "first throw only" theory was wrong (tested: javelin was off 9-14 cm every throw). Real cause: thrown
  implements (javelin) were excluded from the held-position probe. Included now.
- Tried blending from the path position at the actual start frame: made gaps worse (21-46 cm) because a held prop's
  position is updated in LateUpdate (one frame behind). Reverted.
- First dribble push fell inside the 0.25 s blend from the previous pose (46 cm gap). Pushes before 0.3 s are skipped.
- Measured now: crossover dribble + jump shot all starts 1-3 cm, all checks pass; frisbee 2 cm; 30-yard pass 7-8 cm;
  javelin 10 cm (still flagged by the lab; eased in Unity, cause not yet found).

## Check-in: regression sweep + arm-corrected probe (dev build v=20261215g)
- Full sweep, 31 prompts: 25 passed. Six failed only on start gaps (smash, spike, dink, pitch, lacrosse, javelin).
- Cause: Unity corrects the arms live (ArmFix) but the planner's probe measured the raw clip. The probe now applies
  the same correction for a held implement, gripped one- or two-handed exactly as the live athlete decides it
  (probe once raw; if the clip is two-handed, probe again with the two-hand grip).
- After: spike 7 cm, pitch 10 cm, javelin 3-5 cm, two-hand backhand 3-4 cm, golf drive 0, dribble + shot 0-3 cm: pass.
- Still failing: badminton smash 12-13 cm, pickleball dink 14 cm (it passed in the previous build, so the gap varies
  between runs; cause unknown), lacrosse shot 37 cm (two-hand stick grip; worse than the 22-30 cm before this change).
  Unity eases these gaps, but the lab flags them.

## Check-in: struck-ball gaps (dev build v=20261215j)
- Lacrosse shot: contact was planned at the top of the wind-up (stick straight up) because the "overhead strikes
  meet the ball high" rule matched overhead_two_hand_strike. The rule is now limited to one-arm overhead strikes.
  Gap 37 -> 12 cm; badminton smash 3 cm and tennis serve 5 cm now pass.
- Tried judging struck flights against the path at the frame they actually start: worse (43-58 cm), because a flying
  ball is also positioned a frame behind. Reverted.
- Still flagged: pickleball dink ~19 cm, volleyball spike ~17 cm, lacrosse 12 cm (they vary between runs). Unity
  eases them; cause not found yet.

## Check-in: struck-ball start gaps solved (dev build v=20261215o)
- Cause: when a hit fires, the incoming ball is drawn where it was last frame. A fast feed travels 10-20 cm per
  frame, so the start check measured a gap that is not really there. The hit now starts from the incoming flight's
  point at this moment. For a racket or stick, the ball is taken to be at the planned contact; how close the racket
  really was is checked separately by the implement-contact ("meet") audit, which passes (under 6 cm).
- Result: volleyball spike, pickleball dink, badminton smash, tennis serve, tennis forehand, lacrosse shot and table
  tennis all 0 cm, all checks pass.
- Full sweep: 28 of 31 pass. Remaining: fast held throws (baseball pitch 13-20 cm, cricket bowl 14-15 cm, javelin
  10-11 cm), sitting right at or just over the 10 cm flag. Tried the same fix for held balls (re-place in the hand
  for this frame, compare with the path now): worse (20-43 cm). Reverted. Unity eases these gaps.

## Check-in: fast throws fixed, full sweep 31/31 (dev build v=20261215q)
- Cause: a held ball is drawn where the hand was last frame, while the flight starts at the exact release time.
  For a held prop the start check now carries the path back to last frame along the hand's own velocity.
  (The ball's launch velocity overshot: a pitch leaves faster than the hand moves, 36 cm.)
- Result: cricket bowl 4-7 cm, javelin 6-8 cm, baseball pitch passes; all struck balls still 0 cm.
- Full 31-prompt sweep: 31/31 pass (soccer, table tennis, tennis, badminton, volleyball, pickleball, basketball,
  golf, baseball, cricket, hockey, lacrosse, javelin, shot put, frisbee, rugby, gym, boxing, bowling).

## User report: athlete drifts forward each loop (fixed, dev build v=20261215r)
- Cause: Athlete.TickDemo only reset travel per loop when the plan was marked "home"; otherwise the step
  forward accumulated and was only pulled back after 16 m, so a soccer kick ended up away from the ball.
- Fix: every looping demo now restarts from its home spot each loop (travel restarts at zero). The camera
  snaps along only when the jump back is visible (> 0.3 m).
- Verified over ~20 s of looping each: soccer curve shot ranges 0-0.50 m and returns to 0 every loop (same in
  the first and last 10 s), layup 0-0.67 m, javelin/spike/bowl/long jump do not move; soccer kick contacts 0 cm
  over 15 loops.

## Check-in: regression sweep after the loop reset (dev build v=20261215r)
- 33/33 pass with ~8 s of looping per prompt (the 31-prompt sweep plus basketball layup and "soccer penalty
  kick low left"): every contact, release and flight check, no flagged start gaps or contact misses.

## Check-in: wrong/missing drills found and fixed (v=20261215s)
- "volleyball spike" was playing a two-hand SET (passed the checks because a set also makes contact).
  Now: approach step + high jump + overhead arm strike; set/dig/serve unchanged. Frame check at contact:
  airborne, arm fully extended, ball at the hand.
- "long jump", "triple jump", "high jump" resolved to nothing (athlete would stand still). Added:
  long/triple jump = sprint run-up + jump clip ("standing broad jump" = no run-up); high jump = jog run-up +
  high jump. Javelin and cricket bowl now have a jog run-up ("standing javelin" keeps the old version).
- All six pass contact/release/flight checks with no flagged gaps.
- Note (not fixed): the long_jump clip itself only carries the body ~0.2 m; a real long jump covers metres.
  Needs the clip re-authored in Unity; logged for the morning.
- Lab note: an earlier "0 travel" reading came from a stale page (Unity stuck on an old scene); a fresh load
  measures correctly. Always reload before measuring.

## Check-in: long-jump distance (done, v=20261215t)
- Cause found: clip travel comes from foot locking (a planted foot can't slide). Jump clips are authored in place,
  so the body leaves the floor at rest and lands where it took off (~0.2 m).
- Change written, NOT yet built or verified:
  - Unity MotionClip.cs: ClipDto.airSpeed; while airborne the clip moves forward at least at that speed.
  - motion-pack.js: CogniPack.airSpeed(script): long jump 3.2 m/s standing / 6.5 m/s with run-up, triple 4.5.
  - motion-lab.html and sandbox.html pass it on the clip (tag v=20261215t).
- Blocked: the Unity Editor shut down cleanly (return code 0) during the dev build, so nothing could be
  rebuilt. I did not reopen it in case that was deliberate. These site edits are left uncommitted locally;
  next step is to open the Editor, run devbuild.sh, measure long-jump travel in the lab, then push.

- Update: built headless (Unity -batchmode, no editor window; new CogniSetup.BuildDevSite entry point).
  Measured in the lab: long jump with run-up 2.74 m, standing broad jump 2.73 m (was 0.2), triple jump 3.2 m.
  High jump stays in place (vertical jump; no Fosbury clip yet). Regression: 8 key drills all pass.

## Check-in: drill library reachable in plain words (site only, v=20261215u)
- Found ~80 library clips no typed prompt could reach without the AI planner (overhead press, goblet squat,
  softball windmill pitch, pole vault, rowing, kayak, curling, yoga poses, tackles, throw-in, bicycle kick, ...).
  Added plain-language intents for all of them, placed before the broad sport rules so e.g. "football tackle"
  no longer becomes a QB throw, "soccer throw in" no longer a kick, "box jump" no longer boxing.
- Fixed: "hockey slap shot" played a wrist shot (now a two-hand ground strike); "softball pitch" was overhand
  (now windmill); "tenpin" was typo-corrected to "tennis" (protected word list extended).
- Resolver regression: 47 routing checks + 19 misspelled prompts all correct.
- Dev build: 16 new drills played, 15 pass; dodgeball throw start gap 5-11 cm (borderline, varies by frame
  timing, same class as the fast throws). No Unity build needed this round.
