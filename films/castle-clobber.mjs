// For website/films/castle-clobber.mjs: the computer plays a battle of three against three.
export default {
  url: 'index.html?auto=solo', size: [1393, 1000], seconds: 7, still: 3, between: 6000, crop: [230, 235, 933, 670], cover: { crop: [130, 120, 1000], lines: ['Castle Clobber'], title: 'top:26px;font-size:130px' },
  async play({ page, wait }) {
    await page.waitForFunction(() => window.__game?.sim?.ph === 'play' && window.__game.view.ready, null, { timeout: 60000 });
    await page.addStyleTag({ content: '#hud,#panel,#news,#labels,#pops,.float{display:none!important}' });
    await page.evaluate(() => { const g = window.__game; g.view.room = () => {}; g.view.inset = { l: 0, r: 0, t: 0, b: 0 }; g.view.frame(); g.sim.removePlayer('host'); g.sim.setOpts({ size: 3, length: 'long' }); g.sim.start(); for (let i = 0; i < 30 * 235; i++) g.sim.step(1 / 30); });
    await wait(1500);
  },
};
