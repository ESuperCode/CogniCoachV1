// Builds the drill library from tools/drills/*.mjs:
//   1. CogniCoachV1/data/drills.json          the app's offline fallback (scripts/drill-fallback.js) and the hub search
//   2. each sport guide page                   a "Free <sport> drills" section + ItemList structured data (between markers)
//   3. CogniCoachV1/drills.html                a redirect to programs.html (the old drill library address)
//   4. a site footer on every page             links to the library, every sport guide, About and Contact (between markers)
//   5. CogniCoachV1/../sitemap? no: CogniCoachV1/sitemap.xml gets drills.html and today's lastmod for the pages it touched
// Run from the repo root:  node tools/build-drills.mjs     (re-run after editing any drill)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import part1 from './drills/part1.mjs';
import part2 from './drills/part2.mjs';
import part3 from './drills/part3.mjs';
import part4 from './drills/part4.mjs';
import part5 from './drills/part5.mjs';
import part6 from './drills/part6.mjs';
import part7 from './drills/part7.mjs';
import part8 from './drills/part8.mjs';
import part9 from './drills/part9.mjs';
import part10 from './drills/part10.mjs';
import part11 from './drills/part11.mjs';
import part12 from './drills/part12.mjs';
import { buildSportPages } from './build-sport-pages.mjs';
import { buildGuides, guides, guideFile } from './build-guides.mjs';
import { buildPrograms, programs, programFile, weeksOf, fitsSport } from './build-programs.mjs';
import { addViz3d } from './viz3d.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const site = path.join(here, '..', 'CogniCoachV1');
const ORIGIN = 'https://cognicoachai.com/CogniCoachV1/';
const MUSCLES = ['biceps', 'deltoids', 'forearms', 'triceps', 'trapezius', 'lats', 'abs', 'obliques', 'pectorals', 'adductors', 'calves', 'hamstrings', 'glutes', 'quads'];
const SPORTS = {
  basketball: { name: 'Basketball', page: 'basketball-drills.html' },
  soccer: { name: 'Soccer', page: 'soccer-training.html' },
  tennis: { name: 'Tennis', page: 'tennis-workout.html' },
  football: { name: 'Football', page: 'football-drills.html' },
  baseball: { name: 'Baseball', page: 'baseball-practice.html' },
  volleyball: { name: 'Volleyball', page: 'volleyball-training.html' },
  swimming: { name: 'Swimming', page: 'swimming-training.html' },
  cricket: { name: 'Cricket', page: 'cricket-practice.html' },
  rugby: { name: 'Rugby', page: 'rugby-training.html' },
  golf: { name: 'Golf', page: 'golf-training.html' },
  running: { name: 'Running', page: 'running-training.html' },
  hockey: { name: 'Hockey', page: 'hockey-training.html' },
  lacrosse: { name: 'Lacrosse', page: 'lacrosse-drills.html' },
  softball: { name: 'Softball', page: 'softball-practice.html' },
  pickleball: { name: 'Pickleball', page: 'pickleball-drills.html' },
  badminton: { name: 'Badminton', page: 'badminton-drills.html' },
  general: { name: 'Any sport', page: 'programs.html' }
};
// parts add drills to a sport (concatenated), so new parts never replace earlier ones
const lib = {};
for (const part of [part1, part2, part3, part4, part5, part6, part7, part8, part9, part10, part11, part12]) for (const [sport, drills] of Object.entries(part)) lib[sport] = (lib[sport] || []).concat(drills);

// ------------------------------------------------------------------ validate
let problems = 0;
for (const [sport, drills] of Object.entries(lib)) {
  if (!SPORTS[sport]) { console.error('unknown sport', sport); problems++; }
  const ids = new Set();
  for (const d of drills) {
    for (const k of ['id', 'name', 'focus', 'phase', 'level', 'min', 'gear', 'space', 'steps', 'cues', 'easier', 'harder', 'muscles']) {
      if (d[k] == null || d[k] === '') { console.error(sport, d.id, 'missing', k); problems++; }
    }
    if (ids.has(d.id)) { console.error(sport, 'duplicate id', d.id); problems++; }
    ids.add(d.id);
    if (!['warmup', 'main', 'cooldown'].includes(d.phase)) { console.error(sport, d.id, 'bad phase', d.phase); problems++; }
    for (const m of d.muscles) if (!MUSCLES.includes(m)) { console.error(sport, d.id, 'unknown muscle', m); problems++; }
  }
}
if (problems) { console.error(problems + ' problem(s)'); process.exit(1); }

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const muscleName = { quads: 'Quads', lats: 'Lats', abs: 'Abs' };
const mName = (m) => muscleName[m] || m.charAt(0).toUpperCase() + m.slice(1);
const today = new Date().toISOString().slice(0, 10);
const drillFile = (sport, d) => `drill-${sport === 'general' ? 'any-sport' : sport}-${d.id}.html`;
const trainUrl = (sport, d) => 'index.html?' + new URLSearchParams({ sport: sport === 'general' ? '' : SPORTS[sport].name, focus: d.name, workoutLength: '30' }).toString().replace(/^sport=&/, '');

function replaceBetween(text, start, end, block, fallbackAnchor, where = 'before') {
  const a = text.indexOf(start), b = text.indexOf(end);
  if (a >= 0 && b > a) return text.slice(0, a) + start + '\n' + block + '\n' + text.slice(b);
  const at = text.indexOf(fallbackAnchor);
  if (at < 0) throw new Error('anchor not found: ' + fallbackAnchor);
  const ins = start + '\n' + block + '\n' + end + '\n';
  return where === 'before' ? text.slice(0, at) + ins + text.slice(at) : text.slice(0, at + fallbackAnchor.length) + '\n' + ins + text.slice(at + fallbackAnchor.length);
}

