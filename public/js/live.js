// Public games, from the relay, kept up to date while the page is being looked at.
import { el, getJson, playerName } from '/couchkit/util.js';
import { findMatch, publicGames } from '/couchkit/lobby.js';
import { GAMES, RELAY } from '/data.js';

export const byPrefix = (p) => GAMES.find((g) => g.prefix === p);
export { GAMES, RELAY, playerName };
/** Calls fn(list) now and every few seconds. list is null when the relay does not answer. */
export function watch(prefixes, fn, every = 4000) {
  let busy = false;
  const look = async () => { if (document.hidden || busy) return; busy = true; try { fn(await publicGames(RELAY, prefixes)); } finally { busy = false; } };
  look(); const t = setInterval(look, every); document.addEventListener('visibilitychange', look);
  return () => clearInterval(t);
}
const go = (g, query, code) => {
  try { sessionStorage.setItem('couchcoop.move', JSON.stringify({ to: g.id, code, name: playerName.get(), at: Date.now() })); } catch (e) { /* they type their name again */ }
  location.href = `/play/${g.id}/index.html?` + new URLSearchParams(query);
};
export const join = (g, code) => go(g, { join: code }, code);
/** Join the best waiting game, of this one or of all, or open one that starts when someone comes. */
export async function playWithAnyone(list) {
  const m = await findMatch(RELAY, list.map((g) => g.prefix));
  if (m) join(byPrefix(m.prefix), m.code); else { const g = list[Math.floor(Math.random() * list.length)]; go(g, { host: 'online', public: 1, quick: 1 }, ''); }
}
export function rows(list, { title = true, none = 'No public games right now.' } = {}) {
  if (!list) return [el('p.facts', {}, 'The list is not available right now. It will come back by itself.')];
  if (!list.length) return [el('p.facts', {}, none)];
  return list.map((r) => { const g = byPrefix(r.prefix); return el('article.liverow', { 'data-code': r.prefix + r.code },
    title && el('img', { src: `/covers/${g.id}.jpg`, alt: '', width: 126, height: 100, loading: 'lazy' }),
    el('div', {}, el('h3', {}, title ? g.title : `${r.host}'s game`), el('p', {}, [title && `Hosted by ${r.host}`, ...(r.info || [])].filter(Boolean).join(' · '))),
    el('p.count', {}, el('b', {}, `${r.players}/${r.max}`), el('span', {}, r.state === 'playing' ? 'Playing now' : r.open ? 'Waiting to start' : 'Full')),
    el('button.play', { type: 'button', disabled: !r.open, onclick: () => join(g, r.code), 'aria-label': `Join ${r.host}'s game of ${g.title}` }, 'Join')); });
}
/** Swap the rows without losing the focused button. */
export function fill(box, kids) {
  const at = document.activeElement?.closest?.('[data-code]')?.dataset.code; box.replaceChildren(...kids);
  if (at) box.querySelector(`[data-code="${at}"] button:not(:disabled)`)?.focus();
}
