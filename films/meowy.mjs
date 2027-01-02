// Four of the game's own practice cooks (coop-meowy-christmas-dinner/tools/bots.mjs) cook a dinner by the recipes and look after the cats.
import { readFile } from 'node:fs/promises';

const bots = await readFile(new URL('../../coop-meowy-christmas-dinner/tools/bots.mjs', import.meta.url), 'utf8');

export default {
  url: 'index.html', seconds: 7, still: 3, between: 7000, size: [1671, 1200], crop: [630, 245, 920, 660],
  async play({ page }) {
    await page.route('**/js/practice-cooks.js', (r) => r.fulfill({ contentType: 'text/javascript', body: bots.replace('../web/js/data.js', './data.js') }));
    await page.waitForSelector('#menu.ck-on', { timeout: 60000 });
    await page.click('#menu button:has-text("Multiplayer")'); await page.click('#menu button:has-text("Couch co-op")');
    await page.waitForSelector('#lobby.show');
    await page.evaluate(() => {
      const s = window.__mc.sim; [['a', 'Robin', 'santa', 0], ['b', 'Sam', 'elf', 1], ['c', 'Alex', 'antlers', 3], ['d', 'Kit', 'beanie', 4]].forEach(([id, n, hat, c]) => s.addPlayer(id, { n, hat, c, src: 'phone' }));
      window.__mc.startLevel(7);
    });
    await page.waitForFunction(() => window.__mc.sim.ph === 'play', null, { timeout: 30000 });
    await page.evaluate(async () => {
      const { Bots } = await import(new URL('js/practice-cooks.js', document.baseURI).href);
      const cooks = new Bots(window.__mc.sim); let last = performance.now();
      setInterval(() => { const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now; cooks.step(dt); }, 30);
    });
    await page.waitForFunction(() => window.__mc.sim.served >= 1, null, { timeout: 90000 });
  },
};
