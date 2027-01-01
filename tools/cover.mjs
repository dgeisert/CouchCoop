// Makes a game's cover, public/covers/<id>.jpg (1260 x 1000), for link previews and the live page:  node tools/cover.mjs <id> [seconds] [http://localhost:8090]
// Plays the game with films/<id>.mjs, waits, and letters the title over the picture in the game's own title font.
//   cover: { size, crop, title: 'CSS for the title', lines: ['First', 'Second'], picture }   goes into films/<id>.mjs. picture: a picture file to use instead of playing. menu: true uses the scene behind the menu.
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';
const [id, more = '0', site = 'http://localhost:8090'] = process.argv.slice(2), root = new URL('..', import.meta.url), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const film = (await import(`../films/${id}.mjs`)).default, c = film.cover || {}, game = JSON.parse(await readFile(new URL('games.json', root), 'utf8')).find((g) => g.id === id), [w, h] = c.size || [1260, 1000];
const browser = await chromium.launch({ channel: 'chrome', headless: !film.headed, args: ['--mute-audio'] }), page = await (await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })).newPage();
await page.addInitScript(() => { window.NO_INTRO = true; localStorage.setItem('couchcoop.consent', 'no'); localStorage.setItem('couchcoop.name', JSON.stringify('Robin')); });
await page.goto(`${site}/play/${id}/${c.menu ? 'index.html' : film.url}`);
if (c.menu) { await page.waitForSelector('#menu.ck-on', { timeout: 60000 }); await page.addStyleTag({ content: 'body > :not(canvas) { opacity: 0 !important; }' }); await wait(3000 + more * 1000); } else if (!c.picture) { await film.play({ page, base: site, wait }); await wait(more * 1000); }
let shot = c.picture ? await readFile(new URL(c.picture, root)) : await page.screenshot({ type: 'png' });
const font = await page.evaluate(() => { const t = document.querySelector('#menu h1, #menu .ck-title, #menu h2') || document.body; return getComputedStyle(t).fontFamily; });
// the title is drawn in the game's page, because its fonts are there
await page.setViewportSize({ width: 1260, height: 1000 });
await page.evaluate(({ src, lines, css, font, crop, w }) => {
  const [x, y, cw] = crop || [0, 0, w], k = 1260 / cw; document.body.innerHTML = ''; document.querySelectorAll('style').forEach((s) => { if (s.textContent.includes('opacity: 0 !important')) s.remove(); }); document.body.style.cssText = 'margin:0;background:none;overflow:hidden';
  const i = new Image(); i.src = src; i.style.cssText = `position:fixed;left:${-x * k}px;top:${-y * k}px;transform-origin:0 0;transform:scale(${k});max-width:none`; const t = document.createElement('div');
  t.style.cssText = `position:fixed;left:0;right:0;top:26px;text-align:center;font:900 150px/0.95 ${font};paint-order:stroke fill;-webkit-text-stroke:26px #2b1a12;color:#ffd76a;letter-spacing:0;text-transform:none;white-space:nowrap;filter:drop-shadow(0 8px 0 #0005);${css || ''}`; t.append(...lines.map((s) => Object.assign(document.createElement('div'), { textContent: s }))); document.body.append(i, t); return i.decode();
}, { src: `data:image/${c.picture ? 'jpeg' : 'png'};base64,${shot.toString('base64')}`, lines: c.lines || [game.title], css: c.title, font, crop: c.crop, w });
await wait(300); await page.screenshot({ path: new URL(`public/covers/${id}.jpg`, root).pathname, type: 'jpeg', quality: 86 }); await browser.close(); console.log(`public/covers/${id}.jpg  ${font}`); process.exit();
