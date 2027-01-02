export default [
  { name: 'croak', wait: 0, n: 5, gap: 1400 },
  { name: 'night', stage: `(g, s) => { if (!s.night) s.dusk(); }`, wait: 5000, n: 4, gap: 2200 },
  { name: 'build', film: { url: 'index.html?auto=solo', async play({ page, wait }) {
    await page.waitForFunction(() => window.__game?.sim?.blds?.length && __game.sim.players.size); await page.addStyleTag({ content: '#hud, #tip, #status, .pad, #lesson, #banner, #map, #bar, #menuBtn, #pauseBtn { display: none !important; }' });
    await page.evaluate(() => { const s = __game.sim; s.lesson = null; s.clk = 90; [['Sam', 'witch', 'wizard'], ['Alex', 'ranger', 'feather'], ['Kit', 'bard', 'beanie']].forEach(([n, h, hat], i) => s.addPlayer(i + 1, { n, h, hat, src: 'phone', pk: 'film' + i })); s.blds[0].t = 4; s.stock = { c: 900, w: 900, s: 900, g: 90 };
      const put = (k, i, j, t) => { if (s.why(k, i, j)) return; const b = s.raise(k, i, j, null); b.t = t; b.up = 0; b.hp = b.mx = s.maxHp(b); s.relay(); }; for (const q of [['cottage', 3, 1, 3], ['well', -3, 3, 4], ['cottage', -5, 1, 4], ['forge', 6, -1, 3], ['hall', 2, -4, 4], ['lodge', -8, -2, 4], ['spire', 6, -4, 4], ['bow', 5, 4, 3], ['frost', -6, 5, 3]]) put(...q);
      [...s.players.values()].forEach((p, i) => { p.x = -3.5 + i * 2.4; p.z = 4.5 + (i % 2); }); window.__game.__night = () => s.dusk(); }); await wait(2500);
  } }, wait: 0, n: 3, gap: 1500 },
  // the horde, already at the lantern
  { name: 'dusk', stage: `async (g, s) => { const { addFoe } = await import('./js/fight.js'); s.dusk(); const K = ['slime', 'goblin', 'shroomling', 'grumbling']; for (let i = 0; i < 130; i++) { const a = -0.5 + Math.random() * 3.9, r = 7 + Math.random() * 7; addFoe(s, K[i % 4], Math.cos(a) * r, 4 + Math.sin(a) * r * 0.75, { st: 2 }); } }`, wait: 900, n: 8, gap: 700 },
];
