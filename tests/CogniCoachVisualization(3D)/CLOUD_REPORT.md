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

## Needs Unity
- Nothing yet.

## Unfinished
- See the list of tasks in the session brief; this section is filled in as work ends.
