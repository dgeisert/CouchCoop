// Four hunters and the grumpy dragon on the Kettle Throne. The game's own rules and pictures; the bots of its tests do the hunting.
import { readFile } from 'node:fs/promises';
const tools = new URL('../../coop-little-big-hunt/tools/', import.meta.url), text = (f) => readFile(new URL(f, tools), 'utf8');
export default {
  url: 'index.html?host=solo&all=1', size: [1114, 800], seconds: 7, still: 3, crop: [150, 190, 794, 570], between: 3000, cover: { crop: [230, 150, 960], lines: ['Little Big Hunt'], title: 'font-size:140px' },
  async play({ page, wait }) {
    // only the fighting is needed, not the ways through the land that tools/solve.mjs looks for
    const bots = (await text('bots.mjs')).replaceAll('../web/', './').replace(/^import .*(node:fs|solve\.mjs).*\n/gm, '').replace(/^export const WAYS = .*$/m, 'const PLANS = [], act = () => null; export const WAYS = [];');
    await page.route('**/film-bots.js', (r) => r.fulfill({ contentType: 'text/javascript', body: bots }));
    await page.waitForFunction(() => window.__game?.view.ready && __game.sim?.players.size, null, { timeout: 60000 });
    await page.addStyleTag({ content: '#hud, #cards, #say, #banner, #count, #touch, #status, #labels .tag, #labels .pop, .tag, .pop { display: none !important; }' });
    await page.evaluate(async () => {
      const { Bot } = await import(new URL('film-bots.js', location.href).href), g = __game, s = g.sim;
      ['Sam', 'Alex', 'Kit'].forEach((n, i) => s.addPlayer(i + 1, { n, src: 'phone', arm: i + 1, folk: i + 1, hat: ['santa', 'wizard', 'crown'][i], pk: 'film' + i })); g.app.lv = 11; g.start({ lv: 11 }); s.ls = 0; s.ph = 'play';
      const A = s.L.ents.find((e) => e.k === 'arena'); [...s.players.values()].forEach((p, i) => { p.x = A.x + 6 + i; p.y = A.y + 0.1; p.vx = p.vy = 0; });
      const bots = [...s.players.keys()].map((id) => new Bot(id, 0.7, Math.random)), step = s.step.bind(s), set = s.setInput.bind(s); s.setInput = () => {}; s.step = (dt) => { for (const b of bots) { const at = b.hitAt; set(b.id, b.act(s)); if (b.hitAt !== at) b.hitAt = s.T + 2 + Math.random(); } for (const p of s.players.values()) if (!p.dn && p.hp) p.hp = Math.max(p.hp, 3); step(dt); }; window.__bots = bots;
    });
    await page.waitForFunction(() => __game.sim.boss, null, { timeout: 15000 }).catch(() => {}); await wait(5000); console.log(await page.evaluate(() => JSON.stringify({ ph: __game.sim.ph, lv: __game.sim.lv, boss: !!__game.sim.boss, W: __game.sim.W?.w, p: [...__game.sim.players.values()].map((p) => [p.x, p.y]) })));
  },
};