// ------------------------------------------------------------------ 1. data for the app
const data = { version: today, sports: {} };
for (const [sport, drills] of Object.entries(lib)) data.sports[sport] = { name: SPORTS[sport].name, page: SPORTS[sport].page, drills };
fs.mkdirSync(path.join(site, 'data'), { recursive: true });
fs.writeFileSync(path.join(site, 'data', 'drills.json'), JSON.stringify(data));

// ------------------------------------------------------------------ drill card html
function card(sport, d, open) {
  return `<details class="drill-card" id="drill-${d.id}" data-focus="${esc(d.focus)}" data-gear="${esc(d.gear)}"${open ? ' open' : ''}>
  <summary><span class="dc-name">${esc(d.name)}</span><span class="dc-meta">${esc(d.focus)} · ${d.min} min · ${esc(d.level)}</span></summary>
  <div class="dc-body">
    <p class="dc-facts"><span><b>Equipment:</b> ${esc(d.gear)}</span><span><b>Space:</b> ${esc(d.space)}</span></p>
    <ol class="dc-steps">${d.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
    <p class="dc-cues"><b>Coach cues:</b> ${d.cues.map(esc).join(' · ')}</p>
    <div class="dc-vary"><p><b>Easier:</b> ${esc(d.easier)}</p><p><b>Harder:</b> ${esc(d.harder)}</p></div>
    <p class="dc-muscles"><b>Muscles worked:</b> ${d.muscles.map(mName).join(', ')}</p>
    <p class="dc-actions"><a class="btn btn-primary dc-train" href="${esc(trainUrl(sport, d))}">Train this in a session</a> <a class="dc-page" href="${drillFile(sport, d)}">Full drill page</a></p>
  </div>
</details>`;
}
function focusFilter(drills) {
  const foci = [...new Set(drills.map((d) => d.focus))];
  return `<div class="drill-filter" role="group" aria-label="Show drills for" hidden>
  <button type="button" class="adapt-chip" data-filter="" aria-pressed="true">All</button>${foci.map((f) => `<button type="button" class="adapt-chip" data-filter="${esc(f)}" aria-pressed="false">${esc(f)}</button>`).join('')}
</div>`;
}
function itemListLd(sport, drills, pageUrl) {
  return `    <script type="application/ld+json">
${JSON.stringify({
    '@context': 'https://schema.org', '@type': 'ItemList', name: `Free ${SPORTS[sport].name.toLowerCase()} drills`,
    numberOfItems: drills.length,
    itemListElement: drills.map((d, i) => ({ '@type': 'ListItem', position: i + 1, name: d.name, url: ORIGIN + drillFile(sport, d) }))
  }, null, 1)}
    </script>`;
}

