// The one Supabase client for the site. Games on the site share its sign-in, because they share the origin.
import { createClient } from '/vendor/supabase.js';
import { SUPABASE_URL, SUPABASE_KEY } from '/data.js';

export const db = SUPABASE_URL ? createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { storageKey: 'couchcoop-auth' } }) : null;
/** Call a database function; throws an Error with a message fit to show. */
export async function rpc(name, args) {
  const { data, error } = await db.rpc('couchcoop_' + name, args);
  if (error && error.code === 'PGRST202') throw new Error('Leaderboards are not switched on yet.'); // accounts.sql has not been run
  if (error) throw new Error(error.code === 'P0001' ? error.message : 'That did not work. Try again in a moment.');
  return data;
}
