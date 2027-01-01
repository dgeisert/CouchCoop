// Makes public/share.jpg (1200 x 630), the picture people see when someone shares a link to the site:  node tools/share.mjs
// The couch scene with the site's name on the TV, over the games. Run it again when games are added or the scene changes. Games' own pages use their covers.
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { pads } from './couch.mjs';
const root = new URL('../public/', import.meta.url), games = JSON.parse(await readFile(new URL('../games.json', import.meta.url), 'utf8'));
const data = async (f, type) => `data:${type};base64,${(await readFile(new URL(f, root))).toString('base64')}`;
const tiles = await Promise.all(games.slice(0, 12).map((g) => data(`media/${g.id}/tile-still.webp`, 'image/webp')));
const scene = await data('scene.png', 'image/png');
const html = `<style>@font-face{font-family:J;src:url(${await data('fonts/jersey15.ttf', 'font/ttf')})}
body{margin:0;width:1200px;height:630px;overflow:hidden;position:relative;background:repeating-linear-gradient(90deg,#17234f 0 60px,#1b295b 60px 120px)}
.s{position:absolute;left:72px;top:0;width:1056px;height:660px}.glow{position:absolute;right:0;top:0;width:72px;height:660px;overflow:hidden}.glow img{position:absolute;right:0;width:23040px;max-width:none;height:660px;image-rendering:pixelated}   /* the lamp's light goes on to the edge */
.s>*{position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated}
.s>.tv{left:18.4%;top:3.6%;width:63.2%;height:57.4%;inset-inline-end:auto;bottom:auto;overflow:hidden;background:#0b1130}
.g{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}.g img{width:100%;display:block;aspect-ratio:1.394;object-fit:cover}
.shade{position:absolute;inset:0;background:linear-gradient(#0b1130c4,#0b1130c4 58%,#0b113033 72%)}
.t{position:absolute;inset:12px 0 auto;text-align:center;font:400 154px/.9 J;color:#ffb631;text-shadow:8px 8px 0 #080d24;white-space:nowrap}
.t small{display:block;font-size:50px;line-height:1;color:#fff3dc;text-shadow:4px 4px 0 #080d24;margin-top:10px}
.pads .lit{opacity:0}.pads .right{transform:translate(3px,1px)}</style>
<div class="s"><div class="tv"><div class="g">${tiles.map((t) => `<img src="${t}">`).join('')}</div><div class="shade"></div><div class="t">Couch Coop<small>Your phone is the controller</small></div></div><img src="${scene}">${pads()}</div><div class="glow"><img src="${scene}"></div>`;
const b = await chromium.launch({ channel: 'chrome' }), p = await b.newPage({ viewport: { width: 1200, height: 630 } });
await p.setContent(html); await p.evaluate(() => Promise.all([document.fonts.load('20px J'), ...[...document.images].map((i) => i.decode())]));
await p.screenshot({ path: new URL('share.jpg', root).pathname, type: 'jpeg', quality: 90 }); await b.close(); process.exit();