// ------------------------------------------------------------------ 2. sport pages
// pages for the sports in tools/sport-pages.mjs (written only when missing or built by it)
const V1 = (/styles\/style\.css\?v=([\w]+)/.exec(fs.readFileSync(path.join(site, 'index.html'), 'utf8')) || [])[1] || '1';
buildSportPages({ site, ORIGIN, esc, V: V1, count: (key) => lib[key].length });
// "Other sports" on every sport page lists every other sport
const sportMore = (sport) => Object.entries(SPORTS).filter(([s]) => s !== 'general' && s !== sport).map(([, m]) => `<li><a href="${m.page}">${esc(m.name)}</a></li>`).join('');
// training programs that suit a sport: its own first, then any-sport programs that fit it
function progLinks(sport) {
  const list = programs.filter((p) => p.sport === sport).concat(programs.filter((p) => p.sport === 'any' && fitsSport(p, sport))).slice(0, 4);
  if (!list.length) return '';
  return `            <p class="sport-sub">Want a full plan? Free training programs: ${list.map((p) => `<a href="${programFile(p)}">${weeksOf(p)}-week ${esc(p.name.replace(/ Program$/, '').toLowerCase())}</a>`).join(', ')}. <a href="programs.html?sport=${sport}">All ${esc(SPORTS[sport].name.toLowerCase())} programs</a>.</p>\n`;
}
// programs whose sessions use this drill (drill pages say "Used in ...")
function programsUsing(sport, drill) {
  const ref = sport + ':' + drill.id;
  const list = programs.filter((p) => (p.phases || []).some((ph) => (ph.days || []).some((day) => (day.drills || []).includes(ref)))).slice(0, 3);
  if (!list.length) return '';
  return `            <p class="sport-sub">Used in ${list.length === 1 ? 'the' : 'these'} free training program${list.length === 1 ? '' : 's'}: ${list.map((p) => `<a href="${programFile(p)}">${esc(p.name)}</a>`).join(', ')}.</p>\n`;
}
// training guides that fit a sport or a drill: guides that use its drills first, then ones matched by words
const GUIDE_WORDS = [
  [/warm-?up/i, 'warm-up-before-a-game'], [/cool-?down|stretch|mobility/i, 'stretching-and-mobility'], [/jump|plyo|pogo|bound/i, 'how-to-jump-higher'],
  [/sprint|speed|acceleration|start/i, 'how-to-get-faster'], [/agility|footwork|shuffle|cut|dodge/i, 'agility-training'], [/condition|endurance|interval|tempo|stamina/i, 'how-to-build-stamina'],
  [/strength|core|squat|lunge|circuit/i, 'strength-training-for-young-athletes'], [/catch|wall|hitting|toss|volley|hands|stick|fielding|setting|passing/i, 'hand-eye-coordination']
];
function guideLinks(sport, drill) {
  const ids = drill ? [sport + ':' + drill.id] : lib[sport].map((d) => sport + ':' + d.id);
  const score = new Map();
  for (const g of guides) { const n = (g.drills || []).filter((r) => ids.includes(r)).length; if (n) score.set(g.id, n * 10); }
  const text = drill ? `${drill.name} ${drill.focus} ${drill.phase === 'warmup' ? 'warm-up' : drill.phase === 'cooldown' ? 'cool-down' : ''}` : lib[sport].filter((d) => d.phase === 'main').map((d) => d.focus).join(' ');
  GUIDE_WORDS.forEach(([re, id], i) => { if (re.test(text)) score.set(id, (score.get(id) || 0) + 5 - i * 0.1); });
  const SPORT_GUIDES = { basketball: ['basketball-shooting-form', 'basketball-ball-handling', 'basketball-defense', 'how-to-jump-higher'], volleyball: ['volleyball-passing', 'volleyball-serve', 'volleyball-setting', 'how-to-jump-higher'], soccer: ['soccer-first-touch', 'soccer-shooting', 'soccer-dribbling', 'how-to-get-faster', 'how-to-build-stamina'], football: ['faster-40-yard-dash', 'catch-a-football', 'how-to-get-faster', 'strength-training-for-young-athletes'],
    rugby: ['rugby-tackling', 'rugby-passing', 'strength-training-for-young-athletes', 'how-to-build-stamina'], hockey: ['hockey-stickhandling', 'hockey-skating-stride', 'off-season-training'], running: ['run-your-first-5k', 'breathing-while-running', 'how-to-get-faster', 'how-to-build-stamina'], swimming: ['freestyle-technique', 'swimming-dryland', 'how-to-build-stamina'],
    tennis: ['tennis-serve', 'tennis-forehand', 'tennis-volley', 'agility-training', 'hand-eye-coordination'], pickleball: ['pickleball-for-beginners', 'pickleball-third-shot-drop', 'hand-eye-coordination', 'agility-training'], badminton: ['badminton-footwork', 'badminton-smash', 'agility-training', 'hand-eye-coordination'], baseball: ['hitting-a-baseball', 'fielding-ground-balls', 'hand-eye-coordination'], softball: ['hitting-a-baseball', 'softball-pitching', 'hand-eye-coordination'], cricket: ['cricket-batting', 'cricket-bowling', 'hand-eye-coordination'], golf: ['golf-putting', 'golf-driver', 'stretching-and-mobility'], lacrosse: ['lacrosse-wall-ball', 'lacrosse-dodging', 'hand-eye-coordination', 'agility-training'] };
  if (!drill) { (SPORT_GUIDES[sport] || []).forEach((id, i) => score.set(id, (score.get(id) || 0) + 40 - i)); ['how-to-practice-alone', 'prepare-for-tryouts', 'off-season-training'].forEach((id, i) => score.set(id, (score.get(id) || 0) + 3 - i * 0.1)); }
  else { score.set('how-to-practice-alone', (score.get('how-to-practice-alone') || 0) + 1); if (drill.phase === 'main') score.set('skill-practice-at-home', (score.get('skill-practice-at-home') || 0) + 0.5); }
  const pick = [...score.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => guides.find((g) => g.id === id)).filter(Boolean).slice(0, drill ? 3 : 4);
  if (!pick.length) return '';
  return `            <p class="sport-sub">Training guides: ${pick.map((g) => `<a href="${guideFile(g)}">${esc(g.short.toLowerCase())}</a>`).join(', ')}.${drill ? '' : ` <a href="guides.html?sport=${sport}#sport-skills">All ${esc(SPORTS[sport].name.toLowerCase())} guides</a>.`}</p>\n`;
}
const touched = new Set();
for (const [sport, meta] of Object.entries(SPORTS)) {
  if (sport === 'general') continue;
  const file = path.join(site, meta.page);
  let html = fs.readFileSync(file, 'utf8');
  const drills = lib[sport];
  const lower = meta.name.toLowerCase();
  const section = `        <section class="card sport-block drill-library" id="drills" aria-labelledby="drillsTitle">
            <h2 id="drillsTitle">${drills.length} free ${lower} drills</h2>
            <p class="sport-sub">Step-by-step drills with coaching cues and an easier and harder version of each. Open one to see how, or tap Train this and your coach builds a session around it.</p>
            ${focusFilter(drills)}
            <div class="drill-list">
${drills.map((d) => card(sport, d, false)).join('\n')}
            </div>
            <p class="sport-sub">Want more? Read the free <a href="guides.html">training guides</a>, or let <a href="index.html">your AI coach</a> build a whole session.</p>
${progLinks(sport)}${guideLinks(sport)}        </section>`;
  html = html.replace(/(<title>[^<]*?)\b\d+ Free /, `$1${drills.length} Free `)
    .replace(/(content="[^"]*?)\b\d+ free ([a-z]+ )?drills/g, (m, a, b) => `${a}${drills.length} free ${b || ''}drills`)
    .replace(/(:[^<"]*?)\b\d+ Free (Drills|Training Drills|Speed|Hitting|Passing|Technique|Batting|Handling|Putting|Sprint|Stickhandling|Wall Ball)/g, (m, a, b) => `${a}${drills.length} Free ${b}`)
    .replace(/("description": ")\d+ free /g, `$1${drills.length} free `)
    .replace(/(<meta property="og:image:alt" content="[^"]*?)\b\d+ free drills/, `$1${drills.length} free drills`)
    .replace(/(<nav class="card sport-block sport-more"[\s\S]*?<ul>)[\s\S]*?(<\/ul>)/, (m, a, b) => a + sportMore(sport) + b);
  html = replaceBetween(html, '<!-- DRILLS:START -->', '<!-- DRILLS:END -->', section, '        <section class="card sport-block" aria-labelledby="faqTitle">');
  if (!html.includes('scripts/drill-library.js')) {
    html = html.replace(/(<script src="scripts\/nav\.js\?v=(\w+)"><\/script>)/, '$1\n    <script src="scripts/drill-library.js?v=$2"></script>');
  }
  html = replaceBetween(html, '<!-- DRILLS-LD:START -->', '<!-- DRILLS-LD:END -->', itemListLd(sport, drills, ORIGIN + meta.page), '</head>');
  fs.writeFileSync(file, html);
  touched.add(meta.page);
}

// ------------------------------------------------------------------ 2b. one page per drill
const V0 = (/styles\/style\.css\?v=([\w]+)/.exec(fs.readFileSync(path.join(site, 'index.html'), 'utf8')) || [])[1] || '1';
const PHASE_WORDS = { warmup: 'as a warm-up at the start of a session', main: 'in the main part of a session', cooldown: 'as a cool-down at the end of a session' };
const drillPages = [];
for (const [sport, meta] of Object.entries(SPORTS)) {
  for (const d of lib[sport]) {
    const file = drillFile(sport, d), url = ORIGIN + file;
    const sportWord = sport === 'general' ? 'any sport' : meta.name.toLowerCase();
    const isGeneral = sport === 'general';
    const title = `${d.name}: ${isGeneral ? 'Drill for Any Sport' : meta.name + ' Drill'}, Step by Step | CogniCoachAI`;
    const descLong = `How to do the ${d.name.toLowerCase()}, a free ${isGeneral ? '' : sportWord + ' '}${d.phase === 'warmup' ? 'warm-up' : d.phase === 'cooldown' ? 'cool-down' : 'drill'}${isGeneral ? ' for any sport' : ''} (${d.min} min, ${d.level.toLowerCase()}): ${d.steps[0].replace(/\.$/, '')}. Steps, coach cues, easier and harder versions.`;
    const descShort = descLong.slice(0, descLong.indexOf('): ') + 1) + ': steps, coach cues, and easier and harder versions.';
    const descStep = descLong.slice(0, descLong.indexOf('. Steps, coach cues') + 1);   // the first step without the closing line
    const desc = descLong.length <= 158 ? descLong : descStep.length <= 158 ? descStep : descShort;
    const level = d.level === 'All levels' ? 'for all levels' : 'at ' + d.level.toLowerCase() + ' level';
    const kind = d.phase === 'warmup' ? 'warm-up' : d.phase === 'cooldown' ? 'cool-down' : 'drill';
    const what = d.phase === 'warmup' ? 'gets your body ready to train' : d.phase === 'cooldown' ? 'brings your heart rate down and loosens you up' : 'works on ' + d.focus.toLowerCase();
    const intro = `This ${isGeneral ? '' : sportWord + ' '}${kind} ${what}, ${level}. It takes about ${d.min} minutes${d.gear.toLowerCase() === 'none' ? ' and needs no equipment' : ''}. Use it ${PHASE_WORDS[d.phase]}.`;
    const pool = lib[sport].filter((x) => x.id !== d.id);
    const related = pool.filter((x) => x.focus === d.focus).concat(pool.filter((x) => x.focus !== d.focus && x.phase === 'main')).slice(0, 4);
    const ld = { '@context': 'https://schema.org', '@graph': [
      { '@type': 'HowTo', '@id': url + '#howto', name: d.name, description: intro, totalTime: `PT${d.min}M`, url,
        image: ORIGIN + (isGeneral ? 'og-drills.jpg' : 'og-' + sport + '.jpg'),
        supply: d.gear.toLowerCase() === 'none' ? [] : d.gear.split(/,\s*/).map((g) => ({ '@type': 'HowToSupply', name: g })),
        step: d.steps.map((t, i) => ({ '@type': 'HowToStep', position: i + 1, text: t })) },
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'CogniCoachAI', item: ORIGIN },
        { '@type': 'ListItem', position: 2, name: isGeneral ? 'Training programs' : meta.name, item: ORIGIN + meta.page },
        { '@type': 'ListItem', position: 3, name: d.name, item: url }] }
    ] };
    const og = ORIGIN + (isGeneral ? 'og-drills.jpg' : 'og-' + sport + '.jpg');
    const html = `<!DOCTYPE html>
<html lang="en" class="clean shell">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, interactive-widget=resizes-content">
    <!-- Built by tools/build-drills.mjs from tools/drills/*.mjs. Edit those, not this file. -->
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(desc)}">
    <link rel="canonical" href="${url}">
    <meta name="robots" content="index,follow,max-image-preview:large">
    <meta name="theme-color" content="#059bff">
    <meta property="og:type" content="article">
    <meta property="og:site_name" content="CogniCoachAI">
    <meta property="og:url" content="${url}">
    <meta property="og:title" content="${esc(title)}">
    <meta property="og:description" content="${esc(desc)}">
    <meta property="og:image" content="${og}">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${esc(title)}">
    <meta name="twitter:description" content="${esc(desc)}">
    <meta name="twitter:image" content="${og}">
    <link rel="icon" type="image/png" sizes="192x192" href="logo-192.png">
    <link rel="apple-touch-icon" href="logo-192.png">
    <link rel="manifest" href="manifest.webmanifest">
    <script type="application/ld+json">
${JSON.stringify(ld, null, 1)}
    </script>
    <link rel="preload" href="assets/fonts/orbitron-latin.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="preload" href="assets/fonts/space-mono-400-latin.woff2" as="font" type="font/woff2" crossorigin>
    <link href="styles/style.css?v=${V0}" rel="stylesheet">
    <link href="styles/nav.css?v=${V0}" rel="stylesheet">
    <link href="styles/sport.css?v=${V0}" rel="stylesheet">
    <link href="styles/clean.css?v=${V0}" rel="stylesheet">
</head>
<body>
    <site-nav></site-nav>

    <div class="animated-bg">
        <div class="bg-orb orb-1"></div>
        <div class="bg-orb orb-2"></div>
        <div class="bg-orb orb-3"></div>
        <div class="pointer-glow"></div>
        <div class="grid-pattern"></div>
    </div>

    <main class="container sport-page drill-page" id="main" tabindex="-1">
        <nav class="sport-crumbs" aria-label="Breadcrumb"><a href="./">CogniCoachAI</a> <span aria-hidden="true">/</span> <a href="${meta.page}">${isGeneral ? 'Training programs' : esc(meta.name)}</a> <span aria-hidden="true">/</span> <span aria-current="page">${esc(d.name)}</span></nav>

        <article class="card sport-hero dp-main">
            <p class="sport-kicker">${isGeneral ? 'Drill for any sport' : esc(meta.name) + ' drill'} · ${esc(d.focus)}</p>
            <h1>${esc(d.name)}</h1>
            <p class="sport-lead">${esc(intro)}</p>
            <ul class="dp-facts">
                <li><b>${d.min} min</b><span>Time</span></li>
                <li><b>${esc(d.level)}</b><span>Level</span></li>
                <li><b>${esc(d.gear)}</b><span>Equipment</span></li>
                <li><b>${esc(d.space)}</b><span>Space</span></li>
            </ul>
            <div class="dp-head-actions">
                <a class="btn btn-primary" href="${esc(trainUrl(sport, d))}">Train this in a session</a>
                <button type="button" class="btn-chip dp-read" data-read-drill aria-pressed="false">Read it to me</button>
                <button type="button" class="btn-chip dp-read" data-print>Print</button>
                <span class="dp-timer" data-drill-timer="${d.min}"><button type="button" class="btn-chip dp-read dp-timer-go">Start ${d.min}-minute timer</button><span class="dp-clock" role="timer" aria-label="Time left" hidden></span><button type="button" class="dp-timer-reset" hidden>Reset</button></span>
            </div>

            <h2 class="dp-h2">How to do it</h2>
            <ol class="dc-steps dp-steps">${d.steps.map((t) => `<li>${esc(t)}</li>`).join('')}</ol>

            <h2 class="dp-h2">Coach cues</h2>
            <ul class="dp-cues">${d.cues.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>

            <h2 class="dp-h2">Make it easier or harder</h2>
            <div class="dc-vary"><p><b>Easier:</b> ${esc(d.easier)}</p><p><b>Harder:</b> ${esc(d.harder)}</p></div>

            <h2 class="dp-h2">Muscles worked</h2>
            <ul class="dp-muscles">${d.muscles.map((m) => `<li>${mName(m)}</li>`).join('')}</ul>
            <p class="sport-note">Drills are for healthy athletes. Stop if anything hurts and ask a coach or doctor.</p>
        </article>

        <nav class="card dp-pn" aria-label="Previous and next drill">
${(() => { const all = lib[sport], i = all.findIndex((x) => x.id === d.id), pv = all[(i - 1 + all.length) % all.length], nx = all[(i + 1) % all.length];
  return `            <a class="dp-pn-prev" href="${drillFile(sport, pv)}" rel="prev"><span>Previous drill</span><b>${esc(pv.name)}</b></a>
            <a class="dp-pn-next" href="${drillFile(sport, nx)}" rel="next"><span>Next drill</span><b>${esc(nx.name)}</b></a>`; })()}
        </nav>

        <section class="card sport-block" aria-labelledby="relTitle">
            <h2 id="relTitle">More ${isGeneral ? '' : esc(meta.name.toLowerCase()) + ' '}drills</h2>
            <ul class="hub-list">
${related.map((x) => `                <li><a href="${drillFile(sport, x)}"><b>${esc(x.name)}</b><span>${esc(x.focus)} · ${x.min} min · ${esc(x.level)}</span></a></li>`).join('\n')}
            </ul>
            <p class="sport-sub">See ${isGeneral ? 'the free <a href="programs.html">training programs</a> that use it' : `all <a href="${meta.page}#drills">${esc(meta.name.toLowerCase())} drills</a> or the <a href="guides.html">training guides</a>`}, or let your AI coach <a href="index.html${isGeneral ? '' : '?sport=' + encodeURIComponent(meta.name)}">build a whole session</a>.</p>
${guideLinks(sport, d)}${programsUsing(sport, d)}        </section>
    </main>

    <script src="scripts/icons.js?v=${V0}"></script>
    <script src="scripts/nav.js?v=${V0}"></script>
    <script src="scripts/drill-library.js?v=${V0}"></script>
</body>
</html>
`;
    fs.writeFileSync(path.join(site, file), html);
    drillPages.push(file);
  }
}
// remove pages of drills that no longer exist (only files this script built)
for (const f of fs.readdirSync(site)) {
  if (/^drill-[a-z0-9-]+\.html$/.test(f) && !drillPages.includes(f)) {
    const old = fs.readFileSync(path.join(site, f), 'utf8');
    if (old.includes('Built by tools/build-drills.mjs')) fs.unlinkSync(path.join(site, f));
  }
}

