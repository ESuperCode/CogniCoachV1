// 3D scenes on every page (scripts/viz3d.js draws them, styles/viz3d.css styles them).
// Run from tools/build-drills.mjs after every page exists: each page gets a section
// "In 3D" (between <!-- V3D:START --> and <!-- V3D:END -->, just before </main>) with three scenes
// made from that page's own data (drill, sport, program, guide) or, on the app pages, from the
// athlete's training on their device (data-src, filled in by scripts/viz3d.js).
import fs from 'node:fs';
import path from 'node:path';

const CATS = ['Training', 'Game day', 'At home', 'Rest and recovery', 'Nutrition'];
const PLATE = { title: "The athlete's plate", sub: 'How to fill a plate around training.', slices: [
  { label: 'Vegetables and fruit', value: 50, note: 'half the plate' }, { label: 'Carbohydrates', value: 25, note: 'rice, pasta, bread, potatoes' }, { label: 'Protein', value: 25, note: 'chicken, fish, eggs, beans, tofu' }] };
const SLEEP = { title: 'Sleep you need', sub: 'Hours a night, by age (sleep experts’ guidance).', unit: 'hours', bars: [
  { label: 'Ages 6 to 12', short: '6-12', value: 10.5, note: '9 to 12 hours' }, { label: 'Ages 13 to 18', short: '13-18', value: 9, note: '8 to 10 hours' }, { label: 'Adults', short: '18+', value: 8, note: '7 to 9 hours' }], max: 12 };

function json(o) { return JSON.stringify(o).replace(/</g, '\\u003c'); }
function slot(type, spec, src) { return `<div class="v3d-slot" data-v3d="${type}"${src ? ` data-src="${src}"` : ''}><script type="application/json">${json(spec || {})}</script></div>`; }
function section(slots, intro) {
  return `<!-- V3D:START -->
        <section class="card sport-block v3d-sec" aria-labelledby="v3dTitle">
            <h2 id="v3dTitle">In 3D</h2>
            <p class="v3d-intro">${intro || 'Drag a scene sideways to turn it. The same information is written under it.'}</p>
            <div class="v3d-grid">${slots.join('')}</div>
        </section>
        <!-- V3D:END -->`;
}
function musclesOf(drills) {
  const m = {};
  for (const d of drills) (d.muscles || []).forEach((x, i) => { m[x] = (m[x] || 0) + Math.max(1, 3 - i * 0.5); });
  for (const k of Object.keys(m)) m[k] = Math.round(m[k] * 10) / 10;
  return m;
}

