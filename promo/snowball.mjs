// A battle of four teams, all led by the computer's captains, seen from as near as the game's filming view goes.
const make = (words) => ({ url: 'index.html?cam=19&auto=film', async play({ page, wait }) {
  await page.waitForSelector('#menu.ck-on', { timeout: 60000 }); await page.click('#menu button:has-text("Multiplayer")'); await page.click('#menu button:has-text("Couch co-op")'); await page.waitForSelector('#lobby.show');
  await page.evaluate(() => { const s = __sb.sim; s.addPlayer('a', { n: 'Robin', hat: 'santa', src: 'phone' }); s.setTeam(s.players.get('a'), 0); }); await wait(300);
  for (const t of words) { const b = page.locator(`#lobby button:text-is("${t}")`); if (await b.count()) await b.first().click(); } await page.click('#startBtn');
  await page.addStyleTag({ content: '#minimap, #hud, .hud, #room, #roomCode, #feed { display: none !important; }' }); await page.waitForFunction(() => __sb.sim.ph === 'play');
  await page.evaluate(() => { const s = __sb.sim, me = s.players.get('a'); let last = performance.now(); setInterval(() => { const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now; s.aiThink(me, dt); }, 30); });
} });
/** the nearest squads of the other teams, brought to where Robin's squad sees them */
const meet = `(g, s) => { const L = s.byId.get(s.players.get('a').lead), mine = s.groups.get('a'), by = {}; for (const u of s.byId.values()) if (u.team !== 0 && u.st !== 'ko') (by[u.team] ||= []).push(u); Object.values(by).slice(0, 2).forEach((l, k) => l.sort((a, b) => Math.hypot(a.x - L.x, a.z - L.z) - Math.hypot(b.x - L.x, b.z - L.z)).slice(0, 6).forEach((u, i) => { u.x = L.x + (k ? -6.5 : 7) + (i % 3) * 1.1; u.z = L.z - 3 + (i >> 1) * 1.3 + k * 2; u.balls = 3; })); mine.forEach((u) => { u.balls = 4; }); }`;
export default [{ name: 'throw', film: make(['4', '3 min']), wait: 9000, n: 10, gap: 500 }, { name: 'clash', stage: meet, wait: 300, n: 8, gap: 350 }, { name: 'clash2', stage: meet, wait: 300, n: 8, gap: 350 }, { name: 'flag', film: make(['Capture the Flag', '4', '3 min']), wait: 300, n: 8, gap: 1200 }];
