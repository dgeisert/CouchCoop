// Draws the dashboards. A plain script, so that it also works from a file on the desktop. Everything from the database goes into the page as
// text, never as HTML: visitors can send whatever they like as the name of a website or in a bug report.
(() => {
  const K = window.STATS, NAMES = window.GAMES || {}, EXAMPLE = new URLSearchParams(location.search).has('example');
  const $ = (id) => document.getElementById(id);
  function h(spec, props, ...kids) {
    const [tag, ...cls] = spec.split('.'), e = document.createElement(tag); if (cls.length) e.className = cls.join(' ');
    for (const [k, v] of Object.entries(props || {})) { if (v == null) continue; if (k.startsWith('on')) e[k] = v; else if (k === 'style') e.style.cssText = v; else e.setAttribute(k, v); }
    e.append(...kids.flat(9).filter((x) => x != null && x !== false).map((x) => (x instanceof Node ? x : String(x)))); return e;
  }
  const svg = (tag, props, ...kids) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(props)) e.setAttribute(k, v); e.append(...kids); return e; };
  const iso = (d) => d.toISOString().slice(0, 10), shift = (day, n) => { const d = new Date(day + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
  const num = (n) => (n == null ? '–' : Math.abs(n) >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : Math.abs(n) >= 1e4 ? (n / 1e3).toFixed(1) + 'K' : Number.isInteger(n) ? n.toLocaleString('en-GB') : n.toLocaleString('en-GB', { maximumFractionDigits: Math.abs(n) < 1 ? 2 : 1 }));
  const pct = (a, b) => (b ? Math.round(100 * a / b) + '%' : '–'), nice = (day) => new Date(day + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const title = (id) => NAMES[id] || id, sum = (l, f = (x) => x) => l.reduce((a, x) => a + f(x), 0);
  const region = (() => { try { const d = new Intl.DisplayNames(['en'], { type: 'region' }); return (c) => (/^[A-Z]{2}$/.test(c) ? d.of(c) : c); } catch (e) { return (c) => c; } })();
  const tongue = (() => { try { const d = new Intl.DisplayNames(['en'], { type: 'language' }); return (c) => (/^[a-z]{2}$/.test(c) ? d.of(c) : c); } catch (e) { return (c) => c; } })();
  const pageName = (p) => { const m = /^(game|play|phone):(.+)$/.exec(p); return m ? `${title(m[2])} (${{ game: 'its page', play: 'the game', phone: 'phone controller' }[m[1]]})` : { home: 'Front page', join: 'Join a game', scores: 'Leaderboards', friends: 'Friends', account: 'Account', privacy: 'Privacy Policy', terms: 'Terms', cookies: 'Cookies', live: 'Public games', 404: 'Page not found' }[p] || p; };

  // ------------------------------------------------------------------ asking the database
  const saved = (() => { try { return JSON.parse(localStorage.getItem('stats.range')) || {}; } catch (e) { return {}; } })();
  let range = { days: saved.days ?? 30, from: saved.from, to: saved.to }, game = Object.keys(NAMES)[0], now = null, before = null, asked = 0;
  const span = () => { const today = iso(new Date()); return range.days ? [shift(today, 1 - range.days), today] : [range.from || today, range.to || today]; };
  const length = ([a, b]) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5) + 1;
  async function read([from, to]) {
    if (EXAMPLE) return new Data(window.exampleStats(from, to), from, to);
    const r = await fetch(K.url + '/rest/v1/rpc/couchcoop_read_stats', { method: 'POST', headers: { apikey: K.pub, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_key: K.key, p_from: from, p_to: to }) }).catch(() => null);
    if (!r) throw new Error('Supabase did not answer. Check your connection and press Refresh.');
    const body = await r.json().catch(() => ({}));
    if (r.ok) return new Data(body, from, to);
    if (body.code === 'PGRST202') throw new Error('The database does not know about the statistics yet.\nRun website/supabase/setup.sql in the Supabase SQL Editor once, then press Refresh.\n\nTo see what the dashboards look like until then, press "Example data".');
    if (/Wrong key/.test(body.message || '')) throw new Error('The key on this computer does not fit the database. Run website/supabase/setup.sql in the Supabase SQL Editor, which has the fingerprint of this key, and press Refresh.');
    throw new Error(`Supabase said: ${body.message || r.status}`);
  }
  /** One answer of the database, with ways to add it up. */
  class Data {
    constructor({ daily, ...d }, from, to) { Object.assign(this, d); this.rows = daily; this.days = []; for (let x = from; x <= to; x = shift(x, 1)) this.days.push(x); }
    /** [[key, n], …] of one metric, biggest first. of: '' for the site, a game's id, or null for all games together */
    of(metric, of = '') { const m = new Map(); for (const [g, k, key, n] of this.totals) if (k === metric && (of === null ? g : g === of)) m.set(key, (m.get(key) || 0) + n); return [...m].sort((a, b) => b[1] - a[1]); }
    by(metric) { const m = new Map(); for (const [g, k, , n] of this.totals) if (k === metric && g) m.set(g, (m.get(g) || 0) + n); return m; }        // by game
    at(metric, key, of = '') { return this.of(metric, of).find(([k]) => k === String(key))?.[1] || 0; }
    total(metric, of = '') { return sum(this.of(metric, of), (x) => x[1]); }
    line(fn) { const m = new Map(this.days.map((d) => [d, 0])); fn((day, n) => { if (m.has(day)) m.set(day, m.get(day) + n); }); return [...m.values()]; }
    daily(metric, { key, game: g = '' } = {}) { return this.line((put) => { for (const [d, of, k, kk, n] of this.rows) if (k === metric && (g === null ? of : of === g) && (!key || kk === key)) put(d, n); }); }
    played(kinds, g) { return sum(this.plays.filter((p) => kinds.includes(p[2]) && (!g || p[1] === g)), (p) => p[3]); }
    playedDaily(kinds, g) { return this.line((put) => { for (const [d, of, k, n] of this.plays) if (kinds.includes(k) && (!g || of === g)) put(d, n); }); }
  }
  async function load() {
    const n = ++asked, s = span(), days = length(s); $('main').classList.add('busy'); draw.bar();
    try {
      if (!K && !EXAMPLE) throw new Error('There is no key on this computer (dashboards/key.js).\nIn the website folder run: npm run stats:key\nThen run supabase/setup.sql in the Supabase SQL Editor.');
      const got = await Promise.all([read(s), read([shift(s[0], -days), shift(s[0], -1)])]); if (n !== asked) return;
      [now, before] = got;
      $('say').className = ''; $('say').textContent = `${EXAMPLE ? 'EXAMPLE DATA, made up by this page. ' : ''}${nice(s[0])} to ${nice(s[1])}, days in UTC. Visits and games count only people who said yes to statistics, so the real numbers are higher. Accounts, leaderboards and bug reports count everyone.${!EXAMPLE && !now.since ? ' Nothing has been counted yet.' : ''}`;
      draw();
    } catch (e) { if (n !== asked) return; now = null; $('main').replaceChildren(); $('say').className = 'bad'; $('say').textContent = e.message; }
    $('main').classList.remove('busy');
  }

  // ------------------------------------------------------------------ the pieces
  const tip = $('tip');
  function hint(e, head, rows) {
    tip.replaceChildren(h('p', {}, head), ...rows.map(([v, name, c]) => h('p', {}, c && h('i', { style: `background:${c}` }), h('b', {}, v), name || ''))); tip.hidden = false;
    const r = e.type === 'focus' ? e.target.getBoundingClientRect() : { right: e.clientX, top: e.clientY }, w = tip.offsetWidth;
    tip.style.left = Math.max(8, r.right + 14 + w > innerWidth ? r.right - w - 14 : r.right + 14) + 'px'; tip.style.top = Math.max(8, Math.min(innerHeight - tip.offsetHeight - 8, r.top - 10)) + 'px';
  }
  const unhint = () => { tip.hidden = true; }, hints = (head, rows) => { const f = (e) => hint(e, head, rows); return { onpointermove: f, onfocus: f, onpointerleave: unhint, onblur: unhint, tabindex: 0 }; };
  function tile(name, v, was, { more = true, show = num } = {}) {
    let d = null, cls = '';
    if (was != null) { const share = show(50) === '50%'; if (!was) d = v ? 'nothing the time before' : ''; else { const p = Math.round(share ? v - was : 100 * (v - was) / was); d = p ? `${p > 0 ? '▲ +' : '▼ '}${p}${share ? ' points' : '%'} on the time before` : 'same as the time before'; if (p && more != null) cls = (p > 0) === more ? '.up' : '.down'; } }
    return h('div.tile', {}, h('span', {}, name), h('b', {}, show(v)), h('small' + cls, {}, d || ''));
  }
  const tiles = (...l) => h('div.tiles', { style: `--n:${l.length > 7 ? 4 : l.length}` }, l);
  function table(cols, rows, { sort } = {}) {
    let by = sort ?? null, down = true; const box = h('div.scroll');
    const val = (c) => (c && typeof c === 'object' && !(c instanceof Node) ? c.v : c instanceof Node ? c.textContent : c);
    const put = () => {
      const list = by == null ? rows : [...rows].sort((a, b) => { const x = val(a[by]), y = val(b[by]), r = typeof x === 'number' || typeof y === 'number' ? (x ?? -1) - (y ?? -1) : String(x).localeCompare(String(y)); return down ? -r : r; });
      const isN = cols.map((_, i) => rows.some((r) => typeof val(r[i]) === 'number'));
      box.replaceChildren(h('table', {}, h('thead', {}, h('tr', {}, cols.map((c, i) => h(isN[i] ? 'th.n' : 'th', { 'aria-sort': by === i ? (down ? 'descending' : 'ascending') : null }, h('button', { type: 'button', onclick: () => { down = by === i ? !down : isN[i]; by = i; put(); } }, c + (by === i ? (down ? ' ↓' : ' ↑') : '')))))),
        h('tbody', {}, list.map((r) => h('tr', {}, r.map((c, i) => { const n = typeof val(c) === 'number'; return h(n || (c == null && isN[i]) ? 'td.n' : 'td.what', {}, c == null ? '–' : c instanceof Node ? c : typeof c === 'object' ? c.t : n ? num(c) : c); }))))));
    };
    put(); return box;
  }
  function csv(name, cols, rows) {
    const cell = (c) => { let t = String(c instanceof Node ? c.textContent : c && typeof c === 'object' ? c.v ?? '' : c ?? ''); if (/^[=+\-@\t]/.test(t) && !/^-?[\d.]+$/.test(t)) t = "'" + t; return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
    const a = h('a', { href: URL.createObjectURL(new Blob(['\ufeff' + [cols, ...rows].map((r) => r.map(cell).join(',')).join('\n')], { type: 'text/csv' })), download: `couchcoop-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${span().join('-to-')}.csv` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  /** A card: a picture of some rows, which can also be read as a table or saved. */
  function card(name, sub, { cols, rows, view, size = '' }) {
    const body = h('div'), head = h('div.head', {}, h('div', {}, h('h2', {}, name), sub && h('p', {}, sub))); let plain = !view;
    const put = () => body.replaceChildren(!rows.length ? h('p.none', {}, 'Nothing here in these days.') : plain ? table(cols, rows) : view());
    if (rows.length) { if (view) { const b = h('button', { type: 'button', 'aria-pressed': 'false', onclick: () => { plain = !plain; b.textContent = plain ? 'Chart' : 'Table'; b.setAttribute('aria-pressed', plain); put(); } }, 'Table'); head.append(b); } head.append(h('button', { type: 'button', onclick: () => csv(name, cols, rows), 'aria-label': `Save ${name} as CSV` }, 'CSV')); }
    put(); return h('section.card' + (size && '.' + size), { 'aria-label': name }, head, body);
  }
  /** [[label, n], …] as bars. whole: what a share is taken of (default: all of them together); null for none */
  function bars(name, sub, list, { label = (x) => x, show = num, whole, most = 12, unit = 'Count', size, order } = {}) {
    if (order) list = order.map((k) => list.find(([x]) => x === String(k)) || [String(k), 0]); if (!sum(list, (x) => x[1])) list = [];
    const all = whole === undefined ? sum(list, (x) => x[1]) : whole, rows = list.map(([k, n]) => [label(k), n, ...(all ? [pct(n, all)] : [])]), top = Math.max(...list.map((x) => x[1]));
    return card(name, sub, { size, cols: ['', unit, ...(all ? ['Share'] : [])], rows, view: () => h('div', {}, h('div.bars', {}, rows.slice(0, most).map(([l, n, share]) => [h('span', {}, l), h('div', hints(l, [[show(n), unit.toLowerCase()], ...(share ? [[share, 'of the total']] : [])]), h('i', { style: `width:${75 * n / top}%` }), h('em', {}, all && whole !== undefined ? share : show(n)))])),
      rows.length > most && h('p.none', { style: 'margin:10px 0 0' }, `and ${rows.length - most} more in the table`)) });
  }
  const C = ['var(--s1)', 'var(--s2)', 'var(--s3)'];
  const step = (top) => { const p = 10 ** Math.floor(Math.log10(top || 1)); for (const k of [0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5]) if (top / (k * p) <= 5) return k * p; return p; };
  /** Lines over the days, or over any steps. series: [[name, [n, …]], …], three at most */
  function lines(name, sub, series, { x = now.days, xname = nice, size = 'wide', show = num, area = series.length === 1 } = {}) {
    const any = series.some(([, v]) => v.some(Boolean)), rows = any ? x.map((d, i) => [d, ...series.map(([, v]) => v[i])]) : [];
    return card(name, sub, { size, cols: [x === now.days ? 'Day' : '', ...series.map((s) => s[0])], rows, view: () => {
      const W = size === 'wide' ? 1240 : 600, H = 230, L = 44, R = 14, T = 10, B = 26, top0 = Math.max(...series.flatMap((s) => s[1])), st = Math.max(step(top0), show === num && series.every((s) => s[1].every(Number.isInteger)) ? 1 : 0), top = Math.ceil(top0 / st) * st || 1;
      const px = (i) => (x.length === 1 ? (L + W - R) / 2 : L + (W - L - R) * i / (x.length - 1)), py = (v) => T + (H - T - B) * (1 - v / top), e = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${name}. The table has every number.` });
      for (let v = 0; v <= top + 1e-9; v += st) { e.append(svg('line', { x1: L, x2: W - R, y1: py(v), y2: py(v), stroke: v ? 'var(--grid)' : 'var(--axis)' }), svg('text', { x: L - 8, y: py(v) + 4, 'text-anchor': 'end' }, top >= 1e4 ? num(v) : v.toLocaleString('en-GB', { maximumFractionDigits: 4 }))); }
      const every = Math.ceil(x.length / (W / 90)); x.forEach((d, i) => { if (i % every === 0 && (i === 0 || px(x.length - 1) - px(i) > 50 || i === x.length - 1)) e.append(svg('text', { x: px(i), y: H - 6, 'text-anchor': i === 0 && x.length > 1 ? 'start' : 'middle' }, xname(d))); });
      series.forEach(([, v], s) => {
        const p = v.map((n, i) => `${px(i)},${py(n)}`).join(' ');
        if (area && v.length > 1) e.append(svg('polygon', { points: `${px(0)},${py(0)} ${p} ${px(v.length - 1)},${py(0)}`, fill: C[s], opacity: .1 }));
        if (v.length > 1) e.append(svg('polyline', { points: p, fill: 'none', stroke: C[s], 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
        e.append(svg('circle', { cx: px(v.length - 1), cy: py(v.at(-1)), r: 4, fill: C[s], stroke: 'var(--card)', 'stroke-width': 2 }));
      });
      const hair = svg('line', { y1: T, y2: H - B, stroke: 'var(--axis)', visibility: 'hidden' }), hit = svg('rect', { x: 0, y: 0, width: W, height: H, fill: 'transparent', tabindex: 0, 'aria-label': `${name}: use the left and right arrow keys` }); e.append(hair, hit); let at = x.length - 1;
      const go = (ev) => { hair.setAttribute('x1', px(at)); hair.setAttribute('x2', px(at)); hair.setAttribute('visibility', 'visible'); const b = e.getBoundingClientRect(); hint(ev.clientX ? ev : { type: 'x', clientX: b.left + px(at) * b.width / W, clientY: b.top + 40 }, xname(x[at]), series.map(([n, v], s) => [show(v[at]), n, C[s]])); };
      const off = () => { hair.setAttribute('visibility', 'hidden'); unhint(); };
      hit.onpointermove = (ev) => { const b = e.getBoundingClientRect(), u = (ev.clientX - b.left) * W / b.width; at = Math.max(0, Math.min(x.length - 1, Math.round((u - L) / (W - L - R) * (x.length - 1)))) || 0; go(ev); };
      hit.onpointerleave = hit.onblur = off; hit.onfocus = () => go({}); hit.onkeydown = (ev) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[ev.key]; if (d) { ev.preventDefault(); at = Math.max(0, Math.min(x.length - 1, at + d)); go({}); } };
      return h('div', {}, series.length > 1 && h('div.legend', {}, series.map(([n], s) => h('span', {}, h('i', { style: `background:${C[s]}` }), n))), e);
    } });
  }
  /** How many are still there after each step, as a share of the first. */
  function staying(name, sub, list, start, steps, unit, size) {
    const n = steps.map((k) => list.find(([x]) => x === String(k))?.[1] || 0);
    return bars(name, sub, start ? steps.map((k, i) => [`${k} ${unit(k)}`, n[i]]) : [], { whole: start, unit: 'Times', size, most: 20 });
  }
  function weekHours(list) {
    const at = new Map(list), top = Math.max(1, ...list.map((x) => x[1])), D = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], hh = (i) => String(i).padStart(2, '0');
    return card('When people come', 'Visits for each hour of the week, on the visitor’s own clock. Darker is more', { size: 'wide', cols: ['Day', 'Hour', 'Visits'], rows: list.length ? D.flatMap((d, i) => [...Array(24).keys()].map((k) => [d, hh(k) + ':00', at.get(`${i}-${hh(k)}`) || 0])) : [],
      view: () => h('div.scroll', {}, h('div.heat', {}, h('span'), [...Array(24).keys()].map((k) => h('span', {}, k % 3 ? '' : hh(k))), D.map((d, i) => [h('span', {}, d), [...Array(24).keys()].map((k) => { const n = at.get(`${i}-${hh(k)}`) || 0; return h('i', { ...hints(`${d} ${hh(k)}:00`, [[num(n), 'visits']]), style: `--a:${n ? .12 + .88 * n / top : 0}` }); })]))) });
  }
  const link = (id) => h('a', { href: '#game', onclick: () => { game = id; } }, title(id));
  const SPEED = ['under 1 s', '1 to 2.5 s', '2.5 to 5 s', '5 to 10 s', 'over 10 s'], FPS = ['55 or more', '45 to 54', '30 to 44', '20 to 29', 'under 20'], STAY = [1, 2, 5, 10, 20, 30, 60, 120], minutes = (k) => (k === 1 ? 'minute' : 'minutes');
  const part = (list, head) => list.filter(([k]) => k.startsWith(head + ':')).map(([k, n]) => [k.slice(head.length + 1), n]), merge = (list, f) => { const m = new Map(); for (const [k, n] of list) m.set(f(k), (m.get(f(k)) || 0) + n); return [...m].sort((a, b) => b[1] - a[1]); };
  const hours = (d, g = null) => d.total('secs', g) / 3600, HOW = { couch: 'Couch', online: 'Online, hosting', guest: 'Online, joined a friend', alone: 'No room open: alone, or in the menu' };
  const perDay = (d, v) => v / d.days.length;

  // ------------------------------------------------------------------ the dashboards
  const pages = {
    overview: ['Overview', (d, b) => {
      const visitors = (x) => perDay(x, sum(x.daily('people', { key: 'day' }))), views = (x) => sum(x.views, (v) => v[1]), by = d.by('secs');
      return [tiles(tile('Visits', d.total('visit'), b.total('visit')), tile('Visitors a day', visitors(d), visitors(b)), tile('Pages opened', views(d), views(b)), tile('Games played', d.played(['open', 'join']), b.played(['open', 'join'])), tile('Hours played', hours(d), hours(b)), tile('Rounds finished', d.played(['round']), b.played(['round'])), tile('Players who joined a room', d.played(['seat']), b.played(['seat'])), tile('New accounts', sum(d.players.new, (x) => x[1]), sum(b.players.new, (x) => x[1]))),
        lines('Visits and games played', 'A game counts once someone has stayed 20 seconds', [['Visits', d.daily('visit')], ['Games played', d.playedDaily(['open', 'join'])]]),
        lines('Hours played', 'Time with a game open and in view, on main screens', [['Hours', d.daily('secs', { game: null }).map((x) => x / 3600)]]),
        bars('Most played games', 'Hours', [...by].map(([g, n]) => [g, n / 3600]).sort((x, y) => y[1] - x[1]), { label: title, unit: 'Hours', most: 10 }),
        bars('Where visits come from', 'The website someone was on before', d.of('source'), { unit: 'Visits', most: 10, label: (k) => (k === 'direct' ? 'Direct, or not told' : k) }),
        weekHours(d.of('when'))];
    }],
    games: ['All games', (d) => {
      const S = { start: d.by('start'), secs: d.by('secs'), phones: d.by('phone') }, ids = [...new Set([...Object.keys(NAMES), ...S.start.keys(), ...d.plays.map((p) => p[1])])];
      const rows = ids.map((g) => { const open = S.start.get(g) || 0, played = d.played(['open', 'join'], g), h_ = (S.secs.get(g) || 0) / 3600, rounds = d.played(['round'], g), rooms = d.played(['room'], g), seats = d.played(['seat'], g); return [link(g), open, played, { v: open ? Math.min(100, Math.round(100 * played / open)) : null, t: pct(Math.min(played, open), open) }, h_, played ? h_ * 60 / played : null, rooms, seats, rounds, played ? rounds / played : null, d.played(['move'], g), sum(d.errors.filter((e) => e[1] === g), (e) => e[3]), d.reports.filter((r) => r.game === g).length]; });
      const pick = (i) => ids.map((g, n) => [g, rows[n][i]]).filter((x) => x[1]).sort((a, b) => b[1] - a[1]);
      return [h('section.card.wide', {}, h('div.head', {}, h('div', {}, h('h2', {}, 'Every game'), h('p', {}, 'Press a heading to sort, or a name for that game’s own dashboard. “Stayed” is who was still there after 20 seconds')), h('button', { type: 'button', onclick: () => csv('games', GC, rows) }, 'CSV')), table(GC, rows, { sort: 4 })),
        bars('Games played', null, pick(2), { label: title, unit: 'Times', most: 21 }), bars('Minutes for each time it is played', null, pick(5), { label: title, unit: 'Minutes', whole: null, most: 21 }),
        bars('How people play', 'Hours, all games', d.of('secs', null).map(([k, n]) => [k, n / 3600]), { label: (k) => HOW[k] || k, unit: 'Hours' }), bars('How games are opened', 'All games', d.of('start', null), { unit: 'Times' }),
        bars('What groups do after a game', 'In “Play something different”, and inviting', d.of('next', null), { unit: 'Times', label: (k) => ({ vote: 'Let everyone vote', party: 'Party night', picked: 'Moved to a game' }[k] || k) }),
        card('From one game to the next', 'Where groups go together', { cols: ['From', 'To', 'Times'], rows: d.totals.filter((t) => t[1] === 'moved').sort((x, y) => y[3] - x[3]).slice(0, 100).map(([to, , f, n]) => [title(f), title(to), n]) })];
    }],
    game: ['One game', (d, b) => {
      const g = game, o = (m) => d.of(m, g), starts = d.total('start', g), played = (x) => x.played(['open', 'join'], g), rooms = o('mode').filter(([k]) => k === 'couch' || k === 'online'), phones = d.total('phone', g);
      return [tiles(tile('Opened', starts, b.total('start', g)), tile('Played', played(d), played(b)), tile('Hours played', hours(d, g), hours(b, g)), tile('Minutes each time', played(d) ? hours(d, g) * 60 / played(d) : 0, played(b) ? hours(b, g) * 60 / played(b) : null), tile('Rounds finished', d.played(['round'], g), b.played(['round'], g)), tile('Players who joined a room', d.played(['seat'], g), b.played(['seat'], g)), tile('Phones used', phones, b.total('phone', g)), tile('Accounts with a save', d.players.games.find((x) => x[0] === g)?.[1] || 0)),
        lines('Opened and played', 'Played: stayed 20 seconds or more', [['Opened', d.daily('start', { game: g })], ['Played', d.playedDaily(['open', 'join'], g)]]),
        staying('How long people stay', 'Share of all openings still there after this time', o('stay'), starts, STAY, minutes), staying('Rounds in one go', 'Share of all openings that finished at least this many', o('rounds'), starts, [1, 2, 3, 5, 10, 20, 50], (k) => (k === 1 ? 'round' : 'rounds')),
        staying('Group size', 'Share of rooms with at least this many phones or online players at once', o('group'), sum(rooms, (x) => x[1]), [1, 2, 3, 4, 5, 6, 8, 10, 12], (k) => (k === 1 ? 'player' : 'players')), bars('How it is played', 'Hours', o('secs').map(([k, n]) => [k, n / 3600]), { label: (k) => HOW[k] || k, unit: 'Hours' }),
        bars('How it was opened', null, o('start'), { unit: 'Times', size: 'third' }), bars('Used on the main screen', 'Share of openings', o('input'), { whole: starts || null, size: 'third' }), bars('Phones', null, o('phone'), { unit: 'Phones', size: 'third' }),
        bars('Groups came from', null, o('moved'), { label: title, unit: 'Times', size: 'third' }), bars('What they did next', null, o('next'), { unit: 'Times', size: 'third' }), bars('Presses on the site', 'Play and Details, and where they were', o('click'), { unit: 'Presses', size: 'third' }),
        bars('Smoothness on computers', 'Pictures a second, measured half a minute in', part(o('fps'), 'computer'), { order: FPS, unit: 'Times' }), bars('Time to load the page', 'Main screen. A game may still load its own things after this', part(o('load'), 'main'), { order: SPEED, unit: 'Times' }),
        boards(d, g), errors(d, g)];
    }],
    visitors: ['Visitors', (d, b) => {
      const people = (k, x = d) => sum(x.daily('people', { key: k })), back = d.at('visit', 'returning'), all = d.total('visit');
      return [tiles(tile('Visitors a day', perDay(d, people('day')), perDay(b, people('day', b))), tile('Visitors, each week added up', people('week'), people('week', b)), tile('Visitors, each month added up', people('month'), people('month', b)), tile('Visits by people who came before', all ? 100 * back / all : 0, b.total('visit') ? 100 * b.at('visit', 'returning') / b.total('visit') : null, { show: (n) => Math.round(n) + '%' }), tile('Visits with a second page', all ? 100 * d.at('deep', 2) / all : 0, b.total('visit') ? 100 * b.at('deep', 2) / b.total('visit') : null, { show: (n) => Math.round(n) + '%' })),
        lines('New and returning', 'Visits. “Returning” means this browser came before, within 13 months', [['New', d.daily('visit', { key: 'new' })], ['Returning', d.daily('visit', { key: 'returning' })]]), cohorts(d),
        bars('How long until they return', null, d.of('back'), { unit: 'Visits', order: ['same day', '1 day', '2 to 3 days', '4 to 7 days', '8 to 14 days', '15 to 30 days', 'over 30 days'] }), staying('Pages in one visit', 'Share of visits with at least this many', d.of('deep'), all, [2, 3, 5, 10, 20], () => 'pages'),
        bars('Where visits come from', null, d.of('source'), { unit: 'Visits', label: (k) => (k === 'direct' ? 'Direct, or not told' : k) }), bars('Campaigns', 'Links with utm_source / utm_medium / utm_campaign', d.of('campaign'), { unit: 'Visits' }),
        bars('Countries', 'From the network, by internet address', d.of('country'), { unit: 'Visits', label: region }), bars('Languages', null, d.of('lang'), { unit: 'Visits', label: tongue }),
        bars('Devices', null, d.of('device'), { unit: 'Visits', size: 'third' }), bars('Systems', null, d.of('os'), { unit: 'Visits', size: 'third' }), bars('Browsers', null, d.of('browser'), { unit: 'Visits', size: 'third' }),
        bars('Window width', 'In pixels', d.of('screen'), { unit: 'Visits', order: ['under 480', '480 to 767', '768 to 1199', '1200 to 1919', '1920 or more'] }), weekHours(d.of('when'))];
    }],
    pages: ['Pages', (d) => {
      const views = new Map(d.of('view')), entry = new Map(d.of('entry')), stay = new Map(d.of('pagestay')), deep = new Map(d.of('scroll')), out = new Map(); for (const [k, n] of d.of('flow')) { const a = k.split('>')[0]; out.set(a, (out.get(a) || 0) + n); }
      const share = (p, m, k) => { const n = m.get(`${p}:${k}`); return { v: n ? Math.round(100 * n / views.get(p)) : 0, t: pct(n || 0, views.get(p)) }; };
      return [card('Every page', 'Last page: the visit went no further in that tab. Time and depth are shares of its views; games have their own dashboard', { size: 'wide', cols: ['Page', 'Views', 'First page of a visit', 'Last page', 'Read 10 s', 'Read 1 min', 'Seen to the middle', 'Seen to the end'], rows: [...views].map(([p, n]) => { const site = !/^(play|phone):/.test(p), last = Math.max(0, n - (out.get(p) || 0)); return [pageName(p), n, entry.get(p) || 0, { v: Math.round(100 * last / n), t: pct(last, n) }, ...(site ? [share(p, stay, 10), share(p, stay, 60), share(p, deep, 50), share(p, deep, 100)] : [null, null, null, null])]; }) }),
        card('From page to page', 'The most common steps', { cols: ['From', 'To', 'Times'], rows: d.of('flow').slice(0, 200).map(([k, n]) => [...k.split('>').map(pageName), n]) }), bars('Presses on Play and Details', 'All games, by where the button was', d.of('click', null), { unit: 'Presses' }),
        bars('Other presses', 'Menu, footer and buttons', d.of('click'), { unit: 'Presses' }), bars('Filters ticked', null, d.of('filter'), { unit: 'Times' }),
        bars('Searches on the front page', 'What was typed is never sent', d.of('search'), { unit: 'Searches', size: 'third' }), bars('Sorting', null, d.of('sort'), { unit: 'Times', size: 'third', label: (k) => ({ picks: 'Random', new: 'Newest', name: 'Name' }[k] || k) }), bars('Room codes typed', null, d.of('join'), { unit: 'Times', size: 'third' }),
        bars('Time to load a page', null, part(d.of('load'), 'site'), { order: SPEED, unit: 'Pages' }), bars('Main picture or text on screen', 'Largest Contentful Paint. Good: 2.5 s or less. Slow: over 4 s', d.of('lcp'), { order: ['good', 'middling', 'slow'], unit: 'Pages' })];
    }],
    players: ['Accounts', (d, b) => {
      const p = d.players, n = sum(p.new, (x) => x[1]);
      return [tiles(tile('Players', p.total), tile('New in these days', n, sum(b.players.new, (x) => x[1])), tile('Saved a game, last 7 days', p.active7), tile('Saved a game, last 30 days', p.active30), tile('Playing now', p.now), tile('Friendships', p.friendships), tile('Requests waiting', p.waiting), tile('Blocks', p.blocks), tile('Show friends what they play', p.total ? 100 * p.visible / p.total : 0, null, { show: (x) => Math.round(x) + '%' }), tile('Take friend requests', p.total ? 100 * p.asks / p.total : 0, null, { show: (x) => Math.round(x) + '%' }), tile('Marked as cheaters', p.cheaters)),
        lines('New players', 'Accounts that picked a player name', [['New players', d.line((put) => p.new.forEach(([day, k]) => put(day, k)))]]),
        bars('Players with a save, by game', 'Of all time', p.games.sort((x, y) => y[1] - x[1]), { label: title, unit: 'Players', whole: p.total || null, most: 21 }), bars('Different games saved by one player', 'Of all time', p.variety.sort((x, y) => x[0] - y[0]).map(([k, v]) => [String(k), v]), { unit: 'Players', label: (k) => (k === '1' ? '1 game' : `${k} games`) }), boards(d)];
    }],
    health: ['Health', (d, b) => {
      const E = (x) => sum(x.errors, (e) => e[3]), open = d.reports.filter((r) => !r.done).length, slow = (x) => { const f = x.of('fps', null), a = sum(f, (k) => k[1]); return a ? 100 * sum(f.filter(([k]) => /20 to 29|under 20/.test(k)), (k) => k[1]) / a : 0; };
      return [tiles(tile('Errors', E(d), E(b), { more: false }), tile('Bug reports', d.reports.length, b.reports.length, { more: null }), tile('Reports not marked done', open), tile('Games under 30 pictures a second', slow(d), slow(b), { more: false, show: (x) => Math.round(x) + '%' }), tile('Phones that lost the main screen', d.total('trouble', null), b.total('trouble', null), { more: false })),
        lines('Errors', 'Only from people who said yes to error reports', [['Errors', d.line((put) => d.errors.forEach((e) => put(e[0], e[3])))]]), errors(d),
        card('Bug reports', 'Newest first. Mark one done in the Table Editor of Supabase, couchcoop_reports', { size: 'wide', cols: ['When', 'Game', 'Where', 'About', 'What they wrote', 'Done'], rows: d.reports.map((r) => [r.at.slice(0, 16).replace('T', ' '), title(r.game), { main: 'Main screen', phone: 'Phone', site: 'Site' }[r.page], r.kind, h('div', {}, r.what || '(nothing written)', r.details && h('details', {}, h('summary', {}, 'Details'), h('pre', {}, r.details))), r.done ? 'Yes' : 'No']) }),
        smooth(d), ...['computer', 'phone', 'tablet'].map((k) => bars(`Smoothness: ${k}`, 'Pictures a second on the main screen', part(d.of('fps', null), k), { order: FPS, unit: 'Times', size: 'third' })),
        bars('Loading a game', 'The page itself, main screen', part(d.of('load', null), 'main'), { order: SPEED, unit: 'Times' }), bars('Loading a phone controller', null, part(d.of('load', null), 'phone'), { order: SPEED, unit: 'Times' })];
    }],
  };
  const GC = ['Game', 'Opened', 'Played', 'Stayed', 'Hours', 'Minutes each time', 'Rooms', 'Joined', 'Rounds', 'Rounds each time', 'Arrived from another game', 'Errors', 'Bug reports'];
  const errors = (d, g) => { const m = new Map(); for (const [day, of, what, n] of d.errors) if (!g || of === g) { const k = of + '\n' + what, x = m.get(k) || [title(of), what, 0, day]; x[2] += n; if (day > x[3]) x[3] = day; m.set(k, x); } return card('What went wrong', 'Most common first', { size: 'wide', cols: ['Game', 'Error and where in the code', 'Times', 'Last day'], rows: [...m.values()].sort((x, y) => y[2] - x[2]) }); };
  const boards = (d, g) => card('Leaderboards', 'Of all time. Typical is the middle score. Without the cheaters’ scores', { size: 'wide', cols: ['Game', 'Board', 'Players', 'This week', 'Best', 'Typical', 'Allowed up to', 'Unit'], rows: d.boards.filter((x) => !g || x.game === g).map((x) => [title(x.game), x.title, x.players, x.week, x.best, x.middle, x.max, x.unit]) });
  const smooth = (d) => { const ids = [...d.by('fps').keys()]; return card('Smoothness by game', 'Share of times it ran at each speed, all devices, main screen', { size: 'wide', cols: ['Game', 'Measured', ...FPS], rows: ids.map((g) => { const f = merge(d.of('fps', g), (k) => k.split(':')[1]), a = sum(f, (x) => x[1]); return [title(g), a, ...FPS.map((k) => { const n = f.find((x) => x[0] === k)?.[1] || 0; return { v: Math.round(100 * n / a), t: pct(n, a) }; })]; }) }); };
  function cohorts(d) {
    const m = new Map(); for (const [k, n] of d.cohorts) { const [w, i] = k.split('+'); if (!/^\d{4}-\d\d-\d\d$/.test(w)) continue; if (!m.has(w)) m.set(w, []); m.get(w)[+i] = n; }
    const weeks = [...m.keys()].sort().slice(-16).filter((w) => m.get(w)[0]), most = Math.min(12, Math.max(0, ...weeks.map((w) => m.get(w).length - 1))), C2 = [...Array(most + 1).keys()];
    return card('Who comes back', 'People by the week of their first visit, and the share that came again in the weeks after. Last half year', { size: 'wide', cols: ['First visit in the week of', 'People', ...C2.slice(1).map((i) => `Week ${i}`)], rows: weeks.map((w) => [w, m.get(w)[0], ...C2.slice(1).map((i) => { const gone = Date.parse(shift(w, i * 7)) > Date.now(); return gone ? null : Math.round(100 * (m.get(w)[i] || 0) / m.get(w)[0]); })]),
      view: () => h('div.scroll', {}, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'First visit in the week of'), h('th.n', {}, 'People'), C2.slice(1).map((i) => h('th.n', {}, `Week ${i}`)))), h('tbody', {}, weeks.map((w) => h('tr', {}, h('td', {}, nice(w)), h('td.n', {}, num(m.get(w)[0])), C2.slice(1).map((i) => { if (Date.parse(shift(w, i * 7)) > Date.now()) return h('td'); const s = (m.get(w)[i] || 0) / m.get(w)[0]; return h('td.h', { style: `--a:${Math.min(.6, s * 1.2)}` }, Math.round(100 * s) + '%'); })))))) });
  }

  // ------------------------------------------------------------------ the page
  const tab = () => (pages[location.hash.slice(1)] ? location.hash.slice(1) : 'overview');
  function draw() {
    for (const a of $('tabs').children) if (a.hash === '#' + tab()) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    draw.bar(); unhint(); if (now) $('main').replaceChildren(...pages[tab()][1](now, before));
  }
  draw.bar = () => {
    const set = (r) => { range = r; try { localStorage.setItem('stats.range', JSON.stringify(r)); } catch (e) { /* */ } load(); }, [a, b] = span();
    const day = (name, v, k) => h('label', {}, name, h('input', { type: 'date', value: v, max: iso(new Date()), onchange: (e) => { const r = { days: 0, from: a, to: b, [k]: e.target.value || v }; if (r.from > r.to) r[k === 'from' ? 'to' : 'from'] = r[k]; if (length([r.from, r.to]) > 366) r.from = shift(r.to, -365); set(r); } }));
    const pick = tab() === 'game' && h('select', { 'aria-label': 'Game', onchange: (e) => { game = e.target.value; draw(); } }, Object.entries(NAMES).sort((x, y) => x[1].localeCompare(y[1])).map(([id, t]) => h('option', { value: id, selected: id === game ? '' : null }, t)));
    $('bar').replaceChildren(...[[1, 'Today'], [7, '7 days'], [30, '30 days'], [90, '90 days'], [365, 'A year']].map(([n, t]) => h('button', { type: 'button', 'aria-pressed': String(range.days === n), onclick: () => set({ days: n }) }, t)), day('From', a, 'from'), day('to', b, 'to'), pick || '', h('span.gap'),
      h('button', { type: 'button', onclick: () => { location.search = EXAMPLE ? '' : '?example'; } }, EXAMPLE ? 'Show the real data' : 'Example data'), h('button', { type: 'button', onclick: load }, 'Refresh'));
  };
  $('tabs').append(...Object.entries(pages).map(([id, [name]]) => h('a', { href: '#' + id }, name)));
  addEventListener('hashchange', () => { draw(); scrollTo(0, 0); });
  setInterval(() => { if (!document.hidden && range.days && !$('main').contains(document.activeElement)) load(); }, 300000);   // fresh numbers every five minutes
  draw.bar(); load();
})();
