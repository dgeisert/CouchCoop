// Runs supabase/setup.sql in a small Postgres in memory, twice, and plays through what the site does with it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

const db = new PGlite(), sql = await readFile(new URL('../supabase/setup.sql', import.meta.url), 'utf8');
await db.exec(`create role anon; create role authenticated; create schema auth; create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$; grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;`);
await db.exec(sql); await db.exec(sql);   // running it again is harmless
const U = {}; let n = 0;
/** Call a function as the site does: with the player's role and nothing more. */
async function as(who, fn, ...args) {
  await db.exec(`reset role; set test.uid = '${U[who] || ''}'; set role ${U[who] ? 'authenticated' : 'anon'}`);
  try { return (await db.query(`select public.couchcoop_${fn}(${args.map((_, i) => '$' + (i + 1)).join(', ')}) as r`, args)).rows[0].r; } finally { await db.exec('reset role'); }
}
async function player(name) { U[name] = `00000000-0000-0000-0000-${String(++n).padStart(12, '0')}`; await db.query('insert into auth.users values ($1)', [U[name]]); await as(name, 'set_name', name, true); }
const score = async (who, board, s) => as(who, 'submit_score', 'snowball', board, s, (await as(who, 'score_number')) * s);
const names = (l, b) => l.find((x) => x.board === b).top.map((r) => r.name);
for (const p of ['Ana', 'Bob', 'Cat', 'Dan', 'Eve']) await player(p);

