// ==========================================================================
// Shared site navigation — a custom element (<site-nav></site-nav>).
//
// This is the ONE place the nav's markup and behavior live. To use it on a
// page, just drop <site-nav></site-nav> wherever the header should go and
// include this script — no copy-pasting the nav's HTML into every file.
//
// Behavior: slides out of view on scroll-down, fades back in on scroll-up
// or near the top of the page, and highlights whichever link matches the
// current page's filename.
// ==========================================================================

// Display preferences (scripts/a11y.js) go on <html> right away so the page doesn't flash.
(function applyA11yPrefsEarly() {
    try {
        const p = JSON.parse(localStorage.getItem('cognicoach-a11y') || '{}') || {};
        const h = document.documentElement;
        if (p.textSize === 'large') h.classList.add('a11y-text-lg');
        if (p.textSize === 'xlarge') h.classList.add('a11y-text-xl');
        if (p.contrast) h.classList.add('a11y-contrast');
        if (p.easyRead) h.classList.add('a11y-easy-read');
        const osReduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (p.motion === 'reduce' || ((!p.motion || p.motion === 'auto') && osReduce)) h.classList.add('a11y-reduce-motion');
    } catch (e) {}
    // signed in on this device: hide notes meant for visitors (e.g. "All you need is a free account")
    try { const acc = JSON.parse(localStorage.getItem('cognicoach-account') || 'null'); if (acc && acc.token) document.documentElement.classList.add('signed-in'); } catch (e) {}
    // The clean look (styles/clean.css, scripts/clean.js) is the default; ?classic=1 switches back to the
    // old look for comparison (remembered on this device), ?classic=0 returns to the clean one.
    try {
        const q = new URLSearchParams(location.search).get('classic');
        if (q === '1') localStorage.setItem('cognicoach-classic', '1');
        if (q === '0') localStorage.removeItem('cognicoach-classic');
        if (localStorage.getItem('cognicoach-classic') === '1') document.documentElement.classList.remove('clean');
        else document.documentElement.classList.add('clean');
    } catch (e) { document.documentElement.classList.add('clean'); }
    // The app shell (sidebar on computers, bottom tabs + More on phones) is the default;
    // ?shell=0 switches back to the top bar for comparison (remembered), ?shell=1 returns.
    try {
        const q = new URLSearchParams(location.search).get('shell');
        if (q === '0') localStorage.setItem('cognicoach-shell-off', '1');
        if (q === '1') localStorage.removeItem('cognicoach-shell-off');
        // pages ship with class="clean shell" so the layout is right from the first paint; opting out removes it
        const on = localStorage.getItem('cognicoach-shell-off') !== '1' && document.documentElement.classList.contains('clean');
        document.documentElement.classList.toggle('shell', on);
    } catch (e) { document.documentElement.classList.add('shell'); }
})();

// The app shell's sections. `match` = other pages that belong to the section.
const SHELL_SECTIONS = [
    { group: '', items: [
        { href: 'index.html', label: 'Workout', icon: 'play', match: /^(index\.html)?$/ },
        { href: 'programs.html', label: 'Programs', icon: 'calendar', match: /^programs?[.-]/ },
        { href: 'dashboard.html', label: 'Dashboard', icon: 'trend-up', match: /^dashboard/ },
        { href: 'guides.html', label: 'Guides', icon: 'idea', match: /^guides?[.-]/ }
    ] }
];
const SHELL_SPORTS = [['basketball-drills.html', 'Basketball'], ['soccer-training.html', 'Soccer'], ['tennis-workout.html', 'Tennis'], ['football-drills.html', 'Football'],
    ['baseball-practice.html', 'Baseball'], ['volleyball-training.html', 'Volleyball'], ['swimming-training.html', 'Swimming'], ['cricket-practice.html', 'Cricket'],
    ['rugby-training.html', 'Rugby'], ['golf-training.html', 'Golf'], ['running-training.html', 'Running'], ['hockey-training.html', 'Hockey'],
    ['lacrosse-drills.html', 'Lacrosse'], ['softball-practice.html', 'Softball'], ['pickleball-drills.html', 'Pickleball'], ['badminton-drills.html', 'Badminton']];
