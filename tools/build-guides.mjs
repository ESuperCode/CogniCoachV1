// Builds the training guides from tools/guides.mjs (called by tools/build-drills.mjs):
//   CogniCoachV1/guide-<id>.html   one article per guide (Article + Breadcrumb + FAQ JSON-LD)
//   CogniCoachV1/guides.html       the list
import fs from 'node:fs';
import path from 'node:path';
import guides from './guides.mjs';
import programs from './programs.mjs';
import { pageShell } from './page-shell.mjs';

export { guides };
export const guideFile = (g) => `guide-${g.id}.html`;
const PUBLISHED = '2026-11-29';
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// share image: a sport-skill guide uses its sport's image (og-<sport>.jpg) when there is one, others the guides image
// the sport a sport-skill guide is about (from its first drill), for sorting and labelling on the hub
const SPORT_NAMES = { basketball: 'Basketball', soccer: 'Soccer', tennis: 'Tennis', football: 'Football', baseball: 'Baseball', volleyball: 'Volleyball', swimming: 'Swimming', cricket: 'Cricket',
  rugby: 'Rugby', golf: 'Golf', running: 'Running', hockey: 'Hockey', lacrosse: 'Lacrosse', softball: 'Softball', pickleball: 'Pickleball', badminton: 'Badminton' };
