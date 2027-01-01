// Eight guests on the glowing pads, talking, bluffing and accusing. The game's own rules, pictures and stand-ins.
export default {
  url: 'index.html?host=solo', size: [1114, 800], seconds: 8, still: 4, between: 6000, cover: { crop: [110, 170, 1040], lines: ['Captcha Me', 'If You Can'], title: 'font-size:130px' },
  async play({ page, wait }) {
    await page.waitForFunction(() => window.__game?.sim?.players.size && document.body.classList.contains('drawn'), null, { timeout: 60000 });
    await page.addStyleTag({ content: '#hud, #panel, #touch, #news, #board, #status, #pauseBtn { display: none !important; }' });
    await page.evaluate(() => {
      const s = __game.sim, v = __game.view, draw = v.update.bind(v); v.update = (V, dt, o) => draw(V, dt, { ...o, right: 0, aside: 0, me: null });   // the whole room, as on a couch's big screen
      s.setOption('seats', 8); s.setOption('party', 'full'); __game.start(); for (const p of s.all) s.skip(p.id); [...s.players.values()].forEach((p, i) => { p.hat = ['crown', 'santa', 'party', 'tophat', 'beanie', 'antlers', 'elf', 'wizard'][i]; });
      setInterval(() => {
        if (s.ph === 'seats' && s.el > 1) s.tl = Math.min(s.tl, 0.2); if (s.ph === 'deal') for (const p of s.all) s.setReady(p.id, 1);
        if (s.ph === 'night') { for (const p of s.all) if (p.src !== 'bot' && !p.done) { const o = s.all.filter((q) => q.alive && q !== p); s.choose(p.id, [o[0].id, o[1].id].slice(0, s.ask?.(p)?.n || 1), true); } if (s.el > 1) s.tl = Math.min(s.tl, 0.2); }
      }, 100);
    });
    await page.waitForFunction(() => __game.sim.ph === 'day', null, { timeout: 90000 }); await wait(3500);
  },
};
