// Drill library, part 10 (Dec 2026): more volleyball, football and baseball drills. Muscles use the 14 body-map names.
export default {
  volleyball: [
    { id: 'digging-drill', name: 'Dig and recover', focus: 'Defence', phase: 'main', level: 'Intermediate', min: 8, gear: 'Volleyball, partner', space: 'Half court',
      steps: ['Start in a low defensive stance in the back court.', 'A partner standing on a box or the other side hits or throws down at you.', 'Dig the ball up high to the middle of your court, then get back into your stance.', 'Do 4 sets of 8 digs, mixing balls to your left and right.'],
      cues: ['Low before the hit', 'Platform angled to the target', 'Get under the ball, do not swing'], easier: 'Partner tosses underhand at medium height.', harder: 'Partner tips and hits so you must read and react.',
      muscles: ['quads', 'glutes', 'forearms', 'adductors'] },
    { id: 'attack-footwork', name: 'Approach and arm swing', focus: 'Attacking', phase: 'main', level: 'Intermediate', min: 8, gear: 'Volleyball, wall or net', space: 'Half court',
      steps: ['Walk through your approach: left-right-left for right-handers (opposite for lefties).', 'Add the arm swing: both arms back on the last two steps, then up as you jump.', 'Self-toss, approach and hit the ball into the floor so it bounces off the wall, or over a net.', 'Do 3 sets of 6.'],
      cues: ['Slow first step, fast last two', 'Arms back, then up', 'Elbow high, snap the wrist'], easier: 'Standing arm swings at a wall, no jump.', harder: 'A partner sets you and you aim for a target zone.',
      muscles: ['quads', 'calves', 'deltoids', 'obliques'] },
    { id: 'serve-receive', name: 'Serve receive passing', focus: 'Passing', phase: 'main', level: 'All levels', min: 10, gear: 'Volleyballs, partner, a target', space: 'Full court',
      steps: ['Set a target (a hoop or a towel) where your setter would stand.', 'A partner serves to your zone from the other side.', 'Move your feet, pass to the target and score 3 for a perfect pass, 1 for a playable one.', 'Take 20 serves and keep score.'],
      cues: ['Call the ball', 'Feet first, then platform', 'Angle to the target'], easier: 'Partner serves from mid-court, underhand.', harder: 'Partner serves tough float serves to your seams.',
      muscles: ['quads', 'forearms', 'glutes', 'calves'] }
  ],
  football: [
    { id: 'tackling-form', name: 'Form tackling fit', focus: 'Tackling technique', phase: 'main', level: 'All levels', min: 8, gear: 'Tackling bag or partner with a pad', space: '10 x 10 m',
      steps: ['Start one step from the bag in a good football position.', 'Step to the bag with your near foot, head up and to the side, chest to the bag.', 'Wrap both arms and drive your feet for three steps; do not leave your feet.', 'Do 3 sets of 6 from each side, at walking speed first.'],
      cues: ['Eyes up, head across', 'Wrap and squeeze', 'Drive the feet'], easier: 'Fit only, no drive.', harder: 'Start 5 yards away and break down before contact.',
      muscles: ['quads', 'glutes', 'lats', 'pectorals'] },
    { id: 'ball-security', name: 'Ball security gauntlet', focus: 'Position skills', phase: 'main', level: 'All levels', min: 6, gear: 'Football, partners or cones', space: '15 m',
      steps: ['Carry the ball high and tight: fingers over the point, elbow down.', 'Run through a line of partners who try to punch the ball out (or weave through cones).', 'Switch the ball to the outside arm at each cut.', 'Do 8 runs.'],
      cues: ['Five points of pressure', 'Switch to the sideline arm', 'Cover up in traffic'], easier: 'Walk through with partners only touching the ball.', harder: 'Partners rip harder and you add a spin move.',
      muscles: ['forearms', 'biceps', 'quads', 'calves'] },
    { id: 'qb-drops', name: 'Quarterback drop-backs', focus: 'Position skills', phase: 'main', level: 'Intermediate', min: 8, gear: 'Football, target or partner', space: '15 x 15 m',
      steps: ['From under centre or the shotgun, take a 3-step drop and set your feet.', 'Throw to a target 10 yards away, stepping toward it.', 'Repeat with a 5-step drop and a hitch step.', 'Do 10 throws for each drop.'],
      cues: ['Quick feet, quiet shoulders', 'Hips and shoulders point at the target', 'Finish with the thumb down'], easier: 'Throw from a set position without the drop.', harder: 'Partner calls the target late as you hit your last step.',
      muscles: ['deltoids', 'obliques', 'triceps', 'quads'] }
  ],
  baseball: [
    { id: 'pitching-towel', name: 'Towel drill for pitchers', focus: 'Pitching', phase: 'main', level: 'All levels', min: 6, gear: 'Small towel', space: 'Small space',
      steps: ['Hold a small towel like a ball.', 'Go through your full delivery and snap the towel down at full extension.', 'Have a partner hold a glove where your release point should be, or place a target at that spot.', 'Do 3 sets of 10.'],
      cues: ['Stride straight at the target', 'Lead with the hips', 'Finish over the front knee'], easier: 'Half-speed deliveries from the stretch.', harder: 'Move the target farther out to lengthen your stride.',
      muscles: ['deltoids', 'obliques', 'glutes', 'triceps'] },
    { id: 'base-stealing-jumps', name: 'Base stealing jumps', focus: 'Speed', phase: 'main', level: 'Intermediate', min: 8, gear: 'Base or cone', space: '30 m',
      steps: ['Take your lead off first base in an athletic stance.', 'On a cue (a partner’s move or a clap), cross over and sprint 10 metres.', 'Stay low for the first steps and pump the arms.', 'Do 8 reps with full rest.'],
      cues: ['Crossover, do not step back', 'Low and explosive', 'Eyes on the next base'], easier: 'Start from a standing split stance.', harder: 'Partner fakes pickoff moves; only go on the real one.',
      muscles: ['quads', 'glutes', 'calves', 'hamstrings'] },
    { id: 'double-play-turns', name: 'Double play turns', focus: 'Fielding', phase: 'main', level: 'Intermediate', min: 8, gear: 'Glove, balls, partner, base', space: 'Infield',
      steps: ['As the second baseman or shortstop, a partner feeds you at the bag.', 'Catch, touch the base, clear your feet and throw to first.', 'Practise both the shortstop and second base footwork.', 'Do 10 turns each side.'],
      cues: ['Two hands to receive', 'Feet clear of the runner', 'Quick, accurate transfer'], easier: 'Walk through the footwork without a throw.', harder: 'Partner feeds with ground balls instead of tosses.',
      muscles: ['quads', 'calves', 'deltoids', 'forearms'] }
  ]
};
