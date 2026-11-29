// Drill library, part 4: more warm-ups and cool-downs, so sessions do not start the same way every day.
// Merged into the other parts by tools/build-drills.mjs (arrays are added, not replaced).
export default {
  basketball: [
    { id: 'ball-handling-warm-up', name: 'Ball-handling warm-up', focus: 'Warm-up', phase: 'warmup', level: 'All levels', min: 7, gear: 'Ball', space: 'Half court',
      steps: ['Wrap the ball around your head, waist and knees, ten times each way.', 'Figure-eight through your legs for 30 seconds.', 'Jog the length of the court dribbling right-handed, back left-handed.', 'Finish with ten layups, alternating sides.'],
      cues: ['Fingertips, not palms', 'Eyes up as you jog'], easier: 'Walk the dribbling lengths.', harder: 'Add crossovers every three dribbles on the jog.',
      muscles: ['forearms', 'calves', 'quads', 'deltoids'] }
  ],
  soccer: [
    { id: 'rondo-style-warm-up', name: 'Passing pattern warm-up', focus: 'Warm-up', phase: 'warmup', level: 'All levels', min: 8, gear: 'Ball, 4 cones', space: 'Small grid',
      steps: ['Set four cones in a square about ten steps apart.', 'Pass to a cone, jog after the ball, and pass to the next cone around the square.', 'Two laps with the right foot, two with the left.', 'Finish with open hip circles and two short sprints.'],
      cues: ['Pass and move', 'Receive on the back foot'], easier: 'Make the square smaller.', harder: 'Two-touch only and jog faster.',
      muscles: ['adductors', 'quads', 'calves', 'hamstrings'] }
  ],
  tennis: [
    { id: 'mini-tennis-warm-up', name: 'Mini tennis warm-up', focus: 'Warm-up', phase: 'warmup', level: 'All levels', min: 8, gear: 'Racket, balls, partner or wall', space: 'Service boxes',
      steps: ['Rally softly inside the service boxes with a partner, or against a wall from close range.', 'Use short, relaxed swings with topspin.', 'Move your feet for every ball, even the easy ones.', 'After four minutes, step back to the baseline and rally at half pace.'],
      cues: ['Soft hands, full finish', 'Split step every time'], easier: 'Catch every other ball.', harder: 'Count the longest rally and try to beat it.',
      muscles: ['forearms', 'deltoids', 'calves', 'obliques'] }
  ],
  football: [
    { id: 'football-movement-prep', name: 'Movement prep circuit', focus: 'Warm-up', phase: 'warmup', level: 'All levels', min: 8, gear: 'None', space: '15 yards',
      steps: ['Inchworms for 10 yards.', 'Spider-Man lunges with a reach for 10 yards.', 'Lateral shuffles both ways, then backpedal 10 yards.', 'Two 20-yard accelerations at 70% then 85%.'],
      cues: ['Long, slow stretches first', 'Fast feet at the end'], easier: 'Walk the lengths.', harder: 'Add a quick change of direction to each acceleration.',
      muscles: ['hamstrings', 'glutes', 'quads', 'abs', 'adductors'] }
  ],
  baseball: [
    { id: 'throwing-progression-warm-up', name: 'Throwing progression warm-up', focus: 'Warm-up', phase: 'warmup', level: 'All levels', min: 8, gear: 'Ball, partner', space: 'Field',
      steps: ['Jog and do arm circles for two minutes.', 'Kneeling throws to a partner from 20 feet, ten throws.', 'Standing throws from 45 feet, ten throws.', 'Ten throws from 60 feet with a step behind each.'],
      cues: ['Easy before hard', 'Hit your partner’s chest'], easier: 'Stop at 45 feet.', harder: 'Add five crow-hop throws at the end.',
      muscles: ['deltoids', 'trapezius', 'obliques', 'quads'] }
  ],
  volleyball: [
    { id: 'pepper-warm-up', name: 'Pepper warm-up', focus: 'Warm-up', phase: 'warmup', level: 'All levels', min: 8, gear: 'Ball, partner (or a wall)', space: 'Small space',
      steps: ['Pass to your partner, they set, you hit a controlled down ball back.', 'Switch roles after every three contacts.', 'Keep it going for two minutes at a time.', 'Without a partner, pass, set and hit against a wall.'],
      cues: ['Control first, power later', 'Stay low on the pass'], easier: 'Catch and toss instead of setting.', harder: 'Add a dig from a harder hit.',
      muscles: ['forearms', 'deltoids', 'quads', 'triceps'] }
  ],
  swimming: [
    { id: 'swim-drill-warm-up', name: 'Drill-mix warm-up', focus: 'Warm-up', phase: 'warmup', level: 'All levels', min: 10, gear: 'Pool', space: 'Pool lane',
      steps: ['Swim 100 easy freestyle.', '100 kick on your back with arms at your sides.', '100 as 25 drill / 25 swim, choosing any drill you like.', '4 x 25 building speed with 15 seconds rest.'],
      cues: ['Relaxed and long', 'Build, don’t sprint'], easier: 'Halve every distance.', harder: 'Add 100 easy backstroke.',
      muscles: ['lats', 'deltoids', 'quads', 'calves'] }
  ],
  cricket: [
    { id: 'catching-warm-up', name: 'Catching and throwing warm-up', focus: 'Warm-up', phase: 'warmup', level: 'All levels', min: 7, gear: 'Ball, partner or wall', space: 'Outfield',
      steps: ['Jog a lap, then do arm circles and side shuffles.', 'Underarm catches with a partner from five metres, 20 catches.', 'Step back to ten metres and throw overarm, 15 throws.', 'Finish with five flat, fast catches each side.'],
      cues: ['Watch it into your hands', 'Give with the catch'], easier: 'Stay at five metres.', harder: 'Partner throws a little wide so you have to move.',
      muscles: ['deltoids', 'forearms', 'quads', 'calves'] }
  ],
  rugby: [
    { id: 'rugby-handling-warm-up', name: 'Handling warm-up', focus: 'Warm-up', phase: 'warmup', level: 'All levels', min: 8, gear: 'Ball, partner', space: '20 metres',
      steps: ['Jog side by side with a partner, passing the ball back and forth.', 'Switch sides every length so you pass both ways.', 'Add skips, high knees and side steps between passes.', 'Finish with two faster lengths.'],
      cues: ['Hands up as a target', 'Pass in front of your partner'], easier: 'Walk and pass.', harder: 'Add a third player and loop around.',
      muscles: ['quads', 'calves', 'deltoids', 'forearms'] }
  ],
  golf: [
    { id: 'range-warm-up', name: 'Range warm-up routine', focus: 'Warm-up', phase: 'warmup', level: 'All levels', min: 10, gear: 'Clubs, balls', space: 'Range',
      steps: ['Five slow practice swings, then ten half-swing wedges.', 'Ten shots with a mid iron at three-quarter speed.', 'Five drives, starting smooth.', 'Finish with three shots you would hit on the first hole.'],
      cues: ['Rhythm before speed', 'Pick a target every time'], easier: 'Wedges and mid irons only.', harder: 'Hit each shot to a different target.',
      muscles: ['obliques', 'forearms', 'glutes', 'deltoids'] }
  ],
  general: [
    { id: 'jump-rope-warm-up', name: 'Jump rope warm-up', focus: 'Warm-up', phase: 'warmup', level: 'All levels', min: 6, gear: 'Jump rope', space: 'Small space',
      steps: ['Two minutes of easy two-foot jumps.', 'One minute alternating feet like jogging.', '30 seconds on each foot.', 'Finish with 20 seconds as fast as you can.'],
      cues: ['Small jumps, light landings', 'Turn the rope with your wrists'], easier: 'Jump without the rope.', harder: 'Add double-unders in the last minute.',
      muscles: ['calves', 'quads', 'forearms', 'deltoids'] },
    { id: 'mobility-flow-warm-up', name: 'Mobility flow warm-up', focus: 'Warm-up', phase: 'warmup', level: 'All levels', min: 7, gear: 'None', space: 'Small space',
      steps: ['World’s greatest stretch: lunge, elbow to instep, twist up, five each side.', 'Ten deep bodyweight squats with a pause at the bottom.', 'Ten glute bridges.', 'Twenty jumping jacks.'],
      cues: ['Breathe into each position', 'Move slowly, then faster'], easier: 'Fewer reps and smaller range.', harder: 'Add ten lateral lunges each side.',
      muscles: ['hamstrings', 'glutes', 'adductors', 'obliques', 'quads'] },
    { id: 'breathing-cool-down', name: 'Breathing and mobility cool-down', focus: 'Cool-down', phase: 'cooldown', level: 'All levels', min: 6, gear: 'None', space: 'Small space',
      steps: ['Lie on your back, knees bent, and breathe in for four seconds and out for six, for one minute.', 'Knees fall slowly side to side, ten times.', 'Hug your knees to your chest for 30 seconds.', 'Child’s pose for one minute.'],
      cues: ['Long breath out', 'Let your shoulders drop'], easier: 'Just the breathing and child’s pose.', harder: 'Add a seated hamstring stretch.',
      muscles: ['obliques', 'glutes', 'lats', 'hamstrings'] }
  ]
};
