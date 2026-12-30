// Added by the build to every game page and phone controller, after switch.js: accounts, cloud saves, scores, friends and
// play counts. It extends window.CouchCoop, which couchkit and the games use when it is there:
//
//   home                       true: the menu shows links back to the site
//   signedIn(), name()         is someone signed in on this device, and their player name ('' if not known yet)
//   cloud                      userId(), loadSave(game, slot), storeSave(game, slot, data, rev): used by couchkit/saves.js
//   submitScore(board, n)      saves a signed-in player's score. The boards are listed in games.json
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
      const best = await rpc('submit_score', { p_game: game, p_board: board, p_score: Math.floor(score) });
      if (best === Math.floor(score) && page === 'main') toast(`Saved to the leaderboard: ${best}.`);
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

  window.CouchCoop = Object.assign(window.CouchCoop || {}, {
    home: true, signedIn, name: () => { try { return JSON.parse(get('couchcoop.me') || '{}').name || ''; } catch (e) { return ''; } },
    cloud: url ? {
      userId: async () => (await player())?.id || null,
      loadSave: (g, slot) => rpc('save_load', { p_game: g, p_slot: slot }),
      storeSave: (g, slot, data, rev) => rpc('save_store', { p_game: g, p_slot: slot, p_data: data, p_rev: rev }),
    } : null,
    submitScore, presence, invite,
  });

  // ------------------------------------------------------------------ play counts
  // One is added to the game's number for the day once someone has stayed 20 seconds, and only if they said yes to it on
  // the site. Nothing about the visitor is sent.
  if (page !== 'main' || !url || get('couchcoop.consent') !== 'yes') return;
  let left = 20;
  const t = setInterval(() => {
    if (document.hidden || --left) return;
    clearInterval(t);
    const kind = new URLSearchParams(location.search).has('join') ? 'join' : 'open';
    fetch(url + '/rest/v1/rpc/couchcoop_count_play', { method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_game: game, p_kind: kind }) }).catch(() => {});
  }, 1000);
})();
