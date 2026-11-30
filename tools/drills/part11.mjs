// Drill library, part 11 (Dec 2026): two more drills each for cricket, rugby, hockey, lacrosse, softball and golf.
// Muscles use the 14 body-map names.
export default {
  cricket: [
    { id: 'pull-and-hook', name: 'Pull shot practice', focus: 'Batting', phase: 'main', level: 'Intermediate', min: 10, gear: 'Bat, tennis balls, partner', space: 'Net or open field',
      steps: ['A partner throws short balls that bounce to chest height from about 12 metres.', 'Get onto the back foot early, turn your hips and roll the wrists to keep the ball down.', 'Hit toward square leg, finishing balanced.', 'Do 3 sets of 8 balls.'],
      cues: ['Back and across, early', 'Eyes level, watch it onto the bat', 'Roll the wrists'], easier: 'Partner throws slower and a little lower.', harder: 'Mix short balls with full ones so you must decide.',
      muscles: ['obliques', 'forearms', 'deltoids', 'quads'] },
    { id: 'yorker-target', name: 'Yorker target bowling', focus: 'Bowling', phase: 'main', level: 'Intermediate', min: 10, gear: 'Balls, stumps, a shoe or cone as a target', space: 'Pitch length',
      steps: ['Place a target at the base of the stumps, right on the crease.', 'Bowl from your normal run-up, aiming to land the ball on the target.', 'Bowl 3 overs and count the balls within a shoe-length of the crease.', 'Rest between overs.'],
      cues: ['Eyes on the target through release', 'Same run-up rhythm', 'Front arm pulls down'], easier: 'Bowl from a shorter run-up.', harder: 'Alternate yorkers and bouncers in an over.',
      muscles: ['deltoids', 'obliques', 'quads', 'calves'] }
  ],
  rugby: [
    { id: 'offload-drill', name: 'Contact and offload', focus: 'Handling', phase: 'main', level: 'Intermediate', min: 8, gear: 'Ball, tackle bag or pad, partners', space: '15 x 10 m',
      steps: ['Carry the ball into a held tackle pad, staying on your feet with a low body.', 'Keep the ball free in two hands and offload to a support runner arriving at pace.', 'The support runner calls for the ball and runs onto it.', 'Do 10 reps each side.'],
      cues: ['Win the contact low', 'Ball away from the defender', 'Pop, do not throw'], easier: 'Walk into a static pad.', harder: 'Pad holder tries to wrap the ball.',
      muscles: ['quads', 'glutes', 'forearms', 'pectorals'] },
    { id: 'kicking-accuracy', name: 'Kicking to space', focus: 'Kicking', phase: 'main', level: 'All levels', min: 10, gear: 'Balls, cones', space: 'Half pitch',
      steps: ['Mark three target zones with cones 20 to 35 metres away.', 'Practise grubbers, chips and spiral or end-over-end punts to each zone.', 'Use both feet if you can.', 'Take 24 kicks and score your hits.'],
      cues: ['Drop the ball straight', 'Lock the ankle', 'Follow through to the target'], easier: 'Shorten the distance to 15 metres.', harder: 'Kick under pressure with a chaser.',
      muscles: ['quads', 'hamstrings', 'adductors', 'abs'] }
  ],
  hockey: [
    { id: 'backhand-shots', name: 'Backhand shooting', focus: 'Shooting', phase: 'main', level: 'Intermediate', min: 8, gear: 'Stick, pucks, net or target', space: 'Shooting pad or rink',
      steps: ['Pull the puck to your backhand side, puck in the middle of the blade.', 'Shift your weight from back leg to front and sweep through, rolling the wrists.', 'Aim high corners from 5 to 8 metres.', 'Take 3 sets of 10 shots.'],
      cues: ['Puck in the middle of the blade', 'Follow through high', 'Look at the target, not the puck'], easier: 'Shoot low from closer.', harder: 'Shoot off a pass or while moving.',
      muscles: ['forearms', 'obliques', 'deltoids', 'quads'] },
    { id: 'off-ice-agility', name: 'Off-ice agility circuit', focus: 'Skating power', phase: 'main', level: 'All levels', min: 10, gear: '6 cones', space: '10 x 10 m',
      steps: ['Lateral bounds over a cone line: 8 per side, sticking each landing.', 'Crossover steps around a cone circle: 20 seconds each way.', 'Three-cone sprint with tight turns.', 'Rest 60 seconds and repeat 3 times.'],
      cues: ['Push sideways, like a stride', 'Low hips', 'Sharp, controlled turns'], easier: 'Smaller bounds, walk the crossovers.', harder: 'Add a stick and handle a ball through the cones.',
      muscles: ['glutes', 'adductors', 'quads', 'calves'] }
  ],
  lacrosse: [
    { id: 'goalie-reaction', name: 'Reaction catching', focus: 'Stick skills', phase: 'main', level: 'All levels', min: 6, gear: 'Stick, tennis balls, partner or wall', space: 'Small space',
      steps: ['Stand 5 metres from a partner or a wall.', 'The partner throws or the wall rebounds balls to different spots: high, low, off-stick side.', 'Catch with soft hands and recover your stick to the ready spot.', 'Do 3 rounds of 30 seconds.'],
      cues: ['Stick up and ready', 'Give with the catch', 'Feet move first'], easier: 'Slower throws to your strong side.', harder: 'Switch hands every catch.',
      muscles: ['forearms', 'deltoids', 'quads', 'obliques'] },
    { id: 'ride-and-clear', name: 'Ride and clear sprints', focus: 'Conditioning', phase: 'main', level: 'Intermediate', min: 10, gear: 'Stick, ball, cones', space: 'Half field',
      steps: ['Scoop a ground ball at one end and sprint it up to midfield cradling.', 'Pass to a target or wall at midfield, then sprint back to ride (defend) the next clear.', 'Rest 30 seconds.', 'Do 6 reps.'],
      cues: ['Protect the stick', 'Head up while running', 'Quick transitions'], easier: 'Jog the return.', harder: 'Cut the rest to 20 seconds.',
      muscles: ['quads', 'hamstrings', 'calves', 'forearms'] }
  ],
  softball: [
    { id: 'slap-hitting', name: 'Slap hitting footwork', focus: 'Hitting', phase: 'main', level: 'Intermediate', min: 8, gear: 'Bat, balls, tee or partner', space: 'Batting cage or field',
      steps: ['From the left side, take the crossover step toward the pitcher.', 'Keep the hands back, then slap the ball down into the left side of the infield.', 'Run through the hit toward first base.', 'Do 3 sets of 8.'],
      cues: ['Hands back, then slap', 'Hit it on the ground', 'Run as you hit'], easier: 'Walk through the footwork off a tee.', harder: 'Soft slap and power slap on call.',
      muscles: ['obliques', 'forearms', 'quads', 'calves'] },
    { id: 'outfield-crow-hop', name: 'Outfield catch and crow hop', focus: 'Throwing', phase: 'main', level: 'All levels', min: 8, gear: 'Glove, balls, partner', space: 'Outfield',
      steps: ['A partner throws fly balls in front of you.', 'Come through the ball, catch it on your throwing-side shoulder.', 'Crow hop and throw a low, one-hop throw to a target 30 metres away.', 'Do 12 reps.'],
      cues: ['Catch moving forward', 'Crow hop toward the target', 'Low throw, one hop'], easier: 'Shorter throws from rollers.', harder: 'Field and throw to a named base on call.',
      muscles: ['deltoids', 'obliques', 'quads', 'triceps'] }
  ],
  golf: [
    { id: 'bunker-splash', name: 'Bunker splash shots', focus: 'Short game', phase: 'main', level: 'Intermediate', min: 10, gear: 'Sand wedge, balls, a bunker', space: 'Practice bunker',
      steps: ['Draw a line in the sand; aim to hit the sand just behind it.', 'Open the face, wide stance, more weight on the front foot.', 'Swing through the sand and splash the line out, then do it with a ball on the line.', 'Hit 20 shots to a flag.'],
      cues: ['Hit the sand, not the ball', 'Accelerate through', 'Finish your swing'], easier: 'Splash lines without a ball.', harder: 'Land every ball within 3 metres of the flag.',
      muscles: ['obliques', 'forearms', 'deltoids'] },
    { id: 'tempo-swings', name: 'Tempo and balance swings', focus: 'Full swing', phase: 'main', level: 'All levels', min: 8, gear: 'Mid iron, balls', space: 'Range or net',
      steps: ['Count "one-two" on the backswing and "three" at impact.', 'Hit balls at 70% effort and hold your finish for three seconds.', 'If you lose balance, slow down.', 'Hit 20 balls.'],
      cues: ['Smooth start', 'Same rhythm every time', 'Hold the finish'], easier: 'Half swings only.', harder: 'Alternate clubs while keeping the same tempo.',
      muscles: ['obliques', 'glutes', 'deltoids', 'forearms'] }
  ]
};
