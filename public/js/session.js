// The one Supabase client for the site. Games on the site share its sign-in, because they share the address. The client is
// loaded only when it is needed: when someone is signed in, or on the account page.
import { SUPABASE_URL, SUPABASE_KEY } from '/data.js';
import { local } from '/couchkit/util.js';

export const on = !!SUPABASE_URL;
let client = null;
export const db = () => (client ||= import('/vendor/supabase.js').then(({ createClient }) => createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { storageKey: 'couchcoop-auth' } })));
export const maybeSignedIn = () => on && !!local.get('couchcoop-auth', null);

/** Call a database function; throws an Error with a message fit to show. */
export async function rpc(name, args = {}) {
  if (!on) throw new Error('Accounts are not switched on yet.');
  let status, body;
  if (maybeSignedIn()) {
    const { data, error } = await (await db()).rpc('couchcoop_' + name, args);
    if (!error) return data;
    body = error;
  } else {        // a visitor: no need for the client
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/couchcoop_${name}`, { method: 'POST', headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(args) }).catch(() => null);
    if (r && r.ok) return r.status === 204 ? null : r.json();
    status = r && r.status; body = r ? await r.json().catch(() => ({})) : {};
  }
  if (body.code === 'PGRST202') throw new Error('This part of the site is not switched on yet.');   // supabase/setup.sql has not been run
  throw new Error(body.code === 'P0001' ? body.message : 'That did not work. Try again in a moment.');
}

let mine = null;
/** The signed-in player, { id, name, visible, asks, email }. name is '' until they pick one. Null when signed out. */
export function account(fresh) {
  if (!mine || fresh) mine = (async () => {
    if (!maybeSignedIn()) return null;
    const { data } = await (await db()).auth.getSession(), user = data.session && data.session.user;
    if (!user) { local.drop('couchcoop.me'); return null; }
    const p = await rpc('me');
    local.set('couchcoop.me', { name: p ? p.name : '' });
    return { id: user.id, email: user.email, name: p ? p.name : '', visible: p ? p.visible : false, asks: !!(p && p.asks) };
  })();
  mine.catch(() => { mine = null; });
  return mine;
}
/** For games: the player if they have picked a name, else null. Saves and friends need one. */
export const player = async () => { const a = await account(); return a && a.name ? a : null; };
