import { db, rpc } from './session.js';
const $ = (id) => document.getElementById(id), say = (t) => { $('say').textContent = t; };
const here = location.origin + '/account/';
let recovering = false;

function show(id) { for (const x of ['signin', 'newpass', 'me']) $(x).hidden = x !== id; }
async function render(session) {
  if (recovering) return show('newpass');
  if (!session) return show('signin');
  show('me'); $('who').textContent = session.user.email;
  try { const n = await rpc('my_name'); $('name').value = n || ''; if (!n) say('Pick a name to appear on the leaderboards.'); } catch (e) { say(e.message); }
}
/** Run one action with its form disabled, and show what went wrong. */
async function run(form, fn) {
  const buttons = form.querySelectorAll('button'); say('');
  for (const b of buttons) b.disabled = true;
  try { await fn(); } catch (e) { say(e.message); } finally { for (const b of buttons) b.disabled = false; }
}
const check = ({ data, error }) => { if (error) throw new Error(error.message); return data; };

if (!db) say('Accounts are not switched on yet.');
else {
  // no awaiting other Supabase calls inside this callback: it holds the client's lock
  db.auth.onAuthStateChange((event, session) => { if (event === 'PASSWORD_RECOVERY') recovering = true; if (event !== 'TOKEN_REFRESHED' && event !== 'USER_UPDATED') setTimeout(() => render(session)); });
  $('signin').onsubmit = (e) => {
    e.preventDefault();
    const email = $('email').value.trim(), password = $('password').value, up = e.submitter && e.submitter.value === 'up';
    run(e.target, async () => {
      if (!up) { check(await db.auth.signInWithPassword({ email, password })); return; }
      const d = check(await db.auth.signUp({ email, password, options: { emailRedirectTo: here } }));
      if (!d.session) say('Check your email and open the link to finish. Already have an account? Sign in instead.');
    });
  };
  $('forgot').onclick = () => { if (!$('email').reportValidity()) return; run($('signin'), async () => { check(await db.auth.resetPasswordForEmail($('email').value.trim(), { redirectTo: here })); say('If that address has an account, we have sent it a link to set a new password.'); }); };
  $('newpass').onsubmit = (e) => { e.preventDefault(); run(e.target, async () => { check(await db.auth.updateUser({ password: $('password2').value })); recovering = false; await render((await db.auth.getSession()).data.session); say('Your password is changed, here and on Jamference.'); }); };
  $('nameForm').onsubmit = (e) => { e.preventDefault(); run(e.target, async () => { $('name').value = await rpc('set_name', { p_name: $('name').value }); say('Saved. Your best scores will show under this name.'); }); };
  $('out').onclick = () => run($('me'), async () => { check(await db.auth.signOut({ scope: 'local' })); say('Signed out.'); });
  $('leave').onclick = () => { if (confirm('Remove your name and all your Couch Coop scores? This cannot be undone. Your account itself stays.')) run($('me'), async () => { await rpc('leave'); $('name').value = ''; say('Your name and scores are removed.'); }); };
}
