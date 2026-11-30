// Training guides: practical articles for the questions athletes search for. Built into
// CogniCoachV1/guide-<id>.html and guides.html by tools/build-guides.mjs (run from build-drills.mjs).
//   sections  [{ h, p: [paragraphs], list: [items], steps: [ordered items] }]; text may use **bold**
//   links     inline [text](href) in paragraphs and list items
//   drills    library drills 'sport:id' shown as "Drills for this" (checked at build time)
//   programs  program ids shown as "Follow a plan"
//   category  Training | Game day | At home | Rest and recovery | Nutrition (groups on guides.html)
import more from './guides2.mjs';
import more3 from './guides3.mjs';
import more4 from './guides4.mjs';
import more5 from './guides5.mjs';

const guides = [
  {
    id: 'how-to-jump-higher', category: 'Training', title: 'How to Jump Higher: A Simple Plan That Works for Any Sport',
    short: 'How to jump higher', desc: 'How to jump higher with no gym: why landing comes first, the strength and plyometric drills that build spring, how often to train, and a free 6-week vertical jump program.',
    lead: 'A higher jump comes from three things: legs strong enough to produce force, the ability to produce it fast, and good technique on take-off. You can train all three with your body weight, a wall and a step.',
    sections: [
      { h: 'Start with landing, not jumping', p: ['Every jump ends in a landing, and a jump you cannot land well is a jump you cannot train often. Spend the first two weeks learning to land quietly: feet hip-width, knees bending in line with your toes, hips back, chest up. If your knees cave inwards or you land loudly, the jump was too big.', 'A simple test: drop off a low step and stick the landing for two seconds. When that feels easy and quiet, you are ready for bigger jumps.'] },
      { h: 'Build the strength to jump on', p: ['Strength is the base of power. You do not need a gym: single-leg work like split squats is hard enough for most athletes, and it trains each leg on its own the way most jumps in sport happen.'],
        list: ['**Split squats:** 3 sets of 8 per leg, slow on the way down.', '**Glute bridges:** 3 sets of 10, squeezing at the top.', '**Calf raises:** 3 sets of 15, slow, for spring through the ankles.'] },
      { h: 'Then train it fast: plyometrics', p: ['Plyometrics teach your muscles and tendons to store and release energy quickly. Keep the reps low and the rest long: the goal is quality, not sweat.'],
        list: ['**Pogo jumps:** quick, stiff-ankled bounces, 3 sets of 20.', '**Broad jump and stick:** 4 sets of 3 with a full minute of rest.', '**Approach jumps:** two quick steps and jump for a target, 5 sets of 3.'] },
      { h: 'How often, and how long until it works', p: ['Two or three jump sessions a week, with a rest day between, is plenty. Most athletes notice a difference in four to six weeks if they stay consistent and sleep well. More is not better: tired legs jump lower and land worse.', 'Measure your jump at the start and again after six weeks, the same way each time: stand side-on to a wall, mark your standing reach, then jump and touch as high as you can. Log it in [Your tests](dashboard.html#dashTests) and watch it climb.'] },
      { h: 'Common mistakes', list: ['Doing jumps every day: power needs recovery.', 'Lots of fast, sloppy reps instead of fewer, maximum-effort ones.', 'Skipping the strength work because it feels slow.', 'Jumping on sore legs the day after a game.'] }
    ],
    faq: [['How much can I increase my vertical jump?', 'It depends on where you start. Newer athletes often gain several centimetres in the first couple of months of consistent strength and jump training; experienced jumpers improve more slowly.'],
      ['Do I need weights to jump higher?', 'No. Bodyweight strength work and plyometrics are enough for most athletes, especially in the first months. Weights can help later.'],
      ['Can I jump train during the season?', 'Yes, but keep it short: one or two sessions a week with low reps, not the day before a game.']],
    drills: ['general:jump-and-land', 'general:pogo-jumps', 'general:broad-jump-stick', 'general:split-squats', 'volleyball:approach-jumps'],
    programs: ['vertical-jump', 'football-combine']
  },
  {
    id: 'how-to-get-faster', category: 'Training', title: 'How to Get Faster: Sprint Speed Training for Athletes',
    short: 'How to get faster', desc: 'How to run faster for sport: sprint technique, acceleration and top-speed drills, the strength that makes you quicker, how to rest between sprints, and a free 6-week speed program.',
    lead: 'Speed is a skill as much as a gift. Most athletes can get noticeably faster by sprinting with better technique, training acceleration properly, and resting enough between reps to run every one fast.',
    sections: [
      { h: 'Sprint fast to get fast', p: ['The most common mistake is turning speed work into conditioning. If you are gasping between reps, you are training endurance, not speed. Sprint for 10 to 30 metres, then walk back slowly and rest until you feel ready: often one to two minutes.'] },
      { h: 'Fix the technique', p: ['Good sprinters run tall, drive their knees forward and put their feet down under their hips, not out in front. Their arms swing from cheek to pocket, and their face and hands stay relaxed.'],
        list: ['**A-skips:** the knee drive and foot strike of sprinting, at a skip. 4 x 20 m.', '**Wall drives:** lean into a wall and switch legs quickly. 3 x 10.', '**Relaxed strides:** build to 85% over 80 m, staying loose. 4 to 6 reps.'] },
      { h: 'Acceleration: the speed that wins games', p: ['In most sports you rarely reach top speed. What matters is the first 5 to 20 metres. Accelerate with a forward lean from the ankles, powerful pushes back into the ground, and a gradual rise, like a plane taking off.'],
        steps: ['Start from a split stance or a push-up position.', 'Lean until you have to step, then push hard.', 'Stay low for the first few steps and rise gradually.', 'Sprint 10 to 20 m, walk back, repeat 5 to 6 times.'] },
      { h: 'Get stronger and springier', p: ['Faster athletes push harder into the ground in less time. Split squats, glute bridges and calf raises build the force; pogo jumps and broad jumps teach you to apply it quickly. Two short strength sessions a week are enough.'] },
      { h: 'Measure it', p: ['Time a 10 m or 20 m sprint from a standing start, best of three with full rest, every few weeks. Use the same surface and the same start. Log it in [Your tests](dashboard.html#dashTests) so you see the trend, not just one day.'] }
    ],
    faq: [['How long does it take to get faster?', 'Technique can improve in a few sessions. Real speed gains usually show in four to eight weeks of two or three focused speed sessions a week.'],
      ['Should I sprint when I am tired?', 'Not for speed training. Do speed work early in a session, after a warm-up and before conditioning.'],
      ['Is running long distances good for sprint speed?', 'Easy running builds your aerobic base for repeated sprints, but on its own it will not make you faster. You need short, fast sprints with full rest.']],
    drills: ['general:a-skips', 'general:acceleration-sprints', 'general:flying-sprints', 'running:standing-starts', 'running:hill-sprints'],
    programs: ['speed-and-agility', 'football-combine']
  },
  {
    id: 'warm-up-before-a-game', category: 'Game day', title: 'How to Warm Up Before a Game: A 15-Minute Routine',
    short: 'How to warm up before a game', desc: 'A 15-minute pre-game warm-up for any sport: raise your temperature, mobilise, activate, then sharpen with fast sport-specific reps. What to avoid and how to time it before kick-off or tip-off.',
    lead: 'A good warm-up makes you faster from the first play and lowers your risk of injury. It should leave you warm, loose and sharp, not tired. Fifteen minutes is enough for most sports.',
    sections: [
      { h: 'The four parts of a warm-up', steps: ['**Raise (3 to 4 minutes):** easy jogging, skipping or jumping rope until you feel warm.', '**Mobilise (3 to 4 minutes):** leg swings, walking lunges with a twist, hip openers and arm circles. Moving stretches, not long holds.', '**Activate (3 minutes):** a few glute bridges, lateral shuffles, pogo jumps and skips to wake up the muscles you will use.', '**Sharpen (3 to 4 minutes):** short, fast efforts and sport skills at game speed: 2 or 3 sprints, quick changes of direction, shots, passes or swings.'] },
      { h: 'Make it sport-specific', p: ['The last part should look like your sport: basketball players finish with layups and short jumpers, soccer players with quick passing and a few shots, tennis players with mini tennis and serves, baseball and softball players with a throwing progression. Your coach can build one for your sport in seconds: start a 15-minute session and set the focus to "game-day warm-up".'] },
      { h: 'What to avoid', list: ['Long static stretches before playing: they can make you feel slow. Save them for after.', 'Warming up so hard you are tired. You should finish feeling ready, not spent.', 'Finishing 20 or more minutes before the start: stay moving if there is a delay.', 'Trying anything new on game day.'] },
      { h: 'Timing', p: ['Finish your warm-up 5 to 10 minutes before the start. If there is a long gap (a delayed start, half-time on a cold day), do a two-minute mini warm-up: a few skips, leg swings and two short sprints.'] }
    ],
    faq: [['How long should a warm-up before a game be?', 'About 10 to 20 minutes. Fifteen minutes covers raising your temperature, mobility, activation and a few fast sport-specific reps.'],
      ['Should I stretch before a game?', 'Use moving (dynamic) stretches like leg swings and lunges. Keep long static holds for after the game.'],
      ['What should I do at half-time?', 'Stay warm: a minute of light movement and two short, sharp efforts before you go back on.']],
    drills: ['general:general-warm-up', 'general:mobility-flow-warm-up', 'general:jump-rope-warm-up', 'basketball:court-warm-up', 'soccer:ball-warm-up'],
    programs: ['in-season-maintenance']
  },
  {
    id: 'how-to-practice-alone', category: 'At home', title: 'How to Practise Your Sport Alone: Get Better Without a Team',
    short: 'How to practise alone', desc: 'How to practise any sport on your own: set one goal per session, use walls, cones and a timer, count your reps, and build a plan you can stick to. Free drills and an AI coach for solo training.',
    lead: 'Most of the improvement that separates good athletes from great ones happens on their own: the extra shots, the wall ball, the footwork nobody sees. Practising alone works when every session has a purpose.',
    sections: [
      { h: 'One goal per session', p: ['"Get better at soccer" is not a session. "Fifty first touches with my weaker foot" is. Pick one or two things to work on, and spend most of the session on them. Your coach on CogniCoachAI does this for you: tell it your sport and focus, and it plans every drill.'] },
      { h: 'Use a wall, a few cones and a timer', list: ['**A wall** is the best partner there is: passing, catching, volleys, wall ball, ground balls.', '**Cones or shoes** mark out dribbling courses, agility drills and targets.', '**A timer** keeps you honest: work and rest periods, or how many reps you can do in 30 seconds. The free [interval timer](timer.html) calls out work and rest for you.'] },
      { h: 'Count everything', p: ['Without a coach watching, numbers are your feedback. Count makes, drops, touches and times, and write them down. Beating your own number from last week is one of the best motivators there is. Log the important ones in [Your tests](dashboard.html#dashTests).'] },
      { h: 'Make it a habit', steps: ['Pick fixed days and a time, even just 20 minutes.', 'Follow a plan so you never wonder what to do: a [training program](programs.html) or your coach’s week.', 'Keep a streak going and look back at how far you have come every few weeks.'] },
      { h: 'Do not skip the boring parts', p: ['Warm-ups, weaker-hand or weaker-foot work and the cool-down are what athletes skip when nobody is watching, and they are exactly what makes the difference.'] }
    ],
    faq: [['How long should I practise alone?', 'Twenty to forty-five focused minutes beats two unfocused hours. Short and frequent works better than long and rare.'],
      ['What can I practise without a partner?', 'Almost everything: skills against a wall, footwork and agility, shooting, strength, speed and conditioning.'],
      ['How do I stay motivated training alone?', 'Clear goals, numbers to beat, a plan to follow and a streak to keep. Seeing your tests improve is the best motivation.']],
    drills: ['general:skill-reps', 'lacrosse:wall-ball-routine', 'soccer:wall-pass-two-touch', 'basketball:form-shooting-ladder', 'tennis:wall-rally'],
    programs: ['beginner-foundations', 'lacrosse-wall-ball']
  },
  {
    id: 'recovery-after-training', category: 'Rest and recovery', title: 'How to Recover After Training: Sleep, Food and Rest',
    short: 'How to recover after training', desc: 'How athletes recover faster: a proper cool-down, food and water after training, sleep, easy days and rest days, and the signs you need a lighter session. Simple and free.',
    lead: 'Training breaks you down; recovery is when you get better. The basics matter far more than gadgets: cool down, eat and drink, sleep, and plan easy days.',
    sections: [
      { h: 'Cool down for five to ten minutes', p: ['After hard training, walk or jog easily for a few minutes until your breathing settles, then stretch the muscles you used: calves, quads, hamstrings, hips, shoulders. Hold each stretch for about 30 seconds and breathe out into it.'] },
      { h: 'Eat and drink', p: ['Drink water through the day and after training, more when it is hot. Within a couple of hours of training, have a proper meal with protein (eggs, dairy, meat, fish, beans) and carbohydrates (rice, pasta, bread, potatoes, fruit). If you are younger and growing, eating enough matters even more.'] },
      { h: 'Sleep is the best recovery tool', p: ['Most teenage athletes need eight to ten hours, adults seven to nine. A regular bedtime, a dark room and no screens just before bed all help. Athletes who sleep more tend to train better and get hurt less.'] },
      { h: 'Plan easy days and rest days', p: ['Not every session should be hard. Follow a hard day with an easy one, and take at least one full rest day a week. Your coach on CogniCoachAI does this automatically: after a very hard session it plans a lighter one, and it eases off before games you add to Your week.'] },
      { h: 'Signs you need a lighter day', list: ['Your legs feel heavy and your usual paces feel hard.', 'You are sleeping badly or feel irritable.', 'A niggle is getting worse, not better.', 'You dread training you usually enjoy.'] }
    ],
    faq: [['How many rest days do athletes need?', 'At least one full rest day a week, plus easier days after hard sessions. More if you also have games and team practice.'],
      ['Should I stretch after training?', 'Yes, a few minutes of gentle stretching as part of a cool-down helps you feel looser. Hold each stretch for about 30 seconds.'],
      ['Is soreness a sign of a good workout?', 'Not necessarily. Some soreness after new or harder training is normal, but you do not need to be sore to improve. Pain that is sharp or getting worse is a reason to stop and ask a coach or doctor.']],
    drills: ['general:general-cool-down', 'general:breathing-cool-down', 'running:runner-cool-down', 'basketball:free-throw-cool-down'],
    programs: ['in-season-maintenance']
  }
];

export default guides.concat(more, more3, more4, more5);
