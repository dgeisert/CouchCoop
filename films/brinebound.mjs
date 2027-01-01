// The film for the front page's card and the game's page. Copy to website/films/brinebound.mjs, then see docs/PLATFORM.md.
// The game's own rules and pictures. Only the players' hands are directed: four friends sail past an island and fight two pirate ships.
export default {
  url: 'index.html?auto=solo', size: [1114, 800], seconds: 7, still: 3, between: 2500, crop: [120, 90, 836, 600], cover: { crop: [200, 130, 900], lines: ['Brinebound'], title: 'font-size:150px' },
  async play({ page, wait }) {
    await page.waitForFunction(() => window.__game?.view.ready && __game.sim?.players.size);
    await page.addStyleTag({ content: '#hud, #tip, #goal, #mini, #notes, #banner, .pad, .tag, .float { display: none !important; }' });
    await page.evaluate(async () => {
      const { CANNONS } = await import('./js/deck.js'), s = __game.sim, me = s.players.get('host'), S = s.S; me.hat = 'bicorne'; me.c = 0;
      [['Sam', 'whalehat', 3], ['Alex', 'viking', 6], ['Kit', 'strawhat', 1]].forEach(([n, hat, c], i) => { const p = s.addPlayer(i + 1, { n, hat, src: 'phone', pk: 'film' + i }); p.c = c; p.hat = hat; });
      s.card = null; s.tut = 0; s.holes.fill(0); s.setInput = () => {}; s.w.up.cannon = 1; s.openStory = () => {}; s.meet = () => {}; s.sink = () => {}; s.w.clk = 0.3; S.anc = 0; S.sail = 2; S.f = 9; const h = s.W.at(s.W.home); S.x = h.x - 62; S.z = h.z + h.r + 21; S.h = 1.45; S.steer = 1.5;
      const crew = [...s.players.values()], n = new Map(crew.map((p) => [p.id, { ac: 100, bc: 100, t: 0 }])); for (const p of crew) { p.ac = p.bc = 100; p.fresh = false; } const { FIXED } = await import('./js/deck.js'); me.x = FIXED.helm.x; me.z = FIXED.helm.z; me.at = 'helm'; s.goal = () => null; let i = 0; const guns = CANNONS.slice(0, 4);
      setInterval(() => {
        S.hp = s.maxHp(); S.wat = 0; s.w.clk = 0.3; s.squall = 0; if (S.sail < 2) S.sail = 2; s.fs = s.fs.filter((f) => Math.hypot(f.x - S.x, f.z - S.z) < 60 || f.st !== 'sail');
        while (s.fs.filter((f) => f.st === 'sail').length < 2) { const side = i++ % 3 === 2 ? -1 : 1, f = s.spawnShip(i % 3 ? 'sloop' : 'brig', S.x - 8 + (i % 2) * 20, S.z + side * 19, { h: S.h, f: 8, crew: 0 }); f.hp = f.max = Math.min(f.hp, 34); }
        for (const f of s.fs) if (f.st === 'sail') { f.cool = Math.max(f.cool, 0.4); }
        crew.forEach((p, k) => { const c = n.get(p.id); if (k === 0) { p.inp = { x: 1, y: -0.02, a: 0, b: 0, ac: c.ac, bc: c.bc }; return; } const g = guns[(k - 1 + Math.floor(performance.now() / 2600)) % guns.length], tx = g.sx, tz = g.z, a = S.h, dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz), ux = d > 0.4 ? dx / d : 0, uz = d > 0.4 ? dz / d : 0; if (d < 0.7 && (c.t -= 0.04) <= 0) { c.t = 0.35; c.ac++; } p.inp = { x: ux * Math.cos(a) - uz * Math.sin(a), y: -(ux * Math.sin(a) + uz * Math.cos(a)), a: 0, b: 0, ac: c.ac, bc: c.bc }; });
        s.C.forEach((q) => { if (!q.ld && Math.random() < 0.06) q.ld = 1; });
      }, 40);
    });
    await wait(1200);
  },
};
