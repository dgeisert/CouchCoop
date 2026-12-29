import { db, rpc } from '/account/session.js';
import { GAMES } from '/data.js';
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const say = document.getElementById('say'), out = document.getElementById('boards');
try {
  if (!db) throw new Error('Leaderboards are not switched on yet.');
  for (const b of await rpc('leaderboards')) {
    const game = GAMES.find((g) => g.id === b.game); if (!game) continue;
    const box = el('section', null, 'board'), list = el('ol');
    for (const r of b.top) { const li = el('li'); li.append(el('span', r.name), el('b', `${r.score} ${b.unit}`)); list.append(li); }
    box.append(el('h2', game.title), el('p', b.title), b.top.length ? list : el('p', 'No scores yet. Be the first.', 'facts'));
    out.append(box);
  }
  say.textContent = '';
} catch (e) { say.textContent = e.message; }
