// Tries the statistics from end to end (npm run test:stats, needs Google Chrome): a copy of the site, its relay and the database file in a small
// Postgres on this machine, a visitor who says no, one who says yes, plays and comes back, and then the dashboards on what was counted.
// PART=visitor and PART=dashboards do half each, and may run side by side. SHOTS=/some/folder also saves pictures.
import http from 'node:http';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { cp, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { PGlite } from '@electric-sql/pglite';
const root = fileURLToPath(new URL('../', import.meta.url)), dir = await mkdtemp(join(tmpdir(), 'cc-stats-')), PART = process.env.PART || 'visitor,dashboards', PORT = PART === 'dashboards' ? 8193 : 8191, SITE = `http://localhost:${PORT}`, DB = `http://localhost:${PORT + 1}`, sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ------------------------------------------------------------------ a stand-in for Supabase
const db = new PGlite();
await db.exec(`create role anon; create role authenticated; create schema auth; create table auth.users (id uuid primary key); create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$; grant usage on schema auth to anon, authenticated;`);
await db.exec(await readFile(join(root, 'supabase/setup.sql'), 'utf8')); await db.exec("set request.headers = '{\"cf-ipcountry\":\"GB\"}'");
let calls = [], line = Promise.resolve();
const api = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', '*'); if (req.method === 'OPTIONS') return res.end();
  let t = ''; for await (const c of req) t += c; const fn = req.url.split('/').pop(), args = JSON.parse(t || '{}'), k = Object.keys(args); calls.push({ fn, args });
  line = line.then(async () => {
    try { await db.exec('set role anon'); const r = (await db.query(`select public.${fn.replace(/\W/g, '')}(${k.map((n, i) => `${n.replace(/\W/g, '')} => $${i + 1}`).join(', ')}) as r`, k.map((n) => (typeof args[n] === 'object' && args[n] ? JSON.stringify(args[n]) : args[n])))).rows[0].r; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(r ?? null)); }
    catch (e) { res.statusCode = 400; res.end(JSON.stringify({ code: e.code, message: e.message })); console.log('database:', fn, e.message); } finally { await db.exec('reset role'); }
  });
}).listen(PORT + 1);
const env = { ...process.env, DIST: join(dir, 'dist'), RELAY: SITE, SUPABASE_URL: DB, SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test' };
if (PART.includes('visitor')) execFileSync('node', [join(root, 'tools/build.mjs')], { env, stdio: ['ignore', 'ignore', 'inherit'] });
const server = PART.includes('visitor') ? spawn('node', [join(root, 'tools/serve.mjs'), String(PORT), '--relay'], { env, stdio: 'ignore' }) : null; if (server) await sleep(1200);
const browser = await chromium.launch({ channel: 'chrome' }); const bad = [];
const count = async (metric, key, game = '') => (await db.query('select coalesce(sum(n), 0)::int n from couchcoop_stats where metric = $1 and game = $2 and ($3::text is null or key = $3)', [metric, game, key ?? null])).rows[0].n;
const listen = (p) => { p.on('pageerror', (e) => bad.push(e.message)); p.on('console', (m) => { if (/Content Security|stats\.js/.test(m.text())) bad.push(m.text()); }); return p; };
const settle = async () => { await sleep(700); await line; };
async function visitor() {
  // ---------------------------------------------------------------- no answer, and a no: nothing is sent, nothing is stored
  const no = await browser.newContext(), a = listen(await no.newPage()); await a.goto(SITE); await a.waitForSelector('#cookies');
  await a.click('.game .details'); await a.waitForSelector('.gamepage'); await settle(); assert.deepEqual(calls.filter((c) => /stats|play|error/.test(c.fn)), [], 'nothing before an answer');
  await a.click('#cookies button:text-is("Reject")'); await a.goto(SITE + '/play/snowball/'); await sleep(2500); await a.goto(SITE); await settle();
  assert.deepEqual(calls.filter((c) => /stats|play|error/.test(c.fn)), [], 'nothing after a no'); assert.equal(await a.evaluate(() => localStorage.getItem('couchcoop.seen')), null);
  if (process.env.SHOTS) { await a.setViewportSize({ width: 375, height: 700 }); await a.click('footer [data-cookies]'); await a.click('#cookies .link'); await a.screenshot({ path: join(process.env.SHOTS, 'question-phone.png') }); await a.click('#cookies button:text-is("Reject")'); await a.setViewportSize({ width: 1280, height: 720 }); }
  // ---------------------------------------------------------------- errors only
  await a.click('footer [data-cookies]'); await a.click('#cookies .link'); await a.click('#cookies .choose label:nth-child(2)'); if (process.env.SHOTS) await a.screenshot({ path: join(process.env.SHOTS, 'question.png') }); await a.click('#cookies button:text-is("Save my choice")');
  assert.deepEqual(await a.evaluate(() => { const { stats, errors } = CCStats.choice(); return { stats, errors }; }), { stats: false, errors: true }); await a.goto(SITE + '/scores/'); await settle(); assert.equal(calls.filter((c) => /count/.test(c.fn)).length, 0);
  // ---------------------------------------------------------------- a yes, and a visit
  const yes = await browser.newContext({ viewport: { width: 1280, height: 800 } }), p = listen(await yes.newPage()); await p.goto(SITE + '/?utm_source=test&utm_medium=post', { referer: 'https://www.example.org/a/private/path?x=1' }); await p.click('#cookies button:text-is("Accept")');
  await p.fill('#q', 'zzzz secret words'); await p.press('#q', 'Tab'); await p.fill('#q', ''); await p.click('#cats'); await p.click('#filters label >> nth=0'); await p.click('.tools #cats');
  await p.click('.game:not([hidden]) .details'); await p.waitForSelector('.gamepage'); const g = await p.getAttribute('.gamepage', 'data-game'); await p.click('.gamepage .play.big'); await sleep(4000);
  await p.goto(SITE + '/play/wildwake/index.html?room=QQWW&host=couch'); await sleep(5000);
  const phone = listen(await yes.newPage()); await phone.goto(SITE + '/play/wildwake/controller.html?room=QQWW'); await sleep(4000);
  await phone.close(); await p.bringToFront(); await sleep(4000); await p.goto(SITE + '/cookies/'); await settle();
  assert.match(await p.textContent('#choice'), /statistics on, error reports on/);
  assert.equal(await count('visit', 'new'), 1); assert.equal(await count('visit'), 1); for (const k of ['day', 'week', 'month']) assert.equal(await count('people', k), 1, k);
  assert.equal(await count('source', 'example.org'), 1); assert.equal(await count('campaign', 'test / post / -'), 1); assert.equal(await count('country', 'GB'), 1); assert.equal(await count('device', 'computer'), 1); assert.equal(await count('entry', 'home'), 1);
  assert.equal(await count('search', 'found nothing'), 1); assert.equal(await count('filter'), 1); assert.equal(await count('view', 'home'), 1); assert.equal(await count('flow', `home>game:${g}`), 1); assert.equal(await count('flow', `game:${g}>play:${g}`), 1); assert.equal(await count('start', 'game page', g), 1); assert.equal(await count('click', 'play: game page', g), 1);
  assert.equal(await count('mode', 'couch', 'wildwake'), 1); assert.ok(await count('secs', 'couch', 'wildwake') >= 5); assert.equal(await count('phone', null, 'wildwake'), 1); assert.equal(await count('visit'), 1, 'a phone is not a visit');
  // ---------------------------------------------------------------- back nine days later, and then a no
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('couchcoop.seen')), d = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10); localStorage.setItem('couchcoop.seen', JSON.stringify({ ...s, made: d(9), day: d(9), week: 'old', first: s.first, at: Date.now() - 9 * 864e5 })); });
  const q = listen(await yes.newPage()); await q.goto(SITE); await sleep(500); await q.goto(SITE + '/scores/'); await settle(); assert.equal(await count('visit', 'returning'), 1); assert.equal(await count('back', '8 to 14 days'), 1); assert.equal(await count('people', 'day'), 2);
  const sent = JSON.stringify(calls.filter((c) => c.fn.endsWith('count_stats'))); for (const x of ['secret', 'private', 'QQWW', 'qqww']) assert.ok(!sent.includes(x), `${x} was sent`);
  await q.click('footer [data-cookies]'); await q.click('#cookies button:text-is("Reject")'); const n = calls.length; await q.goto(SITE); await settle(); assert.equal(calls.slice(n).filter((c) => /count/.test(c.fn)).length, 0); assert.deepEqual(await q.evaluate(() => [localStorage.getItem('couchcoop.seen'), sessionStorage.getItem('couchcoop.visit')]), [null, null], 'a no removes what was stored');
  // ---------------------------------------------------------------- yes from last year: asked again. An answer of half a year ago: asked again
  for (const v of ['yes', 'all 2026-01-01', 'no 2026-01-01']) { const c = await browser.newContext(); await c.addInitScript((x) => localStorage.setItem('couchcoop.choice', x), v); const r = await c.newPage(); await r.goto(SITE); await r.waitForSelector('#cookies', { timeout: 3000 }); assert.equal(await r.evaluate(() => CCStats.choice().stats), false); await c.close(); }
  assert.deepEqual(bad, [], 'no errors on the pages');
}
async function dashboards() {
  await db.exec("select public.couchcoop_count_stats('[[\"\",\"visit\",\"new\",1],[\"\",\"people\",\"day\",1],[\"\",\"view\",\"home\",1],[\"\",\"source\",\"example.org\",1],[\"wildwake\",\"start\",\"front page\",1],[\"wildwake\",\"secs\",\"couch\",300]]')");      // one visitor: a dashboard with almost nothing in it
  // ---------------------------------------------------------------- the dashboards, as a file
  await cp(join(root, 'dashboards'), join(dir, 'dashboards'), { recursive: true }); const key = (await readFile(join(root, 'dashboards/key.js'), 'utf8')).replace(/"url": ".*?"/, `"url": "${DB}"`); await writeFile(join(dir, 'dashboards/key.js'), key);
  await Promise.all(['light', 'dark'].flatMap((scheme) => ['', '?example'].map(async (q) => {
    const c = await browser.newContext({ viewport: { width: 1360, height: 900 }, colorScheme: scheme }), t = await c.newPage(), wrong = []; t.on('pageerror', (e) => wrong.push(e.stack)); t.on('console', (m) => { if (m.type() === 'error') wrong.push(m.text()); });
    for (const tab of ['overview', 'games', 'game', 'visitors', 'pages', 'players', 'health']) {
      await t.goto('file://' + join(dir, 'dashboards/index.html') + q + '#' + tab); await t.waitForSelector('main:not(.busy) > *'); await sleep(200);
      if (process.env.SHOTS) await t.screenshot({ path: join(process.env.SHOTS, `${q ? 'example' : 'real'}-${scheme}-${tab}.png`), fullPage: true });
      const wide = await t.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(wide <= 0, `${tab} is ${wide} too wide`);
    }
    assert.deepEqual(wrong, [], 'no errors on the dashboards'); await c.close();
  })));
}
try {
  if (PART.includes('visitor')) await visitor();
  if (PART.includes('dashboards')) await dashboards();
  console.log(`The statistics work: ${PART}.`);
} finally { await browser.close(); server?.kill(); api.close(); await db.close(); }
