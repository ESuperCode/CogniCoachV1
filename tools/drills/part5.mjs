// Drill library, part 5: jump, speed and strength basics the training programs (tools/programs.mjs) build on.
// Merged into the other parts by tools/build-drills.mjs (arrays are added, not replaced).
export default {
  general: [
    { id: 'pogo-jumps', name: 'Pogo jumps', focus: 'Jump power', phase: 'main', level: 'All levels', min: 6, gear: 'None', space: 'Small space',
      steps: ['Stand tall with your feet under your hips and arms relaxed.', 'Bounce on the balls of your feet with stiff ankles and almost straight knees, like a pogo stick.', 'Do 3 sets of 20 quick bounces with 45 seconds of rest.', 'Finish with 2 sets of 10 higher pogos, still keeping the ground contact short.'],
      cues: ['Quiet, quick contacts', 'Heels stay just off the floor', 'Bounce off the ground, do not sink into it'],
      easier: 'Smaller, slower bounces with both feet.', harder: 'Single-leg pogos, 10 per leg.',
      muscles: ['calves', 'quads', 'glutes'] },
    { id: 'broad-jump-stick', name: 'Broad jump and stick', focus: 'Explosive power', phase: 'main', level: 'All levels', min: 8, gear: 'None', space: '5 m of flat ground',
      steps: ['Stand with feet hip-width apart behind a line.', 'Swing your arms back, dip into a quarter squat and jump forward as far as you can.', 'Land softly on both feet and hold the landing for two seconds without stepping.', 'Walk back and rest. Do 4 sets of 4 jumps with a full minute between sets.'],
      cues: ['Big arm swing', 'Land like a ninja: soft and quiet', 'Knees track over toes'],
      easier: 'Jump half the distance and focus on the landing.', harder: 'Three broad jumps in a row with no pause between them.',
      muscles: ['glutes', 'quads', 'hamstrings', 'calves'] },
    { id: 'split-squats', name: 'Split squats', focus: 'Leg strength', phase: 'main', level: 'All levels', min: 8, gear: 'None (a backpack for extra load)', space: 'Small space',
      steps: ['Take a long step forward and lift your back heel.', 'Lower straight down until your back knee almost touches the floor.', 'Drive up through your front foot without leaning forward.', 'Do 3 sets of 8 per leg with 60 seconds of rest.'],
      cues: ['Chest tall', 'Front knee over the middle of the foot', 'Slow down, strong up'],
      easier: 'Hold a wall or a chair for balance and go half as low.', harder: 'Rear foot up on a bench, or hold a loaded backpack.',
      muscles: ['quads', 'glutes', 'adductors', 'hamstrings'] },
    { id: 'a-skips', name: 'A-skips and wall drives', focus: 'Sprint technique', phase: 'main', level: 'All levels', min: 8, gear: 'None (a wall)', space: '20 m',
      steps: ['Lean into a wall with straight arms and your body in a line.', 'Drive one knee up to hip height and switch legs on your coach’s count (or your own): 3 sets of 10 switches.', 'Step away and A-skip 20 m: skip forward, driving the knee up and snapping the foot down under your hip.', 'Walk back and repeat the skip 4 times.'],
      cues: ['Toes up, knee up', 'Foot lands under the hip', 'Arms swing cheek to pocket'],
      easier: 'March the drill at walking pace.', harder: 'Go straight from the last A-skip into a 10 m sprint.',
      muscles: ['hamstrings', 'glutes', 'calves', 'abs'] },
    { id: 'flying-sprints', name: 'Flying sprints', focus: 'Top speed', phase: 'main', level: 'Intermediate', min: 10, gear: '4 cones or markers', space: '50 m',
      steps: ['Mark a 20 m build-up zone, then a 20 m fast zone.', 'Build up through the first zone so you hit full speed at the second cone.', 'Hold top speed, relaxed, through the fast zone, then slow down gradually.', 'Walk back for full rest (about 2 minutes). Do 4 to 6 reps.'],
      cues: ['Tall hips', 'Relaxed face and hands', 'Fast, not tense'],
      easier: 'Run the fast zone at 80% of top speed.', harder: 'Add two more reps, keeping the full rest.',
      muscles: ['hamstrings', 'glutes', 'calves', 'quads'] },
    { id: 'glute-bridge-march', name: 'Glute bridge and march', focus: 'Hip strength', phase: 'main', level: 'All levels', min: 6, gear: 'None', space: 'Floor space',
      steps: ['Lie on your back, knees bent, feet flat and close to your hips.', 'Squeeze your glutes and lift your hips until your body is a straight line from knees to shoulders.', 'Hold the bridge and march: lift one foot a few centimetres, put it down, then the other. 10 marches.', 'Lower, rest 30 seconds, do 3 sets.'],
      cues: ['Hips stay level when you march', 'Squeeze, do not arch your back', 'Push through your heels'],
      easier: 'Hold the bridge for 20 seconds without marching.', harder: 'Single-leg bridges, 8 per leg.',
      muscles: ['glutes', 'hamstrings', 'abs'] }
  ]
};
