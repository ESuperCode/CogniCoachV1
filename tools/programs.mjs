// Training programs: multi-week plans the coach follows (scripts/programs.js) and one static page each
// (program-<id>.html, built by tools/build-programs.mjs, run from tools/build-drills.mjs).
//
// A program is phases; each phase lasts `weeks` weeks and repeats its `days` every week, so
// days.length must equal perWeek. Session order: week 1 day 1, week 1 day 2, ... Progress counts
// finished sessions, not calendar days, so a missed day never breaks the plan.
//   sport   'any' or a key of SPORTS in build-drills.mjs
//   fits    for 'any' programs: the sport pages that link to it (default: all)
//   tests   ids from scripts/benchmarks.js to measure at the start and the end
//   focus   what goes in the Quick Start focus field (the AI coach builds drills for it)
//   work    the key work, shown on the page and sent to the AI coach with every drill request
//   drills  library drills 'sport:id' that fit the session (linked on the page; checked at build time)
//   timer   optional interval-timer preset for the session { work, rest, rounds }
export default [
  {
    id: 'vertical-jump', tests: ['vertical-jump', 'broad-jump'], name: 'Vertical Jump Program', sport: 'any', fits: ['basketball', 'volleyball', 'football', 'rugby', 'soccer', 'lacrosse'], level: 'Intermediate', perWeek: 3,
    headline: 'Jump higher in six weeks',
    summary: 'Learn to land, build the leg strength to jump on, then turn it into spring. Three sessions a week, about 35 to 40 minutes, no gym needed.',
    who: 'Basketball and volleyball players, high jumpers and anyone who wants more spring. You should be able to do 10 bodyweight squats with good form. Skip jump days when your legs are sore from games.',
    gear: 'Open space and a wall; a sturdy box or step helps',
    phases: [
      { name: 'Foundation', weeks: 2, about: 'Landing mechanics, ankle spring and basic leg strength. Every landing should be soft and quiet before jumps get bigger.',
        days: [
          { title: 'Landing and strength', focus: 'Jumping and landing', minutes: 35,
            work: ['Snap-down landings 3 x 5', 'Squat jumps 3 x 6, stick every landing', 'Split squats 3 x 8 per leg', 'Glute bridge march 3 x 10'],
            drills: ['general:jump-and-land', 'general:split-squats', 'general:glute-bridge-march'] },
          { title: 'Ankle spring and core', focus: 'Ankle spring and core strength', minutes: 30,
            work: ['Pogo jumps 3 x 20', 'Slow calf raises 3 x 15', 'Front plank 3 x 30 s', 'Side plank 2 x 20 s per side'],
            drills: ['general:pogo-jumps', 'general:core-stability'] },
          { title: 'Power basics', focus: 'Explosive power', minutes: 35,
            work: ['Broad jump and stick 4 x 3', 'Lateral bounds 3 x 5 per side, stick each one', 'Split squats 2 x 10 per leg', 'Short sprints 4 x 10 m'],
            drills: ['general:broad-jump-stick', 'general:lateral-shuffles', 'general:acceleration-sprints'] }
        ] },
      { name: 'Strength and power', weeks: 2, about: 'Harder strength work and faster, reactive jumps. Rest fully between jump sets: quality beats quantity.',
        days: [
          { title: 'Strength for jumping', focus: 'Leg strength for jumping', minutes: 40,
            work: ['Rear-foot-elevated split squats 3 x 8 per leg', 'Single-leg glute bridges 3 x 8 per leg', 'Squat jumps 4 x 5 with full rest', 'Pogo jumps 2 x 20'],
            drills: ['general:split-squats', 'general:glute-bridge-march', 'general:pogo-jumps'] },
          { title: 'Reactive jumps', focus: 'Reactive jumping', minutes: 35,
            work: ['Pogo jumps 3 x 20, then single-leg 2 x 10', 'Line hops forward and back 4 x 10 s', 'Tuck jumps 3 x 5', 'Plank with reach 3 x 8'],
            drills: ['general:pogo-jumps', 'general:jump-and-land', 'general:core-stability'] },
          { title: 'Approach jumps', focus: 'Approach and maximum jumps', minutes: 40,
            work: ['Two-step approach jumps 5 x 3, reach for a target', 'Broad jump into vertical jump 4 x 3', 'Step-up jumps 3 x 5 per leg', 'Flying sprints 3 reps'],
            drills: ['volleyball:approach-jumps', 'general:broad-jump-stick', 'general:flying-sprints'] }
        ] },
      { name: 'Peak and test', weeks: 2, about: 'Fewer, maximum-effort jumps with full rest so you feel springy. Test your jump at the end of week 6 and compare it with week 1.',
        days: [
          { title: 'Max-intent jumps', focus: 'Maximum vertical jump', minutes: 35,
            work: ['Approach jumps 6 x 2, full rest, maximum effort', 'Drop from a low step into a jump 3 x 4', 'Split squat jumps 3 x 4 per leg', 'Wall reach jump: best of 3, write it down'],
            drills: ['volleyball:approach-jumps', 'general:jump-and-land', 'basketball:lane-agility-sprints'] },
          { title: 'Speed and spring', focus: 'Speed and spring', minutes: 30,
            work: ['Pogo jumps 2 x 20', 'A-skips 4 x 20 m', 'Flying sprints 4 reps', 'Core circuit 2 rounds'],
            drills: ['general:pogo-jumps', 'general:a-skips', 'general:flying-sprints'] },
          { title: 'Jump test day', focus: 'Jump power test', minutes: 35,
            work: ['Broad jump test: best of 3', 'Vertical reach test: best of 3', 'Approach jumps 4 x 2', 'Easy mobility cool-down'],
            drills: ['general:broad-jump-stick', 'volleyball:block-jumps', 'general:mobility-flow-warm-up'] }
        ] }
    ]
  },
  {
    id: 'speed-and-agility', tests: ['sprint-10m', 'pro-agility'], name: 'Speed and Agility Program', sport: 'any', fits: ['soccer', 'football', 'basketball', 'rugby', 'tennis', 'cricket', 'baseball', 'running', 'hockey', 'lacrosse', 'softball'], level: 'All levels', perWeek: 3,
    headline: 'Get faster off the mark in six weeks',
    summary: 'Sprint technique first, then acceleration, then top speed and game-speed agility. Three sessions a week, 35 to 40 minutes.',
    who: 'Any athlete in a running sport: soccer, football, basketball, rugby, tennis, cricket. Works for beginners too; the coach scales every drill to your level.',
    gear: '4 cones or markers and 40 m of flat ground',
    phases: [
      { name: 'Sprint mechanics', weeks: 2, about: 'How to sprint: posture, knee drive, arm action. Fast, relaxed reps with full walk-back rest.',
        days: [
          { title: 'Sprint technique', focus: 'Sprint technique', minutes: 35,
            work: ['A-skips 4 x 20 m', 'Wall drives 3 x 10 switches', 'Falling starts 5 x 10 m', 'Glute bridge march 3 x 10'],
            drills: ['general:a-skips', 'general:acceleration-sprints', 'general:glute-bridge-march'] },
          { title: 'Change of direction', focus: 'Change of direction', minutes: 35,
            work: ['Lateral shuffles 4 x 15 s', '5-10-5 shuttle 4 reps', 'Sprint and stop in 3 steps 4 x 10 m', 'Plank series 2 rounds'],
            drills: ['general:lateral-shuffles', 'football:pro-agility', 'general:core-stability'] },
          { title: 'Strength for speed', focus: 'Leg strength for speed', minutes: 35,
            work: ['Split squats 3 x 8 per leg', 'Broad jump and stick 3 x 3', 'Pogo jumps 3 x 20', 'Single-leg glute bridges 3 x 8 per leg'],
            drills: ['general:split-squats', 'general:broad-jump-stick', 'general:pogo-jumps'] }
        ] },
      { name: 'Acceleration', weeks: 2, about: 'The first 10 to 20 metres: low push, powerful steps, quick reaction. This is the speed that wins games.',
        days: [
          { title: 'Acceleration', focus: 'Acceleration', minutes: 40,
            work: ['Wall drives 3 x 10', 'Push-up starts 5 x 15 m', 'Two-point starts 5 x 20 m, walk back', 'Broad jumps 3 x 3'],
            drills: ['football:wall-drives', 'football:stance-starts', 'general:acceleration-sprints'] },
          { title: 'Reactive agility', focus: 'Reactive agility', minutes: 35,
            work: ['Clap or call reaction starts 6 x 10 m', 'L-drill 4 reps', 'Lateral bounds 3 x 5 per side', 'Lateral shuffle to sprint 4 reps'],
            drills: ['football:l-drill', 'general:lateral-shuffles', 'basketball:lane-agility-sprints'] },
          { title: 'Explosive power', focus: 'Explosive power', minutes: 35,
            work: ['Broad jumps 4 x 3', 'Single-leg hops 3 x 4 per leg', 'Split squats 3 x 6, slower down', 'Hill or stair sprints 6 x 8 s'],
            drills: ['general:broad-jump-stick', 'general:split-squats', 'general:jump-and-land'] }
        ] },
      { name: 'Top speed and game speed', weeks: 2, about: 'Hitting and holding top speed, then using it in game-like cuts. Time yourself at the end and compare with week 1.',
        days: [
          { title: 'Top speed', focus: 'Top speed', minutes: 40,
            work: ['A-skips 3 x 20 m', 'Flying sprints 5 reps (20 m build, 20 m fast)', 'Full rest between reps', 'Easy tempo strides 3 x 60 m'],
            drills: ['general:a-skips', 'general:flying-sprints', 'general:tempo-intervals'] },
          { title: 'Game speed', focus: 'Game speed and agility', minutes: 35,
            work: ['5-10-5 shuttle 4 reps, timed', 'Curved sprints 4 x 20 m', 'Sprint and cut 4 reps per side', 'Backpedal and break 4 reps'],
            drills: ['football:pro-agility', 'football:backpedal-break', 'soccer:cone-shuttle'] },
          { title: 'Speed test day', focus: 'Speed test', minutes: 35,
            work: ['Time a 10 m and a 20 m sprint: best of 3', '5-10-5 test: best of 2', 'Flying sprints 3 reps', 'Easy cool-down'],
            drills: ['general:acceleration-sprints', 'football:pro-agility', 'general:general-cool-down'] }
        ] }
    ]
  },
  {
    id: 'preseason-conditioning', tests: ['mile', 'push-ups'], name: 'Preseason Conditioning Program', sport: 'any', level: 'All levels', perWeek: 3,
    headline: 'Be fit on day one of the season',
    summary: 'Four weeks to build your engine: aerobic base first, then game-speed intervals and strength circuits. Three sessions a week.',
    who: 'Anyone a month out from a season or tryouts. Start it after a break, not straight after a hard season.',
    gear: 'Running space; the free interval timer on this site',
    phases: [
      { name: 'Base', weeks: 2, about: 'Steady aerobic work and full-body strength. You should finish each session tired but able to talk.',
        days: [
          { title: 'Aerobic base', focus: 'Aerobic conditioning', minutes: 40,
            work: ['Tempo runs 8 x 100 m at 70%, walk back', 'Bodyweight circuit 2 rounds', 'Easy cool-down jog 5 min'],
            drills: ['general:tempo-intervals', 'general:bodyweight-circuit'] },
          { title: 'Strength circuit', focus: 'Strength and conditioning circuit', minutes: 35,
            work: ['Bodyweight circuit 3 rounds: squats, push-ups, lunges, plank', 'Split squats 3 x 10 per leg', 'Glute bridge march 3 x 10'],
            drills: ['general:bodyweight-circuit', 'general:split-squats', 'general:glute-bridge-march'] },
          { title: 'Intervals', focus: 'Interval conditioning', minutes: 35,
            work: ['30 s hard, 30 s easy x 10', 'Lateral shuffles 4 x 15 s', 'Core circuit 2 rounds'],
            drills: ['general:tempo-intervals', 'general:lateral-shuffles', 'general:core-stability'],
            timer: { work: 30, rest: 30, rounds: 10 } }
        ] },
      { name: 'Game ready', weeks: 2, about: 'Harder intervals at game speed, repeated sprints and power. Keep one easy day between hard ones.',
        days: [
          { title: 'Tempo and speed', focus: 'Conditioning and speed', minutes: 40,
            work: ['Tempo runs 10 x 100 m', 'Acceleration sprints 4 x 20 m', 'Easy cool-down jog'],
            drills: ['general:tempo-intervals', 'general:acceleration-sprints'] },
          { title: 'Power circuit', focus: 'Power and strength circuit', minutes: 35,
            work: ['Broad jumps 3 x 4', 'Split squats 3 x 10 per leg', 'Push-ups 3 sets, stop 2 short of failure', 'Core circuit 2 rounds'],
            drills: ['general:broad-jump-stick', 'general:split-squats', 'general:core-stability'] },
          { title: 'Game-speed intervals', focus: 'Game-speed conditioning', minutes: 40,
            work: ['40 s hard, 20 s easy x 8', 'Repeated sprints 6 x 30 m, 30 s rest', 'Breathing cool-down'],
            drills: ['soccer:box-to-box-intervals', 'football:gassers', 'general:breathing-cool-down'],
            timer: { work: 40, rest: 20, rounds: 8 } }
        ] }
    ]
  },
  {
    id: 'beginner-foundations', tests: ['push-ups', 'plank'], name: 'Beginner Athlete Program', sport: 'any', level: 'Beginner', perWeek: 3,
    headline: 'Your first four weeks of real training',
    summary: 'Short, simple sessions that teach the basic movements every sport uses: squat, hinge, land, change direction and practise skills with purpose.',
    who: 'New athletes, younger athletes and anyone coming back after a long break. Sessions are 25 to 30 minutes.',
    gear: 'None',
    phases: [
      { name: 'Learn the moves', weeks: 2, about: 'Slow, controlled reps and good habits. Stop each set while your form is still good.',
        days: [
          { title: 'Movement basics', focus: 'Movement basics', minutes: 25,
            work: ['Bodyweight squats 3 x 10', 'Glute bridges 3 x 10', 'Plank 3 x 20 s', 'Jog-walk 5 min'],
            drills: ['general:bodyweight-circuit', 'general:glute-bridge-march', 'general:core-stability'] },
          { title: 'Footwork and balance', focus: 'Footwork and balance', minutes: 25,
            work: ['Lateral shuffles 4 x 10 s', 'Pogo jumps 3 x 15', 'Single-leg balance 3 x 20 s per leg', 'Soft landings 2 x 5'],
            drills: ['general:lateral-shuffles', 'general:pogo-jumps', 'general:jump-and-land'] },
          { title: 'Skill day', focus: 'Sport skills', minutes: 30,
            work: ['Skill reps for your sport, 3 blocks of 5 min', 'Short sprints 4 x 10 m', 'Easy cool-down'],
            drills: ['general:skill-reps', 'general:acceleration-sprints', 'general:general-cool-down'] }
        ] },
      { name: 'Build confidence', weeks: 2, about: 'A little more of everything, and a few faster reps. You should feel stronger than in week 1.',
        days: [
          { title: 'All-round strength', focus: 'All-round strength', minutes: 30,
            work: ['Bodyweight circuit 3 rounds', 'Split squats 2 x 8 per leg', 'Glute bridge march 2 x 10'],
            drills: ['general:bodyweight-circuit', 'general:split-squats', 'general:glute-bridge-march'] },
          { title: 'Speed and agility', focus: 'Speed and agility', minutes: 30,
            work: ['A-skips 3 x 15 m', 'Acceleration sprints 5 x 15 m', 'Lateral shuffles 4 x 15 s'],
            drills: ['general:a-skips', 'general:acceleration-sprints', 'general:lateral-shuffles'] },
          { title: 'Skill challenge', focus: 'Sport skills', minutes: 30,
            work: ['Skill reps against the clock: count your best', 'Repeat and try to beat it', 'Easy cool-down'],
            drills: ['general:skill-reps', 'general:mobility-flow-warm-up', 'general:breathing-cool-down'] }
        ] }
    ]
  },
  {
    id: 'in-season-maintenance', tests: ['sprint-10m', 'vertical-jump'], name: 'In-Season Maintenance Program', sport: 'any', level: 'All levels', perWeek: 2,
    headline: 'Stay strong and fast all season',
    summary: 'Two short sessions a week that keep the strength and speed you built, without leaving you tired for games.',
    who: 'Athletes in season who already have team practice and games. Do the sessions at least two days before a game.',
    gear: 'None',
    phases: [
      { name: 'Maintain', weeks: 4, about: 'Low volume, high quality. If you have a game in the next two days, your coach swaps in a short activation session instead.',
        days: [
          { title: 'Strength and power top-up', focus: 'Strength and power maintenance', minutes: 30,
            work: ['Split squats 2 x 6 per leg', 'Broad jumps 3 x 3', 'Glute bridge march 2 x 10', 'Plank series 1 round'],
            drills: ['general:split-squats', 'general:broad-jump-stick', 'general:glute-bridge-march'] },
          { title: 'Speed and mobility', focus: 'Speed and mobility', minutes: 25,
            work: ['A-skips 3 x 20 m', 'Flying sprints 3 reps', 'Mobility flow 8 min'],
            drills: ['general:a-skips', 'general:flying-sprints', 'general:mobility-flow-warm-up'] }
        ] }
    ]
  },
  {
    id: 'basketball-offseason', tests: ['five-spot', 'free-throws', 'lane-agility'], name: 'Basketball Off-Season Program', sport: 'basketball', level: 'Intermediate', perWeek: 4,
    headline: 'Six weeks to a better game',
    summary: 'Shooting, ball handling, athleticism and scoring moves, four sessions a week. Build form first, then game speed, then compete against your own numbers.',
    who: 'Players with a hoop and a ball who want to come back next season better. About 40 minutes a session.',
    gear: 'Ball, hoop, 5 cones',
    phases: [
      { name: 'Form and base', weeks: 2, about: 'Perfect form close to the basket and tight handles. Count makes, not shots.',
        days: [
          { title: 'Shooting form', focus: 'Shooting form', minutes: 45,
            work: ['Form shooting ladder: 10 makes from each spot', 'Free throws 3 x 10', 'Five-spot catch and shoot 1 round'],
            drills: ['basketball:form-shooting-ladder', 'basketball:five-spot-catch-and-shoot'] },
          { title: 'Ball handling', focus: 'Ball handling', minutes: 40,
            work: ['Two-ball pound dribble 4 x 30 s', 'Cone weave crossovers 6 lengths', 'Weak-hand only lengths 4 x'],
            drills: ['basketball:two-ball-pound-dribble', 'basketball:cone-weave-crossovers', 'basketball:ball-handling-warm-up'] },
          { title: 'Athleticism', focus: 'Jumping and quickness', minutes: 35,
            work: ['Pogo jumps 3 x 20', 'Lane agility sprints 4 reps', 'Split squats 3 x 8 per leg', 'Snap-down landings 3 x 5'],
            drills: ['general:pogo-jumps', 'basketball:lane-agility-sprints', 'general:split-squats'] },
          { title: 'Finishing and footwork', focus: 'Finishing at the rim', minutes: 40,
            work: ['Jab step and drive 3 x 5 each side', 'Layups both hands 3 x 10', 'Free throws 2 x 10'],
            drills: ['basketball:jab-step-drive', 'basketball:court-warm-up', 'basketball:free-throw-cool-down'] }
        ] },
      { name: 'Game speed', weeks: 2, about: 'Same skills, game speed. Shots off the move, handles under pressure, defence that moves your feet.',
        days: [
          { title: 'Shooting off the move', focus: 'Shooting off the dribble', minutes: 45,
            work: ['Five-spot catch and shoot 3 rounds, track makes', 'One-dribble pull-up 3 x 8 each way', 'Free throws after sprints 3 x 2'],
            drills: ['basketball:five-spot-catch-and-shoot', 'basketball:one-dribble-pull-up'] },
          { title: 'Handles at speed', focus: 'Ball handling at speed', minutes: 40,
            work: ['Cone weave at game speed 6 lengths', 'Two-ball combos 4 x 30 s', 'Change of pace drives 6 reps'],
            drills: ['basketball:cone-weave-crossovers', 'basketball:two-ball-pound-dribble'] },
          { title: 'Defence and quickness', focus: 'Defence and lateral quickness', minutes: 40,
            work: ['Slide to closeout 4 x 30 s', 'Lane agility sprints, timed, 4 reps', 'Lateral bounds 3 x 5 per side'],
            drills: ['basketball:slide-to-closeout', 'basketball:lane-agility-sprints', 'general:lateral-shuffles'] },
          { title: 'Scoring moves', focus: 'Scoring moves', minutes: 40,
            work: ['Jab step series 3 x 5 each side', 'One-dribble pull-ups 3 x 6', 'Free throws when tired 2 x 10'],
            drills: ['basketball:jab-step-drive', 'basketball:one-dribble-pull-up', 'basketball:free-throw-cool-down'] }
        ] },
      { name: 'Compete', weeks: 2, about: 'Score yourself: makes out of 50, timed agility, free throws under fatigue. Beat your week 3 numbers.',
        days: [
          { title: 'Shooting test', focus: 'Game-speed shooting', minutes: 45,
            work: ['Five-spot catch and shoot: makes out of 50', 'Free throws in pairs after sprints, 10 pairs', 'Write down your scores'],
            drills: ['basketball:five-spot-catch-and-shoot', 'basketball:form-shooting-ladder'] },
          { title: 'Handle combos', focus: 'Ball handling combos', minutes: 40,
            work: ['Two-ball combos 5 x 30 s', 'Cone weave with a finish 6 lengths', 'Weak-hand finishes 2 x 10'],
            drills: ['basketball:two-ball-pound-dribble', 'basketball:cone-weave-crossovers', 'basketball:ball-handling-warm-up'] },
          { title: 'Explosive first step', focus: 'Explosive first step and jumping', minutes: 35,
            work: ['Broad jumps 4 x 3', 'Approach jumps 4 x 3', 'Lane agility test: best of 2'],
            drills: ['general:broad-jump-stick', 'volleyball:approach-jumps', 'basketball:lane-agility-sprints'] },
          { title: 'Game simulation', focus: 'Game moves at full speed', minutes: 45,
            work: ['Closeout, then attack: 6 reps each side', 'One-dribble pull-ups 3 x 6', 'Free throws to finish 2 x 10'],
            drills: ['basketball:slide-to-closeout', 'basketball:jab-step-drive', 'basketball:one-dribble-pull-up'] }
        ] }
    ]
  },
  {
    id: 'soccer-preseason', tests: ['sprint-20m', 'juggling'], name: 'Soccer Preseason Program', sport: 'soccer', level: 'All levels', perWeek: 3,
    headline: 'Match fit with a sharp first touch in four weeks',
    summary: 'Fitness, ball mastery and finishing, three sessions a week. Come to the first training of the season fit and on the ball.',
    who: 'Soccer players a month before the season or tryouts. You need a ball, a few cones and a wall.',
    gear: 'Ball, 6 cones, a wall',
    phases: [
      { name: 'Base', weeks: 2, about: 'Build your running base and lots of touches on the ball, both feet.',
        days: [
          { title: 'Soccer fitness', focus: 'Soccer fitness', minutes: 40,
            work: ['Box-to-box runs 6 reps', 'Tempo runs 6 x 100 m', 'Easy cool-down'],
            drills: ['soccer:box-to-box-intervals', 'general:tempo-intervals', 'soccer:soccer-cool-down'] },
          { title: 'Ball mastery', focus: 'Ball mastery', minutes: 40,
            work: ['Cone dribble, both feet, 6 lengths', 'Juggling ladder', 'Wall pass two-touch 4 x 1 min'],
            drills: ['soccer:cone-dribble-both-feet', 'soccer:juggling-ladder', 'soccer:wall-pass-two-touch'] },
          { title: 'Speed and finishing', focus: 'Speed and finishing', minutes: 40,
            work: ['Quick feet ladder 4 x', 'Cone shuttle 4 reps', 'Receive and finish 3 x 6 shots'],
            drills: ['soccer:quick-feet-ladder', 'soccer:cone-shuttle', 'soccer:receive-and-finish'] }
        ] },
      { name: 'Match ready', weeks: 2, about: 'Match-speed fitness and skills under fatigue, the way a game feels in the second half.',
        days: [
          { title: 'Match fitness', focus: 'Match fitness', minutes: 45,
            work: ['Box-to-box runs 8 reps', 'Repeated sprints 6 x 30 m, 30 s rest', 'Breathing cool-down'],
            drills: ['soccer:box-to-box-intervals', 'general:acceleration-sprints', 'general:breathing-cool-down'] },
          { title: '1v1 and dribbling', focus: '1v1 moves and dribbling', minutes: 40,
            work: ['1v1 moves: 3 moves x 6 reps each', 'Cone dribble at speed 6 lengths', 'Juggling: beat your record'],
            drills: ['soccer:one-v-one-moves', 'soccer:cone-dribble-both-feet', 'soccer:juggling-ladder'] },
          { title: 'Finishing under fatigue', focus: 'Finishing under fatigue', minutes: 40,
            work: ['Sprint, then receive and finish 4 x 5', 'Wall pass two-touch at speed 4 x 1 min', 'Quick feet ladder 3 x'],
            drills: ['soccer:receive-and-finish', 'soccer:wall-pass-two-touch', 'soccer:quick-feet-ladder'] }
        ] }
    ]
  },
  {
    id: 'tennis-footwork', tests: ['spider', 'sprint-10m'], name: 'Tennis Footwork Program', sport: 'tennis', level: 'All levels', perWeek: 3,
    headline: 'Get to more balls in four weeks',
    summary: 'Split step, recovery, court speed and footwork with the ball. Three sessions a week, 30 to 40 minutes.',
    who: 'Tennis players who feel late to the ball or off balance when they hit. Works with or without a partner.',
    gear: 'Racket, balls, a wall; cones help',
    phases: [
      { name: 'Patterns', weeks: 2, about: 'The split step, the first step and recovering to the middle, first without the ball, then shadowing.',
        days: [
          { title: 'Split step and recovery', focus: 'Split step and recovery', minutes: 35,
            work: ['Split step and recover 4 x 45 s', 'Spider drill 4 reps', 'Lateral shuffles 3 x 15 s'],
            drills: ['tennis:split-step-recover', 'tennis:spider-drill', 'general:lateral-shuffles'] },
          { title: 'Shadow footwork', focus: 'Footwork patterns', minutes: 35,
            work: ['Shadow groundstrokes 4 x 1 min', 'Crossover and recover 3 x 6 per side', 'Pogo jumps 2 x 20'],
            drills: ['tennis:shadow-groundstrokes', 'general:lateral-shuffles', 'general:pogo-jumps'] },
          { title: 'Court speed', focus: 'Court speed', minutes: 30,
            work: ['Spider drill, timed, 4 reps', 'Acceleration sprints 4 x 10 m', 'Split squats 2 x 8 per leg'],
            drills: ['tennis:spider-drill', 'general:acceleration-sprints', 'general:split-squats'] }
        ] },
      { name: 'With the ball', weeks: 2, about: 'Footwork while you hit: set up early, hit balanced, recover every time.',
        days: [
          { title: 'Footwork with the ball', focus: 'Footwork while hitting', minutes: 40,
            work: ['Wall rally, move after every hit, 4 x 2 min', 'Drop-feed crosscourt 3 x 10', 'Split step on every ball'],
            drills: ['tennis:wall-rally', 'tennis:drop-feed-crosscourt', 'tennis:split-step-recover'] },
          { title: 'Reaction and net', focus: 'Reaction and net footwork', minutes: 35,
            work: ['Wall volley reaction 4 x 45 s', 'Split step and lunge 3 x 8 per side', 'Spider drill 3 reps'],
            drills: ['tennis:wall-volley-reaction', 'tennis:split-step-recover', 'tennis:spider-drill'] },
          { title: 'Match movement', focus: 'Match movement', minutes: 40,
            work: ['Spider drill test: best of 2', 'Shadow points at match speed 6 x 30 s', 'Serve, then first step and recover 10 reps'],
            drills: ['tennis:spider-drill', 'tennis:shadow-groundstrokes', 'tennis:serve-toss'] }
        ] }
    ]
  }
];
