// Sends a player's bug report. Always as a visitor, also when someone is signed in: a report never says who sent it.
import { BUILT, SUPABASE_KEY, SUPABASE_URL } from '/data.js';
export const canReport = !!SUPABASE_URL && '__BUGS__';   // "bugReports" in site.json
/** page: 'main', 'phone' or 'site'. Throws an Error with a message fit to show. */
export async function sendReport({ game, page, kind, text = '', about = '', errors = [] }) {
  const details = [about, navigator.userAgent, `screen ${innerWidth} x ${innerHeight}, ${devicePixelRatio}x`, `site ${BUILT}`, ...errors.map((e) => `error: ${e}`)].filter(Boolean).join('\n').slice(0, 2000);
  const post = (p_game, p_details) => fetch(`${SUPABASE_URL}/rest/v1/rpc/couchcoop_send_report`, { method: 'POST', headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(12000), body: JSON.stringify({ p_game, p_page: page, p_kind: kind, p_text: text.slice(0, 1000), p_details }) }).catch(() => null);
  const why = async (r) => (r && !r.ok ? r.json().catch(() => ({})) : {});
  let r = await post(game, details), body = await why(r);
  // a new game is unknown to the database until setup.sql has been run again: its reports go under "platform", with the game's name first
  if (body.message === 'That report cannot be sent.') { r = await post('platform', `game: ${game}\n${details}`.slice(0, 2000)); body = await why(r); }
  if (r?.ok) return;
  throw new Error(body.code === 'P0001' ? body.message : 'That did not send. Try again in a moment.');
}
