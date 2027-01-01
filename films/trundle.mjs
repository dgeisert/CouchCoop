// The film for the front page's card and the game's page. Copy to website/films/trundle.mjs, then see docs/PLATFORM.md.
// The game's own rules and pictures. Only the players' sticks are directed: four friends guard the wagon in the autumn wood.
export default {
  url: 'index.html?auto=solo', size: [1114, 800], seconds: 7, still: 3, between: 2500, crop: [120, 90, 808, 580], cover: { crop: [230, 130, 860], lines: ['Trundle Trail'], title: 'font-size:140px' },
  async play({ page, wait }) {
    await page.waitForFunction(() => window.__game?.view.ready && __game.sim?.players.size);
    await page.addStyleTag({ content: '#hud, #tip, #status, .pad, .tag { display: none !important; }' });
    await page.evaluate(async () => {
      const { FOES } = await import('./js/data.js'), s = __game.sim, me = s.players.get('host'); me.hat = 'strawhat'; me.cls = 'sword';
      [['Sam', 'staff', 'star'], ['Alex', 'hammer', 'beanie'], ['Kit', 'bow', 'moonhat']].forEach(([n, cls, hat], i) => s.addPlayer(i + 1, { n, cls, hat, src: 'phone', pk: 'film' + i }));
      Object.assign(s.co, { at: 1, cargo: { shroom: 5, honey: 3 }, xp: 1e5, up: { whirl: 1, quake: 1, split: 1, ember: 1 }, whe: 1, hul: 1, bal: 1 }); s.co.v[1] = 1;
      s.setOut(1); const all = [...s.players.values()], count = new Map(all.map((p) => [p.id, { ac: 100, bc: 100 }])), put = s.setInput.bind(s);
      s.setInput = () => {};
      setInterval(() => {
        if (s.ph !== 'road') return;
        if (s.foes.length < 7) for (const side of [-1, 1]) s.spawn(['snatcher', 'slime', 'puffer', 'snatcher'][Math.floor(Math.random() * 4)], s.w[0] + Math.random() * 12 - 5, side * 7.5);
        all.forEach((p, i) => {
          const c = count.get(p.id), far = p.cls === 'bow' || p.cls === 'staff', spot = [s.w[0] + [2.5, -3, 4, -1][i], s.w[1] + [2.4, 2.5, -2.4, -2.5][i]];
          const f = s.foes.filter((q) => !(q.late > 0) && Math.abs(q.z) < 7 && Math.hypot(q.x - spot[0], q.z - spot[1]) < 6).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
          const to = f ? [f.x, f.z] : spot, dx = to[0] - p.x, dz = to[1] - p.z, d = Math.hypot(dx, dz), stop = f ? FOES[f.k].r + (far ? 4 : 1.1) : 0.4;
          if (f && d < stop + 0.8 && Math.random() < 0.05) c.bc++;
          put(p.id, { x: d > stop ? dx / d : 0, y: d > stop ? -dz / d : 0, a: f && d < stop + 0.8 ? 1 : 0, b: 0, ...c });
        });
      }, 40);
    });
    await wait(6500);
  },
};
