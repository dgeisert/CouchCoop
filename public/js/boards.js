// Leaderboards for one game: a tab for each board, everyone or friends, and your own place.
import { el } from '/couchkit/util.js';
import { maybeSignedIn, rpc } from './session.js';

export async function boards(root, game, { top = 20 } = {}) {
  let friends = false, at = 0, data = null, asked = 0;
  async function load() {
    const n = ++asked; root.setAttribute('aria-busy', 'true');
    try { data = await rpc('leaderboards', { p_game: game, p_friends: friends, p_top: top }); if (n === asked) draw(); }
    catch (e) { if (n === asked) root.replaceChildren(el('p.facts', {}, e.message)); }
    root.removeAttribute('aria-busy');
  }
  function draw() {
    if (!data.length) { root.replaceChildren(el('p.facts', {}, 'This game has no leaderboards.')); return; }
    const b = data[Math.min(at, data.length - 1)];
    const tab = (text, on, onclick) => el('button.chip', { type: 'button', 'aria-pressed': String(on), onclick }, text);
    root.replaceChildren(
      data.length > 1 ? el('div.chips', { role: 'group', 'aria-label': 'Leaderboard' }, data.map((x, i) => tab(x.title, x === b, () => { at = i; draw(); }))) : el('h3', {}, b.title),
      maybeSignedIn() ? el('div.chips', { role: 'group', 'aria-label': 'Whose scores' }, tab('Everyone', !friends, () => { friends = false; load(); }), tab('Friends', friends, () => { friends = true; load(); })) : '',
      b.top.length ? el('ol.board', {}, b.top.map((r) => el('li' + (r.me ? '.me' : ''), {}, el('i', {}, String(r.place)), el('span', {}, r.name), el('b', {}, `${r.score.toLocaleString()} ${b.unit}`)))) : el('p.facts', {}, friends ? 'None of your friends has a score here yet.' : 'No scores yet. Be the first.'),
      b.me && !b.top.some((r) => r.me) ? el('p', {}, `You are number ${b.me.place}, with ${b.me.score.toLocaleString()} ${b.unit}.`) : '',
      maybeSignedIn() ? '' : el('p.facts', {}, el('a', { href: '/account/' }, 'Sign in'), ' to put your scores here.'));
  }
  await load();
}
