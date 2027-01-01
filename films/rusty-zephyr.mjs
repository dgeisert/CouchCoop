// Four of the game's own clockwork crew fly a voyage: one steers, one shoots, two run around the deck.
export const make = (LV, FROM = 22000) => ({
  url: `index.html?auto=solo&unlock&lv=${LV}`, size: [1393, 1000], crop: [140, 90, 1170, 840], seconds: 7, still: 3, between: 6000, cover: { lines: ['The Rusty Zephyr'], title: "top:44px;font-size:124px;font-family:Rockwell,'Roboto Slab',Georgia,serif" },
  async play({ page, wait }) {
    await page.waitForFunction(() => window.__game?.sim, null, { timeout: 60000 }); await wait(2500);
    await page.addStyleTag({ content: '#hud, #hull, #intro, #count, #warn, #map, #keys, #boss, #labels, #status, #touch { display: none !important; }' });
    await page.evaluate((LV) => {
      const s = window.__game.sim, set = s.setInput.bind(s); [1, 2, 3].forEach((i) => s.addPlayer(i, { n: ['', 'Sam', 'Alex', 'Kit'][i], src: 'local', c: i }));
      s.lv = LV; s.start({ lv: LV }); [...s.players.values()].filter((p) => !p.film).slice(0, 4).forEach((p, i) => Object.assign(p, { bot: true, role: ['pilot', 'gunner', 'deck', 'engineer'][i], fresh: false }));
      s.setInput = (id, m) => { if (!s.players.get(id)?.bot) set(id, m); };
    }, LV);
    await page.waitForFunction(() => window.__game.sim.ph === 'play', null, { timeout: 60000 }); await wait(FROM);
  },
});
export default make(6, 20000);
