// Added by the build to each game's main page. Counts a play once someone has stayed for 20 seconds, and saves a
// signed-in player's score to the leaderboards. Off until the Supabase values are set.
//
// A game can save a score itself:  window.CouchCoop?.submitScore('<board>', <whole number>)
// The boards are listed in supabase/accounts.sql. Games that don't call it are read by the adapters below.
(() => {
  const url = '__SUPABASE_URL__', key = '__SUPABASE_PUBLISHABLE_KEY__', game = document.currentScript.dataset.game;
  if (!url) return;
  const kind = new URLSearchParams(location.search).has('join') ? 'join' : 'open';
  let left = 20;
  const t = setInterval(() => {
    if (document.hidden || --left) return;
    clearInterval(t);
    fetch(url + '/rest/v1/rpc/couchcoop_count_play', { method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_game: game, p_kind: kind }) }).catch(() => {});
  }, 1000);

  function toast(text) {
    const d = document.createElement('div');
    d.textContent = text; d.setAttribute('role', 'status');
    d.style.cssText = 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:99999;background:#0f3b36;color:#fff3dc;font:600 16px system-ui,sans-serif;padding:10px 18px;border-radius:12px;pointer-events:none';
    document.body.append(d); setTimeout(() => d.remove(), 5000);
  }
  async function submitScore(board, score) {
    try {
      if (!(score > 0) || !localStorage.getItem('couchcoop-auth')) return; // not signed in
      const { rpc } = await import('/account/session.js');
      const best = await rpc('submit_score', { p_game: game, p_board: board, p_score: Math.floor(score) });
      toast(best == null ? 'Pick a name at couchcoop.io/account to save your scores.' : best > score ? `Leaderboard: your best is still ${best}.` : `Saved to the leaderboard: ${best}.`);
    } catch (e) { console.warn('score not saved:', e.message); }
  }
  window.CouchCoop = Object.assign(window.CouchCoop || {}, { submitScore });

  // Each adapter returns the finished round's result object (a new object each round) and how to score it.
  const adapters = {
    snowball() {
      const G = window.__sb; if (!G || G.app.mode === 'couch' || !['host', 'client'].includes(G.app.role)) return null;
      const res = G.app.role === 'client' ? G.client && G.client.V && G.client.V.res : G.sim && G.sim.res;
      if (!res || res.md !== 'battle') return null;
      const me = String(G.app.role === 'client' ? G.client.myId : 'host'), p = res.people.find((q) => String(q.id) === me);
      const mins = G.app.role === 'client' ? G.client.V.mins : G.sim.minutes;
      return p && { id: G.app.role === 'client' ? G.client.V.seed : res, board: 'battle-' + mins, score: p.hits + p.kos * 2 };
    },
    meowy() {
      const G = window.__mc, res = G && G.app.role === 'host' && G.sim && G.sim.res; if (!res || !res.win) return null;
      const stars = JSON.parse(localStorage.getItem('mc.progress') || '{}').stars || [];
      return { id: res, board: 'stars', score: stars.reduce((a, s) => a + Math.min(3, s || 0), 0) };
    },
  };
  const read = adapters[game]; let done = null;
  if (read) setInterval(() => { let r = null; try { r = read(); } catch (e) { /* the game changed: no score */ } if (r && r.id !== done) { done = r.id; submitScore(r.board, r.score); } }, 1000);
})();
