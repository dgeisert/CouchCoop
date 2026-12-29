// Added by the build to each game's main page: counts a play once someone has stayed for 20 seconds.
// It sends only the game's id and whether they opened it or joined a friend. Off until the Supabase values are set.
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
})();
