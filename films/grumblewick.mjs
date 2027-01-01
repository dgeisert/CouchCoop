// The film for the front page's card and the game's page. See docs/PLATFORM.md.
// The game's own rules and pictures. Only the players' sticks are directed: four friends and their troops meet Madame Croak.
export default {
  url: 'index.html?auto=solo', size: [1114, 800], seconds: 7, still: 3, between: 2500, crop: [120, 90, 808, 580], cover: { crop: [230, 130, 860], lines: ['Grumblewick'], title: 'font-size:140px' },
  async play({ page, wait }) {
    await page.waitForFunction(() => window.__game?.sim?.blds?.length && __game.sim.players.size, null, { timeout: 30000 });
    await page.addStyleTag({ content: '#hud, #tip, #status, .pad, .tag, #tags, #lesson, #banner, .boss, #bosses, #map, #bar, #seats, #menuBtn, #pauseBtn { display: none !important; }' });
    await page.evaluate(async () => {
      const { addFoe } = await import('./js/fight.js'), s = __game.sim; s.lesson = null; s.clk = 90;
      const me = [...s.players.values()][0]; me.hat = 'lantern'; [['Sam', 'witch', 'wizard'], ['Alex', 'ranger', 'feather'], ['Kit', 'bard', 'beanie']].forEach(([n, h, hat], i) => s.addPlayer(i + 1, { n, h, hat, src: 'phone', pk: 'film' + i }));
      const all = [...s.players.values()], X = 14, Z = 9; const l = s.blds[0]; l.t = 4; l.hp = l.mx = s.maxHp(l); s.stock = { c: 9000, w: 9000, s: 9000, g: 90 };
      const put = (k, i, j, t) => { if (s.why(k, i, j)) return null; const b = s.raise(k, i, j, null); b.t = t; b.up = 0; b.hp = b.mx = s.maxHp(b); s.relay(); return b; };
      put('cottage', 3, 1, 3); put('well', -3, 3, 4); put('cottage', -5, 1, 4); put('forge', 6, -1, 3); const h = put('hall', 2, -4, 4), g = put('lodge', -8, -2, 4), m = put('spire', 6, -4, 4);
      all.forEach((p, i) => { p.x = X - 5 + i * 1.8; p.z = Z - 1 + (i % 2) * 3; });
      for (const [b, kinds] of [[h, ['guard', 'pike', 'knight', 'guard']], [g, ['archer', 'hound', 'archer']], [m, ['mender', 'golem', 'spark']]]) if (b) for (const k of kinds) { b.q.push(k); b.qt = 0.05; }
      const set = s.setInput.bind(s), n = all.map(() => ({ ac: 50, bc: 50 })); s.setInput = () => {}; let boss = null, t = 0;
      setInterval(() => {
        t++; if (!s.foes.includes(boss)) { boss = addFoe(s, 'toad', X + 4, Z, { st: 0, den: 100 }); boss.hp = boss.mx *= 4; }
        if (t % 2 === 0 && s.foes.filter((f) => Math.hypot(f.x - X, f.z - Z) < 16).length < 60) { const a = Math.random() * 6.28; addFoe(s, ['slime', 'goblin', 'shroomling', 'grumbling'][t / 2 % 4], X + 3 + Math.cos(a) * 9, Z + Math.sin(a) * 7, { st: 2 }); }
        s.units.forEach((u, i) => { if (u.lead < 0) { u.lead = all[i % 4].seat; u.x = X - 6 + i % 5; u.z = Z - 3 + i % 7; } });
        all.forEach((p, i) => {
          p.hp = p.mx; p.dead = 0; if (p.ui) s.shut(p.id); const a = t * 0.012 + i * 1.35 + 2.2, to = [boss.x + Math.cos(a) * (p.h === 'knight' ? 3 : 5.5), boss.z + Math.sin(a) * (p.h === 'knight' ? 3 : 4.6)], dx = to[0] - p.x, dz = to[1] - p.z, d = Math.hypot(dx, dz) || 1;
          if (t % 90 === 20 + i * 18) n[i].bc++; set(p.id, { x: d > 0.5 ? dx / d : 0, y: d > 0.5 ? -dz / d : 0, a: 0, b: 0, ...n[i] });
        });
      }, 40);
    });
    await wait(6000);
  },
};
