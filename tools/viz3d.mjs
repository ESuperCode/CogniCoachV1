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
            <p class="v3d-intro">${intro || 'Drag sideways or use the arrow buttons to turn each scene. Tap a bar, step or part for details.'}</p>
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
  const phases = { title: 'Warm-up, main work, cool-down', sub: 'How the library’s drills split across a session.', slices: ['warm', 'main', 'cool'].map((p) => ({ label: p === 'warm' ? 'Warm-ups' : p === 'main' ? 'Main work' : 'Cool-downs', value: allDrills.filter((x) => (x.d.phase || 'main') === p).length, note: allDrills.filter((x) => (x.d.phase || 'main') === p).length + ' drills' })) };
  const progBars = { title: 'Programs by length', sub: 'Weeks in each free program. Tap one to open it.', unit: 'weeks', bars: programs.map((p) => ({ label: p.name.replace(/ Program$/, ''), short: p.name.split(' ')[0], value: p.phases.reduce((a, ph) => a + ph.weeks, 0), href: programFile(p) })) };
  const presets = { title: 'Timer presets', sub: 'Total minutes for each. Tap one to load it.', unit: 'min', bars: [['Tabata 20/10', 20, 10, 8], ['HIIT 30/30', 30, 30, 10], ['HIIT 40/20', 40, 20, 8], ['EMOM 10', 60, 0, 10], ['Sprints 15/45', 15, 45, 8]].map(([l, w, r, n]) => ({ label: l, short: l.split(' ')[0], value: Math.round((10 + n * w + (n - 1) * r) / 6) / 10, href: `timer.html?work=${w}&rest=${r}&rounds=${n}` })) };
  const gameDay = { title: 'Game day, step by step', sub: 'A simple routine for match day.', steps: [
    { text: 'The night before: a normal dinner with carbohydrates, and a full night of sleep.' }, { text: '3 to 4 hours before: a proper meal you know sits well.' },
    { text: '1 hour before: water, a small snack if you are hungry, pack your gear.' }, { text: '20 minutes before: warm up, from easy jogging to quick game-speed moves.' },
    { text: 'Play: drink at every break, focus on the next play, not the last one.' }, { text: 'After: water, a snack with protein and carbohydrates, an easy cool-down.' }] };
  const intervalSteps = { title: 'How an interval set runs', sub: 'The same timer runs inside your workouts.', steps: [
    { text: 'A 10-second count-in so you can get ready.' }, { text: 'Work: go hard until the beep.' }, { text: 'Rest: breathe and get set until the beep.' },
    { text: 'Repeat for every round; 3, 2, 1 beeps before each switch.' }, { text: 'Done: walk it off and drink some water.' }] };

  const PAGES = {
    'index.html': () => [slot('bars', { title: 'Your week, planned', days: 7 }, 'week-plan'), slot('body', { title: 'What today works' }, 'focus-body'), slot('field', { title: 'Your sport' }, 'my-field')],
    'dashboard.html': () => [slot('bars', { title: 'Your last 4 weeks', days: 28 }, 'history-days'), slot('plate', { title: 'Your sports' }, 'sport-split'), slot('rings', { title: 'Goals' }, 'rings-me')],
    'arena.html': () => [slot('rings', { title: "Today's quests" }, 'quests'), slot('bars', { title: 'XP this week' }, 'xp-days'), slot('stack', { title: 'Your streak' }, 'streak')],
    'competition.html': () => [slot('field', { title: 'Your sport' }, 'my-field'), slot('bars', { title: 'Your last 7 days', days: 7 }, 'history-days'), slot('stairs', gameDay)],
    'timer.html': () => [slot('rings', { title: 'This set, live' }, 'timer-live'), slot('stairs', Object.assign({ followTimer: true }, intervalSteps)), slot('bars', presets)],
    'programs.html': () => [slot('bars', progBars), slot('rings', { title: 'Your program' }, 'rings-me'), slot('plate', { title: 'Programs by sport', sub: 'Programs for any sport and for one sport.', slices: [{ label: 'Any sport', value: programs.filter((p) => p.sport === 'any').length }].concat(bySport.map(([s, m]) => ({ label: m.name, value: programs.filter((p) => p.sport === s).length }))) })],
    'guides.html': () => [slot('bars', { title: 'Guides by topic', sub: 'Tap a topic to jump to it.', unit: 'guides', bars: CATS.filter((c) => guides.some((g) => g.category === c)).map((c, i) => ({ label: c, short: c.split(' ')[0], value: guides.filter((g) => g.category === c).length, href: '#cat' + i })) }), slot('plate', PLATE), slot('bars', SLEEP)],
    'about.html': () => [slot('bars', libraryBars), slot('plate', phases), slot('bars', progBars)],
    'contact.html': () => [slot('bars', libraryBars), slot('plate', phases), slot('rings', { title: 'Your training' }, 'rings-me')]
  };
  for (const [s, m] of bySport) {
    PAGES[m.page] = () => {
      const ds = lib[s], foci = [...new Set(ds.map((d) => d.focus))];
      return [
        slot('field', { title: `The ${m.name.toLowerCase()} ${/swim/.test(s) ? 'pool' : /running/.test(s) ? 'track' : /golf/.test(s) ? 'course' : /court|basketball|tennis|volleyball/.test(s) ? 'court' : 'field'}`, sport: s, space: '', caption: `Drills on this page use the ${s === 'swimming' ? 'pool' : 'space'} shown, from a small corner to the whole ${s === 'swimming' ? 'pool' : 'area'}.` }),
        slot('bars', { title: 'Drills by focus', sub: 'Tap a focus to open its first drill.', unit: 'drills', bars: foci.map((f) => ({ label: f, short: f.split(' ')[0], value: ds.filter((d) => d.focus === f).length, href: drillFile(s, ds.find((d) => d.focus === f)) })) }),
        slot('body', { title: `Muscles ${m.name.toLowerCase()} drills work`, sub: 'Brighter orange: worked by more drills.', muscles: musclesOf(ds.filter((d) => d.phase === 'main' || !d.phase)) })
      ];
    };
  }
  for (const [s, ds] of Object.entries(lib)) {
    for (const d of ds) {
      PAGES[drillFile(s, d)] = () => [
        slot('field', { title: 'Where it happens', sport: s, space: d.space, gear: d.gear, name: d.name, caption: `Space: ${d.space}. Gear: ${d.gear}. About ${d.min} minutes.` }),
        slot('body', { title: 'Muscles it works', sub: 'First listed works hardest.', muscles: musclesOf([d]) }),
        slot('stairs', { title: 'Step by step', sub: 'Tap a step, or watch it play through.', steps: d.steps.map((t) => ({ text: t })) })
      ];
    }
  }
  for (const p of programs) {
    PAGES[programFile(p)] = () => {
      const weeks = [];
      let w = 1;
      for (const ph of p.phases) for (let k = 0; k < ph.weeks; k++) weeks.push({ label: `Week ${w}`, short: `W${w++}`, value: ph.days.reduce((a, d) => a + (d.minutes || 0), 0), note: ph.name });
      const ds = p.phases.flatMap((ph) => ph.days.flatMap((d) => (d.drills || []).map(findDrill))).filter(Boolean);
      let wk = 1;
      return [
        slot('bars', { title: 'Minutes each week', sub: 'Training time per week, phase by phase.', unit: 'min', bars: weeks }),
        slot('stairs', { title: 'The phases', sub: 'Each phase builds on the last.', steps: p.phases.map((ph) => { const a = wk; wk += ph.weeks; return { text: `${ph.name} (week${ph.weeks > 1 ? 's' : ''} ${a}${ph.weeks > 1 ? ' to ' + (wk - 1) : ''}): ${ph.about}` }; }) }),
        ds.length ? slot('body', { title: 'Muscles it trains', sub: 'From the drills in its sessions.', muscles: musclesOf(ds) }) : slot('rings', { title: 'Your program' }, 'rings-me')
      ];
    };
  }
  for (const g of guides) {
    PAGES[guideFile(g)] = () => {
      const ds = (g.drills || []).map(findDrill).filter(Boolean);
      const first = slot('stairs', { title: 'In this guide', sub: 'Tap a part to see it, then Read to jump there.', steps: g.sections.map((s, i) => ({ text: s.h, href: '#s' + (i + 1), go: 'Read' })) });
      const second = g.category === 'Nutrition' ? slot('plate', PLATE) : g.category === 'Rest and recovery' ? slot('bars', SLEEP) : ds.length ? slot('body', { title: 'Muscles the drills work', sub: 'From the drills this guide suggests.', muscles: musclesOf(ds) }) : slot('plate', PLATE);
      const third = ds.length >= 2
        ? slot('bars', { title: 'Drills to try', sub: 'Minutes each. Tap one to open it.', unit: 'min', bars: (g.drills || []).map((ref) => { const d = findDrill(ref), s = ref.split(':')[0]; return d ? { label: d.name, short: d.name.split(' ')[0], value: d.min, href: drillFile(s, d) } : null; }).filter(Boolean) })
        : slot('bars', { title: 'Your last 7 days', days: 7 }, 'history-days');
      return [first, second, third];
    };
  }

  let count = 0;
  for (const f of fs.readdirSync(site).filter((f) => f.endsWith('.html'))) {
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
