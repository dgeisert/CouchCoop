// Four friends' army fights wave 8. The game's own rules and pictures; the bots of its tests do the shopping.
import { readFile } from 'node:fs/promises';
export default {
  url: 'index.html?auto=solo', size: [1114, 800], seconds: 7, still: 2.5, between: 2500, cover: { lines: ['Wave Wars'] },
  async play({ page, wait }) {
    const bots = (await readFile(new URL('../../coop-wave-wars/tools/bots.mjs', import.meta.url), 'utf8')).replaceAll('../web/js/', './js/');
    await page.route('**/film-bots.js', (r) => r.fulfill({ contentType: 'text/javascript', body: bots }));
    await page.waitForFunction(() => window.__game?.sim); await page.evaluate(() => window.__game.view.ready); await wait(1500);
    await page.addStyleTag({ content: 'body > :not(canvas) { opacity: 0 !important; }' });
    await page.evaluate(async () => {
      const { shopping, seeded } = await import(new URL('film-bots.js', location.href).href), g = window.__game, s = g.sim, r = seeded(9), v = g.view;
      v.room({ t: innerHeight * 0.02, b: 0, l: 0, r: 0 }); v.room = () => {};
      s.toLobby(); s.rand = r; s.setHat('host', 'crown'); ['cowboy', 'pirate', 'wizard'].forEach((hat, i) => s.addPlayer(i + 1, { n: '', src: 'phone', hat, c: i + 1, pk: 'film' + i }));
      s.start({ len: 'long', clock: 'calm', level: 'normal' }); s.w = 7; s.nextWave(true); for (const p of s.players.values()) { p.coins = 45; shopping(s, p, 1, r); } s.begin();
      setInterval(() => { for (const p of s.players.values()) if (s.ph === 'fight' && p.ch <= 0 && Math.random() < 0.1) s.act(p.id, { c: 'cheer' }); }, 300);
    });
    await wait(1500);
  },
};
