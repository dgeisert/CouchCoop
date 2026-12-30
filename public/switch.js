// Added by the build to every game page and phone controller, before the game's own scripts. It lets a group move to
// another game without scanning again: the main screen, its phones and its online players all open the new game with the
// same room code. A game uses it through window.CouchCoop, which only exists on this site (see "Moving between games"
// in the README):
//
//   games                                  the other games: [{ id, title, couch, online, solo }]
//   pick({ mode, onPick(id) })             shows the picker; mode is 'couch', 'online' or 'solo'
//   move(id, { mode, code, name, public, send })   main screen: tells everyone, then opens the game here (public: listed there too)
//   follow(id, { code, name })             phone or online player: go where the main screen went
//   lost({ code, name }), found()          the main screen went away / is back: look for it in the other games
//   arrival                                { code, name } when this page was opened by a move, else null
//   waiting(), arrived()                   true while the new game's main screen may still be loading; stop waiting
//
// A main screen opened by a move has ?host=couch|online|solo in its address, ?room=CODE, and ?public=1 for a listed game.
(() => {
  const { game, page } = document.currentScript.dataset;           // page: 'main' or 'phone'
  const ALL = '__GAMES__', RELAY = '__RELAY__';
  const params = new URLSearchParams(location.search), games = ALL.filter((g) => g.id !== game);
  const cleanCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 8);
  const titleOf = (id) => ALL.find((g) => g.id === id).title;

  // ------------------------------------------------------------------ arriving from another game
  // The name travels in this tab's sessionStorage, not in the address, so a copied link never carries it.
  let arrival = null, waitUntil = 0;
  try {
    const m = JSON.parse(sessionStorage.getItem('couchcoop.move'));
    sessionStorage.removeItem('couchcoop.move');
    if (m && m.to === game && Date.now() - m.at < 120000) { arrival = { code: cleanCode(m.code), name: String(m.name || '').slice(0, 16) }; waitUntil = Date.now() + 90000; }
  } catch (e) { /* private mode: the code is still in the address */ }

  // ------------------------------------------------------------------ going to another game
  let moving = false;
  const canMove = (id) => !moving && games.some((g) => g.id === id);
  function open(id, file, query, o) {
    moving = true; found(); cover('Opening ' + titleOf(id) + '…');
    try { sessionStorage.setItem('couchcoop.move', JSON.stringify({ to: id, code: o.code, name: o.name, at: Date.now() })); } catch (e) { /* */ }
    if (params.get('relay')) query.relay = params.get('relay');
    const go = () => location.replace(new URL(`../${id}/${file}?` + new URLSearchParams(query), location.href));
    if (page === 'main' && o.send) setTimeout(go, 600); else go();   // let the message out before this page closes
  }
  function move(id, o) {
    const g = games.find((x) => x.id === id);
    if (!canMove(id) || !g[o.mode]) return false;
    if (o.mode !== 'solo') { o.send({ k: 'mv', g: id }); setTimeout(() => o.send({ k: 'mv', g: id }), 250); }
    open(id, 'index.html', o.mode === 'solo' ? { host: 'solo' } : { room: o.code, host: o.mode, ...(o.public && { public: 1 }) }, o);
    return true;
  }
  function follow(id, o) {
    if (!canMove(id)) return false;
    const code = cleanCode(o.code);
    open(id, page === 'phone' ? 'controller.html' : 'index.html', page === 'phone' ? { room: code } : { join: code }, { ...o, code });
    return true;
  }

  // A phone that was asleep misses the message. When its main screen is gone, look for the same code in the other games.
  let search = null;
  function lost(o) {
    if (search || moving) return;
    const code = cleanCode(o.code).toLowerCase(), until = Date.now() + 180000;
    if (code.length < 4) return;
    const base = params.get('relay') ? (params.get('relay') === 'here' ? location.origin : params.get('relay').replace(/\/+$/, '')) : RELAY;
    search = setInterval(async () => {
      if (Date.now() > until) return found();
      const mine = search;
      try {
        const { rooms } = await (await fetch(base + '/api/find?code=' + code, { cache: 'no-store' })).json();
        const g = search === mine && games.find((x) => rooms.some((r) => r.room === x.prefix + code && (r.where === 'Online') === (page === 'main')));
        if (g) follow(g.id, o);
      } catch (e) { /* offline: try again */ }
    }, 5000);
  }
  function found() { clearInterval(search); search = null; }

  // ------------------------------------------------------------------ the picker
  const css = `
    @font-face { font-family: CCDisplay; src: url(/fonts/fredoka.ttf); font-display: swap; }
    #cc-pick { position: fixed; inset: 0; z-index: 2147483000; box-sizing: border-box; overflow: auto; -webkit-overflow-scrolling: touch; background: #0f3b36; color: #fff3dc; font: 600 18px/1.35 CCDisplay, system-ui, sans-serif; text-align: center; letter-spacing: normal; text-transform: none; text-shadow: none;
      padding: max(16px, env(safe-area-inset-top)) max(16px, env(safe-area-inset-right)) max(16px, env(safe-area-inset-bottom)) max(16px, env(safe-area-inset-left)); display: flex; flex-direction: column; touch-action: pan-y; user-select: none; -webkit-user-select: none; }
    #cc-pick * { box-sizing: border-box; }
    #cc-pick .in { margin: auto; width: min(960px, 100%); }
    #cc-pick h2 { font: 600 clamp(24px, 4vw, 40px)/1.1 CCDisplay, system-ui, sans-serif; color: inherit; margin: 0 0 4px; }
    #cc-pick p { margin: 0 0 16px; color: #b9d3c6; font: inherit; font-size: 16px; }
    #cc-pick .gs { display: flex; flex-wrap: wrap; justify-content: center; gap: 14px; }
    #cc-pick button { font: inherit; color: #0a2a27; background: #ffb631; border: 0; border-radius: 14px; cursor: pointer; margin: 0; box-shadow: none; touch-action: manipulation; }
    #cc-pick .g { flex: 1 1 150px; max-width: 280px; padding: 8px 8px 12px; background: #fff3dc; display: block; width: auto; height: auto; }
    #cc-pick .g:hover:not(:disabled) { background: #ffd98a; } #cc-pick .g:disabled { opacity: .5; cursor: default; }
    #cc-pick .g img { display: block; width: 100%; height: clamp(84px, 24vh, 200px); object-fit: cover; object-position: top; border-radius: 9px; margin-bottom: 8px; }
    #cc-pick .g small { display: block; font-size: 15px; font-weight: 400; }
    #cc-pick .no { margin-top: 18px; padding: 12px 26px; background: #245a52; color: #fff3dc; }
    #cc-pick :focus-visible { outline: 4px solid #ff7a4d; outline-offset: 3px; }`;
  let box = null, closePick = null;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  function sheet() {
    if (box) box.remove();
    if (!document.getElementById('cc-pick-css')) { const s = el('style'); s.id = 'cc-pick-css'; s.textContent = css; document.head.append(s); }
    box = el('div'); box.id = 'cc-pick'; const inner = el('div', 'in'); box.append(inner);
    // the game underneath listens on the document for clicks, touches and drags: keep these to ourselves
    for (const t of ['click', 'pointerdown', 'pointerup', 'pointerover', 'touchstart', 'touchmove', 'touchend']) box.addEventListener(t, (e) => e.stopPropagation());
    document.body.append(box);
    return inner;
  }
  function cover(text) { closePick = null; const s = sheet(); s.append(el('h2', '', text)); s.setAttribute('role', 'status'); }
  function pick({ mode, onPick }) {
    if (moving) return;
    const from = document.activeElement, inner = sheet();
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Play something different');
    inner.append(el('h2', '', 'Play something different'), el('p', '', mode === 'solo' ? 'Pick your next game.' : 'Everyone moves to the new game together. No new code needed.'));
    const list = el('div', 'gs'); inner.append(list);
    for (const g of games) {
      const b = el('button', 'g'), img = el('img'); b.type = 'button'; img.src = `/covers/${g.id}.jpg`; img.alt = '';
      b.append(img, el('span', '', g.title)); b.disabled = !g[mode];
      if (b.disabled) b.append(el('small', '', mode === 'online' ? 'Couch only, not online' : 'Not available here'));
      b.onclick = () => { closePick(); onPick(g.id); };
      list.append(b);
    }
    const no = el('button', 'no', 'Back'); no.type = 'button'; no.onclick = () => closePick(); inner.append(no);
    closePick = () => { closePick = null; if (box) box.remove(); box = null; if (from && from.isConnected && from.focus) from.focus({ preventScroll: true }); };
    (list.querySelector('button:not(:disabled)') || no).focus({ preventScroll: true });
  }
  // keys go to the picker, not to the game behind it
  for (const t of ['keydown', 'keyup']) addEventListener(t, (e) => {
    if (!box) return;
    e.stopImmediatePropagation();
    if (t === 'keyup' || !closePick) return;
    if (e.code === 'Escape') { e.preventDefault(); closePick(); }
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.code];
    if (step) { e.preventDefault(); const bs = [...box.querySelectorAll('button:not(:disabled)')]; bs[(bs.indexOf(document.activeElement) + step + bs.length) % bs.length].focus(); }
  }, true);

  window.CouchCoop = { games, pick, move, follow, lost, found, arrival, waiting: () => Date.now() < waitUntil, arrived: () => { waitUntil = 0; }, closePick: () => closePick && closePick() };
})();
