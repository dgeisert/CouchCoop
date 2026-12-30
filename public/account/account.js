import { account, db as client, on, rpc } from '/js/session.js';
import { local } from '/couchkit/util.js';
const $ = (id) => document.getElementById(id), say = (t) => { $('say').textContent = t; };
const here = location.origin + '/account/';
let recovering = false, db = null;

function show(id) { for (const x of ['signin', 'newpass', 'me']) $(x).hidden = x !== id; }
async function render(session) {
  if (recovering) return show('newpass');
  if (!session) { local.drop('couchcoop.me'); return show('signin'); }
  show('me'); $('who').textContent = session.user.email;
  try {
    const me = await account(true); if (!me) return;
    $('name').value = me.name; $('agree2box').hidden = !!me.name; $('more').hidden = !me.name; $('visible').checked = me.visible; $('asks').checked = me.asks;
    if (!me.name) { $('agree2').checked = !!session.user.user_metadata?.couchcoop_agreed; say('Pick a player name to finish. Your saves, scores and friends need one.'); }
  } catch (e) { say(e.message); }
}
/** Run one action with its buttons disabled, and show what went wrong. */
async function run(form, fn) {
  const buttons = form.querySelectorAll('button'); say('');
  for (const b of buttons) b.disabled = true;
  try { await fn(); } catch (e) { say(e.message); } finally { for (const b of buttons) b.disabled = false; }
}
const check = ({ data, error }) => { if (error) throw new Error(error.message); return data; };

if (!on) say('Accounts are not switched on yet.');
else {
  db = await client();
  // no awaiting other Supabase calls inside this callback: it holds the client's lock
  db.auth.onAuthStateChange((event, session) => { if (event === 'PASSWORD_RECOVERY') recovering = true; if (event !== 'TOKEN_REFRESHED' && event !== 'USER_UPDATED') setTimeout(() => render(session)); });
  $('signin').onsubmit = (e) => {
    e.preventDefault();
    const email = $('email').value.trim(), password = $('password').value, how = password ? (e.submitter && e.submitter.value) || 'in' : 'link', up = how === 'up';
    if (e.submitter && e.submitter.value !== 'link' && !password) { say('Enter a password, or ask for a sign-in link.'); $('password').focus(); return; }
    run(e.target, async () => {
      if ((e.submitter ? e.submitter.value : how) === 'link') {
        const { error } = await db.auth.signInWithOtp({ email, options: { emailRedirectTo: here, shouldCreateUser: $('agree').checked, data: { couchcoop_agreed: $('agree').checked } } });
        if (error && !/signups? not allowed|not found/i.test(error.message)) throw new Error(/rate|seconds/i.test(error.message) ? 'We just sent a link. Wait a minute before asking for another.' : error.message);
        say($('agree').checked ? 'Check your email and open the link on this device.' : 'If that address has an account, we have sent it a link. To make a new account, tick the box above first.');
        return;
      }
      if (!up) { check(await db.auth.signInWithPassword({ email, password })); return; }
      if (!$('agree').checked) { $('agree').focus(); throw new Error('To create an account, confirm that you are 13 or older and accept the Terms.'); }
      if (password.length < 8) throw new Error('Use a password of 8 characters or more.');
      const d = check(await db.auth.signUp({ email, password, options: { emailRedirectTo: here, data: { couchcoop_agreed: true } } }));
      if (!d.session) say('Check your email and open the link to finish. Already have an account? Sign in instead.');
    });
  };
  $('forgot').onclick = () => { if (!$('email').reportValidity()) return; run($('signin'), async () => { check(await db.auth.resetPasswordForEmail($('email').value.trim(), { redirectTo: here })); say('If that address has an account, we have sent it a link to set a new password.'); }); };
  $('newpass').onsubmit = (e) => { e.preventDefault(); run(e.target, async () => { check(await db.auth.updateUser({ password: $('password2').value })); recovering = false; await render((await db.auth.getSession()).data.session); say('Your password is changed, here and on Jamference.'); }); };
  const again = async () => render((await db.auth.getSession()).data.session);
  $('nameForm').onsubmit = (e) => { e.preventDefault(); run(e.target, async () => { const n = await rpc('set_name', { p_name: $('name').value, p_agreed: $('agree2').checked }); await again(); say(`Saved. You are ${n}.`); }); };
  $('visible').onchange = () => run($('more'), async () => { await rpc('set_visible', { p_visible: $('visible').checked }); say('Saved.'); });
  $('asks').onchange = () => run($('more'), async () => { await rpc('set_asks', { p_asks: $('asks').checked }); say('Saved.'); });
  $('export').onclick = () => run($('more'), async () => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(await rpc('export'), null, 2)], { type: 'application/json' }));
    a.download = 'couchcoop-data.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  $('leave').onclick = () => { if (confirm('Delete your player name, saves, scores and friends from Couch Coop? This cannot be undone.')) run($('more'), async () => {
    const id = (await account())?.id; await rpc('leave');
    try { for (const k of Object.keys(localStorage)) if (k.startsWith('couchcoop.save.') && k.endsWith('.' + id)) localStorage.removeItem(k); } catch (e) { /* */ }
    await again(); say('Your Couch Coop data is deleted.');
  }); };
  $('out').onclick = () => run($('me'), async () => { check(await db.auth.signOut({ scope: 'local' })); say('Signed out.'); });
}
