// Quick health check of the built site (no browser needed): node tools/check-site.mjs
// Checks every CogniCoachV1/*.html page for:
//   - a <title> (<= 62 characters on indexable pages) and a meta description (70 to 160 characters, not cut off)
//   - duplicate titles or descriptions between indexable pages
//   - exactly one <h1> (redirect stubs excepted)
//   - local links and src files that do not exist, and #anchors that point at a missing id
//   - JSON-LD blocks that do not parse
//   - indexable pages missing from sitemap.xml, and sitemap entries with no page
//   - og:image files that do not exist
//   - the landing page's program list (welcome.html .wl-prog-list) out of step with data/programs.json
//   - ?v= cache tags that differ from index.html's (a missed bump), also in scripts/nav.js and sw.js
// Exits with code 1 when anything is wrong, so it can gate a commit.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'CogniCoachV1');
const pages = fs.readdirSync(site).filter((f) => f.endsWith('.html')).sort();
const read = (f) => fs.readFileSync(path.join(site, f), 'utf8');
const unesc = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const problems = [];
const bad = (page, msg) => problems.push(`${page}: ${msg}`);

const tag = (/style\.css\?v=(\w+)/.exec(read('index.html')) || [])[1];
const ids = new Map(pages.map((p) => [p, new Set([...read(p).matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]))]));
const titles = new Map(), descs = new Map();
const indexable = [];

for (const p of pages) {
  const html = read(p);
  const noindex = /<meta name="robots" content="[^"]*noindex/.test(html);
  const redirect = /http-equiv="refresh"/.test(html);
  const title = unesc((/<title>([^<]*)<\/title>/.exec(html) || [])[1] || '').trim();
  const desc = unesc((/<meta name="description" content="([^"]*)"/.exec(html) || [])[1] || '');
  if (!title) bad(p, 'no <title>');
  if (!noindex && !redirect) {
    indexable.push(p);
    if (title.length > 62) bad(p, `title is ${title.length} characters (max 62): ${title}`);
    if (!desc) bad(p, 'no meta description');
    else if (desc.length > 160 || desc.length < 70) bad(p, `description is ${desc.length} characters (70 to 160)`);
    else if (desc.endsWith('\u2026')) bad(p, 'description is cut off (ends with ...): shorten the source text');
    if (titles.has(title)) bad(p, `same title as ${titles.get(title)}`); else titles.set(title, p);
    if (desc && descs.has(desc)) bad(p, `same description as ${descs.get(desc)}`); else if (desc) descs.set(desc, p);
  }
  const h1 = (html.match(/<h1[\s>]/g) || []).length;
  if (h1 !== 1 && !redirect) bad(p, `${h1} <h1> elements`);
  for (const m of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    const url = m[1];
    if (/^(https?:|mailto:|tel:|data:|javascript:|\/\/|\/)/.test(url) || url.startsWith('{')) continue;
    const [beforeHash, hash] = url.split('#');
    const file = beforeHash.split('?')[0];
    if (file && !fs.existsSync(path.join(site, file))) { bad(p, `missing file ${file}`); continue; }
    const target = file || p;
    if (hash && ids.has(target) && !ids.get(target).has(hash) && !/^drill-|^dash|^(home|card|stats|history|settings|quests|league|friends|shop)$/.test(hash)) bad(p, `link to ${target}#${hash}: no such id`);
    const v = /\?v=(\w+)/.exec(url);
    if (v && tag && v[1] !== tag) bad(p, `old cache tag ${v[1]} on ${file} (current ${tag})`);
  }
  // share image (og:image) must exist on the site
  const og = (/<meta property="og:image" content="https:\/\/cognicoachai\.com\/CogniCoachV1\/([^"]+)"/.exec(html) || [])[1];
  if (og && !fs.existsSync(path.join(site, og))) bad(p, `og:image ${og} does not exist`);
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try { JSON.parse(m[1]); } catch (e) { bad(p, 'JSON-LD does not parse: ' + e.message); }
  }
}

// sitemap
const sm = fs.readFileSync(path.join(site, 'sitemap.xml'), 'utf8');
const locs = new Set([...sm.matchAll(/<loc>[^<]*\/CogniCoachV1\/([^<]*)<\/loc>/g)].map((m) => m[1] || 'index.html'));
for (const p of indexable) if (!locs.has(p) && p !== '404.html') bad('sitemap.xml', `missing ${p}`);
for (const l of locs) if (!fs.existsSync(path.join(site, l))) bad('sitemap.xml', `lists ${l}, which does not exist`);

// the landing page's program list is written into welcome.html (it is also the no-3D view); it must match the data
{
  const progs = JSON.parse(fs.readFileSync(path.join(site, 'data', 'programs.json'), 'utf8')).programs;
  const links = [...read('welcome.html').matchAll(/<a href="([^"]+)" data-prog="(\d+)"[^>]*>[^<]*<span>(\d+) weeks, (\d+) a week<\/span>/g)];
  if (links.length && links.length !== progs.length) bad('welcome.html', `program list has ${links.length} programs, data/programs.json has ${progs.length}`);
  const head = (/id="wlProgTitle">(\d+) (?:plans|free programs)/.exec(read('welcome.html')) || [])[1];
  if (head && +head !== progs.length) bad('welcome.html', `programs heading says ${head} plans, data/programs.json has ${progs.length}`);
  // the featured programs (welcome.html .wl-gp-list) must link real program pages
  for (const m of read('welcome.html').matchAll(/<li><a href="(program-[^"]+)"><span class="wl-gp-w">(\d+) weeks/g)) {
    const pr = progs.find((p) => p.page === m[1]);
    if (!pr || pr.weeks !== +m[2]) bad('welcome.html', `featured program ${m[1]} does not match data/programs.json`);
  }
  links.forEach((m) => {
    const pr = progs[+m[2]];
    if (!pr || pr.page !== m[1] || pr.weeks !== +m[3] || pr.perWeek !== +m[4]) bad('welcome.html', `program list entry ${m[2]} (${m[1]}) does not match data/programs.json`);
  });
}

// cache tags in scripts that load files themselves
for (const f of ['scripts/nav.js']) {
  for (const m of fs.readFileSync(path.join(site, f), 'utf8').matchAll(/'v=(\w+)'/g)) if (m[1] !== tag) bad(f, `cache tag ${m[1]} (current ${tag})`);
}
const swv = (/const VERSION = '([^']+)'/.exec(fs.readFileSync(path.join(site, 'sw.js'), 'utf8')) || [])[1] || '';
if (tag && !swv.includes(tag)) bad('sw.js', `VERSION ${swv} does not match cache tag ${tag}`);

console.log(`${pages.length} pages (${indexable.length} indexable), cache tag ${tag}`);
if (problems.length) { console.log(problems.length + ' problem(s):\n  ' + problems.join('\n  ')); process.exit(1); }
console.log('All checks passed.');
