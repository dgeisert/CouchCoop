// Second round: three over-the-shoulder drafts, seen from above, of the front page's couch scene for David to choose from (2026-12-31). Not part of the build.  node drafts/couch-above.mjs <out folder> [1|2|3] [film]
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
const lit = (u, v, a, dark, light) => v > .62 || (v > .3 && Math.abs(u) > .74) ? dark : (u + .3) ** 2 + (v + .42) ** 2 < .1 ? light : a;
const ears = (p) => r(-19, -2, 4, 8, p.skin) + r(15, -2, 4, 8, p.skin) + r(-19, 4, 4, 2, p.shade) + r(15, 4, 4, 2, p.shade), nose = (p) => r(-8, -16, 16, 4, p.skin) + r(-2, -19, 4, 4, p.skin);
// the tops of the heads, around 0,0, facing the TV
const TOPS = [
  (p) => nose(p) + ears(p) + blob(32, 30, (u, v, i) => (i === 7 && v < .35 ? '#d9a47c' : (Math.abs(Math.abs(u) - (.8 - .5 * (v + 1) / 2)) < .07 && v > -.5) ? '#472716' : lit(u, v, '#5a3421', '#472716', '#7d4d33'))) + r(-6, 8, 12, 4, '#ff8fa3') + r(-6, 12, 12, 4, '#6d4129') + r(-8, 16, 16, 12, '#5a3421') + r(-6, 28, 12, 4, '#5a3421') + r(-2, 16, 2, 14, '#7d4d33') + r(4, 16, 2, 12, '#472716'),
  (p) => nose(p) + ears(p) + blob(32, 30, (u, v, i, j) => { const d = Math.hypot(u, v - .15), t = Math.atan2(v - .15, u) + d * 3.2; return d < .12 ? '#6b5480' : Math.sin(t * 4) > .72 && d < .85 ? '#4b3859' : v > .6 ? '#1c1224' : '#2a1d33'; }),
  (p) => nose(p) + blob(34, 22, (u, v) => v > .8 ? '#b87d22' : '#e0a23a', 2, 0, 10) + blob(34, 30, (u, v) => { const d = Math.hypot(u, v), t = Math.atan2(v, u); return d > .78 ? (v > .5 ? '#d9c9a4' : '#fff3dc') : Math.abs(Math.sin(t * 3 + .5)) < .16 ? '#a81f2e' : (u + .3) ** 2 + (v + .35) ** 2 < .07 ? '#f0626c' : '#d4303f'; }) + r(-4, -6, 8, 12, '#fff3dc') + r(-6, -4, 12, 8, '#fff3dc') + r(-4, 4, 8, 2, '#d9c9a4'),
  (p) => nose(p) + r(-18, 0, 36, 22, '#a3452a') + r(-16, 22, 32, 4, '#a3452a') + r(-12, 26, 24, 2, '#8a3620') + [-12, -4, 6, 12].map((x) => r(x, 12, 2, 13, '#8a3620')).join('') + r(-8, 10, 2, 14, '#cc6a48') + blob(34, 30, (u, v, i) => (i === 10 && v < .3 ? '#e8b48c' : lit(u, Math.min(v, .5), '#a3452a', '#8a3620', '#cc6a48')))];
const TR = ['#4a5ab0', '#8a5a3c', '#55658a', '#6d5a9e'];
// one player seen from above and behind; drawn from far to near: knees, phone, arms, shoulders, head
const legs = (n, len) => [-1, 1].map((s) => { const x = s < 0 ? -17 : 3, t = -39 - len; return r(x + 2, t, 10, 2, TR[n]) + r(x, t + 2, 14, len + 28, TR[n]) + r(x + 2, t + 2, 8, 2, '#fff', ' opacity=".22"') + r(x + 12, t + 2, 2, len + 26, '#080d24', ' opacity=".25"'); }).join('');
const above = (p, n, x, y, s = 1, len = 16) => `<g transform="translate(${x} ${y}) scale(${s})">${r(-26, -8, 52, 32, '#080d24', ' opacity=".18"')}${len ? legs(n, len) : ''}${pad(p, n, 'translate(-18 -39)')}`
  + [-1, 1].map((k) => { const q = (a, b, w, h, c) => r(k < 0 ? -a - w : a, b, w, h, c); return q(17, -21, 6, 6, p.skin) + q(17, -17, 6, 2, p.shade) + q(16, -15, 9, 22, p.shirt) + q(16, -15, 9, 2, p.edge) + q(23, -13, 2, 20, p.edge); }).join('')
  + blob(52, 26, (u, v) => v > .5 ? p.shade2 : v < -.4 ? p.edge : p.shirt, 2, 0, 9) + `<g>${blob(36, 30, () => p.shade2, 2, 0, 3)}${TOPS[n](p)}</g></g>`;