// ------------------------------------------------------------------ 3. the old drill library address
// drills.html is no longer a page: it forwards to Training programs, so old links and bookmarks still work.
const sportNames = Object.entries(SPORTS).filter(([s]) => s !== 'general').map(([, m]) => m.name.toLowerCase());
const total = Object.values(lib).reduce((a, d) => a + d.length, 0);
const V = V1;
fs.writeFileSync(path.join(site, 'drills.html'), `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <!-- Built by tools/build-drills.mjs: the drill library moved into the sport guides and programs. -->
    <title>Training programs | CogniCoachAI</title>
    <meta name="robots" content="noindex,follow">
    <link rel="canonical" href="${ORIGIN}programs.html">
    <meta http-equiv="refresh" content="0; url=programs.html">
    <script>location.replace('programs.html' + location.hash);</script>
</head>
<body>
    <p>This page moved to <a href="programs.html">Training programs</a>.</p>
</body>
</html>
`);

// the home page's link to the library says how many drills there are
{
  const ix = path.join(site, 'index.html');
  const h = fs.readFileSync(ix, 'utf8');
  fs.writeFileSync(ix, h.replace(/\(\d+ free drills in all\)/, `(${total} free drills in all)`));
}

// ------------------------------------------------------------------ 3b. training programs
const prog = buildPrograms({ site, ORIGIN, SPORTS, lib, esc, drillFile, V, today });