// Phones: the name in the top bar and where its back arrow goes (sub-pages only; drill pages
// go back to their sport, read from the page's breadcrumb once it has loaded).
function shellPage(path) {
    const roots = { 'index.html': 'Workout', 'programs.html': 'Programs', 'guides.html': 'Guides', 'dashboard.html': 'Dashboard', 'about.html': 'About', 'contact.html': 'Contact' };
    if (roots[path]) return { title: roots[path] };
    const sport = SHELL_SPORTS.find(([h]) => h === path);
    if (sport) return { title: sport[1] };
    if (/^program-/.test(path)) return { title: 'Program', back: ['programs.html', 'Programs'] };
    if (/^guide-/.test(path)) return { title: 'Guide', back: ['guides.html', 'Guides'] };
    if (/^drill-/.test(path)) return { title: 'Drill', back: ['programs.html', 'Back'] };
    return { title: 'CogniCoachAI' };
}
function shellIcon(name, size) { return window.CogniIcons ? window.CogniIcons.svg(name, { size: size || 20 }) : ''; }

const NAV_LINKS = [
    { href: 'index.html', label: 'CogniCoachAI', brand: true },
    { href: 'dashboard.html', label: 'Dashboard' },
    { href: 'programs.html', label: 'Programs' },
    { href: 'guides.html', label: 'Guides' },
    { href: 'about.html', label: 'About Us' },
    { href: 'contact.html', label: 'Contact' }
];

class SiteNav extends HTMLElement {
    connectedCallback() {
        this.classList.add('site-nav');
        this.id = 'siteNav';
        if (document.documentElement.classList.contains('shell')) { this.renderShell(); this.addBottomTabs(); return; }
        const linkHtml = link => {
            const classes = 'site-nav-link' + (link.brand ? ' site-nav-brand' : '');
            const logo = link.brand
                ? `<img src="logo-48.webp" width="48" height="48" alt="" class="site-nav-logo" decoding="async" onerror="this.style.display='none'">`
                : '';
            return `<a href="${link.href}" class="${classes}"${link.brand ? ` aria-label="${link.label}"` : ''}>${logo}<span class="site-nav-text">${link.label}</span></a>`;
        };
        // Brand, then the page links (a drop-down "Menu" on small screens), then display settings + account.
        this.innerHTML = linkHtml(NAV_LINKS[0]) +
            '<button type="button" class="nav-menu-btn" id="navMenuBtn" aria-label="Menu" aria-expanded="false" aria-controls="navLinks">' +
            '<span class="nav-menu-bars" aria-hidden="true"><i></i><i></i><i></i></span><span class="nav-menu-text">Menu</span></button>' +
            '<div class="site-nav-links" id="navLinks">' + NAV_LINKS.slice(1).map(linkHtml).join('') + '</div>' +
            '<div class="nav-account" id="navAccount"></div>';

        this.highlightCurrentPage();
        this.addBottomTabs();
        loadSiteExtras();
        this.wireScrollBehavior();
        this.wireMenu();
    }

