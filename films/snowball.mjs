// One captain leads a squad into a fight.
export default {
  url: 'index.html?cam=26&auto=film', seconds: 6, still: 3, crop: [139, 0, 836, 600], between: 6000,
  async play({ page, wait }) {
    await page.waitForSelector('#menu.ck-on', { timeout: 60000 });
    await page.click('#menu button:has-text("Multiplayer")'); await page.click('#menu button:has-text("Couch co-op")');
    await page.waitForSelector('#lobby.show');
    await page.evaluate(() => {
      const s = window.__sb.sim;
      for (const [id, n, team, hat] of [['a', 'Robin', 0, 'santa']]) { s.addPlayer(id, { n, hat, src: 'phone' }); s.setTeam(s.players.get(id), team); }
    });
    await wait(300);
    for (const t of ['2', '3 min']) { const b = page.locator(`#lobby button:text-is("${t}")`); if (await b.count()) await b.first().click(); }
    await page.click('#startBtn');
    await page.addStyleTag({ content: '#minimap { display: none !important; }' });
    await page.waitForFunction(() => window.__sb.sim.ph === 'play');
    // Robin plays like a person: runs around in front of the nearest enemies, stops to throw at them and packs new snowballs
    await page.evaluate(() => {
      const s = window.__sb.sim, me = s.players.get('a'), inp = { x: 0, y: 0, m: 0, mc: 0, c: -1, ax: 0, ay: 1, tc: 0, tv: [0, 0, 1] };
      let t0 = 0, next = 0, turn = 1, last = performance.now(); window.__fight = false;
      window.__foes = () => { const L = s.byId.get(me.lead); if (!L) return []; return [...s.byId.values()].filter((u) => u.team !== me.team && u.st !== 'ko' && u.st !== 'gone').map((u) => ({ u, d: Math.hypot(u.x - L.x, u.z - L.z) })).sort((a, b) => a.d - b.d); };
      setInterval(() => {
        const L = s.byId.get(me.lead), now = performance.now(), dt = Math.min(0.1, (now - last) / 1000), mem = s.groups.get('a') || [], f = window.__foes()[0]; last = now;
        // until the fight starts the game's own computer captain leads: it knows the way around walls
        if (!window.__fight) return s.aiThink(me, dt);
        if (!L || !f) return;
        const a = s.aimAt(L.x, L.z, f.u, 1.2 + f.d * 0.11), balls = mem.reduce((n, u) => n + u.balls, 0);
        if (inp.c >= 0) {
          inp.x = inp.y = 0; inp.ax = a.dx; inp.ay = -a.dz; inp.c = Math.min(1, (now - t0) / 700);
          if (inp.c >= a.ch) { inp.tc++; inp.tv = [a.ch, a.dx, -a.dz]; inp.c = -1; next = now + 900; turn = Math.random() < 0.5 ? 1 : -1; }
        } else if (f.d < 11 && now > next && balls > 2) { t0 = now; inp.c = 0; } else {
          // close in, then circle
          const k = f.d > 9 ? 1 : f.d < 6 ? -0.7 : 0.1, dx = (f.u.x - L.x) / f.d, dz = (f.u.z - L.z) / f.d; let x = dx * k - dz * turn * 0.8, z = dz * k + dx * turn * 0.8; if (f.d > 14) { x = dx; z = dz; }
          const n = Math.hypot(x, z) || 1; inp.x = x / n; inp.y = -z / n;
          const pack = balls < 6; if (pack && !inp.m) inp.mc++; inp.m = pack ? 1 : 0;
        }
        s.setInput('a', inp);
      }, 30);
    });
    await page.waitForFunction(() => (window.__sb.sim.groups.get('a') || []).length >= 5 && window.__foes().filter((f) => f.d < 17).length >= 3 && (window.__fight = true), null, { timeout: 90000, polling: 60 });
    // Robin has closed in, and no tree hides the fight (the camera looks from the south, so a tree hides what is north of it)
    await page.waitForFunction(() => { const s = window.__sb.sim, L = s.byId.get(s.players.get('a').lead), near = window.__foes().filter((f) => f.d < 11); return L && near.length >= 2 && !s.M.trees.some((t) => Math.abs(t.x - L.x) < 9 && t.z > L.z - 9 && t.z < L.z + 9); }, null, { timeout: 45000, polling: 60 }).catch(() => console.warn("No clear spot this time: look at the result, and film again if a tree is in the way."));
  },
};
