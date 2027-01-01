// Added by the build to every game page and phone controller, before the game's own scripts. It lets a group move to
// another game without scanning again: the main screen, its phones and its online players all open the new game with the
// same room code. A game uses it through window.CouchCoop, which only exists on this site (see "Moving between games"
// in the README):
//
//   games                                  the other games: [{ id, title, couch, online, solo }]
//   pick({ mode, onPick(id) })             shows the picker; mode is 'couch', 'online' or 'solo'
//                                          (id is 'party' for a party night, 'vote' to let everyone vote: hand it to move() like any other)
//   party                                  { round, rounds } during a party night, else null: play something short
//   round(people, { send, go })            main screen, after a round: people is [{ n: name, s: score }]. go(id) is the game's own
//                                          way of moving on, which ends its room and calls move(). In a party night it
//                                          adds the points, shows the standings and goes on to the next game; returns true then
//   standings(message)                     online player: the points the host sent ({k:'pts'}); couchkit calls it
//   move(id, { mode, code, name, public, send })   main screen: tells everyone, then opens the game here (public: listed there too)
//   follow(id, { code, name })             phone or online player: go where the main screen went
//   lost({ code, name }), found()          the main screen went away / is back: look for it in the other games
//   arrival                                { code, name } when this page was opened by a move, else null
//   host(room), player(link)               couchkit's connections, for the vote: createRoom and PlayerLink call these themselves
//   ballot(message), voted(id, choice)     the vote's messages ({k:'bal'}): couchkit hands them over, a game never sees them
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

  // ------------------------------------------------------------------ party night
  // Short rounds of every game, one after the other, with one running score. The state stays in the main screen's tab.
  const LAPS = 2, POINTS = [5, 3, 2, 1];
  let party = null;
  try {
    const p = JSON.parse(sessionStorage.getItem('couchcoop.party'));
    if (p && p.list[p.i] === game && page === 'main' && params.get('host')) party = p; else sessionStorage.removeItem('couchcoop.party');
  } catch (e) { /* private mode: no party */ }
  const keepParty = (p) => { party = p; try { if (p) sessionStorage.setItem('couchcoop.party', JSON.stringify(p)); else sessionStorage.removeItem('couchcoop.party'); } catch (e) { /* */ } };
  /** The games of a party, starting with another one than this. */
  function partyList(mode) {
    const all = games.filter((g) => g[mode]).map((g) => g.id); if (ALL.find((g) => g.id === game)[mode]) all.push(game);
    return all.length < 2 ? null : Array.from({ length: LAPS }, () => all).flat();
  }
  function round(people, o) {
    if (!party || moving) return false;
    const rows = people.map((p) => ({ n: String(p.n).slice(0, 14), s: +p.s || 0 })), was = party;
    for (const r of rows) r.p = POINTS[Math.min(3, rows.filter((x) => x.s > r.s).length)];
    const pts = { ...was.pts }; for (const r of rows) pts[r.n] = (pts[r.n] || 0) + r.p;
    const next = was.i + 1 < was.list.length ? was.list[was.i + 1] : '';
    keepParty(next ? { ...was, i: was.i + 1, pts } : null);
    const m = { k: 'pts', l: Object.entries(pts).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([n, p]) => [n, p, rows.find((r) => r.n === n)?.p || 0]), next, r: was.i + 1, of: was.list.length };
    setTimeout(() => { if (moving || vote || (next && !party)) return; o.send?.(m); show(m, next ? () => o.go(next) : null); }, 6000);   // the game's own results come first
    return true;
  }
  /** The standings over the game. go: what the main screen does next. Without it there is only a way to close them. */
  function show(m, go) {
    const inner = sheet(), next = games.find((g) => g.id === m.next); box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Party night');
    const top = m.l[0], tie = m.l[1] && m.l[1][1] === top[1];
    inner.append(el('h2', '', m.next ? `Party night: round ${m.r} of ${m.of}` : tie ? 'Party night: it is a tie!' : `${top[0]} wins the party night!`));
    const ol = el('ol', 'pts'); inner.append(ol);
    for (const [n, p, plus] of m.l) { const li = el('li'); li.append(el('b', '', n), el('i', '', plus ? `+${plus}` : ''), el('span', '', `${p} points`)); ol.append(li); }
    const line = el('p'), bar = el('div', 'gs'), button = (t, fn) => { const b = el('button', 'no', t); b.type = 'button'; b.onclick = fn; bar.append(b); return b; }; inner.append(line, bar);
    let left = 15, timer = 0; const shut = () => { clearInterval(timer); closePick = null; if (box) box.remove(); box = null; };
    if (go) {
      const say = () => { line.textContent = `Next: ${next.title}, in ${left}`; }; say();
      timer = setInterval(() => { if (--left > 0) say(); else { shut(); go(); } }, 1000);
      button('Go now', () => { shut(); go(); }).focus({ preventScroll: true }); button('Stop the party', () => { keepParty(null); shut(); });
    } else { line.textContent = next ? `Next: ${next.title}` : 'Thanks for playing.'; button('Close', shut).focus({ preventScroll: true }); }
    closePick = go ? () => { keepParty(null); shut(); } : shut;
  }
  function standings(m) { if (!moving && Array.isArray(m.l) && m.l.length && m.l.every((x) => Array.isArray(x))) show({ ...m, l: m.l.slice(0, 12).map(([n, p, q]) => [String(n).slice(0, 14), +p || 0, +q || 0]), r: +m.r || 0, of: +m.of || 0 }, null); }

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
    if (id === 'vote') return startVote(o);
    if (vote && !vote.won) { room?.ending(false); return false; }            // a late press on a phone: the vote decides
    if (id === 'party') {
      const list = partyList(o.mode); if (!list || moving) return false;
      keepParty({ list, i: 0, pts: {} }); id = list[0];
    } else if (party && party.list[party.i] !== id) keepParty(null);      // someone chose a game by hand: the party is over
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
        let r = await fetch(base + '/api/find?code=' + code, { cache: 'no-store' }); if (r.status === 404) r = await fetch(base + '/api/rooms', { cache: 'no-store' });   // an older relay
        const { rooms } = await r.json();
        const g = search === mine && games.find((x) => rooms.some((r) => r.room === x.prefix + code && (r.where === 'Online') === (page === 'main')));
        if (g) follow(g.id, o);
      } catch (e) { /* offline: try again */ }
    }, 5000);
  }
  function found() { clearInterval(search); search = null; }

  // ------------------------------------------------------------------ voting for the next game
  // The main screen counts. It tells everyone how the vote stands, on every change and once a second, so a phone that joins late or
  // reconnects is in it too: { k:'bal', n: this vote, l: [ids], c: [votes], s: seconds left, v: voted, of: voters, w?: winner, tie? } or { k:'bal', n, end: 1 }.
  // A player answers { k:'bal', n, g: id }, where g is '' for "any of them", and repeats it, so a lost message does no harm.
  const VOTE_SECONDS = 30, LAST_CALL = 5;
  let room = null, link = null, vote = null, paper = null;            // vote: the main screen's count. paper: what this screen shows
  const voters = () => (room?.up ? room.players.length + (room.mode === 'online' ? 1 : 0) : 0);   // online the host plays too
  const canVote = () => (page === 'phone' ? !!link?.up && link.others.size > 1 : voters() > 1);
  function startVote(o) {
    room?.ending(false);                                              // nobody is leaving yet
    if (vote || moving || page !== 'main' || !room || o.mode === 'solo') return false;
    if (closePick) closePick();
    keepParty(null);                                                  // choosing by hand ends a party night, and so does this
    const l = [...games.filter((g) => g[o.mode]).map((g) => g.id), ...(partyList(o.mode) ? ['party'] : []), game];
    vote = { n: Math.floor(Math.random() * 1e9), l, o, by: new Map(), until: Date.now() + VOTE_SECONDS * 1000, won: null, timer: setInterval(tally, 1000) };
    tally();
    return true;
  }
  function voted(id, g, n) {
    if (!vote || vote.won || (n != null && n !== vote.n) || (g !== '' && !vote.l.includes(g)) || vote.by.get(id) === g) return;
    vote.by.set(id, g); tally();
  }
  function tally() {
    const V = vote; if (V.won) return;
    const here = new Set(room.players); for (const id of V.by.keys()) if (id !== 'here' && !here.has(id)) V.by.delete(id);   // they left
    const c = V.l.map((id) => [...V.by.values()].filter((g) => g === id).length), of = voters() + (room.mode !== 'online' && V.by.has('here') ? 1 : 0);
    if (of && V.by.size >= of) V.until = Math.min(V.until, Date.now() + LAST_CALL * 1000);   // everyone has: a moment to change your mind
    const s = Math.ceil((V.until - Date.now()) / 1000), m = { k: 'bal', n: V.n, l: V.l, c, s: Math.max(0, s), v: V.by.size, of };
    if (s <= 0) {
      const most = Math.max(...c), top = V.l.filter((id, i) => c[i] === most);
      V.won = !V.by.size ? game : top[Math.floor(Math.random() * top.length)]; clearInterval(V.timer);
      Object.assign(m, { w: V.won, tie: V.by.size && top.length > 1 ? 1 : 0 });
      setTimeout(() => { if (vote !== V) return; if (V.won === game) return endVote(); room.ending(); vote = null; if (!move(V.won, V.o)) { vote = V; endVote(); } }, 3000);
    }
    room.send(m); drawVote(m);
  }
  function endVote() { if (!vote) return; clearInterval(vote.timer); const m = { k: 'bal', n: vote.n, end: 1 }; vote = null; room.ending(false); room.send(m); setTimeout(() => room.send(m), 250); shutVote(); }
  function shutVote() { if (!paper) return; clearTimeout(paper.gone); paper = null; closePick = null; if (box) box.remove(); box = null; }
  /** A player's screen: the main screen says how the vote stands. */
  function ballot(m) {
    if (moving || vote) return;
    if (m.end) { if (paper && paper.n === m.n) shutVote(); return; }
    const all = Array.isArray(m.l) && Array.isArray(m.c) ? m.l.map((id, i) => [id, +m.c[i] || 0]).filter(([id]) => id === 'party' || ALL.some((g) => g.id === id)) : [];
    if (!all.length) return;
    drawVote({ n: +m.n || 0, l: all.map((x) => x[0]), c: all.map((x) => x[1]), s: +m.s || 0, v: +m.v || 0, of: +m.of || 0, w: all.some(([id]) => id === m.w) ? m.w : null, tie: !!m.tie });
    if (paper.mine != null && !m.w) link?.send({ k: 'bal', n: paper.n, g: paper.mine });
    clearTimeout(paper.gone); paper.gone = setTimeout(shutVote, 6000);     // the main screen went away
  }
  const nameOf = (id) => (id === 'party' ? 'Party night' : id === game ? `Stay with ${titleOf(id)}` : titleOf(id));
  function drawVote(m) {
    if (!paper || paper.n !== m.n || !box) {
      const inner = sheet(), P = paper = { n: m.n, mine: null, at: new Map(), gone: 0 };
      box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Vote for the next game');
      P.head = el('h2'); P.line = el('p'); const top = el('div', 'top'); top.append(P.head, P.line); inner.append(top);
      const list = el('div', 'gs'), wide = el('div', 'gs wide'); inner.append(list, wide);
      const cast = (g) => { P.mine = g; if (vote) voted('here', g); else link?.send({ k: 'bal', n: P.n, g }); mark(); };
      const mark = () => { for (const [id, b] of P.at) { const on = P.mine === id; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.mine.textContent = on ? 'Your vote' : ''; } };
      const add = (id, text) => {
        const card = id && id !== 'party' && id !== game, b = el('button', card ? 'g' : 'no'); b.type = 'button';
        if (card) { const img = el('img'); img.src = `/covers/${id}.jpg`; img.alt = ''; b.append(img); }
        b.append(el('span', '', text), b.mine = el('small', 'mine'), b.votes = el('b', 'votes')); b.onclick = () => cast(id); P.at.set(id, b); (card ? list : wide).append(b);
      };
      for (const id of m.l) add(id, nameOf(id));
      add('', 'Any of them'); mark();
      if (vote) { const no = el('button', 'no', 'Cancel the vote'); no.type = 'button'; no.onclick = endVote; wide.append(no); closePick = endVote; }
      else { closePick = null; try { navigator.vibrate?.(60); } catch (e) { /* */ } }
      if (page === 'main') list.querySelector('button').focus({ preventScroll: true });
    }
    m.l.forEach((id, i) => { const b = paper.at.get(id); if (!b) return; b.votes.textContent = m.c[i] ? `${m.c[i]} vote${m.c[i] > 1 ? 's' : ''}` : ''; b.classList.toggle('won', m.w === id); });
    if (m.w) {
      closePick = null; for (const b of box.querySelectorAll('button')) b.disabled = true;
      paper.head.textContent = m.w === game ? `We stay with ${titleOf(m.w)}` : `${nameOf(m.w)} wins!`;
      paper.line.textContent = !m.v ? 'Nobody voted.' : m.tie ? 'It was a tie, so this one was drawn at random.' : m.w === game ? 'That is what most of you want.' : 'Here we go.';
      box.scrollTop = 0;
    } else { paper.head.textContent = 'Vote for the next game'; paper.line.textContent = `${m.s} seconds left. ${m.v} of ${m.of} voted.`; }
  }

  // ------------------------------------------------------------------ the picker
  const css = `
    @font-face { font-family: CCDisplay; src: url(/fonts/fredoka.ttf); font-display: swap; }
    #cc-pick { position: fixed; inset: 0; z-index: 2147483000; box-sizing: border-box; overflow: auto; -webkit-overflow-scrolling: touch; background: #0f3b36; color: #fff3dc; font: 600 18px/1.35 CCDisplay, system-ui, sans-serif; text-align: center; letter-spacing: normal; text-transform: none; text-shadow: none;
      padding: max(16px, env(safe-area-inset-top)) max(16px, env(safe-area-inset-right)) max(16px, env(safe-area-inset-bottom)) max(16px, env(safe-area-inset-left)); display: flex; flex-direction: column; touch-action: pan-y; user-select: none; -webkit-user-select: none; }
    #cc-pick * { box-sizing: border-box; }
    #cc-pick .in { margin: auto; width: min(100%, max(960px, 162vh)); }
    #cc-pick h2 { font: 600 clamp(24px, 4vw, 40px)/1.1 CCDisplay, system-ui, sans-serif; color: inherit; margin: 0 0 4px; }
    #cc-pick p { margin: 0 0 16px; color: #b9d3c6; font: inherit; font-size: 16px; }
    #cc-pick .gs { display: flex; flex-wrap: wrap; justify-content: center; gap: 14px; }
    #cc-pick .ways:empty { display: none; } #cc-pick button { font: inherit; color: #0a2a27; background: #ffb631; border: 0; border-radius: 14px; cursor: pointer; margin: 0; box-shadow: none; touch-action: manipulation; }
    #cc-pick .g { flex: 0 1 clamp(150px, 25vh, 290px); padding: 8px 8px 12px; background: #fff3dc; display: block; width: auto; height: auto; }
    #cc-pick .g:hover:not(:disabled) { background: #ffd98a; } #cc-pick .g:disabled { opacity: .5; cursor: default; }
    #cc-pick .g img { display: block; width: 100%; height: auto; aspect-ratio: 1.26; object-fit: cover; object-position: top; border-radius: 9px; margin-bottom: 8px; }
    #cc-pick .g small { display: block; font-size: 15px; font-weight: 400; }
    #cc-pick .no { margin-top: 18px; padding: 12px 26px; background: #245a52; color: #fff3dc; }
    #cc-pick .night { display: block; width: min(560px, 100%); margin: 0 auto 18px; padding: 12px 18px; } #cc-pick .night small { display: block; font-weight: 400; font-size: 15px; }
    #cc-pick .ways { display: flex; flex-wrap: wrap; justify-content: center; gap: 14px; margin-bottom: 18px; } #cc-pick .ways .night { flex: 1 1 260px; max-width: 460px; margin: 0; }
    #cc-pick .top { position: sticky; top: calc(-1 * max(16px, env(safe-area-inset-top))); z-index: 1; background: #0f3b36; padding: 8px 0; } #cc-pick .top p { margin: 0; } #cc-pick .top + .gs { margin-top: 14px; }
    #cc-pick .g, #cc-pick .no { position: relative; } #cc-pick .wide { margin-top: 4px; } #cc-pick .wide .no { margin-top: 10px; }
    #cc-pick .mine:empty, #cc-pick .votes:empty { display: none; } #cc-pick .votes { position: absolute; top: -8px; right: -8px; padding: 3px 11px; border-radius: 99px; background: #ff7a4d; color: #0a2a27; font-size: 16px; }
    #cc-pick .on { box-shadow: 0 0 0 5px #ffb631; } #cc-pick .on .mine { font-weight: 600; display: block; font-size: 15px; } #cc-pick .won:disabled { opacity: 1; box-shadow: 0 0 0 7px #ffb631; } #cc-pick .no:disabled:not(.won) { opacity: .5; }
    #cc-pick .pts { list-style: none; margin: 14px auto; padding: 0; width: min(560px, 100%); font-size: clamp(18px, 2.6vw, 28px); } #cc-pick .pts li { display: flex; gap: 14px; padding: 6px 14px; border-radius: 10px; } #cc-pick .pts li:nth-child(odd) { background: #0a2a27; } #cc-pick .pts b { flex: 1; text-align: left; } #cc-pick .pts i { font-style: normal; color: #ffb631; }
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
    const ways = el('div', 'ways'), way = (id, name, text) => { const n = el('button', 'night', name); n.type = 'button'; n.append(el('small', '', text)); n.onclick = () => { closePick(); onPick(id); }; ways.append(n); return n; };
    let watch = 0;
    if (mode !== 'solo') {      // there from the second player on, also when the phones are still coming in from the last game
      const b = way('vote', 'Let everyone vote', 'Everybody picks on their own screen. The game with the most votes is next.'), look = () => { if (!b.isConnected && watch) clearInterval(watch); else b.style.display = canVote() ? '' : 'none'; };
      look(); watch = setInterval(look, 500);
    }
    if (mode !== 'solo' && partyList(mode)) way('party', 'Party night', 'Short rounds of every game, one after the other, with one running score.');
    if (ways.firstChild) inner.append(ways);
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
    if (t === 'keyup') return;
    if (e.code === 'Escape' && closePick) { e.preventDefault(); closePick(); return; }
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.code];
    if (step) { e.preventDefault(); focusStep(step); }
  }, true);
  function focusStep(step) { const bs = [...box.querySelectorAll('button:not(:disabled)')].filter((b) => b.offsetParent || b.getClientRects().length), i = bs.indexOf(document.activeElement); if (bs.length) bs[i < 0 ? 0 : (i + step + bs.length) % bs.length].focus(); }

  // and so do gamepads: the game sees none while the picker or a vote is open, nor until the buttons are let go
  // (on the prototype: the intro puts its own on navigator, and takes it away again when it ends)
  if (page === 'main' && window.Navigator?.prototype.getGamepads) {
    const real = Navigator.prototype.getGamepads.bind(navigator); let held = false, was = 'open';
    const read = () => { for (const p of real()) if (p?.connected) { const b = (i) => p.buttons[i]?.pressed, x = p.axes[0] || 0, y = p.axes[1] || 0; const k = b(0) ? 'a' : b(1) ? 'b' : b(15) || b(13) || x > 0.6 || y > 0.6 ? 'next' : b(14) || b(12) || x < -0.6 || y < -0.6 ? 'back' : p.buttons.some((q) => q.pressed) ? 'other' : ''; if (k) return k; } return ''; };
    Navigator.prototype.getGamepads = () => { if (box) held = true; else if (held && !read()) held = false; return held ? [] : real(); };
    setInterval(() => {
      if (!box) { was = 'open'; return; }
      const k = read(), fresh = k && !was; was = k; if (!fresh) return;     // 'open': what was held when it opened does not count
      if (k === 'next') focusStep(1); else if (k === 'back') focusStep(-1); else if (k === 'a') { if (box.contains(document.activeElement)) document.activeElement.click(); } else if (k === 'b' && closePick) closePick();
    }, 50);
  }

  window.CouchCoop = { get party() { return party && { round: party.i + 1, rounds: party.list.length }; }, round, standings, host: (r) => { room = r; }, player: (l) => { link = l; }, ballot, voted, games, pick, move, follow, lost, found, arrival, waiting: () => Date.now() < waitUntil, arrived: () => { waitUntil = 0; }, closePick: () => closePick && closePick() };
})();
