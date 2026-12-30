import { el } from '/couchkit/util.js';
import { GAMES } from '/data.js';
import { boards } from './boards.js';
const with_ = GAMES.filter((g) => g.boards), $ = (id) => document.getElementById(id);
function pick() {
  const g = with_.find((x) => x.id === location.hash.slice(1)) || with_[0];
  $('which').replaceChildren(...with_.map((x) => el('button.chip', { type: 'button', 'aria-pressed': String(x === g), onclick: () => { history.replaceState(null, '', '#' + x.id); pick(); } }, x.title)));
  boards($('boards'), g.id, { top: 50 });
}
addEventListener('hashchange', pick); pick();
