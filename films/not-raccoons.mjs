// Two coats of raccoons go shopping. The players are the game's own test players (tools/bots.mjs).
import { readFile } from 'node:fs/promises';
export const make = (LV) => ({

  url: `index.html?auto=solo&lv=${LV}`, size: [1671, 1200], crop: [40, 330, 1086, 780], seconds: 7, still: 3, between: 5000, cover: { menu: true, crop: [120, 150, 1020], lines: ['Definitely', 'Not Raccoons'] },
  async play({ page, wait }) {
    const bots = (await readFile(new URL('../../coop-not-raccoons/tools/bots.mjs', import.meta.url), 'utf8')).replaceAll('../web/js/', './');
    await page.route('**/js/film-bots.js', (r) => r.fulfill({ contentType: 'text/javascript', body: bots }));
    await page.waitForFunction(() => window.__game?.sim, null, { timeout: 60000 }); await wait(2500);
    await page.addStyleTag({ content: '#hud, #hint, #card, #labels .name, #status, #banner, #touch { display: none !important; }' });
    await page.evaluate(async (LV) => {
      const at = (f) => new URL(f, document.baseURI).href, { makeBots } = await import(at('js/film-bots.js')), s = window.__game.sim, own = s.step.bind(s), set = s.setInput.bind(s);
      for (let i = 1; i < 4; i++) s.addPlayer(i, { n: ['Robin', 'Sam', 'Alex', 'Kit'][i], src: 'local', c: i });
      s.start({ lv: LV - 1, easy: true }); const play = makeBots(s, 0, { skill: 0.9 }); s.setInput = (id, m) => { if (m?.film) set(id, m.film); };
      const direct = (dt) => { const keep = s.setInput; s.setInput = set; play(dt); s.setInput = keep; };
      s.step = (dt) => { direct(dt); own(dt); };
    }, LV);
    await page.waitForFunction(() => window.__game.sim.ph === 'play', null, { timeout: 60000 }); await wait(6000);
  },
});
export default make(2);