// ------------------------------------------------------------------ data for the landing page's 3D drill map (scripts/welcome-3d.js)
// sports, every drill (sport index, name, page, phase 0 warm-up / 1 main / 2 cool-down, minutes) and the links between drills
// that are trained in the same program session
{
  const keys = Object.keys(lib), at = new Map(), out = { version: today, sports: [], drills: [], links: [], programs: programs.length };
  keys.forEach((k, si) => {
    // the landing page is for signed-out visitors: "Any sport" opens its first public drill page, not programs.html (behind sign-in)
    out.sports.push({ k, name: k === 'general' ? 'Any sport' : SPORTS[k].name, page: k === 'general' ? drillFile(k, lib[k][0]) : SPORTS[k].page, n: lib[k].length });
    for (const d of lib[k]) { at.set(k + ':' + d.id, out.drills.length); out.drills.push([si, d.name, drillFile(k, d), ['warmup', 'main', 'cooldown'].indexOf(d.phase), d.min]); }
  });
  const seen = new Set();
  for (const p of programs) for (const ph of p.phases) for (const day of ph.days) {
    const ids = (day.drills || []).map((x) => at.get(x)).filter((x) => x != null);
    for (let i = 1; i < ids.length; i++) {
      const a = Math.min(ids[i - 1], ids[i]), b = Math.max(ids[i - 1], ids[i]), key = a + '-' + b;
      if (a !== b && !seen.has(key)) { seen.add(key); out.links.push([a, b]); }
    }
  }
  fs.writeFileSync(path.join(site, 'data', 'galaxy.json'), JSON.stringify(out));
  // the landing page: its drill map legend and the numbers it quotes
  const wf = path.join(site, 'welcome.html');
  let w = fs.readFileSync(wf, 'utf8');
  const legend = out.sports.map((x, i) => `                <li><a href="${x.page}" data-map-sport="${i}">${esc(x.name)} <span>${x.n} drills</span></a></li>`).join('\n');
  w = replaceBetween(w, '<!-- map-legend -->', '<!-- /map-legend -->', legend, '<!-- /map-legend -->');
  w = w.replace(/<b>\d+<\/b><span>expert drills<\/span>/, `<b>${out.drills.length}</b><span>expert drills</span>`)
    .replace(/<b>\d+<\/b><span>free programs<\/span>/, `<b>${programs.length}</b><span>free programs</span>`)
    .replace(/<span class="wl-map-n">\d+<\/span>/, `<span class="wl-map-n">${out.drills.length}</span>`);
  fs.writeFileSync(wf, w);
}
touched.add('programs.html');
const guideBuild = buildGuides({ site, ORIGIN, lib, esc, drillFile, V, today });
touched.add('guides.html');

