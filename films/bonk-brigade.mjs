// Four small heroes against Chef Scorch. The game's own rules and pictures; the bots of its tests do the bonking.
import { readFile } from 'node:fs/promises';
export default {
  url: 'index.html?host=solo&all=1', size: [1114, 800], seconds: 7, still: 3, between: 3000, crop: [394, 130, 720, 517], cover: { crop: [440, 190, 820], lines: ['Bonk Brigade'] },
  async play({ page, wait }) {
    const bots = (await readFile(new URL('../../coop-bonk-brigade/tools/bots.mjs', import.meta.url), 'utf8')).replaceAll('../web/', './');
    await page.route('**/film-bots.js', (r) => r.fulfill({ contentType: 'text/javascript', body: bots }));
    await page.waitForFunction(() => window.__game?.view.ready && __game.sim?.players.size, null, { timeout: 60000 });
    await page.addStyleTag({ content: '#hud, #cards, #say, #banner, #count, #touch, #status, #labels .tag, #labels .pop, .tag, .pop { display: none !important; } #combo, #goNow, .boon { display: none !important; }' });
    await page.evaluate(async () => {
      const { Bot } = await import(new URL('film-bots.js', location.href).href), g = __game, s = g.sim; let k = 5; const rand = () => ((k = (k * 1664525 + 1013904223) >>> 0) / 2 ** 32); s.rand = rand;
      ['Sam', 'Alex', 'Kit'].forEach((n, i) => s.addPlayer(i + 1, { n, src: 'phone', m: i + 1, hat: ['santa', 'wizard', 'crown'][i], pk: 'film' + i })); g.app.lv = s.lv = 0;
      const bots = [...s.players.keys()].map((id) => new Bot(id, 0.8, rand)), step = s.step.bind(s), set = s.setInput.bind(s); s.setInput = () => {}; s.step = (dt) => { if (s.ph !== 'lobby') for (const b of bots) set(b.id, b.act(s, dt)); step(dt); };
      g.start(); s.ls = 0; for (const p of s.players.values()) p.nu = 0; s.things = s.things.filter((t) => t.k !== 'dummy');
      const t = s.T; let i = 0; while (!(s.T - t > 9 && s.foes.length > 3) && s.ph !== 'end' && i++ < 20000) s.step(1 / 30); s.events.length = 0;
    });
    await wait(700);
  },
};
