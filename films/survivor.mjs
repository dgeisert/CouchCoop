// Four phones (played here) ready up and circle in the middle of a crowd of monsters. Shift+F1 and F9 are the game's own filming keys: a close view and a big wave.
const ws = [];
export default {
  url: 'index.html?host=couch&relay=here', seconds: 5, still: 1.5, headed: true, between: 3500,
  async play({ page, base, wait }) {
    for (const w of ws.splice(0)) w.close();
    await page.waitForFunction(() => window.__game?.room?.up && window.__game.room.code, null, { timeout: 60000 }); await wait(9000);
    const code = await page.evaluate(() => window.__game.room.code); let phase = '';
    [['Robin', 0, 2], ['Sam', 1, 0], ['Alex', 2, 5], ['Kit', 1, 3]].forEach(([name, cls, col], k) => {
      const w = new WebSocket(base.replace(/^http/, 'ws') + '/mp'); ws.push(w); let me = 0, dash = 0, use = 0, v = 1;
      const send = (m) => w.readyState === 1 && w.send(JSON.stringify({ t: 'fx', ...m }));
      w.onopen = () => w.send(JSON.stringify({ t: 'hello', room: 'cc-' + code.toLowerCase(), name }));
      w.onmessage = (e) => {
        const d = JSON.parse(e.data);
        if (d.t === 'welcome') { me = d.id; send({ k: 'hi', name, v: 1, cls, col, race: 0 }); setTimeout(() => send({ k: 'ready', v: true }), 2500); }
        if (d.k === 'hud' && d.to === me && d.ph !== phase) phase = d.ph;
        if (d.k === 'hud' && d.to === me && d.ph === 'reward') { if (!d.me.picked) send({ k: 'pick', i: 0 }); else if (!d.me.ready) send({ k: 'ready', v: true }); }
      };
      setInterval(() => { const a = Date.now() / 420 + k * 1.57; if (Math.random() < 0.03) dash++; if (Math.random() < 0.05) use++; send({ k: 'in', x: Math.cos(a), y: Math.sin(a), d: dash, a: use }); }, 90).unref();
    });
    await wait(7000); await page.keyboard.press('F11');
    for (let i = 0; i < 40 && phase !== 'fight'; i++) await wait(500);
    await wait(2500); await page.keyboard.down('ShiftLeft'); await wait(200); await page.keyboard.press('F1', { delay: 80 }); await wait(200); await page.keyboard.up('ShiftLeft'); await wait(400); await page.keyboard.press('F9'); await wait(700);
  },
};
