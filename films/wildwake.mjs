// The film for the front page's card and the game's page. Copy to website/films/wildwake.mjs, then see docs/PLATFORM.md.
// The game's own rules and pictures. Only the sticks are directed: four spirits run out of their garden, wake dead ground and plant on it.
export default {
  url: 'index.html?auto=solo', size: [1114, 800], seconds: 7, still: 5, between: 2500, crop: [120, 90, 808, 580], cover: { crop: [130, 100, 860], lines: ['Wildwake'], title: 'font-size:150px' },
  async play({ page, wait }) {
    await page.waitForFunction(() => window.__game?.view?.isReady && __game.sim?.land && __game.sim.players.size, null, { timeout: 40000 });
    await page.addStyleTag({ content: '#hud, #map, #corner, #count, #panes, #touch, #seats, .banner, .tag, .note, .pop, .acts, .toast, #status { display: none !important; }' });
    await page.evaluate(async () => {
      const at = (f) => import(new URL('js/' + f, document.baseURI).href), { check } = await at('rules.js'), { BUILD } = await at('data.js'), { W, WALL, WATER, codeOf } = await at('world.js'), s = __game.sim, c = W / 2;
      // the nearest free place to a tile, counted from the Heart Tree
      const spot = (k, i, j) => { for (let r = 0; r < 9; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (Math.max(Math.abs(a), Math.abs(b)) === r && !check(s.P, k, W + i * 2 + a, W + j * 2 + b)) return [W + i * 2 + a, W + j * 2 + b]; return null; };
      const me = [...s.players.values()][0]; me.h = 'sprout'; me.hat = ''; me.c = 0; [['Sam', 'blossom', 'bee'], ['Alex', 'capling', ''], ['Kit', 'acornling', 'crown']].forEach(([n, h, hat], i) => s.addPlayer(i + 1, { n, h, hat, c: i + 1, src: 'phone', pk: 'film' + i }));
      s.start({ land: 'hollow', mood: 'cosy', seed: 3, known: ['dust', 'glow', 'bag', 'bond'] }); s.wait = 0; for (let i = 0; i < 6; i++) s.step(1 / 60); s.tier = 4; s.stock = s.stock.map(() => 900); s.tm = 20;
      for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const q = j * W + i, d = Math.hypot(i - c, j - c); if (s.land.g[q] === WALL) continue; if (d < 12.5) s.P.set(q, 9); else if (s.land.g[q] !== WATER && i < c + 12 && i > c - 14 && j > c && d < 24) s.P.set(q, codeOf(1, 2)); }
      const row = [['stump', -5, 10], ['stump', 3, 10], ['pond', -4, 4], ['burrow', 3, 3], ['berry', 1, 4], ['flower', -1, 5], ['drey', -7, 1], ['oak', -8, 4], ['flower', 6, 4], ['hive', 2, 6], ['lodge', 5, -3], ['shroom', -5, 6], ['willow', -6, -3], ['tinker', -9, -1], ['flower', -3, 7], ['berry', 4, 6], ['burrow', -2, 8], ['willow', 8, 1], ['oak', 1, 9], ['flower', 0, 7], ['spore', 7, 7], ['picker', 3, 5], ['yard', -4, -4], ['dipper', -2, 4], ['jam', 5, 2], ['press', 0, 8]];
      for (const [k, i, j] of row) { const at = spot(k, i, j); if (!at) continue; const b = s.raise(k, ...at); b.lv = 2 + (b.id & 1); if (BUILD[k].home) b.pop = s.beds(b); }
      s.sources(); s.think(); const step = s.step.bind(s); for (let i = 0; i < 500; i++) step(1 / 30); s.tm = 24;
      // the story: out of the garden to the south, pulses wake the ground, new plants pop up behind them
      const all = [...s.players.values()]; all.forEach((p, i) => { p.x = -3.8 + [1, 0, 2, 3][i] * 1.9; p.z = 21.4 + (i % 2) * 1.3; p.yaw = 0; p.ui = null; }); const plans = [[2.4, 'flower', -3, 12], [2.8, 'berry', 2, 12], [3.3, 'burrow', -1, 13], [3.9, 'oak', 4, 12], [4.4, 'hive', 2, 14], [4.9, 'flower', -4, 14], [5.4, 'pond', -6, 12], [5.9, 'berry', 4, 15]]; let t = 0; const n = [9, 9, 9, 9], last = [0, 0, 0, 0];
      window.__roll = () => { t = 0.0001; }; s.step = (dt) => {
        s.stock = s.stock.map(() => 900); s.q0 = null; if (t) { t += dt; all.forEach((p, i) => { const go = t < 0.9 + i * 0.1, a = t * 2.1 + i * 1.6; s.setInput(p.id, go ? { x: 0, y: -1, a: 0, b: 0, ac: n[i], bc: 0 } : { x: Math.sin(a) * 0.5, y: -0.16 + Math.cos(a) * 0.4, a: 0, b: 0, ac: s.action(p)[0] === 'pulse' && t > last[i] + 0.55 ? (last[i] = t, ++n[i]) : n[i], bc: 0 }); p.ui = null; });
          for (const r of plans) if (!r.done && t > r[0]) { r.done = 1; const [, k, i, j] = r; for (let y = -2; y < 4; y++) for (let x = -2; x < 5; x++) { const q = (c + j + y) * W + c + i + x; if (s.land.g[q] !== WALL) s.P.set(q, 9); } const at = spot(k, i, j); if (at) { const b = s.raise(k, ...at); b.lv = 2; s.sources(); s.think(); if (BUILD[k].home) b.pop = 3; s.emit('plant', { k, x: b.x, z: b.z }); } } }
        step(dt); };
    });
    await wait(1500); await page.evaluate(() => __roll());
  },
};
