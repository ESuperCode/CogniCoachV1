// Training guides, part 4: sport skills (one core skill per guide, for the searches athletes make most).
// Same format as tools/guides.mjs (which merges this file in). Category 'Sport skills'.
export default [
  {
    id: 'basketball-shooting-form', category: 'Sport skills', title: 'Basketball Shooting Form: How to Shoot Better',
    short: 'Basketball shooting form', desc: 'How to shoot a basketball with good form: stance, grip, the set point, elbow, follow-through and arc, plus the drills that build a repeatable shot and how to practise.',
    lead: 'Good shooters are not born with a perfect stroke. They build one shot, the same way every time, with thousands of close, focused reps before they move back.',
    sections: [
      { h: 'The parts of a good shot', list: ['**Feet:** shoulder-width, toes pointing at the rim, shooting foot slightly ahead.', '**Grip:** ball on the finger pads of your shooting hand, a small gap under the palm; the other hand on the side, only for balance.', '**Set point:** ball just above your forehead on your shooting side, elbow under the ball.', '**Release:** lift from the legs and push up and out in one motion; the ball rolls off your index and middle fingers.', '**Follow-through:** hold it, wrist relaxed and fingers pointing into the rim, until the ball lands.'] },
      { h: 'Arc and aim', p: ['A higher arc gives the ball a bigger target. Aim to have the ball reach its highest point well above the top of the backboard square on a free throw. Pick a spot just over the front of the rim and keep your eyes on it the whole time.'] },
      { h: 'How to practise', steps: ['**Start close:** one-hand form shots 1 metre from the rim, 10 makes from each side and the middle.', '**Move back slowly:** only step back when you make 7 of 10 with the same form.', '**Game shots:** catch-and-shoot and one-dribble pull-ups from five spots.', '**Free throws when tired:** shoot two after every conditioning set.', '**Count everything:** write down makes out of attempts so you can see your progress.'] },
      { h: 'Common mistakes', list: ['Elbow flaring out: line it up under the ball and close to your body.', 'Shooting with your arms only: bend your knees and let your legs do the work, especially on longer shots.', 'Flat shots: lift your set point and push up, not forward.', 'Changing form when you miss: a miss is information, not a reason to change everything.'] }
    ],
    faq: [['How can I improve my shooting fast?', 'Form shots close to the basket every day, then move back only when your makes stay high. 100 to 200 focused shots a day adds up quickly.'],
      ['Should I use one hand or two?', 'Shoot with one hand; the other only steadies the ball. Practising one-hand form shots close in is the quickest way to fix a thumb-flick from the guide hand.'],
      ['How many shots should I take a day?', 'Quality beats quantity: 100 to 300 game-like shots at game speed, tracked, are worth more than 500 lazy ones.']],
    drills: ['basketball:form-shooting-ladder', 'basketball:five-spot-catch-and-shoot', 'basketball:one-dribble-pull-up', 'basketball:mikan-drill', 'basketball:free-throw-cool-down'],
    programs: ['basketball-shooting', 'basketball-offseason']
  },
  {
    id: 'soccer-first-touch', category: 'Sport skills', title: 'How to Improve Your First Touch in Soccer',
    short: 'Soccer first touch', desc: 'How to improve your first touch in soccer: scanning, body shape, cushioning and directional touches, with wall drills you can do alone and how to make them game-like.',
    lead: 'Your first touch decides your next action. A good one sets up a pass, shot or dribble; a bad one hands the ball back. The good news: a wall and a ball are all you need to improve it.',
    sections: [
      { h: 'What a good first touch looks like', list: ['**Scan before the ball arrives:** a quick look over your shoulder so you know where to go.', '**Open body shape:** stand half-turned so you can see the field and move forward.', '**Soft contact:** relax the receiving foot and give with the ball, like catching an egg.', '**Directional touch:** move the ball into space, away from pressure, in one touch.'] },
      { h: 'Wall drills you can do alone', steps: ['**Two-touch wall passes:** control with one foot, pass with the other. 2 minutes, then switch.', '**Directional touches:** receive across your body and take the ball out to the side before passing back.', '**Different surfaces:** inside foot, outside foot, sole and thigh. 10 of each.', '**One-touch:** when your control is steady, play first-time passes against the wall.', '**Juggling:** improves feel and confidence on the ball. Count your record.'] },
      { h: 'Make it game-like', p: ['Add a cue: a partner calls a direction or holds up a colour just before the ball arrives, and you take your touch that way. Add pressure by giving yourself only two seconds to receive and pass.'] },
      { h: 'Use your weaker foot', p: ['Do at least as many reps on your weaker foot as on your stronger one. Players who can receive with both feet have twice the options.'] }
    ],
    faq: [['How do I get a better first touch?', 'Lots of wall reps with both feet, an open body shape, and scanning before the ball arrives. Make it directional as soon as you can control it.'],
      ['Does juggling help first touch?', 'Yes, it builds feel and confidence, but combine it with passing drills because games ask for touches on the move.'],
      ['How long until my touch improves?', 'Ten to fifteen minutes a day with both feet makes a clear difference in three to four weeks.']],
    drills: ['soccer:wall-pass-two-touch', 'soccer:receive-and-finish', 'soccer:passing-gates', 'soccer:juggling-ladder', 'soccer:cone-dribble-both-feet'],
    programs: ['soccer-ball-mastery', 'soccer-preseason']
  },
  {
    id: 'tennis-serve', category: 'Sport skills', title: 'How to Serve in Tennis: A Better Serve Step by Step',
    short: 'Tennis serve', desc: 'How to hit a better tennis serve: stance, continental grip, a consistent toss, the trophy position, pronation and follow-through, plus serve drills and how to practise.',
    lead: 'The serve is the one shot you fully control. Build it from a consistent toss and a relaxed motion, and power and spin follow.',
    sections: [
      { h: 'Step by step', steps: ['**Stance:** front foot at about 45 degrees to the baseline, back foot parallel to it.', '**Grip:** continental, like holding a hammer. It feels odd at first but unlocks spin and power.', '**Toss:** hold the ball in your fingertips and lift your arm straight up; release at eye level so the ball peaks just above your reach, slightly in front and to your hitting side.', '**Trophy position:** tossing arm up, racket arm bent behind you, knees bent.', '**Swing up:** drive up from the legs, let the racket drop behind your back and swing up to the ball.', '**Pronate and follow through:** the forearm turns out through contact and the racket finishes across your body.'] },
      { h: 'Fix the toss first', p: ['Most serve problems are toss problems. Practise tosses without hitting: place your racket on the ground in front of you and toss so the ball lands on the strings 10 times in a row.'] },
      { h: 'Serve practice', list: ['Serve to targets in each corner of the box, 10 balls each.', 'Count first serves in out of 20 and track it.', 'Practise a reliable second serve with more spin and margin over the net.', 'Shadow serves with a towel to feel a loose, whipping arm.'] }
    ],
    faq: [['How do I serve harder?', 'Use a continental grip, bend your knees, and keep your arm loose so it whips. Speed comes from rhythm and leg drive more than a tight arm.'],
      ['Why do my serves go into the net?', 'Usually the toss is too low or too far in front, or you pull your head down early. Toss higher and keep your eyes up through contact.'],
      ['How many serves should I practise?', 'Around 50 focused serves a session, with targets and a count, two to three times a week.']],
    drills: ['tennis:serve-toss', 'tennis:towel-snap-serve', 'tennis:tennis-warm-up', 'tennis:wall-rally'],
    programs: ['tennis-footwork']
  },
  {
    id: 'volleyball-passing', category: 'Sport skills', title: 'How to Pass a Volleyball: Better Forearm Passing',
    short: 'Volleyball passing', desc: 'How to pass a volleyball with good forearm technique: ready position, platform, angling to target, footwork and the drills that make passing consistent.',
    lead: 'Every good attack starts with a good pass. Passing is mostly footwork and a steady platform, not swinging your arms.',
    sections: [
      { h: 'Technique', list: ['**Ready position:** feet wider than shoulders, knees bent, weight forward, arms out in front.', '**Platform:** join your hands, thumbs side by side and pointing down, elbows locked so your forearms make a flat surface.', '**Move first:** get your feet behind the ball before it arrives so you pass from your midline.', '**Angle, do not swing:** tilt your platform toward the target and let the ball bounce off it; lift gently with your legs.', '**Finish:** hold your platform toward the target for a moment.'] },
      { h: 'Drills', steps: ['**Wall passing:** pass against a wall continuously, 2 minutes. Count your record.', '**Self-passing:** pass to yourself, alternating high and low.', '**Shuffle and pass:** a partner tosses left and right; shuffle, set your feet, pass back to them.', '**Target passing:** pass to a target zone (a hoop or towel) from serve-receive positions.'] },
      { h: 'Common mistakes', list: ['Swinging the arms up: keep them still and angle the platform.', 'Reaching instead of moving: shuffle so the ball comes to your middle.', 'Bent elbows: lock them, or the ball goes anywhere.'] }
    ],
    faq: [['How do I pass a volleyball better?', 'Move your feet early, keep a flat, locked platform and angle it to the target instead of swinging.'],
      ['Can I practise passing alone?', 'Yes: wall passing and self-passing build control quickly and need only a ball and a wall.'],
      ['Why does my pass go backwards?', 'Your platform is angled up too much or you are swinging. Get lower, keep your arms still and point the platform at the target.']],
    drills: ['volleyball:wall-platform-passing', 'volleyball:shuffle-and-pass', 'volleyball:pepper-warm-up', 'volleyball:self-set-target'],
    programs: ['volleyball-skills', 'vertical-jump']
  },
  {
    id: 'pickleball-for-beginners', category: 'Sport skills', title: 'Pickleball for Beginners: Dinks, Drops and the Kitchen',
    short: 'Pickleball for beginners', desc: 'Pickleball tips for beginners: the rules that matter, getting to the kitchen line, dinking, the third-shot drop, serving deep and the drills to practise first.',
    lead: 'Pickleball rewards control more than power. Learn to keep the ball low and soft and to get to the kitchen line, and you will win more points than players who hit harder.',
    sections: [
      { h: 'The basics that matter', list: ['**Serve underhand** below the waist, diagonally into the opposite box.', '**Two-bounce rule:** the return and the third shot must bounce before anyone volleys.', '**The kitchen:** you cannot volley while standing in the 7-foot zone next to the net.', '**Doubles strategy:** after the return, both players move up to the kitchen line.'] },
      { h: 'The shots to learn first', steps: ['**Deep serve and return:** high and deep buys you time to move forward.', '**Dink:** a soft shot from the kitchen line that lands in the opponent’s kitchen, so they cannot attack it.', '**Third-shot drop:** a soft, arcing shot from the baseline that drops into the kitchen, letting your team move up.', '**Reset:** when a hard ball comes at your feet, block it softly back into the kitchen.'] },
      { h: 'How to practise', p: ['Spend most of your practice on the soft game: dink rallies, drops and resets. Add serve targets and kitchen-line footwork. The free [Pickleball Fundamentals program](program-pickleball-fundamentals.html) puts it all into four weeks.'] }
    ],
    faq: [['What is the most important pickleball shot?', 'The dink and the third-shot drop. Most rallies at every level are won or lost in the soft game at the kitchen line.'],
      ['How do I get better at pickleball fast?', 'Practise dinking and third-shot drops, serve and return deep, and always move up to the kitchen line after the return.'],
      ['Can I practise pickleball alone?', 'Yes: dink and volley against a wall, serve to targets and do kitchen-line footwork.']],
    drills: ['pickleball:dink-rally-warm-up', 'pickleball:third-shot-drop', 'pickleball:serve-targets', 'pickleball:reset-drill', 'pickleball:lateral-kitchen-footwork'],
    programs: ['pickleball-fundamentals']
  },
  {
    id: 'hitting-a-baseball', category: 'Sport skills', title: 'How to Hit a Baseball or Softball Better',
    short: 'Hitting', desc: 'How to hit a baseball or softball better: stance, load, stride, hip rotation, contact point and follow-through, with tee and toss drills and how to practise.',
    lead: 'Good hitting is a repeatable swing plus seeing the ball well. Build the swing on the tee, then test it against moving pitches.',
    sections: [
      { h: 'The swing, step by step', steps: ['**Stance:** feet a bit wider than shoulders, knees soft, weight on the balls of your feet, hands near your back shoulder.', '**Load:** shift a little weight to your back leg and bring your hands slightly back.', '**Stride:** a short, soft step toward the pitcher, landing on the inside of your front foot.', '**Rotate:** the back hip drives forward and the hands follow; keep your head still.', '**Contact:** in front of the plate for inside pitches, deeper for outside ones; palms up and down at contact.', '**Finish:** let the bat follow through high around your body.'] },
      { h: 'Drills', list: ['**Tee in three zones:** inside, middle and outside contact points.', '**Load and hold:** pause at the load to check balance, then swing.', '**Soft toss and front toss:** add timing with a moving ball.', '**Dry swings in front of a mirror:** check your head stays still.'] },
      { h: 'See the ball', p: ['Track the ball from the pitcher’s hand all the way in. Hand-eye drills help: see [hand-eye coordination](guide-hand-eye-coordination.html).'] }
    ],
    faq: [['How do I hit the ball harder?', 'Clean contact first, then power from your legs and hips. Most players gain distance by fixing balance and contact point, not by swinging harder.'],
      ['How can I practise hitting at home?', 'Tee work into a net and dry swings in front of a mirror. A partner can add soft toss.'],
      ['How often should I hit?', 'Short sessions three to four times a week beat one long one. Keep every swing focused.']],
    drills: ['baseball:tee-three-zones', 'baseball:load-hold-swings', 'baseball:soft-toss', 'softball:front-toss', 'softball:tee-three-zones'],
    programs: ['softball-preseason']
  },
  {
    id: 'badminton-footwork', category: 'Sport skills', title: 'Badminton Footwork: How to Move Faster on Court',
    short: 'Badminton footwork', desc: 'How to improve badminton footwork: the ready position, split step, chasse and lunge, recovering to the middle, and the shadow drills that make you faster on court.',
    lead: 'Good badminton players are not just quick; they move efficiently. A split step, a few long steps and a fast push back to the middle let you reach shots with time to spare.',
    sections: [
      { h: 'The building blocks', list: ['**Ready position:** feet wider than shoulders, knees bent, racket up in front.', '**Split step:** a small hop as your opponent hits, landing ready to push off in any direction.', '**Chasse:** side steps where the feet never cross, for moving to the sides.', '**Lunge:** a long last step with the racket-side foot, heel first, knee over the toes.', '**Recovery:** push hard off the front foot back to the middle (the base) after every shot.'] },
      { h: 'Moving to each corner', steps: ['**Front corners:** two or three steps and a lunge; keep your back upright.', '**Sides:** a chasse or one big step and a reach.', '**Back corners:** turn sideways, chasse back and finish with a scissor kick as you hit.', '**Always back to base:** the middle of your half, slightly forward of centre.'] },
      { h: 'Drills', list: ['Six-corner shadow footwork: 30 seconds on, 30 seconds off.', 'Lunge and recover with shuttles at the corners, timed.', 'A partner points to corners at random so you react, not plan.'] },
      { h: 'Get stronger legs', p: ['Lunges, split squats and calf raises make every movement quicker and protect your knees. See [strength training for young athletes](guide-strength-training-for-young-athletes.html).'] }
    ],
    faq: [['How can I move faster in badminton?', 'Split step every time your opponent hits, take fewer but longer steps, and push back to the middle at once. Shadow footwork three times a week builds it quickly.'],
      ['Why am I always late to the shuttle?', 'Usually a missing split step or recovering too slowly after your last shot. Watch your opponent’s racket and be on your toes as they hit.'],
      ['Can I practise footwork alone?', 'Yes: shadow footwork and lunge-and-recover drills need only a court or a small space.']],
    drills: ['badminton:shadow-footwork', 'badminton:badminton-agility', 'badminton:badminton-warm-up', 'badminton:net-shots'],
    programs: ['badminton-footwork-and-shots']
  },
  {
    id: 'freestyle-technique', category: 'Sport skills', title: 'Freestyle Swimming Technique: Swim Smoother and Faster',
    short: 'Freestyle technique', desc: 'How to improve your freestyle swimming technique: body position, breathing, the catch and pull, rotation and kick, with the drills that fix the most common mistakes.',
    lead: 'Fast freestyle is about less drag and a better catch, not thrashing harder. Small technique changes make every length easier.',
    sections: [
      { h: 'Body position and breathing', list: ['**Head still, eyes down:** look at the bottom of the pool so your hips stay high.', '**Breathe to the side:** turn your head with your body roll, one goggle stays in the water.', '**Breathe out under water:** a steady stream of bubbles so you only breathe in when you turn.'] },
      { h: 'The stroke', steps: ['**Entry:** hand enters in front of the shoulder, fingertips first, arm reaching long.', '**Catch:** bend the elbow early and point the fingertips down, so your forearm faces backwards.', '**Pull and push:** move the water back past your hip, not down.', '**Rotation:** roll your hips and shoulders together, 30 to 45 degrees each side.', '**Kick:** small, fast kicks from the hips with relaxed ankles.'] },
      { h: 'Drills that help', list: ['**Catch-up freestyle:** one hand waits in front until the other arrives; builds a long stroke.', '**Fingertip drag:** drag the fingertips along the surface on recovery; teaches a high elbow.', '**Six-kick switch:** six kicks on your side, then one stroke; teaches rotation and balance.', '**Streamline kicks:** tight streamline off the wall to cut drag.'] }
    ],
    faq: [['How do I swim freestyle without getting tired?', 'Breathe out under water, keep your head still and your hips high, and slow your stroke down. Most swimmers tire from poor breathing and drag, not lack of fitness.'],
      ['How often should I breathe in freestyle?', 'Every two or three strokes. Breathing every three strokes keeps your stroke even on both sides.'],
      ['How can I swim faster?', 'Improve your catch and body position first, then add sprint sets with full rest.']],
    drills: ['swimming:catch-up-freestyle', 'swimming:fingertip-drag', 'swimming:six-kick-switch', 'swimming:streamline-kicks'],
    programs: ['swim-technique-and-speed']
  },
  {
    id: 'faster-40-yard-dash', category: 'Sport skills', title: 'How to Run a Faster 40-Yard Dash',
    short: 'Faster 40-yard dash', desc: 'How to run a faster 40-yard dash: the stance, the first three steps, acceleration posture, top speed form, and a 4-week practice plan to cut your time.',
    lead: 'The 40 is won in the first ten yards. A better start and acceleration often take more time off than any amount of extra running.',
    sections: [
      { h: 'The start', steps: ['**Three-point stance:** front foot a few inches behind the line, back knee next to the front heel, hand on the line under your shoulder.', '**Hips up:** slightly higher than your shoulders, weight forward on the hand.', '**First step:** explode out with a short, powerful step and a big arm drive; do not stand straight up.'] },
      { h: 'Acceleration and top speed', list: ['**Push, do not reach:** stay leaning for the first 10 yards and push the ground behind you.', '**Rise gradually:** come up to full height by about 20 yards.', '**Relax at top speed:** loose face and shoulders, fast arms, tall hips.', '**Run through the line:** keep sprinting past the finish.'] },
      { h: 'A 4-week plan', p: ['Twice a week, fresh, after a warm-up: 6 starts over 10 yards with full rest, 4 flying 20s, and short hill sprints. Add strength work like split squats and broad jumps. Test your 40 in week 1 and week 4 and log it in [Your tests](dashboard.html#dashTests). The [Football Combine Prep program](program-football-combine.html) puts it all together.'] }
    ],
    faq: [['How can I lower my 40 time fast?', 'Work on your stance and first three steps. Most athletes lose time at the start, and a better start can take a tenth or more off quickly.'],
      ['How often should I practise sprints?', 'Two or three short, fresh sessions a week with full rest between reps. Sprinting tired builds fitness, not speed.'],
      ['Does strength training help the 40?', 'Yes. Stronger legs push harder into the ground; combine strength work with jumps and sprints.']],
    drills: ['football:stance-starts', 'general:acceleration-sprints', 'general:flying-sprints', 'running:hill-sprints', 'general:broad-jump-stick'],
    programs: ['football-combine', 'speed-and-agility']
  },
  {
    id: 'golf-putting', category: 'Sport skills', title: 'How to Putt Better: Golf Putting Tips and Drills',
    short: 'Golf putting', desc: 'How to putt better in golf: setup, a square putter face, a steady stroke, distance control and reading greens, with the putting drills that save the most strokes.',
    lead: 'Putting is nearly half of all strokes in a round. A steady setup, a square face and good speed control save strokes faster than anything else in golf.',
    sections: [
      { h: 'Setup and stroke', list: ['**Eyes over the ball** and the ball a little forward of centre.', '**Shoulders rock, wrists quiet:** the stroke comes from the shoulders like a pendulum.', '**Square face at impact:** start line is mostly decided by the putter face.', '**Same rhythm:** back and through at the same pace, longer stroke for longer putts.'] },
      { h: 'Distance control', p: ['Most three-putts come from poor speed, not poor aim. Practise long putts to a zone a putter length around the hole and judge the length of your stroke, not how hard you hit.'] },
      { h: 'Drills', steps: ['**Gate drill:** two tees just wider than the ball, 30 cm in front; roll putts through the gate.', '**Clock drill:** balls around the hole at 1 metre; make them all, then move back.', '**Lag ladder:** putts to 5, 10 and 15 metres, each finishing within a putter length.'] }
    ],
    faq: [['How can I stop three-putting?', 'Practise distance control on long putts so your first putt finishes close, and make plenty of short putts so the second one is easy.'],
      ['How do I aim my putts better?', 'Pick a spot a few centimetres in front of the ball on your line and roll the ball over it with a square face.'],
      ['How long should I practise putting?', 'Fifteen to twenty minutes, two or three times a week, with games and scores to beat.']],
    drills: ['golf:gate-putting', 'golf:clock-drill', 'golf:lag-ladder', 'golf:golf-warm-up'],
    programs: ['golf-short-game']
  },
  {
    id: 'basketball-ball-handling', category: 'Sport skills', title: 'How to Dribble Better: Basketball Ball Handling Drills',
    short: 'Basketball ball handling', desc: 'How to improve your basketball dribbling: control with your fingertips, keep your eyes up, protect the ball, use both hands, and the daily ball-handling drills that work.',
    lead: 'Good ball handlers do not look at the ball. They feel it with their fingertips, keep it low and away from defenders, and use both hands equally. That comes from short, daily practice.',
    sections: [
      { h: 'The basics', list: ['**Fingertips, not palms:** pound the ball with your finger pads for control.', '**Eyes up:** look at the rim or a spot on the wall, not the ball.', '**Low and hard:** dribble at knee height or lower when someone is guarding you.', '**Protect it:** keep your body and off-arm between the defender and the ball.'] },
      { h: 'A 15-minute daily routine', steps: ['**Pound dribbles:** 30 seconds each hand, as hard as you can.', '**Crossovers, between the legs, behind the back:** 30 seconds each, low and quick.', '**Two-ball dribbling:** together, then alternating, 1 minute each.', '**On the move:** cone weave with crossovers, full court and back.', '**Finish:** a few game moves into a layup.'] },
      { h: 'Make it harder', list: ['Use a tennis ball in your other hand and toss it while you dribble.', 'Dribble with your eyes closed for 20 seconds.', 'Add a partner who pokes at the ball.'] }
    ],
    faq: [['How can I dribble better fast?', 'Fifteen minutes a day of stationary and moving drills with both hands, eyes up. Most players notice a big change within a month.'],
      ['How do I stop looking at the ball?', 'Pick a spot on the wall or the rim and keep your eyes there through every drill. It feels hard at first and quickly gets easier.'],
      ['Should I practise my weak hand more?', 'Yes, at least as much as your strong hand, until defenders cannot force you to one side.']],
    drills: ['basketball:two-ball-pound-dribble', 'basketball:cone-weave-crossovers', 'basketball:ball-handling-warm-up', 'basketball:jab-step-drive'],
    programs: ['basketball-offseason']
  },
  {
    id: 'soccer-shooting', category: 'Sport skills', title: 'How to Shoot a Soccer Ball Harder and More Accurately',
    short: 'Soccer shooting', desc: 'How to shoot a soccer ball with power and accuracy: plant foot, laces strike, body over the ball, follow-through, placement over power, and shooting drills to practise.',
    lead: 'A good shot is mostly technique, not strength. Strike through the middle of the ball with your laces, keep your body over it, and aim for the corners.',
    sections: [
      { h: 'Technique for power', steps: ['**Approach at a slight angle:** a few steps, the last one a little longer.', '**Plant foot beside the ball,** pointing at the target.', '**Laces through the middle of the ball,** ankle locked, toe pointed down.', '**Body over the ball** keeps it low; leaning back sends it over the bar.', '**Follow through** toward the target and land on your shooting foot.'] },
      { h: 'Placement beats power', p: ['Most goals are placed, not blasted. Use the inside of the foot to pass the ball into a corner when you are close, and save power for shots from distance. Low shots to the corners are the hardest to save.'] },
      { h: 'How to practise', list: ['Shoot at the four corners of a goal or marked targets on a wall, 20 shots with each foot.', 'Shoot first time from a pass, and after one touch.', 'Practise with your weaker foot every session.', 'Track your hits so you can see the improvement.'] }
    ],
    faq: [['How can I kick the ball harder?', 'Lock your ankle, strike the middle of the ball with your laces, plant your foot beside the ball and follow through. Power comes from technique and leg speed.'],
      ['Why do my shots go over the bar?', 'You are probably leaning back or striking under the ball. Keep your chest over the ball and your plant foot next to it.'],
      ['Should I aim for power or placement?', 'Placement first. A well-placed low shot scores more often than a powerful one at the keeper.']],
    drills: ['soccer:shooting-placement', 'soccer:receive-and-finish', 'soccer:crossing-and-finishing', 'soccer:ball-warm-up'],
    programs: ['soccer-preseason']
  },
  {
    id: 'volleyball-serve', category: 'Sport skills', title: 'How to Serve a Volleyball: Underhand, Float and Topspin',
    short: 'Volleyball serve', desc: 'How to serve a volleyball: the toss, contact and follow-through for underhand, overhand float and topspin serves, how to aim for zones, and serving drills.',
    lead: 'A reliable serve wins points and starts every rally in your favour. Almost every serving problem is a toss problem, so start there.',
    sections: [
      { h: 'The toss', p: ['Toss the ball in front of your hitting shoulder, a little higher than you can reach, with no spin. Practise tosses alone: let the ball drop and see if it lands just in front of your front foot.'] },
      { h: 'Three serves', list: ['**Underhand:** hold the ball low in front, swing your arm like a pendulum and hit it off the heel of your hand. Great for beginners.', '**Overhand float:** short toss, firm wrist, hit the middle of the ball and stop your hand so it does not spin. It wobbles and is hard to pass.', '**Topspin:** higher toss, snap the wrist over the top of the ball so it dips into the court.'] },
      { h: 'Serve to zones', p: ['Divide the other court into six zones and serve to a named zone. Track how many land in and in the right zone out of 20. Aim deep and at the seams between passers.'] }
    ],
    faq: [['How do I get my serve over the net?', 'Toss in front of your hitting shoulder, step with the opposite foot and hit through the middle of the ball. Most misses come from a toss that is too far back or to the side.'],
      ['What is the easiest serve for beginners?', 'The underhand serve. Move to the overhand float once you land 8 of 10 underhand serves in.'],
      ['How can I make my serve harder to pass?', 'A float serve with no spin, aimed deep or at the seams between players.']],
    drills: ['volleyball:toss-consistency', 'volleyball:serve-zones', 'volleyball:serve-receive', 'volleyball:volleyball-warm-up'],
    programs: ['volleyball-skills']
  },
  {
    id: 'hockey-stickhandling', category: 'Sport skills', title: 'How to Stickhandle Better in Hockey',
    short: 'Hockey stickhandling', desc: 'How to improve your hockey stickhandling: soft hands, puck position, eyes up, wide and narrow moves, toe drags, and off-ice drills you can do at home every day.',
    lead: 'Great stickhandlers have soft hands and their heads up. Both come from thousands of short, quick touches, which you can get at home with a ball or puck and a smooth floor.',
    sections: [
      { h: 'The basics', list: ['**Grip:** top hand firm and in control, bottom hand loose so the stick can roll.', '**Cup the puck:** roll your wrists so the blade covers the puck on each side.', '**Puck in front:** keep it out from your feet, not tight to your skates.', '**Eyes up:** feel the puck and look at the play.'] },
      { h: 'Daily off-ice routine (15 minutes)', steps: ['**Narrow quick dribbles:** 30 seconds, as fast as you can.', '**Wide dribbles:** 30 seconds, full reach on both sides.', '**Figure eights** around two pucks or cones.', '**Toe drags:** pull the puck in with the toe of the blade, then push it out.', '**Moving:** stickhandle through cones and finish with a shot into a net.'] },
      { h: 'Make it harder', list: ['Use a heavier puck or a ball that bounces.', 'Keep your eyes on a spot on the wall the whole time.', 'Add obstacles you have to pull the puck around.'] }
    ],
    faq: [['How can I get better at stickhandling at home?', 'Ten to fifteen minutes a day with a ball or puck on a smooth surface: quick narrow touches, wide moves, figure eights and toe drags, eyes up.'],
      ['Should I look at the puck?', 'Glance down as little as possible. Practise keeping your eyes up so you can see passes and defenders in games.'],
      ['What stick length is best?', 'Usually around chin height on skates, slightly lower for quick hands. A coach can help you fine-tune it.']],
    drills: ['hockey:stickhandling-warm-up', 'hockey:figure-eight-stickhandling', 'hockey:toe-drag', 'hockey:quick-release'],
    programs: ['hockey-offseason']
  },
  {
    id: 'lacrosse-wall-ball', category: 'Sport skills', title: 'Lacrosse Wall Ball: A Routine for Better Stick Skills',
    short: 'Lacrosse wall ball', desc: 'A lacrosse wall ball routine that builds better stick skills with both hands: the throws to do, how many reps, how to use your weak hand and how to make it harder.',
    lead: 'Wall ball is the single best way to improve your lacrosse stick skills. Twenty minutes a few times a week, with as many reps on your weak hand as your strong one, makes a big difference.',
    sections: [
      { h: 'The routine (100 throws)', steps: ['**Overhand:** 20 with each hand from about 5 metres.', '**Quick stick:** catch and throw in one motion, 20 with each hand.', '**Cross-handed:** catch on one side and throw from the other, 10 each side.', '**Sidearm:** 10 with each hand.', '**Catch and switch:** catch strong hand, switch, throw weak hand, 10 each way.'] },
      { h: 'Good habits', list: ['Hands apart on the stick, top hand near the head.', 'Throw to a target spot on the wall, the size of a stick head.', 'Count drops and try to beat your number next time.', 'Move your feet between throws like in a game.'] },
      { h: 'Make it harder', p: ['Step closer to the wall, throw harder, add a cradle between catch and throw, or do the routine against the clock. The [Lacrosse Wall Ball Challenge](program-lacrosse-wall-ball.html) program builds it up over four weeks.'] }
    ],
    faq: [['How long should I do wall ball?', 'Fifteen to twenty-five minutes, three or four times a week. Short and regular beats long and rare.'],
      ['How do I get better with my weak hand?', 'Do at least as many wall ball reps with it as with your strong hand. It feels slow at first and catches up within weeks.'],
      ['What if I do not have a wall?', 'A rebounder net or a partner works too. Always check the wall is safe to throw at and ask first.']],
    drills: ['lacrosse:wall-ball-routine', 'lacrosse:wall-ball-warm-up', 'lacrosse:quick-stick', 'lacrosse:cradle-and-switch'],
    programs: ['lacrosse-wall-ball']
  },
  {
    id: 'run-your-first-5k', category: 'Sport skills', title: 'How to Run Your First 5K: Pacing and Training Tips',
    short: 'Your first 5K', desc: 'How to train for and run your first 5K: building up with run-walk, easy pace, one faster session a week, race-day pacing, and the mistakes to avoid.',
    lead: 'Almost anyone can run a 5K with a few weeks of steady training. The secrets are mostly easy running, a little faster work once a week, and not starting the race too fast.',
    sections: [
      { h: 'Build up', list: ['**Start with run-walk:** for example 1 minute running, 1 minute walking, building up over the weeks.', '**Mostly easy:** you should be able to talk in full sentences on most runs.', '**Three runs a week** with a rest or easy day between them is plenty.', '**One faster session:** strides, a fartlek or short intervals once a week.'] },
      { h: 'Race day pacing', steps: ['**Warm up:** 5 to 10 minutes of easy jogging and a few strides.', '**First kilometre:** slower than you want. Most beginners start too fast.', '**Middle:** settle into a pace you can hold, breathing hard but controlled.', '**Last kilometre:** speed up if you have something left.'] },
      { h: 'Plan it', p: ['The free [First 5K program](program-first-5k.html) builds you up week by week. Test your mile in week 1 and at the end and log it in [Your tests](dashboard.html#dashTests).'] }
    ],
    faq: [['How long does it take to train for a 5K?', 'Usually six to eight weeks for a complete beginner with three runs a week; less if you already play a running sport.'],
      ['Is it OK to walk during a 5K?', 'Yes. Run-walk is a smart way to finish strong, especially in your first race.'],
      ['What pace should I run?', 'A pace you can hold for the whole distance: start a little slower than you think and speed up at the end.']],
    drills: ['running:running-warm-up', 'running:easy-long-run', 'running:fartlek', 'running:strides'],
    programs: ['first-5k']
  },
  {
    id: 'cricket-batting', category: 'Sport skills', title: 'Cricket Batting Tips: Stance, Footwork and Shots',
    short: 'Cricket batting', desc: 'Cricket batting tips for young players: a balanced stance, a straight backlift, moving your feet forward and back, playing straight, and batting drills you can do with a partner.',
    lead: 'Good batting starts with balance and watching the ball. Get your stance and footwork right and the shots follow.',
    sections: [
      { h: 'Stance and backlift', list: ['**Feet shoulder-width apart,** weight on the balls of your feet, knees soft.', '**Head still and level,** eyes on the bowler’s hand.', '**Backlift toward the slips or straight back,** not toward gully, so the bat comes down straight.'] },
      { h: 'Forward and back', steps: ['**Full ball:** stride forward to the pitch of the ball, head over the front knee, play with a straight bat.', '**Short ball:** step back and across, stay tall, and play down or pull it along the ground.', '**Leave well:** if it is outside off stump and not hitting the stumps, you do not have to play.'] },
      { h: 'Drills', list: ['Shadow batting in front of a mirror to check a straight bat.', 'Hanging ball drives: a ball in a sock hanging at knee height.', 'Partner throw-downs with a tennis ball: full balls to drive, short ones to pull.', 'Count how many you hit along the ground out of 20.'] }
    ],
    faq: [['How can I bat better in cricket?', 'Keep your head still and eyes on the ball, move your feet forward or back early, and play with a straight bat. Throw-downs with a partner are the best practice.'],
      ['How do I stop getting bowled?', 'Watch the ball from the hand, get your front foot close to the line of the ball and keep the bat coming down straight.'],
      ['Can I practise batting alone?', 'Yes: shadow batting, hanging ball drives and hitting a ball off a tee into a net.']],
    drills: ['cricket:shadow-drives', 'cricket:hanging-ball-drives', 'cricket:attack-the-ball', 'cricket:pull-and-hook'],
    programs: ['cricket-skills']
  },
  {
    id: 'rugby-tackling', category: 'Sport skills', title: 'How to Tackle Safely in Rugby',
    short: 'Safe rugby tackling', desc: 'How to tackle safely in rugby: the right body position, head on the correct side, shoulder contact, wrapping the arms, leg drive, and how to practise tackling technique without full contact.',
    lead: 'Safe tackling is good tackling. With the right head position and body height you stop the ball carrier and protect yourself. Learn it slowly before you learn it fast.',
    sections: [
      { h: 'The safe tackle', steps: ['**Get low:** bend at the knees and hips, back flat, chest up.', '**Head to the side:** your cheek goes to the ball carrier’s hip or backside, never in front of their body.', '**Shoulder contact** on the thighs or hips.', '**Wrap and squeeze** with both arms.', '**Drive your legs** in short, powerful steps.'] },
      { h: 'Build it up', list: ['Start on your knees with a partner or a bag, at walking speed.', 'Move to a standing, then a walking, then a jogging tackle on a bag or pad.', 'Only tackle at full speed under a coach’s supervision.'] },
      { h: 'Get stronger for contact', p: ['A strong neck, shoulders and legs protect you in contact. See [strength training for young athletes](guide-strength-training-for-young-athletes.html). If you get a knock to the head, stop playing and get checked by an adult or a doctor.'] }
    ],
    faq: [['How do I tackle without getting hurt?', 'Keep your head up and to the side of the ball carrier, make contact with your shoulder, wrap your arms and drive your legs. Practise slowly first.'],
      ['Where should I aim when tackling?', 'Around the hips and thighs, with your head on the side of their body, not in front.'],
      ['Can I practise tackling alone?', 'You can practise body position, footwork and leg drive alone; contact practice should be supervised.']],
    drills: ['rugby:kneeling-tackle', 'rugby:wall-leg-drive', 'rugby:offload-drill', 'rugby:rugby-warm-up'],
    programs: ['rugby-preseason']
  },
  {
    id: 'tennis-forehand', category: 'Sport skills', title: 'How to Hit a Better Tennis Forehand',
    short: 'Tennis forehand', desc: 'How to hit a better tennis forehand: grip, early unit turn, contact in front, swinging low to high for topspin, a full follow-through, footwork and forehand drills.',
    lead: 'A reliable forehand comes from an early turn, contact out in front and a relaxed low-to-high swing. Power follows when the timing is right.',
    sections: [
      { h: 'Step by step', steps: ['**Grip:** an eastern or semi-western grip for most players.', '**Unit turn:** as soon as you see it is a forehand, turn your shoulders and hips together.', '**Drop the racket head** below the ball.', '**Contact in front** of your front hip, eyes on the contact point.', '**Low to high swing** for topspin, finishing over your opposite shoulder.'] },
      { h: 'Footwork', list: ['Split step as your opponent hits.', 'Small adjustment steps so the ball arrives at a comfortable distance.', 'Recover to the middle after every shot.'] },
      { h: 'Drills', list: ['Shadow forehands in front of a mirror: 3 x 10.', 'Drop-feed forehands to crosscourt targets.', 'Wall rallies: count your best streak.', 'Crosscourt rallies with a partner, aiming past the service line.'] }
    ],
    faq: [['How do I get more topspin on my forehand?', 'Drop the racket head below the ball and swing low to high with a loose wrist, finishing over your shoulder.'],
      ['Why do my forehands go long?', 'Usually late contact or an open racket face. Turn earlier, hit in front and add more low-to-high swing.'],
      ['How can I practise my forehand alone?', 'Shadow swings, wall rallies and drop-feeds to targets all work without a partner.']],
    drills: ['tennis:shadow-groundstrokes', 'tennis:drop-feed-crosscourt', 'tennis:wall-rally', 'tennis:split-step-recover'],
    programs: ['tennis-footwork']
  },
  {
    id: 'softball-pitching', category: 'Sport skills', title: 'Softball Pitching for Beginners: Windmill Basics',
    short: 'Softball pitching', desc: 'Windmill softball pitching for beginners: grip, stance, the arm circle, the stride, brushing the hip, follow-through, the K drill and how to build accuracy safely.',
    lead: 'Windmill pitching is a whole-body motion: a strong stride, a smooth arm circle and a brush past the hip. Learn it in pieces, then put it together.',
    sections: [
      { h: 'The motion', steps: ['**Grip** across the seams with your fingertips, not your palm.', '**Stance:** feet on the rubber, weight on your back foot, shoulders square to the target.', '**Stride** straight at the target with a powerful push from the back leg.', '**Arm circle:** a full, relaxed circle close to your head.', '**Brush and release:** your forearm brushes your hip as you snap the wrist and release.', '**Finish** facing the target, ready to field.'] },
      { h: 'Learn it in pieces', list: ['**Wrist snaps:** 10 to 15 throws to a partner from close range.', '**K drill:** start with the arm at the top of the circle, then release.', '**Walk-throughs** of the full motion, then full pitches at half speed.'] },
      { h: 'Accuracy and safety', p: ['Pitch to a target in four zones and count strikes out of 20. Build up the number of pitches over weeks, warm up your shoulder first and stop if anything hurts.'] }
    ],
    faq: [['How do I pitch faster in softball?', 'A longer, stronger stride, a fast relaxed arm circle and a sharp wrist snap at the hip. Speed comes from the legs and timing, not just the arm.'],
      ['How do I throw more strikes?', 'Stride straight at the target, keep your circle in line, and practise pitching to zones with a count.'],
      ['How many pitches should I throw in practice?', 'Build up gradually and keep pitch counts sensible for your age. More is not better if your arm is tired.']],
    drills: ['softball:windmill-pitching', 'softball:throwing-warm-up', 'softball:softball-warm-up'],
    programs: ['softball-preseason']
  },
  {
    id: 'fielding-ground-balls', category: 'Sport skills', title: 'How to Field Ground Balls (Baseball and Softball)',
    short: 'Fielding ground balls', desc: 'How to field ground balls in baseball and softball: ready position, moving through the ball, glove out front, funneling, footwork to throw and fielding drills.',
    lead: 'Good infielders are not just quick, they are under control. Get low early, field the ball out in front and move through it into your throw.',
    sections: [
      { h: 'The basics', steps: ['**Ready position:** feet wider than your shoulders, weight on the balls of your feet, glove out.', '**Move to the ball:** take a good angle, come in, do not wait for it.', '**Field out front:** glove down early, between and in front of your feet, hands soft.', '**Funnel:** bring the ball into your belly with both hands.', '**Footwork:** right-left (for right-handers) toward the target and throw.'] },
      { h: 'Drills', list: ['Wall ball fielding: throw against a wall and field the rebound.', 'Short hops: a partner throws short hops; read them and pick them clean.', 'Quick transfers: catch and get the ball to your throwing hand fast.', 'Forehand and backhand picks to each side.'] },
      { h: 'Common mistakes', list: ['Standing straight up: bend your knees, not your back.', 'Glove too late: show it early.', 'Taking your eyes off the ball before it is in the glove.'] }
    ],
    faq: [['How do I stop missing ground balls?', 'Get your glove down early, field the ball in front of you and watch it all the way into the glove.'],
      ['Can I practise fielding alone?', 'Yes: wall ball fielding is one of the best drills and needs only a ball, a glove and a wall.'],
      ['Should I field with one hand or two?', 'Two hands on routine balls; backhands and balls on the run often need one.']],
    drills: ['baseball:wall-ball-fielding', 'baseball:short-hops', 'softball:ground-ball-fielding', 'softball:quick-transfer-throws', 'baseball:double-play-turns'],
    programs: ['softball-preseason']
  },
  {
    id: 'catch-a-football', category: 'Sport skills', title: 'How to Catch a Football: Hands, Eyes and Routes',
    short: 'Catching a football', desc: 'How to catch a football like a receiver: hand position (diamond and basket), watching the ball in, catching away from the body, tucking it, and catching drills you can do with a partner.',
    lead: 'Good receivers catch with their hands, not their body. Watch the ball all the way in, make a target with your hands and tuck it away before you run.',
    sections: [
      { h: 'Hand position', list: ['**Above the chest:** thumbs together, fingers spread in a diamond.', '**Below the waist:** pinkies together, like a basket.', '**Over the shoulder:** pinkies together, hands relaxed, look the ball in.'] },
      { h: 'Catch, then run', steps: ['**Eyes on the ball** until it is in your hands (see the tip).', '**Catch away from the body** with soft hands that give a little.', '**Tuck it** high and tight before you turn upfield.'] },
      { h: 'Drills', list: ['Hands drill: quick throws from 5 metres, diamond and basket catches.', 'Route tree: run each route and catch at the break.', 'One-hand catches and tennis-ball catches for hand-eye skills.', 'Count drops out of 20 and beat it next time.'] }
    ],
    faq: [['How do I stop dropping passes?', 'Watch the ball all the way into your hands, catch it away from your body and tuck it before you run. Lots of short, quick catches build it.'],
      ['Should I catch with my body?', 'No, use your hands. The body trap is less reliable and slows you down after the catch.'],
      ['How can I practise catching alone?', 'Throw a ball against a wall at different heights, or toss it up and catch it at the highest point.']],
    drills: ['football:hands-drill', 'football:route-tree', 'football:ball-security', 'football:football-warm-up'],
    programs: ['football-combine']
  },
  {
    id: 'volleyball-setting', category: 'Sport skills', title: 'How to Set a Volleyball: Hands, Feet and Accuracy',
    short: 'Volleyball setting', desc: 'How to set a volleyball: getting under the ball, the hand shape, using your legs, squaring to the target, back sets, and setting drills to practise alone or with a partner.',
    lead: 'A good set comes from your feet first: get under the ball early, face your target and push the ball up with your whole body, not just your arms.',
    sections: [
      { h: 'Technique', steps: ['**Get there early** and stop, so the ball comes down above your forehead.', '**Hand shape:** hands like a triangle above your forehead, thumbs and index fingers making a window.', '**Contact with the finger pads,** not the palms, wrists bent back.', '**Extend legs and arms together** toward the target.', '**Square to the target:** shoulders facing where the ball should go.'] },
      { h: 'Drills', list: ['Wall setting: 1 minute without a miss.', 'Self-set to a target: set yourself, then set to a hoop or box.', 'Partner sets: front sets and back sets on the call.'] },
      { h: 'Common mistakes', list: ['Letting the ball drop too low: get under it early.', 'Slapping or double contact: soft, quick hands with the finger pads.', 'Arms only: use your legs for height and distance.'] }
    ],
    faq: [['How do I set a volleyball higher?', 'Use your legs as well as your arms, and contact the ball above your forehead with bent wrists.'],
      ['Why do I get called for double contact?', 'Your hands are contacting the ball at different times. Form the triangle early and contact it with both hands at once.'],
      ['Can I practise setting alone?', 'Yes: wall sets and self-sets are the best solo drills.']],
    drills: ['volleyball:wall-setting', 'volleyball:self-set-target', 'volleyball:pepper-warm-up'],
    programs: ['volleyball-skills']
  },
  {
    id: 'golf-driver', category: 'Sport skills', title: 'How to Hit Your Driver Straighter',
    short: 'Golf driver', desc: 'How to hit a golf driver straighter: tee height, ball position, a wider stance, a smooth tempo, a full turn, swinging up on the ball, and range drills to cure the slice.',
    lead: 'Most wild drives come from swinging too hard and too steep. A good setup, a full turn and a smooth tempo send the ball straighter, and often further.',
    sections: [
      { h: 'Setup', list: ['**Tee height:** about half the ball above the top of the driver face.', '**Ball position:** inside your front heel.', '**Wider stance** than for irons, a little weight on your back foot.', '**Aim:** pick a target and line your feet and shoulders up parallel to it.'] },
      { h: 'The swing', steps: ['**Start smooth:** the first move is slow; speed comes at the bottom.', '**Full shoulder turn** with your back to the target.', '**Swing up** on the ball (a slight upward strike).', '**Hold your finish** in balance for three seconds.'] },
      { h: 'Fix the slice', p: ['A slice usually comes from an open club face or an out-to-in path. Practise with an alignment stick to swing from inside, check your grip is not too weak, and use the [tempo and balance swings](drill-golf-tempo-swings.html) drill.'] }
    ],
    faq: [['How can I stop slicing my driver?', 'Check your grip and aim, swing from the inside with a full turn, and slow your tempo. An alignment stick drill helps your path.'],
      ['How hard should I swing?', 'About 80 percent. Center contact matters more than effort for distance.'],
      ['How high should I tee the ball?', 'About half the ball above the top edge of the driver face.']],
    drills: ['golf:tempo-swings', 'golf:alignment-stick-path', 'golf:pause-at-top', 'golf:range-warm-up'],
    programs: ['golf-short-game']
  },
  {
    id: 'soccer-dribbling', category: 'Sport skills', title: 'How to Dribble Better in Soccer',
    short: 'Soccer dribbling', desc: 'How to dribble better in soccer: close control with both feet, using all surfaces, changes of pace and direction, simple 1v1 moves and dribbling drills to practise every day.',
    lead: 'Great dribblers keep the ball close, use every part of both feet and change speed at the right moment. Lots of touches on the ball, every day, is how you get there.',
    sections: [
      { h: 'The basics', list: ['**Small touches** so the ball stays within a step of you.', '**All surfaces:** inside, outside, sole and laces, with both feet.', '**Head up** between touches to see space and defenders.', '**Change of pace:** slow to draw the defender in, then explode past.'] },
      { h: 'Simple moves that work', steps: ['**Step-over:** fake one way, take it the other with the outside of the foot.', '**Scissors:** swing your foot around the ball, then go the other way.', '**Drag-back:** pull the ball back with the sole and turn away.', '**Cut:** a sharp inside or outside cut to change direction.'] },
      { h: 'Daily drills', list: ['Cone dribble with both feet: 3 laps, each foot only, then both.', 'Toe taps and sole rolls: 30 seconds each.', '1v1 moves against a cone, then a partner.', 'Juggling for feel.'] }
    ],
    faq: [['How can I dribble better fast?', 'Ten to fifteen minutes of touches every day with both feet: cone dribbles, sole rolls and moves. Use your weaker foot as much as your strong one.'],
      ['How do I beat a defender?', 'Change of pace and direction. Slow down to make them commit, then accelerate with a simple move.'],
      ['Should I look at the ball?', 'Glance at it, but practise keeping your head up between touches.']],
    drills: ['soccer:cone-dribble-both-feet', 'soccer:one-v-one-moves', 'soccer:juggling-ladder', 'soccer:ball-warm-up'],
    programs: ['soccer-ball-mastery', 'soccer-preseason']
  },
  {
    id: 'basketball-defense', category: 'Sport skills', title: 'How to Play Better Defense in Basketball',
    short: 'Basketball defense', desc: 'How to play better basketball defense: defensive stance, slides, closeouts, staying in front without fouling, help defense and communication, with defensive drills.',
    lead: 'Defense is effort plus footwork. A low stance, quick slides and good closeouts keep your player in front of you without fouling.',
    sections: [
      { h: 'Stance and slides', list: ['**Low and wide:** feet wider than shoulders, knees bent, back straight, hands active.', '**Slide, do not cross:** push off the trailing foot and keep your feet apart.', '**Stay a step off** so you can react to the drive.'] },
      { h: 'Closeouts', steps: ['**Sprint** two-thirds of the way to the shooter.', '**Chop your feet** with short steps as you arrive.', '**High hand** to contest the shot, balanced so you can slide if they drive.'] },
      { h: 'Team defense', list: ['**Talk:** call screens, "ball", "help".', '**See ball and man:** off the ball, point to both.', '**Box out** on every shot.'] }
    ],
    faq: [['How can I get better at defense?', 'Work on your stance and slides every day, practise closeouts, and talk to your teammates. Effort is the biggest part.'],
      ['How do I stop fouling?', 'Move your feet instead of reaching, keep your hands up and slide to stay in front.'],
      ['How do I guard someone faster than me?', 'Give a little more space, take away their strong hand, and get help from teammates.']],
    drills: ['basketball:slide-to-closeout', 'basketball:lane-agility-sprints', 'general:lateral-shuffles', 'basketball:rebound-and-outlet'],
    programs: ['basketball-offseason']
  },
  {
    id: 'swimming-dryland', category: 'Sport skills', title: 'Dryland Training for Swimmers',
    short: 'Swimming dryland', desc: 'Dryland training for swimmers: core, shoulder health, legs for starts and turns, mobility, and a simple 20-minute dryland routine to do two or three times a week.',
    lead: 'Dryland work makes swimmers stronger in the water and keeps shoulders healthy. Twenty minutes a few times a week is enough.',
    sections: [
      { h: 'What to train', list: ['**Core:** a stable body line for less drag (planks, hollow holds, dead bugs).', '**Shoulders:** band pull-aparts and external rotations to keep them healthy.', '**Legs:** squats and jumps for starts and push-offs.', '**Mobility:** thoracic rotation, shoulder and ankle mobility for a better streamline.'] },
      { h: 'A 20-minute routine', steps: ['**Warm-up:** arm circles, leg swings, 5 minutes.', '**Core circuit:** plank 30 s, hollow hold 20 s, dead bug 10 per side; 2 rounds.', '**Shoulders:** band pull-aparts and external rotations, 2 x 15.', '**Legs:** squat jumps 3 x 6, streamline jumps 3 x 5.', '**Stretch:** chest, lats and hips.'] },
      { h: 'When', p: ['Two or three times a week, before or on a different day from hard pool sessions. Keep it light in race weeks.'] }
    ],
    faq: [['Does dryland training help swimming?', 'Yes. A stronger core and legs and healthy shoulders help you hold a better body line and push off harder.'],
      ['How often should swimmers do dryland?', 'Two or three short sessions a week.'],
      ['Do I need equipment?', 'No. A resistance band helps for shoulders, but everything else uses body weight.']],
    drills: ['swimming:swim-dryland-core', 'swimming:dryland-activation', 'general:core-stability', 'general:mobility-flow-warm-up'],
    programs: ['swim-technique-and-speed']
  },
  {
    id: 'cricket-bowling', category: 'Sport skills', title: 'Cricket Bowling Tips: Run-up, Action and Accuracy',
    short: 'Cricket bowling', desc: 'Cricket bowling tips for young players: a rhythmic run-up, a safe side-on or front-on action, front arm and follow-through, bowling to a target, and how to look after your back.',
    lead: 'Accurate bowling comes from a repeatable run-up and action. Speed follows rhythm, not effort. Keep your action safe and your workload sensible.',
    sections: [
      { h: 'Run-up and action', steps: ['**Same run-up every time:** count your steps and mark your start.', '**Gather:** a balanced jump into your delivery stride.', '**Front arm pulls down** toward your hip as the bowling arm comes over.', '**Follow through** toward the target.'] },
      { h: 'A safe action', p: ['Keep your hips and shoulders lined up (both side-on or both front-on). A mixed action twists the lower back and is a common cause of injuries in young fast bowlers. Ask a coach to check your action.'] },
      { h: 'Accuracy and workload', list: ['Bowl at a target on a good length; count hits out of 18 balls.', 'Practise yorkers and slower balls once your stock ball is consistent.', 'Keep workloads sensible for your age and build up gradually before the season.'] }
    ],
    faq: [['How do I bowl more accurately?', 'A consistent run-up, a balanced gather and bowling at a target. Count your hits so you know you are improving.'],
      ['How can I bowl faster?', 'Rhythm and a strong, aligned action. A smooth run-up that builds speed helps more than trying to bowl hard.'],
      ['How many balls should I bowl in practice?', 'Build up gradually and follow your coach or club guidelines for your age.']],
    drills: ['cricket:run-up-rhythm', 'cricket:target-bowling', 'cricket:yorker-target', 'cricket:cricket-warm-up'],
    programs: ['cricket-skills']
  },
  {
    id: 'pickleball-third-shot-drop', category: 'Sport skills', title: 'The Pickleball Third-Shot Drop: How to Hit It',
    short: 'Third-shot drop', desc: 'How to hit the pickleball third-shot drop: why it matters, the low-to-high lifting stroke, where to aim, moving forward after it, and drills to make it consistent.',
    lead: 'The third-shot drop lets the serving team get to the kitchen line. It is a soft, arcing shot that lands in the opponents’ kitchen so they cannot attack it.',
    sections: [
      { h: 'The stroke', steps: ['**Ready early:** paddle out in front, knees bent.', '**Lift, do not hit:** a smooth low-to-high swing from the shoulder, wrist firm.', '**Peak on your side** of the net, so the ball drops as it crosses.', '**Aim for the kitchen,** ideally toward the middle or the backhand of the player in front of you.'] },
      { h: 'After the drop', p: ['Move forward a few steps as your opponents hit; split step when they make contact. If the drop is good, keep moving to the kitchen line. If it sits up, stop and get ready to reset.'] },
      { h: 'Practice', list: ['Drops from mid-court first, then move back to the baseline.', '20 drops in a row, count the ones landing in the kitchen.', 'Partner volleys anything that sits up, so you feel game pressure.'] }
    ],
    faq: [['Why is the third-shot drop important?', 'It gives the serving team time to move from the baseline to the kitchen line, where most points are won.'],
      ['Why do my drops go into the net?', 'Not enough lift. Swing low to high and let the ball peak before the net.'],
      ['When should I drive instead of drop?', 'When the return is short or high, a drive can be better. Most of the time, the drop is the safer choice.']],
    drills: ['pickleball:third-shot-drop', 'pickleball:reset-drill', 'pickleball:dink-rally-warm-up', 'pickleball:wall-dinks'],
    programs: ['pickleball-fundamentals']
  },
  {
    id: 'badminton-smash', category: 'Sport skills', title: 'How to Smash in Badminton',
    short: 'Badminton smash', desc: 'How to hit a badminton smash: getting behind the shuttle, the side-on position, a high contact point, forearm rotation, aiming steep and recovering after the smash.',
    lead: 'A good smash is steep, not just fast. Get behind the shuttle early, hit it at the highest point in front of you and recover straight away.',
    sections: [
      { h: 'Technique', steps: ['**Get behind the shuttle** early with quick footwork.', '**Side-on:** non-racket arm pointing up at the shuttle.', '**High contact** slightly in front of your head.', '**Forearm rotation and wrist snap** at contact, hitting down.', '**Recover** to the middle at once; a good smash often comes back fast.'] },
      { h: 'Where to aim', list: ['Down the sidelines or at the opponent’s hip on the racket side.', 'Steep and into the floor rather than long and flat.', 'Mix smashes with drops so your opponent cannot guess.'] },
      { h: 'Practice', list: ['Shadow overhead swings with a scissor jump.', 'Smash and recover from a partner’s lifts: 3 x 8.', 'Multi-shuttle feeding to work on getting behind the shuttle.'] }
    ],
    faq: [['How do I smash harder?', 'Get behind the shuttle, rotate your body and forearm, and snap the wrist at a high contact point. Timing beats muscle.'],
      ['Should I jump when I smash?', 'A jump smash adds angle, but master the standing smash and footwork first.'],
      ['Why does my smash go out?', 'Contact is too far behind your head. Get further behind the shuttle so you hit it in front.']],
    drills: ['badminton:smash-practice', 'badminton:shadow-overhead', 'badminton:multi-shuttle', 'badminton:clear-rally'],
    programs: ['badminton-footwork-and-shots']
  },
  {
    id: 'hockey-skating-stride', category: 'Sport skills', title: 'How to Skate Faster in Hockey',
    short: 'Hockey skating stride', desc: 'How to skate faster in hockey: knee bend, full leg extension, returning the foot under the body, crossovers, first-step quickness, and off-ice drills for skating power.',
    lead: 'Fast skaters are low, push fully to the side and bring the foot back quickly under the body. Off-ice strength makes every stride more powerful.',
    sections: [
      { h: 'The stride', steps: ['**Knee bend:** knees over toes, chest up.', '**Push to the side,** not back, until the leg is fully extended.', '**Recover the foot** back under your body and repeat with the other leg.', '**Arms** swing forward and back, not across the body.'] },
      { h: 'Starts and crossovers', list: ['**First steps:** short, quick, on the inside edges, like running.', '**Crossovers:** push with the outside leg and the inside leg crossing under.', '**Practise both directions** equally.'] },
      { h: 'Off-ice power', p: ['Lateral bounds, skater jumps, split squats and sock-slide strides build the same muscles as the stride. Two or three short sessions a week in the off-season make a big difference.'] }
    ],
    faq: [['How do I skate faster?', 'Bend your knees more, push fully to the side and recover your foot quickly. Build leg power off the ice with jumps and single-leg strength.'],
      ['How can I train skating off the ice?', 'Skater jumps, lateral bounds, sock-slide strides on a smooth floor and split squats.'],
      ['Why do I get tired so fast skating?', 'Often poor knee bend and short strides. Better technique saves energy; conditioning in shifts helps too.']],
    drills: ['hockey:skater-jumps', 'hockey:sock-slide-strides', 'hockey:crossover-steps', 'hockey:off-ice-agility'],
    programs: ['hockey-offseason']
  },
  {
    id: 'rugby-passing', category: 'Sport skills', title: 'How to Pass a Rugby Ball: Pop and Spin Passes',
    short: 'Rugby passing', desc: 'How to pass a rugby ball: hands up as a target, the pop pass, the spin pass, passing off both hands, passing in front of the receiver, and passing drills.',
    lead: 'Good passing keeps the ball moving faster than defenders can. Show your hands as a target, pass in front of your teammate and practise off both hands.',
    sections: [
      { h: 'Catching and the target', list: ['**Hands up** toward the passer, fingers spread.', '**Catch early** with your hands, not your chest.', '**Square up** the shoulders to the defender before passing.'] },
      { h: 'Two passes', steps: ['**Pop pass:** short, soft, floated into the space in front of a close teammate.', '**Spin pass:** longer and faster; the top hand guides, the bottom hand spins the ball off the fingers.', '**Follow through** with the hands pointing at the target.'] },
      { h: 'Practice', list: ['Wall spin passes off both hands: 3 x 20 each side.', 'Hands-up catch and pass in a line, at walking then running speed.', 'Pass under pressure with a defender closing.'] }
    ],
    faq: [['How do I pass a rugby ball further?', 'Use a spin pass with the bottom hand generating the spin, and transfer weight through your hips.'],
      ['How do I pass off my weaker side?', 'Lots of wall passes on that side until it feels the same as your strong side.'],
      ['Where should I pass the ball?', 'In front of your teammate at chest height, so they run onto it.']],
    drills: ['rugby:wall-spin-pass', 'rugby:hands-up-catch-pass', 'rugby:rugby-handling-warm-up', 'rugby:offload-drill'],
    programs: ['rugby-preseason']
  },
  {
    id: 'lacrosse-dodging', category: 'Sport skills', title: 'How to Dodge in Lacrosse: Split, Roll and Face Dodges',
    short: 'Lacrosse dodging', desc: 'How to dodge in lacrosse: protecting your stick, changing hands, the split dodge, roll dodge and face dodge, reading the defender, and dodging drills.',
    lead: 'A dodge is a change of direction that gets you past a defender while protecting your stick. Sell the fake, change hands cleanly and explode away.',
    sections: [
      { h: 'Three dodges', steps: ['**Split dodge:** run one way, plant, switch hands in front of your face and burst the other way.', '**Roll dodge:** when the defender pushes into you, plant, roll back around them keeping the stick close.', '**Face dodge:** fake a pass or shot, bring the stick across your face to the other shoulder and go.'] },
      { h: 'Keys to every dodge', list: ['**Protect the stick:** keep it close to your body, away from the defender.', '**Change of pace:** slow down before the dodge, then accelerate hard.', '**Head up** after the dodge to pass or shoot.'] },
      { h: 'Practice', list: ['Cradle and switch through cones, both hands.', 'Split dodge 8 each way into a shot.', 'Live 1v1 with a partner at half speed first.'] }
    ],
    faq: [['What is the easiest lacrosse dodge to learn?', 'The split dodge. It needs a clean hand switch, so practise cradling with both hands first.'],
      ['How do I keep the ball when dodging?', 'Keep the stick close and protected, and switch hands in front of your face, not out to the side.'],
      ['How do I beat a faster defender?', 'Change of pace: slow them down, then a quick dodge and burst.']],
    drills: ['lacrosse:split-dodge', 'lacrosse:cradle-and-switch', 'lacrosse:shoot-on-the-run', 'lacrosse:lacrosse-warm-up'],
    programs: ['lacrosse-wall-ball']
  },
  {
    id: 'breathing-while-running', category: 'Sport skills', title: 'How to Breathe When Running',
    short: 'Breathing when running', desc: 'How to breathe when running: breathing through your nose and mouth, finding a rhythm, slowing down to catch your breath, avoiding side stitches, and simple drills.',
    lead: 'Feeling out of breath usually means running too fast, not breathing wrong. Run at a pace where you can talk, breathe deeply from your belly and let a rhythm settle in.',
    sections: [
      { h: 'The basics', list: ['**Nose and mouth:** breathe through both for enough air on harder runs.', '**Belly breathing:** let your stomach expand, not just your chest.', '**Rhythm:** many runners breathe in for two or three steps and out for two or three.', '**Relax** your face and shoulders.'] },
      { h: 'Out of breath?', steps: ['Slow down until you can say a short sentence.', 'Take a few long, slow breaths out.', 'Build back up gradually.'] },
      { h: 'Side stitches', p: ['Slow down, breathe out fully, press gently on the sore spot and keep moving. Avoid big meals in the two hours before running.'] }
    ],
    faq: [['Should I breathe through my nose or mouth when running?', 'Both. On easy runs nose breathing alone may be enough; on harder runs use your mouth as well.'],
      ['Why do I get out of breath so fast?', 'Usually you are running faster than your fitness allows. Slow down; your easy pace will get faster over the weeks.'],
      ['How do I stop getting a stitch?', 'Start slower, breathe deeply and fully out, and do not eat a big meal shortly before running.']],
    drills: ['running:running-warm-up', 'running:easy-long-run', 'running:cadence-drill', 'running:fartlek'],
    programs: ['first-5k']
  },
  {
    id: 'tennis-volley', category: 'Sport skills', title: 'How to Volley in Tennis',
    short: 'Tennis volley', desc: 'How to hit a tennis volley: continental grip, ready position at the net, short punch, stepping forward, low and high volleys, and volley drills.',
    lead: 'Volleys are short and simple: no big swing, just a firm punch in front of you while stepping forward. Get to the net and finish points.',
    sections: [
      { h: 'Technique', steps: ['**Continental grip** for both forehand and backhand volleys.', '**Ready position:** racket up in front, knees bent, split step as the opponent hits.', '**Short punch,** racket head above the wrist, contact in front.', '**Step forward** with the opposite foot as you hit.'] },
      { h: 'Low and high volleys', list: ['**Low:** bend your knees, open the racket face a little and play it deep.', '**High:** punch down into the court or angle it away.', '**At your body:** backhand volley in front of your chest.'] },
      { h: 'Practice', list: ['Wall volleys: quick reactions, 3 x 30 seconds.', 'Volley ladder: move closer to the net with each volley.', 'Partner feeds to both sides, then from the baseline at match pace.'] }
    ],
    faq: [['Why do my volleys go into the net?', 'Your racket head drops or you swing. Keep the head up and punch through the ball with a slightly open face.'],
      ['Which grip should I use?', 'The continental grip, so you do not need to change grips at the net.'],
      ['How can I practise volleys alone?', 'Wall volleys are excellent: stand close to a wall and keep the ball going.']],
    drills: ['tennis:volley-ladder', 'tennis:wall-volley-reaction', 'tennis:split-step-recover'],
    programs: ['tennis-footwork']
  }
];
