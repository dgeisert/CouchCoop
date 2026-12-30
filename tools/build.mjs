// Builds the whole site into dist/: the pages in public/, plus a copy of each game in games.json at /play/<id>/.
// The games' own folders are only read. dist/.vercel (the link to the Vercel project) is kept.
import { cp, mkdir, readFile, readdir, rm, writeFile, access } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';
import { createHash } from 'node:crypto';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), dist = join(root, 'dist');
const games = JSON.parse(await readFile(join(root, 'games.json'), 'utf8'));
const env = { ...parseEnv(await readFile(join(root, '.env.local'), 'utf8').catch(() => '')), ...process.env };
const RELAY = env.RELAY || 'https://jamference-multi.fly.dev';   // RELAY=http://localhost:8090 tries everything on this machine: see npm start
const site = JSON.parse(await readFile(join(root, 'site.json'), 'utf8'));
const { PUBLIC_GAMES } = await import('../../base-game/web/couchkit/util.js');   // the one switch for public games. While it is off, /live/ exists but nothing links to it
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fail = (m) => { console.error('Build stopped: ' + m); process.exit(1); };

const url = (env.SUPABASE_URL || '').trim().replace(/\/+$/, ''), key = (env.SUPABASE_PUBLISHABLE_KEY || '').trim();
if (url && !key) fail('SUPABASE_URL is set in .env.local but SUPABASE_PUBLISHABLE_KEY is not.');
if (key && !url) console.warn('Warning: SUPABASE_URL is blank in .env.local, so accounts, leaderboards and play counts are off.');
if (url && !/^(https:\/\/[\w.-]+|http:\/\/localhost:\d+)$/.test(url)) fail('SUPABASE_URL should look like https://abcdefgh.supabase.co');
// these values go to every visitor's browser, so only a public key may be used
if (key && !key.startsWith('sb_publishable_')) fail('SUPABASE_PUBLISHABLE_KEY must start with sb_publishable_. Never use a secret or service_role key here.');

for (const k of ['id', 'prefix']) if (new Set(games.map((g) => g[k])).size !== games.length) fail(`two games in games.json share the same ${k}.`);
await mkdir(dist, { recursive: true });
for (const f of await readdir(dist)) if (f !== '.vercel') await rm(join(dist, f), { recursive: true });
const clean = (f) => !/(^|[/\\])\.DS_Store$/.test(f);
await cp(join(root, 'public'), dist, { recursive: true, filter: clean });
const KIT = join(root, '../base-game/web/couchkit');   // the shared menus, saves and lobbies: every game gets this copy, whatever its own is
await cp(KIT, join(dist, 'couchkit'), { recursive: true, filter: clean });

for (const g of games) {
  const from = join(root, g.source), to = join(dist, 'play', g.id);
  for (const f of ['index.html', 'controller.html']) await access(join(from, f)).catch(() => fail(`${g.title}: ${join(g.source, f)} is missing.`));
  await access(join(root, 'public/covers', g.id + '.jpg')).catch(() => fail(`${g.title}: add public/covers/${g.id}.jpg (630 x 500 or larger).`));
  for (const f of ['cover.jpg', 'cover.webp', 'cover.gif']) await access(join(root, 'public/media', g.id, f)).catch(() => fail(`${g.title}: public/media/${g.id}/${f} is missing. Make it with node tools/film.mjs ${g.id}`));
  await cp(from, to, { recursive: true, filter: clean });
  if (await access(join(to, 'couchkit')).then(() => true, () => false)) await cp(KIT, join(to, 'couchkit'), { recursive: true, filter: clean });
  else console.warn(`Warning: ${g.title} does not use couchkit, so it has no shared menu, saves or public games.`);
  const page = join(to, 'index.html'), html = await readFile(page, 'utf8');
  if (!html.includes('</head>')) fail(`${g.title}: index.html has no </head>.`);
  const tag = (kind) => `<script src="/switch.js" data-game="${g.id}" data-page="${kind}"></script>\n<script src="/platform.js" data-game="${g.id}" data-page="${kind}"></script>\n`;   // must run before the game's scripts
  // playtest-bridge.js exists only in TrAIner's preview
  await writeFile(page, html.replace(/^.*playtest-bridge\.js.*\n/m, '').replace('</head>', `${tag('main')}</head>`));
  const pad = join(to, 'controller.html'), padHtml = await readFile(pad, 'utf8');
  if (!padHtml.includes('</head>')) fail(`${g.title}: controller.html has no </head>.`);
  await writeFile(pad, padHtml.replace('</head>', `${tag('phone')}</head>`));
}

