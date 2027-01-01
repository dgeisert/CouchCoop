// The film for the front page's card and the game's page. Copy to website/films/brass.mjs, then see docs/PLATFORM.md.
// The game's own rules and pictures. Only the timing is directed: somebody shouts an order, somebody else climbs down to the phlogiston
// manifold, sets it, pulls the lever, and then hammers a tentacle off the ship.
export default {
  url: 'index.html?auto=solo', size: [1114, 800], seconds: 7, still: 4.6, between: 1800,
  async play({ page, wait }) {
    await page.waitForSelector('#stage.ready'); await page.waitForFunction(() => window.__game?.sim);
    await page.addStyleTag({ content: '#hud, #big, #status, .p-pad, .p-said, .p-talk, .sign { display: none !important; } .p-card { zoom: 1.2; top: 16px !important; right: 12px !important; width: 300px !important; } :root { --lt: 1.6; }' });
    await page.evaluate(async () => {
      const { FLOORS } = await import('./js/ship.js'), { control, tools } = await import('./js/orders.js'), s = __game.sim, me = s.players.get('host'), at = (sec, fn) => setTimeout(fn, sec * 1000);
      [['Sam', 3, 'star'], ['Alex', 4, 'beanie'], ['Kit', 5, 'antlers']].forEach(([n, c, hat], i) => s.addPlayer(i + 1, { n, c, hat, src: 'phone', pk: 'film' + i }));
      s.wait = 0; s.step(0.01); s.wait = 0; s.step(0.01); Object.assign(me, { n: 'Robin', c: 1, hat: 'tophat' });
      // always the same stations, where the film needs them
      s.plan = [['nav', 18, 0], ['tele', 13, 0], ['gauges', 2, 0], ['oracle', 20, 0], ['sonar', 8, 0], ['phlo', 4, 0], ['rudder', 10, 0], ['pumps', 3, 0], ['aeth', 9, 0], ['cogs', 0, 0], ['coil', 6, 0], ['boiler', 1, 0], ['still', 5, 0], ['horns', 17, 0], ['cannon', 21, 0], ['clock', 14, 0]]; const ST = s.L.ST; for (const c of s.L.CONTROLS) s.ctl[c] = control(c, tools(Math.random));
      const put = (p, f, x) => Object.assign(p, { f, x, y: FLOORS[f].y, l: -1 }), [sam, alex, kit] = [1, 2, 3].map((i) => s.players.get(i));
      put(me, 2, -6.3); put(sam, 3, ST.nav.x); put(alex, 2, ST.rudder.x); put(kit, 0, ST.cogs.x);
      s.orders = [{ id: 900, at: 'nav', parts: [{ c: 'phlo', w: { v: 80 }, ok: 0 }], code: '', tl: 40, len: 40, seen: 0 }]; s.trouble = []; s.nextOrder = 99; s.nextTrouble = 99; s.goal = 9; s.ctl.phlo.v = 50; s.nextAll = 99;
      // Robin's stick, instead of the keyboard
      let stick = { x: 0, y: 0 }, ac = 100; const set = s.setInput.bind(s); s.setInput = (id, m) => set(id, id === 'host' ? { ...m, ...stick, ac } : m);
      const press = (html) => [...document.querySelectorAll('.p-card button')].find((b) => b.textContent.includes(html))?.click();
      const T = 0.8;   // the camera starts about here
      at(T + 0.1, () => s.emit('say', { u: sam.u, x: 'Phlogiston! 80%!' })); at(T + 0.5, () => { stick = { x: -1, y: 0 }; });
      const walk = setInterval(() => { if (me.f === 2 && me.l < 0 && Math.abs(me.x + 8.2) < 0.3) stick = { x: 0, y: -1 }; else if (me.f === 1 && me.l < 0) stick = { x: me.x > -10.6 ? -1 : 0, y: 0 }; if (me.f === 1 && me.x <= -10.6) { clearInterval(walk); stick = { x: 0, y: 0 }; for (let i = 0; i < 3; i++) at(0.15 + i * 0.22, () => press('+ 10')); at(0.95, () => press('Pull')); at(1.35, () => { s.trouble = [{ id: 901, k: 'arm', f: 1, x: -9.2, hp: 5, of: 5 }]; }); for (let i = 0; i < 6; i++) at(1.6 + i * 0.2, () => ac++); } }, 30);
    });
    await wait(800);
  },
};
