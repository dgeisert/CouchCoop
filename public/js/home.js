import { GAMES, fill, rows, watch } from './live.js';
const $ = (id) => document.getElementById(id), cards = [...document.querySelectorAll('.game')], on = new Set();
function draw() {
  const words = $('q').value.toLowerCase().split(/\s+/).filter(Boolean); let n = 0;
  for (const c of cards) { const have = c.dataset.tags.split('|'); c.hidden = !([...on].every((t) => have.includes(t)) && words.every((w) => c.dataset.text.includes(w))); n += !c.hidden; }
  $('none').hidden = n > 0;
}
$('q').oninput = draw;
for (const b of $('filters').children) b.onclick = () => { const t = b.dataset.tag, now = !on.has(t); on[now ? 'add' : 'delete'](t); b.setAttribute('aria-pressed', String(now)); draw(); };
$('clear').onclick = () => { $('q').value = ''; on.clear(); for (const b of $('filters').children) b.setAttribute('aria-pressed', 'false'); draw(); $('q').focus(); };
$('sort').onchange = () => {
  const by = { picks: (a, b) => a.dataset.n - b.dataset.n, new: (a, b) => b.dataset.added.localeCompare(a.dataset.added), name: (a, b) => a.dataset.title.localeCompare(b.dataset.title) }[$('sort').value];
  $('games').append(...[...cards].sort(by));
};
if ($('live')) watch(GAMES.filter     // only while public games are switched on (PUBLIC_GAMES in couchkit/util.js)
  ((g) => g.online).map((g) => g.prefix), (list) => {
  const open = (list || []).filter((r) => r.open); $('open').hidden = !open.length; fill($('live'), rows(open.slice(0, 4)));
  for (const c of cards) { const g = GAMES.find((x) => x.id === c.dataset.id), n = (list || []).filter((r) => r.prefix === g.prefix && r.open).length, tag = c.querySelector('.now'); tag.hidden = !n; tag.textContent = n === 1 ? '1 public game open' : `${n} public games open`; }
}, 10000);

document.getElementById('find').onsubmit = (e) => e.preventDefault();
