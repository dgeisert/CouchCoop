// Films a game for its cover and page:  node tools/film.mjs <id> [http://localhost:8090]
// Needs Google Chrome, ffmpeg, and the site running here (npm start). films/<id>.mjs plays the game:
//
//   export default {
//     url: 'index.html?host=couch',        the page under /play/<id>/ to film
//     size: [1114, 800],                   the window. Keep this shape: the cards on the front page are 418 x 300
//     seconds: 6,                          the length of the film. Show the main thing a player does, more than once
//     crop: [x, y, w, h],                  optional: the part of the window to show
//     still, between,                      optional: the second used for the still, and the wait between pictures (ms)
//     headed: true,                        optional: for games that need a real window (WebGPU)
//     async play({ page, base, wait }) {}  starts a game and keeps it playing by itself; returns when it is worth filming
//   }
// Writes to public/media/<id>/, all in the shape of a card on the front page (418 x 300):
//   cover.gif 418 x 300 (every game needs one before it is published), tile.webp 627 x 450 (the card: sharp on fine screens too),
//   cover.webp 836 x 600 (the game's page), the stills cover.jpg and tile-still.webp, and shot1-3.jpg (not for a game with cards in promo/cards.mjs: tools/promo.mjs makes those).
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CARDS } from '../promo/cards.mjs';
import { chromium } from 'playwright-core';

const [id, site = 'http://localhost:8090'] = process.argv.slice(2), root = new URL('..', import.meta.url).pathname;
const film = (await import(`../films/${id}.mjs`)).default, FPS = 12, wait = (ms) => new Promise((r) => setTimeout(r, ms));
const out = join(root, 'public/media', id), tmp = await mkdtemp(join(tmpdir(), 'film-')), base = `${site}/play/${id}/`;
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: !film.headed, args: ['--mute-audio', '--enable-unsafe-webgpu', '--force-device-scale-factor=1'] });
async function open([width, height]) {
  const page = await (await browser.newContext({ viewport: { width, height } })).newPage();
  page.on('pageerror', (e) => console.warn('page error:', e.message));
  await page.addInitScript(() => { window.NO_INTRO = true; localStorage.setItem('couchcoop.consent', 'no'); localStorage.setItem('couchcoop.name', JSON.stringify('Robin')); });
  await page.goto(base + film.url); await film.play({ page, base: site, wait });
  return page;
}
const ff = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a]);
{
  const page = await open(film.size || [1114, 800]), cdp = await page.context().newCDPSession(page), frames = [];
  cdp.on('Page.screencastFrame', (f) => { frames.push([f.metadata.timestamp, f.data]); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, everyNthFrame: 1 });
  await wait(film.seconds * 1000 + 300); await cdp.send('Page.stopScreencast');
  // the browser sends frames when it can: take the nearest one for each step of the film
  const t0 = frames[0][0], n = Math.floor(film.seconds * FPS);
  for (let i = 0; i < n; i++) { const t = t0 + i / FPS; let best = frames[0]; for (const f of frames) if (Math.abs(f[0] - t) < Math.abs(best[0] - t)) best = f; await writeFile(join(tmp, `f${String(i).padStart(4, '0')}.jpg`), Buffer.from(best[1], 'base64')); }
  console.log(`${frames.length} frames seen, ${n} used`);
  await page.close();
}
const src = ['-framerate', String(FPS), '-i', join(tmp, 'f%04d.jpg')], fit = (film.crop ? `crop=${film.crop[2]}:${film.crop[3]}:${film.crop[0]}:${film.crop[1]},` : '') + 'scale=836:600:force_original_aspect_ratio=increase:flags=lanczos,crop=836:600';
ff(...src, '-vf', fit, '-c:v', 'libwebp_anim', '-loop', '0', '-q:v', '70', '-compression_level', '6', join(out, 'cover.webp'));
ff(...src, '-vf', `${fit},scale=418:300:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer:bayer_scale=4`, '-loop', '0', join(out, 'cover.gif'));
ff('-i', join(tmp, `f${String(Math.floor((film.still || 0) * FPS)).padStart(4, '0')}.jpg`), '-vf', fit, '-q:v', '3', join(out, 'cover.jpg'));
// the front page's cards
ff(...src, '-vf', `${fit},scale=627:450:flags=lanczos`, '-c:v', 'libwebp_anim', '-loop', '0', '-q:v', '78', '-compression_level', '6', join(out, 'tile.webp'));
ff('-i', join(out, 'cover.jpg'), '-vf', 'scale=627:450:flags=lanczos', '-c:v', 'libwebp', '-q:v', '88', join(out, 'tile-still.webp'));
{
  const page = await open([1280, 720]);
  if (!CARDS[id]) for (let i = 1; i <= 3; i++) { await page.screenshot({ path: join(out, `shot${i}.jpg`), type: 'jpeg', quality: 84 }); await wait(film.between || 5000); }
}
await browser.close();
console.log(execFileSync('ls', ['-la', out]).toString());
process.exit();   // a film's own phones may still be connected
