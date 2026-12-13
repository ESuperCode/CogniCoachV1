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
    summary: 'Learn to land, build the leg strength to jump on, then turn it into spring. Three sessions a week, about 30 to 40 minutes, no gym needed.',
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
    who: 'Players with a hoop and a ball who want to come back next season better. About 35 to 45 minutes a session.',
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
  },
  {
    id: 'first-5k', tests: ['mile'], name: 'First 5K Program', sport: 'running', level: 'Beginner', perWeek: 3,
    headline: 'Run your first 5K in six weeks',
    summary: 'From run-walk intervals to running 5 km without stopping. Three sessions a week of 25 to 45 minutes, with the strength work that keeps new runners healthy.',
    who: 'New runners, and athletes from other sports who want a running base. If you can walk briskly for 30 minutes, you can start.',
    gear: 'Running shoes; the free interval timer on this site for run-walk sessions',
    phases: [
      { name: 'Run-walk', weeks: 2, about: 'Short runs with walking breaks. Every run should feel easy enough to talk.',
        days: [
          { title: 'Run-walk intervals', focus: 'Run-walk endurance', minutes: 30,
            work: ['Walk 5 min to warm up', 'Run 1 min, walk 2 min, 8 times', 'Walk 5 min to cool down'],
            drills: ['running:running-warm-up', 'running:easy-long-run', 'running:runner-cool-down'], timer: { work: 60, rest: 120, rounds: 8 } },
          { title: 'Form and strength', focus: 'Running form and strength', minutes: 25,
            work: ['Running form drills 10 min', 'Runner strength circuit 2 rounds', 'Easy jog or brisk walk 5 min'],
            drills: ['running:form-drills-warm-up', 'running:runner-strength'] },
          { title: 'Longer run-walk', focus: 'Run-walk endurance', minutes: 35,
            work: ['Walk 5 min', 'Run 2 min, walk 2 min, 7 times', 'Walk and stretch'],
            drills: ['running:easy-long-run', 'running:runner-cool-down'], timer: { work: 120, rest: 120, rounds: 7 } }
        ] },
      { name: 'Build', weeks: 2, about: 'Longer runs, shorter walks. Slow down if you need to: finishing matters more than pace.',
        days: [
          { title: 'Longer intervals', focus: 'Run-walk endurance', minutes: 35,
            work: ['Walk 5 min', 'Run 4 min, walk 1 min, 5 times', 'Walk 5 min'],
            drills: ['running:running-warm-up', 'running:easy-long-run'], timer: { work: 240, rest: 60, rounds: 5 } },
          { title: 'Strides and strength', focus: 'Running form and strength', minutes: 30,
            work: ['Easy jog 10 min', 'Relaxed strides 4 x 80 m', 'Runner strength circuit 2 rounds'],
            drills: ['running:strides', 'running:runner-strength'] },
          { title: 'Long easy run', focus: 'Easy continuous running', minutes: 35,
            work: ['Run 15 min without stopping, walk if you must', 'Walk 5 min', 'Stretch calves, hips and hamstrings'],
            drills: ['running:easy-long-run', 'running:runner-cool-down'] }
        ] },
      { name: 'Run the 5K', weeks: 2, about: 'Continuous running and a taste of faster pace. Run your 5K at the end of week 6.',
        days: [
          { title: 'Steady run', focus: 'Continuous running', minutes: 35,
            work: ['Run 20 min at an easy, steady pace', '4 relaxed strides', 'Walk and stretch'],
            drills: ['running:easy-long-run', 'running:strides', 'running:runner-cool-down'] },
          { title: 'Tempo taste', focus: 'Tempo running', minutes: 30,
            work: ['Easy jog 10 min', '3 x 3 min comfortably hard, 2 min easy jog between', 'Easy jog 5 min'],
            drills: ['running:tempo-run', 'running:cadence-drill'], timer: { work: 180, rest: 120, rounds: 3 } },
          { title: '5K day', focus: '5K run', minutes: 45,
            work: ['Warm up: 5 min walk and easy jog', 'Run 5 km (3.1 miles) at a pace you can hold', 'Walk and stretch, then log your mile time'],
            drills: ['running:running-warm-up', 'running:easy-long-run', 'running:runner-cool-down'] }
        ] }
    ]
  },
  {
    id: 'football-combine', tests: ['dash-40yd', 'pro-agility', 'vertical-jump', 'broad-jump'], name: 'Football Combine Prep Program', sport: 'football', level: 'Intermediate', perWeek: 3,
    headline: 'Faster 40, sharper shuttle, higher jumps',
    summary: 'Six weeks of training for the tests coaches and scouts use: the 40-yard dash, the 5-10-5 shuttle, the L-drill and the vertical and broad jumps.',
    who: 'Football players before a camp, combine, tryout or season. You should already be training regularly.',
    gear: 'Cones, a tape measure, 40 yards of grass or turf; a friend with a stopwatch helps',
    phases: [
      { name: 'Technique', weeks: 2, about: 'Stance, start and turn technique at 80 to 90%. Clean reps first, speed comes next.',
        days: [
          { title: 'Starts', focus: 'Starts and acceleration', minutes: 40,
            work: ['Stance starts 6 x 10 yd', 'Wall drives 3 x 10', 'Falling starts 4 x 20 yd'],
            drills: ['football:stance-starts', 'football:wall-drives', 'general:acceleration-sprints'] },
          { title: 'Change of direction', focus: 'Pro agility and L-drill technique', minutes: 40,
            work: ['5-10-5 at 80%, 4 each way', 'L-drill: walk it, then 3 reps', 'Lateral shuffles 4 x 15 s'],
            drills: ['football:pro-agility', 'football:l-drill', 'general:lateral-shuffles'] },
          { title: 'Jumps and strength', focus: 'Jump power and strength', minutes: 40,
            work: ['Broad jump and stick 4 x 3', 'Split squats 3 x 8 per leg', 'Push-ups 3 sets'],
            drills: ['general:broad-jump-stick', 'general:split-squats', 'general:bodyweight-circuit'] }
        ] },
      { name: 'Power', weeks: 2, about: 'Faster reps with full rest. Time some of them so you know where you stand.',
        days: [
          { title: 'Acceleration power', focus: 'Acceleration', minutes: 40,
            work: ['Stance starts 6 x 10 yd, timed', 'Hill sprints 6 x 15 yd', 'A-skips 3 x 20 yd'],
            drills: ['football:stance-starts', 'running:hill-sprints', 'general:a-skips'] },
          { title: 'Agility at speed', focus: 'Agility', minutes: 40,
            work: ['5-10-5 at full speed, 3 each way', 'L-drill 4 reps, timed', 'Backpedal and break 4 reps'],
            drills: ['football:pro-agility', 'football:l-drill', 'football:backpedal-break'] },
          { title: 'Explosive jumps', focus: 'Vertical and broad jump', minutes: 40,
            work: ['Vertical jumps 5 x 3, full rest', 'Broad jumps 5 x 2, full rest', 'Pogo jumps 3 x 20'],
            drills: ['volleyball:block-jumps', 'general:broad-jump-stick', 'general:pogo-jumps'] }
        ] },
      { name: 'Peak and test', weeks: 2, about: 'Low volume, maximum effort. Test everything at the end of week 6 and compare with week 1.',
        days: [
          { title: 'Top speed', focus: 'Top-end speed', minutes: 40,
            work: ['Flying 20s, 4 reps', '40-yard dash at 95%, 3 reps with full rest'],
            drills: ['general:flying-sprints', 'football:stance-starts'] },
          { title: 'Agility peak', focus: 'Agility testing', minutes: 35,
            work: ['5-10-5: best of 2 each way', 'L-drill: best of 2', 'Easy cool-down'],
            drills: ['football:pro-agility', 'football:l-drill', 'football:football-cool-down'] },
          { title: 'Combine test day', focus: 'Combine test', minutes: 45,
            work: ['40-yard dash: best of 2', 'Vertical jump and broad jump: best of 3', '5-10-5: best of 2'],
            drills: ['football:stance-starts', 'general:broad-jump-stick', 'football:pro-agility'] }
        ] }
    ]
  },
  {
    id: 'hockey-offseason', tests: ['broad-jump', 'sprint-10m'], name: 'Hockey Off-Season Program', sport: 'hockey', level: 'Intermediate', perWeek: 3,
    headline: 'Better hands, harder shot, stronger stride',
    summary: 'Six weeks of off-ice training: stickhandling and shooting, leg power for your stride, and shift-length conditioning. Garage or driveway is enough.',
    who: 'Hockey players in the off-season or summer. About 35 to 40 minutes a session.',
    gear: 'Stick, pucks or a ball, shooting pad or smooth board, a net or target',
    phases: [
      { name: 'Base', weeks: 2, about: 'Soft hands, clean shooting technique and the strength to build power on.',
        days: [
          { title: 'Hands and shot', focus: 'Stickhandling and shooting', minutes: 40,
            work: ['Quick-hands warm-up', 'Figure-eight stickhandling 4 x 1 min', 'Wrist shots: 20 per corner'],
            drills: ['hockey:stickhandling-warm-up', 'hockey:figure-eight-stickhandling', 'hockey:wrist-shot-targets'] },
          { title: 'Leg power', focus: 'Skating power and strength', minutes: 35,
            work: ['Skater jumps 3 x 8 per side', 'Split squats 3 x 8 per leg', 'Slide-board strides 6 x 30 s'],
            drills: ['hockey:skater-jumps', 'general:split-squats', 'hockey:sock-slide-strides'] },
          { title: 'Conditioning', focus: 'Hockey conditioning', minutes: 35,
            work: ['Shift intervals 6 x 45 s, 90 s rest', 'Off-ice crossovers 3 laps each way', 'Plank series 2 rounds'],
            drills: ['hockey:shift-intervals', 'hockey:crossover-steps', 'general:core-stability'], timer: { work: 45, rest: 90, rounds: 6 } }
        ] },
      { name: 'Power', weeks: 2, about: 'Quicker hands, a faster release and explosive legs.',
        days: [
          { title: 'Release and toe drags', focus: 'Quick hands and quick release', minutes: 40,
            work: ['Toe drags 3 x 10 each side', 'Quick release shots 3 x 10', 'Shoot straight off a toe drag 2 x 10'],
            drills: ['hockey:toe-drag', 'hockey:quick-release', 'hockey:wrist-shot-targets'] },
          { title: 'Explosive legs', focus: 'Explosive skating power', minutes: 35,
            work: ['Broad jumps 4 x 3', 'Skater jumps for distance 3 x 6 per side', 'Single-leg glute bridges 3 x 8'],
            drills: ['general:broad-jump-stick', 'hockey:skater-jumps', 'general:glute-bridge-march'] },
          { title: 'Game conditioning', focus: 'Game-speed conditioning', minutes: 40,
            work: ['Shift intervals 8 x 45 s, 90 s rest', 'Acceleration sprints 4 x 10 m'],
            drills: ['hockey:shift-intervals', 'general:acceleration-sprints'], timer: { work: 45, rest: 90, rounds: 8 } }
        ] },
      { name: 'Game ready', weeks: 2, about: 'Skills at game speed and a test at the end of week 6.',
        days: [
          { title: 'Shooting under pressure', focus: 'Shooting on the move', minutes: 40,
            work: ['Toe drag into a shot 3 x 10', 'Quick release: 10 shots in 20 s, 3 rounds', 'Count your hits on target'],
            drills: ['hockey:toe-drag', 'hockey:quick-release', 'hockey:wrist-shot-targets'] },
          { title: 'First-step speed', focus: 'First-step speed', minutes: 35,
            work: ['Crossover starts 4 each way', 'Acceleration sprints 6 x 10 m', 'Skater jumps 2 x 8 per side'],
            drills: ['hockey:crossover-steps', 'general:acceleration-sprints', 'hockey:skater-jumps'] },
          { title: 'Test day', focus: 'Hockey fitness test', minutes: 35,
            work: ['Broad jump: best of 3', '10 m sprint: best of 3', 'Shift intervals 4 x 45 s'],
            drills: ['general:broad-jump-stick', 'general:acceleration-sprints', 'hockey:hockey-cool-down'] }
        ] }
    ]
  },
  {
    id: 'lacrosse-wall-ball', name: 'Lacrosse Wall Ball Challenge', sport: 'lacrosse', level: 'All levels', perWeek: 4,
    headline: 'Four weeks to better stick skills with both hands',
    summary: 'Short, focused sessions of 20 to 25 minutes, four times a week: wall ball, quick stick, weak-hand work, dodging and shooting. Count your drops and watch them fall.',
    who: 'Lacrosse players of any level with a stick, a ball and a wall. Great before a season or tryouts.',
    gear: 'Stick, balls, a solid wall; a goal or targets for shooting days',
    phases: [
      { name: 'Both hands', weeks: 2, about: 'Lots of clean reps, with as many on your weak hand as your strong one.',
        days: [
          { title: 'Wall ball 100', focus: 'Wall ball', minutes: 20,
            work: ['Wall ball 100: 20 of each throw', 'Count your drops'],
            drills: ['lacrosse:wall-ball-routine', 'lacrosse:wall-ball-warm-up'] },
          { title: 'Weak-hand day', focus: 'Weak-hand stick skills', minutes: 20,
            work: ['Wall ball, weak hand only, 50 catches', 'Cradle and switch 6 lengths'],
            drills: ['lacrosse:wall-ball-warm-up', 'lacrosse:cradle-and-switch'] },
          { title: 'Quick stick', focus: 'Quick stick', minutes: 20,
            work: ['Quick stick 4 x 30 s per hand', 'Ground ball scoops 2 rounds'],
            drills: ['lacrosse:quick-stick', 'lacrosse:ground-balls'] },
          { title: 'Shooting', focus: 'Shooting accuracy', minutes: 25,
            work: ['Four corners: 5 shots per corner with each hand', 'Count your hits'],
            drills: ['lacrosse:shooting-corners', 'lacrosse:wall-ball-warm-up'] }
        ] },
      { name: 'Game speed', weeks: 2, about: 'The same skills, faster, on the move and when tired.',
        days: [
          { title: 'Wall ball 200', focus: 'Wall ball', minutes: 25,
            work: ['Wall ball 100, twice', 'Beat your drop count from week 1'],
            drills: ['lacrosse:wall-ball-routine'] },
          { title: 'Dodge and shoot', focus: 'Dodging and shooting', minutes: 25,
            work: ['Split dodge 8 each way', 'Shoot after every dodge'],
            drills: ['lacrosse:split-dodge', 'lacrosse:shooting-corners'] },
          { title: 'Quick stick plus', focus: 'Quick stick', minutes: 20,
            work: ['Quick stick, alternating hands, 4 x 30 s', 'Ground balls into a sprint, 2 rounds'],
            drills: ['lacrosse:quick-stick', 'lacrosse:ground-balls'] },
          { title: 'Shoot on the run', focus: 'Shooting on the run', minutes: 25,
            work: ['Shooting on the run: 8 from each side', 'Lacrosse shuttles 3 rounds'],
            drills: ['lacrosse:shoot-on-the-run', 'lacrosse:lacrosse-shuttles'] }
        ] }
    ]
  },
  {
    id: 'softball-preseason', tests: ['sprint-20m'], name: 'Softball Preseason Program', sport: 'softball', level: 'All levels', perWeek: 3,
    headline: 'Sharp at the plate and in the field by opening day',
    summary: 'Four weeks of hitting, fielding, throwing, bunting and base running, three sessions a week of 35 to 40 minutes.',
    who: 'Softball players a month before the season or tryouts. You need a bat, a glove, balls and ideally a partner.',
    gear: 'Bat, glove, balls, tee, net; bases or cones',
    phases: [
      { name: 'Mechanics', weeks: 2, about: 'Clean swings, sure hands and accurate throws at a controlled pace.',
        days: [
          { title: 'Hitting mechanics', focus: 'Hitting', minutes: 40,
            work: ['Tee work in three zones, 2 rounds', 'Front toss 2 x 10'],
            drills: ['softball:tee-three-zones', 'softball:front-toss'] },
          { title: 'Arm and glove', focus: 'Throwing and fielding', minutes: 40,
            work: ['Progressive catch', 'Ground ball fielding 3 x 10', 'Quick transfer throws 3 rounds'],
            drills: ['softball:throwing-warm-up', 'softball:ground-ball-fielding', 'softball:quick-transfer-throws'] },
          { title: 'Speed and short game', focus: 'Speed and bunting', minutes: 35,
            work: ['Bunting: 10 to each side', 'Rounding the bases 6 reps', 'Acceleration sprints 4 x 15 m'],
            drills: ['softball:bunt-and-slap', 'softball:base-running-turns', 'general:acceleration-sprints'] }
        ] },
      { name: 'Game ready', weeks: 2, about: 'Game-speed reps: mixed pitches, fielding on the move, and a speed test at the end.',
        days: [
          { title: 'Live hitting', focus: 'Hitting at game speed', minutes: 40,
            work: ['Front toss with mixed speeds 3 x 10', 'Tee work, opposite field 2 x 10'],
            drills: ['softball:front-toss', 'softball:tee-three-zones'] },
          { title: 'Defense', focus: 'Fielding on the move', minutes: 40,
            work: ['Ground balls both sides, then throw, 3 x 10', 'Drop step fly balls 8 each side'],
            drills: ['softball:ground-ball-fielding', 'softball:fly-ball-drop-step', 'softball:quick-transfer-throws'] },
          { title: 'Speed test day', focus: 'Speed and base running', minutes: 35,
            work: ['Home to second, timed: best of 3', '20 m sprint: best of 3', 'Bunting 2 x 10'],
            drills: ['softball:base-running-turns', 'general:acceleration-sprints', 'softball:bunt-and-slap'] }
        ] }
    ]
  },
  {
    id: 'pickleball-fundamentals', tests: ['serve-in', 'pro-agility'], name: 'Pickleball Fundamentals Program', sport: 'pickleball', level: 'Beginner', perWeek: 3,
    headline: 'Four weeks to a steadier soft game and deeper serves',
    summary: 'Three sessions of 30 to 40 minutes a week: dinks, third-shot drops, deep serves and returns, volleys and kitchen-line footwork. Built for newer players who want to win more points at the net.',
    who: 'Beginner and improving pickleball players. Most sessions need a partner; solo days use a wall.',
    gear: 'Paddle, balls, a court or a wall; a partner for most sessions; a few towels or cones as targets',
    phases: [
      { name: 'Control', weeks: 2, about: 'Consistency first: keep the ball low, soft and in, with good footwork at the kitchen line.',
        days: [
          { title: 'Dinks and footwork', focus: 'Dinking', minutes: 30,
            work: ['Kitchen-line dink rally: beat your longest rally', 'Kitchen-line footwork 4 x 30 s'],
            drills: ['pickleball:dink-rally-warm-up', 'pickleball:lateral-kitchen-footwork', 'pickleball:pickleball-warm-up'] },
          { title: 'Serve and return', focus: 'Serve and return', minutes: 30,
            work: ['Deep serves: 10 to each target, count the deep ones', 'Deep return and approach 10 per side'],
            drills: ['pickleball:serve-targets', 'pickleball:return-and-approach'] },
          { title: 'Drops and volleys', focus: 'Third-shot drop', minutes: 35,
            work: ['Third-shot drops 2 x 15 from mid-court', 'Fast-hands volley battle 4 rounds'],
            drills: ['pickleball:third-shot-drop', 'pickleball:volley-reaction'] }
        ] },
      { name: 'Game speed', weeks: 2, about: 'The same shots under pressure: from the baseline, on the move and against pace.',
        days: [
          { title: 'Drop from the baseline', focus: 'Third-shot drop', minutes: 35,
            work: ['Third-shot drops 2 x 20 from the baseline, step in after each', 'Transition-zone resets 6 rounds'],
            drills: ['pickleball:third-shot-drop', 'pickleball:reset-drill'] },
          { title: 'Hands and drives', focus: 'Volleys and drives', minutes: 35,
            work: ['Drive and block 4 sets each', 'Fast-hands volley battle 6 rounds'],
            drills: ['pickleball:drive-and-block', 'pickleball:volley-reaction'] },
          { title: 'Test day', focus: 'Serve and footwork', minutes: 40,
            work: ['Serve test: 20 serves, count the deep ones', 'Lob recovery 12 reps', 'Dink rally: beat week 1'],
            drills: ['pickleball:serve-targets', 'pickleball:lob-recovery', 'pickleball:dink-rally-warm-up'] }
        ] }
    ]
  },
  {
    id: 'volleyball-skills', tests: ['vertical-jump', 'serve-in'], name: 'Volleyball Skills Program', sport: 'volleyball', level: 'All levels', perWeek: 3,
    headline: 'Five weeks to steadier passing, cleaner sets, tougher serves and a higher jump',
    summary: 'Three sessions of 30 to 40 minutes a week covering passing, setting, serving and approach jumps, with a wall and a ball for most of it. Test your serve and jump at the start and the end.',
    who: 'Volleyball players of any level, before or during the season. Most sessions work alone with a wall.',
    gear: 'Volleyball, a wall, a net or a line on a wall for serving',
    phases: [
      { name: 'Ball control', weeks: 2, about: 'Clean passing and setting technique with lots of touches.',
        days: [
          { title: 'Passing platform', focus: 'Passing', minutes: 30,
            work: ['Wall passing 3 x 2 min, count your longest streak', 'Shuffle and pass 3 rounds each way'],
            drills: ['volleyball:volleyball-warm-up', 'volleyball:wall-platform-passing', 'volleyball:shuffle-and-pass'] },
          { title: 'Hands and setting', focus: 'Setting', minutes: 30,
            work: ['Wall setting 3 x 1 min', 'Self-set to a target 3 x 20'],
            drills: ['volleyball:pepper-warm-up', 'volleyball:wall-setting', 'volleyball:self-set-target'] },
          { title: 'Serve and jump', focus: 'Serving', minutes: 35,
            work: ['Toss consistency 20 tosses', 'Serve zones: 10 to each zone', 'Approach jumps 3 x 5'],
            drills: ['volleyball:toss-consistency', 'volleyball:serve-zones', 'volleyball:approach-jumps'] }
        ] },
      { name: 'Game speed', weeks: 3, about: 'The same skills faster and on the move, plus more jumping.',
        days: [
          { title: 'Moving passes', focus: 'Passing on the move', minutes: 35,
            work: ['Shuffle and pass 5 rounds, faster tosses', 'Wall passing, alternate high and low'],
            drills: ['volleyball:shuffle-and-pass', 'volleyball:wall-platform-passing', 'volleyball:volleyball-cool-down'] },
          { title: 'Jump day', focus: 'Approach and block jumps', minutes: 35,
            work: ['Approach jumps 4 x 5, full rest', 'Block jumps 3 x 8 along the net'],
            drills: ['volleyball:volleyball-warm-up', 'volleyball:approach-jumps', 'volleyball:block-jumps'] },
          { title: 'Serve under pressure', focus: 'Serving accuracy', minutes: 40,
            work: ['Serve zones: miss a zone, start that zone again', 'Serve test: first serves in out of 20', 'Self-set to target 2 x 20'],
            drills: ['volleyball:serve-zones', 'volleyball:toss-consistency', 'volleyball:self-set-target'] }
        ] }
    ]
  },
  {
    id: 'swim-technique-and-speed', tests: ['plank', 'push-ups'], name: 'Swim Technique and Speed Program', sport: 'swimming', level: 'Intermediate', perWeek: 3,
    headline: 'Six weeks to a smoother freestyle and faster 25s',
    summary: 'Three pool sessions of 35 to 40 minutes a week: technique drills first, then aerobic sets and short sprints, plus a little dryland core. Built for swimmers who can already swim 200 m of freestyle.',
    who: 'Club, school and fitness swimmers who can swim 200 m freestyle without stopping.',
    gear: 'Pool, goggles; a pull buoy and kickboard help',
    phases: [
      { name: 'Technique', weeks: 2, about: 'Long, relaxed strokes: catch, rotation and kick timing.',
        days: [
          { title: 'Catch and reach', focus: 'Freestyle technique', minutes: 35,
            work: ['Catch-up freestyle 6 x 25 m', 'Fingertip drag 4 x 25 m', 'Easy 200 m focusing on long strokes'],
            drills: ['swimming:swim-drill-warm-up', 'swimming:catch-up-freestyle', 'swimming:fingertip-drag'] },
          { title: 'Kick and rotation', focus: 'Body rotation and kick', minutes: 35,
            work: ['Six-kick switch 6 x 25 m', 'Streamline kicks 6 x 15 m'],
            drills: ['swimming:dryland-activation', 'swimming:six-kick-switch', 'swimming:streamline-kicks'] },
          { title: 'Aerobic base', focus: 'Endurance', minutes: 40,
            work: ['Pull buoy aerobic set at a steady pace', 'Dryland core 2 rounds after the swim'],
            drills: ['swimming:pull-buoy-aerobic', 'swimming:swim-dryland-core', 'swimming:swim-cool-down'] }
        ] },
      { name: 'Build', weeks: 2, about: 'Hold your new technique at a faster pace.',
        days: [
          { title: 'Descending 100s', focus: 'Endurance and pace', minutes: 40,
            work: ['Descending 100s: each one a little faster', 'Catch-up freestyle 4 x 25 m to reset form'],
            drills: ['swimming:swim-drill-warm-up', 'swimming:descending-100s', 'swimming:catch-up-freestyle'] },
          { title: 'Speed starts', focus: 'Sprint speed', minutes: 35,
            work: ['Streamline kicks 6 x 15 m', 'Sprint 25s 6 x 25 m with full rest'],
            drills: ['swimming:streamline-kicks', 'swimming:sprint-25s', 'swimming:swim-cool-down'] },
          { title: 'Strong core', focus: 'Dryland strength', minutes: 35,
            work: ['Dryland core 3 rounds', 'Pull buoy aerobic set'],
            drills: ['swimming:dryland-activation', 'swimming:swim-dryland-core', 'swimming:pull-buoy-aerobic'] }
        ] },
      { name: 'Sharpen', weeks: 2, about: 'Faster sprints with full rest, and a time trial at the end.',
        days: [
          { title: 'Race pace', focus: 'Speed', minutes: 40,
            work: ['Sprint 25s 8 x 25 m', 'Six-kick switch 4 x 25 m easy'],
            drills: ['swimming:swim-drill-warm-up', 'swimming:sprint-25s', 'swimming:six-kick-switch'] },
          { title: 'Smooth and fast', focus: 'Technique at speed', minutes: 40,
            work: ['Descending 100s', 'Fingertip drag 4 x 25 m'],
            drills: ['swimming:descending-100s', 'swimming:fingertip-drag', 'swimming:swim-cool-down'] },
          { title: 'Time trial', focus: 'Test day', minutes: 40,
            work: ['Warm up 300 m', 'Time a 100 m freestyle and compare it with week 1', 'Easy 200 m'],
            drills: ['swimming:swim-drill-warm-up', 'swimming:sprint-25s', 'swimming:swim-cool-down'] }
        ] }
    ]
  },
  {
    id: 'golf-short-game', tests: ['plank'], name: 'Golf Short Game Program', sport: 'golf', level: 'All levels', perWeek: 3,
    headline: 'Four weeks to fewer putts and better chips',
    summary: 'Three practice sessions of 30 to 40 minutes a week on putting, lag putting, chipping and a repeatable swing, with scores to beat each week. Most strokes are saved within 50 metres of the hole.',
    who: 'Golfers of any level who want lower scores without more range balls.',
    gear: 'Putter, wedge, balls, a few tees or coins; a practice green helps',
    phases: [
      { name: 'Foundations', weeks: 2, about: 'A square putter face, good speed control and a clean chip.',
        days: [
          { title: 'Start line', focus: 'Putting', minutes: 30,
            work: ['Gate putting: 20 putts through the gate', 'Clock drill at 1 m'],
            drills: ['golf:golf-warm-up', 'golf:gate-putting', 'golf:clock-drill'] },
          { title: 'Speed control', focus: 'Lag putting', minutes: 30,
            work: ['Lag ladder 3 rounds', 'Count putts that finish within a putter length'],
            drills: ['golf:golf-warm-up', 'golf:lag-ladder', 'golf:golf-cool-down'] },
          { title: 'Chip and swing', focus: 'Short game', minutes: 35,
            work: ['Chip to a landing spot 3 x 10', 'Feet-together swings 20 balls'],
            drills: ['golf:range-warm-up', 'golf:chip-landing-spot', 'golf:feet-together-swings'] }
        ] },
      { name: 'Scoring', weeks: 2, about: 'Practise like you play: one ball, a score and a little pressure.',
        days: [
          { title: 'Clock challenge', focus: 'Putting under pressure', minutes: 35,
            work: ['Clock drill at 1, 1.5 and 2 m: start over after a miss', 'Gate putting 10 left-to-right, 10 right-to-left'],
            drills: ['golf:clock-drill', 'golf:gate-putting', 'golf:golf-cool-down'] },
          { title: 'Up and down', focus: 'Chipping and putting', minutes: 40,
            work: ['Chip then putt out from 5 spots, count your score', 'Lag ladder 2 rounds'],
            drills: ['golf:chip-landing-spot', 'golf:lag-ladder', 'golf:golf-warm-up'] },
          { title: 'Swing and power', focus: 'Full swing', minutes: 35,
            work: ['Pause at the top 15 balls', 'Alignment stick path 15 balls', 'Rotational throws 3 x 6 per side'],
            drills: ['golf:pause-at-top', 'golf:alignment-stick-path', 'golf:rotational-throws'] }
        ] }
    ]
  },
  {
    id: 'badminton-footwork-and-shots', tests: ['spider', 'serve-in'], name: 'Badminton Footwork Program', sport: 'badminton', level: 'All levels', perWeek: 3,
    headline: 'Four weeks to quicker court coverage and cleaner shots',
    summary: 'Three sessions of 30 to 40 minutes a week: shadow footwork, serves, clears, net play, drops, smashes and defence. Most sessions need a partner; footwork days work alone.',
    who: 'Badminton players of any level who want to move better and make fewer errors.',
    gear: 'Racket, shuttles, a court; a partner for most sessions; cones or shuttles as markers',
    phases: [
      { name: 'Move and control', weeks: 2, about: 'Footwork patterns and steady, consistent shots.',
        days: [
          { title: 'Footwork base', focus: 'Footwork', minutes: 30,
            work: ['Six-corner shadow footwork 5 x 30 s', 'Lunge and recover 4 rounds, time each one'],
            drills: ['badminton:badminton-warm-up', 'badminton:shadow-footwork', 'badminton:badminton-agility'] },
          { title: 'Serve and clear', focus: 'Serve and overhead clear', minutes: 35,
            work: ['High serve to targets 15, low serve 15', 'Overhead clear rally: beat your record'],
            drills: ['badminton:high-serve-targets', 'badminton:clear-rally', 'badminton:badminton-cool-down'] },
          { title: 'Net and lift', focus: 'Net play', minutes: 35,
            work: ['Net shot tumble 6 x 45 s', 'Drop and lift 4 rounds each'],
            drills: ['badminton:badminton-warm-up', 'badminton:net-shots', 'badminton:drop-and-lift'] }
        ] },
      { name: 'Attack and defend', weeks: 2, about: 'Faster rallies: smash, defend and drive.',
        days: [
          { title: 'Smash day', focus: 'Smash', minutes: 35,
            work: ['Smash and recover 3 x 8', 'Shadow footwork 3 x 30 s, random corners'],
            drills: ['badminton:smash-practice', 'badminton:shadow-footwork', 'badminton:badminton-cool-down'] },
          { title: 'Defence and drives', focus: 'Defence', minutes: 35,
            work: ['Defence blocks 6 x 30 s', 'Fast drive rally 5 rounds'],
            drills: ['badminton:badminton-warm-up', 'badminton:defence-blocks', 'badminton:drive-rally'] },
          { title: 'Test day', focus: 'Footwork and serve', minutes: 40,
            work: ['Spider test or timed lunge and recover: beat week 1', 'Serve test: 20 serves, count the good ones', 'Clear rally record'],
            drills: ['badminton:badminton-agility', 'badminton:high-serve-targets', 'badminton:clear-rally'] }
        ] }
    ]
  },
  {
    id: 'cricket-skills', tests: ['sprint-20m'], name: 'Cricket Skills Program', sport: 'cricket', level: 'All levels', perWeek: 3,
    headline: 'Four weeks of better batting, sharper bowling and safer hands',
    summary: 'Three sessions of 35 to 40 minutes a week: batting technique, target bowling, catching and throwing, plus running between the wickets. Most of it works with a partner and a tennis ball.',
    who: 'Cricketers of any level getting ready for the season or wanting more structure in their practice.',
    gear: 'Bat, tennis or cricket balls, stumps or a cone target, a partner for most sessions',
    phases: [
      { name: 'Technique', weeks: 2, about: 'Clean, repeatable technique with bat and ball.',
        days: [
          { title: 'Straight bat', focus: 'Batting', minutes: 35,
            work: ['Shadow drives 3 x 10', 'Hanging ball drives 3 x 12'],
            drills: ['cricket:cricket-warm-up', 'cricket:shadow-drives', 'cricket:hanging-ball-drives'] },
          { title: 'Line and length', focus: 'Bowling', minutes: 35,
            work: ['Run-up rhythm 10 run-throughs', 'Target bowling: 3 overs, count hits'],
            drills: ['cricket:cricket-warm-up', 'cricket:run-up-rhythm', 'cricket:target-bowling'] },
          { title: 'Safe hands', focus: 'Fielding', minutes: 35,
            work: ['High catches 20', 'Throw at the stumps 3 x 8', 'Running between the wickets 6 runs'],
            drills: ['cricket:catching-warm-up', 'cricket:high-catches', 'cricket:throw-at-stumps', 'cricket:running-between-wickets'] }
        ] },
      { name: 'Match ready', weeks: 2, about: 'The same skills under pressure and with more variety.',
        days: [
          { title: 'Attack the ball', focus: 'Batting against pace', minutes: 40,
            work: ['Attack the ball drill 3 x 8', 'Pull shot practice 3 x 8'],
            drills: ['cricket:attack-the-ball', 'cricket:pull-and-hook', 'cricket:cricket-cool-down'] },
          { title: 'Death bowling', focus: 'Bowling variations', minutes: 40,
            work: ['Yorker target bowling: 3 overs', 'Target bowling at a good length: 2 overs'],
            drills: ['cricket:cricket-warm-up', 'cricket:yorker-target', 'cricket:target-bowling'] },
          { title: 'Fielding test', focus: 'Fielding and running', minutes: 35,
            work: ['Throw at the stumps: count direct hits from 20', 'Timed 20 m sprint and running between the wickets'],
            drills: ['cricket:throw-at-stumps', 'cricket:running-between-wickets', 'cricket:high-catches'] }
        ] }
    ]
  },
  {
    id: 'rugby-preseason', tests: ['sprint-10m', 'push-ups'], name: 'Rugby Preseason Program', sport: 'rugby', level: 'Intermediate', perWeek: 3,
    headline: 'Five weeks to be fit, strong in contact and sharp with the ball',
    summary: 'Three sessions of 40 to 45 minutes a week: handling, tackle technique, leg drive, evasion and rugby conditioning. Build-up first, then game-speed work in the last weeks.',
    who: 'Rugby players preparing for the season. Contact drills use a pad or bag and are done at a controlled pace first.',
    gear: 'Ball, tackle bag or pad, cones; a partner for handling and contact work',
    phases: [
      { name: 'Build', weeks: 2, about: 'Technique first: safe tackling, passing on both sides and a fitness base.',
        days: [
          { title: 'Hands', focus: 'Handling', minutes: 40,
            work: ['Wall spin pass 3 x 20 each side', 'Hands up catch and pass 4 lengths'],
            drills: ['rugby:rugby-handling-warm-up', 'rugby:wall-spin-pass', 'rugby:hands-up-catch-pass'] },
          { title: 'Tackle technique', focus: 'Tackle technique', minutes: 40,
            work: ['Kneeling tackle 3 x 6 each shoulder', 'Wall leg drive 4 x 10 s'],
            drills: ['rugby:rugby-warm-up', 'rugby:kneeling-tackle', 'rugby:wall-leg-drive'] },
          { title: 'Engine', focus: 'Conditioning', minutes: 40,
            work: ['Rugby shuttles 4 sets', 'Ground ball pickups 3 rounds'],
            drills: ['rugby:rugby-warm-up', 'rugby:rugby-shuttles', 'rugby:ground-ball-pickups'] }
        ] },
      { name: 'Game speed', weeks: 3, about: 'Contact, evasion and fitness at match intensity.',
        days: [
          { title: 'Beat a defender', focus: 'Evasion', minutes: 45,
            work: ['Side-step 8 each way', 'Swerve and accelerate 6 reps'],
            drills: ['rugby:rugby-warm-up', 'rugby:side-step', 'rugby:swerve-and-accelerate'] },
          { title: 'Win the contact', focus: 'Contact and offload', minutes: 45,
            work: ['Contact and offload 10 each side', 'Wall leg drive 4 x 12 s'],
            drills: ['rugby:offload-drill', 'rugby:wall-leg-drive', 'rugby:rugby-cool-down'] },
          { title: 'Match fitness', focus: 'Conditioning and kicking', minutes: 45,
            work: ['Rugby shuttles 5 sets', 'Kicking to space 16 kicks'],
            drills: ['rugby:rugby-shuttles', 'rugby:kicking-accuracy', 'rugby:rugby-cool-down'] }
        ] }
    ]
  },
  {
    id: 'baseball-preseason', tests: ['sprint-20m', 'broad-jump'], name: 'Baseball Preseason Program', sport: 'baseball', level: 'All levels', perWeek: 3,
    headline: 'Four weeks to a sharper swing, a stronger arm and quicker feet',
    summary: 'Three sessions of 35 to 45 minutes a week: hitting in three zones, a throwing progression, infield footwork and base running. Arm care is built into every session.',
    who: 'Baseball players getting ready for the season, from beginners to high school.',
    gear: 'Bat, glove, balls, a tee and a net or field; a partner for throwing and fielding',
    phases: [
      { name: 'Groove it', weeks: 2, about: 'Clean mechanics: a balanced swing, an easy throwing build-up and good fielding position.',
        days: [
          { title: 'Swing basics', focus: 'Hitting', minutes: 40,
            work: ['Tee in three zones 3 x 10', 'Load and hold swings 2 x 10'],
            drills: ['baseball:arm-care-warm-up', 'baseball:tee-three-zones', 'baseball:load-hold-swings'] },
          { title: 'Arm and glove', focus: 'Throwing and fielding', minutes: 40,
            work: ['Throwing progression to 30 m', 'Wall ball fielding 3 x 2 min'],
            drills: ['baseball:throwing-progression-warm-up', 'baseball:wall-ball-fielding', 'baseball:crow-hop-throws'] },
          { title: 'Speed', focus: 'Base running', minutes: 35,
            work: ['Home to first 6 sprints', 'Base stealing jumps 6 reps'],
            drills: ['baseball:arm-care-warm-up', 'baseball:home-to-first', 'baseball:base-stealing-jumps'] }
        ] },
      { name: 'Game ready', weeks: 2, about: 'Moving pitches, game-speed fielding and turning double plays.',
        days: [
          { title: 'Live swings', focus: 'Hitting moving pitches', minutes: 45,
            work: ['Soft toss 3 x 10', 'Tee in three zones 2 x 10, game speed'],
            drills: ['baseball:soft-toss', 'baseball:tee-three-zones', 'baseball:baseball-cool-down'] },
          { title: 'Infield work', focus: 'Fielding', minutes: 45,
            work: ['Short hops 3 x 10', 'Double play turns 10 each side'],
            drills: ['baseball:short-hops', 'baseball:double-play-turns', 'baseball:crow-hop-throws'] },
          { title: 'Long toss and test', focus: 'Throwing and speed', minutes: 40,
            work: ['Long toss build-up', 'Timed 20 m sprint and broad jump: compare with week 1'],
            drills: ['baseball:long-toss', 'baseball:home-to-first', 'baseball:baseball-cool-down'] }
        ] }
    ]
  },
  {
    id: 'basketball-shooting', tests: ['free-throws', 'five-spot'], name: 'Basketball Shooting Program', sport: 'basketball', level: 'All levels', perWeek: 3,
    headline: 'Four weeks to a more reliable jump shot and better finishing',
    summary: 'Three sessions of 30 to 40 minutes a week: form shooting, catch-and-shoot, pull-ups, free throws and finishing at the rim. Count every make so you can see your percentage climb.',
    who: 'Basketball players of any level with a ball and a hoop. Most sessions work alone; a rebounder or partner helps.',
    gear: 'Basketball, a hoop; a partner or rebounder helps for catch-and-shoot',
    phases: [
      { name: 'Form and touch', weeks: 2, about: 'Build one repeatable shot close to the rim, then move out.',
        days: [
          { title: 'Form first', focus: 'Shooting form', minutes: 30,
            work: ['Form shooting ladder: 10 makes per spot', 'Free throws: 2 x 10, count makes'],
            drills: ['basketball:court-warm-up', 'basketball:form-shooting-ladder', 'basketball:free-throw-cool-down'] },
          { title: 'Finish strong', focus: 'Finishing', minutes: 30,
            work: ['Mikan drill 3 x 30 s', 'Two-side layups: 10 each side'],
            drills: ['basketball:ball-handling-warm-up', 'basketball:mikan-drill', 'basketball:layup-lines'] },
          { title: 'Catch and shoot', focus: 'Catch-and-shoot', minutes: 35,
            work: ['Five-spot catch-and-shoot: 5 shots per spot, count makes', 'Free throws 10'],
            drills: ['basketball:court-warm-up', 'basketball:five-spot-catch-and-shoot', 'basketball:free-throw-cool-down'] }
        ] },
      { name: 'Game shots', weeks: 2, about: 'Shots off the dribble, at game speed and when tired.',
        days: [
          { title: 'Pull-ups', focus: 'Shooting off the dribble', minutes: 35,
            work: ['One-dribble pull-up series: 10 each way', 'Form shooting 20 makes to reset'],
            drills: ['basketball:ball-handling-warm-up', 'basketball:one-dribble-pull-up', 'basketball:form-shooting-ladder'] },
          { title: 'Tired shooting', focus: 'Shooting under fatigue', minutes: 40,
            work: ['Lane agility sprints then 2 free throws, 5 rounds', 'Five-spot catch-and-shoot'],
            drills: ['basketball:lane-agility-sprints', 'basketball:free-throw-cool-down', 'basketball:five-spot-catch-and-shoot'] },
          { title: 'Test day', focus: 'Shooting test', minutes: 35,
            work: ['Five-spot test: 25 shots, count makes and compare with week 1', 'Free throw test: 20 shots'],
            drills: ['basketball:court-warm-up', 'basketball:five-spot-catch-and-shoot', 'basketball:free-throw-cool-down'] }
        ] }
    ]
  },
  {
    id: 'soccer-ball-mastery', tests: ['juggling', 'sprint-10m'], name: 'Soccer Ball Mastery Program', sport: 'soccer', level: 'All levels', perWeek: 3,
    headline: 'Four weeks to a better first touch, closer dribbling and cleaner finishing',
    summary: 'Three sessions of 30 to 35 minutes a week with a ball and a wall: first touch, both-feet dribbling, passing and shooting. Built to do on your own, with numbers to beat every week.',
    who: 'Soccer players of any level who want more time on the ball, at home or at the park.',
    gear: 'Ball, a wall, 6 to 10 cones; a goal or targets for shooting days',
    phases: [
      { name: 'Touch', weeks: 2, about: 'Lots of touches with both feet: control, juggling and passing against a wall.',
        days: [
          { title: 'First touch', focus: 'First touch', minutes: 30,
            work: ['Wall pass, two touch: 4 x 2 min, both feet', 'Juggling: beat your record'],
            drills: ['soccer:ball-warm-up', 'soccer:wall-pass-two-touch', 'soccer:juggling-ladder'] },
          { title: 'Close control', focus: 'Dribbling', minutes: 30,
            work: ['Cone dribble with both feet: 3 laps each way', '1v1 moves against a cone: 10 of each move'],
            drills: ['soccer:ball-warm-up', 'soccer:cone-dribble-both-feet', 'soccer:one-v-one-moves'] },
          { title: 'Pass and finish', focus: 'Passing and finishing', minutes: 35,
            work: ['Passing through gates: count gates in 60 s', 'Shooting for the corners: 20 shots'],
            drills: ['soccer:rondo-style-warm-up', 'soccer:passing-gates', 'soccer:shooting-placement'] }
        ] },
      { name: 'Game speed', weeks: 2, about: 'The same skills faster and on the move, with your weaker foot doing more.',
        days: [
          { title: 'Receive and finish', focus: 'Receiving and finishing', minutes: 35,
            work: ['Receive across the body and finish: 3 x 8', 'Wall pass, one touch: 3 x 1 min'],
            drills: ['soccer:ball-warm-up', 'soccer:receive-and-finish', 'soccer:wall-pass-two-touch'] },
          { title: 'Dribble at speed', focus: 'Dribbling at speed', minutes: 35,
            work: ['Cone shuttle with the ball 5 rounds', 'Cone dribble, weaker foot only, 3 laps'],
            drills: ['soccer:cone-shuttle', 'soccer:cone-dribble-both-feet', 'soccer:soccer-cool-down'] },
          { title: 'Test day', focus: 'Ball mastery test', minutes: 35,
            work: ['Juggling record and 10 m sprint: compare with week 1', 'Shooting for the corners: count hits out of 20'],
            drills: ['soccer:juggling-ladder', 'soccer:shooting-placement', 'soccer:soccer-cool-down'] }
        ] }
    ]
  },
  {
    id: 'home-workout', tests: ['push-ups', 'plank'], name: 'Home Workout Program', sport: 'any', level: 'All levels', perWeek: 3,
    headline: 'Four weeks of no-equipment training that makes you a better athlete',
    summary: 'Three sessions of 25 to 35 minutes a week at home: strength, power, core, balance and conditioning with your body weight only. A great base for any sport, or a plan for when you cannot get to practice.',
    who: 'Athletes of any sport and level with a small space at home. No equipment needed.',
    gear: 'None; a small space (2 by 2 metres) and a wall',
    phases: [
      { name: 'Foundations', weeks: 2, about: 'Learn the movements well and build a base of strength and stability.',
        days: [
          { title: 'Strength circuit', focus: 'Strength', minutes: 30,
            work: ['Bodyweight circuit: 3 rounds', 'Split squats 3 x 8 per leg'],
            drills: ['general:mobility-flow-warm-up', 'general:bodyweight-circuit', 'general:split-squats'] },
          { title: 'Core and balance', focus: 'Core and balance', minutes: 25,
            work: ['Core stability set 2 rounds', 'Single-leg balance and reach 2 rounds', 'Glute bridge march 3 x 10'],
            drills: ['general:general-warm-up', 'general:core-stability', 'general:single-leg-balance', 'general:glute-bridge-march'] },
          { title: 'Light power', focus: 'Power and footwork', minutes: 30,
            work: ['Pogo jumps 3 x 20', 'Jump and land 3 x 5', 'Lateral shuffles 4 x 20 s'],
            drills: ['general:jump-rope-warm-up', 'general:pogo-jumps', 'general:jump-and-land', 'general:lateral-shuffles'] }
        ] },
      { name: 'Build', weeks: 2, about: 'More reps, more power and a short conditioning finisher.',
        days: [
          { title: 'Strength plus', focus: 'Strength', minutes: 35,
            work: ['Bodyweight circuit: 4 rounds, slower lowering', 'Split squats 3 x 10 per leg'],
            drills: ['general:mobility-flow-warm-up', 'general:bodyweight-circuit', 'general:split-squats'] },
          { title: 'Power and reaction', focus: 'Power and reaction', minutes: 30,
            work: ['Broad jump and stick 4 x 3', 'Reaction ball drops 3 x 8 (with a partner) or pogo jumps'],
            drills: ['general:general-warm-up', 'general:broad-jump-stick', 'general:reaction-ball', 'general:pogo-jumps'] },
          { title: 'Engine and test', focus: 'Conditioning', minutes: 35,
            work: ['Tempo intervals in place: 8 x 30 s on, 30 s off', 'Push-up and plank test: compare with week 1'],
            drills: ['general:general-warm-up', 'general:tempo-intervals', 'general:core-stability', 'general:breathing-cool-down'] }
        ] }
    ]
  }
];