    // ------------------------------------------------------------------ the app shell
    // Computers (> 900px): this element is a sidebar with every section, search, Ask your coach,
    // display settings and the account. Phones: a top bar with the page's name (and a back arrow on
    // sub-pages), search, settings and account, plus a floating dock: Workout / Programs / Coach /
    // Dashboard / Menu. Coach opens Ask your coach over any page; Menu explains every part of the
    // app (scripts/app-shell.js).
    renderShell() {
        const path = window.location.pathname.split('/').pop() || 'index.html';
        const isSport = SHELL_SPORTS.some(([h]) => h === path);
        const page = shellPage(path);
        const link = (it) => {
            const on = it.match.test(path);
            return `<a href="${it.href}" class="site-nav-link sn-item${on ? ' active' : ''}"${on ? ' aria-current="page"' : ''}>${shellIcon(it.icon, 20)}<span class="site-nav-text">${it.label}</span></a>`;
        };
        this.classList.add('shell-nav');
        if (page.back) this.classList.add('has-back');
        this.innerHTML =
            `<button type="button" class="sn-burger" id="navMenuBtn" aria-label="Menu" aria-expanded="false" aria-controls="navDrawer"><span class="sn-burger-bars" aria-hidden="true"><i></i><i></i><i></i></span></button>` +
            (page.back ? `<a href="${page.back[0]}" class="sn-back" data-back>${shellIcon('chevron-right', 22)}<span class="sn-back-text">${page.back[1]}</span></a>` : '') +
            `<a href="index.html" class="site-nav-link site-nav-brand" aria-label="CogniCoachAI home"><img src="logo-48.webp" width="48" height="48" alt="" class="site-nav-logo" decoding="async" onerror="this.style.display='none'"><span class="site-nav-text">CogniCoachAI</span></a>` +
            `<span class="sn-title" aria-hidden="true">${page.title}</span>` +
            `<button type="button" class="sn-search" data-open-search aria-label="Search or ask your coach">${shellIcon('search', 18)}<span class="sn-search-text">Search</span><kbd class="sn-kbd" aria-hidden="true">/</kbd></button>` +
            `<button type="button" class="sn-coach" data-open-coach><span class="sn-coach-dot" aria-hidden="true">${shellIcon('message', 16)}</span><span>Ask your coach</span></button>` +
            `<div class="site-nav-links sn-groups" id="navLinks">` +
            SHELL_SECTIONS.map((g) => `<div class="sn-group">${g.group ? `<p class="sn-group-label">${g.group}</p>` : ''}${g.items.map(link).join('')}</div>`).join('') +
            `<details class="sn-group sn-sports"${isSport ? ' open' : ''}><summary class="sn-group-label sn-summary">Sports${shellIcon('chevron-down', 14)}</summary><div class="sn-sport-list">` +
            SHELL_SPORTS.map(([h, l]) => `<a href="${h}" class="sn-sport${h === path ? ' active' : ''}"${h === path ? ' aria-current="page"' : ''}>${l}</a>`).join('') + `</div></details>` +
            `<div class="sn-group sn-small"><a href="about.html" class="sn-mini${path === 'about.html' ? ' active' : ''}">About</a><a href="contact.html" class="sn-mini${path === 'contact.html' ? ' active' : ''}">Contact</a></div>` +
            `</div>` +
            `<div class="nav-account" id="navAccount"></div>`;
        this.addDrawer(path, isSport);
        loadSiteExtras();
        this.wireScrollBehavior();
        // drill pages: the back arrow goes to their sport (the breadcrumb's last link); a back arrow to the page
        // you just came from goes back in history, so its scroll position is kept
        const fixBack = () => {
            const back = this.querySelector('[data-back]');
            if (!back) return;
            const crumbs = document.querySelectorAll('.sport-crumbs a');
            const lastCrumb = crumbs[crumbs.length - 1];
            if (/^drill-/.test(path) && lastCrumb && !/^(\.\/|index\.html)?$/.test(lastCrumb.getAttribute('href'))) {
                back.setAttribute('href', lastCrumb.getAttribute('href'));
                back.querySelector('.sn-back-text').textContent = lastCrumb.textContent.replace(/\s+(drills|training|practice|workout)$/i, '');
                // a drill page lives under its sport: mark that sport in the Sports list (not Programs)
                const sp = this.querySelector('.sn-sport[href="' + lastCrumb.getAttribute('href') + '"]');
                if (sp) { sp.classList.add('active'); sp.setAttribute('aria-current', 'true'); const d = sp.closest('details'); if (d) d.open = true; }
            }
        };
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fixBack); else fixBack();
        this.addEventListener('click', (e) => {
            const back = e.target.closest && e.target.closest('[data-back]');
            if (!back) return;
            try {
                const ref = document.referrer ? new URL(document.referrer) : null;
                if (ref && ref.origin === location.origin && ref.pathname.split('/').pop() === back.getAttribute('href') && history.length > 1) { e.preventDefault(); history.back(); }
            } catch (err) {}
        });
        // "/" or Ctrl/Cmd+K opens search anywhere (not while typing)
        document.addEventListener('keydown', (e) => {
            const typing = /INPUT|TEXTAREA|SELECT/.test((e.target && e.target.tagName) || '') || (e.target && e.target.isContentEditable);
            if ((e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) || ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K'))) {
                e.preventDefault();
                openSearch(e.target);
            }
        });
        document.addEventListener('click', (e) => {
            const t = e.target.closest && e.target.closest('[data-open-search], [data-open-coach], [data-open-menu]');
            if (!t) return;
            e.preventDefault();
            // from inside the ☰ drawer (which closes), focus later returns to the ☰ button
            const from = t.closest('#navDrawer') ? document.getElementById('navMenuBtn') : t;
            if (t.hasAttribute('data-open-search')) openSearch(from);
            else if (t.hasAttribute('data-open-coach')) openShellUI('coach', from, t.getAttribute('data-ask') || '');
            else openShellUI('menu', from);
        });
    }

    // Phones: the ☰ button slides the whole sidebar in from the left (reachable on every page, also
    // during a workout - an unfinished workout is restored when you come back to it).
    addDrawer(path, isSport) {
        if (document.getElementById('navDrawer')) return;
        const DESC = { 'index.html': 'Today\'s session, planned for you', 'programs.html': '4 to 6 week plans in your workouts',
            'dashboard.html': 'Your week, progress and history',
            'guides.html': 'Training, food, sleep, game day' };
        const link = (it) => {
            const on = it.match.test(path);
            return `<a href="${it.href}" class="nd-item${on ? ' active' : ''}"${on ? ' aria-current="page"' : ''}><span class="nd-ic" aria-hidden="true">${shellIcon(it.icon, 20)}</span><span class="nd-txt"><span class="nd-t">${it.label}</span><span class="nd-d">${DESC[it.href] || ''}</span></span></a>`;
        };
        const d = document.createElement('div');
        d.className = 'nav-drawer';
        d.id = 'navDrawer';
        d.hidden = true;
        d.innerHTML = `<div class="nd-panel" role="dialog" aria-modal="true" aria-labelledby="navDrawerTitle">` +
            `<div class="nd-head"><a href="index.html" class="nd-brand"><img src="logo-48.webp" width="32" height="32" alt="" decoding="async"><span id="navDrawerTitle">CogniCoachAI</span></a>` +
            `<button type="button" class="nd-x" aria-label="Close menu">${shellIcon('close', 20)}</button></div>` +
            `<div class="nd-scroll">` +
            `<p class="nd-note" hidden>Your workout is saved. Open Workout again to carry on where you left off.</p>` +
            `<div class="nd-quick"><button type="button" class="nd-btn" data-open-search>${shellIcon('search', 18)}<span>Search</span></button>` +
            `<button type="button" class="nd-btn nd-coach" data-open-coach>${shellIcon('message', 18)}<span>Ask your coach</span></button></div>` +
            SHELL_SECTIONS.map((g) => `${g.group ? `<p class="nd-label">${g.group}</p>` : ''}${g.items.map(link).join('')}`).join('') +
            `<details class="nd-sports"${isSport ? ' open' : ''}><summary class="nd-label">Sports ${shellIcon('chevron-down', 14)}</summary><div class="nd-sport-list">` +
            SHELL_SPORTS.map(([h, l]) => `<a href="${h}"${h === path ? ' aria-current="page"' : ''}>${l}</a>`).join('') + `</div></details>` +
            `<p class="nd-foot"><a href="dashboard.html#settings">Settings</a><a href="about.html">About</a><a href="contact.html">Contact</a></p>` +
            `</div></div>`;
        document.body.appendChild(d);
        const btn = this.querySelector('#navMenuBtn');
        const panel = d.querySelector('.nd-panel');
        const reduce = () => document.documentElement.classList.contains('a11y-reduce-motion');
        const open = () => {
            const note = d.querySelector('.nd-note');
            if (note) note.hidden = !document.documentElement.classList.contains('in-session');
            d.hidden = false; btn.setAttribute('aria-expanded', 'true');
            document.documentElement.classList.add('drawer-open');
            requestAnimationFrame(() => d.classList.add('in'));
            const cur = d.querySelector('.nd-item.active') || d.querySelector('.nd-x');
            setTimeout(() => cur.focus({ preventScroll: false }), reduce() ? 0 : 60);
        };
        const close = (back) => {
            if (d.hidden) return;
            d.classList.remove('in'); btn.setAttribute('aria-expanded', 'false');
            document.documentElement.classList.remove('drawer-open');
            setTimeout(() => { if (!d.classList.contains('in')) d.hidden = true; }, reduce() ? 0 : 230);
            if (back) btn.focus();
        };
        btn.addEventListener('click', () => (d.hidden ? open() : close(true)));
        d.addEventListener('click', (e) => {
            if (e.target === d || e.target.closest('.nd-x')) close(true);
            else if (e.target.closest('a[href], [data-open-search], [data-open-coach]')) close(false);
        });
        d.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') { e.preventDefault(); close(true); return; }
            if (e.key !== 'Tab') return;
            const f = Array.from(d.querySelectorAll('a[href], button, summary')).filter((x) => x.offsetParent !== null);
            if (!f.length) return;
            if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
            else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
        });
        // a clear swipe to the left closes it. Scrolling (even a slightly diagonal one) never moves it:
        // the panel stays put and only a mostly-sideways swipe of 80px or more counts.
        let t0 = null;
        panel.addEventListener('touchstart', (e) => { t0 = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY, at: Date.now() } : null; }, { passive: true });
        panel.addEventListener('touchend', (e) => {
            if (!t0 || !e.changedTouches[0]) { t0 = null; return; }
            const dx = e.changedTouches[0].clientX - t0.x, dy = e.changedTouches[0].clientY - t0.y;
            t0 = null;
            if (dx < -80 && Math.abs(dx) > Math.abs(dy) * 2) close(true);
        });
        panel.addEventListener('touchcancel', () => { t0 = null; });
        // a computer-sized window never shows it
        window.addEventListener('resize', () => { if (window.innerWidth > 900) close(false); });
        const sv = document.getElementById('sessionView');
        if (sv) {
            const sync = () => document.documentElement.classList.toggle('in-session', sv.classList.contains('active'));
            new MutationObserver(sync).observe(sv, { attributes: true, attributeFilter: ['class'] });
            sync();
        }
    }

    wireMenu() {
        const btn = this.querySelector('#navMenuBtn');
        const links = this.querySelector('#navLinks');
        const setOpen = open => {
            btn.setAttribute('aria-expanded', open ? 'true' : 'false');
            this.classList.toggle('menu-open', open);
            if (open) { this.classList.remove('nav-hidden'); }
        };
        btn.addEventListener('click', () => setOpen(btn.getAttribute('aria-expanded') !== 'true'));
        document.addEventListener('keydown', e => {
            if (e.key === 'Escape' && this.classList.contains('menu-open')) { setOpen(false); btn.focus(); }
        });
        document.addEventListener('click', e => {
            if (this.classList.contains('menu-open') && !this.contains(e.target)) { setOpen(false); }
        });
        links.addEventListener('click', e => { if (e.target.closest('a')) { setOpen(false); } });
        window.addEventListener('scroll', () => { if (this.classList.contains('menu-open') && window.scrollY > 200) { setOpen(false); } }, { passive: true });
    }

    // Phones: the three places an athlete goes, always one tap away at the bottom of the screen
    // (styles/clean.css; hidden while training, in Coach Mode and with the form check open).
    addBottomTabs() {
        if (document.querySelector('.bottom-tabs')) return;
        // app shell on phones: a floating dock with the same four places as the sidebar (styles/nav.css)
        if (document.documentElement.classList.contains('shell')) {
            const here = window.location.pathname.split('/').pop() || 'index.html';
            const dock = document.createElement('nav');
            dock.className = 'bottom-tabs shell-tabs';
            dock.setAttribute('aria-label', 'Sections');
            dock.innerHTML = SHELL_SECTIONS[0].items.map((it) => {
                const on = it.match.test(here);
                return `<a href="${it.href}"${on ? ' aria-current="page"' : ''}><span class="st-ic" aria-hidden="true">${shellIcon(it.icon, 20)}</span><span class="st-label">${it.label}</span></a>`;
            }).join('');
            document.body.appendChild(dock);
            const sv = document.getElementById('sessionView');
            if (sv) {
                const sync = () => document.documentElement.classList.toggle('in-session', sv.classList.contains('active'));
                new MutationObserver(sync).observe(sv, { attributes: true, attributeFilter: ['class'] });
                sync();
            }
            return;
        }
        let path = window.location.pathname.split('/').pop() || 'index.html';
        if (/^program-/.test(path)) path = 'programs.html';   // program pages live under Programs (drill pages under their sport)
        const tabs = [['index.html', 'Train'], ['programs.html', 'Programs'], ['dashboard.html', 'Dashboard'], ['guides.html', 'Guides']];
        const navEl = document.createElement('nav');
        navEl.className = 'bottom-tabs';
        navEl.setAttribute('aria-label', 'Sections');
        navEl.innerHTML = tabs.map(([href, label]) => `<a href="${href}"${href === path ? ' aria-current="page"' : ''}>${label}</a>`).join('');
        document.body.appendChild(navEl);
        // while a session runs on the app page the tabs step aside
        const sv = document.getElementById('sessionView');
        if (sv) {
            const sync = () => document.documentElement.classList.toggle('in-session', sv.classList.contains('active'));
            new MutationObserver(sync).observe(sv, { attributes: true, attributeFilter: ['class'] });
            sync();
        }
    }

    highlightCurrentPage() {
        let path = window.location.pathname.split('/').pop();
        if (!path) path = 'index.html';
        // a drill page or a program page counts as its hub
        if (/^drill-/.test(path)) path = '';   // drill pages sit under their sport, not a tab
        if (/^program-/.test(path)) path = 'programs.html';
        if (/^guide-/.test(path)) path = 'guides.html';
        this.querySelectorAll('.site-nav-link').forEach(link => {
            if (link.getAttribute('href') === path) {
                link.classList.add('active');
            }
        });
    }

    wireScrollBehavior() {
        const SHOW_NEAR_TOP_PX = 80;
        let lastScrollY = window.scrollY;
        let ticking = false;
        const nav = this;

        function updateNav() {
            const currentY = window.scrollY;

            if (currentY < SHOW_NEAR_TOP_PX) {
                nav.classList.remove('nav-hidden');
            } else if (currentY > lastScrollY) {
                nav.classList.add('nav-hidden'); // scrolling down
            } else {
                nav.classList.remove('nav-hidden'); // scrolling up
            }

            lastScrollY = currentY;
            ticking = false;
        }

        window.addEventListener('scroll', () => {
            if (!ticking) {
                window.requestAnimationFrame(updateNav);
                ticking = true;
            }
        }, { passive: true });
    }
}