function sportOf(g) {
  const sp = g.drills && g.drills[0] ? g.drills[0].split(':')[0] : '';
  if (g.id === 'hitting-a-baseball' || g.id === 'fielding-ground-balls') return 'Baseball and softball';
  return SPORT_NAMES[sp] || 'Any sport';
}
let SITE_DIR = '';
function ogFor(g) {
  const sp = g.category === 'Sport skills' && g.drills && g.drills[0] ? g.drills[0].split(':')[0] : '';
  return sp && sp !== 'general' && fs.existsSync(path.join(SITE_DIR, 'og-' + sp + '.jpg')) ? 'og-' + sp + '.jpg' : 'og-guides.jpg';
}
export function buildGuides({ site, ORIGIN, lib, esc, drillFile, V, today }) {
  SITE_DIR = site;
  const mark = 'Built by tools/build-guides.mjs from tools/guides.mjs. Edit those, not this file.';
  const shell = (o) => pageShell({ ORIGIN, V, esc, mark, ...o });
  const md = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>');
  const plain = (t) => String(t).replace(/\*\*(.+?)\*\*/g, '$1').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
  const progFile = (id) => `program-${id}.html`;
  const progOf = (id) => programs.find((p) => p.id === id);
  const weeks = (p) => p.phases.reduce((a, ph) => a + ph.weeks, 0);
  const mod = new Date(today + 'T12:00:00Z');
  const updated = `${MONTHS[mod.getUTCMonth()]} ${mod.getUTCFullYear()}`;

  // ---------------------------------------------------------------- validate
  let problems = 0;
  for (const g of guides) {
    for (const ref of g.drills || []) { const [sp, id] = ref.split(':'); if (!lib[sp] || !lib[sp].some((x) => x.id === id)) { console.error(`guide ${g.id}: no drill ${ref}`); problems++; } }
    for (const id of g.programs || []) if (!progOf(id)) { console.error(`guide ${g.id}: no program ${id}`); problems++; }
    if (g.desc.length > 300) { console.error(`guide ${g.id}: description too long`); problems++; }
  }
  if (problems) process.exit(1);

  // "Ask your coach" (scripts/ask-coach.js): the box, and the pages an answer may point to
  const ASK_SCRIPTS = ['benchmarks.js', 'programs.js', 'coach-profile.js', 'ask-coach.js'];
  const askOptions = guides.map((x) => ({ id: 'g-' + x.id, title: x.short, url: guideFile(x) }))
    .concat(programs.map((p) => ({ id: 'p-' + p.id, title: p.name, url: progFile(p.id) })));
  const askData = `\n    <script type="application/json" id="askOptions">${JSON.stringify(askOptions).replace(/</g, '\\u003c')}</script>`;
  const askBox = (heading, examples) => `
        <section class="card sport-block ask-card" aria-labelledby="askTitle" data-ask-coach>
            <h2 id="askTitle">${esc(heading)}</h2>
            <p class="sport-sub">Ask anything about training, practising at home, game day, rest or food. Your coach answers in seconds, using what it knows about you.</p>
            <form class="ask-form" novalidate>
                <label class="a11y-sr-only" for="askQ">Your question</label>
                <textarea id="askQ" rows="2" maxlength="500" placeholder="e.g. What should I do today if my legs are sore?"></textarea>
                <div class="ask-row">${examples.length ? `<div class="ask-ex" role="group" aria-label="Example questions">${examples.slice(0, 3).map((q) => `<button type="button" class="ask-chip" data-ask-example>${esc(q)}</button>`).join('')}</div>` : '<div class="ask-ex"></div>'}
                <button type="submit" class="btn btn-primary ask-go">Ask</button></div>
            </form>
            <div class="ask-out" aria-live="polite"></div>
        </section>`;
  const files = [];
  for (const g of guides) {
    const file = guideFile(g), url = ORIGIN + file;
    const words = [g.lead].concat(...g.sections.map((s) => [s.h].concat(s.p || [], s.list || [], s.steps || []))).join(' ').split(/\s+/).length;
    const mins = Math.max(2, Math.round(words / 200));
    const body = g.sections.map((s, i) => `            <h2 class="dp-h2" id="s${i + 1}">${esc(s.h)}</h2>
${(s.p || []).map((t) => `            <p>${md(t)}</p>`).join('\n')}${s.list ? `\n            <ul class="guide-list">${s.list.map((t) => `<li>${md(t)}</li>`).join('')}</ul>` : ''}${s.steps ? `\n            <ol class="guide-list">${s.steps.map((t) => `<li>${md(t)}</li>`).join('')}</ol>` : ''}`).join('\n');
    const drills = (g.drills || []).map((ref) => { const [sp, id] = ref.split(':'); const d = lib[sp].find((x) => x.id === id); return `                <li><a href="${drillFile(sp, d)}"><b>${esc(d.name)}</b><span>${esc(d.focus)} · ${d.min} min · ${esc(d.level)}</span></a></li>`; });
    const progs = (g.programs || []).map(progOf).map((p) => `                <li><a href="${progFile(p.id)}"><b>${esc(p.name)}</b><span>${weeks(p)} weeks · ${p.perWeek} a week · ${esc(p.level)}</span></a></li>`);
    // more guides: the same topic first, then the rest
    // related guides: same sport first (sport skills), then the same category, then the rest
    const mySport = g.category === 'Sport skills' ? sportOf(g) : '';
    const sameSport = mySport ? guides.filter((x) => x.id !== g.id && x.category === 'Sport skills' && sportOf(x) === mySport) : [];
    const others = [...new Set(sameSport.concat(guides.filter((x) => x.id !== g.id && x.category === g.category && !mySport), guides.filter((x) => x.id !== g.id && x.category !== 'Sport skills' && (!mySport || ['Training', 'At home'].includes(x.category))), guides.filter((x) => x.id !== g.id && x.category === g.category)))].slice(0, 6);
    const ld = { '@context': 'https://schema.org', '@graph': [
      { '@type': 'Article', '@id': url + '#article', headline: g.title, description: g.desc, url, mainEntityOfPage: url, inLanguage: 'en',
        datePublished: g.published || PUBLISHED, dateModified: today, wordCount: words, image: ORIGIN + ogFor(g),
        author: { '@type': 'Organization', name: 'CogniCoachAI', url: ORIGIN },
        publisher: { '@type': 'Organization', name: 'CogniCoachAI', url: ORIGIN, logo: { '@type': 'ImageObject', url: ORIGIN + 'logo-512.png' } } },
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'CogniCoachAI', item: ORIGIN + 'welcome.html' },
        { '@type': 'ListItem', position: 2, name: 'Guides', item: ORIGIN + 'guides.html' },
        { '@type': 'ListItem', position: 3, name: g.short, item: url }] },
      { '@type': 'FAQPage', mainEntity: g.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: plain(a) } })) }
    ] };
    const main = `    <main class="container sport-page guide-page" id="main" tabindex="-1">
        <nav class="sport-crumbs" aria-label="Breadcrumb"><a href="./">CogniCoachAI</a> <span aria-hidden="true">/</span> <a href="guides.html">Guides</a> <span aria-hidden="true">/</span> <span aria-current="page">${esc(g.short)}</span></nav>

        <article class="card sport-hero guide-main">
            <p class="sport-kicker">Training guide · ${mins}-minute read</p>
            <h1>${esc(g.title)}</h1>
            <p class="sport-lead">${md(g.lead)}</p>
            <p class="guide-meta">Updated ${updated} · by CogniCoachAI</p>
${body}
            <p class="sport-note">This guide is general advice for healthy athletes. Stop if anything hurts and ask a coach or doctor.</p>
        </article>

${askBox('Ask your coach about ' + g.short.toLowerCase(), g.examples || [])}
${progs.length ? `
        <section class="card sport-block" aria-labelledby="planTitle">
            <h2 id="planTitle">Follow a plan</h2>
            <ul class="hub-list">
