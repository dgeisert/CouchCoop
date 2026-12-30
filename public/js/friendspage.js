import { el } from '/couchkit/util.js';
import { GAMES } from '/data.js';
import { account, on, rpc } from './session.js';
import { join } from './live.js';
const $ = (id) => document.getElementById(id), say = (t, ...more) => $('say').replaceChildren(t, ...more);
const b = (text, fn, cls = '.quiet') => el('button' + cls, { type: 'button', onclick: fn }, text);
const person = (name, note, ...buttons) => el('div.person', {}, el('div', {}, el('b', {}, name), note && el('small', {}, note)), el('div.buttons', {}, buttons));
async function act(fn, done) { try { const r = await fn(); say(typeof done === 'function' ? done(r) : done || ''); } catch (e) { say(e.message); } await load(); }
function section(id, kids) { $(id).hidden = !kids.length && id !== 'list'; $(id).querySelector('.people').replaceChildren(...(kids.length ? kids : [el('p.facts', {}, 'Nobody yet. Add a friend by their player name.')])); }
let last = '';
async function load() {
  let d; try { d = await rpc('friend_list'); } catch (e) { say(e.message); return; }
  const sig = JSON.stringify(d); if (sig === last) return; last = sig;
  section('asked', d.asked_me.map((n) => person(n, '', b('Accept', () => act(() => rpc('friend_answer', { p_name: n, p_yes: true }), `You and ${n} are friends.`), ''), b('Decline', () => act(() => rpc('friend_answer', { p_name: n, p_yes: false }))), b('Block', () => block(n)))));
  section('list', d.friends.map((f) => { const g = GAMES.find((x) => x.id === f.game), note = !g ? '' : f.state === 'playing' ? `Playing ${g.title}` : f.state === 'invite' ? `Invites you to ${g.title}` : `In a lobby of ${g.title}`;
    return person(f.name, note, g && f.code && b('Join', () => join(g, f.code), ''), b('Remove', () => { if (confirm(`Remove ${f.name} from your friends?`)) act(() => rpc('friend_remove', { p_name: f.name })); }), b('Block', () => block(f.name))); }));
  section('sent', d.asked.map((n) => person(n, '', b('Take back', () => act(() => rpc('friend_remove', { p_name: n }))))));
  section('blocked', d.blocked.map((n) => person(n, '', b('Unblock', () => act(() => rpc('block', { p_name: n, p_blocked: false }))))));
}
const block = (n) => { if (confirm(`Block ${n}? They will not be able to send you requests or see what you play. They are not told.`)) act(() => rpc('block', { p_name: n, p_blocked: true }), `${n} is blocked.`); };
$('add').onsubmit = (e) => { e.preventDefault(); const n = $('who').value.trim(); act(() => rpc('friend_ask', { p_name: n }), (r) => { $('who').value = ''; return r === 'friends' ? `You and ${n} are friends.` : `If ${n} plays here and takes friend requests, they will see yours. If they have them switched off, ask them to send you one too.`; }); };
try {
  if (!on) throw new Error('Accounts are not switched on yet.');
  const me = await account();
  if (!me) say(el('a', { href: '/account/' }, 'Sign in'), ' to add friends and see what they are playing.');
  else if (!me.name) say(el('a', { href: '/account/' }, 'Pick a player name'), ' first. Friends find you by it.');
  else { say(`Your player name is ${me.name}. Friends can add you by it.`); $('in').hidden = false;
    const show = (on) => { $('asks').checked = on; $('asksoff').hidden = on; }; show(me.asks);
    $('asks').onchange = async () => { const on = $('asks').checked; try { await rpc('set_asks', { p_asks: on }); show(on); say(on ? 'Others can now send you requests.' : 'Requests are off.'); last = ''; await load(); } catch (e) { show(!on); say(e.message); } };
    await load(); setInterval(() => { if (!document.hidden) load(); }, 15000); }
} catch (e) { say(e.message); }
