import { cleanCode, findRooms } from './find.js';
import { GAMES, RELAY } from '/data.js';

const $ = (id) => document.getElementById(id);
$('form').onsubmit = (e) => { e.preventDefault(); find($('code').value); };
async function find(raw) {
  const code = cleanCode(raw);
  $('code').value = code; $('choices').replaceChildren();
  if (code.length < 4) return;
  history.replaceState(null, '', '/join/?code=' + code);
  $('text').textContent = `Looking for ${code}…`;
  let rooms;
  // the relay sleeps when nobody is playing, so the first answer can take a few seconds
  const ask = (path) => fetch(RELAY + path, { cache: 'no-store', signal: AbortSignal.timeout(15000) });
  try { let r = await ask('/api/find?code=' + code); if (r.status === 404) r = await ask('/api/rooms'); rooms = (await r.json()).rooms; }   // 404: a relay from before codes had their own lookup
  catch (e) { window.CCStats?.add('join', 'server did not answer', 1, ''); $('text').textContent = 'The game server did not answer. Check your connection and try again.'; return; }
  const found = findRooms(code, rooms, GAMES); window.CCStats?.add('join', found.length ? 'found a game' : 'no such code', 1, '');
  if (found.length === 1) { location.replace(found[0].url); return; }
  $('text').textContent = found.length ? 'Two games are using that code. Which one is on your screen?' : `No game is open with the code ${code}. Check the letters on the main screen.`;
  $('choices').append(...found.map((g) => Object.assign(document.createElement('a'), { className: 'play', href: g.url, textContent: g.title })));
}
find(new URLSearchParams(location.search).get('code'));
