import { GAMES, fill, playWithAnyone, rows, watch } from './live.js';
import { boards } from './boards.js';
const $ = (id) => document.getElementById(id), g = GAMES.find((x) => x.id === document.querySelector('.gamepage').dataset.game);
boards($('boards'), g.id);
if (g.online) {
  watch([g.prefix], (l) => fill($('live'), rows(l, { title: false, none: 'No public games right now. Press Play with anyone to open one.' })), 5000);
  $('any').onclick = async () => { $('any').disabled = true; try { await playWithAnyone([g]); } finally { $('any').disabled = false; } };
}
