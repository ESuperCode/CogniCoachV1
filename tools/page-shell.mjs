// The page around generated content pages (programs, guides): head with SEO tags and JSON-LD,
// the site's styles, the nav and animated background, then `main` and the scripts.
// Sign-in gate for the app pages: a visitor who is not signed in goes to the landing page (welcome.html),
// which sends them back here (?next=) after signing in. Content pages (guides, drills, sport and program
// pages) stay open so search engines and visitors from search can read them. If storage is blocked the
// page is left open (the account could not work there anyway).
// The same line is in the hand-written app pages: index, dashboard, arena, competition, timer.
export const GATE = `<script>/* sign-in gate */(function(){try{var s=JSON.parse(localStorage.getItem('cognicoach-account')||'null');document.documentElement.setAttribute('data-gate','');if(!s||!s.token){document.documentElement.style.visibility='hidden';location.replace('welcome.html?'+(localStorage.getItem('cognicoach-guest')?'guest=1&':'')+'next='+encodeURIComponent((location.pathname.split('/').pop()||'index.html')+location.search+location.hash));}}catch(e){}})();</script>`;

export function pageShell({ ORIGIN, V, esc, mark, file, title, desc, og, ld, main, scripts, ogType = 'website', gate = false }) {
  return `<!DOCTYPE html>
<html lang="en" class="clean shell">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, interactive-widget=resizes-content">
${gate ? '    ' + GATE + '\n' : ''}    <!-- ${mark} -->
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(desc)}">
    <link rel="canonical" href="${ORIGIN}${file}">
    <meta name="robots" content="${gate ? 'noindex,follow' : 'index,follow,max-image-preview:large'}">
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
    <link rel="preload" href="assets/fonts/orbitron-latin.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="preload" href="assets/fonts/space-mono-400-latin.woff2" as="font" type="font/woff2" crossorigin>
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
}
