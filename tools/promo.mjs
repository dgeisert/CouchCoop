// A game's three promo pictures, public/media/<id>/shot1-3.jpg (1920 x 1080), for its page: real play with a tilted card of text over it.
//   1. node tools/promo.mjs take <id> [http://localhost:8090] [scene=name,name] [out=/some/folder]
//        plays the scenes of promo/<id>.mjs and takes pictures of them: <scene>-<number>c.jpg without the game's own numbers and bars, h.jpg with.
//        Needs Google Chrome and the site running here (npm start). Play is never twice the same: take a few, and choose by eye.
//   2. node tools/promo.mjs keep <id> <1-3> <picture>      puts the chosen one in promo/play/, as the picture under that card
//   3. node tools/promo.mjs cards [id ...]                 lays the cards of promo/cards.mjs over them (needs no game, and is the same every time)
// promo/<id>.mjs: export default [{ name, play, stage, wait, n, gap }]
//   play(tools)   starts the game on a new page; left out: films/<id>.mjs does it, or the scene goes on from the one before
//   stage         runs in the game after that, as (g, s): the game's own __game and its sim. keys: [...] are pressed.
//   wait, n, gap  ms to wait before the first picture, how many, and the time between them
import { chromium } from 'playwright-core';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const args = process.argv.slice(2), what = args.shift(), root = fileURLToPath(new URL('..', import.meta.url)), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const opt = Object.fromEntries(args.filter((a) => /^\w+=/.test(a)).map((a) => a.split('='))), rest = args.filter((a) => !/^\w+=/.test(a) && !a.startsWith('http'));

if (what === 'keep') { const [id, n, file] = rest; await copyFile(file, join(root, 'promo/play', `${id}-${n}.jpg`)); }
else if (what === 'take') {
  const id = rest[0], site = args.find((a) => a.startsWith('http')) || 'http://localhost:8090', out = opt.out || join(root, 'promo/takes', id), scenes = (await import(`../promo/${id}.mjs`)).default, base = `${site}/play/${id}/`;
  await mkdir(out, { recursive: true });
  let browser, page, hidden = [];
  const open = async (film) => {
    await browser?.close(); hidden = []; browser = await chromium.launch({ channel: 'chrome', headless: !film.headed, args: ['--mute-audio', '--enable-unsafe-webgpu'] });
    page = await (await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 })).newPage(); page.on('pageerror', (e) => console.warn(`  ${id}: ${e.message}`));
    await page.addInitScript(() => { window.NO_INTRO = true; localStorage.setItem('couchcoop.consent', 'no'); localStorage.setItem('couchcoop.name', JSON.stringify('Robin')); });
    const add = page.addStyleTag.bind(page); page.addStyleTag = async (o) => { const h = await add(o); hidden.push(h); return h; };   // what a film hides, this can show again
    await page.goto(base + film.url); await film.play({ page, base: site, wait });
  };
  for (const s of scenes) {
    if (opt.scene && !opt.scene.split(',').includes(s.name)) continue;
    if (s.film || !page) await open(s.film || (await import(`../films/${id}.mjs`)).default);
    if (s.stage) await page.evaluate(`(${s.stage})(window.__game || window.__mc || window.__sb, (window.__game || window.__mc || window.__sb)?.sim)`);
    for (const k of s.keys || []) { await page.keyboard.press(k, { delay: 80 }); await wait(250); }
    await wait(s.wait ?? 1500);
    for (let i = 1; i <= (s.n || 4); i++) {
      await page.screenshot({ path: join(out, `${s.name}-${i}c.jpg`), type: 'jpeg', quality: 90 });
      if (hidden.length) { for (const h of hidden) await h.evaluate((e) => { e.disabled = true; }); await wait(60); await page.screenshot({ path: join(out, `${s.name}-${i}h.jpg`), type: 'jpeg', quality: 90 }); for (const h of hidden) await h.evaluate((e) => { e.disabled = false; }); }
      await wait(s.gap ?? 1500);
    }
  }
  await browser?.close(); console.log(`${id}: ${out}`); process.exit();   // a scene's own phones may still be connected
} else if (what === 'cards') {
  const { CARDS, page: html } = await import('../promo/cards.mjs'), ids = rest.length ? rest : Object.keys(CARDS), browser = await chromium.launch({ channel: 'chrome' }), page = await browser.newPage({ viewport: { width: 1920, height: 1080 } }), sheet = join(root, 'promo/play/.card.html');
  for (const id of ids) for (const [i, c] of CARDS[id].cards.entries()) {
    const picture = join(root, 'promo/play', `${id}-${i + 1}.jpg`); if (!existsSync(picture)) { console.warn(`${id} ${i + 1}: no picture yet`); continue; }
    await writeFile(sheet, html(CARDS[id], c, pathToFileURL(picture).href)); await page.goto(pathToFileURL(sheet).href); await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((m) => m.decode())); });
    const bad = await page.evaluate(() => { const r = document.querySelector('.card').getBoundingClientRect(); return r.left < 20 || r.top < 20 || r.right > 1900 || r.bottom > 1060 ? [r.left, r.top, r.right, r.bottom].map(Math.round).join() : ''; }); if (bad) console.warn(`${id} ${i + 1}: the card runs out of the picture (${bad})`);
    await page.screenshot({ path: join(root, 'public/media', id, `shot${i + 1}.jpg`), type: 'jpeg', quality: 88 });
  }
  await browser.close(); await import('node:fs/promises').then((f) => f.rm(sheet, { force: true }));
} else console.log((await readFile(fileURLToPath(import.meta.url), 'utf8')).split('\n').filter((l) => l.startsWith('//')).join('\n'));
