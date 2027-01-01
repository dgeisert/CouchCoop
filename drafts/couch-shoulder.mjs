// Third round: over the shoulder at about 40 degrees, no legs, of the front page's couch scene for David to choose from (2026-12-31). Not part of the build.  node drafts/couch-shoulder.mjs <out folder> [1] [film]
// Puts each scene into the built front page (dist/, served on 8123) and films it.
import { mkdir, readFile } from 'node:fs/promises'; import { chromium } from 'playwright-core';
const out = process.argv[2], only = process.argv[3], r = (x, y, w, h, c, m = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"${m}/>`;
const P = [{ skin: '#f2c19a', shade: '#c98a62', shirt: '#e9583f', edge: '#ff8469' }, { skin: '#a86b43', shade: '#754426', shirt: '#4f9fd6', edge: '#86c8f0' }, { skin: '#f7d3b2', shade: '#cf9a74', shirt: '#8a63d2', edge: '#b190ec' }, { skin: '#f2c19a', shade: '#c98a62', shirt: '#3fa77a', edge: '#74cf9c' }, { skin: '#f2c19a', shade: '#c98a62', shirt: '#ffb631', edge: '#ffd27a' }];
const mirror = (s) => `<g transform="matrix(-1 0 0 1 36 0)">${s}</g>`;
const hand = (p) => r(-4, 8, 3, 12, p.shade) + r(-3, 7, 5, 13, p.skin) + r(-3, 18, 5, 2, p.shade);
const thumb = (p) => `<path fill="${p.shade}" d="M-2 11h4v-1h2v-1h2v-2h5v5h-1v2h-2v1h-2v1h-2v1h-6z"/><path fill="${p.skin}" d="M-2 12h4v-1h2v-1h2v-2h4v3h-1v2h-2v1h-2v1h-7z"/>` + r(8, 8, 2, 1, '#fff', ' opacity=".55"');
// 36 x 20, hands 4 more on each side
const pad = (p, n, at) => `<g transform="${at}" style="--n:${n}"><path fill="#080d24" d="M1 0h34v1h1v19h-1v1h-34v-1h-1v-19h1z"/><path fill="#7685c4" d="M1 0h34v1h-34z"/>${r(3, 2, 30, 17, '#2a56b8')}${r(3, 2, 30, 1, '#4c7de0')}<path fill="#173680" d="M7 5h7v1h1v1h1v7h-1v1h-1v1h-7v-1h-1v-1h-1v-7h1v-1h1z"/><g class="stick">${r(8, 7, 5, 7, '#fff3dc')}${r(7, 8, 7, 5, '#fff3dc')}</g>${r(16, 4, 4, 1, '#8fb0f5')}${r(20, 10, 5, 5, '#ff5a5f')}${r(26, 5, 5, 5, '#ffb631')}${r(20, 14, 5, 1, '#b02f3c')}${r(26, 9, 5, 1, '#b8770f')}<g class="lit a">${r(19, 9, 7, 7, '#fff')}${r(20, 10, 5, 5, '#ffc2c4')}</g><g class="lit b">${r(25, 4, 7, 7, '#fff')}${r(26, 5, 5, 5, '#ffe7a8')}</g>${hand(p)}${mirror(hand(p))}<g class="left">${thumb(p)}</g>${mirror(`<g class="right">${thumb(p)}</g>`)}</g>`;
const bezel = (x, y, w, h) => `<path fill="#080d24" fill-rule="evenodd" d="M${x} ${y}h${w}v${h}h-${w}zM${x + 8} ${y + 8}v${h - 16}h${w - 16}v-${h - 16}z"/>` + r(x + 2, y - 2, w - 4, 2, '#3a4a94');
// a round shape in chunky pixels: at(u, v) gives the colour, u and v run from -1 to 1 (v = -1 is the side towards the TV)
const blob = (w, h, at, c = 2, x0 = 0, y0 = 0) => { let s = ''; const nx = w / c, ny = h / c; for (let j = 0; j < ny; j++) { let from = 0, col = null; for (let i = 0; i <= nx; i++) { const u = (i + .5) / nx * 2 - 1, v = (j + .5) / ny * 2 - 1, k = i < nx && u * u + v * v < 1.04 ? at(u, v, i, j) : null; if (k !== col) { if (col) s += r(x0 - w / 2 + from * c, y0 - h / 2 + j * c, (i - from) * c, c, col); from = i; col = k; } } } return s; };
const ears = (p) => r(-19, 0, 4, 8, p.skin) + r(15, 0, 4, 8, p.skin) + r(-19, 6, 4, 2, p.shade) + r(15, 6, 4, 2, p.shade), neck = (p) => r(-7, 12, 14, 12, p.skin) + r(-7, 16, 14, 3, p.shade);
// the light falls on the top of the head, the back of it is darker
const hair = (u, v, base, dark, light) => (u + .28) ** 2 + (v + .62) ** 2 * 1.6 < .1 ? light : v > .66 || (v > .1 && Math.abs(u) > .8) ? dark : base;
// heads from over the shoulder, about 40 degrees down: the crown is in the upper third, the back of the head below it
const TOPS = [
  (p) => neck(p) + ears(p) + blob(32, 34, (u, v, i) => (i === 7 && v < -.38 ? '#d9a47c' : Math.abs(Math.abs(u) - (.62 - .5 * (v + .5))) < .07 && v > -.5 && v < .45 ? '#472716' : hair(u, v, '#5a3421', '#472716', '#7d4d33'))) + r(-6, -2, 12, 4, '#ff8fa3') + r(-6, 1, 12, 1, '#d9637a') + r(-6, 2, 12, 2, '#6d4129') + r(-8, 4, 16, 18, '#6d4129') + r(-6, 22, 12, 4, '#6d4129') + r(-4, 26, 8, 2, '#5a3421') + r(-4, 4, 2, 20, '#8a5a3c') + r(3, 4, 2, 20, '#5a3421'),
  (p) => neck(p) + ears(p) + blob(32, 32, (u, v) => { const du = u, dv = (v + .42) * 1.35, d = Math.hypot(du, dv), t = Math.atan2(dv, du) + d * 2.6; return v > .82 && Math.abs(u) < .5 ? p.shade : d < .13 ? '#6b5480' : Math.sin(t * 4) > .7 && d < 1 ? '#4b3859' : v > .5 ? '#1c1224' : '#2a1d33'; }),
  (p) => neck(p) + blob(32, 32, (u, v) => v > .7 ? '#b87d22' : '#e0a23a', 2, 0, 3) + blob(34, 34, (u, v) => { const rim = .52 - .34 * u * u; return v > rim ? null : v > rim - .3 ? (v > rim - .1 ? '#d9c9a4' : '#fff3dc') : Math.abs(Math.sin(Math.atan2(v + .72, u) * 3)) < .16 && v > -.6 ? '#a81f2e' : (u + .42) ** 2 + (v + .45) ** 2 < .05 ? '#f0626c' : '#d4303f'; }) + r(-4, -20, 8, 10, '#fff3dc') + r(-6, -18, 12, 6, '#fff3dc') + r(-4, -12, 8, 2, '#d9c9a4'),
  (p) => blob(34, 34, (u, v, i) => (i === 10 && v < -.38 ? '#e8b48c' : hair(u, Math.min(v, 0), '#a3452a', '#8a3620', '#cc6a48'))) + r(-18, 2, 36, 18, '#a3452a') + r(-16, 20, 32, 4, '#a3452a') + r(-12, 24, 24, 2, '#8a3620') + [-12, -4, 6, 12].map((x) => r(x, 6, 2, 18, '#8a3620')).join('') + r(-8, 2, 2, 18, '#cc6a48') + r(2, 0, 2, 14, '#cc6a48')];
// one player: phone in front, then arms, shoulders and the head nearest to us
const above = (p, n, x, y) => `<g transform="translate(${x} ${y})">${pad(p, n, 'translate(-18 -41)')}`
  + [-1, 1].map((k) => { const q = (a, b, w, h, c) => r(k < 0 ? -a - w : a, b, w, h, c); return q(17, -23, 6, 6, p.skin) + q(17, -19, 6, 2, p.shade) + q(16, -17, 8, 8, p.shirt) + q(16, -17, 8, 2, p.edge) + q(17, -10, 8, 8, p.shirt) + q(18, -3, 8, 10, p.shirt) + q(22, -15, 2, 6, p.edge) + q(23, -9, 2, 7, p.edge) + q(24, -2, 2, 10, p.edge) + q(16, -10, 1, 8, p.shade2) + q(17, -3, 1, 6, p.shade2); }).join('')
  + r(-22, 3, 44, 4, p.shirt) + r(-25, 7, 50, 40, p.shirt) + r(-24, 5, 6, 2, p.edge) + r(18, 5, 6, 2, p.edge) + r(-20, 3, 40, 2, p.edge) + r(-17, 14, 34, 12, p.shade2) + `<g>${TOPS[n](p)}</g></g>`;
['#b83c28', '#33739f', '#6546a3', '#2b7d59'].forEach((c, i) => { P[i].shade2 = c; });
// the couch: seat between the players, arms going away from us, then the back, nearest to us
const seat = (x0, x1, y, yb, seams) => r(x0 + 8, y, x1 - x0 - 16, 60, '#d96f1f') + r(x0 + 8, y, x1 - x0 - 16, 3, '#ff9640') + seams.map((x) => r(x, y, 2, 60, '#a9501a')).join('') + [x0, x1 - 20].map((x) => r(x + 2, y - 4, 16, 2, '#ff8f5e') + r(x, y - 2, 20, 70, '#ff8f5e') + r(x + 14 * (x === x0), y, 6, 60, '#ff6b35')).join('');
const back = (x0, x1, y, seams) => r(x0 + 4, y, x1 - x0 - 8, 2, '#ffd09a') + r(x0 + 2, y + 2, x1 - x0 - 4, 4, '#ffb76b') + r(x0, y + 6, x1 - x0, 40, '#ff9640') + seams.map((x) => r(x, y + 2, 2, 40, '#d96f1f')).join('');
const stand = (x0, x1, y) => r(x0, y, x1 - x0, 4, '#e09a55') + r(x0 + 3, y + 4, x1 - x0 - 6, 18, '#6d3813') + r(x0 + 3, y + 4, x1 - x0 - 6, 2, '#4f270c') + [0, 1, 2].map((i) => r(x0 + 8 + i * 75, y + 8, 70, 11, '#8a4a1e')).join('');
const four = [82, 134, 186, 238];
const OPT = {
  1: { tv: [60, 8, 200, 113], room: 1, front: bezel(52, 0, 216, 129) + stand(42, 278, 129) + seat(38, 282, 146, 0, [107, 159, 211]) + four.map((x, n) => above(P[n], n, x, 155)).join('') + back(34, 286, 179, [107, 159, 211]) },
};
const room = 'data:image/png;base64,' + (await readFile(new URL('../tools/room.png', import.meta.url))).toString('base64');
const b = await chromium.launch({ channel: 'chrome' });
await Promise.all(Object.entries(OPT).filter(([k]) => !only || k === only).map(async ([k, o]) => {
  const dir = `${out}/o${k}`; await mkdir(dir, { recursive: true });
  const set = async (p) => { await p.addInitScript(() => localStorage.setItem('couchcoop.consent', 'no')); await p.goto('http://localhost:8123/'); await p.evaluate(({ o, room }) => {
    const [x, y, w, h] = o.tv, s = document.querySelector('.scene'); s.querySelector(':scope > img').style.visibility = 'hidden'; Object.assign(s.querySelector('.tv').style, { left: x / 3.2 + '%', top: y / 2 + '%', width: w / 3.2 + '%', height: h / 2 + '%' });
    s.querySelector('.pads').innerHTML = (o.room ? `<svg width="40" height="200" viewBox="0 0 40 200"><image href="${room}" width="320" height="200" style="image-rendering:pixelated"/></svg><svg x="272" width="48" height="200" viewBox="272 0 48 200"><image href="${room}" width="320" height="200" style="image-rendering:pixelated"/></svg><rect x="270" y="64" width="2" height="8" fill="#ffb631"/>` : '') + o.front.replace('ROOM', room); }, { o, room }); await p.waitForTimeout(900); };
  const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }); await set(p);
  const q = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }); await set(q); await q.screenshot({ path: `${out}/o${k}-phone.png` });
  if (process.argv[4] !== 'film') { await p.screenshot({ path: `${out}/o${k}.png` }); return; }
  const c = { x: 0, y: 0, width: 1440, height: 640 };
  for (let i = 0; i < 75; i++) { await p.evaluate((t) => document.querySelectorAll('.pads *').forEach((e) => e.getAnimations().forEach((a) => { a.pause(); a.currentTime = t; })), 8000 + i * 80); await p.screenshot({ path: `${dir}/${String(i).padStart(3, '0')}.png`, clip: c }); }
}));
await b.close(); process.exit();
