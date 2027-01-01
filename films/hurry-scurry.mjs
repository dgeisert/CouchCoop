// Four friends in the cuckoo clock's tiny jobs. The game's own rules and pictures; the hands of its tests do the jobs.
import { readFile } from 'node:fs/promises';
export default {
  url: 'index.html?host=solo', size: [1114, 800], seconds: 8, still: 3, between: 5000, cover: { crop: [130, 200, 1008], lines: ['Hurry Scurry'] },
  async play({ page, wait }) {
    const play = (await readFile(new URL('../../coop-hurry-scurry/tools/play.mjs', import.meta.url), 'utf8')).replaceAll('../web/js/', './js/').replace(/if \(process\.argv\[1\][\s\S]*$/, '');
    await page.route('**/film-play.js', (r) => r.fulfill({ contentType: 'text/javascript', body: play }));
    await page.waitForFunction(() => window.__game?.sim && __game.view.ready, null, { timeout: 60000 });
    await page.addStyleTag({ content: '#hudCode, #pauseBtn, #skipBtn, #touch, #status { display: none !important; }' });
    await page.evaluate(async () => {
      const { Hands } = await import(new URL('film-play.js', location.href).href), { BY } = await import(new URL('js/all.js', location.href).href), { sim } = __game;
      ['Sam', 'Alex', 'Kit'].forEach((n, i) => sim.addPlayer('b' + i, { n, src: 'local', hat: ['santa', 'elf', 'crown'][i] }));
      const bots = () => { for (const [id, d] of sim.dig) { if (d.bot) continue; d.bot = new Hands(d.k = [...sim.dig.keys()].indexOf(id), 1.05); const take = d.take.bind(d); d.take = (h) => { const i = take(h), c = sim.cur; if (sim.sub !== 'micro') return { ...i }; const g = BY[c.g], st = sim.st.find((s) => s.id === id || s.ids?.includes(id)); if (!st || st.s.done) return i; d.bot.k = st.ids ? st.ids.indexOf(id) : 0; d.half = !d.half; if (d.half && !g.team) return i; const B = d.bot; B.clear(); B.x = B.y = B.a = B.fd = 0; B.T = sim.rt; g.bot(st.s, B, c.L); B.old ??= []; const o = { ...i, ...B.i, x: B.x, y: B.y, a: B.i.a || B.a, fd: B.fd, snd: i.snd, fx: i.fx }; B.old.push(o); return o; }; } };
      bots(); __game.start({}); bots(); sim.warm = []; sim.k = 3;
    });
    await wait(4500);
  },
};
