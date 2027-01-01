import { GAMES, fill, playWithAnyone, rows, watch } from './live.js';
import { boards } from './boards.js';
import { controlsView } from '/couchkit/controls.js';
import { openReport } from '/couchkit/report.js';
import { canReport, sendReport } from './report.js';
const $ = (id) => document.getElementById(id), g = GAMES.find((x) => x.id === document.querySelector('.gamepage').dataset.game);
boards($('boards'), g.id);
$('drawn').append(controlsView(JSON.parse($('layout').textContent))); $('drawn').hidden = false; $('listed').hidden = true;
if (canReport) { $('bug').hidden = false; $('bug').onclick = () => openReport({ send: (r) => sendReport({ ...r, game: g.id, page: 'site' }) }); }
if ($('live')) {      // only while public games are switched on (PUBLIC_GAMES in couchkit/util.js)
  watch([g.prefix], (l) => fill($('live'), rows(l, { title: false, none: 'No public games right now. Press Play with anyone to open one.' })), 5000);
  $('any').onclick = async () => { $('any').disabled = true; try { await playWithAnyone([g]); } finally { $('any').disabled = false; } };
}
// a game with special needs says so louder on a device that does not have them
const need = document.querySelector('[data-needs=webgpu]');
if (need && !matchMedia('(pointer: coarse)').matches) (async () => {
  let ok = false; try { ok = !!(await navigator.gpu?.requestAdapter()); } catch (e) { /* no */ }
  need.classList.add(ok ? 'fine' : 'bad'); need.append(ok ? ' This device has it.' : ' This device does not have it, so the game will not start here.');
})();
