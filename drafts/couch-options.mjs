// Three drafts of the front page's couch scene for David to choose from (2026-12-31). Not part of the build.  node drafts/couch-options.mjs <out folder>
// Puts each scene into the built front page (dist/, served on 8123) and films it.
import { mkdir, readFile } from 'node:fs/promises'; import { chromium } from 'playwright-core';
const out = process.argv[2], only = process.argv[3], r = (x, y, w, h, c, m = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"${m}/>`;
const P = [{ skin: '#f2c19a', shade: '#c98a62', shirt: '#e9583f', edge: '#ff8469' }, { skin: '#a86b43', shade: '#754426', shirt: '#4f9fd6', edge: '#86c8f0' }, { skin: '#f7d3b2', shade: '#cf9a74', shirt: '#8a63d2', edge: '#b190ec' }, { skin: '#f2c19a', shade: '#c98a62', shirt: '#3fa77a', edge: '#74cf9c' }, { skin: '#f2c19a', shade: '#c98a62', shirt: '#ffb631', edge: '#ffd27a' }];
const mirror = (s) => `<g transform="matrix(-1 0 0 1 36 0)">${s}</g>`;
const hand = (p) => r(-4, 8, 3, 12, p.shade) + r(-3, 7, 5, 13, p.skin) + r(-3, 18, 5, 2, p.shade);
const thumb = (p) => `<path fill="${p.shade}" d="M-2 11h4v-1h2v-1h2v-2h5v5h-1v2h-2v1h-2v1h-2v1h-6z"/><path fill="${p.skin}" d="M-2 12h4v-1h2v-1h2v-2h4v3h-1v2h-2v1h-2v1h-7z"/>` + r(8, 8, 2, 1, '#fff', ' opacity=".55"');
// 36 x 20, hands 4 more on each side
const pad = (p, n, at) => `<g transform="${at}" style="--n:${n}"><path fill="#080d24" d="M1 0h34v1h1v19h-1v1h-34v-1h-1v-19h1z"/><path fill="#7685c4" d="M1 0h34v1h-34z"/>${r(3, 2, 30, 17, '#2a56b8')}${r(3, 2, 30, 1, '#4c7de0')}<path fill="#173680" d="M7 5h7v1h1v1h1v7h-1v1h-1v1h-7v-1h-1v-1h-1v-7h1v-1h1z"/><g class="stick">${r(8, 7, 5, 7, '#fff3dc')}${r(7, 8, 7, 5, '#fff3dc')}</g>${r(16, 4, 4, 1, '#8fb0f5')}${r(20, 10, 5, 5, '#ff5a5f')}${r(26, 5, 5, 5, '#ffb631')}${r(20, 14, 5, 1, '#b02f3c')}${r(26, 9, 5, 1, '#b8770f')}<g class="lit a">${r(19, 9, 7, 7, '#fff')}${r(20, 10, 5, 5, '#ffc2c4')}</g><g class="lit b">${r(25, 4, 7, 7, '#fff')}${r(26, 5, 5, 5, '#ffe7a8')}</g>${hand(p)}${mirror(hand(p))}<g class="left">${thumb(p)}</g>${mirror(`<g class="right">${thumb(p)}</g>`)}</g>`;
const HEADS = [
  (p) => r(-4, 0, 8, 2, '#5a3421') + r(-6, 2, 12, 6, '#5a3421') + r(-4, 2, 4, 2, '#7d4d33') + r(-6, 8, 12, 2, '#ff8fa3') + r(-16, 22, 32, 6, p.skin) + r(-10, 10, 20, 2, '#5a3421') + r(-12, 12, 24, 2, '#5a3421') + r(-14, 14, 28, 18, '#5a3421') + r(-12, 32, 24, 4, '#5a3421') + r(-8, 12, 10, 2, '#7d4d33') + r(-12, 14, 4, 4, '#7d4d33'),
  () => r(-14, 4, 28, 4, '#2a1d33') + r(-16, 8, 32, 24, '#2a1d33') + r(-14, 32, 28, 2, '#2a1d33') + r(-12, 34, 24, 2, '#2a1d33') + r(-10, 4, 10, 2, '#4b3859') + r(-14, 8, 4, 4, '#4b3859'),
  (p) => r(-4, 0, 8, 6, '#fff3dc') + r(-10, 4, 20, 4, '#d4303f') + r(-14, 8, 28, 10, '#d4303f') + r(-8, 4, 8, 2, '#f0626c') + r(-16, 16, 32, 6, '#fff3dc') + r(-16, 22, 32, 4, p.skin) + r(-14, 22, 28, 10, '#e0a23a') + r(-12, 32, 24, 4, '#e0a23a'),
  () => r(-10, 4, 20, 2, '#a3452a') + r(-12, 6, 24, 2, '#a3452a') + r(-14, 8, 28, 10, '#a3452a') + r(-16, 18, 32, 30, '#a3452a') + r(-8, 6, 10, 2, '#cc6a48') + r(-12, 8, 4, 4, '#cc6a48')];
const bezel = (x, y, w, h) => `<path fill="#080d24" fill-rule="evenodd" d="M${x} ${y}h${w}v${h}h-${w}zM${x + 8} ${y + 8}v${h - 16}h${w - 16}v-${h - 16}z"/>` + r(x + 2, y - 2, w - 4, 2, '#3a4a94');
const seat = (x0, x1, y, seams) => r(x0 + 12, y, x1 - x0 - 24, 4, '#ffb76b') + r(x0 + 10, y + 4, x1 - x0 - 20, 40, '#ff9640') + seams.map((x) => r(x, y + 6, 2, 40, '#d96f1f')).join('') + r(x0 + 2, y + 4, 22, 4, '#ff8f5e') + r(x0, y + 8, 26, 40, '#ff6b35') + r(x1 - 24, y + 4, 22, 4, '#ff8f5e') + r(x1 - 26, y + 8, 26, 40, '#ff6b35');
// a player from behind, holding the phone up in front: phone, then arms, then the head nearest to us
const held = (p, h, n, x, y) => pad(p, n, `translate(${x - 18} ${y})`)
  + [-1, 1].map((s) => { const q = (a, b, w, hh, c) => r(s < 0 ? x - a - w : x + a, y + b, w, hh, c); return q(17, 20, 6, 8, p.skin) + q(17, 20, 6, 2, p.shade) + q(16, 28, 8, 40, p.shirt) + q(16, 28, 8, 2, p.edge); }).join('')
  + r(x - 20, y + 54, 40, 20, p.shirt) + `<g transform="translate(${x} ${y + 21})">${r(-6, 32, 12, 2, p.shade)}${HEADS[h](p)}</g>`;
// a big player from the side, looking right
const side = (p, n, hair) => r(20, 150, 34, 50, p.shirt) + r(24, 146, 26, 4, p.edge) + r(16, 156, 4, 44, p.shirt) + r(30, 138, 14, 10, p.shade)
  + r(20, 100, 36, 38, p.skin) + r(56, 116, 5, 7, p.skin) + r(56, 121, 5, 2, p.shade) + r(48, 112, 4, 6, '#1d1230') + r(48, 128, 8, 2, '#8a3b34') + r(44, 122, 4, 3, '#ff9d8a', ' opacity=".6"') + hair(p)
  + `<path fill="${p.shirt}" d="M34 160h12v8h12v4h10v12h-22v-4h-8v-6h-4z"/>` + r(34, 158, 12, 2, p.edge);
const beard = (p) => r(16, 92, 36, 6, '#2a1d33') + r(12, 98, 46, 10, '#2a1d33') + r(12, 108, 16, 24, '#2a1d33') + r(18, 94, 14, 2, '#4b3859') + r(30, 116, 5, 8, p.shade);
const hat = (p) => r(8, 86, 10, 10, '#fff3dc') + r(18, 86, 26, 6, '#d4303f') + r(16, 92, 36, 10, '#d4303f') + r(20, 88, 12, 2, '#f0626c') + r(12, 102, 48, 8, '#fff3dc') + r(16, 110, 12, 44, '#a3452a') + r(12, 116, 6, 34, '#a3452a') + r(30, 118, 5, 7, p.shade);
const armchair = r(0, 126, 22, 74, '#ff9640') + r(0, 122, 20, 4, '#ffb76b'), arm = r(4, 180, 50, 20, '#ff6b35') + r(6, 176, 48, 4, '#ff8f5e');
const tv = () => bezel(64, 6, 192, 116) + r(140, 122, 40, 22, '#080d24');
const cabinet = r(46, 140, 228, 4, '#e09a55') + r(50, 144, 220, 60, '#6d3813') + r(50, 144, 220, 2, '#8a4a1e');
const OPT = {
  1: { tv: [72, 14, 176, 100], room: 1, front: tv() + cabinet + [[78, 0], [133, 1], [187, 2], [242, 3]].map(([x, h], n) => held(P[h], h, n, x, 122)).join('') + seat(34, 286, 185, [104, 159, 214]) },
  2: { tv: [72, 14, 176, 100], room: 1, front: tv() + cabinet + held(P[1], 1, 1, 66, 122) + held(P[3], 3, 2, 254, 122) + seat(24, 296, 184, [96, 222])
    + `${r(94, 184, 24, 20, P[0].shirt)}${r(94, 184, 24, 2, P[0].edge)}${r(202, 184, 24, 20, P[0].shirt)}${r(202, 184, 24, 2, P[0].edge)}` + pad(P[0], 0, 'translate(106 124) scale(3)') },
  3: { tv: [72, 14, 176, 100], room: 0, front: bezel(64, 6, 192, 116) + `<g>${armchair}${side(P[1], 0, beard)}${r(56, 184, 92, 10, P[1].shirt)}${arm}</g><g transform="matrix(-1 0 0 1 320 0)">${armchair}${side(P[2], 1, hat)}${r(56, 184, 92, 10, P[2].shirt)}${arm}</g>` + pad(P[1], 0, 'translate(74 144) scale(2)') + pad(P[2], 1, 'translate(174 144) scale(2)') },
};
const room = 'data:image/png;base64,' + (await readFile(new URL('../tools/room.png', import.meta.url))).toString('base64');
const b = await chromium.launch({ channel: 'chrome' });
await Promise.all(Object.entries(OPT).filter(([k]) => !only || k === only).map(async ([k, o]) => {
  const dir = `${out}/o${k}`; await mkdir(dir, { recursive: true });
  const set = async (p) => { await p.addInitScript(() => localStorage.setItem('couchcoop.consent', 'no')); await p.goto('http://localhost:8123/'); await p.evaluate(({ o, room }) => {
    const [x, y, w, h] = o.tv, s = document.querySelector('.scene'); s.querySelector(':scope > img').style.visibility = 'hidden'; Object.assign(s.querySelector('.tv').style, { left: x / 3.2 + '%', top: y / 2 + '%', width: w / 3.2 + '%', height: h / 2 + '%' });
    s.querySelector('.pads').innerHTML = (o.room ? `<svg width="40" height="200" viewBox="0 0 40 200"><image href="${room}" width="320" height="200" style="image-rendering:pixelated"/></svg><svg x="272" width="48" height="200" viewBox="272 0 48 200"><image href="${room}" width="320" height="200" style="image-rendering:pixelated"/></svg><rect x="270" y="64" width="2" height="8" fill="#ffb631"/>` : '') + o.front; }, { o, room }); await p.waitForTimeout(900); };
  const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }); await set(p);
  const q = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }); await set(q); await q.screenshot({ path: `${out}/o${k}-phone.png` });
  if (process.argv[4] !== 'film') { await p.screenshot({ path: `${out}/o${k}.png` }); return; }
  const c = { x: 0, y: 0, width: 1440, height: 640 };
  for (let i = 0; i < 75; i++) { await p.evaluate((t) => document.querySelectorAll('.pads *').forEach((e) => e.getAnimations().forEach((a) => { a.pause(); a.currentTime = t; })), 8000 + i * 80); await p.screenshot({ path: `${dir}/${String(i).padStart(3, '0')}.png`, clip: c }); }
}));
await b.close(); process.exit();