// ------------------------------------------------------------------------------------------------ the pages
const layout = await readFile(join(root, 'templates/layout.html'), 'utf8'), gamePage = await readFile(join(root, 'templates/game.html'), 'utf8');
const fill = (s, v) => s.replace(/\{\{(\w+)\}\}/g, (m, k) => (k in v ? v[k] : fail(`nothing to put in ${m}`)));
const facts = { ...Object.fromEntries(Object.entries(site).map(([k, v]) => [k, esc(v)])), icoLine: site.ico ? ` ICO registration: ${esc(site.ico)}.` : '' };
if (!site.ico) console.warn('Note: "ico" in site.json is empty, so no ICO registration number is shown.');
const paths = [], MANY = 10;   // from this many games on, the front page has a search box, filters and a sort menu
async function writePage(path, meta, body) {
  const v = { path, robots: meta.robots ? `<meta name="robots" content="${meta.robots}">\n` : '', image: meta.image || '/covers/' + games[0].id + '.jpg', head: meta.head || '', livelink: PUBLIC_GAMES ? '<a href="/live/">Public games</a>' : '', class: meta.class || '', title: esc(meta.title), description: esc(meta.description),
    scripts: meta.script ? `<script type="module" src="${meta.script}"></script>\n` : '', ...facts };
  let html = fill(layout, { ...v, body: '\0' }).replace('\0', () => body).replace(`<a href="${path}"`, `<a aria-current="page" href="${path}"`);
  if (path === '/404.html') { await writeFile(join(dist, '404.html'), html); return; }
  await mkdir(join(dist, path), { recursive: true }); await writeFile(join(dist, path, 'index.html'), html);
  if (!meta.robots) paths.push(path);
}
const people = ([a, b]) => (a === b ? `${a}` : `${a} to ${b}`);
const card = (g, n) => `    <article class="game" data-id="${g.id}" data-n="${n}" data-title="${esc(g.title)}" data-added="${g.added}" data-tags="${esc([...g.modes, ...g.tags].join('|'))}" data-text="${esc([g.title, g.tagline, ...g.modes, ...g.tags].join(' ').toLowerCase())}">
      <a class="cover" href="/play/${g.id}/" aria-label="Play ${esc(g.title)}"><img src="/media/${g.id}/cover.jpg" data-still="/media/${g.id}/cover.jpg" data-film="/media/${g.id}/cover.webp" alt="" width="630" height="500"${n > 3 ? ' loading="lazy"' : ''}><span aria-hidden="true">Play</span></a>
      <span class="now" hidden></span>
      <h2><a href="/play/${g.id}/">${esc(g.title)}</a></h2>
      <p>${esc(g.tagline)}</p>
      <p class="facts">${people(g.players)} players · ${esc(g.modes.join(', '))}</p>
      <a class="details" href="/games/${g.id}/" aria-label="Details about ${esc(g.title)}">Details</a>
    </article>`;
