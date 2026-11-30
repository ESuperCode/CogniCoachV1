// Training guides, part 3 (Dec 2026): stamina, agility, strength, hand-eye coordination, the off-season.
// Same format as tools/guides.mjs (which merges this file in). Advice stays general and safe for young
// athletes: no supplements, no max lifts, stop if anything hurts.
export default [
  {
    id: 'how-to-build-stamina', category: 'Training', title: 'How to Build Stamina for Sports',
    short: 'Build stamina', desc: 'How athletes build stamina that lasts a whole game: easy aerobic work, intervals that match your sport, how often to train and how long it takes to notice a difference.',
    lead: 'Stamina is what lets you make the same sprint, jump or decision in the last minute that you made in the first. You build it with two kinds of running, done regularly, not with one exhausting session.',
    sections: [
      { h: 'Two kinds of work', list: ['**Easy aerobic work:** 20 to 40 minutes of jogging, cycling or swimming at a pace where you could still talk in full sentences. It builds the base that helps you recover between efforts.', '**Intervals:** short, hard efforts with rest, like 30 seconds fast and 30 seconds easy. They teach your body to repeat high-speed efforts, which is what most games ask for.'] },
      { h: 'Match your sport', list: ['**Basketball, soccer, hockey, lacrosse, rugby:** repeated sprints with short rests, e.g. 8 to 10 x 15-second sprints with 45 seconds of walking.', '**Tennis and volleyball:** short bursts of 5 to 10 seconds with changes of direction, rest about three times as long as the work.', '**Running and swimming:** more steady and tempo work, plus one interval session a week.'] },
      { h: 'A simple week', steps: ['**One easy session:** 25 to 30 minutes, conversational pace.', '**One interval session:** warm up, then 6 to 10 rounds of 30 seconds hard and 60 seconds easy. Use the free [interval timer](timer.html).', '**Team practice and games count:** do not add hard conditioning on top of a heavy practice week.'] },
      { h: 'How long it takes', p: ['Most athletes feel a difference after three to four weeks of two sessions a week, and a clear change after six to eight. Test yourself before and after with a repeat-sprint test or a timed mile and log it in [Your tests](dashboard.html#dashTests).'] },
      { h: 'Do not overdo it', p: ['More is not always better. If your legs feel heavy for days, your sleep gets worse or you dread training, take an easy week. Read [signs you are training too much](guide-signs-of-overtraining.html).'] }
    ],
    faq: [['How can I increase my stamina fast?', 'Two to three sessions a week for a month, mixing easy aerobic work with intervals that match your sport. There is no shortcut, but most athletes notice a change within three to four weeks.'],
      ['Is running the best way to build stamina?', 'Running works for most field and court sports. Cycling, swimming and skipping rope work too, and are easier on sore legs.'],
      ['Should I do conditioning on game days?', 'No. Save it for days at least two days before a game.']],
    drills: ['general:tempo-intervals', 'general:acceleration-sprints', 'running:tempo-run', 'soccer:box-to-box-intervals', 'basketball:lane-agility-sprints'],
    programs: ['preseason-conditioning', 'first-5k']
  },
  {
    id: 'agility-training', category: 'Training', title: 'Agility Training: How to Change Direction Faster',
    short: 'Agility training', desc: 'How to get more agile for sports: the skills behind quick cuts, the best agility drills, how to train reaction as well as footwork, and how often to practise.',
    lead: 'Agility is not just quick feet in a ladder. It is reading the game, stopping fast and pushing off in a new direction. Each part can be trained.',
    sections: [
      { h: 'What makes you agile', list: ['**Braking:** lowering your hips and stopping in one or two steps.', '**Re-acceleration:** pushing the ground away hard with your outside leg and leaning into the new direction.', '**Body position:** chest over knees, feet a bit wider than hips, eyes up.', '**Reaction:** seeing a cue (a ball, a defender, a call) and moving at once.'] },
      { h: 'Drills that work', steps: ['**5-10-5 (pro agility):** sprint 5 yards, touch, 10 yards back, touch, 5 yards to finish. Time it.', '**Lateral shuffles:** stay low, do not let your feet click together.', '**Cone weave:** short cuts around cones, both directions.', '**Reaction starts:** a partner points or calls a direction and you go. Mix in fakes.', '**Deceleration drill:** sprint 10 metres and stop dead on a line in as few steps as you can.'] },
      { h: 'How to practise', p: ['Agility work is about quality. Do it fresh, right after a warm-up, with full rest between reps (about 30 to 60 seconds). Stop when you slow down. Two short sessions a week of 10 to 15 minutes is plenty on top of team practice.'] },
      { h: 'Add strength', p: ['Strong legs stop and push off better. Split squats, lateral lunges and single-leg balance work make your cuts sharper and help protect your knees and ankles. See [strength training for young athletes](guide-strength-training-for-young-athletes.html).'] }
    ],
    faq: [['What is the best agility drill?', 'The 5-10-5 shuttle is a great all-round test and drill. Reaction drills with a partner are the closest to a real game.'],
      ['Do agility ladders make you faster?', 'They help coordination and rhythm, but cutting, braking and reacting to a cue matter more for game speed.'],
      ['How long until I am more agile?', 'Technique improves within a few weeks; most athletes see better 5-10-5 times after four to six weeks of twice-weekly practice.']],
    drills: ['football:pro-agility', 'general:lateral-shuffles', 'basketball:cone-weave-crossovers', 'tennis:spider-drill', 'soccer:quick-feet-ladder'],
    programs: ['speed-and-agility', 'tennis-footwork']
  },
  {
    id: 'strength-training-for-young-athletes', category: 'Training', title: 'Strength Training for Young Athletes: Where to Start',
    short: 'Strength training', desc: 'A safe way for young athletes to start strength training: the movements to learn, bodyweight first, how many sets and reps, how often, and when to add weight.',
    lead: 'Getting stronger makes you faster, jump higher and get hurt less. You do not need heavy weights to start: learn the movements well with your body weight, then build up slowly.',
    sections: [
      { h: 'Learn six movements', list: ['**Squat:** sit back and down, chest up, knees in line with toes.', '**Hinge:** push your hips back with a flat back, like a glute bridge or a hip hinge with a broomstick.', '**Lunge:** split squats and lunges, one leg at a time.', '**Push:** push-ups, from an incline if needed.', '**Pull:** rows under a sturdy table or with a band.', '**Brace:** planks and side planks that keep your trunk still.'] },
      { h: 'Sets, reps and rest', p: ['Start with 2 to 3 sets of 8 to 12 slow, controlled reps, resting about a minute. Stop each set with two or three good reps left in the tank. Form first: if a rep looks worse than the first one, the set is over.'] },
      { h: 'How often', p: ['Two or three times a week, with a day off in between, is enough. Fit it on lighter practice days and keep it away from the day before a game. The [no-equipment home workout](guide-home-workout-for-athletes.html) is a good first routine.'] },
      { h: 'When to add weight', p: ['When you can do 3 sets of 12 with perfect form, make it harder: slow the lowering, go single-leg, or add a light load such as a backpack or dumbbells. Learn barbell lifts with a qualified coach. Skip one-rep max testing while you are still growing.'] },
      { h: 'Safety', list: ['Warm up first.', 'Never train through pain; sore muscles are normal, sharp or joint pain is not.', 'Sleep and eat well: strength is built while you recover. See [what to eat after training](guide-eat-after-training.html).'] }
    ],
    faq: [['Is strength training safe for teenagers?', 'Yes, when it is supervised or well planned, uses good technique and builds up gradually. Major sports medicine groups recommend it for young athletes.'],
      ['Will lifting weights stunt my growth?', 'No. Sensible strength training does not affect growth. Injuries from poor technique or too much load are the real risk, which is why form comes first.'],
      ['How long until I get stronger?', 'Most beginners feel stronger in two to four weeks, mostly from better coordination, with muscle following over the next months.']],
    drills: ['general:split-squats', 'general:bodyweight-circuit', 'general:glute-bridge-march', 'general:core-stability', 'running:runner-strength'],
    programs: ['beginner-foundations', 'in-season-maintenance']
  },
  {
    id: 'hand-eye-coordination', category: 'Training', title: 'How to Improve Hand-Eye Coordination',
    short: 'Hand-eye coordination', desc: 'Simple drills to improve hand-eye coordination for baseball, softball, tennis, cricket, volleyball, basketball and more: wall ball, juggling, reaction catches and how often to practise.',
    lead: 'Catching, hitting and passing all depend on your eyes and hands working together. The good news: coordination responds quickly to short, regular practice.',
    sections: [
      { h: 'Five drills', steps: ['**Wall ball:** throw a tennis ball against a wall and catch it, first two hands, then one, then the other hand. 3 minutes.', '**Juggling:** start with two balls in one hand, then three balls. Even a few minutes a day helps.', '**Reaction drop:** a partner holds two balls at shoulder height and drops one; catch it before the second bounce, then before the first.', '**Bounce and catch on the move:** walk or shuffle while bouncing and catching a ball against a wall.', '**Tracking:** follow a thrown ball all the way into your hands or onto the bat, racket or stick. Say its colour or a number written on it.'] },
      { h: 'Make it sport-specific', list: ['**Baseball, softball, cricket:** soft toss and short hops; watch the ball onto the bat.', '**Tennis:** wall rallies and ball-bounce control on the racket.', '**Volleyball:** wall setting and passing.', '**Basketball:** two-ball dribbling and tennis-ball dribble-and-catch.', '**Hockey and lacrosse:** wall ball and quick-stick work.'] },
      { h: 'How often', p: ['Five to ten minutes a day beats an hour once a week. Make it harder as you improve: weaker hand, faster speed, smaller ball, less light or a partner adding surprises.'] }
    ],
    faq: [['Can you improve hand-eye coordination?', 'Yes, at any age. Short daily practice with gradually harder catches and tracking drills improves it within weeks.'],
      ['What sport improves hand-eye coordination most?', 'Racket and bat sports, juggling and wall ball all train it heavily. The best choice is the one that matches your sport.'],
      ['How long does it take?', 'Most people notice cleaner catches and contact after two to three weeks of daily practice.']],
    drills: ['baseball:wall-ball-fielding', 'tennis:wall-rally', 'volleyball:wall-setting', 'lacrosse:quick-stick', 'cricket:high-catches'],
    programs: ['lacrosse-wall-ball', 'softball-preseason']
  },
  {
    id: 'off-season-training', category: 'Training', title: 'Off-Season Training: How to Use the Break',
    short: 'Off-season training', desc: 'How athletes should use the off-season: rest first, then build strength, speed and skills in phases, with a sample weekly plan and how to peak for the next season.',
    lead: 'The off-season is where players make their biggest jumps. Use it in three parts: recover, build, then sharpen for the new season.',
    sections: [
      { h: '1. Recover (1 to 3 weeks)', p: ['Take real time off from your sport. Stay active with other activities you enjoy, sleep, and let small aches heal. You come back hungrier and fresher.'] },
      { h: '2. Build (4 to 8 weeks)', list: ['**Strength:** two or three sessions a week. See [strength training for young athletes](guide-strength-training-for-young-athletes.html).', '**Speed and jumping:** short, fresh sprints and jumps twice a week.', '**Fitness base:** one or two easy aerobic sessions.', '**Skills:** fix one weakness, like your weaker hand or foot, with short daily practice.'] },
      { h: '3. Sharpen (3 to 4 weeks before the season)', p: ['Shift toward game speed: intervals that match your sport, agility with reactions, and more skill work under pressure. Strength sessions get shorter. The week before the season, cut the volume so you start fresh.'] },
      { h: 'A sample week in the build phase', steps: ['**Monday:** strength + skill practice.', '**Tuesday:** speed and agility + easy aerobic.', '**Wednesday:** rest or light mobility.', '**Thursday:** strength + skill practice.', '**Friday:** jumps and sprints.', '**Saturday:** play another sport or a pickup game.', '**Sunday:** rest.'] },
      { h: 'Let your coach plan it', p: ['Follow an off-season [training program](programs.html) for your sport, or tell your coach your season dates and goals and every session will fit the phase you are in.'] }
    ],
    faq: [['How long should I rest after the season?', 'One to three weeks of no structured training in your sport, while staying active in other ways.'],
      ['Should I play other sports in the off-season?', 'Yes. Playing other sports builds all-round athleticism and helps avoid overuse injuries.'],
      ['What should I focus on in the off-season?', 'Strength, speed and your biggest skill weakness. Fitness comes back quickly in the final weeks before the season.']],
    drills: ['general:split-squats', 'general:acceleration-sprints', 'general:broad-jump-stick', 'general:skill-reps', 'general:mobility-flow-warm-up'],
    programs: ['basketball-offseason', 'hockey-offseason']
  }
];
