import { el } from '/couchkit/util.js';
import { GAMES, fill, playWithAnyone, playerName, rows, watch } from './live.js';
const $ = (id) => document.getElementById(id), online = GAMES.filter((g) => g.online); let which = null, list;
const wanted = () => (which ? online.filter((g) => g === which) : online);
const draw = () => list !== undefined && fill($('live'), rows(list && list.filter((r) => wanted().some((g) => g.prefix === r.prefix)), { none: 'No public games right now. Press Play with anyone to open one.' }));
$('name').value = playerName.get(); $('name').oninput = () => playerName.set($('name').value);
$('any').onclick = async () => {
  if (!playerName.get()) { $('say').textContent = 'Enter your name first.'; $('name').focus(); return; }
  $('say').textContent = 'Looking for a game…'; $('any').disabled = true;
  try { await playWithAnyone(wanted()); } finally { $('any').disabled = false; }
};
const chips = [null, ...online].map((g) => el('button.chip', { type: 'button', 'aria-pressed': String(!g), onclick: (e) => { which = g; for (const c of chips) c.setAttribute('aria-pressed', String(c === e.target)); draw(); } }, g ? g.title : 'All games'));
$('which').append(...chips);
watch(online.map((g) => g.prefix), (l) => { list = l; draw(); });