// Search / ask (scripts/search.js): loaded on first use.
function openSearch(from) {
    if (window.CogniSearch) { window.CogniSearch.open(from); return; }
    const v = 'v=20261212zc';
    if (!document.querySelector('link[href^="styles/search.css"]')) {
        const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'styles/search.css?' + v; document.head.appendChild(l);
    }
    const s = document.createElement('script');
    s.src = 'scripts/search.js?' + v;
    s.onload = () => { if (window.CogniSearch) window.CogniSearch.open(from); };
    document.head.appendChild(s);
}

// Menu and Ask your coach (scripts/app-shell.js): normally loaded with the extras below, or on first use.
function openShellUI(what, from, question) {
    const go = () => { if (window.CogniShell) window.CogniShell.open(what, from, question); };
    if (window.CogniShell) { go(); return; }
    const v = 'v=20261212zc';
    let s = document.querySelector('script[src^="scripts/app-shell.js"]');
    if (!s) { s = document.createElement('script'); s.src = 'scripts/app-shell.js?' + v; document.head.appendChild(s); }
    s.addEventListener('load', go, { once: true });
}

// Site-wide extras that every page with the nav gets: accounts (sign-in + profile sync) and, on the
// app page, the first-visit tour. Loaded from here so no page has to list them.
function loadSiteExtras() {
    const extras = [
        { css: 'styles/a11y.css', js: 'scripts/a11y.js' },
        { css: 'styles/brand3d.css', js: 'scripts/brand3d.js' },
        { css: 'styles/account.css', js: 'scripts/account.js' },
        { css: 'styles/tour.css', js: 'scripts/tour.js' },
        { css: 'styles/depth.css', js: 'scripts/depth.js' },
        { css: 'styles/mobile.css', js: 'scripts/mobile.js' },
        { css: null, js: 'scripts/pwa.js' }
    ];
    // 3D scenes: only the dashboard (Stats) and the workout (session 3D) still have them
    if (document.documentElement.classList.contains('shell')) extras.push({ css: 'styles/app-shell.css', js: 'scripts/app-shell.js' });
    const v = 'v=20261212zc';   // bump with the ?v= on each page's own links so browsers fetch new files after a deploy
    extras.forEach(({ css: cssPath, js: jsPath }) => {
        const css = cssPath ? cssPath + '?' + v : null, js = jsPath + '?' + v;
        if (css && !document.querySelector(`link[href="${css}"]`)) {
            const link = document.createElement('link');
            link.rel = 'stylesheet';
            link.href = css;
            document.head.appendChild(link);
        }
        if (!document.querySelector(`script[src="${js}"]`)) {
            const script = document.createElement('script');
            script.src = js;
            script.defer = true;
            document.head.appendChild(script);
        }
    });
}