['#b83c28', '#33739f', '#6546a3', '#2b7d59'].forEach((c, i) => { P[i].shade2 = c; });
// the couch from above: seat, arms, then the top of the back, nearest to us
const seat = (x0, x1, y, yb, seams) => r(x0 + 8, y, x1 - x0 - 16, 80, '#d96f1f') + r(x0 + 8, y, x1 - x0 - 16, 4, '#ff9640') + seams.map((x) => r(x, y, 2, 70, '#a9501a')).join('') + [x0, x1 - 20].map((x) => r(x, y - 8, 20, 90, '#ff6b35') + r(x + 2, y - 10, 16, 2, '#ff8f5e') + r(x + 2, y - 8, 4, 88, '#ff8f5e')).join('');
const back = (x0, x1, y, seams) => r(x0 + 4, y, x1 - x0 - 8, 2, '#ffd09a') + r(x0 + 2, y + 2, x1 - x0 - 4, 8, '#ffb76b') + r(x0, y + 10, x1 - x0, 40, '#ff9640') + seams.map((x) => r(x, y + 2, 2, 40, '#d96f1f')).join('');
const rug = (x0, x1, y, h) => r(x0, y, x1 - x0, h, '#2f8f86') + r(x0 + 4, y + 3, x1 - x0 - 8, h, '#256f74') + r(x0 + 8, y + 6, x1 - x0 - 16, h, '#2f8f86');
const stand = (x0, x1, y) => r(x0, y, x1 - x0, 3, '#e09a55') + r(x0 + 2, y + 3, x1 - x0 - 4, 7, '#6d3813');
// a band that rises or falls in steps
const slope = (x0, x1, ya, yb, h, c) => { let s = ''; for (let x = x0; x < x1; x += 4) s += r(x, Math.round((ya + (yb - ya) * (x - x0) / (x1 - x0)) / 2) * 2, 4, h, c); return s; };
const four = [82, 134, 186, 238];
const OPT = {
  1: { tv: [80, 8, 160, 90], room: 1, front: bezel(72, 0, 176, 106) + stand(56, 264, 106) + rug(46, 274, 116, 70) + seat(38, 282, 146, 0, [107, 159, 211]) + four.map((x, n) => above(P[n], n, x, 164, 1, 8)).join('') + back(34, 286, 182, [107, 159, 211]) },
  2: { tv: [72, 8, 176, 99], room: 1, front: bezel(64, 0, 192, 115) + rug(46, 274, 116, 80) + seat(24, 296, 142, 0, [121, 199]) + [82, 160, 238].map((x, i) => above(P[[0, 1, 3][i]], [0, 1, 3][i], x, 163, 1.5, 6)).join('') + back(20, 300, 185, [121, 199]) },
  3: { tv: [126, 8, 160, 90], room: 0, front: `<svg x="24" y="26" width="36" height="44" viewBox="4 28 36 44"><image href="ROOM" width="320" height="200" style="image-rendering:pixelated"/></svg>` + bezel(118, 0, 176, 106) + stand(108, 304, 106) + rug(100, 312, 116, 60)
    + slope(4, 316, 132, 134, 80, '#d96f1f') + slope(4, 316, 132, 134, 4, '#ff9640') + r(300, 124, 18, 60, '#ff6b35') + r(302, 122, 14, 2, '#ff8f5e') + r(302, 124, 4, 60, '#ff8f5e') + r(0, 122, 24, 80, '#ff6b35') + r(2, 120, 20, 2, '#ff8f5e') + r(2, 122, 5, 80, '#ff8f5e')
    + [[3, 277, 147, 1], [2, 222, 153, 1.2], [1, 156, 160, 1.5], [0, 68, 162, 2]].map(([n, x, y, s]) => above(P[n], n, x, y, s, 6)).join('')
    + slope(0, 320, 194, 168, 2, '#ffd09a') + slope(0, 320, 196, 170, 9, '#ffb76b') + slope(0, 320, 203, 177, 40, '#ff9640') + [[112, 187], [192, 180], [250, 176]].map(([x, y]) => r(x, y, 2, 40, '#d96f1f')).join('') },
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
