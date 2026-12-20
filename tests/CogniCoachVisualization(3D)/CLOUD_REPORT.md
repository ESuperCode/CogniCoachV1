# Cloud session report (17 Dec 2026, branch `motion-engine-cloud`)

Work done in a cloud container while the user's computer was offline. No Unity project here, so nothing in `Build`/`BuildV2`
was touched; nothing was deployed; `main` was not pushed. `?v=` cache tags were not bumped.
How animations were looked at: see "How it was looked at" below.

## Status
In progress. This file is updated with every push, so it is right whenever the work stops.

## What changed

### Compiler (`worker/src/script.js`)
- **Spins no longer run backwards at every turn.** A looping move whose body keeps turning (spins, the giant swing on the
  high bar) had its last key (-300 deg) joined back to its first (0 deg) the short way, so each turn ended with the body
  winding back 300 degrees in a fraction of a second (head 1,520 m/s2 at the seam of the layback spin). Cycles whose body
  turn, pitch or roll go round now carry on through the seam (`winding()`), the facing sent to Unity never jumps by whole
  turns between frames, and a blend out of a spin takes the short way round.
- **Take-off and touch-down no longer teleport the body.** Where the flight height and the measured ground height
  disagree (long jump landing: 42 cm in one frame) the step is spread over the frames on the flying side
  (`joinFlights()`). Only frames where the airborne weight changes are touched.

- **Feet no longer skate along the floor.** While both feet are on the floor their distance apart cannot change (Unity
  locks a planted foot, so one of them skates). Where it does - a lunge, a stance change, a shuffle, a kendo strike, the
  blend into a wider stance between two lines of a drill - the stepping foot is lifted on a low arc (`liftSteps()`):
  the foot already rising (heel up) steps, else the one that moves more, else the right one (mirrored for left-handers).
  Peak lift 35 % of the step, 3-10 cm; the lift is smoothed so it never starts or stops between two frames. Moves on
  skates, skis, boards and slides glide on purpose and are left alone (`isGlide()` in kit.mjs, stored as `glide: 1`).
  Library motions with sliding feet: 229 -> 44. Cost: about 4 ms more to compile a 190-frame drill.

### Checks (`worker/motions/faults.mjs`, `worker/motions/audit.mjs`, `worker/motions/faults_test.mjs`, `worker/motions/drills.mjs`)
`node --import ./motions/json_hook.mjs motions/audit.mjs [--stats] [names]` measures all 1,126 motions (base database and
worker/motions) in about 12 s for: planted feet sliding, trunk and limb jolts (measured in the body's own heading, so a
steady spin is not a jolt), sudden changes of joint acceleration, loop seams, joints under the floor, knee/elbow/spine/neck
angles beyond human range, moves that hardly move, two hands drifting apart on one implement.

Thresholds, set from the measured spread over the library (`audit.mjs --stats`) and above what correct motions reach:
- planted feet: distance apart may change at most 6 cm while both ankles are within 2.5 cm of the floor;
- trunk (pelvis, chest, head, shoulders, hips) 140 m/s2 (a hard landing reaches about 100); hands, feet, elbows, knees
  900 m/s2 (a fastball hand reaches about 1,000 measured at 30 fps);
- a pop: a joint's acceleration above 150 m/s2 and more than 5 times its value two frames before and after
  (slower onsets are the normal start of a key in a C1 spline: 60-150 m/s2 onsets are everywhere and look fine);
- under the floor 3 cm (water moves exempt); knee -6..162 deg, elbow -8..160, spine lean -70..100, neck nod +-75,
  turn +-95; an action or cycle must move some joint 6 cm; two hands on one implement may drift 5 cm.

**In `npm test` now** (`faults_test.mjs`, about 30 s): (1) eight deliberately broken motions - feet skating apart, the body
jumping 50 cm in one frame, a hand flicked out and back, the body sunk into the floor, a knee bent 40 deg backwards, an
action that does not move, two hands sliding apart on one bar, a landing 35 cm below the flight - must each be caught
(the skating and landing ones also must be fixed by the compiler passes); (2) every one of the 1,126 motions and all
1,089 multi-step sport drills (every sport move with more than one line, so every join between lines) is measured, and
any fault not in `motions/known_faults.json` fails the test. That list only shrinks: `--update` refuses to add entries
unless `--allow-new` is given. It was written once at the start (393 faults in 139 motions and 166 drills: 111 planted
feet, 85 pops, 79 under the floor, 57 trunk jolts, 51 joint range, 10 hardly moving); the sections below say what was
fixed since.

### Known faults from the brief (part 2)
- **Backpedal and shuffle travel.** Re-authored (`motions/footwork.mjs`) so that at every moment one foot is on the floor
  moving against the direction of travel and the other is off it: any foot-lock rule then moves the body. Estimated with
  a foot-lock emulation (`faults.mjs travel()`): backpedal x4 2.35 m back (was 0), shuffle x4 1.05 m sideways, both ways.
  Legs and hips are the move, arms and trunk stay soft so a ball or a guard plays over them as before.
