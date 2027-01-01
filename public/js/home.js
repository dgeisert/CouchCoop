import { GAMES, fill, rows, watch } from './live.js';
const $ = (id) => document.getElementById(id), cards = [...document.querySelectorAll('.game')], boxes = [...$('filters').querySelectorAll('input')], tagsOf = new Map(cards.map((c) => [c, c.dataset.tags.split('|')]));
// Ticks in a group with data-any widen it (2 players or 3 to 4), ticks in the other groups narrow it (Couch and Online)
const groups = [...$('filters').querySelectorAll('fieldset')].map((f) => ({ any: 'any' in f.dataset, boxes: boxes.filter((b) => f.contains(b)) }));
/** what is ticked, for each group. `extra` counts as ticked; in a group with data-any it stands alone */
const chosen = (extra) => groups.map((g) => ({ any: g.any, tags: g.any && g.boxes.includes(extra) ? [extra.value] : g.boxes.filter((b) => b.checked || b === extra).map((b) => b.value) })).filter((g) => g.tags.length);
function draw() {
  const words = $('q').value.toLowerCase().split(/\s+/).filter(Boolean), on = chosen(), ticked = boxes.filter((b) => b.checked).length; let first = null;
  const fits = (c, sets) => sets.every((g) => g.tags[g.any ? 'some' : 'every']((t) => tagsOf.get(c).includes(t))) && words.every((w) => c.dataset.text.includes(w));
  for (const c of $('games').children) { c.hidden = !fits(c, on); c.classList.remove('first'); if (!c.hidden) first ||= c; }
  first?.classList.add('first'); $('none').hidden = !!first;
  for (const b of boxes) { const want = chosen(b), n = cards.filter((c) => fits(c, want)).length; b.closest('label').querySelector('small').textContent = n; b.disabled = !n && !b.checked; }   // how many games each one leaves
  $('howmany').hidden = !ticked; $('howmany').textContent = ticked; $('none2').disabled = !ticked;
}
$('q').oninput = draw; for (const b of boxes) b.onchange = draw;
const uncheck = () => { for (const b of boxes) b.checked = false; };
$('clear').onclick = () => { $('q').value = ''; uncheck(); draw(); $('q').focus(); };
$('none2').onclick = () => { uncheck(); draw(); boxes[0].focus(); };
const open = (yes) => { $('filters').hidden = !yes; $('cats').setAttribute('aria-expanded', String(yes)); }, drop = $('cats').parentElement;
$('cats').onclick = () => open($('filters').hidden);
drop.onkeydown = (e) => { if (e.key === 'Escape' && !$('filters').hidden) { open(false); $('cats').focus(); } };
drop.addEventListener('focusout', (e) => { if (e.relatedTarget && !drop.contains(e.relatedTarget)) open(false); });
addEventListener('pointerdown', (e) => { if (!drop.contains(e.target)) open(false); });
$('sort').onchange = () => {
  const by = { picks: (a, b) => a.dataset.n - b.dataset.n, new: (a, b) => b.dataset.added.localeCompare(a.dataset.added), name: (a, b) => a.dataset.title.localeCompare(b.dataset.title) }[$('sort').value];
  $('games').append(...[...cards].sort(by)); draw();
};
if ($('live')) watch(GAMES.filter     // only while public games are switched on (PUBLIC_GAMES in couchkit/util.js)
  ((g) => g.online).map((g) => g.prefix), (list) => {
  const open = (list || []).filter((r) => r.open); $('open').hidden = !open.length; fill($('live'), rows(open.slice(0, 4)));
  for (const c of cards) { const g = GAMES.find((x) => x.id === c.dataset.id), n = (list || []).filter((r) => r.prefix === g.prefix && r.open).length, tag = c.querySelector('.now'); tag.hidden = !n; tag.textContent = n === 1 ? '1 public game open' : `${n} public games open`; }
}, 10000);

// The TV shows the games in turn, with the films that their cards already use. Pause covers stops it too.
const reel = cards.map((c) => c.querySelector('.cover img').dataset), screen = $('tv'); let at = 0;
async function next() {
  if (document.hidden || $('pause').classList.contains('off')) return;
  const n = (at + 1) % reel.length, i = new Image(); Object.assign(i.dataset, { still: reel[n].still, film: reel[n].film }); i.alt = ''; i.src = reel[n].film;
  try { await i.decode(); } catch { at = n; return; }   // a film that does not load is passed over
  if ($('pause').classList.contains('off')) return;
  const old = screen.querySelector('.on'); screen.append(i); i.getBoundingClientRect(); i.classList.add('on'); at = n;
  setTimeout(() => old.remove(), 600);
}
if (reel.length > 1) (function turn() { setTimeout(() => next().finally(turn), 6000); })();

$('find').onsubmit = (e) => e.preventDefault();
draw();   // the browser may have kept what was typed or ticked before