// ------------------------------------------------------------------ 3c. search index (scripts/search.js)
{
  const items = [
    ['Workout: start today\'s session', 'index.html', 'Page', 'train home start session quick start workout today'],
    ['Training programs', 'programs.html', 'Page', 'plans program'],
    ['Guides', 'guides.html', 'Page', 'articles advice help question ask'],
    ['Ask your coach a question', 'guides.html?ask', 'Ask', 'question chat help advice coach'],
    ['Dashboard', 'dashboard.html', 'Page', 'dashboard stats streak history progress'],
    ['Your week', 'dashboard.html#dashWeek', 'Dashboard', 'schedule calendar plan days game date'],
    ['Your program progress', 'dashboard.html#dashProgram', 'Dashboard', 'program'],
    ['Your tests: jump, sprint, push-ups', 'dashboard.html#dashTests', 'Dashboard', 'benchmark test measure vertical sprint results log'],
    ['Athlete Card', 'dashboard.html#card', 'Dashboard', 'card rating rank'],
    ['Stats and charts', 'dashboard.html#stats', 'Dashboard', 'charts analysis'],
    ['Session history and badges', 'dashboard.html#history', 'Dashboard', 'history past sessions badges'],
    ['Settings and profile', 'dashboard.html#settings', 'Settings', 'profile account data age sport export delete'],
    ['Arena: quests, shop, leagues, friends', 'arena.html', 'Page', 'arena quests shop league friends grit chests'],
    ['Game day (Competition Mode)', 'competition.html', 'Page', 'competition game notes match chat'],
    ['Interval timer: Tabata, HIIT, EMOM', 'timer.html', 'Tool', 'timer tabata hiit emom intervals stopwatch workout'],
    ['About CogniCoachAI', 'about.html', 'Page', 'about'],
    ['Contact', 'contact.html', 'Page', 'contact email feedback help'],
    ['Replay the tour', 'index.html?tour=1', 'Help', 'tour help how to use'],
  ].map(([t, u, k, s]) => ({ t, u, k, s }));
  for (const p of programs) items.push({ t: p.name, u: programFile(p), k: 'Program', s: `${weeksOf(p)} weeks ${p.headline} ${p.sport === 'any' ? 'any sport' : SPORTS[p.sport].name}`.toLowerCase() });
  for (const g of guides) items.push({ t: g.short.charAt(0).toUpperCase() + g.short.slice(1), u: guideFile(g), k: 'Guide', s: `${g.title} ${g.category || ''}`.toLowerCase() });
  for (const [sport, meta] of Object.entries(SPORTS)) if (sport !== 'general') items.push({ t: meta.name + ' drills and training', u: meta.page, k: 'Sport', s: meta.name.toLowerCase() });
  for (const [sport, drills] of Object.entries(lib)) for (const d of drills) items.push({ t: d.name, u: drillFile(sport, d), k: 'Drill · ' + SPORTS[sport].name, s: `${d.focus} ${d.gear}`.toLowerCase() });
  fs.writeFileSync(path.join(site, 'data', 'search.json'), JSON.stringify(items) + '\n');
}