- **Slackline.** The drift came from the free foot of `slackline_balance` dipping to line height, where it is taken for a
  planted foot. It now stays above the line. New `slackline_kneel` (drop knee: front foot and back knee on the line) and
  moves "kneel", "drop knee", "walk and kneel", "kneel and balance". New test: in every slackline move whatever carries
  weight (a foot or a knee at line height) is within 4 cm of the line. "Tightrope" reaches the same sport.
- **Tug of war.** Both hands now hold one straight, level rope at about 0.54 m (hands were at 0.54 and 0.67 m and 9 cm
  apart in depth, so the rope drawn through their middle was above one hand); given in world axes so the lean does not
  tilt it.
- **Sidestroke.** A real scissor kick: knees draw up, the top leg reaches forward and the bottom leg back (feet 1.13 m
  apart, was 0.46 at most), then the legs snap shut and the swimmer glides.
- **Rope climb.** Hand over hand on one vertical line: a holding hand only moves down (the body rises past it), the free
  hand reaches above the other; knees up while pulling, standing on the foot lock while reaching. Hands stay within 5 cm of
  the line (they were 8 cm apart in depth and both moved up and down together).
- **A sport named on its own plays a real move.** The first move of a sport is what plays for "bmx", "ski jumping" and so
  on. New rule in `registry.mjs` (`LEAD`) and a test that every sport's first move visibly moves (exceptions written down:
  yoga, bodybuilding, wingsuit, where holding still is the sport). Now first: ski jumping "full jump" (inrun, take-off,
  flight, telemark landing); BMX racing "race" (gate start, pump track); BMX freestyle "hop and tabletop"; mountain biking
  "trail ride" (pump, drop); snowboarding, sandboarding, mountainboarding a carve; kung fu "form"; fencing "advance
  lunge"; kendo "men strike"; body surfing "catch a wave"; windsurfing "pump and sail"; rifle, pistol, crossbow and
  shooting "raise and aim"; paintball "run and shoot".
- **BMX elbows.** In the crouch the hands were pulled back to the shoulders (elbows folded to 166 deg); the bars now stay in
  front as the hips sink (about 100 deg).
- **Repeats of held poses.** A pose given `times=` does nothing (it was "sail: windsurf_sail(times=2)", standing still).
  Now a test. `windsurf_sail` became a cycle (riding the chop, sheeting in and out); "superman hold", "mount drill",
  "pole vault run and plant" fixed.
- **Horse riding at a walk and sitting trot** hardly moved (2.7 and 3.0 cm); the seat now follows the horse (about 5 cm).

### Prompt understanding (local resolver, `motion-pack.js`)
Tried varied prompts through the page's own resolver (no AI call). Fixed, each now a case in `test/routing.mjs` (PHRASED):
- **Left-handed** ("left handed golf swing", "lefty baseball swing", "left-footed penalty kick", "southpaw jab cross")
  played right-handed. Now the handedness words are taken out and every motion of the script gets `side=left`
  (a side said for one step stays). "Southpaw" with no sport means boxing.
- **Steps listed with commas** ("soccer dribble, pass, then shoot") lost the middle step; commas now part steps when
  the request is a sequence.
- **A count said first** ("do 3 push ups then a plank", "5 burpees") was lost; it is now a count, except in names that
  start with a number ("four square", "two hand chest pass") or distances ("run 5 laps").
- **Bare "sculling"** now plays the rowing stroke (the sport); "sculling in the pool", "swimming sculling" and
  synchronized swimming keep the swimmer's sculling; "rowing sculling" no longer falls to the swimmer's.
- Second round: "three point shot" (was a blowgun shot) is a jump shot; "jab cross" and "jab, cross, hook" keep every
  punch; "left hand dribble", "kick with your left foot" mirror. Then about 230 more prompts over 60 sports were run;
  wrong ones fixed and added as cases: floater, bicycle kick typed badly (was cycling), goalie punch (was a kick),
  quarterback dropback (was a goalball throw), pickoff, yorker (was a cover drive), breaststroke turn, archery release,
  bunt for a hit (was a swing), switch hitter from the left side, rise ball, curveball / changeup / knuckleball (were
  nothing), hit a curveball, first baseman stretch ("baseman" was corrected to "batsman"), double play turn and relay
  throw (was a relay baton), tip in, skyhook, step back three, chip and run (was a jog), tee shot with a driver (was a
  kick), nutmeg, throw in then sprint (lost the throw in), dive save left, penalty save (was a kick), kickboard.
- Seen and left: "uneven bars kip" plays a giant (no kip motion), "tap dance" plays a hip hop bounce, "pass and move"
  plays the pass only, "chip shot over the keeper" plays a full instep kick.

### Gear that drew nothing
`dance_heels` (6 cm heeled dance shoe), `flag_rag` (rag tucked at the back of the waistband) and `swim_float` (44 x 30 cm
kickboard in both hands) now draw. New check in `test/gear.mjs`: every gear id fitted to a plain walk draws something
(three that only draw for their own move are listed with the reason); shown to catch an empty `swim_float`. None of
the three is given to a sport yet (no move holds a kickboard with straight arms).