// [data-chip-filter="#list"]: chips (data-val) show only the list items whose data-tags contain that value
document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-chip-filter] [data-val]');
    if (!b) return;
    const bar = b.closest('[data-chip-filter]'), list = document.querySelector(bar.getAttribute('data-chip-filter'));
    if (!list) return;
    const v = b.getAttribute('data-val');
    bar.querySelectorAll('[data-val]').forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
    // a shared tag like "Baseball and softball" also shows under Baseball and under Softball
    list.querySelectorAll('li[data-tags]').forEach((li) => { const t = li.getAttribute('data-tags'); li.hidden = !!v && t !== v && !t.toLowerCase().split(' and ').includes(v.toLowerCase()); });
    const n = list.querySelectorAll('li[data-tags]:not([hidden])').length, out = bar.parentElement.querySelector('[data-chip-count]');
    if (out) out.textContent = n + ' guide' + (n === 1 ? '' : 's') + (v ? ' for ' + v : '') + '.';
});
// guides.html?sport=tennis#sport-skills opens the chip filter on that sport
document.addEventListener('DOMContentLoaded', () => {
    // ...and without one, on your own sport (All sports stays one tap away)
    let mine = '';
    try { mine = String(JSON.parse(localStorage.getItem('cognicoach-profile') || '{}').defaultSport || ''); } catch (e) {}
    const want = (new URLSearchParams(location.search).get('sport') || (/^general$/i.test(mine) ? '' : mine)).toLowerCase();
    if (!want) return;
    const chips = [...document.querySelectorAll('[data-chip-filter] [data-val]')];
    const chip = chips.find((b) => b.getAttribute('data-val').toLowerCase() === want) || chips.find((b) => b.getAttribute('data-val').toLowerCase().split(' and ').includes(want));
    if (chip) chip.click();
});