// ------------------------------------------------------------------ 4. footer on every page
const footer = `    <footer class="site-footer">
        <div class="sf-inner">
            <div class="sf-brand"><b>CogniCoachAI</b><p>A free AI sports coach: it plans every drill so you can focus on training.</p>
                <div class="sf-install" data-install-wrap hidden><button type="button" class="btn-chip" data-install-app hidden>Install the app</button><p data-install-ios hidden>Add it to your home screen: tap Share, then Add to Home Screen.</p></div></div>
            <nav class="sf-col" aria-label="Sports"><h2>Sports</h2><ul>${Object.entries(SPORTS).filter(([s]) => s !== 'general').map(([, m]) => `<li><a href="${m.page}">${m.name}</a></li>`).join('')}</ul></nav>
            <nav class="sf-col" aria-label="CogniCoachAI"><h2>CogniCoachAI</h2><ul><li><a href="index.html">Start training</a></li><li><a href="programs.html">Training programs</a></li><li><a href="guides.html">Training guides</a></li><li><a href="timer.html">Interval timer</a></li><li><a href="competition.html">Competition Mode</a></li><li><a href="about.html">About</a></li><li><a href="contact.html">Contact</a></li></ul></nav>
        </div>
        <p class="sf-small">Free, no account needed. Drills are for healthy athletes; stop if anything hurts and ask a coach or doctor.</p>
    </footer>`;
