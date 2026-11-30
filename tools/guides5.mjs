// Training guides, part 5: the coaching that is not drills - confidence, busy weeks, coming back after a break.
// Same format as tools/guides.mjs (which merges this file in). General advice for healthy young athletes.
export default [
  {
    id: 'build-confidence', category: 'Game day', title: 'How to Build Confidence in Sports',
    short: 'Build confidence', desc: 'How athletes build real confidence: prepare well, focus on what you control, use self-talk and routines, learn from mistakes and keep a record of your progress.',
    lead: 'Confidence is not a feeling you wait for. It is built from preparation you can point to, and a few habits that keep your mind on the next play instead of the last mistake.',
    sections: [
      { h: 'Confidence comes from preparation', p: ['The most reliable confidence is knowing you have done the work. Keep a record of your sessions and test results so on a bad day you can look back at how far you have come. CogniCoachAI keeps your streak, sessions and [test results](dashboard.html#dashTests) for exactly this.'] },
      { h: 'Control the controllables', list: ['**You control:** effort, preparation, attitude, how you react to mistakes, your warm-up, sleep and food.', '**You do not control:** referees, opponents, weather, selection decisions.', 'Before a game, write down three things you will do well that are fully in your control.'] },
      { h: 'Self-talk and routines', list: ['**Swap "don’t miss" for a cue:** "eyes up", "soft hands", "attack the rim". Tell yourself what to do, not what to avoid.', '**A short routine:** a breath and the same movements before a free throw, serve or kick make pressure moments feel familiar.', '**After a mistake:** a reset word or action (clap, deep breath, "next ball") and straight back to the task.'] },
      { h: 'Practise under pressure', p: ['Make practice a little harder than games: a score to beat, a time limit, a consequence like a sprint. Pressure you have practised feels normal on game day. Read [how to handle nerves before a game](guide-pre-game-nerves.html) too.'] }
    ],
    faq: [['How can I be more confident in games?', 'Prepare well and keep a record of it, focus on what you control, use a short routine and simple cues, and practise under a little pressure so games feel familiar.'],
      ['What if I lose confidence after a bad game?', 'Look at your record of training and progress, pick one thing to improve, and get back to small wins in practice. One game is information, not a verdict.'],
      ['Is it normal to doubt myself?', 'Yes. Even top athletes do. Confidence grows from showing up and doing the work, not from never feeling doubt.']],
    drills: ['general:skill-reps', 'basketball:free-throw-cool-down', 'general:breathing-cool-down'],
    programs: ['beginner-foundations']
  },
  {
    id: 'training-on-a-busy-week', category: 'At home', title: 'How to Train When You Are Busy (School, Exams, Work)',
    short: 'Training on a busy week', desc: 'How athletes keep training during busy weeks: short sessions that still work, what to keep and what to drop, fitting training around school and exams, and protecting sleep.',
    lead: 'A busy week does not have to break your progress. Short, focused sessions keep your fitness and skills going, and protecting sleep matters more than squeezing in extra work.',
    sections: [
      { h: 'Keep the essentials', list: ['**Keep:** one or two short high-quality sessions (skill + speed or strength), and your streak alive with something small on other days.', '**Drop for now:** long conditioning, extra volume, anything that leaves you exhausted.', '**Never drop:** sleep. A tired athlete learns and recovers worse, in sport and in class.'] },
      { h: 'Short sessions that work', steps: ['**15 minutes:** warm-up, one skill drill with a score to beat, a few sprints or jumps, done.', '**20 to 25 minutes:** the [no-equipment home workout](guide-home-workout-for-athletes.html).', '**10 minutes:** mobility and stretching on the busiest days.'] },
      { h: 'Plan it', p: ['Look at your week, pick two slots and treat them like an appointment. In Your week on the Dashboard you can choose your training days and download calendar reminders. Choose 20 minutes when you start a workout and your coach fits every drill into it.'] },
      { h: 'Exam weeks', p: ['Light exercise helps you focus and sleep. Short sessions between study blocks work well; skip hard sessions late in the evening, which can make it harder to fall asleep.'] }
    ],
    faq: [['Is a 15-minute workout worth it?', 'Yes. Short, focused sessions keep skills and fitness going, especially for a week or two. Consistency matters more than length.'],
      ['Should I train during exams?', 'Yes, lightly. Short sessions help focus and sleep. Keep the hard training for after exams.'],
      ['How do I keep my streak when I am busy?', 'Do something small: a 10-minute mobility session or 15 minutes of skill work counts.']],
    drills: ['general:bodyweight-circuit', 'general:skill-reps', 'general:mobility-flow-warm-up', 'general:jump-rope-warm-up'],
    programs: ['in-season-maintenance', 'beginner-foundations']
  },
  {
    id: 'coming-back-after-a-break', category: 'Rest and recovery', title: 'Coming Back to Training After a Break',
    short: 'Coming back after a break', desc: 'How to return to training after time off (holidays, illness or a busy period): how much fitness you lose, how fast to build back up, and a simple two-week comeback plan.',
    lead: 'Time off happens. The mistake is not the break, it is coming back too hard too soon. Ease in for a week or two and you will be back to normal quickly and without soreness or injury.',
    sections: [
      { h: 'What you lose (and how fast it comes back)', p: ['After one or two weeks off you lose very little; skills and strength come back within days. After a month or more, fitness drops more, but it returns faster than it took to build. Your body remembers.'] },
      { h: 'A simple two-week comeback', steps: ['**Week 1:** three sessions of 20 to 30 minutes at an easy-to-moderate effort. Skills, mobility, light conditioning. No maximum sprints or jumps yet.', '**Week 2:** back to your usual session length; add short sprints and jumps, still stopping well before exhaustion.', '**Week 3:** back to normal training if everything feels good.'] },
      { h: 'Listen to your body', list: ['Some muscle soreness in the first days is normal.', 'Sharp pain, pain that gets worse, or pain in a joint is not: stop and ask a coach or doctor.', 'After an illness, wait until you feel well; start very easy and build up slowly.'] },
      { h: 'Let your coach adjust', p: ['CogniCoachAI notices when you have not trained for a few days and plans a shorter, easier "ease back in" session for you. Tell your coach about the break in "About you" so every drill fits.'] }
    ],
    faq: [['How long does it take to get back in shape after a break?', 'Usually about as long as the break, often less. After two weeks off, a week or two of easier training gets most athletes back to normal.'],
      ['Should I make up for missed sessions?', 'No. Doubling up after a break is how people get hurt. Start easier and build up.'],
      ['How do I come back after being sick?', 'Wait until you feel well, start with short, easy sessions and build up over one to two weeks. If you are unsure, ask a doctor.']],
    drills: ['general:general-warm-up', 'general:mobility-flow-warm-up', 'general:tempo-intervals', 'general:general-cool-down'],
    programs: ['beginner-foundations', 'in-season-maintenance']
  }
];