### Two hands on one implement (grip pass)
New compiler pass `keepGrip` in `src/script.js`: in moves where both hands hold one rigid implement (`kit.mjs isGrip`:
33 motions, bats, clubs, sticks, swords, bars and handles) the lead hand keeps its path and the other hand is put back on
the line through both at the hold's typical distance, the arm reaching it with an analytic two-bone solve (shoulder turn
plus elbow bend); where that arm is already straight the lead hand comes the rest of the way; the correction is faded
where the hands part to let go, bridged over a few frames where they part by mistake, and smoothed so nothing jumps.
A reach that would swing the elbow round further than the hand moves is not taken. Results (largest drift of the gap
between the hands during the hold): golf bunker shot 18.7 cm to under 1 cm,
kendo strikes 6 to 8 down to under 1, hockey slap shot, softball slap, wakeboard start, sword cut all under 1 cm.
Left on purpose (listed in `kit.mjs`): ax chop and bunt (a hand slides along the handle), stickhandling and lacrosse
shots (the top hand slides), hurley strike, axe throw, caber toss (let go), windsurf uphaul (hand over hand), fishing
reel, ball catches and passes, and the five cricket shots (their keys throw the bottom hand about 20 cm off the bat
for 2 to 3 frames at contact; held on, the arm went 10 cm through the body, which `check.mjs` caught: the keys need
re-authoring).
New check in `faults_test.mjs`: every grip motion, right and left handed, holds within 5 cm; shown to catch a
bunker shot compiled without the pass. Still over, recorded with their drift (may only go down) and why: wrist shot and push pass (7 and 10 cm: top arm straight at full reach), hammer throw and two-handed backhand (9 and 10 cm:
one hand comes off at the finish).

### Flights clear the floor
A flight authored with its height still at the floor (a jumping jack's feet moving apart at take-off) left the feet
skating on the floor while "in the air". In `buildFrames` the feet now clear the floor by up to 4 cm as the body goes
up (only an upright, standing body, only as far as the clearance: a dive, a roll, a prone landing or feet in a boat are
left to their own height; a version that also lifted sunken feet fixed 115 faults but made 10 to 30 new jolts in prone
and rolling moves, so it was not kept). Fixed: jumping jack, cross jacks, straddle jump and 6 more; known faults 376 to
367.

### Static stand-ins (part 3, survey)
Every sport move whose script is only stances, crouches or holds: 21, and each is a real held moment of its sport (a
bowls player crouching to read the jack, a shooter lowering to breathe, a sumo crouch), not a stand-in for a skill.
The fault check's "hardly moves" list: 8 motions, 7 are held by nature (archery draw, track stand, calf raises,
shrugs, wrist curls, squat pulses, BMX manual); `tent_peg_gallop` was a real fault (5 cm of seat at a gallop) and now
rides the gallop (10 cm). The sport-lead rule above already removed the static poses that played for a sport's name.