export function addViz3d({ site, lib, SPORTS, programs, guides, programFile, guideFile, drillFile, V }) {
  const bySport = Object.entries(SPORTS).filter(([s]) => s !== 'general');
  const allDrills = Object.entries(lib).flatMap(([sport, ds]) => ds.map((d) => ({ sport, d })));
  const findDrill = (ref) => { const [s, id] = ref.split(':'); return (lib[s] || []).find((d) => d.id === id); };
  const libraryBars = { title: 'Drills in the free library', sub: `${allDrills.length} drills. Tap a sport to open it.`, unit: 'drills', bars: bySport.map(([s, m]) => ({ label: m.name, short: m.name.slice(0, 4), value: lib[s].length, href: m.page })).concat([{ label: 'Any sport', short: 'Any', value: lib.general.length, href: 'programs.html' }]) };
  const phases = { title: 'Warm-up, main work, cool-down', sub: 'How the library’s drills split across a session.', slices: ['warmup', 'main', 'cooldown'].map((p) => ({ label: p === 'warmup' ? 'Warm-ups' : p === 'main' ? 'Main work' : 'Cool-downs', value: allDrills.filter((x) => (x.d.phase || 'main') === p).length, note: allDrills.filter((x) => (x.d.phase || 'main') === p).length + ' drills' })) };
  const progBars = { title: 'Programs by length', sub: 'Weeks in each free program. Tap one to open it.', unit: 'weeks', bars: programs.map((p) => ({ label: p.name.replace(/ Program$/, ''), short: p.name.split(' ')[0], value: p.phases.reduce((a, ph) => a + ph.weeks, 0), href: programFile(p) })) };
  const presets = { title: 'Timer presets', sub: 'Total minutes for each. Tap one to load it.', unit: 'min', bars: [['Tabata 20/10', 20, 10, 8], ['HIIT 30/30', 30, 30, 10], ['HIIT 40/20', 40, 20, 8], ['EMOM 10', 60, 0, 10], ['Sprints 15/45', 15, 45, 8]].map(([l, w, r, n]) => ({ label: l, short: l.split(' ')[0], value: Math.round((10 + n * w + (n - 1) * r) / 6) / 10, href: `timer.html?work=${w}&rest=${r}&rounds=${n}` })) };
  const gameDay = { title: 'Game day, step by step', sub: 'A simple routine for match day.', steps: [
    { text: 'The night before: a normal dinner with carbohydrates, and a full night of sleep.' }, { text: '3 to 4 hours before: a proper meal you know sits well.' },
    { text: '1 hour before: water, a small snack if you are hungry, pack your gear.' }, { text: '20 minutes before: warm up, from easy jogging to quick game-speed moves.' },
    { text: 'Play: drink at every break, focus on the next play, not the last one.' }, { text: 'After: water, a snack with protein and carbohydrates, an easy cool-down.' }] };
  const intervalSteps = { title: 'How an interval set runs', sub: 'The same timer runs inside your workouts.', steps: [
    { text: 'A 10-second count-in so you can get ready.' }, { text: 'Work: go hard until the beep.' }, { text: 'Rest: breathe and get set until the beep.' },
    { text: 'Repeat for every round; 3, 2, 1 beeps before each switch.' }, { text: 'Done: walk it off and drink some water.' }] };

  const levelVal = (l) => (/begin/i.test(l) ? 0.2 : /adv/i.test(l) ? 0.9 : /all/i.test(l) ? 0.5 : 0.6);
  const ballTags = (ds) => [...new Set(ds.filter((d) => !/warm|cool/i.test(d.phase || '') && !/warm|cool/i.test(d.focus)).map((d) => d.focus))].slice(0, 6);
  const words = (g) => [g.lead, ...g.sections.flatMap((x) => [x.h, x.p || '', ...(x.list || [])])].join(' ').split(/\s+/).length;
  const GLASS = { title: 'Water for training', sub: 'About how much to drink on a training day.', value: 2.5, max: 3, valueText: '2 to 3 litres', marks: [{ at: 0.5, label: '2 h before: 500 ml' }, { at: 1.5, label: 'during: sips' }], caption: 'Most young athletes need about 2 to 3 litres a day, more in heat or long sessions. Pale yellow pee means you are drinking enough.' };
  const SLEEP_CLOCK = { title: 'Sleep a night', sub: 'Teenage athletes: 8 to 10 hours.', value: 9, max: 12, unit: 'hours', valueText: '8 to 10 h', caption: 'Sleep is when your body rebuilds: ages 6 to 12 need 9 to 12 hours, 13 to 18 need 8 to 10, adults 7 to 9.' };
  const RECOVERY = { title: 'The recovery pyramid', sub: 'The base matters most.', layers: [{ label: 'Sleep', note: '8 to 10 hours, every night' }, { label: 'Food and water', note: 'a real meal and a drink after training' }, { label: 'Easy days', note: 'light movement between hard sessions' }, { label: 'Mobility', note: 'stretching and foam rolling' }, { label: 'Extras', note: 'ice baths, massage: only on top of the rest' }], mark: 0 };
  const lvlCount = (l) => programs.filter((p) => (p.level || 'All levels').toLowerCase() === l.toLowerCase()).length;
  // widest layer at the bottom: plans for everyone, then beginner, intermediate, advanced (levels with no program are left out)
  const LEVELS = { title: 'Programs by level', sub: 'Most plans work for every level.', layers: ['All levels', 'Beginner', 'Intermediate', 'Advanced'].filter((l) => lvlCount(l)).map((l) => ({ label: l, note: lvlCount(l) + ' program' + (lvlCount(l) === 1 ? '' : 's') })), mark: 0 };
  const libBubbles = { title: 'The free drill library', sub: `${allDrills.length} drills. Bigger bubble: more drills.`, unit: 'drills', items: bySport.map(([s, m]) => ({ label: m.name, short: m.name, value: lib[s].length, href: m.page })).concat([{ label: 'Any sport', short: 'Any sport', value: lib.general.length, href: 'programs.html' }]).sort((a, b) => b.value - a.value) };
  const libPodium = { title: 'Biggest drill sets', sub: 'The sports with the most free drills.', unit: 'drills', items: bySport.map(([s, m]) => ({ label: m.name, value: lib[s].length })) };
  const progBubbles = { title: 'Programs by length', sub: 'Bigger bubble: more weeks. Each opens from the list.', unit: 'weeks', items: programs.map((p) => ({ label: p.name, short: p.name.replace(/ Program$| Challenge$/, ''), value: p.phases.reduce((a, ph) => a + ph.weeks, 0), href: programFile(p) })) };
  const presetBubbles = { title: 'Timer presets', sub: 'Bigger bubble: a longer set. Pick one from the list.', unit: 'min', items: presets.bars.map((b) => ({ label: b.label, short: b.short, value: b.value, href: b.href })) };
const avgMin = Math.round(allDrills.reduce((a, x) => a + x.d.min, 0) / allDrills.length);
  const libClock = { title: 'A typical drill', sub: 'The average drill in the library.', value: avgMin, max: 60, unit: 'min', valueText: avgMin + ' min', caption: `The average free drill takes about ${avgMin} minutes, from ${Math.min(...allDrills.map((x) => x.d.min))} to ${Math.max(...allDrills.map((x) => x.d.min))}.` };
  const appBall = { title: 'What CogniCoach does', sport: 'general', tags: ['Workouts', 'Programs', 'Guides', 'Interval timer', 'Game day', 'Arena'], caption: 'Everything here is free.' };

  const PAGES = {
    'index.html': () => [slot('ribbon', { title: 'Your week, planned', days: 7, hideEmpty: true }, 'week-plan'), slot('ball', { title: 'Your sport' }, 'my-ball'), slot('heat', { title: 'Your last 5 weeks', hideEmpty: true }, 'history-heat')],
    'dashboard.html': () => [slot('heat', { title: 'Your last 5 weeks', hideEmpty: true }, 'history-heat'), slot('plate', { title: 'Your sports', hideEmpty: true }, 'sport-split'), slot('gauge', { title: 'This week' }, 'week-gauge')],
    'arena.html': () => [slot('rings', { title: "Today's quests" }, 'quests'), slot('podium', { title: 'Your best days', hideEmpty: true }, 'xp-podium'), slot('stack', { title: 'Your streak', hideEmpty: true }, 'streak')],
    'competition.html': () => [slot('field', { title: 'Your sport' }, 'my-field'), slot('spiral', gameDay), slot('ribbon', { title: 'Your last 7 days', days: 7, sub: 'Keep it light in the days before a game.', hideEmpty: true }, 'history-ribbon')],
    'timer.html': () => [slot('rings', { title: 'This set, live' }, 'timer-live'), slot('spiral', Object.assign({ followTimer: true }, intervalSteps)), slot('bubbles', presetBubbles)],
    'programs.html': () => [slot('bubbles', progBubbles), slot('pyramid', LEVELS), slot('plate', { title: 'Programs by sport', sub: 'Programs for any sport and for one sport.', slices: [{ label: 'Any sport', value: programs.filter((p) => p.sport === 'any').length }].concat(bySport.map(([s, m]) => ({ label: m.name, value: programs.filter((p) => p.sport === s).length }))) })],
    'guides.html': () => [slot('bubbles', { title: 'Guides by topic', sub: 'Bigger bubble: more guides. Jump to a topic from the list.', unit: 'guides', items: CATS.filter((c) => guides.some((g) => g.category === c)).map((c, i) => ({ label: c, short: c, value: guides.filter((g) => g.category === c).length, href: '#cat' + i })) }), slot('plate', PLATE), slot('glass', GLASS)],
    'about.html': () => [slot('bubbles', libBubbles), slot('plate', phases), slot('clock', libClock)],
    'contact.html': () => [slot('ball', appBall), slot('heat', { title: 'Your last 5 weeks' }, 'history-heat'), slot('gauge', { title: 'This week' }, 'week-gauge')]
  };
  for (const [s, m] of bySport) {
    PAGES[m.page] = () => {
      const ds = lib[s], foci = [...new Set(ds.map((d) => d.focus))];
      return [
        slot('ball', { title: s === 'badminton' ? 'The shuttlecock' : `The ${m.name.toLowerCase()} ${s === 'hockey' ? 'puck' : 'ball'}`, sport: s, tags: ballTags(ds), caption: `What the free ${m.name.toLowerCase()} drills on this page work on.` }),
        slot('podium', { title: 'Most drills', sub: 'The focus areas with the most drills here.', unit: 'drills', items: foci.map((f) => ({ label: f, value: ds.filter((d) => d.focus === f).length })) }),
        slot('field', { title: `The ${m.name.toLowerCase()} ${/swim/.test(s) ? 'pool' : /running/.test(s) ? 'track' : /golf/.test(s) ? 'course' : /basketball|tennis|volleyball|pickleball|badminton/.test(s) ? 'court' : /hockey/.test(s) ? 'rink' : 'field'}`, sport: s, space: '', caption: `Drills here use anything from a small corner to the whole ${s === 'swimming' ? 'pool' : 'area'}.` })
      ];
    };
  }
  for (const [s, ds] of Object.entries(lib)) {
    for (const d of ds) {
      PAGES[drillFile(s, d)] = () => [
        slot('field', { title: 'Where it happens', sport: s, space: d.space, gear: d.gear, name: d.name, caption: `Space: ${d.space}. Gear: ${d.gear}.` }),
        slot('pyramid', { title: 'Easier or harder', sub: 'Build up one level at a time.', layers: [{ label: 'Easier', note: d.easier }, { label: 'This drill', note: d.level }, { label: 'Harder', note: d.harder }], mark: 1 }),
        slot('clock', { title: 'How long', value: d.min, max: 60, unit: 'min', valueText: d.min + ' min', caption: `About ${d.min} minutes${/warm/.test(d.phase || '') ? ', as a warm-up' : /cool/.test(d.phase || '') ? ', as a cool-down' : ' in the main part of a session'}.` })
      ];
    }
  }
  for (const p of programs) {
    PAGES[programFile(p)] = () => {
      const pts = [];
      let w = 1;
      for (const ph of p.phases) for (let k = 0; k < ph.weeks; k++) pts.push({ label: `Week ${w}`, short: `W${w++}`, value: ph.days.reduce((a, d) => a + (d.minutes || 0), 0), note: ph.name });
      let wk = 1;
      return [
        slot('ribbon', { title: 'Minutes each week', sub: 'Training time per week, phase by phase.', unit: 'min', points: pts }),
        slot('pyramid', { title: 'The phases', sub: 'Each phase builds on the one below it.', layers: p.phases.map((ph) => { const a = wk; wk += ph.weeks; return { label: ph.name, note: `week${ph.weeks > 1 ? 's' : ''} ${a}${ph.weeks > 1 ? ' to ' + (wk - 1) : ''}: ${ph.about}` }; }), mark: p.phases.length - 1 }),
        slot('gauge', { title: 'Level', value: levelVal(p.level || ''), low: 'Beginner', high: 'Advanced', valueText: p.level || 'All levels', caption: `${p.level || 'All levels'}. ${p.who ? p.who.split('. ')[0] + '.' : ''}` })
      ];
    };
  }
  for (const g of guides) {
    PAGES[guideFile(g)] = () => {
      const ds = (g.drills || []).map(findDrill).filter(Boolean);
      const first = slot('spiral', { title: 'In this guide', sub: 'The parts of this guide, one at a time. Read jumps there.', steps: g.sections.map((s, i) => ({ text: s.h, href: '#s' + (i + 1), go: 'Read' })) });
      const second = /hydration/.test(g.id) ? slot('glass', GLASS) : /sleep/.test(g.id) ? slot('clock', SLEEP_CLOCK)
        : g.category === 'Nutrition' ? slot('plate', PLATE) : g.category === 'Rest and recovery' ? slot('pyramid', RECOVERY)
        : ds.length >= 2 ? slot('bubbles', { title: 'Drills to try', sub: 'Bigger bubble: a longer drill. Open one from the list.', unit: 'min', items: (g.drills || []).map((ref) => { const d = findDrill(ref), s = ref.split(':')[0]; return d ? { label: d.name, short: d.name.split(' ').slice(0, 2).join(' ').replace(/ (and|the|a|an|to|of|on|with|for|in|at|or)$/i, ''), value: d.min, href: drillFile(s, d) } : null; }).filter(Boolean) })
        : slot('heat', { title: 'Your last 5 weeks' }, 'history-heat');
      // the same count as the guide's own "N-minute read" line (tools/build-guides.mjs)
      const mins = Math.max(2, Math.round([g.lead].concat(...g.sections.map((s) => [s.h].concat(s.p || [], s.list || [], s.steps || []))).join(' ').split(/\s+/).length / 200));
      const third = /sleep/.test(g.id) ? slot('heat', { title: 'Your last 5 weeks' }, 'history-heat') : slot('clock', { title: 'Reading time', value: mins, max: 10, unit: 'min', valueText: mins + ' min read', caption: `About ${mins} minute${mins === 1 ? '' : 's'} to read.` });
      return [first, second, third];
    };
  }

  // Only the dashboard keeps its "In 3D" section: it shows the athlete's own training. On every other
  // page the scenes repeated what the page already says in text, so they were removed (Dec 2026).
  // index.html keeps the stylesheet for the session's own 3D (scripts/session-3d.js).
  const KEEP = new Set(['dashboard.html']), KEEP_CSS = new Set(['dashboard.html', 'index.html']);
  let count = 0;
  for (const f of fs.readdirSync(site).filter((f) => f.endsWith('.html'))) {
    if (!KEEP.has(f)) {
      const file = path.join(site, f);
      let html = fs.readFileSync(file, 'utf8'), was = html;
      html = html.replace(/\n?[ \t]*<!-- V3D:START -->[\s\S]*?<!-- V3D:END -->/, '');
      if (!KEEP_CSS.has(f)) html = html.replace(/\n?[ \t]*<link href="styles\/viz3d\.css\?v=\w+" rel="stylesheet">/, '');
      if (html !== was) fs.writeFileSync(file, html);
      continue;
    }
    const make = PAGES[f];
    if (!make) continue;
    const file = path.join(site, f);
    let html = fs.readFileSync(file, 'utf8');
    if (!html.includes('</main>')) continue;
    const block = section(make());
    // a page can say where its scenes go with <!-- V3D:HERE --> (the timer: right under the clock)
    if (html.includes('<!-- V3D:START -->')) html = html.replace(/<!-- V3D:START -->[\s\S]*?<!-- V3D:END -->/, block);
    else if (html.includes('<!-- V3D:HERE -->')) html = html.replace('<!-- V3D:HERE -->', block);
    else html = html.replace(/(\n\s*)<\/main>/, `\n        ${block}$1</main>`);
    const css = `<link href="styles/viz3d.css?v=${V}" rel="stylesheet">`;
    html = html.replace(/<link href="styles\/viz3d\.css\?v=\w+" rel="stylesheet">/, css);
    if (!html.includes('styles/viz3d.css')) html = html.replace(/(\s*)(<link href="styles\/clean\.css\?v=\w+" rel="stylesheet">)/, `$1$2$1${css}`);
    fs.writeFileSync(file, html);
    count++;
  }
  return count;
}
