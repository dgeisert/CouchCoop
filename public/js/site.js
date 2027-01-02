// On every page of the site: who is signed in, and the cookie choice.
import { el, local } from '/couchkit/util.js';
import { maybeSignedIn } from './session.js';

const acct = document.getElementById('navAccount');
if (acct && maybeSignedIn()) acct.textContent = local.get('couchcoop.me', {}).name || 'Account';

// ------------------------------------------------------------------ the cookie choice (see /cookies/)
// stats.js keeps the answer, and every game follows it; games never ask themselves. Two questions, because they are two purposes. Reject is
// as easy as Accept. The answer holds for half a year. A yes from before 1 January 2027 was to less than this, so those people are asked again.
const stats = window.CCStats;
let box = null;
function ask(again) {
  if (!stats) return;
  if (box) { box.querySelector('button').focus(); return; }
  const from = document.activeElement, now = stats.choice();
  const pick = (stat, errors) => { stats.choose({ stats: stat, errors }); box.remove(); box = null; if (again) from?.focus?.(); dispatchEvent(new Event('consent')); };
  const tick = (text, on) => { const i = el('input', { type: 'checkbox', checked: on }); return [i, el('label.check', {}, i, el('span', {}, text))]; };
  const [a, one] = tick('Statistics: how the site and the games are used, added up', now.asked && now.stats), [b, two] = tick('Error reports: what broke in a game, and where in its code', now.asked && now.errors);
  const more = el('div.choose', { hidden: true }, one, two, el('button', { type: 'button', onclick: () => pick(a.checked, b.checked) }, 'Save my choice'));
  const open = el('button.link', { type: 'button', 'aria-expanded': 'false', onclick: () => { more.hidden = !more.hidden; open.setAttribute('aria-expanded', String(!more.hidden)); if (!more.hidden) a.focus(); } }, 'Choose');
  box = el('section', { id: 'cookies', role: 'region', 'aria-label': 'Cookie choice' },
    el('p', {}, 'We keep what the site needs in your browser: your sign-in, your saves and your settings. May we also keep a note of when you last came, to count visits and how the games are played, and hear about errors? We only get totals, never who you are. You can change this at any time under Cookie choice. ', el('a', { href: '/cookies/' }, 'About cookies')),
    el('div', {}, el('button', { type: 'button', onclick: () => pick(false, false) }, 'Reject'), el('button', { type: 'button', onclick: () => pick(true, true) }, 'Accept')), open, more);
  document.body.append(box);
  if (again) box.querySelector('button').focus();
}
for (const b of document.querySelectorAll('[data-cookies]')) b.onclick = () => ask(true);
if (stats && !stats.choice().asked && !document.body.dataset.quiet) ask(false);

// ------------------------------------------------------------------ moving covers
// Covers are short films of the game. They stand still for anyone who asked their device for less motion, or pressed Pause.
const still = matchMedia('(prefers-reduced-motion: reduce)'), pause = document.getElementById('pause');
export function covers() {
  const off = local.get('couchcoop.still', still.matches);
  for (const i of document.querySelectorAll('img[data-film]')) { const want = off ? i.dataset.still : i.dataset.film; if (i.getAttribute('src') !== want) i.src = want; }
  if (pause) { (pause.querySelector('[data-word]') || pause).textContent = off ? 'Play covers' : 'Pause covers'; pause.classList.toggle('off', off); }
}
if (pause) pause.onclick = () => { local.set('couchcoop.still', !local.get('couchcoop.still', still.matches)); covers(); };
still.addEventListener('change', covers); covers();
