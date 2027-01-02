const away = `document.head.append(Object.assign(document.createElement('style'), { textContent: '.p-card { display: none !important; }' }));`;
export default [
  { name: 'order', wait: 1800, n: 5, gap: 500 },
  { name: 'arms', stage: `(g, s) => { ${away} s.orders = []; s.trouble = [{ id: 901, k: 'arm', f: 1, x: -8.2, hp: 5, of: 5 }, { id: 902, k: 'arm', f: 2, x: -3, hp: 4, of: 5 }, { id: 903, k: 'fire', f: 2, x: 1, hp: 5, of: 5 }, { id: 904, k: 'leak', f: 1, x: -3.5, hp: 5, of: 5 }]; const keep = s.trouble.slice(); window.__keep = setInterval(() => { keep.forEach((q) => { q.hp = Math.max(q.hp, 3); }); s.trouble = keep.slice(); }, 30); }`, wait: 1200, n: 3, gap: 900 },
  { name: 'hands', stage: `(g, s) => { clearInterval(window.__keep); s.trouble = []; s.orders = []; s.call('hop'); setInterval(() => { if (s.all?.t < 1.2) [...s.players.values()].forEach((p, i) => { if (Math.random() < 0.12) s.answer(p); }); }, 60); }`, wait: 2500, n: 9, gap: 250 },
];
