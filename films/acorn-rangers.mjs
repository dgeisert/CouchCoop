// A squirrel runs and jumps through a level. It plays the button presses that tools/solve.mjs of the game saved for its own test,
// with the same dice and the same small steps, so it goes the same way every time. ?lvl and FROM choose the level and the moment.
import { readFile } from 'node:fs/promises';
export const make = (LVL, FROM = 8.5) => ({
  url: `index.html?auto=solo&lvl=${LVL}`, size: [1114, 800], seconds: 7, still: 3, between: 4500, cover: { lines: ['Acorn Rangers'] },
  async play({ page, wait }) {
    const run = JSON.parse(await readFile(new URL(`../../coop-3d-platformer/tools/runs/${LVL}.json`, import.meta.url), 'utf8')).main;
    await page.waitForFunction(() => window.__game?.sim, null, { timeout: 60000 }); await wait(2500);
    await page.addStyleTag({ content: '#hud, #say, #labels, #swapTip, #crew, #clock, #boss, #status { display: none !important; }' });
    await page.evaluate(({ run, LVL }) => {
      const s = window.__game.sim, own = s.step.bind(s), set = s.setInput.bind(s), me = 'host', DT = 1 / 60; let n = 0, debt = 0, ac = 0, bc = 0; const start = s.players.get(me);
      s.die = 7; s.rand = () => { s.die = (s.die * 1103515245 + 12345) & 0x7fffffff; return s.die / 0x7fffffff; };
      s.unl = 99; s.setInput = () => {}; s.start({ lvl: LVL - 1 }); while (s.ph !== 'play') own(DT); ac = s.players.get(me).inp?.ac || 0; bc = s.players.get(me).inp?.bc || 0;
      // three friends run the same way a little later, each beside the first one's path
      const past = [], view = s.view.bind(s), CREW = [['Sam', 2, 'crown', 26, 0.5], ['Alex', 1, 'antlers', 50, -0.5], ['Kit', 4, 'beanie', 76, 0.3]];
      s.view = () => { const V = view(); if (past.length) CREW.forEach(([n, c, hat, late, dx], i) => { const q = past[Math.max(0, past.length - 1 - late)]; V.pl.push({ ...q, id: 'f' + i, n, c, hat, x: q.x + dx, conn: true }); }); return V; }; s.view.own = view;
      s.step = (dt) => { for (debt += dt; debt >= DT; debt -= DT) { if (n % 11 === 0) { const a = run[Math.floor(n / 11)] || [0, 0, 0, 0]; if (a[2] === 2) ac++; if (a[3]) bc++; set(me, { x: a[0] / 100, y: a[1] / 100, a: a[2] ? 1 : 0, b: a[3] ? 1 : 0, ac, bc }); } n++; own(DT); const p = s.view.own().pl[0]; past.push(p); if (past.length > 200) past.shift(); } window.__film = n / 60; };
    }, { run, LVL });
    await page.waitForFunction((t) => window.__film > t, FROM, { timeout: 60000 });
  },
});
export default make(14);
