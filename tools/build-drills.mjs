// Builds the drill library from tools/drills/*.mjs:
//   1. CogniCoachV1/data/drills.json          the app's offline fallback (scripts/drill-fallback.js) and the hub search
//   2. each sport guide page                   a "Free <sport> drills" section + ItemList structured data (between markers)
//   3. CogniCoachV1/drills.html                the searchable drill library hub (whole file)
//   4. a site footer on every page             links to the library, every sport guide, About and Contact (between markers)
//   5. CogniCoachV1/../sitemap? no: CogniCoachV1/sitemap.xml gets drills.html and today's lastmod for the pages it touched
// Run from the repo root:  node tools/build-drills.mjs     (re-run after editing any drill)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import part1 from './drills/part1.mjs';
import part2 from './drills/part2.mjs';
import part3 from './drills/part3.mjs';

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
  general: { name: 'Any sport', page: 'drills.html' }
};
const lib = { ...part1, ...part2, ...part3 };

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
    <a class="btn btn-primary dc-train" href="${esc(trainUrl(sport, d))}">Train this in a session</a>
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
    itemListElement: drills.map((d, i) => ({ '@type': 'ListItem', position: i + 1, name: d.name, url: pageUrl + '#drill-' + d.id }))
  }, null, 1)}
    </script>`;
}

// ------------------------------------------------------------------ 2. sport pages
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
            <p class="sport-sub">More sports and drills for any sport: <a href="drills.html">the full drill library</a>.</p>
        </section>`;
  html = replaceBetween(html, '<!-- DRILLS:START -->', '<!-- DRILLS:END -->', section, '        <section class="card sport-block" aria-labelledby="faqTitle">');
  if (!html.includes('scripts/drill-library.js')) {
    html = html.replace(/(<script src="scripts\/nav\.js\?v=(\w+)"><\/script>)/, '$1\n    <script src="scripts/drill-library.js?v=$2"></script>');
  }
  html = replaceBetween(html, '<!-- DRILLS-LD:START -->', '<!-- DRILLS-LD:END -->', itemListLd(sport, drills, ORIGIN + meta.page), '</head>');
  fs.writeFileSync(file, html);
  touched.add(meta.page);
}

// ------------------------------------------------------------------ 3. hub page
const hubTitle = 'Free Sports Drills Library: Step-by-Step Drills for 10 Sports | CogniCoachAI';
const hubDesc = 'Over 100 free sports drills with steps, coaching cues and easier and harder versions: basketball, soccer, tennis, football, baseball, volleyball, swimming, cricket, rugby, golf and any sport.';
const total = Object.values(lib).reduce((a, d) => a + d.length, 0);
const hubSports = Object.entries(SPORTS).map(([sport, meta]) => {
  const drills = lib[sport];
  if (sport === 'general') {
    return `        <section class="card sport-block hub-sport" data-sport="${sport}" aria-labelledby="hub-${sport}">
            <h2 id="hub-${sport}">Drills for any sport</h2>
            <p class="sport-sub">Speed, strength, endurance and skill drills that work for every athlete.</p>
            <div class="drill-list">
${drills.map((d) => card(sport, d, false)).join('\n')}
            </div>
        </section>`;
  }
  return `        <section class="card sport-block hub-sport" data-sport="${sport}" aria-labelledby="hub-${sport}">
            <h2 id="hub-${sport}"><a href="${meta.page}#drills">${meta.name} drills</a></h2>
            <ul class="hub-list">
${drills.map((d) => `                <li data-gear="${esc(d.gear)}" data-text="${esc((d.name + ' ' + d.focus + ' ' + d.gear + ' ' + d.muscles.join(' ')).toLowerCase())}"><a href="${meta.page}#drill-${d.id}"><b>${esc(d.name)}</b><span>${esc(d.focus)} · ${d.min} min · ${esc(d.level)}</span></a></li>`).join('\n')}
            </ul>
        </section>`;
}).join('\n');
const sportChips = ['<button type="button" class="adapt-chip" data-sport-filter="" aria-pressed="true">All sports</button>']
  .concat(Object.entries(SPORTS).map(([s, m]) => `<button type="button" class="adapt-chip" data-sport-filter="${s}" aria-pressed="false">${esc(m.name)}</button>`)).join('');
