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

export function buildGuides({ site, ORIGIN, lib, esc, drillFile, V, today }) {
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

  const files = [];
  for (const g of guides) {
    const file = guideFile(g), url = ORIGIN + file;
    const words = [g.lead].concat(...g.sections.map((s) => [s.h].concat(s.p || [], s.list || [], s.steps || []))).join(' ').split(/\s+/).length;
    const mins = Math.max(2, Math.round(words / 200));
    const body = g.sections.map((s, i) => `            <h2 class="dp-h2" id="s${i + 1}">${esc(s.h)}</h2>
${(s.p || []).map((t) => `            <p>${md(t)}</p>`).join('\n')}${s.list ? `\n            <ul class="guide-list">${s.list.map((t) => `<li>${md(t)}</li>`).join('')}</ul>` : ''}${s.steps ? `\n            <ol class="guide-list">${s.steps.map((t) => `<li>${md(t)}</li>`).join('')}</ol>` : ''}`).join('\n');
    const drills = (g.drills || []).map((ref) => { const [sp, id] = ref.split(':'); const d = lib[sp].find((x) => x.id === id); return `                <li><a href="${drillFile(sp, d)}"><b>${esc(d.name)}</b><span>${esc(d.focus)} · ${d.min} min · ${esc(d.level)}</span></a></li>`; });
    const progs = (g.programs || []).map(progOf).map((p) => `                <li><a href="${progFile(p.id)}"><b>${esc(p.name)}</b><span>${weeks(p)} weeks · ${p.perWeek} a week · ${esc(p.level)}</span></a></li>`);
    const others = guides.filter((x) => x.id !== g.id);
    const ld = { '@context': 'https://schema.org', '@graph': [
      { '@type': 'Article', '@id': url + '#article', headline: g.title, description: g.desc, url, mainEntityOfPage: url, inLanguage: 'en',
        datePublished: g.published || PUBLISHED, dateModified: today, wordCount: words, image: ORIGIN + 'og-guides.jpg',
        author: { '@type': 'Organization', name: 'CogniCoachAI', url: ORIGIN },
        publisher: { '@type': 'Organization', name: 'CogniCoachAI', url: ORIGIN, logo: { '@type': 'ImageObject', url: ORIGIN + 'logo-512.png' } } },
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'CogniCoachAI', item: ORIGIN },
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

        <section class="card sport-block guide-cta" aria-labelledby="ctaTitle">
            <h2 id="ctaTitle">Let your coach plan it</h2>
            <p class="sport-sub">Tell CogniCoachAI your sport, your goal and how long you have. It plans every drill, reads them out, adjusts to how you feel, and it is free.</p>
            <a class="btn btn-primary" href="index.html">Start a free session</a>
        </section>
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
    fs.writeFileSync(path.join(site, file), shell({ file, title: `${g.title} | CogniCoachAI`, desc: g.desc, og: ORIGIN + 'og-guides.jpg', ld, main, scripts: [], ogType: 'article' }));
    files.push(file);
  }
  for (const f of fs.readdirSync(site)) {
    if (/^guide-[a-z0-9-]+\.html$/.test(f) && !files.includes(f) && fs.readFileSync(path.join(site, f), 'utf8').includes(mark)) fs.unlinkSync(path.join(site, f));
  }

  // ---------------------------------------------------------------- hub
  const hubTitle = 'Training Guides for Athletes: Jump Higher, Get Faster, Warm Up and Recover | CogniCoachAI';
  const hubDesc = 'Free, practical training guides for athletes in any sport: how to jump higher, get faster, warm up before a game, practise alone and recover after training.';
  const hubLd = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'CollectionPage', '@id': ORIGIN + 'guides.html', url: ORIGIN + 'guides.html', name: hubTitle, description: hubDesc, inLanguage: 'en',
      isPartOf: { '@type': 'WebSite', '@id': 'https://cognicoachai.com/#website', name: 'CogniCoachAI', url: ORIGIN } },
    { '@type': 'ItemList', name: 'Training guides', numberOfItems: guides.length, itemListElement: guides.map((g, i) => ({ '@type': 'ListItem', position: i + 1, name: g.title, url: ORIGIN + guideFile(g) })) },
    { '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'CogniCoachAI', item: ORIGIN },
      { '@type': 'ListItem', position: 2, name: 'Guides', item: ORIGIN + 'guides.html' }] }
  ] };
  const hubMain = `    <main class="container sport-page guides-hub" id="main" tabindex="-1">
        <nav class="sport-crumbs" aria-label="Breadcrumb"><a href="./">CogniCoachAI</a> <span aria-hidden="true">/</span> <span aria-current="page">Guides</span></nav>

        <section class="card sport-hero">
            <p class="sport-kicker">Free · ${guides.length} guides</p>
            <h1>Training guides</h1>
            <p class="sport-lead">Short, practical answers to the questions athletes ask most, with the drills and plans to put them into practice.</p>
        </section>

        <section class="card sport-block" aria-labelledby="allTitle">
            <h2 id="allTitle">All guides</h2>
            <ul class="hub-list pg-list">
${guides.map((g) => `                <li><a href="${guideFile(g)}"><b>${esc(g.short)}</b><span class="pg-hl">${esc(g.lead.split('. ')[0])}.</span></a></li>`).join('\n')}
            </ul>
            <p class="sport-sub">Want a full plan? See the free <a href="programs.html">training programs</a>, the <a href="drills.html">drill library</a> or let <a href="index.html">your AI coach</a> plan today’s session.</p>
        </section>
    </main>`;
  fs.writeFileSync(path.join(site, 'guides.html'), shell({ file: 'guides.html', title: hubTitle, desc: hubDesc, og: ORIGIN + 'og-guides.jpg', ld: hubLd, main: hubMain, scripts: [] }));
  return { files, count: guides.length };
}
