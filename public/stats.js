// Statistics, only for people who said yes (the question is in js/site.js, what it means is on /cookies/ and /privacy/).
// Added by the build to every page of the site, every game and every phone page, before platform.js.
//
// What leaves the browser is a list of single facts to add up, such as ["", "device", "phone", 1]. There is no visitor number. Whether this is
// a first visit today, or a return after two weeks, is worked out here, from 'couchcoop.seen', and only the answer is sent.
// The dashboards are in dashboards/, the list of facts the database takes is in supabase/platform.sql (couchcoop_count_stats).
// Anything new that is counted here must fit what the two policies say, or the policies and the question change first.
//
//   CCStats.add(metric, key, n = 1, game = this page's game)   count something; does nothing without a yes
//   CCStats.choice()        { asked, stats, errors, plays }    plays: a yes from before 1 January 2027 covers only the play counts and errors
//   CCStats.choose({ stats, errors })                          stores the answer, and starts or stops. A no also removes what was stored
window.CCStats = (() => {
  const url = '__SUPABASE_URL__', pub = '__SUPABASE_PUBLISHABLE_KEY__', { game = '', page = 'site' } = document.currentScript.dataset;
  const KEY = 'couchcoop.choice', SEEN = 'couchcoop.seen', VISIT = 'couchcoop.visit', LASTS = 183, MONTHS13 = 395, IDLE = 30 * 60000;
  const store = (s) => ({
    get(k) { try { return s().getItem(k); } catch (e) { return null; } },
    set(k, v) { try { s().setItem(k, v); } catch (e) { /* private mode */ } },
    drop(k) { try { s().removeItem(k); } catch (e) { /* */ } },
  });
  const local = store(() => localStorage), tab = store(() => sessionStorage);
  const json = (t) => { try { return JSON.parse(t) || null; } catch (e) { return null; } };
  const dayOf = (d) => d.toISOString().slice(0, 10), daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
  const mondayOf = (day) => { const d = new Date(day + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); return dayOf(d); };

  // ------------------------------------------------------------------ the answer: 'no', 'all', 'stats' or 'errors', and the day it was given
  function choice() {
    const [v, day] = (local.get(KEY) || (local.get('couchcoop.consent') === 'no' ? 'no' : '')).split(' ');
    const old = day && !(daysBetween(day, dayOf(new Date())) < LASTS);       // asked again after half a year
    if (!v || old) return { asked: false, stats: false, errors: false, plays: false };
    if (v === 'yes') return { asked: false, stats: false, errors: true, plays: true };
    return { asked: true, stats: v === 'all' || v === 'stats', errors: v === 'all' || v === 'errors', plays: v === 'all' || v === 'stats' };
  }
  function choose({ stats, errors }) {
    local.set(KEY, `${stats && errors ? 'all' : stats ? 'stats' : errors ? 'errors' : 'no'} ${dayOf(new Date())}`);
    if (stats) begin(); else { on = false; queue.clear(); local.drop(SEEN); tab.drop(VISIT); }
  }

  // ------------------------------------------------------------------ sending, a few facts at a time
  let on = false, timer = 0;
  const queue = new Map(), clean = (k) => String(k).replace(/[^A-Za-z0-9:/>+._ -]/g, '').slice(0, 80);
  function add(metric, key, n = 1, of = game) {
    if (!on || !(key = clean(key)) || !(n >= 1)) return;
    const id = JSON.stringify([of, metric, key]); queue.set(id, (queue.get(id) || 0) + Math.round(n));
    timer ||= setTimeout(flush, 10000);
  }
  function flush() {
    clearTimeout(timer); timer = 0;
    if (on && !choice().stats) { on = false; queue.clear(); }                // said no in another tab
    if (!on || !url) return;
    while (queue.size) {
      const some = [...queue].slice(0, 80); for (const [id] of some) queue.delete(id);
      fetch(url + '/rest/v1/rpc/couchcoop_count_stats', { method: 'POST', keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer', headers: { apikey: pub, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_items: some.map(([id, n]) => [...JSON.parse(id), n]) }) }).catch(() => {});
    }
  }

  // ------------------------------------------------------------------ what this device is, in broad groups
  const ua = navigator.userAgent, touchMac = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
  const first = (list) => list.find(([, re]) => re.test(ua))?.[0] || 'other';
  const os = touchMac ? 'iOS' : first([['iOS', /iPhone|iPad|iPod/], ['Android', /Android/], ['Windows', /Windows/], ['ChromeOS', /CrOS/], ['macOS', /Macintosh/], ['Linux', /Linux|X11/]]);
  const device = /SmartTV|SMART-TV|Tizen|Web0S|CrKey|AFT[A-Z]|BRAVIA|GoogleTV|Apple ?TV/i.test(ua) ? 'tv' : /Xbox|PlayStation|Nintendo/i.test(ua) ? 'console' : touchMac || /iPad|Tablet/.test(ua) || (/Android/.test(ua) && !/Mobile/.test(ua)) ? 'tablet' : /Mobi|iPhone|iPod|Android/.test(ua) ? 'phone' : 'computer';
  const browser = first([['in an app', /FBAN|FBAV|Instagram|Line\/|TikTok|Snapchat|; wv\)/], ['Edge', /Edg/], ['Opera', /OPR\//], ['Samsung', /SamsungBrowser/], ['Firefox', /Firefox|FxiOS/], ['Chrome', /Chrome|CriOS/], ['Safari', /Safari/]]);
  const width = () => [480, 768, 1200, 1920].find((w) => innerWidth < w) || 9999, WIDTHS = { 480: 'under 480', 768: '480 to 767', 1200: '768 to 1199', 1920: '1200 to 1919', 9999: '1920 or more' };
  const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
  const query = new URLSearchParams(location.search), own = host(document.referrer) === host(location.href), from = own ? new URL(document.referrer).pathname : '';

  /** This page's name in the statistics. The address itself is never used: it can hold a room code. */
  const here = (() => {
    if (page === 'main') return 'play:' + game;
    if (page === 'phone') return 'phone:' + game;
    const p = location.pathname.replace(/index\.html$/, ''), g = /^\/games\/([a-z0-9-]+)\/$/.exec(p);
    if (document.title.startsWith('Page not found')) return '404';
    return g ? 'game:' + g[1] : p === '/' ? 'home' : p.replace(/\//g, '') || 'other';
  })();

  // ------------------------------------------------------------------ one page
  let begun = false, seen = null, ticks = 0, secs = 0, mode = 'alone', room = null, rounds = 0, lcp = 0, depth = 0;
  const marks = new Set(), once = (metric, key, of) => { const id = metric + key; if (!marks.has(id)) { marks.add(id); add(metric, key, 1, of); } };
  const keepSeen = () => { if (on && seen) { seen.at = Date.now(); local.set(SEEN, JSON.stringify(seen)); } };
  function begin() {
    if (on || !url || !choice().stats) return;
    on = true;
    if (begun) return;                                                       // no, and then yes again on the same page
    begun = true;
    if (page !== 'phone') visit();
    if (page === 'phone') add('phone', os); else play();
    watch();
  }
  function visit() {
    const now = new Date(), today = dayOf(now), week = mondayOf(today), month = today.slice(0, 7);
    seen = json(local.get(SEEN)); if (seen && !(daysBetween(seen.made, today) < MONTHS13)) seen = null;
    const fresh = !seen, was = seen || { made: today, first: week, day: '', week: '', month: '', at: 0 };
    let v = json(tab.get(VISIT));
    if (Date.now() - was.at > IDLE) {                                        // a new visit: nothing for half an hour
      v = null;
      add('visit', fresh ? 'new' : 'returning', 1, ''); add('hour', String(now.getUTCHours()).padStart(2, '0'), 1, ''); add('when', `${(now.getDay() + 6) % 7}-${String(now.getHours()).padStart(2, '0')}`, 1, '');
      add('entry', here, 1, ''); add('source', own ? 'direct' : host(document.referrer) || 'direct', 1, '');
      if (query.get('utm_source')) add('campaign', ['utm_source', 'utm_medium', 'utm_campaign'].map((k) => (query.get(k) || '-').slice(0, 25)).join(' / '), 1, '');
      add('device', device, 1, ''); add('os', os, 1, ''); add('browser', browser, 1, ''); add('screen', WIDTHS[width()], 1, ''); add('lang', (navigator.language || 'other').slice(0, 2).toLowerCase(), 1, '');
      if (!fresh) { const d = daysBetween(was.day, today); add('back', d <= 0 ? 'same day' : d === 1 ? '1 day' : d <= 3 ? '2 to 3 days' : d <= 7 ? '4 to 7 days' : d <= 14 ? '8 to 14 days' : d <= 30 ? '15 to 30 days' : 'over 30 days', 1, ''); }
    }
    if (was.day !== today) add('people', 'day', 1, '');
    if (was.month !== month) add('people', 'month', 1, '');
    if (was.week !== week) { add('people', 'week', 1, ''); add('cohort', `${was.first}+${Math.round(daysBetween(was.first, week) / 7)}`, 1, ''); }
    seen = { made: was.made, first: was.first, day: today, week, month }; keepSeen();
    // the pages of this visit, in this tab
    v = { n: (v?.n || 0) + 1, last: v?.last || '', to: here };
    add('view', here, 1, '');
    const last = json(tab.get(VISIT))?.to; if (v.n > 1 && last && last !== here) add('flow', `${last}>${here}`, 1, '');
    if ([2, 3, 5, 10, 20].includes(v.n)) add('deep', v.n, 1, '');
    tab.set(VISIT, JSON.stringify(v));
  }
  function play() {
    if (page !== 'main') return;
    const again = performance.getEntriesByType('navigation')[0]?.type === 'reload', moved = window.CouchCoop?.arrival;
    add('start', again ? 'reload' : moved ? 'moved from another game' : query.has('join') ? (from.startsWith('/join') ? 'room code' : 'invite link') : from === '/' ? 'front page' : from.startsWith('/games/') ? 'game page' : own ? 'elsewhere on the site' : 'direct link');
    const old = /^\/play\/([a-z0-9-]+)\//.exec(from)?.[1]; if (moved && old && old !== game) add('moved', old);
    const input = (k) => once('input', k);
    addEventListener('keydown', () => input('keyboard'), true); addEventListener('pointerdown', (e) => input(e.pointerType === 'mouse' ? 'mouse' : 'touch'), true); addEventListener('gamepadconnected', () => input('gamepad'));
  }
  function watch() {
    const loaded = () => { const t = performance.getEntriesByType('navigation')[0]?.duration / 1000; if (t > 0) add('load', `${page}:${t < 1 ? 'under 1 s' : t < 2.5 ? '1 to 2.5 s' : t < 5 ? '2.5 to 5 s' : t < 10 ? '5 to 10 s' : 'over 10 s'}`, 1, page === 'site' ? '' : game); };
    if (document.readyState === 'complete') loaded(); else addEventListener('load', () => setTimeout(loaded));
    if (page === 'site') {
      try { new PerformanceObserver((l) => { lcp = l.getEntries().at(-1).startTime; }).observe({ type: 'largest-contentful-paint', buffered: true }); } catch (e) { /* not in this browser */ }
      const look = () => { const d = document.documentElement, p = Math.min(100, Math.round(100 * (scrollY + innerHeight) / Math.max(1, d.scrollHeight))); for (const k of [25, 50, 75, 100]) if (p >= k && depth < k) { depth = k; add('scroll', `${here}:${k}`, 1, ''); } };
      addEventListener('scroll', look, { passive: true }); look();
      document.addEventListener('click', clicked, true); document.addEventListener('submit', (e) => { if (e.target.matches('form.join')) add('click', e.target.closest('header') ? 'join box: header' : 'join box: page', 1, ''); }, true);
    }
    setInterval(tick, 1000);
    const leave = () => { if (!document.hidden) return; if (lcp) { once('lcp', lcp <= 2500 ? 'good' : lcp <= 4000 ? 'middling' : 'slow', ''); } time(); keepSeen(); flush(); };
    document.addEventListener('visibilitychange', leave); addEventListener('pagehide', () => { time(); keepSeen(); flush(); });
  }
  const time = () => { if (page === 'main' && secs) add('secs', mode, secs); secs = 0; };
  function tick() {
    if (!on || document.hidden) return;
    ticks++;
    if (page === 'site') { if ([10, 30, 60, 180].includes(ticks)) add('pagestay', `${here}:${ticks}`, 1, ''); return; }
    const min = ticks / 60; if ([1, 2, 5, 10, 20, 30, 60, 120].includes(min)) { if (page === 'main') { add('stay', min); } else add('phonestay', min); }
    if (page !== 'main') return;
    secs++; if (secs >= 300) { time(); keepSeen(); }
    if (room?.up) { const n = (room.players?.length || 0) + (room.mode === 'online' ? 1 : 0); setMode(room.mode); for (let k = 1; k <= Math.min(n, 12); k++) once('group', k); }
    if (ticks === 30) frames();
  }
  function setMode(m) { if (!['couch', 'online', 'guest'].includes(m)) return; if (m !== mode) { time(); mode = m; } once('mode', m); }
  function frames() {                                                        // how smoothly it runs: five seconds, half a minute in
    let n = 0; const t0 = performance.now();
    requestAnimationFrame(function f(t) { if (document.hidden) return; n++; if (t - t0 < 5000) requestAnimationFrame(f); else { const r = n * 1000 / (t - t0); add('fps', `${device}:${r >= 55 ? '55 or more' : r >= 45 ? '45 to 54' : r >= 30 ? '30 to 44' : r >= 20 ? '20 to 29' : 'under 20'}`); } });
  }
  function clicked(e) {
    const b = e.target.closest?.('a, button'); if (!b) return;
    const area = b.closest('.tvname') ? 'TV' : b.closest('.more') ? 'more games' : b.closest('.game') ? 'card' : b.closest('.gamepage') ? 'game page' : b.closest('header') ? 'header' : b.closest('footer') ? 'footer' : 'page';
    const href = b.getAttribute('href') || '', g = /^\/(play|games)\/([a-z0-9-]+)\//.exec(href);
    if (g) add('click', `${g[1] === 'play' ? 'play' : 'details'}: ${area}`, 1, g[2]);
    else if (b.id === 'bug') add('click', 'report a bug: game page', 1, here.slice(5));
    else if (b.id === 'pause') add('click', 'pause covers', 1, '');
    else if (href.startsWith('mailto:')) add('click', 'contact', 1, '');
    else if (area === 'header' || area === 'footer') add('click', `${area}: ${href === '/' ? 'games' : href.replace(/\//g, '') || 'cookie choice'}`, 1, '');
  }

  const api = { add: (m, k, n, g) => add(m, k, n, g), choice, choose, flush, device,
    // from platform.js, on a game's page
    room: (r) => { room = r; }, guest: () => setMode('guest'),
    round: () => { rounds++; if ([1, 2, 3, 5, 10, 20, 50].includes(rounds)) once('rounds', rounds); } };
  // not before the page is there: platform.js and switch.js must be too, and the page must be one that somebody looks at
  const start = () => { if (!document.hidden) begin(); else document.addEventListener('visibilitychange', start, { once: true }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  return api;
})();
