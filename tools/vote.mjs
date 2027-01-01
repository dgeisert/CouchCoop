// Votes for the next game with real browsers, on the couch and online:  npm run test:vote   (needs Google Chrome, and a site built for
// this address: RELAY=http://localhost:8090 node tools/build.mjs). SHOTS=folder keeps pictures.
// The parts have rooms of their own and run side by side; PART=couch,online runs only those, GAME=survivor
// starts them in another game.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PORT = +(process.env.PORT || 8090), U = `http://localhost:${PORT}/play/`, SHOTS = process.env.SHOTS, root = fileURLToPath(new URL('..', import.meta.url));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, what, ms = 25000) {
  const t = Date.now(); let last;
  while (Date.now() - t < ms) { try { if ((last = await fn())) return last; } catch (e) { last = e.message.slice(0, 200); } await sleep(150); }
  throw new Error(`waited ${ms / 1000} s for: ${what} (last: ${JSON.stringify(last)})`);
}
const ok = (t) => console.log('ok  ' + t), errors = [];
const same = (a, b, what) => { if (a !== b) throw new Error(`${what}: ${JSON.stringify(a)} instead of ${JSON.stringify(b)}`); };
// all these groups share one address, which the relay would otherwise slow down
const server = spawn(process.execPath, ['tools/serve.mjs', String(PORT), '--relay'], { cwd: root, stdio: 'ignore', env: { ...process.env, MP_MAX_NEW: '5000' } }); process.on('exit', () => server.kill());
const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required', '--enable-unsafe-webgpu', ...(process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu'] : ['--enable-unsafe-swiftshader'])] });
async function open(name, url, size) {
  const phone = size === 'phone', ctx = await browser.newContext(phone ? { viewport: { width: 740, height: 360 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript(() => { try { localStorage.setItem('couchcoop.choice', 'no'); } catch (e) { /* */ } });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errors.push(`${name}: ${e.message}`)); await p.goto(url); return p;
}
const shot = async (p, n) => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${n}.png` }); };
const head = (p) => p.evaluate(() => document.querySelector('#cc-pick h2')?.textContent || '');
const line = (p) => p.evaluate(() => document.querySelector('#cc-pick p')?.textContent || '');
const choose = (p, text) => p.locator('#cc-pick button', { hasText: text }).first().click();
const gameOf = (p) => new URL(p.url()).pathname.split('/')[2];
const codeOn = (p) => until(() => p.evaluate(() => { const m = /\b[A-HJ-NP-Z]{4}\b/.exec(document.querySelector('#roomCode, #cc-code')?.textContent || ''); return m && m[0]; }), 'a room code');
/** Opens the picker the way a player does: the game's own button, once the intro no longer covers it. */
const openPicker = async (p) => { await until(() => p.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /Play something different/.test(x.textContent) && x.offsetParent); if (!b) return false; b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(); if (!b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))) return false; b.click(); return true; }), 'the "Play something different" button'); await p.waitForSelector('#cc-pick', { timeout: 5000 }); };
async function phone(name, game, code) {
  const p = await open(name, `${U}${game}/controller.html?room=${code}`, 'phone');
  await until(() => p.evaluate((n) => { const i = document.querySelector('#name, #nameInput, input[type=text]'); if (!i) return false; i.value = n; i.dispatchEvent(new Event('input', { bubbles: true })); return true; }, name), 'the name field');
  await p.evaluate(() => { const f = document.querySelector('form'), b = f?.querySelector('button.big, button[type=submit], button'); (b || [...document.querySelectorAll('button')].find((x) => /join/i.test(x.textContent))).click(); });
  return p;
}

const from = process.env.GAME || 'dumplings';
const PARTS = {
  async couch() {
  // ---------------------------------------------------------------- on the couch, started from a phone
  const tv = await open('tv', `${U}${from}/index.html?host=couch`); const code = await codeOn(tv);
  const [a, b, c] = [await phone('Ann', from, code), await phone('Bob', from, code), await phone('Cat', from, code)];
  await sleep(2500);
  await openPicker(a); await shot(a, '1-phone-picker'); await choose(a, 'Let everyone vote');
  for (const p of [tv, a, b, c]) await until(async () => /^Vote for/.test(await head(p)), 'the vote on every screen', 8000);
  ok('a phone starts a vote, and it opens on every screen');
  await choose(a, 'Meowy'); await choose(b, 'Snowball'); await until(async () => / 2 of 3 voted/.test(await line(tv)), 'two votes on the TV', 5000);
  await choose(b, 'Meowy'); await until(() => tv.evaluate(() => [...document.querySelectorAll('#cc-pick .votes')].some((v) => v.textContent === '2 votes')), 'a changed vote', 5000); same(/ 2 of 3 voted/.test(await line(tv)), true, 'still two voters');
  ok('votes are counted, and can be changed'); await shot(a, '2-phone-vote');
  const d = await phone('Dan', from, code); await until(async () => /^Vote for/.test(await head(d)), 'the vote on a late phone', 15000); await until(async () => /of 4 voted/.test(await line(tv)), 'four voters', 5000); ok('somebody who joins late can vote too');
  await d.close(); await until(async () => /of 3 voted/.test(await line(tv)), 'the vote without someone who left', 10000); ok('somebody who leaves is not waited for');
  await choose(c, 'Snowball'); const t0 = Date.now(); await until(async () => /Meowy.* wins!/.test(await head(tv)), 'the winner', 9000); if (Date.now() - t0 > 8000) throw new Error('did not end early'); await shot(tv, '4-tv-winner'); await shot(b, '5-phone-winner');
  for (const p of [tv, a, b, c]) await until(() => gameOf(p) === 'meowy', 'everyone in the winning game', 20000);
  same(await codeOn(tv), code, 'the room code'); ok('the winner opens on the TV and every phone, with the same code');
  await openPicker(tv); await choose(tv, 'Let everyone vote'); for (const p of [a, b, c]) await until(async () => /^Vote for/.test(await head(p)), 'a vote in the new game', 15000); ok('the next vote works from the game they moved to');
  },
  async stay() {
  // ---------------------------------------------------------------- cancelled, and nobody votes
  const tv = await open('tv 2', `${U}meowy/index.html?host=couch`), code = await codeOn(tv);
  const [a, b, c] = [await phone('Eve', 'meowy', code), await phone('Fay', 'meowy', code), await phone('Gil', 'meowy', code)];
  await sleep(2500); await openPicker(tv); await shot(tv, '6-tv-picker'); await choose(tv, 'Let everyone vote'); await until(async () => /^Vote for/.test(await head(b)), 'a second vote', 8000); await choose(a, 'Trundle'); await choose(b, 'Trundle'); await until(async () => /2 of 3/.test(await line(tv)), 'two votes', 5000); await shot(tv, '3-tv-vote');
  await choose(tv, 'Cancel the vote'); for (const p of [tv, a, b, c]) await until(async () => !(await p.$('#cc-pick')), 'the vote closed', 5000); ok('cancelling closes it everywhere');
  await openPicker(tv); await choose(tv, 'Let everyone vote'); await until(async () => /We stay with/.test(await head(b)), 'nobody voted', 40000); await until(async () => !(await b.$('#cc-pick')) && !(await tv.$('#cc-pick')), 'closed after nobody voted', 8000); same(gameOf(tv), 'meowy', 'the game'); ok('when nobody votes, everyone stays');
  await openPicker(b); await b.locator('#cc-pick .g', { hasText: 'Snowball' }).click(); for (const p of [tv, a, b, c]) await until(() => gameOf(p) === 'snowball', 'a direct pick', 20000); ok('picking a game directly still works after a vote');
  },
  async online() {
  // ---------------------------------------------------------------- online: the host votes too
  const tv = await open('host', `${U}${from}/index.html?host=online`), code = await codeOn(tv);
  const g = await open('guest', `${U}${from}/index.html?join=${code}`);
  await until(() => g.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /^join/i.test(x.textContent.trim()) && x.offsetParent), i = [...document.querySelectorAll('input')].find((x) => x.offsetParent && /name/i.test(x.id + x.name + x.placeholder + x.getAttribute('aria-label') + x.closest('label')?.textContent)); if (i && !i.value) { i.value = 'Gus'; i.dispatchEvent(new Event('input', { bubbles: true })); } if (b) b.click(); return !!b; }), 'the join button'); await sleep(4000);
  await openPicker(tv); await choose(tv, 'Let everyone vote'); await until(async () => /^Vote for/.test(await head(g)), 'the vote for a guest', 8000); same(/of 2 voted/.test(await line(tv)), true, 'host and guest are both voters');
  await choose(tv, 'Any of them'); await choose(g, 'Trundle'); await shot(g, '7-guest-vote'); for (const p of [tv, g]) await until(() => gameOf(p) === 'trundle', 'both in the winning game', 25000); ok('online: the host and a guest vote and move together');
  },
};

try {
  await sleep(700);
  const names = process.env.PART ? process.env.PART.split(',') : Object.keys(PARTS);
  const done = await Promise.allSettled(names.map((n) => PARTS[n]()));
  done.forEach((r, i) => { if (r.status === 'rejected') { process.exitCode = 1; console.error(`FAIL ${names[i]}: ${r.reason.message}`); } });
  if (errors.length) { process.exitCode = 1; console.error('page errors:\n' + errors.join('\n')); }
  if (!process.exitCode) console.log('All good.');
} finally { await browser.close(); server.kill(); }
