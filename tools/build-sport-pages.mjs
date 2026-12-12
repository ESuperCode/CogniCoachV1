// Writes the guide pages in tools/sport-pages.mjs (called by tools/build-drills.mjs before it fills
// every sport page's drill section). A page is only (re)written when it is missing or was built here,
// so the hand-written pages of the first ten sports are never touched.
import fs from 'node:fs';
import path from 'node:path';
import sportPages from './sport-pages.mjs';

export { sportPages };
const MARK = '<!-- Built by tools/build-sport-pages.mjs from tools/sport-pages.mjs. Edit those, not this file. -->';

export function buildSportPages({ site, ORIGIN, esc, V, count }) {
  const written = [];
  for (const s of sportPages) {
    const file = path.join(site, s.page), url = ORIGIN + s.page;
    if (fs.existsSync(file) && !fs.readFileSync(file, 'utf8').includes(MARK)) continue;
    const n = count(s.key);
    const title = s.title.replace(/\b\d+ Free\b/, `${n} Free`);
    const desc = s.desc.replace(/^\d+ free\b/, `${n} free`);
    const og = `${ORIGIN}og-${s.key}.jpg`;
    const ld = { '@context': 'https://schema.org', '@graph': [
      { '@type': 'WebPage', '@id': url, url, name: title, description: desc, inLanguage: 'en',
        isPartOf: { '@type': 'WebSite', '@id': 'https://cognicoachai.com/#website', name: 'CogniCoachAI', url: ORIGIN },
        about: { '@type': 'Thing', name: `${s.name} training` }, primaryImageOfPage: og },
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'CogniCoachAI', item: ORIGIN + 'welcome.html' },
        { '@type': 'ListItem', position: 2, name: s.name, item: url }] },
      { '@type': 'FAQPage', mainEntity: s.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }
    ] };
    const html = `<!DOCTYPE html>
<html lang="en" class="clean shell">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, interactive-widget=resizes-content">
    ${MARK}
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(desc)}">
    <link rel="canonical" href="${url}">
    <meta name="robots" content="index,follow,max-image-preview:large">
    <meta name="theme-color" content="#059bff">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="CogniCoachAI">
    <meta property="og:locale" content="en_US">
    <meta property="og:url" content="${url}">
    <meta property="og:title" content="${esc(title)}">
    <meta property="og:description" content="${esc(desc)}">
    <meta property="og:image" content="${og}">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="${esc(s.name)} drills: ${n} free drills, step by step, from CogniCoachAI">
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
    <link href="styles/style.css?v=${V}" rel="stylesheet">
    <link href="styles/nav.css?v=${V}" rel="stylesheet">
    <link href="styles/sport.css?v=${V}" rel="stylesheet">
    <link href="styles/clean.css?v=${V}" rel="stylesheet">
<!-- DRILLS-LD:START -->
<!-- DRILLS-LD:END -->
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

    <main class="container sport-page" id="main" tabindex="-1">
        <nav class="sport-crumbs" aria-label="Breadcrumb"><a href="./">CogniCoachAI</a> <span aria-hidden="true">/</span> <span aria-current="page">${esc(s.name)}</span></nav>

        <header class="card sport-hero">
            <p class="sport-kicker">${esc(s.kicker)}</p>
            <h1>${esc(s.h1)}</h1>
            <p class="sport-lead">${esc(s.lead)}</p>
            <a class="btn btn-primary" href="index.html?sport=${encodeURIComponent(s.app)}">${esc(s.cta)}</a>
            <p class="sport-note"><span class="guest-only">Free. All you need is a free account. </span><a class="sport-jump" href="#drills">Browse the free drills</a></p>
        </header>

        <section class="card sport-block" aria-labelledby="focusTitle">
            <h2 id="focusTitle">What you can work on</h2>
            <ul class="sport-focus">
${s.focus.map(([b, t]) => `                <li><b>${esc(b)}</b><span>${esc(t)}</span></li>`).join('\n')}
            </ul>
        </section>

        <section class="card sport-block" aria-labelledby="planTitle">
            <h2 id="planTitle">A sample ${s.plan.reduce((a, p) => a + parseInt(p[0], 10), 0)}-minute session</h2>
            <p class="sport-sub">An example of what CogniCoachAI builds. Yours is written for your level, space and time.</p>
            <ol class="sport-plan">
${s.plan.map(([t, b, d]) => `                <li><span class="sp-time">${esc(t)}</span><div><b>${esc(b)}</b><span>${esc(d)}</span></div></li>`).join('\n')}
            </ol>
        </section>

<!-- DRILLS:START -->
<!-- DRILLS:END -->
        <section class="card sport-block" aria-labelledby="faqTitle">
            <h2 id="faqTitle">Questions</h2>
            <div class="sport-faq">
${s.faq.map(([q, a]) => `                <details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n')}
            </div>
        </section>

        <nav class="card sport-block sport-more" aria-labelledby="moreTitle">
            <h2 id="moreTitle">Other sports</h2>
            <ul></ul>
            <p class="sport-sub">Not listed? <a href="index.html">Start a session</a> and type any sport.</p>
        </nav>
    </main>
<!-- FOOTER:START -->
<!-- FOOTER:END -->

    <script src="scripts/icons.js?v=${V}"></script>
    <script src="scripts/nav.js?v=${V}"></script>
    <script src="scripts/drill-library.js?v=${V}"></script>
</body>
</html>
`;
    fs.writeFileSync(file, html);
    written.push(s.page);
  }
  return written;
}
