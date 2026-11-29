// Builds the training program pages from tools/programs.mjs (called by tools/build-drills.mjs):
//   CogniCoachV1/data/programs.json      the list the Dashboard suggests from (scripts/programs.js)
//   CogniCoachV1/program-<id>.html        one page per program, with the plan the app enrols you in
//   CogniCoachV1/programs.html            the hub
import fs from 'node:fs';
import path from 'node:path';
import programs from './programs.mjs';

export { programs };

export function programFile(p) { return `program-${p.id}.html`; }
export function weeksOf(p) { return p.phases.reduce((a, ph) => a + ph.weeks, 0); }
export function fitsSport(p, sport) { return p.sport === sport || (p.sport === 'any' && (!p.fits || p.fits.includes(sport))); }

export function buildPrograms({ site, ORIGIN, SPORTS, lib, esc, drillFile, V, today }) {
  // the tests a program measures come from scripts/benchmarks.js (id -> name)
  const TEST_NAMES = {};
  for (const m of fs.readFileSync(path.join(site, 'scripts', 'benchmarks.js'), 'utf8').matchAll(/\{ id: '([a-z0-9-]+)', name: '([^']+)'/g)) TEST_NAMES[m[1]] = m[2];
  // ---------------------------------------------------------------- validate
  let problems = 0;
  const bad = (m) => { console.error('program: ' + m); problems++; };
  const ids = new Set();
  for (const p of programs) {
    if (!/^[a-z0-9-]+$/.test(p.id) || ids.has(p.id)) bad(`${p.id}: bad or duplicate id`);
    ids.add(p.id);
    if (p.sport !== 'any' && !SPORTS[p.sport]) bad(`${p.id}: unknown sport ${p.sport}`);
    for (const k of ['name', 'headline', 'summary', 'who', 'gear', 'level']) if (!p[k]) bad(`${p.id}: missing ${k}`);
    for (const t of p.tests || []) if (!TEST_NAMES[t]) bad(`${p.id}: unknown test ${t}`);
    for (const ph of p.phases) {
      if (ph.days.length !== p.perWeek) bad(`${p.id} / ${ph.name}: ${ph.days.length} days, perWeek is ${p.perWeek}`);
      for (const d of ph.days) {
        if (!d.title || !d.focus || !d.minutes || !d.work || !d.work.length) bad(`${p.id} / ${ph.name}: incomplete day ${d.title}`);
        for (const ref of d.drills || []) {
          const [sp, id] = ref.split(':');
          if (!lib[sp] || !lib[sp].some((x) => x.id === id)) bad(`${p.id} / ${d.title}: no drill ${ref}`);
        }
      }
    }
  }
  if (problems) { console.error(problems + ' program problem(s)'); process.exit(1); }

  const sportName = (p) => (p.sport === 'any' ? '' : SPORTS[p.sport].name);
  const drillOf = (ref) => { const [sp, id] = ref.split(':'); return { sport: sp, d: lib[sp].find((x) => x.id === id) }; };
  const minutesRange = (p) => {
    const m = p.phases.flatMap((ph) => ph.days.map((d) => d.minutes));
    const lo = Math.min(...m), hi = Math.max(...m);
    return lo === hi ? `${lo} min` : `${lo} to ${hi} min`;
  };
  const weekSpan = (start, n) => (n === 1 ? `Week ${start}` : `Weeks ${start} to ${start + n - 1}`);
  // what the app saves when you enrol (no page-only text)
  const appDef = (p) => ({
    id: p.id, name: p.name, sport: sportName(p), perWeek: p.perWeek, page: programFile(p), tests: p.tests || [],
    phases: p.phases.map((ph) => ({ name: ph.name, weeks: ph.weeks, days: ph.days.map((d) => {
      const o = { title: d.title, focus: d.focus, minutes: d.minutes, work: d.work };
      if (d.timer) o.timer = d.timer;
      return o;
    }) }))
  });

  // ---------------------------------------------------------------- shared page shell
  const shell = ({ file, title, desc, og, ld, main, scripts, ogType = 'website' }) => `<!DOCTYPE html>
<html lang="en" class="clean">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, interactive-widget=resizes-content">
    <!-- Built by tools/build-programs.mjs from tools/programs.mjs. Edit those, not this file. -->
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(desc)}">
    <link rel="canonical" href="${ORIGIN}${file}">
    <meta name="robots" content="index,follow,max-image-preview:large">
    <meta name="theme-color" content="#059bff">
    <meta property="og:type" content="${ogType}">
    <meta property="og:site_name" content="CogniCoachAI">
    <meta property="og:url" content="${ORIGIN}${file}">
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
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Orbitron:wght@400;500;700;900&family=Space+Mono:wght@400;700&display=swap" rel="stylesheet">
    <link href="styles/style.css?v=${V}" rel="stylesheet">
    <link href="styles/nav.css?v=${V}" rel="stylesheet">
    <link href="styles/sport.css?v=${V}" rel="stylesheet">
    <link href="styles/clean.css?v=${V}" rel="stylesheet">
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

${main}

    <script src="scripts/icons.js?v=${V}"></script>
    <script src="scripts/nav.js?v=${V}"></script>
${scripts.map((s) => `    <script src="scripts/${s}?v=${V}"></script>`).join('\n')}
</body>
</html>
`;

  const GENERIC_FAQ = [
    ['What if I miss a session?', 'Nothing breaks. The program counts sessions, not days, so you simply do the next one when you can. Try to keep a rest day between hard sessions.'],
    ['Can I do it alongside team practice?', 'Yes. Put program sessions on lighter days and not the day before a game. Add your game date in Your week on the Dashboard and your coach makes the day before short and sharp.'],
    ['Do I need an account or equipment?', 'No account: your progress is saved on this device. Most sessions need little or no equipment; the list above says what helps.']
  ];

  // ---------------------------------------------------------------- one page per program
  const files = [];
  for (const p of programs) {
    const file = programFile(p), url = ORIGIN + file;
    const W = weeksOf(p), sp = sportName(p);
    const h1 = `${W}-Week ${p.name}`;
    const title = `Free ${W}-Week ${p.name} (${p.perWeek} Days a Week) | CogniCoachAI`;
    const desc = `${p.headline}: ${p.summary}`.slice(0, 300);
    const og = ORIGIN + (p.sport === 'any' ? 'og-programs.jpg' : `og-${p.sport}.jpg`);
    const faq = (p.faq || []).concat(GENERIC_FAQ);
    let wk = 1;
    const phaseHtml = p.phases.map((ph, pi) => {
      const span = weekSpan(wk, ph.weeks); wk += ph.weeks;
      const days = ph.days.map((d, di) => {
        const links = (d.drills || []).map(drillOf).map(({ sport, d: x }) => `<a href="${drillFile(sport, x)}">${esc(x.name)}</a>`);
        return `                <li class="pg-day">
                    <h3><span class="pg-dn">Day ${di + 1}</span> ${esc(d.title)} <span class="pg-min">${d.minutes} min</span></h3>
                    <ul class="pg-work">${d.work.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>
${links.length ? `                    <p class="pg-drills">Drills: ${links.join(', ')}</p>\n` : ''}${d.timer ? `                    <p class="pg-drills"><a href="timer.html?work=${d.timer.work}&amp;rest=${d.timer.rest}&amp;rounds=${d.timer.rounds}">Open the interval timer set to ${d.timer.work}/${d.timer.rest} x ${d.timer.rounds}</a></p>\n` : ''}                </li>`;
      }).join('\n');
      return `        <section class="card sport-block pg-phase" aria-labelledby="ph${pi + 1}">
            <h2 id="ph${pi + 1}">${span}: ${esc(ph.name)}</h2>
            <p class="sport-sub">${esc(ph.about)}${ph.weeks > 1 ? ` Do these ${p.perWeek} sessions each week.` : ''}</p>
            <ol class="pg-days">
${days}
            </ol>
        </section>`;
    }).join('\n');
    wk = 1;
    const phaseList = p.phases.map((ph) => { const s = weekSpan(wk, ph.weeks); wk += ph.weeks; return `<li><b>${s}: ${esc(ph.name)}</b><span>${esc(ph.about)}</span></li>`; }).join('');
    const others = programs.filter((x) => x.id !== p.id && (x.sport === 'any' || x.sport === p.sport || p.sport === 'any')).slice(0, 4);
    const ld = { '@context': 'https://schema.org', '@graph': [
      { '@type': 'ExercisePlan', '@id': url + '#plan', name: h1, description: p.summary, url, isAccessibleForFree: true,
        activityFrequency: `${p.perWeek} sessions per week for ${W} weeks`, activityDuration: `PT${Math.max(...p.phases.flatMap((ph) => ph.days.map((d) => d.minutes)))}M`,
        exerciseType: [...new Set(p.phases.flatMap((ph) => ph.days.map((d) => d.focus)))].slice(0, 6).join(', '),
        audience: { '@type': 'PeopleAudience', audienceType: p.who },
        provider: { '@type': 'Organization', name: 'CogniCoachAI', url: ORIGIN } },
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'CogniCoachAI', item: ORIGIN },
        { '@type': 'ListItem', position: 2, name: 'Training programs', item: ORIGIN + 'programs.html' },
        { '@type': 'ListItem', position: 3, name: p.name, item: url }] },
      { '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }
    ] };
    const data = JSON.stringify(appDef(p)).replace(/</g, '\\u003c');
    const main = `    <main class="container sport-page program-page" id="main" tabindex="-1">
        <nav class="sport-crumbs" aria-label="Breadcrumb"><a href="./">CogniCoachAI</a> <span aria-hidden="true">/</span> <a href="programs.html">Training programs</a> <span aria-hidden="true">/</span> <span aria-current="page">${esc(p.name)}</span></nav>

        <article class="card sport-hero pg-hero" data-program-box>
            <p class="sport-kicker">Free training program · ${sp ? esc(sp) : 'Any sport'}</p>
            <h1>${esc(h1)}</h1>
            <p class="sport-lead"><b>${esc(p.headline)}.</b> ${esc(p.summary)}</p>
            <ul class="dp-facts">
                <li><b>${W} weeks</b><span>Length</span></li>
                <li><b>${p.perWeek} a week</b><span>Sessions</span></li>
                <li><b>${minutesRange(p)}</b><span>Each session</span></li>
                <li><b>${esc(p.level)}</b><span>Level</span></li>
            </ul>
            <div class="pg-start">
                <button type="button" class="btn btn-primary" data-program-enroll>Start this program</button>
                <a class="btn btn-primary" data-program-go href="index.html" hidden>Start session 1</a>
                <p class="pg-status" data-program-status aria-live="polite">Free, no account needed. Your coach plans every session from it and adjusts to how you feel.</p>
            </div>
            <p class="pg-who"><b>Who it is for:</b> ${esc(p.who)}</p>
            <p class="pg-who"><b>Equipment:</b> ${esc(p.gear)}</p>
        </article>

        <section class="card sport-block" aria-labelledby="howTitle">
            <h2 id="howTitle">How it works</h2>
            <ol class="pg-phases">${phaseList}</ol>
            <p class="sport-sub">Start it here and your coach follows it: Train shows the next session, every drill is built around its key work, and the session adapts to how you feel that day. Or follow it on your own with the drill links below.</p>
        </section>

${phaseHtml}
${(p.tests || []).length ? `
        <section class="card sport-block" aria-labelledby="testTitle">
            <h2 id="testTitle">Measure your progress</h2>
            <p class="sport-sub">Test yourself before session 1 and again in the last week: ${p.tests.map((t) => `<b>${esc(TEST_NAMES[t].toLowerCase())}</b>`).join(' and ').replace(/ and (?=[^]*? and )/g, ', ')}. Log your results on your Dashboard (Stats, Your tests) and it shows how far you have come.</p>
        </section>
` : ''}
        <section class="card sport-block" aria-labelledby="faqTitle">
            <h2 id="faqTitle">Questions</h2>
            <div class="sport-faq">
${faq.map(([q, a]) => `                <details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n')}
            </div>
            <p class="sport-note">Programs are for healthy athletes. Stop if anything hurts and ask a coach or doctor.</p>
        </section>

        <section class="card sport-block" aria-labelledby="moreTitle">
            <h2 id="moreTitle">More programs</h2>
            <ul class="hub-list">
${others.map((x) => `                <li><a href="${programFile(x)}"><b>${esc(x.name)}</b><span>${weeksOf(x)} weeks · ${x.perWeek} a week · ${esc(x.level)}</span></a></li>`).join('\n')}
            </ul>
            <p class="sport-sub">See <a href="programs.html">all training programs</a>, the <a href="drills.html">drill library</a> or the free <a href="timer.html">interval timer</a>.</p>
        </section>
    </main>
    <script type="application/json" id="programData">${data}</script>`;
    fs.writeFileSync(path.join(site, file), shell({ file, title, desc, og, ld, main, scripts: ['programs.js'], ogType: 'article' }));
    files.push(file);
  }
  // remove pages of programs that no longer exist (only files this script built)
  for (const f of fs.readdirSync(site)) {
    if (/^program-[a-z0-9-]+\.html$/.test(f) && !files.includes(f)) {
      if (fs.readFileSync(path.join(site, f), 'utf8').includes('Built by tools/build-programs.mjs')) fs.unlinkSync(path.join(site, f));
    }
  }

  // ---------------------------------------------------------------- data for the app
  fs.writeFileSync(path.join(site, 'data', 'programs.json'), JSON.stringify({ version: today, programs: programs.map((p) => ({
    id: p.id, name: p.name, sport: sportName(p), level: p.level, weeks: weeksOf(p), perWeek: p.perWeek, headline: p.headline, page: programFile(p)
  })) }) + '\n');

  // ---------------------------------------------------------------- hub
  const hubTitle = 'Free Training Programs for Athletes: Vertical Jump, Speed, Preseason and More | CogniCoachAI';
  const sportsWithPlans = [...new Set(programs.filter((x) => x.sport !== 'any').map((x) => SPORTS[x.sport].name.toLowerCase()))];
  const hubDesc = `${programs.length} free 4 to 6 week training programs: first 5K, vertical jump, speed and agility, preseason conditioning, beginner, in-season, and plans for ${sportsWithPlans.slice(0, -1).join(', ')} and ${sportsWithPlans.slice(-1)}. Your AI coach builds every session from the plan.`;
  const item = (x) => `                <li class="pg-item"><a href="${programFile(x)}"><b>${esc(x.name)}</b><span class="pg-hl">${esc(x.headline)}</span><span>${weeksOf(x)} weeks · ${x.perWeek} a week · ${esc(x.level)}${x.sport === 'any' ? '' : ' · ' + esc(SPORTS[x.sport].name)}</span></a></li>`;
  const anyP = programs.filter((x) => x.sport === 'any'), sportP = programs.filter((x) => x.sport !== 'any');
  const hubLd = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'CollectionPage', '@id': ORIGIN + 'programs.html', url: ORIGIN + 'programs.html', name: hubTitle, description: hubDesc, inLanguage: 'en',
      isPartOf: { '@type': 'WebSite', '@id': 'https://cognicoachai.com/#website', name: 'CogniCoachAI', url: ORIGIN } },
    { '@type': 'ItemList', name: 'Free training programs', numberOfItems: programs.length,
      itemListElement: programs.map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x.name, url: ORIGIN + programFile(x) })) },
    { '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'CogniCoachAI', item: ORIGIN },
      { '@type': 'ListItem', position: 2, name: 'Training programs', item: ORIGIN + 'programs.html' }] }
  ] };
  const hubMain = `    <main class="container sport-page programs-hub" id="main" tabindex="-1">
        <nav class="sport-crumbs" aria-label="Breadcrumb"><a href="./">CogniCoachAI</a> <span aria-hidden="true">/</span> <span aria-current="page">Training programs</span></nav>

        <section class="card sport-hero">
            <p class="sport-kicker">Free · ${programs.length} programs</p>
            <h1>Training programs</h1>
            <p class="sport-lead">Pick a 4 to 6 week plan. Your AI coach builds every session from it, adjusts to how you feel each day, and tracks your progress. Free, no account needed.</p>
            <p class="pg-status pg-hub-on" data-program-hub hidden></p>
        </section>

        <section class="card sport-block" aria-labelledby="anyTitle">
            <h2 id="anyTitle">For any sport</h2>
            <ul class="hub-list pg-list">
${anyP.map(item).join('\n')}
            </ul>
        </section>

        <section class="card sport-block" aria-labelledby="sportTitle">
            <h2 id="sportTitle">Sport programs</h2>
            <ul class="hub-list pg-list">
${sportP.map(item).join('\n')}
            </ul>
            <p class="sport-sub">Want something else? Tell <a href="index.html">your coach</a> your goal and it plans each session for you, or browse the <a href="drills.html">drill library</a>.</p>
        </section>
    </main>`;
  fs.writeFileSync(path.join(site, 'programs.html'), shell({ file: 'programs.html', title: hubTitle, desc: hubDesc, og: ORIGIN + 'og-programs.jpg', ld: hubLd, main: hubMain, scripts: ['programs.js'] }));
  return { files, count: programs.length };
}
