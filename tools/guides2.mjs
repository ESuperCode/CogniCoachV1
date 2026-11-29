// Training guides, part 2: at home, rest and recovery, nutrition, game day. Same format as tools/guides.mjs
// (which merges this file in). Nutrition guides stay general: everyday food for active young people,
// no supplements, dieting or weight advice.
export default [
  // ------------------------------------------------------------------ At home
  {
    id: 'home-workout-for-athletes', category: 'At home', title: 'A No-Equipment Home Workout for Athletes (25 Minutes)',
    short: 'Home workout for athletes', desc: 'A 25-minute home workout for athletes of any sport with no equipment: warm-up, strength, power, core and a cool-down, plus how to make it easier or harder and how often to do it.',
    lead: 'You do not need a gym to get stronger and more athletic. A living room, a wall and 25 minutes are enough for a workout that makes you better at any sport.',
    sections: [
      { h: 'The workout', steps: ['**Warm-up, 5 minutes:** jog on the spot, leg swings, arm circles, walking lunges with a twist and 20 pogo jumps.', '**Strength circuit, 10 minutes:** 3 rounds of 10 squats, 8 push-ups, 8 split squats per leg and 10 glute bridges. Rest 60 seconds between rounds.', '**Power, 4 minutes:** 3 sets of 5 squat jumps with a soft, quiet landing, and 3 sets of 5 lateral bounds per side.', '**Core, 3 minutes:** front plank 30 seconds, side plank 20 seconds per side, twice.', '**Cool-down, 3 minutes:** stretch your hips, hamstrings, calves and chest.'] },
      { h: 'Make it fit you', list: ['**Easier:** push-ups on your knees or against a bench, smaller jumps, 2 rounds instead of 3.', '**Harder:** slow the lowering to 3 seconds, wear a loaded backpack for squats and split squats, add a round.', '**Little space:** everything above fits on a 2 by 2 metre square. For jumps, land softly so the neighbours do not hear.'] },
      { h: 'How often', p: ['Two or three times a week on days without hard team practice, with a rest day between. Combine it with skill practice for your sport and you have a complete week. If you follow a [training program](programs.html), your coach fits sessions like this into your usual workouts for you.'] },
      { h: 'Use the timer', p: ['Use the free [interval timer](timer.html) for the circuit: set 40 seconds of work and 20 seconds of rest, and move to the next exercise every time it beeps.'] }
    ],
    faq: [['Can I build strength at home without weights?', 'Yes. Slow reps, single-leg exercises and harder variations like rear-foot-elevated split squats are plenty for most athletes, especially at first.'],
      ['How long should a home workout be?', 'Twenty to forty minutes is enough. Short and regular beats long and rare.'],
      ['Is it okay to do this every day?', 'Not the hard parts. Strength and jumps need recovery, so do them two or three times a week. Easy mobility is fine daily.']],
    drills: ['general:bodyweight-circuit', 'general:split-squats', 'general:glute-bridge-march', 'general:core-stability', 'general:pogo-jumps'],
    programs: ['beginner-foundations', 'in-season-maintenance']
  },
  {
    id: 'skill-practice-at-home', category: 'At home', title: 'Skill Practice at Home for Any Sport: 15 Ideas',
    short: 'Skill practice at home', desc: 'How to practise your sport at home with little space: ball handling, wall work, footwork, reaction drills and visualisation for basketball, soccer, tennis, baseball, hockey, lacrosse and more.',
    lead: 'A driveway, a garage wall or a hallway is enough to sharpen the skills you use in every game. The trick is lots of short, focused reps with your weaker side included.',
    sections: [
      { h: 'Ball and stick skills', list: ['**Basketball:** stationary dribbling combos, two-ball dribbling, form shooting close to a hoop or into the air while lying on your back.', '**Soccer:** wall passes with both feet, juggling, sole rolls and toe taps.', '**Tennis:** wall rallies, shadow swings in front of a mirror, ball-bounce control on the racket.', '**Baseball and softball:** tee work into a net, dry swings with a pause at the load, wall-ball fielding.', '**Hockey and lacrosse:** stickhandling on a smooth floor, wall ball, quick-release shots into a net.'] },
      { h: 'Footwork and reaction', list: ['Ladder patterns drawn with chalk or tape.', 'Partner drops a ball and you react and catch it before the second bounce.', 'Split step and first-step drills in a hallway.'] },
      { h: 'Use your weaker side', p: ['Home practice is the best time to work on your weaker hand or foot, where no one is watching the mistakes. Aim for at least as many reps on it as on your strong side.'] },
      { h: 'Visualise', p: ['Top athletes rehearse in their heads: close your eyes and picture a perfect free throw, serve or first touch, from start to finish, at full speed. A few minutes a day helps your real reps.'] },
      { h: 'Plan it', p: ['Pick one skill per session and set a number to beat. Tell your coach on CogniCoachAI that you are at home and how much space you have, and every drill fits.'] }
    ],
    faq: [['How can I get better at my sport at home?', 'Short daily sessions on one skill at a time, lots of reps with your weaker side, and a number to beat each time.'],
      ['What if I have no space?', 'Many skills need only a metre or two: ball handling, stick skills, shadow swings, footwork patterns and visualisation.'],
      ['How long should home skill practice be?', 'Fifteen to thirty focused minutes is plenty.']],
    drills: ['basketball:two-ball-pound-dribble', 'soccer:juggling-ladder', 'tennis:wall-rally', 'hockey:figure-eight-stickhandling', 'lacrosse:wall-ball-routine'],
    programs: ['lacrosse-wall-ball', 'basketball-offseason']
  },
  {
    id: 'build-a-training-routine', category: 'At home', title: 'How to Build a Training Routine You Actually Stick To',
    short: 'Build a training routine', desc: 'How athletes build a training habit that lasts: fixed days, small starts, a plan, tracking, streaks and what to do when you miss a session.',
    lead: 'Motivation comes and goes; routines stay. The athletes who improve most are not the ones who train hardest once, but the ones who show up week after week.',
    sections: [
      { h: 'Start smaller than you think', p: ['Three sessions of 20 to 30 minutes a week is a great start. It is far better to do a little consistently than to plan six sessions and quit after a week.'] },
      { h: 'Fix the when and where', p: ['Pick the days and time, and write them down: "Monday, Wednesday and Saturday, 5 pm, in the garage." Add them to your calendar. In Your week on the Dashboard you can pick your days and download reminders.'] },
      { h: 'Never wonder what to do', p: ['Deciding what to train is where routines break. Follow a [training program](programs.html), or let your coach plan each session from your sport, goals and how you feel.'] },
      { h: 'Track it', list: ['Keep a streak going: CogniCoachAI counts your training days.', 'Test something every few weeks, like a sprint or a jump, and log it in [Your tests](dashboard.html#dashTests).', 'Look back at a month of sessions when motivation dips.'] },
      { h: 'When you miss a session', p: ['Do not try to make it up by doubling the next one. Just do the next planned session. Missing one is normal; missing two in a row is the moment to make the next one short and easy, just to keep the habit.'] }
    ],
    faq: [['How many days a week should I train?', 'For most young athletes, two to four sessions on top of team practice, with at least one full rest day a week.'],
      ['How do I stay motivated?', 'Clear goals, a plan, a streak and numbers that improve. Training with a friend helps too.'],
      ['What if I have a busy week?', 'Shorten sessions instead of skipping them: a 15-minute session keeps the habit alive.']],
    drills: ['general:general-warm-up', 'general:skill-reps', 'general:bodyweight-circuit'],
    programs: ['beginner-foundations']
  },
  // ------------------------------------------------------------------ Rest and recovery
  {
    id: 'sleep-for-athletes', category: 'Rest and recovery', title: 'Sleep for Athletes: How Much You Need and How to Get It',
    short: 'Sleep for athletes', desc: 'How much sleep athletes need, why it matters for speed, strength and injuries, and simple habits for better sleep: a fixed bedtime, screens, light, caffeine and naps.',
    lead: 'Sleep is when your body repairs muscle, stores what you practised and recharges for the next session. It is the cheapest performance boost there is.',
    sections: [
      { h: 'How much', list: ['**Teenagers:** about 8 to 10 hours a night.', '**Adults:** about 7 to 9 hours.', 'More during hard training blocks, tournaments or growth spurts.'] },
      { h: 'Why it matters', p: ['Well-rested athletes react faster, make better decisions, sprint and shoot better, and tend to get hurt less. Skills you practised during the day are locked in while you sleep.'] },
      { h: 'Habits that help', list: ['Go to bed and get up at about the same time every day, weekends too.', 'Put the phone away 30 to 60 minutes before bed, or at least turn the brightness down.', 'Keep the room dark, cool and quiet.', 'No caffeine (energy drinks, coffee, many sodas) in the afternoon or evening.', 'Get daylight in the morning; it helps you feel sleepy at night.'] },
      { h: 'Naps', p: ['A 20 to 30 minute nap in the early afternoon can help on busy days, but keep it short and not too late so it does not ruin your night.'] },
      { h: 'Before a big game', p: ['Nerves can make the night before hard. The two nights before matter just as much, so sleep well all week. If you lie awake, slow breathing helps: breathe in for 4 counts, out for 6.'] }
    ],
    faq: [['How much sleep does a teenage athlete need?', 'About 8 to 10 hours a night, and more during heavy training.'],
      ['Does sleep make you faster?', 'Being well rested improves reaction time, speed and accuracy, and makes training more effective.'],
      ['Are naps good for athletes?', 'Short early-afternoon naps of 20 to 30 minutes can help, as long as they do not keep you up at night.']],
    drills: ['general:breathing-cool-down', 'general:general-cool-down'],
    programs: ['in-season-maintenance']
  },
  {
    id: 'rest-days', category: 'Rest and recovery', title: 'Rest Days: Why They Matter and What to Do on Them',
    short: 'Rest days', desc: 'Why athletes need rest days, how many to take, the difference between full rest and active recovery, and easy things to do on a rest day.',
    lead: 'You do not get fitter during training; you get fitter while you recover from it. Rest days are where the work turns into progress.',
    sections: [
      { h: 'How many', p: ['Take at least one full rest day a week, and keep a lighter day after every hard one. Add more rest during tournaments, exams or when you feel run down.'] },
      { h: 'Full rest or active recovery', list: ['**Full rest:** no training at all. Normal walking around is fine.', '**Active recovery:** 15 to 30 minutes of something very easy: a walk, an easy bike ride, a swim or a gentle mobility routine. You should finish feeling better than when you started.'] },
      { h: 'Good things to do on a rest day', list: ['Sleep a little longer.', 'Eat proper meals and drink water through the day.', 'A 10-minute stretching or mobility routine.', 'Watch film of your sport or visualise skills.', 'Plan your next training week.'] },
      { h: 'Let your coach plan it', p: ['CogniCoachAI spreads your sessions with rest in between, plans a lighter day after a very hard session and eases off before games you add to Your week.'] }
    ],
    faq: [['Is it bad to train every day?', 'Hard training every day leaves no time to recover. Easy movement daily is fine, but plan at least one full rest day a week.'],
      ['What is active recovery?', 'Very easy movement, like a walk, an easy bike ride or a mobility routine, that helps you feel fresh without adding training stress.'],
      ['Will I lose fitness on a rest day?', 'No. One or two rest days help you come back stronger.']],
    drills: ['general:mobility-flow-warm-up', 'general:breathing-cool-down', 'general:general-cool-down'],
    programs: ['in-season-maintenance']
  },
  {
    id: 'signs-of-overtraining', category: 'Rest and recovery', title: 'Signs You Are Training Too Much (and What to Do)',
    short: 'Signs of overtraining', desc: 'Warning signs that you are training too much without enough recovery: heavy legs, poor sleep, mood, getting sick, nagging pain, and how to get back on track.',
    lead: 'More is not always better. If you train hard without enough rest, food and sleep, you stop improving and start getting worse. The good news: it is easy to fix when you spot it early.',
    sections: [
      { h: 'Warning signs', list: ['Your legs feel heavy and your usual paces or weights feel much harder.', 'You sleep badly even though you are tired.', 'You feel irritable, flat or dread training you normally enjoy.', 'You keep catching colds.', 'A small ache keeps coming back or gets worse.'] },
      { h: 'What to do', steps: ['Take two or three easy days or full rest days.', 'Sleep more and eat proper meals.', 'Come back with shorter, easier sessions for a week.', 'Then build up again slowly.'] },
      { h: 'When to get help', p: ['Pain that is sharp, gets worse or changes how you move is a reason to stop and talk to a parent, coach, athletic trainer or doctor. So is feeling exhausted for more than a week or two even with rest.'] },
      { h: 'How your coach helps', p: ['After each session, rate how hard it felt. If your last sessions were very hard, your coach on CogniCoachAI plans a lighter day and keeps the load moderate.'] }
    ],
    faq: [['How do I know if I am overtraining?', 'Look for heavy legs, worse performance, bad sleep, low mood, frequent colds or aches that keep coming back.'],
      ['How long does it take to recover?', 'If you catch it early, a few easy days are often enough. If it has been going on for weeks, it can take longer; talk to a coach or doctor.'],
      ['Can young athletes overtrain?', 'Yes, especially with several teams, games and extra training at once. Rest days and enough sleep are the best protection.']],
    drills: ['general:breathing-cool-down', 'general:mobility-flow-warm-up'],
    programs: ['in-season-maintenance']
  },
  {
    id: 'stretching-and-mobility', category: 'Rest and recovery', title: 'Stretching and Mobility for Athletes: A 10-Minute Routine',
    short: 'Stretching and mobility', desc: 'A 10-minute stretching and mobility routine for athletes: hips, hamstrings, calves, back and shoulders, plus when to do dynamic and static stretches.',
    lead: 'Good mobility lets you move freely, reach positions your sport needs and feel looser after training. Ten minutes a few times a week makes a real difference.',
    sections: [
      { h: 'Moving before, holding after', p: ['Before training, use moving stretches (leg swings, lunges, arm circles) to warm up. After training or on rest days, hold stretches for 30 to 45 seconds to relax and loosen up.'] },
      { h: 'The 10-minute routine', steps: ['**Calves:** hands on a wall, back leg straight, 45 seconds per leg.', '**Hip flexors:** kneeling lunge, squeeze the back glute, 45 seconds per side.', '**Hamstrings:** lying on your back, one leg up with a towel, 45 seconds per leg.', '**Hips:** figure-four stretch on your back, 45 seconds per side.', '**Upper back:** cat-cow on hands and knees, 10 slow reps.', '**Shoulders and chest:** doorway stretch, 30 seconds per side.'] },
      { h: 'Tips', list: ['Breathe out slowly into each stretch.', 'Mild tension, never pain.', 'Consistency matters more than how far you go.'] }
    ],
    faq: [['Should athletes stretch before training?', 'Use moving (dynamic) stretches before training and save long holds for after or for rest days.'],
      ['How long should I hold a stretch?', 'About 30 to 45 seconds, breathing slowly.'],
      ['How often should I stretch?', 'A short routine after most sessions and on rest days works well.']],
    drills: ['general:mobility-flow-warm-up', 'general:general-cool-down', 'running:runner-cool-down', 'hockey:hockey-cool-down'],
    programs: ['in-season-maintenance']
  },
  // ------------------------------------------------------------------ Nutrition
  {
    id: 'eat-before-a-game', category: 'Nutrition', title: 'What to Eat Before a Game or Practice',
    short: 'What to eat before a game', desc: 'What athletes should eat before a game or practice and when: a proper meal 3 to 4 hours before, a light snack 1 hour before, what to drink, and foods to avoid on game day.',
    lead: 'Food before a game is your fuel. Eat a normal, familiar meal a few hours before, top up with a small snack closer to the start, and drink water through the day.',
    sections: [
      { h: '3 to 4 hours before: a proper meal', p: ['Mostly carbohydrates for energy, some protein, and not too much fat or fibre so it is easy to digest.'],
        list: ['Pasta or rice with chicken and vegetables.', 'A sandwich or wrap with lean meat or eggs, plus fruit.', 'Oatmeal with milk and a banana for a morning game.'] },
      { h: '30 to 60 minutes before: a small snack', list: ['A banana or an apple.', 'A slice of toast with honey or jam.', 'A cereal bar or a few crackers.'] },
      { h: 'Drink', p: ['Drink water through the day so you start hydrated, and sip some in the hour before. Your pee should be pale yellow.'] },
      { h: 'Avoid on game day', list: ['Anything new: try new foods at practice, not before a game.', 'Very greasy, spicy or big heavy meals close to the start.', 'Energy drinks.', 'Playing on an empty stomach.'] }
    ],
    faq: [['What is the best thing to eat before a game?', 'A familiar meal with plenty of carbohydrates and some protein 3 to 4 hours before, like pasta with chicken, and a small snack like a banana an hour before.'],
      ['Should I eat right before playing?', 'Only something small and easy, like a banana, 30 to 60 minutes before. A big meal right before can make you feel sluggish.'],
      ['What should I drink before a game?', 'Water through the day and a few sips in the last hour.']],
    drills: ['general:general-warm-up'],
    programs: []
  },
  {
    id: 'eat-after-training', category: 'Nutrition', title: 'What to Eat After Training',
    short: 'What to eat after training', desc: 'What to eat after training or a game to recover: protein and carbohydrates within a couple of hours, easy post-workout meal and snack ideas, and drinking enough.',
    lead: 'After training, your body needs fuel to refill its energy and protein to repair muscle. A normal meal within a couple of hours does the job.',
    sections: [
      { h: 'The basics', list: ['**Carbohydrates** refill your energy: rice, pasta, bread, potatoes, fruit.', '**Protein** repairs muscle: eggs, milk and yoghurt, chicken, fish, meat, beans, lentils.', '**Water** replaces what you sweated out.'] },
      { h: 'Meal ideas', list: ['Chicken, rice and vegetables.', 'Eggs on toast with fruit.', 'A bean and cheese burrito.', 'Pasta with a meat or lentil sauce.', 'Fish, potatoes and salad.'] },
      { h: 'If dinner is a while away', p: ['Have a snack soon after training: chocolate milk, yoghurt with fruit, or a sandwich. Then eat a proper meal later.'] },
      { h: 'Keep it simple', p: ['You do not need special powders or drinks. Normal food, eaten regularly, gives growing athletes what they need.'] }
    ],
    faq: [['What should I eat after a workout?', 'A meal with carbohydrates and protein within a couple of hours, like chicken and rice or eggs on toast, plus water.'],
      ['Is chocolate milk good after training?', 'It is an easy snack with both carbohydrates and protein, handy when a meal is a while away.'],
      ['Do I need protein shakes?', 'Most athletes get enough protein from normal meals and snacks.']],
    drills: ['general:general-cool-down'],
    programs: []
  },
  {
    id: 'hydration-for-athletes', category: 'Nutrition', title: 'Hydration for Athletes: How Much Water You Need',
    short: 'Hydration for athletes', desc: 'How much water athletes need, simple ways to check you are hydrated, drinking before, during and after training, hot days, and sports drinks versus water.',
    lead: 'Even a little dehydration makes you slower, weaker and less focused. Drinking enough is one of the easiest ways to play better.',
    sections: [
      { h: 'Check yourself', p: ['The simplest check: pale yellow pee means you are drinking enough. Dark yellow means drink more. Feeling thirsty, a headache or feeling dizzy are signs too.'] },
      { h: 'Before, during and after', list: ['**Through the day:** carry a bottle and sip regularly.', '**Before training:** a glass of water in the hour before.', '**During:** sips every 15 to 20 minutes, more when it is hot.', '**After:** drink until your pee is pale again.'] },
      { h: 'Hot days', p: ['In heat you sweat much more. Drink more, take breaks in the shade, and train early or late in the day when you can. If you feel dizzy, sick or confused, stop, cool down and tell an adult.'] },
      { h: 'Water or sports drinks?', p: ['Water is right for most training. For long, hot or very sweaty sessions over about an hour, a sports drink or a salty snack can help replace salt. Skip energy drinks: they are not the same as sports drinks.'] }
    ],
    faq: [['How much water should an athlete drink?', 'Enough that your pee stays pale yellow: regular sips through the day, plus more before, during and after training.'],
      ['Are sports drinks better than water?', 'For most sessions water is enough. Sports drinks can help in long, hot, very sweaty sessions.'],
      ['Can I drink too much water?', 'It is rare, but drinking huge amounts very fast is not a good idea. Drink to thirst and keep your pee pale.']],
    drills: ['general:tempo-intervals'],
    programs: ['preseason-conditioning']
  },
  {
    id: 'healthy-snacks-for-athletes', category: 'Nutrition', title: 'Healthy Snacks for Athletes: 20 Easy Ideas',
    short: 'Healthy snacks for athletes', desc: 'Easy, healthy snack ideas for athletes: before training, after training and for long tournament days, plus how to pack a sports bag snack kit.',
    lead: 'Snacks keep your energy steady between meals and around training. The best ones are simple, easy to carry and mix carbohydrates with a little protein.',
    sections: [
      { h: 'Before training (quick energy)', list: ['Banana, apple or grapes.', 'Toast with honey or jam.', 'Rice cakes.', 'A cereal or granola bar.', 'Dried fruit.'] },
      { h: 'After training (refuel and repair)', list: ['Chocolate milk.', 'Yoghurt with fruit.', 'A cheese or turkey sandwich.', 'Hummus with crackers or pita.', 'Peanut butter on toast (if there are no allergies around).'] },
      { h: 'Tournament days', p: ['Between games, eat small amounts often: fruit, sandwiches cut into quarters, crackers, pretzels, and plenty of water. Avoid heavy, greasy food between games.'] },
      { h: 'Pack a snack kit', p: ['Keep a few snacks that last in your sports bag: cereal bars, dried fruit, crackers and a water bottle. Then you are never stuck with nothing or vending-machine food.'] }
    ],
    faq: [['What is a good snack before practice?', 'Something light and quick like a banana, toast with honey or a cereal bar, 30 to 60 minutes before.'],
      ['What is a good snack after a game?', 'Something with carbohydrates and protein, like chocolate milk, yoghurt with fruit or a sandwich.'],
      ['What should I eat between tournament games?', 'Small, easy snacks often, like fruit, sandwich quarters and crackers, plus water.']],
    drills: [],
    programs: []
  },
  {
    id: 'athletes-plate', category: 'Nutrition', title: 'How Athletes Should Eat Every Day: The Athlete’s Plate',
    short: 'The athlete’s plate', desc: 'A simple way for athletes to build balanced meals every day: the athlete’s plate with carbohydrates, protein, vegetables and fruit, adjusted for easy and hard training days.',
    lead: 'You do not need a strict diet. Eating regular, balanced meals with enough food for how much you train covers almost everything an athlete needs.',
    sections: [
      { h: 'Build your plate', list: ['**A quarter to a half: carbohydrates** for energy (rice, pasta, bread, potatoes, oats). More on hard training days.', '**A quarter: protein** to build and repair (chicken, fish, eggs, dairy, beans, lentils, tofu).', '**The rest: vegetables and fruit** for vitamins and to help you recover.', '**Plus:** a little healthy fat (olive oil, nuts, avocado) and a glass of water.'] },
      { h: 'Eat regularly', p: ['Three meals a day plus snacks around training. Skipping breakfast or lunch and then training hard leaves you running on empty.'] },
      { h: 'Growing athletes need enough', p: ['Young athletes are growing and training at the same time, so they need plenty of food. If you often feel tired, hungry or your performance drops, you may simply need to eat more. Talk to a parent, coach or doctor if you are worried about food or weight.'] },
      { h: 'Treats are fine', p: ['A balanced diet has room for treats. What matters is what you eat most of the time.'] }
    ],
    faq: [['What should athletes eat every day?', 'Regular balanced meals: carbohydrates for energy, protein for repair, plenty of vegetables and fruit, and water.'],
      ['Do athletes need to diet?', 'No. Young athletes need enough food for growing and training. Talk to a doctor before changing how you eat.'],
      ['How much protein do I need?', 'Most athletes get enough by having a protein food at every meal and in some snacks.']],
    drills: [],
    programs: []
  },
  // ------------------------------------------------------------------ Game day
  {
    id: 'pre-game-nerves', category: 'Game day', title: 'How to Handle Nerves Before a Game',
    short: 'Handling pre-game nerves', desc: 'How athletes deal with nerves before a game: why nerves are normal, breathing, a pre-game routine, focus cues, positive self-talk and what to do after a mistake.',
    lead: 'Almost every athlete gets nervous before a big game. Nerves mean you care, and a little bit actually helps you perform. The goal is not to remove them but to use them.',
    sections: [
      { h: 'Breathe', p: ['Slow breathing calms your body down fast. Breathe in through your nose for 4 counts and out slowly through your mouth for 6 counts, five times. Do it in the warm-up and before key moments like a free throw or a serve.'] },
      { h: 'Have a routine', p: ['The same warm-up, music and steps before every game make game day feel familiar. When everything else feels big, your routine feels normal.'] },
      { h: 'Focus on what you control', list: ['Your effort, your attitude and your next play.', 'Not the score, the crowd or who is watching.', 'One simple cue for the game, like "quick feet" or "hands ready".'] },
      { h: 'Talk to yourself like a coach', p: ['Swap "Don’t miss" for "Smooth and follow through". Tell yourself what to do, not what to avoid.'] },
      { h: 'After a mistake', p: ['Use a reset: a deep breath, a word like "next", and focus on the very next play. Every great athlete makes mistakes; the best ones move on fastest.'] }
    ],
    faq: [['Is it normal to be nervous before a game?', 'Yes. Most athletes are, and some nerves help you be alert and ready.'],
      ['How do I calm down before a game?', 'Slow breathing (in for 4, out for 6), a familiar warm-up routine and focusing on one simple cue.'],
      ['What do I do after a bad mistake?', 'Breathe, say a reset word like "next", and focus on the next play.']],
    drills: ['general:breathing-cool-down', 'general:general-warm-up'],
    programs: []
  },
  {
    id: 'prepare-for-tryouts', category: 'Game day', title: 'How to Prepare for Tryouts',
    short: 'How to prepare for tryouts', desc: 'How to get ready for sports tryouts: a 4 to 6 week plan for fitness and skills, what coaches look for, the week before, the day itself and how to stand out.',
    lead: 'Tryouts reward the athletes who prepared. Start four to six weeks before with fitness and your sport’s key skills, then arrive rested, early and ready to work hard on every drill.',
    sections: [
      { h: '4 to 6 weeks before', list: ['Build fitness: sprints, conditioning and strength two or three times a week. A [preseason program](program-preseason-conditioning.html) covers it.', 'Sharpen the core skills of your sport every day, especially with your weaker side.', 'Test yourself (sprint, jump, skill counts) and retest after a few weeks.'] },
      { h: 'What coaches look for', list: ['Effort on every drill, including the boring ones.', 'Coachability: listening and trying the correction straight away.', 'Communication and being a good teammate.', 'Skills under pressure, not just in warm-ups.'] },
      { h: 'The week before', p: ['Lighter training, lots of sleep, good meals and plenty of water. No new hard workouts. Get your gear ready.'] },
      { h: 'On the day', list: ['Eat a familiar meal 3 to 4 hours before.', 'Arrive early and warm up properly.', 'Sprint to every line, be the first to the next drill, and talk on the court or field.'] }
    ],
    faq: [['How early should I start preparing for tryouts?', 'Four to six weeks gives you time to build fitness and sharpen skills.'],
      ['What do coaches look for at tryouts?', 'Effort, coachability, communication and skills under pressure.'],
      ['Should I train hard the day before tryouts?', 'No. Keep the last few days light so you arrive fresh.']],
    drills: ['general:acceleration-sprints', 'general:general-warm-up', 'general:skill-reps'],
    programs: ['preseason-conditioning', 'speed-and-agility']
  }
];