// Search results cut titles after about 60 characters and descriptions after about 160:
// drop the brand from long titles (then shorten at a colon) and end long descriptions at a sentence or word.
function fitTitle(t) {
  const MAX = 62;
  if (t.length <= MAX) return t;
  t = t.replace(/ \| CogniCoachAI$/, '');
  if (t.length > MAX) t = t.replace(/, Step by Step$/, '');
  return t;   // still long: shorten the source text by hand (the build prints these)
}
function fitDesc(d) {
  const MAX = 158;
  if (d.length <= MAX) return d;
  const cut = d.slice(0, MAX + 1);
  const dot = Math.max(cut.lastIndexOf('. '), cut.endsWith('.') ? MAX : -1);
  if (dot >= 100) return d.slice(0, dot + 1);
  // a list: end it at the last comma that leaves room for " and more."
  const comma = d.slice(0, MAX - 9).lastIndexOf(', ');
  if (comma >= 90) return d.slice(0, comma) + ' and more.';
  return cut.slice(0, cut.lastIndexOf(' ')).replace(/[,:;(-]+$/, '') + '…';
}
const unesc = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const reesc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function fitSnippets(html) {
  html = html.replace(/<title>([^<]*)<\/title>/, (m, t) => '<title>' + reesc(fitTitle(unesc(t))) + '</title>');
  html = html.replace(/(<meta (?:property|name)="(?:og|twitter):title" content=")([^"]*)(")/g, (m, a, t, b) => a + reesc(fitTitle(unesc(t))) + b);
  html = html.replace(/(<meta (?:name="description"|(?:property|name)="(?:og|twitter):description") content=")([^"]*)(")/g, (m, a, d, b) => a + reesc(fitDesc(unesc(d))) + b);
  return html;
}
for (const f of fs.readdirSync(site).filter((f) => f.endsWith('.html'))) {
  const file = path.join(site, f);
  let html = fs.readFileSync(file, 'utf8');
  if (!html.includes('</main>') || f === 'welcome.html') continue;   // the landing page has its own footer
  html = replaceBetween(html, '<!-- FOOTER:START -->', '<!-- FOOTER:END -->', footer, '</main>', 'after');
  if (!html.includes('noindex')) { html = fitSnippets(html); const t = /<title>([^<]*)/.exec(html); if (t && unesc(t[1]).length > 62) console.log('long title:', f, unesc(t[1])); }
  fs.writeFileSync(file, html);
}

// ------------------------------------------------------------------ 4b. three 3D scenes on every page (tools/viz3d.mjs)
const v3dPages = addViz3d({ site, lib, SPORTS, programs, guides, programFile, guideFile, drillFile, V: V1 });

// ------------------------------------------------------------------ 5. sitemap
const smFile = path.join(site, 'sitemap.xml');
let sm = fs.readFileSync(smFile, 'utf8');
for (const m of Object.values(SPORTS)) {
  if (!sm.includes(`<loc>${ORIGIN}${m.page}</loc>`)) {
    sm = sm.replace('</urlset>', `  <url>\n    <loc>${ORIGIN}${m.page}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.8</priority>\n  </url>\n</urlset>`);
  }
}
if (!sm.includes(ORIGIN + 'timer.html')) {
  sm = sm.replace('</urlset>', `  <url>\n    <loc>${ORIGIN}timer.html</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.7</priority>\n  </url>\n</urlset>`);
}
if (!sm.includes(ORIGIN + 'welcome.html')) {
  sm = sm.replace('</urlset>', `  <url>\n    <loc>${ORIGIN}welcome.html</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>1.0</priority>\n  </url>\n</urlset>`);
}
if (!sm.includes(ORIGIN + 'guides.html')) {
  sm = sm.replace('</urlset>', `  <url>\n    <loc>${ORIGIN}guides.html</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.7</priority>\n  </url>\n</urlset>`);
}
if (!sm.includes(ORIGIN + 'programs.html')) {
  sm = sm.replace('</urlset>', `  <url>\n    <loc>${ORIGIN}programs.html</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.8</priority>\n  </url>\n</urlset>`);
}
sm = sm.replace(new RegExp(`\\s*<url>\\s*<loc>${ORIGIN.replace(/[.]/g, '\\.')}drills\\.html</loc>[\\s\\S]*?</url>`), '');   // the old library address
for (const page of touched) {
  const loc = `<loc>${ORIGIN}${page}</loc>`;
  sm = sm.replace(new RegExp(loc.replace(/[.?]/g, '\\$&') + '\\s*<lastmod>[^<]*</lastmod>'), `${loc}\n    <lastmod>${today}</lastmod>`);
}
const block = drillPages.map((f) => `  <url>\n    <loc>${ORIGIN}${f}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>yearly</changefreq>\n    <priority>0.6</priority>\n  </url>`).join('\n');
if (sm.includes('<!-- DRILL-PAGES:START -->')) {
  sm = sm.replace(/<!-- DRILL-PAGES:START -->[\s\S]*?<!-- DRILL-PAGES:END -->/, '<!-- DRILL-PAGES:START -->\n' + block + '\n  <!-- DRILL-PAGES:END -->');
} else {
  sm = sm.replace('</urlset>', '  <!-- DRILL-PAGES:START -->\n' + block + '\n  <!-- DRILL-PAGES:END -->\n</urlset>');
}
const pblock = prog.files.map((f) => `  <url>\n    <loc>${ORIGIN}${f}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.7</priority>\n  </url>`).join('\n');
if (sm.includes('<!-- PROGRAM-PAGES:START -->')) {
  sm = sm.replace(/<!-- PROGRAM-PAGES:START -->[\s\S]*?<!-- PROGRAM-PAGES:END -->/, '<!-- PROGRAM-PAGES:START -->\n' + pblock + '\n  <!-- PROGRAM-PAGES:END -->');
} else {
  sm = sm.replace('</urlset>', '  <!-- PROGRAM-PAGES:START -->\n' + pblock + '\n  <!-- PROGRAM-PAGES:END -->\n</urlset>');
}
const gblock = guideBuild.files.map((f) => `  <url>\n    <loc>${ORIGIN}${f}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.7</priority>\n  </url>`).join('\n');
if (sm.includes('<!-- GUIDE-PAGES:START -->')) {
  sm = sm.replace(/<!-- GUIDE-PAGES:START -->[\s\S]*?<!-- GUIDE-PAGES:END -->/, '<!-- GUIDE-PAGES:START -->\n' + gblock + '\n  <!-- GUIDE-PAGES:END -->');
} else {
  sm = sm.replace('</urlset>', '  <!-- GUIDE-PAGES:START -->\n' + gblock + '\n  <!-- GUIDE-PAGES:END -->\n</urlset>');
}
fs.writeFileSync(smFile, sm);
console.log(`built ${total} drills: data/drills.json, ${Object.keys(SPORTS).length - 1} sport pages, ${drillPages.length} drill pages, ${prog.count} programs, ${guideBuild.count} guides, footer, sitemap, 3D on ${v3dPages} pages`);