${progs.join('\n')}
            </ul>
        </section>
` : ''}${drills.length ? `
        <section class="card sport-block" aria-labelledby="drillTitle">
            <h2 id="drillTitle">Drills for this</h2>
            <ul class="hub-list">
${drills.join('\n')}
            </ul>
        </section>
` : ''}
        <section class="card sport-block" aria-labelledby="faqTitle">
            <h2 id="faqTitle">Questions</h2>
            <div class="sport-faq">
${g.faq.map(([q, a]) => `                <details><summary>${esc(q)}</summary><p>${md(a)}</p></details>`).join('\n')}
            </div>
        </section>

        <section class="card sport-block" aria-labelledby="moreTitle">
            <h2 id="moreTitle">More guides</h2>
            <ul class="hub-list">
${others.map((x) => `                <li><a href="${guideFile(x)}"><b>${esc(x.short)}</b><span>${esc(x.lead.split('. ')[0])}.</span></a></li>`).join('\n')}
            </ul>
        </section>
    </main>`;
    fs.writeFileSync(path.join(site, file), shell({ file, title: `${g.title} | CogniCoachAI`, desc: g.desc, og: ORIGIN + ogFor(g), ld, main: main + askData, scripts: ASK_SCRIPTS, ogType: 'article' }));
    files.push(file);
  }
  for (const f of fs.readdirSync(site)) {
    if (/^guide-[a-z0-9-]+\.html$/.test(f) && !files.includes(f) && fs.readFileSync(path.join(site, f), 'utf8').includes(mark)) fs.unlinkSync(path.join(site, f));
  }

  // ---------------------------------------------------------------- hub
  const CATS = ['Training', 'Sport skills', 'Game day', 'At home', 'Rest and recovery', 'Nutrition'];
  const CAT_TITLES = { 'Training': 'Training', 'Game day': 'Game day and tryouts', 'At home': 'Training at home', 'Rest and recovery': 'Rest, sleep and recovery', 'Nutrition': 'Food and drink' };
  const hubTitle = 'Training Guides for Athletes: Workouts, Sleep, Food, Game Day';
  const hubDesc = `${guides.length} free training guides: shooting, serving, dribbling and other skills for 16 sports, plus jumping higher, speed, home workouts, sleep and food.`;
  const hubLd = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'CollectionPage', '@id': ORIGIN + 'guides.html', url: ORIGIN + 'guides.html', name: hubTitle, description: hubDesc, inLanguage: 'en',
      isPartOf: { '@type': 'WebSite', '@id': 'https://cognicoachai.com/#website', name: 'CogniCoachAI', url: ORIGIN } },
    { '@type': 'ItemList', name: 'Training guides', numberOfItems: guides.length, itemListElement: guides.map((g, i) => ({ '@type': 'ListItem', position: i + 1, name: g.title, url: ORIGIN + guideFile(g) })) },
    { '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'CogniCoachAI', item: ORIGIN + 'welcome.html' },
      { '@type': 'ListItem', position: 2, name: 'Guides', item: ORIGIN + 'guides.html' }] }
  ] };
  const hubMain = `    <main class="container sport-page guides-hub" id="main" tabindex="-1">
        <nav class="sport-crumbs" aria-label="Breadcrumb"><a href="./">CogniCoachAI</a> <span aria-hidden="true">/</span> <span aria-current="page">Guides</span></nav>

        <section class="card sport-hero">
            <p class="sport-kicker">Free · ${guides.length} guides</p>
            <h1>Training guides</h1>
            <p class="sport-lead">Short, practical answers to the questions athletes ask most: training, home workouts, sleep, food, game day.</p>
            <button type="button" class="gd-find" data-open-search><span class="gd-find-ic" aria-hidden="true"></span><span>Find a guide: hamstrings, sleep, shooting…</span><kbd aria-hidden="true">/</kbd></button>
        </section>

        <nav class="pg-filter gd-jump" aria-label="Guide topics">
${CATS.filter((c) => guides.some((g) => g.category === c)).map((c) => `            <a class="btn-chip" href="#${c.toLowerCase().replace(/[^a-z]+/g, '-')}">${esc(CAT_TITLES[c] || c)} <span class="gd-n">${guides.filter((g) => g.category === c).length}</span></a>`).join('\n')}
        </nav>
${CATS.filter((c) => guides.some((g) => g.category === c)).map((c, i) => `
        <section class="card sport-block" id="${c.toLowerCase().replace(/[^a-z]+/g, '-')}" aria-labelledby="cat${i}">
            <h2 id="cat${i}">${esc(CAT_TITLES[c] || c)}</h2>