// any [data-print] button prints the page (styles/style.css @media print keeps only the content)
document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('[data-print]')) window.print(); });

customElements.define('site-nav', SiteNav);
// Content pages (guides, drills, sports, programs, about) stay open to everyone; a visitor who is not
// signed in gets a short invitation above the footer that leads to the landing page (welcome.html).
// App pages carry the sign-in gate (data-gate) and never show it.
(function joinBand() {
    const go = () => {
        let signedIn = false;
        try { const s = JSON.parse(localStorage.getItem('cognicoach-account') || 'null'); signedIn = !!(s && s.token); } catch (e) { return; }
        const foot = document.querySelector('footer.site-footer');
        if (signedIn || !foot || document.documentElement.hasAttribute('data-gate') || document.querySelector('.cc-join')) return;
        // inside the page's main column, so it lines up with the cards above it (a named section there, an aside elsewhere)
        const main = document.querySelector('main#main');
        const band = document.createElement(main ? 'section' : 'aside');
        band.className = 'cc-join';
        band.setAttribute('aria-label', 'Create a free account');
        band.innerHTML = '<div class="cc-join-in"><div><p class="cc-join-title">Get a coach that plans every session for you.</p>' +
            '<p class="cc-join-sub">Name your sport and it writes today’s drills for your level, then adjusts as you go. Free, no card.</p></div>' +
            '<a class="cc-join-btn" href="welcome.html">Start free</a></div>';
        if (main) main.appendChild(band); else foot.parentNode.insertBefore(band, foot);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
// printing: folded answers (FAQ, "why this drill") print open, then fold back as they were
window.addEventListener('beforeprint', () => {
    document.querySelectorAll('main details:not([open])').forEach((d) => { d.open = true; d.setAttribute('data-print-opened', ''); });
});
window.addEventListener('afterprint', () => {
    document.querySelectorAll('details[data-print-opened]').forEach((d) => { d.open = false; d.removeAttribute('data-print-opened'); });
});
