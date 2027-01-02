// Added by the build to every game page and phone controller, after switch.js: accounts, cloud saves, scores, friends and
// play counts. It extends window.CouchCoop, which couchkit and the games use when it is there:
//
//   home                       true: the menu shows links back to the site
//   signedIn(), name()         is someone signed in on this device, and their player name ('' if not known yet)
//   cloud                      userId(), loadSave(game, slot), storeSave(game, slot, data, rev): used by couchkit/saves.js
//   submitScore(board, n)      saves a signed-in player's score. The boards are listed in games.json
//   count(kind)                adds one to the day's number of 'room', 'seat' (a player joined), 'round' or 'move', if this visitor
//                              said yes to counting
//   report({ kind, text, about })   sends a player's bug report (couchkit/report.js has the form). Throws a message fit to show
//   presence({ code, open, pub } | null)   what friends see. invite({ code }) shares the link and lets friends join
(() => {
  const url = '__SUPABASE_URL__', key = '__SUPABASE_PUBLISHABLE_KEY__', { game, page } = document.currentScript.dataset;
  const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const signedIn = () => !!url && !!get('couchcoop-auth');
  const site = import('/js/session.js').catch(() => null);          // small; the Supabase client itself loads only when signed in
  const rpc = async (name, args) => { const s = await site; if (!s) throw new Error('offline'); return s.rpc(name, args); };
  let me;   // the player, once asked for: { id, name } or null
  const player = () => (me ||= signedIn() ? site.then((s) => s.player()).catch((e) => { me = null; throw e; }) : Promise.resolve(null));

  function toast(text) {
    const d = document.createElement('div');
    d.textContent = text; d.setAttribute('role', 'status');
    d.style.cssText = 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:99999;max-width:90vw;background:#0f3b36;color:#fff3dc;font:600 16px system-ui,sans-serif;padding:10px 18px;border-radius:12px;pointer-events:none';
    document.body.append(d); setTimeout(() => d.remove(), 5000);
  }
  async function submitScore(board, score) {
    if (!signedIn() || !(score > 0)) return;
    try {
      const n = Math.floor(score), number = await rpc('score_number');       // fetched each time: it must be the player's of now
      if (!number) return;                                                   // no player name yet
      const best = await rpc('submit_score', { p_game: game, p_board: board, p_score: n, p_check: number * n });
      if (best === n && page === 'main') toast(`Saved to the leaderboard: ${best}.`);
    } catch (e) { console.warn('score not saved:', e.message); }
  }

  // ------------------------------------------------------------------ what friends see
  let now = { code: '', state: 'playing' }, invited = '', sent = '', sentAt = 0;
  async function tell() {
    if (!signedIn() || document.hidden) return;
    const sig = now.code + now.state; if (sig === sent && Date.now() - sentAt < 45000) return;
    sent = sig; sentAt = Date.now();
    try { if (await player()) await rpc('set_presence', { p_game: game, p_code: now.code, p_state: now.state }); } catch (e) { /* offline, or no player name yet */ }
  }
  setTimeout(() => { tell(); setInterval(tell, 5000); }, 8000);
  function presence(p) {
    const state = !p || !p.open ? 'playing' : p.pub ? 'lobby' : invited === p.code ? 'invite' : 'playing';
    now = { code: state === 'playing' ? '' : p.code, state, at: p };
  }
  async function invite({ code }) {
    const link = `${location.origin}/j/${code}`, text = `Join my game with the code ${code}`;
    invited = code; if (now.at) presence(now.at); tell();
    const seen = signedIn() ? ' Your friends can also join from their Friends page.' : '';
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ title: 'Couch Coop', text, url: link }); return; }
      await navigator.clipboard.writeText(link); toast('Link copied. Send it to your friends.' + seen);
    } catch (e) { if (e.name !== 'AbortError') toast(`Send your friends this link: ${link}` + seen); }
  }

  window.CouchCoop = Object.assign(window.CouchCoop || {}, {   // (switch.js's `party` stays a live value: Object.assign keeps the object)
    home: true, signedIn, name: () => { try { return JSON.parse(get('couchcoop.me') || '{}').name || ''; } catch (e) { return ''; } },
    cloud: url ? {
      userId: async () => (await player())?.id || null,
      loadSave: (g, slot) => rpc('save_load', { p_game: g, p_slot: slot }),
      storeSave: (g, slot, data, rev) => rpc('save_store', { p_game: g, p_slot: slot, p_data: data, p_rev: rev }),
    } : null,
    submitScore, presence, invite, count,
    report: url && '__BUGS__' ? async (r) => (await import('/js/report.js').catch(() => { throw new Error('That did not send. Try again in a moment.'); })).sendReport({ ...r, game, page, errors: recent }) : null,
  });

  // ------------------------------------------------------------------ counts and error reports
  // Only for people who said yes to it on the site (js/site.js). Totals for each day, with nothing about the visitor.
  const stats = window.CCStats;
  function tellSite(fn, args) {
    if (!url || !stats?.choice()[fn === 'report_error' ? 'errors' : 'plays']) return;
    fetch(url + '/rest/v1/rpc/couchcoop_' + fn, { method: 'POST', keepalive: true, headers: { apikey: key, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_game: game, ...args }) }).catch(() => {});
  }
  function count(kind) { tellSite('count_play', { p_kind: kind }); if (kind === 'round') stats?.round(); }
  const told = new Set(), recent = [];   // recent: kept in this page only, and sent only with a report the player sends
  /** The error's text and the file and line it came from. Quoted text and long numbers are left out: they could be something typed. */
  function report(text, at) {
    const what = `${page}: ${text}`.replace(/(["'`]).*?\1/g, '…').replace(/https?:\/\/\S*\/([\w.-]+)\S*?(:\d+)/g, '$1$2').replace(/https?:\S+/g, '…').replace(/\d{5,}/g, '…').slice(0, 220) + (at ? ` (${at})` : '');
    if (!recent.includes(what)) { recent.push(what); if (recent.length > 5) recent.shift(); }
    if (told.size >= 10 || told.has(what)) return;
    told.add(what); tellSite('report_error', { p_what: what });
  }
  addEventListener('error', (e) => { if (e.message) report(e.message, `${String(e.filename || '').split(/[?#]/)[0].split('/').pop()}:${e.lineno || 0}`); });
  addEventListener('unhandledrejection', (e) => { const r = e.reason; report(String(r?.message || r), /([\w.-]+\.\w+:\d+)/.exec(r?.stack || '')?.[1] || ''); });
  // the statistics (stats.js) also want to know how the game is played: its room, and what the group does next
  const CC = window.CouchCoop, around = (name, fn) => { const was = CC[name]; if (was) CC[name] = (...a) => { try { fn(...a); } catch (e) { /* never the game's problem */ } return was(...a); }; };
  if (stats) {
    around('host', (r) => stats.room(r)); if (page === 'main') around('player', () => stats.guest());
    around('move', (id) => stats.add('next', id === 'vote' || id === 'party' ? id : 'picked')); around('invite', () => stats.add('next', 'invited friends'));
    let gone = 0; around('lost', () => { if (Date.now() - gone > 60000) stats.add('trouble', 'main screen gone'); gone = Date.now(); });
  }
  if (page !== 'main') return;
  if (window.CouchCoop.arrival) count('move');
  let left = 20;   // someone who stays 20 seconds is playing
  const t = setInterval(() => { if (document.hidden || --left) return; clearInterval(t); count(new URLSearchParams(location.search).has('join') ? 'join' : 'open'); }, 1000);
})();