${c === 'Sport skills' ? `            <div class="pg-filter" data-chip-filter="#skillList" role="group" aria-label="Show sport-skill guides for">
                <button type="button" class="btn-chip" data-val="" aria-pressed="true">All sports</button>
${[...new Set(guides.filter((g) => g.category === c).map(sportOf))].sort().map((sp) => `                <button type="button" class="btn-chip" data-val="${esc(sp)}" aria-pressed="false">${esc(sp)}</button>`).join('\n')}
            </div>
            <p class="a11y-sr-only" data-chip-count aria-live="polite"></p>
` : ''}            <ul class="hub-list pg-list"${c === 'Sport skills' ? ' id="skillList"' : ''}>
${guides.filter((g) => g.category === c).map((g) => ({ g, sp: c === 'Sport skills' ? sportOf(g) : '' })).sort((a, b) => a.sp.localeCompare(b.sp)).map(({ g, sp }) => `                <li${sp ? ` data-tags="${esc(sp)}"` : ''}><a href="${guideFile(g)}">${sp ? `<span class="gd-sport">${esc(sp)}</span>` : ''}<b>${esc(g.short)}</b><span class="pg-hl">${esc(g.lead.split('. ')[0])}.</span></a></li>`).join('\n')}
            </ul>
        </section>`).join('\n')}
${askBox('Ask your coach', ['What should I do today if my legs are sore?', 'What should I eat after practice?', 'How do I get faster at home?'])}
        <section class="card sport-block" aria-labelledby="planTitle">
            <h2 id="planTitle">Want a full plan?</h2>
            <p class="sport-sub">See the free <a href="programs.html">training programs</a>, or let <a href="index.html">your AI coach</a> plan today’s session.</p>
        </section>
    </main>`;
  fs.writeFileSync(path.join(site, 'guides.html'), shell({ gate: true, file: 'guides.html', title: hubTitle, desc: hubDesc, og: ORIGIN + 'og-guides.jpg', ld: hubLd, main: hubMain + askData, scripts: ASK_SCRIPTS }));
  return { files, count: guides.length };
}