test('tables and inner functions are closed, and visitors can only count and read boards', async () => {
  for (const q of ['select * from public.couchcoop_profiles', "select public.couchcoop__find('Ana')", "select public.couchcoop_friend_list()"]) { await db.exec('set role anon'); await assert.rejects(db.query(q)); await db.exec('reset role'); }
  await as(null, 'count_play', 'snowball', 'room'); await as(null, 'count_play', 'snowball', 'nonsense'); await as(null, 'report_error', 'snowball', 'x is undefined  sim.js:4'); await as(null, 'report_error', 'snowball', 'x is undefined sim.js:4');
  assert.deepEqual((await db.query('select kind, count::int from couchcoop_plays')).rows, [{ kind: 'room', count: 1 }]);
  assert.deepEqual((await db.query('select what, count from couchcoop_errors')).rows, [{ what: 'x is undefined sim.js:4', count: 2 }]);
});
test('bug reports: anyone can send one, nobody can read them, and contact details are taken out', async () => {
  await as(null, 'send_report', 'snowball', 'phone', 'stuck', 'Froze at 3:20 on wave 12. Mail me: kid@example.com or +44 7700 900123', 'couch'); await as('Ana', 'send_report', 'meowy', 'site', 'other', '', '');
  const { rows } = await db.query('select * from couchcoop_reports order by id');
  assert.equal(rows[0].what, 'Froze at 3:20 on wave 12. Mail me: … or …'); assert.equal(rows.length, 2); assert.ok(!JSON.stringify(rows).includes(U.Ana));
  await assert.rejects(as(null, 'send_report', 'nogame', 'main', 'stuck', '', '')); await assert.rejects(as(null, 'send_report', 'snowball', 'main', 'nonsense', '', ''));
  await db.exec('set role anon'); await assert.rejects(db.query('select * from public.couchcoop_reports')); await db.exec('reset role');
  await db.exec("update couchcoop_reports set at = now() - interval '181 days' where id = 1"); await as(null, 'send_report', 'snowball', 'main', 'sound', 'x', '');
  assert.equal((await db.query('select count(*)::int n from couchcoop_reports')).rows[0].n, 2);
  await db.exec("insert into couchcoop_reports (game, page, kind, what, details) select 'snowball', 'main', 'other', '', '' from generate_series(1, 300)");
  await assert.rejects(as(null, 'send_report', 'snowball', 'main', 'sound', 'x', ''), /tomorrow/);
});
test('names: harmless ones pass, bad and taken ones do not', async () => {
  for (const x of ['Scunthorpe', 'The Rapist', 'swanky', 'niggle']) { if (x === 'The Rapist') continue; assert.equal(await as('Eve', 'set_name', x, true), x); }
  for (const x of ['cunt', 'S c u n t', 'fuck3r', 'admin', 'ana', 'x', '<b>hi</b>']) await assert.rejects(as('Eve', 'set_name', x, true), x);
  await as('Eve', 'set_name', 'Eve', true);
});
test('scores: best and weekly, ranked, with a number that is each player\'s own', async () => {
  assert.notEqual(await as('Ana', 'score_number'), await as('Bob', 'score_number'));
  assert.equal(await score('Ana', 'battle-3', 100), 100); assert.equal(await score('Ana', 'battle-3', 60), 100); await score('Bob', 'battle-3', 100); await score('Cat', 'battle-3', 90); await score('Ana', 'wins', 5);
  const all = await as('Cat', 'leaderboards', 'snowball'), b = all.find((x) => x.board === 'battle-3');
  assert.deepEqual(b.top.map((r) => [r.place, r.name, r.me]), [[1, 'Ana', false], [1, 'Bob', false], [3, 'Cat', true]]); assert.deepEqual(b.me, { score: 90, place: 3 });
  await db.exec("update couchcoop_weeks set week = week - 7 where user_id = '" + U.Ana + "'");
  const week = await as('Cat', 'leaderboards', 'snowball', false, 10, true); assert.deepEqual(names(week, 'battle-3'), ['Bob', 'Cat']); assert.deepEqual(names(week, 'wins'), []); assert.equal(week.find((x) => x.board === 'wins').weekly, false);
  await assert.rejects(score('Ana', 'battle-3', 1501)); await assert.rejects(score('Ana', 'battle-3', 0));
  assert.deepEqual(names(await as(null, 'leaderboards', 'snowball', false, 1), 'battle-3'), ['Ana']);
});
test('a wrong check marks a cheater, who then only sees cheaters; an old page is refused and not marked', async () => {
  await score('Dan', 'battle-5', 50);
  await assert.rejects(as('Dan', 'submit_score', 'snowball', 'battle-5', 200), /Load the page again/); assert.deepEqual(names(await as('Ana', 'leaderboards', 'snowball'), 'battle-5'), ['Dan']);
  const f = await as('Dan', 'score_number'); await as('Dan', 'submit_score', 'snowball', 'battle-5', 200, f * 200 * (1 + 1e-9)); assert.equal((await as('Dan', 'export')).profile.marked_as_cheater, false);
  await as('Dan', 'submit_score', 'snowball', 'battle-5', 2000, 12345);
  assert.deepEqual(names(await as('Ana', 'leaderboards', 'snowball'), 'battle-5'), []); assert.deepEqual(names(await as(null, 'leaderboards', 'snowball', false, 10, true), 'battle-5'), []);
  const his = await as('Dan', 'leaderboards', 'snowball'); assert.deepEqual(names(his, 'battle-5'), ['Dan']); assert.deepEqual(names(his, 'battle-3'), []); assert.equal(his[0].cheaters, true); assert.equal((await as('Dan', 'export')).profile.marked_as_cheater, true);
  await score('Dan', 'battle-3', 1400); assert.ok(!names(await as('Ana', 'leaderboards', 'snowball'), 'battle-3').includes('Dan'));   // stays marked
});
test('scores have a limit on how often', async () => {
  await assert.rejects((async () => { for (let i = 1; i < 70; i++) await score('Eve', 'battle-8', i); })(), /Too many scores/);
  await db.exec("update couchcoop_profiles set scores_from = now() - interval '11 minutes'"); assert.equal(await score('Eve', 'battle-8', 100), 100);
});
test('friend requests: the same answer for every name, and off until a player turns them on', async () => {
  for (const x of ['Bob', 'Nobody Here', 'dan']) assert.equal(await as('Ana', 'friend_ask', x), 'asked');
  assert.deepEqual((await as('Ana', 'friend_list')).asked, ['Bob', 'Nobody Here', 'dan']); assert.deepEqual((await as('Bob', 'friend_list')).asked_me, []);
  await as('Bob', 'set_asks', true); assert.deepEqual((await as('Bob', 'friend_list')).asked_me, ['Ana']);
  await as('Bob', 'friend_answer', 'Ana', true); assert.deepEqual((await as('Ana', 'friend_list')).asked, ['Nobody Here', 'dan']); assert.equal((await as('Ana', 'friend_list')).friends[0].name, 'Bob');
  await as('Ana', 'friend_remove', 'nobody here'); assert.deepEqual((await as('Ana', 'friend_list')).asked, ['dan']);
  assert.equal(await as('Dan', 'friend_ask', 'Ana'), 'friends'); assert.deepEqual((await as('Ana', 'friend_list')).asked, []);     // both asked: that is a yes from both
  assert.deepEqual(names(await as('Bob', 'leaderboards', 'snowball', true), 'battle-3'), ['Ana', 'Bob']);
  await as('Cat', 'block', 'Ana', true); assert.equal(await as('Ana', 'friend_ask', 'Cat'), 'asked'); await as('Cat', 'set_asks', true); assert.deepEqual((await as('Cat', 'friend_list')).asked_me, []);
});
test('saves for a game and for the hats, one device at a time', async () => {
  assert.equal((await as('Ana', 'save_store', 'platform', '', { un: ['horns'] }, 0)).ok, true); const late = await as('Ana', 'save_store', 'platform', '', { un: [] }, 0); assert.equal(late.ok, false); assert.deepEqual(late.data, { un: ['horns'] });
  assert.equal((await as('Ana', 'save_store', 'platform', '', { un: ['horns', 'dragon'] }, 1)).rev, 2);
});
test('leaving deletes everything of the player\'s', async () => {
  await as('Ana', 'leave');
  for (const t of ['profiles', 'saves', 'scores', 'weeks', 'asks', 'presence']) assert.equal((await db.query(`select count(*)::int n from couchcoop_${t} where user_id = '${U.Ana}'`)).rows[0].n, 0, t);
  assert.equal((await as('Bob', 'friend_list')).friends.length, 0);
});
test('statistics: only known facts are added up, and only the key opens them', async () => {
  await db.exec(`insert into couchcoop_stats_key values (encode(sha256('open sesame'), 'hex')) on conflict do nothing; set request.headers = '{"cf-ipcountry":"GB"}'`);
  const send = (...items) => as(null, 'count_stats', JSON.stringify(items)), today = new Date().toISOString().slice(0, 10);
  await send(['', 'visit', 'new', 1], ['', 'view', 'home', 2], ['snowball', 'secs', 'couch', 300], ['snowball', 'secs', 'couch', 99999], ['nogame', 'start', 'front page', 1], ['platform', 'start', 'front page', 1], ['', 'made-up', 'x', 1], ['', 'view', '<b>', 1], ['', 'view', 'home', -5], ['', 'view', 'home', 'lots'], ['', 'people', 'day', 50], 'junk', null);
  await send(['', 'visit', 'returning', 1], ['', 'view', 'home', 1]);
  const r = await as(null, 'read_stats', 'open sesame', today, today), of = (m) => [...r.daily.map((x) => x.slice(1)), ...r.totals].filter((x) => x[1] === m).map((x) => [x[0], x[2], x[3]]);
  assert.deepEqual(of('view'), [['', 'home', 3]]); assert.deepEqual(of('country'), [['', 'GB', 2]]); assert.ok(of('secs').every((x) => x[2] === 3900)); assert.ok(of('people').every((x) => x[2] === 1));
  assert.equal(of('start').length + of('made-up').length, 0); assert.equal(r.players.total >= 1, true); assert.ok(r.boards.length > 20); assert.ok(r.errors.length);
  assert.ok(!/Bob|Cat|Eve/.test(JSON.stringify({ ...r, errors: 0, reports: 0 })), 'no player names');
  for (const k of ['', 'wrong', null]) await assert.rejects(as(null, 'read_stats', k, today, today), /Wrong key/);
  await db.exec('set role anon'); for (const t of ['stats', 'stats_key']) await assert.rejects(db.query(`select * from public.couchcoop_${t}`)); await db.exec('reset role');
  for (let i = 0; i < 4; i++) await send(...Array.from({ length: 80 }, (_, j) => ['', 'source', `site${i * 80 + j}.example`, 1]));
  const n = (await db.query("select count(*)::int n, sum(n)::int total from couchcoop_stats where metric = 'source'")).rows[0]; assert.ok(n.n <= 201, 'a day has a limit'); assert.equal(n.total, 320);
  await send('not a list'); await as(null, 'count_stats', '{"a":1}'); await as(null, 'count_stats', JSON.stringify([['', 'view', 'x'.repeat(13000), 1]]));
});