const tags = [...new Set(games.flatMap((g) => g.tags))].map((t) => [t, games.filter((g) => g.tags.includes(t)).length]).filter(([, n]) => n > 1 || games.length < 8).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([t]) => t);
const extra = { ...facts, find: games.length < MANY ? 'hidden' : '', openhome: PUBLIC_GAMES ? '<section class="band" id="open" hidden><h2>Public games you can join now</h2><div id="live" class="live"></div><p><a href="/live/">See all public games</a></p></section>' : '', cards: games.map(card).join('\n'), filters: ['Couch', 'Online', 'Single player', ...tags].map((t) => `<button type="button" class="chip" data-tag="${esc(t)}" aria-pressed="false">${esc(t)}</button>`).join('') };
for (const f of (await readdir(join(root, 'pages'))).filter((x) => x.endsWith('.html'))) {
  const text = await readFile(join(root, 'pages', f), 'utf8'), cut = text.indexOf('\n\n');
  const meta = Object.fromEntries(text.slice(0, cut).split('\n').map((l) => [l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 1).trim()]));
  if (f === 'live.html' && !PUBLIC_GAMES) meta.robots = 'noindex';
  await writePage(f === 'index.html' ? '/' : f === '404.html' ? '/404.html' : `/${f.slice(0, -5)}/`, meta, fill(text.slice(cut + 2), extra));
}
for (const g of games) {
  const online = g.modes.includes('Online'), shots = (await readdir(join(root, 'public/media', g.id))).filter((f) => /^shot\d.*\.jpg$/.test(f)).sort();
  const ld = { '@context': 'https://schema.org', '@type': 'VideoGame', name: g.title, description: g.tagline, url: `https://couchcoop.io/games/${g.id}/`, image: `https://couchcoop.io/covers/${g.id}.jpg`, genre: g.tags, gamePlatform: 'Web browser', applicationCategory: 'Game', operatingSystem: 'Any', playMode: [...(g.players[1] > 1 ? ['MultiPlayer', 'CoOp'] : []), ...(g.modes.includes('Single player') ? ['SinglePlayer'] : [])], numberOfPlayers: { '@type': 'QuantitativeValue', minValue: g.players[0], maxValue: g.players[1] }, datePublished: g.added, offers: { '@type': 'Offer', price: 0, priceCurrency: 'GBP' }, publisher: { '@type': 'Organization', name: site.company } };
  await writePage(`/games/${g.id}/`, { title: `${g.title}: play free on Couch Coop`, description: g.tagline, image: `/covers/${g.id}.jpg`, script: '/js/gamepage.js', head: `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>\n` }, fill(gamePage, {
    id: g.id, title: esc(g.title), tagline: esc(g.tagline), players: people(g.players), modes: esc(g.modes.join(', ')), minutes: esc(g.minutes), tags: esc(g.tags.join(', ')), note: g.note ? `<p class="needs"${g.needs ? ` data-needs="${g.needs}"` : ''}><b>Before you start:</b> ${esc(g.note)}.</p>` : '',
    anyone: online && PUBLIC_GAMES ? '<button type="button" class="quiet" id="any">Play with anyone</button>' : '', live: online && PUBLIC_GAMES ? '<section><h2>Public games now</h2><div id="live" class="live"></div></section>' : '',
    about: g.about.map((p) => `<p>${esc(p)}</p>`).join(''), features: g.features.map((f) => `<li>${esc(f)}</li>`).join(''), controls: g.controls.map(([a, b]) => `<tr><th scope="row">${esc(a)}</th><td>${esc(b)}</td></tr>`).join(''),
    shots: shots.map((f, i) => `<img src="/media/${g.id}/${f}" alt="${esc(g.title)}, picture ${i + 1}" width="960" height="540" loading="lazy">`).join(''),
    more: games.filter((x) => x !== g).map((x) => [x, x.tags.filter((t) => g.tags.includes(t)).length]).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([x]) => `<a href="/games/${x.id}/"><img src="/media/${x.id}/cover.jpg" alt="" width="630" height="500" loading="lazy">${esc(x.title)}</a>`).join('') }));
}
await writeFile(join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map((p) => `  <url><loc>https://couchcoop.io${p}</loc></url>`).join('\n')}\n</urlset>\n`);
await writeFile(join(dist, 'robots.txt'), 'User-agent: *\nDisallow: /play/\nSitemap: https://couchcoop.io/sitemap.xml\n');

// ------------------------------------------------------------------------------------------------ values for the scripts
const edit = async (f, fn) => writeFile(join(dist, f), fn(await readFile(join(dist, f), 'utf8')));
await edit('platform.js', (s) => s.replace('__SUPABASE_URL__', url).replace('__SUPABASE_PUBLISHABLE_KEY__', key));
const has = (g) => ({ couch: g.modes.includes('Couch'), online: g.modes.includes('Online'), solo: g.modes.includes('Single player') });
const small = games.map((g) => ({ id: g.id, prefix: g.prefix, title: g.title, ...has(g) }));
await edit('switch.js', (s) => s.replace("'__GAMES__'", () => JSON.stringify(small)).replace('__RELAY__', RELAY));
await writeFile(join(dist, 'data.js'), `export const RELAY = ${JSON.stringify(RELAY)};\nexport const GAMES = ${JSON.stringify(small.map((g, i) => ({ ...g, boards: !!(games[i].boards || []).length })))};\nexport const SUPABASE_URL = ${JSON.stringify(url)};\nexport const SUPABASE_KEY = ${JSON.stringify(key)};\n`);
// ------------------------------------------------------------------------------------------------ the security policy
// Every page says which scripts may run (this site's files, and the inline ones that are in the page now, by their hash) and
// which servers it may talk to. Text from another player can then never run as code, even if a game forgets to escape it.
// So: no onclick="…" or other handlers in HTML, no scripts from other sites, and no other servers.
const servers = [RELAY, RELAY.replace(/^http/, 'ws'), url].filter(Boolean).join(' ');
for (const f of (await readdir(dist, { recursive: true })).filter((x) => x.endsWith('.html') && !x.startsWith('.vercel'))) await edit(f, (html) => {
  const code = html.replace(/<!--[\s\S]*?-->/g, ''), bad = /<[a-z][^>]*\son[a-z]+\s*=/i.exec(code.replace(/<script[\s\S]*?<\/script>/g, ''));
  if (bad) fail(`${f} has a handler inside its HTML, which the site does not allow: ${bad[0].slice(0, 120)}`);
  const hashes = [...code.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(([, t]) => `'sha256-${createHash('sha256').update(t).digest('base64')}'`);
  const rule = `default-src 'self'; script-src 'self' 'wasm-unsafe-eval' ${hashes.join(' ')}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data:; worker-src 'self' blob:; connect-src 'self' data: blob: ${servers}; object-src 'none'; frame-src 'self'; base-uri 'none'; form-action 'self'`;
  if (!/<head[^>]*>/.test(html)) fail(`${f} has no <head>.`);
  return html.replace(/<head[^>]*>/, (h) => `${h}\n<meta http-equiv="Content-Security-Policy" content="${rule}">`);
});
console.log(`Built dist/ with ${games.length} games. Accounts and leaderboards: ${url ? 'on' : 'off'}. Relay: ${RELAY}`);
