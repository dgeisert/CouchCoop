// Four chefs cook the menu by the recipes. Each one makes a dish, and the last one looks after the cats and the mess.
export default {
  url: 'index.html', seconds: 7, still: 3, between: 7000, crop: [250, 0, 758, 602],
  async play({ page, wait }) {
    await page.waitForSelector('#menu.ck-on', { timeout: 60000 });
    await page.click('#menu button:has-text("Multiplayer")'); await page.click('#menu button:has-text("Couch co-op")');
    await page.waitForSelector('#lobby.show');
    await page.evaluate(() => {
      const s = window.__mc.sim; [['a', 'Robin', 'santa', 0], ['b', 'Sam', 'elf', 1], ['c', 'Alex', 'antlers', 3], ['d', 'Kit', 'beanie', 4]].forEach(([id, n, hat, c]) => s.addPlayer(id, { n, hat, c, src: 'phone' }));
      window.__mc.startLevel(7);
    });
    await page.waitForFunction(() => window.__mc.sim.ph === 'play', null, { timeout: 30000 });
    await page.evaluate(async () => {
      const at = (f) => new URL(f, document.baseURI).href, { RECIPE } = await import(at('js/data.js'));
      const s = window.__mc.sim, L = s.L, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), busy = new Set(), taken = new Set();
      const mid = (b) => [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2], held = (p) => (p.hold == null ? null : s.items.get(p.hold)), on = (st) => (s.stItem[st.i] == null ? null : s.items.get(s.stItem[st.i]));
      const steer = (p, x, z, h = 0) => { const d = Math.hypot(x - p.x, z - p.z) || 1; s.setInput(p.id, { x: (x - p.x) / d, y: (p.z - z) / d, h }); return d; };
      const stop = (p, h = 0) => s.setInput(p.id, { x: 0, y: 0, h });
      // the game's own path finder is for cats, which hop over furniture: chefs go around it, on a 25 cm grid
      const C = 0.25, B = L.bounds, nx = Math.ceil((B.x1 - B.x0) / C), nz = Math.ceil((B.z1 - B.z0) / C), R = 0.36;
      const px = (c) => B.x0 + ((c % nx) + 0.5) * C, pz = (c) => B.z0 + (Math.floor(c / nx) + 0.5) * C;
      const full = Array.from({ length: nx * nz }, (_, c) => [...L.solids, ...L.walls].some(({ box: q }) => q.y1 > 0.3 && px(c) > q.x0 - R && px(c) < q.x1 + R && pz(c) > q.z0 - R && pz(c) < q.z1 + R));
      const near = (x, z) => { let b = 0, d = 1e9; for (let c = 0; c < full.length; c++) if (!full[c]) { const e = Math.hypot(px(c) - x, pz(c) - z); if (e < d) { d = e; b = c; } } return b; };
      function route(x0, z0, x1, z1) {   // searched from the goal, so that every free square knows its next one
        const goal = near(x1, z1), start = near(x0, z0), next = new Map([[goal, goal]]), q = [goal];
        for (const c of q) { if (c === start) break; for (const n of [c - 1, c + 1, c - nx, c + nx]) if (n >= 0 && n < full.length && !full[n] && !next.has(n) && (Math.abs(n - c) > 1 || Math.floor(n / nx) === Math.floor(c / nx))) { next.set(n, c); q.push(n); } }
        let c = start; for (let i = 0; i < 2 && next.has(c); i++) c = next.get(c);
        return [px(c), pz(c), px(goal), pz(goal)];
      }
      async function walk(p, x, z, near = 0.2) {
        const end = Date.now() + 9000; let ox = p.x, oz = p.z, still = 0;
        while (Date.now() < end) {
          const [ax, az, gx, gz] = route(p.x, p.z, x, z), next = [ax, az]; if (Math.hypot(gx - p.x, gz - p.z) < near) break;
          steer(p, next[0], next[1]); await sleep(40);
          still = Math.hypot(p.x - ox, p.z - oz) < 0.02 ? still + 1 : 0; ox = p.x; oz = p.z;
          if (still > 8) { const r = Math.random() * 6.3; steer(p, p.x + Math.cos(r), p.z + Math.sin(r)); await sleep(250); still = 0; if (Math.hypot(x - p.x, z - p.z) < 0.6) break; }   // in someone's way: step aside
        }
        stop(p);
      }
      async function face(p, st) { const [x, z] = mid(st.box); for (let i = 0; i < 24 && !(p.tg && p.tg.k === 'st' && p.tg.i === st.i); i++) { steer(p, x, z); await sleep(30); p.tg = s.targets(p); } stop(p); }
      async function use(p, st) { const [x, z] = st.stand || mid(st.box); await walk(p, x, z); await face(p, st); s.tap(p); await sleep(220); }
      const best = (p, list) => list.sort((a, b) => Math.hypot(mid(a.box)[0] - p.x, mid(a.box)[1] - p.z) - Math.hypot(mid(b.box)[0] - p.x, mid(b.box)[1] - p.z))[0];
      async function claim(p, kind) { for (;;) { const st = best(p, L.stations.filter((q) => q.kind === kind && !on(q) && !busy.has(q.i))); if (st) { busy.add(st.i); return st; } await sleep(200); } }
      async function make(p, t) {
        const f = RECIPE[t];
        if (!f) { await use(p, best(p, L.stations.filter((q) => q.kind === 'source' && q.ing === t))); return; }
        await make(p, f.a);
        const st = await claim(p, f.k === 'combine' ? 'counter' : f.k); await use(p, st);
        if (f.k === 'combine') { await make(p, f.b); await use(p, st); if (on(st) && on(st).t === t) await use(p, st); busy.delete(st.i); return; }
        const end = Date.now() + 25000;
        while (on(st) && on(st).t !== t && Date.now() < end) { if (f.k === 'chop') { await face(p, st); stop(p, 1); } await sleep(120); }
        stop(p); await use(p, st); busy.delete(st.i);
      }
      async function cook(p) { while (s.ph === 'play') { try { const o = s.orders.find((q) => q.st === 'open' && !taken.has(q)); if (!o) { await sleep(300); continue; } taken.add(o); await make(p, o.d); if (held(p) && held(p).t === o.d) await use(p, L.stations.find((q) => q.kind === 'table')); if (o.st !== 'done') taken.delete(o); if (held(p) && o.st !== 'done') s.tap(p); } catch (e) { console.warn(e); await sleep(300); } } }
      async function tidy(p) { while (s.ph === 'play') { const c = s.cats.find((q) => q.st === 'sneak' || q.st === 'mischief'), m = s.messes[0]; if (c) { await walk(p, c.x, c.z, 0.9); s.tap(p); await sleep(350); } else if (m) { await walk(p, m.x, m.z, 0.6); for (let i = 0; i < 12 && s.messes.includes(m); i++) { stop(p, 1); await sleep(120); } } else await sleep(150); stop(p); } }
      const [a, b, c, d] = [...s.players.values()]; cook(a); cook(b); cook(c); tidy(d);
    });
    await page.waitForFunction(() => window.__mc.sim.orders.some((o) => o.st === 'done'), null, { timeout: 90000 });
  },
};
