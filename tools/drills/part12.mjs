// Drill library, part 12 (Dec 2026): two more drills each for running, swimming, pickleball, badminton and any sport.
// Muscles use the 14 body-map names.
export default {
  running: [
    { id: 'fartlek', name: 'Fartlek run', focus: 'Endurance', phase: 'main', level: 'All levels', min: 25, gear: 'None', space: 'Road, park or trail',
      steps: ['Jog easily for 5 minutes.', 'Then alternate: 1 minute faster (hard but controlled), 2 minutes easy jogging.', 'Repeat 5 to 6 times; pick landmarks like lamp posts if you prefer.', 'Jog easily for 5 minutes to finish.'],
      cues: ['Fast parts smooth, not all-out', 'Easy parts truly easy', 'Tall posture throughout'], easier: '30 seconds faster, 2 minutes easy, 4 times.', harder: '2 minutes faster, 1 minute easy, 6 times.',
      muscles: ['quads', 'calves', 'hamstrings', 'glutes'] },
    { id: 'arm-drive-drill', name: 'Arm drive drill', focus: 'Running form', phase: 'warmup', level: 'All levels', min: 5, gear: 'None', space: 'Small space',
      steps: ['Stand tall in a split stance, elbows bent at about 90 degrees.', 'Drive the arms front to back, hands from hip height to chin height, for 20 seconds.', 'Rest 20 seconds and repeat faster, keeping shoulders relaxed.', 'Finish with two 40 m runs focusing on the same arm action.'],
      cues: ['Cheek to cheek: chin to hip', 'Relaxed hands and shoulders', 'No crossing the body'], easier: 'Seated arm swings at a slow pace.', harder: 'Hold light water bottles for the stationary part.',
      muscles: ['deltoids', 'abs', 'trapezius', 'calves'] }
  ],
  swimming: [
    { id: 'breathing-pattern', name: 'Bilateral breathing set', focus: 'Technique', phase: 'main', level: 'All levels', min: 10, gear: 'Pool', space: 'One lane',
      steps: ['Swim 4 x 50 m freestyle breathing every 3 strokes, 20 seconds rest.', 'Then 4 x 50 m breathing every 2 strokes, alternating sides each length.', 'Focus on blowing all the air out under water.', 'Swim easy for 100 m.'],
      cues: ['Bubbles out under water', 'One goggle in the water', 'Rotate to breathe, do not lift'], easier: 'Use fins for the first set.', harder: 'Breathe every 5 strokes on one length in four.',
      muscles: ['lats', 'deltoids', 'abs', 'obliques'] },
    { id: 'flip-turns', name: 'Flip turn practice', focus: 'Speed', phase: 'main', level: 'Intermediate', min: 8, gear: 'Pool', space: 'One lane',
      steps: ['From 5 metres out, swim in fast and somersault at the wall, tucking tight.', 'Plant your feet, push off on your back, then rotate to your front in a streamline.', 'Do 2 dolphin or flutter kicks before breaking out.', 'Do 10 turns with an easy swim back.'],
      cues: ['Do not slow down into the wall', 'Tight tuck, chin to chest', 'Streamline off the wall'], easier: 'Practise somersaults in the middle of the pool first.', harder: 'Do 4 x 50 m with full-speed turns.',
      muscles: ['abs', 'quads', 'lats', 'calves'] }
  ],
  pickleball: [
    { id: 'wall-dinks', name: 'Solo wall dinks', focus: 'Soft game', phase: 'main', level: 'All levels', min: 8, gear: 'Paddle, ball, a wall', space: 'Small space',
      steps: ['Stand 2 to 3 metres from a wall with a line at net height (about 90 cm).', 'Dink softly so the ball just clears the line and comes back on one bounce.', 'Keep a rally going with forehands, then backhands, then alternating.', 'Do 4 rounds of 2 minutes and count your best rally.'],
      cues: ['Lift from the legs', 'Paddle face open', 'Soft grip'], easier: 'Let the ball bounce twice.', harder: 'Alternate a dink with a quick volley.',
      muscles: ['forearms', 'quads', 'deltoids'] },
    { id: 'erne-and-poach', name: 'Poach and cover', focus: 'Volleys', phase: 'main', level: 'Advanced', min: 8, gear: 'Paddle, balls, 3 partners or 1 feeder', space: 'Full court',
      steps: ['Play doubles positions at the kitchen line.', 'The feeder hits a slow ball toward your partner’s middle.', 'Cross and volley it away (poach); your partner slides behind you to cover.', 'Do 12 poaches each side.'],
      cues: ['Move as the feeder commits', 'Volley down at the feet', 'Partner switches at once'], easier: 'Walk the movement without a ball.', harder: 'Feeder mixes in lobs over the poacher.',
      muscles: ['quads', 'adductors', 'forearms', 'deltoids'] }
  ],
  badminton: [
    { id: 'shadow-overhead', name: 'Shadow overhead swings', focus: 'Overhead shots', phase: 'warmup', level: 'All levels', min: 5, gear: 'Racket', space: 'Small space',
      steps: ['Turn sideways, racket arm back, non-racket arm pointing up.', 'Swing through a clear, then a drop, then a smash, recovering each time.', 'Add a step back before each swing as if moving to the back court.', 'Do 3 rounds of 10 swings.'],
      cues: ['Point at the shuttle', 'Elbow high', 'Snap the forearm'], easier: 'Swing without the step back.', harder: 'Add a scissor kick jump on the smash.',
      muscles: ['deltoids', 'triceps', 'obliques', 'lats'] },
    { id: 'multi-shuttle', name: 'Multi-shuttle feeding', focus: 'Footwork', phase: 'main', level: 'Intermediate', min: 10, gear: 'Racket, a bucket of shuttles, partner', space: 'Full court',
      steps: ['A partner at the net throws or hits shuttles quickly to different corners.', 'Move, hit each one and recover to the middle before the next feed.', 'Do sets of 12 shuttles with 45 seconds of rest.', 'Do 5 sets.'],
      cues: ['Split step every feed', 'Long last step', 'Back to base every time'], easier: 'Slower feeds to two corners.', harder: 'Faster feeds, or 20 shuttles a set.',
      muscles: ['quads', 'glutes', 'calves', 'adductors'] }
  ],
  general: [
    { id: 'reaction-ball', name: 'Reaction ball drops', focus: 'Reaction', phase: 'main', level: 'All levels', min: 6, gear: 'A ball, partner', space: 'Small space',
      steps: ['Stand in an athletic stance facing a partner 2 metres away.', 'The partner holds a ball in each hand at shoulder height and drops one without warning.', 'Explode forward and catch it before the second bounce.', 'Do 3 sets of 8; move back half a step when it gets easy.'],
      cues: ['Weight on the balls of your feet', 'First step forward, not up', 'Eyes on the hands'], easier: 'Partner drops from higher up.', harder: 'Catch before the first bounce.',
      muscles: ['quads', 'calves', 'glutes'] },
    { id: 'single-leg-balance', name: 'Single-leg balance and reach', focus: 'Balance and injury prevention', phase: 'warmup', level: 'All levels', min: 6, gear: 'None', space: 'Small space',
      steps: ['Stand on one leg, knee soft.', 'Reach the other foot forward, to the side and behind, touching the floor lightly each time.', 'Do 5 reaches in each direction, then switch legs.', 'Do 2 rounds.'],
      cues: ['Knee in line with the toes', 'Hips level', 'Slow and controlled'], easier: 'Hold a wall with one hand.', harder: 'Close your eyes or stand on a cushion.',
      muscles: ['glutes', 'calves', 'quads', 'adductors'] }
  ]
};
