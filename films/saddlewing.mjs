// Four friends fly at the snow dragon in Frostbite Pass. The game's own rules and pictures; the bots of its tests do the flying.
import { readFile } from 'node:fs/promises';
export default {
  url: 'index.html?host=solo&all=1', size: [1114, 800], seconds: 7, still: 3, between: 3500, crop: [227, 120, 660, 474], cover: { crop: [320, 190, 620], lines: ["Saddlewing"], title: 'font-size:170px' },
  async play({ page, wait }) {
    const bots = (await readFile(new URL('../../coop-rail-shooter/tools/bots.mjs', import.meta.url), 'utf8')).replaceAll('../web/', './');
    await page.route('**/film-bots.js', (r) => r.fulfill({ contentType: 'text/javascript', body: bots }));
    await page.waitForFunction(() => window.__game?.view.ready && __game.sim?.players.size, null, { timeout: 60000 });
    await page.addStyleTag({ content: '#hud, #cards, #say, #banner, #count, #touch, #status, #labels .tag, #labels .pop, .tag, .pop { display: none !important; }' });
    await page.evaluate(async () => {
      const { Bot } = await import(new URL('film-bots.js', location.href).href), g = __game, s = g.sim; let k = 5; const rand = () => ((k = (k * 1664525 + 1013904223) >>> 0) / 2 ** 32);
      ['Sam', 'Alex', 'Kit'].forEach((n, i) => s.addPlayer(i + 1, { n, src: 'phone', m: i + 1, hat: ['santa', 'wizard', 'crown'][i], pk: 'film' + i })); g.app.lv = s.lv = 4;
      const bots = [...s.players.keys()].map((id) => new Bot(id, 0.95, rand)), step = s.step.bind(s), set = s.setInput.bind(s); s.setInput = () => {}; s.step = (dt) => { for (const b of bots) set(b.id, b.act(s, dt)); step(dt); };
      g.start(); s.les = null; for (const p of s.players.values()) p.nu = 0; let i = 0; while (!s.boss && s.ph !== 'end' && i++ < 40000) s.step(1 / 30); for (i = 0; i < 90; i++) s.step(1 / 30); s.events.length = 0;
    });
    await wait(1500);
  },
};