### Own moves for sports that borrowed general ones (part 4)
New file `worker/motions/sports_own.mjs` (loaded last): 10 motions, each a distinct skill, each looked at on a stick
sheet: paintball bunker peek, snake crawl, pod reload; scuba frog kick, mask clear, regulator recovery, helicopter turn;
speargun aim and shot, speargun load. With drills these give paintball 10, scuba diving 10, snorkeling 10 and
spearfishing 12 of their own moves. Then juggling (reverse cascade, claw catches, shower, under the leg, behind
the back, flash; the drawn balls follow the hands, so they pass hand to hand in every one) and hula hoop (on one leg,
arm waves, half squat; all keep the hoop at the waist, where gear.js draws it), chess (capture, castling, thinking,
scoresheet, handshake, resigning, promotion, a draughts double jump) and esports (flick shot, key combo, controller,
headset callout, clutch lean, win). Seated chess and esports moves had their feet 8 cm through the floor (seat height
too low for the leg); the seat now sits 8 cm higher, which also cleared 4 known faults (chess_move, esports_play and
two chess drills). Skydiving: exit, backloop, wave off, altimeter check, sit fly, head down (the backloop first put
the head through the floor; the body now rises through the loop as a flipping body does round its middle).
Footgolf: reading the green, and footgolf drills built from the real kicks. Paragliding: big ears, speed bar, wing
check, weight shift, spiral dive, ground handling (kiting the wing). Kite flying: launch, sport-kite figure eight,
dive and pull-up, reeling in. Unicycling: idling, riding backwards, hop, turn. Pogo: high bounce, turning bounce, one
foot. Yo-yo: sleeper, walk the dog, around the world, rock the baby, loop the loop. Hopscotch: picking up the stone on one
foot (now also what "pick up the stone" plays). Tag games: freeze, flag grab; "freeze tag", "chain tag", "playing tag"
and the like now reach tag games (they went to kabaddi's raid touch). Four square: drills from its real hits. Twelve of
the new moves are now in the routing tests. Pole dancing: chair spin, back hook spin, climb, body wave. Aerial
silks: foot lock, split, Russian climb. Tetherball, slamball and throwball: drills from their real skills. Scootering: brake, carve, downhill tuck. Foosball:
pull shot, goalie block, pass. A `speargun` is drawn in `gear.js` for the spearfishing moves.
Four first drafts of drills were caught by the fault check (a float joined to a frog kick or a load jolted the trunk;
a peek mirrored in place slid the planted foot) and were replaced with joins that flow.

### Known faults fixed at the cause (part 3, continued)
- `plank_jacks` (feet slid 39 cm apart and back along the floor): re-authored in `gym.mjs` from the push-up helper,
  the feet now hop out and in.
- `decline_push_up` (hands 10 cm through the floor): the push-up helper put the hands a fixed 8 cm too low for a
  hand on the floor; the helper now takes the hand height, and the decline push-up's shoulder heights were re-measured
  so the hands stay planted (within 2.4 cm) through the whole rep.

### Blends between moves: which way round an arm turns
The pair check (random two-move joins) caught `surf_snap` then `defensive_wall` with an arm 6 cm into the body for
one frame. Cause: each joint's blend picked, frame by frame, whichever way round followed on from the last frame; that
can lock onto the long way round, and the pose then jumped to the short way on the last frame. Only switching to "keep
the target's sign" made other joins worse (7 of 2000 pairs, up to 17 cm), because the long way sometimes does keep an
arm clear of the trunk. Now the arm route planner, which already tried waypoints for an arm that would pass through
the body, also tries both ways of turning with and without each waypoint, and keeps the one that stays out of the
body. 2000 random pairs: 1 bad before, 0 now; `npm test` now runs 2000 pairs instead of 400 (12 s).
Also: a line shorter than the blend into it (a held pose given no time) now lasts until the blend is done.

### Sport move lists are checked in npm test
`motions/sports_check.mjs` (every sport's moves name known motions, gear exists, at least 20 moves) was not part of
`npm test`, so a move whose name had a comma ("throw, hop and pick up") turned silently into a broken script; the fault
check only caught it by luck. It now runs in `npm test` (with `--quiet`), and a move name with characters the parser
cannot read is reported as a problem.

### Grip width the same alone and in a drill
The pair check (400 random two-move joins) caught `vertical_two_hand_swing` then `catcher_crouch` pushing an arm 5 cm
into the body. Cause: the grip pass took the hands' width from the whole held span, and the still end hold (present
only when the move is last) changed it. The width now comes from the move without its end hold, so every two-handed
move holds one width wherever it plays. Side effect, written in `faults_test.mjs`: push_pass and two_hand_backhand,
measured alone, drift 0.3 and 1.5 cm more into their end pose (both were already listed for letting go at the finish).
A later pair (`backward_skating` then `upright_row`) showed the deeper cause: holding the hands together can pull an
arm into the body. A survey of the captured (base) motions found 7, all two-handed, 3 to 5 cm in. Now the grip pass
takes, frame by frame, only as much of its correction as keeps the arms within the 3 cm the compile report allows (or
no deeper than the authored pose), and that share changes smoothly over time. All 7 are now at or under about 3 cm.
`upright_row` itself was re-authored (`gym.mjs`): the captured one hung the hands inside the thighs and its elbows
never led; now the bar hangs in front of the thighs and the elbows rise high and out. `low_two_hand_swing` now drifts
5.8 cm apart at the bottom instead of going through the hips; written down in `faults_test.mjs`, needs re-authoring.

## Needs to be watched in the real 3D player
| Prompt to type | What to look for |
| --- | --- |
| `figure skating layback spin` | the spin turns one way steadily, no rewind each turn |
| `figure skating scratch spin` | same |
| `high bar` | the giant swing goes round the bar without swinging back at the top |
| `long jump` | the landing comes down into the sand, no one-frame drop |
| `lunge` | the right foot steps forward off the floor (about 10 cm) and back; the left stays planted |
| `fencing lunge`, `kendo men strike`, `karate lunge punch` | the front foot steps instead of gliding |
| `walk`, `shuffle`, `badminton net shot` | feet step, no skating at toe-off |
| `figure skating scratch spin`, `snowboard carve` | skates and boards still glide (left alone on purpose) |
| `backpedal`, `defensive shuffle`, `shuffle left` | the athlete actually moves back / sideways, feet do not slide |
| `slackline kneel`, `slackline balance`, `tightrope walk` | stays on the line; the free foot never lands beside it |
| `tug of war` | rope at hip height, through both hands, level |
| `sidestroke` | legs open wide and snap shut |
| `rope climb` | hands hand-over-hand on the rope, body rises |
| `swim with a kickboard`, `salsa`, `capture the flag` | board held out front; heeled shoes; rag at the waist |
| `golf bunker shot`, `kendo men strike`, `hockey slap shot` | both hands stay on the club, sword, stick |
| `tent pegging` | the rider moves with the gallop |
| `left handed golf swing`, `southpaw jab cross`, `sculling` | mirrored swing and stance; a rowing stroke |
| `scooter brake`, `scooter carve`, `foosball pull shot`, `foosball goalie` | deck stays under the feet; table at the hands |
| `pole dancing chair spin`, `pole climb`, `aerial silks foot lock`, `aerial silks split` | carried round the pole; silk through the hands |
| `hopscotch pick up`, `freeze tag`, `capture the flag grab the flag` | one foot stays up while bending; arms out wide and still |
| `unicycle idle`, `unicycle backwards`, `pogo high bounce`, `yo-yo walk the dog`, `yo-yo around the world`, `upright row` | wheel and pogo stick under the feet; yo-yo string from the right hand; the bar rises with elbows high |
| `paragliding big ears`, `paraglider spiral dive`, `kite flying figure eight`, `fly a kite and reel it in` | wing drawn over the flying moves; kite line still in the hands |
| `skydiving backloop`, `skydiving exit`, `skydiving head down`, `footgolf read the green` | the loop turns over backwards once; head-down stays upside down |
| `chess castling`, `chess resign`, `esports flick shot`, `esports controller play` | sitting on the chair, feet on the floor; table and desk still at the hands |
| `juggling reverse cascade`, `juggle behind the back`, `juggling under the leg`, `hula hoop on one leg`, `hula hoop arm waves` | balls still pass between the hands; the hoop stays round the waist |
| `paintball bunker peek`, `paintball snake crawl`, `scuba frog kick`, `scuba mask clear`, `spearfishing aim and shoot` | the new moves read as the skill; speargun in hand for spearfishing |
| `ski jumping`, `bmx`, `bmx freestyle`, `mountain biking`, `kendo`, `fencing`, `kung fu`, `snowboarding`, `windsurfing`, `rifle shooting` | the sport's real move plays, not a held stance |

## Needs Unity
- Nothing yet.

## Unfinished
- **Visual check: stick-figure contact sheets, not the 3D player.** Headless Chromium with SwiftShader WebGL does load
  the Unity build (about 110 s), but `lab_grid.js` did not finish 8 prompts in 15 minutes (screenshots of the canvas
  time out), so it was dropped. Instead, contact sheets from the compiled joint positions (7 frames, front and side,
  left limbs blue, right red) were made for everything in the watch table and every motion added in this round; walks,
  lunges, stance changes and footwork were looked at for marching from the step pass and none was seen (steps lift only
  the moving foot, and only a few cm). The 3D player still needs watching for gear and props.
- **361 known faults** remain in `motions/known_faults.json` (planted-foot slides 110, sudden jumps 85, limb under the
  floor 79, trunk accelerations 57, joint range 38, still 7). The list can only shrink.
- **49 sports still fill up with general training moves** (257 of 306 have 20 of their own). Paintball, scuba diving,
  snorkeling, spearfishing, juggling, hula hoop, chess, esports, skydiving, footgolf, paragliding, kite flying, unicycling, pogo and yo-yo done this round; next by how
  often they are played: drone racing, hang gliding, wing foiling and the rest listed by
  `motions/coverage.mjs`.
- **Kickboard, dance heels, flag rag** are now used: dance heels for salsa, waltz, chasse and dance hold; the flag rag
  on tag games and capture the flag. The kickboard: the Unity side already has a `kickboard` prop held in both hands
  for flutter and dolphin kicks, so `swim_float` is not added on top (it would draw a second board); instead a new
  `kickboard_kick` motion (arms straight out in front holding the board, head up, flutter kick) plays for "kickboard"
  prompts and swimming's new "kickboard kick" and "kickboard drill" moves, and gets that prop.
- **Needs Unity:** nothing found that the web side could not fix.

## Local session (17 Dec 2026, evening): watched in the real 3D player, long drills
Watched the whole "Needs to be watched" table in the Unity WebGL player (headless Edge with GPU WebGL driving
`lab_grid.js`; contact sheets of 4 frames per prompt), right- and left-handed. Lunges lift the stepping foot about
10 cm (no marching); skates and boards glide.

Fixed from watching:
- "walk" played `horse_walk` and "lunge" `fencing_lunge` (also wrong on `main`): a move name that sports play with
  different motions is no longer owned by one sport, and plain words play the general move.
- Left-handed golf met the ball at frame 1: the page took the hand from the Hand menu only. `CogniPack.sideOf` now
  reads the hand from the script (all non-stance lines `side=left`), for `clip.mirror`, SwingPlan and the sandbox.
- Skydiving: the canopy opened in every move (`c.only` replaces `c.windows` for "if it happens" gear).
- Paintball: the marker was a 1.3 m shotgun; now a paintball marker (body, barrel, hopper, tank) along the forearm.
- Speargun pointed at the sky; it now points along the aim.
- Ski jumping: skis stood vertical in flight (the rig has no ankle pitch). New `rlevel`/`llevel` anchors in
  `GearRig.cs` (the sole, turned only with the athlete); the skis sit on them, flat on the snow, tips up 10 deg and
  opened in a V in the air. **Needs the new Unity build** (made in this session).

Long written drills (several sentences, no sport named) through the local resolver, 26 of them in
`worker/test/long_drills_2.txt`, checked in `test/routing.mjs` (each must play its key moves and no other sport's):
- Sentences are steps; "this improves..." and "repeat/rest" sentences are dropped; body cues after "with/keeping"
  are dropped when the step stands alone.
- The sport is read from its words (`CUES`: "fighting stance, jab, uppercut" is boxing, "puck, top of the circle"
  hockey, "blade, slide, feather" rowing, 18 sports), then from gear, then from the steps' own moves.
- A step whose motion only other sports use is replaced by its plain words or dropped (`foreign`).
- Field words are not moves: "18-yard box", "batter's box", "bow side", "on the snap".
- Everyday drill English no longer gets "spell-corrected" ("come" became "cone", "link" "dink", "unrack" "track").
- The same move written as several sentences plays once ("take the catch... drive... draw the handle").
- "left-handed" inside one step mirrors that step only.
- "bodyweight squats" / "air squat" play `squat`, not the barbell `back_squat`; "jab step" brings no punching bag.
- `test/run_tests.mjs` falls back to the unbundled sources when esbuild is not installed (CI still bundles).
- A written drill for a left-handed athlete ("I am a left-handed player", "as a southpaw") plays left-handed throughout.
- A goalkeeper's "set position" is the keeper's stance; "dive to your left" a keeper's side dive.
- Gear for a written drill comes from the sport its words say ("backhand" in a hockey drill brought a tennis racket,
  "pull up for a jump shot" a pull-up bar). The spelling fixer turned "shooter" into "snooker" (billiards in a keeper
  drill): sports roles and everyday drill words are now protected, and routing.mjs checks that no drill word changes.
- Headless lab runner: Edge GPU/renderer processes outlived the tree kill and held the CPU at 100% (which also made a
  Unity build hang); every process with the run's profile folder is now stopped on exit.

New Unity dev build (`BuildV2`, cache tag `?v=20261217h`) with the `rlevel`/`llevel` anchors; ski jumping watched on it:
flat on the snow, level and in a V in flight. Alpine and cross-country skis unchanged.

Still open: in a drill that both blocks and digs ("jump to block... dig the next ball to the setter"), the ball plan
treats the dig as a return over the blocking net and flags "no return clears the net"; the planner needs to know which
line each contact belongs to.
- Live AI test (6 prompts, 9 s apart): boxing combo, keeper dive and throw, rowing stroke, ski jump right; the
  planner returned a right-handed drill for "I am a left-handed player...". The page now mirrors a planner script that
  names no side when the words make the athlete left-handed (`CogniPack.leftAthlete`, `choosePlan`). Tag 20261217i.
- Volleyball block and dig: the dig in a blocking drill is planned as a pass up to the setter (no net to clear); a
  block contact is taken near the top of the jump; "block and dig" now jumps for the block. Still open: in the short
  "volleyball block and dig" the fed ball reaches the floor before the dig and ends at the hip (feed timing). Tag 20261217j.

## Session of 2026-12-19/20: the scene, places, venues, outfits, people

Asked: think big; every example the user gave stands for a class to be fixed with a system.

Places and distances (`CogniPack.placement`, `withoutPlace`; engine `PLACE`, `goalPoint`, `shiftCourt`)
- One reader for where the athlete is: numbers with units ("40 meters from the goal", "from 25 yards out", "5 yards from
  the net", word numbers), sides ("on the left side", "from the right wing", "tight angle"), and named spots with their
  sport ("edge of the box", "penalty spot", "top of the key", "corner three", "elbow", "halfway line", "at the net").
  Travel distances are not places ("sprint 40 yards", "swim 50 meters", "breaststroke for 25 meters", "a 20 yard pass").
- The engine sets the goal, hoop, posts or net that far from the shot and turns it so the athlete stands off its centre
  line by the angle said. Every goal shot (kicked, thrown, headed) now aims on the goal's own axes (`goalPoint`), so a
  turned goal is aimed at as it stands. Long shots that no flat kick reaches go higher and harder.
- Check: "the X is N m away, not the M m said".
- The place words are taken out of the move ("block at the net" was a lineman's block); "from a corner kick", "off a
  cross" say where the ball comes from, not the move.

Sports said by their words (`SAYS_SPORT`)
- Short prompts that never name the sport: volleyball ("dig the tip", "middle blocker", "serve receive", "pass, set,
  spike"), soccer ("top corner", "cross the ball", "into the box", "header", "dribble with your feet"), ultimate
  ("huck", "flick", "cutter"), American football ("spiral", "receiver", "line of scrimmage"), tennis ("deuce court").
- A movement verb in one step ("then sprint back on defense") no longer names the sport of the whole drill (the pass
  and the layup had become sprints).
- A named sport's request that resolved to another sport's skill ("penalty shot in hockey" was a soccer kick) plays the
  sport's own move for the action; gym training moves count for every sport.
- Short lists ("dribble, pass, shoot", "squat, lunge and push up") play every item; a bare "pass" is a ball pass.

Venues (`gear.js` PLAYED_ON, engine check)
- Full 105 x 68 soccer pitch, both ends marked. New: ultimate (37 x 100, end zones, brick marks), archery range, disc
  golf, croquet lawn, bowling green, polo field, kabaddi and kho-kho courts, cornhole, horseshoes, and a park field for
  the other lawn games. A sport over a borrowed net (platform tennis over a tennis net) gets its own court distance.
- Check: "the athlete stands off the X" / "the target stands off the X" for every laid court or pitch. Sweep of all 306
  sports: 8 issues, all fixed (platform tennis court, quadball field, bowling lane check, goalball and crossminton
  receivers, naginata has no ball).

Loop reset (Unity `Stations.Own`, `Executor`)
- Cones, hurdles, tyres, sleds and dummies were spawned as loose props that did not belong to their station, so every
  loop left another set. Everything a station spawns now belongs to it; the clear step and every loop restart also put
  the yard's props back and remove loose balls.
- Cones stand where the athlete turns (`turnPoints`): inside a cut, just past a turn-back. "Weave through cones" is a
  run with alternating cuts.

Throws: a release never comes before the wind-up ends (the hand farthest back along the throw); check "the X leaves
the hand before the throwing arm comes through". Serves: the athlete's own toss only when the move is a serve.

Swimming: the swimmer travels at the stroke's pace (`swimSlide`), resetting each loop.

Outfits (`CogniGear.outfit`, Unity `AthleteBody.Dress`)
- In the water: bare feet, a swimsuit, cap, toes pointed 70 degrees. Barefoot: martial arts, gymnastics, beach and sand
  sports, kabaddi, kho-kho. Studs under the shoes for field sports, spikes for track. Pointed toes in the air for
  gymnastics, trampoline, diving, ballet, figure skating. A gi for judo/karate/BJJ, bare top for boxing and sumo.

People (Unity `FigureDto`, engine `crewFigures`)
- A pass's receiver is a second full athlete that waits ready and catches as the ball arrives (was a static dummy).
  Every figure restarts with the loop.

Later the same night (watched in the dev build)
- Opponents from the words: a keeper (yellow) set in the goal a shot is aimed at, diving to the side the shot goes and
  a beat late; a defender (white) two metres in front in a defensive stance. Every extra person now runs on the
  drill's clock, so pausing, scrubbing and looping keep them in step.
- Long flights (over 25 m: a huck, a deep pass, a long kick; not a rally stroke) get a camera that swings behind the
  thrower and travels with the ball to the catch, then returns; a drag by the user takes the camera back at once.
- Distance words: a huck, a bomb or a long pass goes 40 m, a hail mary 50 m, a dump or a give-and-go 6 m.
- Wrists: a wrist bone on each forearm, driven by the forearm's own acceleration (the hand lags on the way through and
  snaps after), held nearly firm on a two-handed grip.
- The spelling fixer turned 40 everyday words into move words ("shot past the goalie" became "pass the goalie", a
  passing drill with no goal; "though" became "touch", "list" "lift", "tips" "dips", "year" "bear"). It now knows 1,300
  everyday English words and leaves them alone; routing.mjs checks all of them and that real typos are still fixed.
- The planner read the motion script as part of the words when a page passed it as the title ("hand_dribble" picked the
  relay kit: a running track and no ball for "dribble then shoot"). Script syntax is taken out of the words first.
- "touch it" / "touch the cone" after a sprint is a touch at the turn, not a ball touch; a guessed sport with no ball
  skill (sprinting) no longer turns "then shoot" into a sprint start; a "shuttle run" is not badminton.
- A planner exception made the page alert(), which froze headless test runs for good; the runner now catches alerts and
  reports page errors.
- Sweep of all 306 sports: 1 issue (bowling pins counted as off the laid floor: the lane is its own surface), fixed.
- A drill's loop now lasts until its last ball lands and is caught (`CogniPack.extendClip`): a 60 m huck flies longer
  than the throw takes, so the catch used to be cut off by the loop. The added time eases the athlete back to the
  opening stance, which also smooths the loop seam. After a long chase the camera cuts back to the athlete.
- More coach phrases: "pull up for a jumper" (a jump shot, not a pull-up), "spike the ball cross court", "backhand
  down the line" (direction words are aim, not moves), "dive to save a shot low to your left", "off the screen" /
  "off the catch" (where the ball comes from), "40 yard dash", "shoot first time"; "middle hitter" is volleyball, not
  baseball. Cache tag 20261220a, then 20261220b, then 20261220c.
- Turning round is real now. A turn (`turn`, `pivot_turn`, `drag_back_turn`) leaves the body facing its new way for every
  line after it; before, the next line snapped the facing back, so "sprint back" kept running forward. The resolver
  writes the turn whenever the words go back ("sprint back", "to the cone and back", "return to the start"). After a
  touch the turn is part of the touch (`shuttle_touch + turn(deg=180)`). A cone stands at every turn-back and one at
  every cut of a weave. "Weave through 5 cones" now means 5 cones and 5 cuts, with a stride between them.
  `worker/dist/motion-compiler.js` was edited to match `src/script.js` (no esbuild here), and its frames were checked
  to be identical.
- Live AI scripts are checked like library ones. A throw's release is looked for inside the script line that throws,
  never in a run-up before it. A distance throw (a huck) is the flattest one a player can make (at most 1.7 times the
  implement's normal speed, 30 m/s at most), not a 40 m/s line drive. Flights may last 6 s. A release or contact needs
  at most 0.25 s of follow-through after it, not 5% of a long drill. Drill words with no matching motion in the plan
  (weave, carioca, backpedal, shuffle, high knees, butt kicks, bear crawl, box jumps, burpees) make the lab use the
  library motion.
- An AI plan whose words go back ("sprint back", "to the cone and back", "return to the start") but which never turns
  is replaced by the library motion, which turns (checked live: the AI wrote run / touch_low / run).

# 20 Dec 2026: lag, loading, fingers and wrists, two people

## Lag while playing
- Unity project moved from URP to the built-in renderer (same lights, materials and shadows), flat things built from plain
  boxes, still equipment merged into one mesh, hands skinned as one mesh. Draw calls per frame 67-150 -> 29-53; page work
  per frame 10-12 ms -> 7-8.5 ms; with the GPU 15.5-18.8 ms -> 11.5-14.5 ms (development build, 960x600).
- `AdaptiveQuality.cs`: a slow computer draws fewer pixels (canvas 1 / .85 / .72 / .6) instead of dropping frames; screens
  above 100 Hz are not chased; a paused scene redraws rarely. The page caps the pixel ratio at 1.5 and puts Unity to sleep
  in a hidden tab or off the screen (`motion-client.js`).

## Loading
- Unity starts with the first motion (or the first letter typed), next to the AI request, and stays up for later ones.
  Its files are prefetched while the page is idle. `motion-lab.html?load=1` starts it with the page (tests).
- The yard, its props and the built-in clips are only built for the sandbox's free play; a drill builds what it uses.
- `node worker/strip_names.mjs BuildV2/Builds.wasm` after every build: the debug names come out of the development wasm (49 -> 34 MB; about 9 MB compressed).

## Generation
- The model's answer is streamed: the plan goes to the page as soon as script, partner, camera and flight are written; the
  cues follow on a second line (`stream: true`, NDJSON). `prompt_cache_key` keeps the instructions warm. The page keeps the
  last 40 plans (repeat requests need no call). The sport's own form of a move ("fencing_lunge" for "lunge") no longer
  triggers a second model call. The frames box is filled only when opened.

## Fingers and wrists (`hands.js`)
- 15 finger joints a hand and a real wrist, for every motion: snaps and follow-throughs on throws, shots and strikes,
  planted palms flat on the floor, grips that close on what is held, open hands after a release.
- By script: `hands(both=fist)`, `hands(right=point, left=relaxed)`, `hands(both=fist, times=4)`,
  `hands(wrist=circle|snap|wave|back|bent|straight, times=3)`. By words: "make a fist", "spread your fingers", "point at
  the target", "wrist circles", "thumbs up". The AI knows the syntax too.

## Two people (`partner.js`, `secondPerson()` in cogni-engine.js)
- "Two people fencing", "spar with a partner", "a tennis rally", "two people doing push ups" (up to four). In a duel the
  second person answers line by line (lunge -> parry, jab -> parry, cross -> slip, advance -> retreat) or plays the AI's
  `partner_script`; both clips are measured and they stand exactly as far apart as they reach. In net games the second
  player hits the ball the athlete receives. Otherwise they do the drill side by side, each with their own equipment.

## Measured live (cognicoachai.com, real AI, development build)
- Cold page to a playing two-person drill 7.2 s; later requests 1.6-3.3 s in all (the AI call 1.3-2.5 s).

## Accessibility
- axe: 0 violations on the lab (idle and with the frames box open). Both pages fit 320 px: the viewer takes the screen's
  width at 960:600 shape. A motion plays even with reduced motion set (Windows sets it whenever its
  animation effects are off, and a paused start looked broken); Pause stops it at any time.

## Passes and throws at the asked distance
- The distance a coach or the AI asks for is now kept for every kind of pass: a ground pass's receiver stands where it was
  asked (every ground pass used to stop at 11 m), a spinning disc is aimed with its spin (a 60 m huck flew 69 m), and the
  field is laid so the receiver stands on it (a long huck starts from further back, a football field grows to the pass,
  a pitch with no goal in the drill is turned so the pass stays on it). Receivers further than 16 m are seen over the
  athlete's shoulder; nearer ones are framed with room for their arms.

## Still open
- Cones of a long weave drift sideways (about 1.8 m over five cuts).
- A release build (smaller, faster) waits for the user's word.

## Checks added
- `worker/test/hands_partner.mjs` (in `npm test`): 3,800 checks over every library motion.
