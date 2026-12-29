// Builds the whole site into dist/: the pages in public/, plus a copy of each game in games.json at /play/<id>/.
// The games' own folders are only read. dist/.vercel (the link to the Vercel project) is kept.
import { cp, mkdir, readFile, readdir, rm, writeFile, access } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

export const RELAY = 'https://jamference-multi.fly.dev';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), dist = join(root, 'dist');
const games = JSON.parse(await readFile(join(root, 'games.json'), 'utf8'));
const env = { ...parseEnv(await readFile(join(root, '.env.local'), 'utf8').catch(() => '')), ...process.env };
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fail = (m) => { console.error('Build stopped: ' + m); process.exit(1); };

const url = (env.SUPABASE_URL || '').trim().replace(/\/+$/, ''), key = (env.SUPABASE_PUBLISHABLE_KEY || '').trim();
if (url && !key) fail('SUPABASE_URL is set in .env.local but SUPABASE_PUBLISHABLE_KEY is not.');
if (key && !url) console.warn('Warning: SUPABASE_URL is blank in .env.local, so play counts are off.');
if (url && !/^https:\/\/[\w.-]+$/.test(url)) fail('SUPABASE_URL should look like https://abcdefgh.supabase.co');
// these values go to every visitor's browser, so only a public key may be used
if (key && !key.startsWith('sb_publishable_')) fail('SUPABASE_PUBLISHABLE_KEY must start with sb_publishable_. Never use a secret or service_role key here.');

for (const k of ['id', 'prefix']) if (new Set(games.map((g) => g[k])).size !== games.length) fail(`two games in games.json share the same ${k}.`);
await mkdir(dist, { recursive: true });
for (const f of await readdir(dist)) if (f !== '.vercel') await rm(join(dist, f), { recursive: true });
const clean = (f) => !/(^|[/\\])\.DS_Store$/.test(f);
await cp(join(root, 'public'), dist, { recursive: true, filter: clean });

for (const g of games) {
  const from = join(root, g.source), to = join(dist, 'play', g.id);
  for (const f of ['index.html', 'controller.html']) await access(join(from, f)).catch(() => fail(`${g.title}: ${join(g.source, f)} is missing.`));
  await access(join(root, 'public/covers', g.id + '.jpg')).catch(() => fail(`${g.title}: add public/covers/${g.id}.jpg (630 x 500 or larger).`));
  await cp(from, to, { recursive: true, filter: clean });
  const page = join(to, 'index.html'), html = await readFile(page, 'utf8');
  if (!html.includes('</head>')) fail(`${g.title}: index.html has no </head>.`);
  const tag = (kind) => `<script src="/switch.js" data-game="${g.id}" data-page="${kind}"></script>\n`;   // must run before the game's scripts
  // playtest-bridge.js exists only in TrAIner's preview
  await writeFile(page, html.replace(/^.*playtest-bridge\.js.*\n/m, '').replace('</head>', `${tag('main')}<script src="/play.js" data-game="${g.id}" defer></script>\n</head>`));
  const pad = join(to, 'controller.html'), padHtml = await readFile(pad, 'utf8');
  if (!padHtml.includes('</head>')) fail(`${g.title}: controller.html has no </head>.`);
  await writeFile(pad, padHtml.replace('</head>', `${tag('phone')}</head>`));
}

const cards = games.map((g) => `    <article class="game">
      <img src="/covers/${g.id}.jpg" alt="" width="630" height="500">
      <h2>${esc(g.title)}</h2>
      <p>${esc(g.tagline)}</p>
      <p class="facts">${esc([g.players, g.modes.join(', ')].join('. '))}.${g.note ? ' ' + esc(g.note) + '.' : ''}</p>
      <a class="play" href="/play/${g.id}/" aria-label="Play ${esc(g.title)}">Play</a>
    </article>`).join('\n');
const edit = async (f, fn) => writeFile(join(dist, f), fn(await readFile(join(dist, f), 'utf8')));
await edit('index.html', (s) => s.replace('<!-- games -->', () => cards));
await edit('play.js', (s) => s.replace('__SUPABASE_URL__', url).replace('__SUPABASE_PUBLISHABLE_KEY__', key));
const moves = games.map(({ id, prefix, title, modes }) => ({ id, prefix, title, couch: modes.includes('Couch'), online: modes.includes('Online'), solo: modes.includes('Single player') }));
await edit('switch.js', (s) => s.replace("'__GAMES__'", () => JSON.stringify(moves)).replace('__RELAY__', RELAY));
await writeFile(join(dist, 'data.js'), `export const RELAY = ${JSON.stringify(RELAY)};\nexport const GAMES = ${JSON.stringify(games.map(({ id, prefix, title }) => ({ id, prefix, title })))};\nexport const SUPABASE_URL = ${JSON.stringify(url)};\nexport const SUPABASE_KEY = ${JSON.stringify(key)};\n`);
console.log(`Built dist/ with ${games.length} games. Play counts: ${url ? 'on' : 'off'}.`);
