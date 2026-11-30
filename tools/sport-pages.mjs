// Guide pages for the sports added after the first ten (whose pages are hand-written).
// tools/build-drills.mjs writes each page from this when it is missing or was built by it,
// then fills its drill section like every other sport page.
//   key    the drill library key (tools/drills/*.mjs)
//   title  must contain "N Free" so the builder keeps the drill count right
export default [
  {
    key: 'running', name: 'Running', page: 'running-training.html', app: 'Running',
    title: 'Running Workouts: 11 Free Sprint, Form and Endurance Drills',
    desc: '11 free running drills and workouts with step-by-step instructions: strides, hill sprints, tempo runs, 400 m repeats, form drills and runner strength, plus a free AI coach that plans your training.',
    kicker: 'Running and track training', h1: 'Running workouts and drills',
    lead: 'Sprinters, distance runners and athletes who just want to run faster. CogniCoachAI plans form drills, speed work, tempo runs and the strength that keeps runners healthy, sized to your level and the time you have.',
    cta: 'Build my running session',
    focus: [['Speed', 'Starts, hill sprints and strides for a faster top end.'], ['Running form', 'Posture, cadence and foot strike drills.'], ['Endurance', 'Tempo runs, intervals and easy long runs.'], ['Strength', 'Single-leg strength and calf work that prevents injuries.']],
    plan: [['8 min', 'Warm-up', 'Easy jog, leg swings and form drills.'], ['6 min', 'Strides', 'Four relaxed strides building to 85%.'], ['20 min', 'Main set', 'Tempo run or intervals at the right pace for you.'], ['6 min', 'Strength', 'Calf raises, single-leg deadlifts and side plank.'], ['5 min', 'Cool-down', 'Walk and stretch calves, hips and hamstrings.']],
    faq: [['How often should I run?', 'Three or four runs a week is plenty for most athletes, with at least one easy day between hard sessions. Your coach spaces them for you in Your week.'],
      ['How do I get faster at running?', 'Mix short, fast work (strides, hill sprints) with steady tempo runs and a little strength training. The Speed and Agility program on this site does exactly that.'],
      ['Can I train for track and cross country here?', 'Yes. Type your event or goal as the focus, like 400 m or 5 km, and every drill is built for it.']],
    pill: 'Speed · Form · Endurance · Strength'
  },
  {
    key: 'hockey', name: 'Hockey', page: 'hockey-training.html', app: 'Hockey',
    title: 'Hockey Drills: 11 Free Stickhandling and Shooting Drills',
    desc: '11 free ice hockey drills with step-by-step instructions for stickhandling, shooting, skating power and conditioning, most of them off ice, plus a free AI coach that plans your training.',
    kicker: 'Ice hockey training', h1: 'Hockey training drills, on and off the ice',
    lead: 'Most improvement happens away from practice. CogniCoachAI plans stickhandling, shooting and the off-ice power and conditioning behind a stronger stride, in your garage, driveway or gym.',
    cta: 'Build my hockey session',
    focus: [['Stickhandling', 'Soft hands, toe drags and puck control with your eyes up.'], ['Shooting', 'Wrist shots, quick release and accuracy to the corners.'], ['Skating power', 'Skater jumps, slide-board strides and crossovers off the ice.'], ['Conditioning', 'Shift-length intervals that match the game.']],
    plan: [['8 min', 'Warm-up', 'Hip openers, lunges and quick hands with a ball.'], ['12 min', 'Stickhandling', 'Figure eights and toe drags with your head up.'], ['12 min', 'Shooting', 'Wrist shots to targets, then quick release.'], ['8 min', 'Power', 'Skater jumps and slide-board strides.'], ['5 min', 'Cool-down', 'Hip-flexor and groin stretches.']],
    faq: [['Can I train hockey at home?', 'Yes. Most drills here need only a stick, a ball or puck and a smooth surface or shooting pad. Set the location to home and your coach picks drills that fit.'],
      ['How do I get a stronger skating stride?', 'Off the ice, train lateral power and full extension: skater jumps, slide-board strides and single-leg strength. Your coach mixes them into your sessions.'],
      ['Does it work for field hockey too?', 'Type field hockey as your sport and every drill is written for it.']],
    pill: 'Stickhandling · Shooting · Skating · Conditioning'
  },
  {
    key: 'lacrosse', name: 'Lacrosse', page: 'lacrosse-drills.html', app: 'Lacrosse',
    title: 'Lacrosse Drills: 11 Free Wall Ball and Shooting Drills',
    desc: '11 free lacrosse drills with step-by-step instructions: wall ball, quick stick, shooting, dodging, ground balls and conditioning, plus a free AI coach that plans your practice.',
    kicker: 'Lacrosse training', h1: 'Lacrosse drills and practice plans',
    lead: 'Stick skills win games. CogniCoachAI plans wall ball, shooting, dodging and ground balls with both hands, plus the speed and conditioning to use them for four quarters.',
    cta: 'Build my lacrosse session',
    focus: [['Stick skills', 'Wall ball, quick stick and cradling with both hands.'], ['Shooting', 'Corners, shooting on the run and off the dodge.'], ['Dodging', 'Split, roll and face dodges with a quick first step.'], ['Conditioning', 'Shuttles and sprints with the stick in your hands.']],
    plan: [['8 min', 'Warm-up', 'Movement prep and easy wall ball, both hands.'], ['12 min', 'Wall ball', 'Wall ball 100 and quick stick.'], ['10 min', 'Dodging', 'Split dodges into shots, both directions.'], ['10 min', 'Shooting', 'Four corners, then shooting on the run.'], ['5 min', 'Cool-down', 'Chest, hip and hamstring stretches.']],
    faq: [['How much wall ball should I do?', 'Ten to fifteen minutes a day, both hands, does more for your stick skills than anything else. The Wall ball 100 drill is a good daily routine.'],
      ['Can I practise lacrosse alone?', 'Yes. Wall ball, shooting, dodging against cones and ground balls all work alone. Tell your coach you are on your own and it plans accordingly.'],
      ['Does it work for girls’ lacrosse?', 'Yes. Mention it in your focus or in Your coach and the drills are written for women’s rules and sticks.']],
    pill: 'Wall ball · Shooting · Dodging · Ground balls'
  },
  {
    key: 'softball', name: 'Softball', page: 'softball-practice.html', app: 'Softball',
    title: 'Softball Drills: 11 Free Hitting, Pitching and Fielding Drills | CogniCoachAI',
    desc: '11 free softball drills with step-by-step instructions for hitting, bunting, windmill pitching, fielding, throwing and base running, plus a free AI coach that plans your practice.',
    kicker: 'Softball training', h1: 'Softball drills and practice plans',
    lead: 'Fastpitch practice with a plan. CogniCoachAI builds hitting, pitching, fielding and base-running work for your position and level, so every rep counts.',
    cta: 'Build my softball session',
    focus: [['Hitting', 'Tee work, front toss and bunting.'], ['Pitching', 'Windmill mechanics, accuracy and spin.'], ['Fielding', 'Ground balls, fly balls and quick transfers.'], ['Speed', 'Base running, turns and first-step quickness.']],
    plan: [['8 min', 'Warm-up', 'Movement prep and progressive catch.'], ['12 min', 'Hitting', 'Tee work in three zones, then front toss.'], ['10 min', 'Fielding', 'Ground balls both sides and quick transfers.'], ['8 min', 'Base running', 'Rounding first and home to second.'], ['5 min', 'Cool-down', 'Shoulder care and hip stretches.']],
    faq: [['Can I practise softball at home?', 'Yes. Tee work into a net, pitching to a target and wall-ball fielding all work at home. Set the location and your coach picks drills that fit.'],
      ['How do I hit harder?', 'Clean contact first, then power: tee work in all three zones, front toss, and rotational strength. Your coach mixes them in.'],
      ['Is there pitching help for beginners?', 'Yes. Start with the K drill, then full windmill pitches to a target. Pick pitching as your focus and every drill is about it.']],
    pill: 'Hitting · Pitching · Fielding · Base running'
  },
  {
    key: 'pickleball', name: 'Pickleball', page: 'pickleball-drills.html', app: 'Pickleball',
    title: 'Pickleball Drills: 11 Free Dink, Drop and Serve Drills',
    desc: '11 free pickleball drills with step-by-step instructions for dinks, third-shot drops, serves, returns, volleys, resets and footwork, plus a free AI coach that plans your practice.',
    kicker: 'Pickleball training', h1: 'Pickleball drills and practice plans',
    lead: 'Win more points at the kitchen line. CogniCoachAI builds dinking, third-shot drop, serve and footwork practice for your level, solo against a wall or with a partner.',
    cta: 'Build my pickleball session',
    focus: [['Soft game', 'Dinks, third-shot drops and resets.'], ['Serve and return', 'Deep serves and returns that buy you time.'], ['Volleys', 'Fast hands and blocks at the kitchen line.'], ['Footwork', 'Split steps, shuffles and getting to the line.']],
    plan: [['6 min', 'Warm-up', 'Movement prep and a kitchen-line dink rally.'], ['10 min', 'Third-shot drops', 'Drops from the baseline, stepping in after each one.'], ['8 min', 'Serve and return', 'Deep serves to targets, deep returns and approach.'], ['8 min', 'Volleys', 'Fast-hands battle and drive-and-block.'], ['5 min', 'Cool-down', 'Calf, wrist, hip and shoulder stretches.']],
    faq: [['Can I practise pickleball alone?', 'Yes. Dink and volley against a wall, serve to targets and do kitchen-line footwork on your own. Tell your coach you are solo and every drill fits.'],
      ['What should beginners practise first?', 'Dinking, a consistent deep serve and return, and getting to the kitchen line. The soft game wins most points at every level.'],
      ['How do I get better at the third-shot drop?', 'Lots of reps from the baseline with a partner feeding deep, then from game situations. Pick soft game as your focus and your coach builds the session around it.']],
    pill: 'Dinks · Drops · Serves · Footwork'
  },
  {
    key: 'badminton', name: 'Badminton', page: 'badminton-drills.html', app: 'Badminton',
    title: 'Badminton Drills: 11 Free Footwork, Serve and Smash Drills',
    desc: '11 free badminton drills with step-by-step instructions for footwork, serves, clears, net shots, drops, smashes and defence, plus a free AI coach that plans your practice.',
    kicker: 'Badminton training', h1: 'Badminton drills and practice plans',
    lead: 'Faster around the court and cleaner shots. CogniCoachAI builds footwork, serve, overhead, net and defence practice for your level, with a partner or on your own.',
    cta: 'Build my badminton session',
    focus: [['Footwork', 'Split steps, lunges and recovering to the middle.'], ['Overhead shots', 'Clears, drops and smashes.'], ['Net play', 'Tight net shots and lifts.'], ['Defence', 'Blocks and drives against fast shots.']],
    plan: [['7 min', 'Warm-up', 'Movement prep, shadow swings and split steps.'], ['10 min', 'Footwork', 'Six-corner shadow footwork.'], ['10 min', 'Overheads', 'Clear rally, then drop and lift.'], ['8 min', 'Net and defence', 'Net shots and defence blocks.'], ['5 min', 'Cool-down', 'Calf, hip, shoulder and forearm stretches.']],
    faq: [['Can I practise badminton alone?', 'Yes. Shadow footwork, serving to targets and lunge-and-recover drills all work alone. Tell your coach you are solo and every drill fits.'],
      ['How do I get faster on the badminton court?', 'Split step as your opponent hits, take a long last step into each shot, and push straight back to the middle. Shadow footwork a few times a week builds it quickly.'],
      ['What should beginners practise first?', 'Grip, a high serve, the overhead clear and getting back to the middle after every shot.']],
    pill: 'Footwork · Clears · Net play · Smash'
  }
];
