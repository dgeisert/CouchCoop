// A hop over the board and four of the twelve mini games. The game's own rules and pictures; its computer players do the playing.
export default {
  url: 'index.html?auto=solo', size: [1114, 800], seconds: 8, still: 3, between: 2600, cover: { lines: ["Queen's Favour"], title: 'font-size:140px' },
  async play({ page, wait }) {
    await page.waitForFunction(() => window.__game?.view.ready && __game.sim?.players.size, null, { timeout: 60000 });
    await page.addStyleTag({ content: '#hud, #touch, #pauseBtn, #labels .tag, #locals { display: none !important; }' });
    await page.evaluate(() => {
      const s = __game.sim, go = (id, secs) => { s.toLobby(); s.fill = id === 'turn' ? 4 : 6; s.start(); for (const q of s.list) q.bot = 1; if (id === 'turn') { let i = 0; while (s.turn?.st !== 'walk' && i++ < 9000) s.tick(1 / 60); } else { s.only = id; s.round = 2; s.bag = []; s.newBrief(); s.wait = 0; } for (let i = 0; i < secs * 60; i++) s.tick(1 / 60); };
      const list = [['siege', 12], ['turn', 0.4], ['derby', 12], ['ball', 12]]; let k = 0; const next = () => go(...list[k++ % list.length]); next(); setTimeout(() => { next(); setInterval(next, 2000); }, 3500);
    });
    await wait(3400);
  },
};