const hubLd = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'CollectionPage', '@id': ORIGIN + 'drills.html', url: ORIGIN + 'drills.html', name: hubTitle, description: hubDesc, inLanguage: 'en',
      isPartOf: { '@type': 'WebSite', '@id': 'https://cognicoachai.com/#website', name: 'CogniCoachAI', url: ORIGIN } },
    { '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'CogniCoachAI', item: ORIGIN },
      { '@type': 'ListItem', position: 2, name: 'Drill library', item: ORIGIN + 'drills.html' }] }
  ]
};
const hubTemplate = fs.readFileSync(path.join(here, 'drills-hub.template.html'), 'utf8');
const V = (/styles\/style\.css\?v=([\w]+)/.exec(fs.readFileSync(path.join(site, 'index.html'), 'utf8')) || [])[1] || '1';
const hub = hubTemplate
  .replaceAll('{{TITLE}}', esc(hubTitle)).replaceAll('{{DESC}}', esc(hubDesc)).replaceAll('{{TOTAL}}', String(total)).replaceAll('{{V}}', V)
  .replace('{{LD}}', JSON.stringify(hubLd, null, 1)).replace('{{CHIPS}}', sportChips).replace('{{SPORTS}}', hubSports);
fs.writeFileSync(path.join(site, 'drills.html'), hub);
touched.add('drills.html');

// ------------------------------------------------------------------ 4. footer on every page
const footer = `    <footer class="site-footer">
        <div class="sf-inner">
            <div class="sf-brand"><b>CogniCoachAI</b><p>A free AI sports coach: it plans every drill so you can focus on training.</p>
                <div class="sf-install" data-install-wrap hidden><button type="button" class="btn-chip" data-install-app hidden>Install the app</button><p data-install-ios hidden>Add it to your home screen: tap Share, then Add to Home Screen.</p></div></div>
            <nav class="sf-col" aria-label="Sports"><h2>Sports</h2><ul>${Object.entries(SPORTS).filter(([s]) => s !== 'general').map(([, m]) => `<li><a href="${m.page}">${m.name}</a></li>`).join('')}</ul></nav>
            <nav class="sf-col" aria-label="CogniCoachAI"><h2>CogniCoachAI</h2><ul><li><a href="index.html">Start training</a></li><li><a href="drills.html">Drill library</a></li><li><a href="competition.html">Competition Mode</a></li><li><a href="about.html">About</a></li><li><a href="contact.html">Contact</a></li></ul></nav>
        </div>
        <p class="sf-small">Free, no account needed. Drills are for healthy athletes; stop if anything hurts and ask a coach or doctor.</p>
    </footer>`;
for (const f of fs.readdirSync(site).filter((f) => f.endsWith('.html'))) {
  const file = path.join(site, f);
  let html = fs.readFileSync(file, 'utf8');
  if (!html.includes('</main>')) continue;
  html = replaceBetween(html, '<!-- FOOTER:START -->', '<!-- FOOTER:END -->', footer, '</main>', 'after');
  fs.writeFileSync(file, html);
}

// ------------------------------------------------------------------ 5. sitemap
const smFile = path.join(site, 'sitemap.xml');
let sm = fs.readFileSync(smFile, 'utf8');
if (!sm.includes(ORIGIN + 'drills.html')) {
  sm = sm.replace('</urlset>', `  <url>\n    <loc>${ORIGIN}drills.html</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.8</priority>\n  </url>\n</urlset>`);
}
for (const page of touched) {
  const loc = `<loc>${ORIGIN}${page}</loc>`;
  sm = sm.replace(new RegExp(loc.replace(/[.?]/g, '\\$&') + '\\s*<lastmod>[^<]*</lastmod>'), `${loc}\n    <lastmod>${today}</lastmod>`);
}
fs.writeFileSync(smFile, sm);
console.log(`built ${total} drills: data/drills.json, ${touched.size - 1} sport pages, drills.html, footer, sitemap`);
