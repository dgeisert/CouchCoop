// On every page of the site: who is signed in, and the cookie choice.
import { el, local } from '/couchkit/util.js';
import { maybeSignedIn } from './session.js';

const acct = document.getElementById('navAccount');
if (acct && maybeSignedIn()) acct.textContent = local.get('couchcoop.me', {}).name || 'Account';

// ------------------------------------------------------------------ the cookie choice (see /cookies/)
// Kept as the plain text 'yes' or 'no' in this browser. Games read it, and never ask themselves.
// Until 30 December 2026 the question was only about play counts ('couchcoop.consent'). A no still stands; a yes is asked again.
const KEY = 'couchcoop.choice';
const read = () => { try { return localStorage.getItem(KEY) || (localStorage.getItem('couchcoop.consent') === 'no' ? 'no' : null); } catch (e) { return 'no'; } };
let box = null;
function ask(again) {
  if (box) { box.querySelector('button').focus(); return; }
  const from = document.activeElement;
  const pick = (v) => { try { localStorage.setItem(KEY, v); } catch (e) { /* private mode: asked again next time */ } box.remove(); box = null; if (again) from?.focus?.(); dispatchEvent(new Event('consent')); };
  box = el('section', { id: 'cookies', role: 'region', 'aria-label': 'Cookie choice' },
    el('p', {}, 'We keep what the site needs in your browser: your sign-in, your saves and your settings. May we also count what gets played, and hear about errors in the games? Both are anonymous. ', el('a', { href: '/cookies/' }, 'About cookies')),
    el('div', {}, el('button', { type: 'button', onclick: () => pick('no') }, 'Reject'), el('button', { type: 'button', onclick: () => pick('yes') }, 'Accept')));
  document.body.append(box);
  if (again) box.querySelector('button').focus();
}
for (const b of document.querySelectorAll('[data-cookies]')) b.onclick = () => ask(true);
if (!read() && !document.body.dataset.quiet) ask(false);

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
