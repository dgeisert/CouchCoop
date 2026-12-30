-- MADE BY `npm run sql`. Edit platform.sql or games.json instead.
-- The Couch Coop database: names, saves, friends, presence, leaderboards and play counts.
-- `npm run sql` joins this file with the games and boards in games.json and writes supabase/setup.sql. Run that one.
-- Safe to run again at any time. Accounts are the Supabase project's own (auth.users), shared with Jamference. Everything
-- here is named couchcoop_*, and nothing that is already in the project is changed.
--
-- No table can be reached directly: row level security is on, with no policies and no grants. The site only calls the
-- functions below. Each one acts for the signed-in player (auth.uid()) and returns only what that player may see.
begin;

-- ------------------------------------------------------------------------------------------------ tables
create table if not exists public.couchcoop_games (id text primary key);
-- one row per game, day and kind: no visitor is ever recorded
create table if not exists public.couchcoop_plays (
  game  text not null references public.couchcoop_games (id),
  day   date not null default (now() at time zone 'utc')::date,
  kind  text not null check (kind in ('open', 'join')),
  count bigint not null default 0,
  primary key (game, day, kind)
);
-- A player. Made when they pick a name and confirm they are 13 or older. Deleting it deletes everything of theirs below.
create table if not exists public.couchcoop_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name    text not null check (name ~ '^[A-Za-z0-9][A-Za-z0-9 _.-]{0,18}[A-Za-z0-9]$'),
  created_at timestamptz not null default now()
);
alter table public.couchcoop_profiles add column if not exists agreed_at timestamptz;          -- 13 or older, and the Terms
alter table public.couchcoop_profiles add column if not exists visible boolean not null default true; -- friends see when they play
create unique index if not exists couchcoop_profiles_name on public.couchcoop_profiles (lower(name));

create table if not exists public.couchcoop_saves (
  user_id uuid not null references public.couchcoop_profiles (user_id) on delete cascade,
  game text not null references public.couchcoop_games (id),
  slot text not null default '' check (slot ~ '^[a-z0-9-]{0,16}$'),
  data jsonb not null check (jsonb_typeof(data) = 'object' and length(data::text) <= 24000),
  rev  integer not null default 1,
  at   timestamptz not null default now(),
  primary key (user_id, game, slot)
);

-- asked: a asked b. friends: b said yes. blocked: a blocked b (and b is never told).
create table if not exists public.couchcoop_friends (
  a uuid not null references public.couchcoop_profiles (user_id) on delete cascade,
  b uuid not null references public.couchcoop_profiles (user_id) on delete cascade,
  state text not null check (state in ('asked', 'friends', 'blocked')),
  at timestamptz not null default now(),
  primary key (a, b), check (a <> b)
);
create index if not exists couchcoop_friends_b on public.couchcoop_friends (b, state);

-- What a player is doing now. One row each, overwritten; it counts for 90 seconds.
create table if not exists public.couchcoop_presence (
  user_id uuid primary key references public.couchcoop_profiles (user_id) on delete cascade,
  game text not null references public.couchcoop_games (id),
  code text not null default '' check (code ~ '^[A-Z]{0,8}$'),
  state text not null check (state in ('lobby', 'invite', 'playing')),
  at timestamptz not null default now()
);

create table if not exists public.couchcoop_boards (
  game text not null references public.couchcoop_games (id),
  board text not null,
  title text not null,
  unit text not null,
  max_score integer not null check (max_score > 0),   -- anything above this is refused
  sort integer not null default 0,
  primary key (game, board)
);
create table if not exists public.couchcoop_scores (  -- each player's best on each board
  game text not null,
  board text not null,
  user_id uuid not null references public.couchcoop_profiles (user_id) on delete cascade,
  score integer not null,
  at timestamptz not null default now(),
  primary key (game, board, user_id),
  foreign key (game, board) references public.couchcoop_boards (game, board)
);
create index if not exists couchcoop_scores_top on public.couchcoop_scores (game, board, score desc, at);

do $$ declare t text; begin
  foreach t in array array['games', 'plays', 'profiles', 'saves', 'friends', 'presence', 'boards', 'scores'] loop
    execute format('alter table public.couchcoop_%s enable row level security', t);
    execute format('revoke all on public.couchcoop_%s from public, anon, authenticated', t);
  end loop;
end $$;

-- ------------------------------------------------------------------------------------------------ helpers
create or replace function public.couchcoop__me() returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if not exists (select 1 from public.couchcoop_profiles where user_id = auth.uid()) then raise exception 'Pick a player name on your account page first.'; end if;
  return auth.uid();
end $$;
create or replace function public.couchcoop__find(p_name text) returns uuid
language sql stable security definer set search_path = '' as $$
  select user_id from public.couchcoop_profiles where lower(name) = lower(trim(regexp_replace(p_name, '\s+', ' ', 'g')));
$$;
create or replace function public.couchcoop__friends(p_me uuid) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select case when a = p_me then b else a end from public.couchcoop_friends where state = 'friends' and p_me in (a, b);
$$;

-- ------------------------------------------------------------------------------------------------ play counts
create or replace function public.couchcoop_count_play(p_game text, p_kind text) returns void
language sql security definer set search_path = '' as $$
  insert into public.couchcoop_plays as t (game, kind, count)
  select g.id, p_kind, 1 from public.couchcoop_games g where g.id = p_game and p_kind in ('open', 'join')
  on conflict (game, day, kind) do update set count = t.count + 1;
$$;

-- ------------------------------------------------------------------------------------------------ the player
drop function if exists public.couchcoop_set_name(text);
drop function if exists public.couchcoop_my_name();
create or replace function public.couchcoop_me() returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('name', name, 'visible', visible) from public.couchcoop_profiles where user_id = auth.uid();
$$;
create or replace function public.couchcoop_set_name(p_name text, p_agreed boolean default false) returns text
language plpgsql security definer set search_path = '' as $$
declare n text := trim(regexp_replace(p_name, '\s+', ' ', 'g')); plain text;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  plain := translate(regexp_replace(lower(n), '[ _.-]', '', 'g'), '013457', 'oieast');
  if plain ~ '(fuck|cunt|nigg|fagg|retard|rapist|hitler|paedo|pedophil|slut|whore|wank|kike|tranny)' then raise exception 'Please pick a different name.'; end if;
  if replace(plain, 'l', 'i') ~ '^(admin|administrator|moderator|support|officiai|couchcoop|jamference|storymachine|storymachineai)$' then raise exception 'That name is reserved.'; end if;
  if not exists (select 1 from public.couchcoop_profiles where user_id = auth.uid() and agreed_at is not null) and not coalesce(p_agreed, false) then
    raise exception 'Confirm that you are 13 or older and accept the Terms.'; end if;
  insert into public.couchcoop_profiles as p (user_id, name, agreed_at) values (auth.uid(), n, now())
  on conflict (user_id) do update set name = excluded.name, agreed_at = coalesce(p.agreed_at, excluded.agreed_at);
  return n;
exception
  when unique_violation then raise exception 'That name is taken.';
  when check_violation or not_null_violation then raise exception 'Use 2 to 20 letters, numbers, spaces, dots, dashes or underscores.';
end $$;
create or replace function public.couchcoop_set_visible(p_visible boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.couchcoop__me();
begin
  update public.couchcoop_profiles set visible = coalesce(p_visible, false) where user_id = me;
  if not coalesce(p_visible, false) then delete from public.couchcoop_presence where user_id = me; end if;
end $$;
-- Everything Couch Coop holds about the player, for the download on the account page.
create or replace function public.couchcoop_export() returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'profile', (select json_build_object('name', name, 'created_at', created_at, 'agreed_at', agreed_at, 'friends_see_when_i_play', visible) from public.couchcoop_profiles where user_id = auth.uid()),
    'saves', (select coalesce(json_agg(json_build_object('game', game, 'slot', slot, 'data', data, 'saved_at', at)), '[]') from public.couchcoop_saves where user_id = auth.uid()),
    'scores', (select coalesce(json_agg(json_build_object('game', game, 'board', board, 'score', score, 'at', at)), '[]') from public.couchcoop_scores where user_id = auth.uid()),
    'friends', (select coalesce(json_agg(json_build_object('name', p.name, 'state', case when f.state = 'asked' and f.b = auth.uid() then 'asked you' else f.state end, 'since', f.at)), '[]')
      from public.couchcoop_friends f join public.couchcoop_profiles p on p.user_id = case when f.a = auth.uid() then f.b else f.a end
      where f.a = auth.uid() or (f.b = auth.uid() and f.state <> 'blocked')),
    'playing_now', (select json_build_object('game', game, 'state', state, 'at', at) from public.couchcoop_presence where user_id = auth.uid()));
$$;
-- Deletes everything of the player's in Couch Coop. The sign-in stays, because Jamference uses it too.
create or replace function public.couchcoop_leave() returns void
language sql security definer set search_path = '' as $$
  delete from public.couchcoop_profiles where user_id = auth.uid();
$$;

-- ------------------------------------------------------------------------------------------------ saves
create or replace function public.couchcoop_save_load(p_game text, p_slot text default '') returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('data', data, 'rev', rev, 'at', at) from public.couchcoop_saves where user_id = auth.uid() and game = p_game and slot = p_slot;
$$;
-- Stores a save if p_rev is the version the device last saw (0 = none). Otherwise another device was first: returns
-- { ok: false } with that newer save, and the device joins the two and tries again.
create or replace function public.couchcoop_save_store(p_game text, p_slot text, p_data jsonb, p_rev integer) returns json
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.couchcoop__me(); r integer; s record;
begin
  if (select count(*) from public.couchcoop_saves where user_id = me and game = p_game and slot <> p_slot) >= 5 then raise exception 'This game has too many save slots.'; end if;
  if coalesce(p_rev, 0) = 0 then
    insert into public.couchcoop_saves (user_id, game, slot, data) values (me, p_game, p_slot, p_data) on conflict do nothing returning rev into r;
  else
    update public.couchcoop_saves set data = p_data, rev = rev + 1, at = now() where user_id = me and game = p_game and slot = p_slot and rev = p_rev returning rev into r;
  end if;
  if r is not null then return json_build_object('ok', true, 'rev', r); end if;
  select * into s from public.couchcoop_saves where user_id = me and game = p_game and slot = p_slot;
  return json_build_object('ok', false, 'data', coalesce(s.data, '{}'), 'rev', coalesce(s.rev, 0), 'at', s.at);
exception when check_violation or foreign_key_violation then raise exception 'That save cannot be stored.';
end $$;

-- ------------------------------------------------------------------------------------------------ friends
create or replace function public.couchcoop_friend_list() returns json
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.couchcoop__me();
begin
  return json_build_object(
    'friends', (select coalesce(json_agg(json_build_object('name', p.name, 'game', n.game, 'state', n.state,
        'code', case when n.state in ('lobby', 'invite') then n.code end) order by n.at is null, lower(p.name)), '[]')
      from public.couchcoop__friends(me) f(id) join public.couchcoop_profiles p on p.user_id = f.id
      left join public.couchcoop_presence n on n.user_id = f.id and p.visible and n.at > now() - interval '90 seconds'),
    'asked_me', (select coalesce(json_agg(p.name order by f.at), '[]') from public.couchcoop_friends f join public.couchcoop_profiles p on p.user_id = f.a where f.b = me and f.state = 'asked'
      and not exists (select 1 from public.couchcoop_friends x where x.a = me and x.b = f.a and x.state = 'blocked')),
    'asked', (select coalesce(json_agg(p.name order by f.at), '[]') from public.couchcoop_friends f join public.couchcoop_profiles p on p.user_id = f.b where f.a = me and f.state = 'asked'),
    'blocked', (select coalesce(json_agg(p.name order by f.at), '[]') from public.couchcoop_friends f join public.couchcoop_profiles p on p.user_id = f.b where f.a = me and f.state = 'blocked'));
end $$;
-- Returns 'friends' if they had already asked you, else 'asked'. Someone who blocked you looks the same as anyone else.
create or replace function public.couchcoop_friend_ask(p_name text) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.couchcoop__me(); them uuid := public.couchcoop__find(p_name);
begin
  if them is null then raise exception 'No player has that name.'; end if;
  if them = me then raise exception 'That is you.'; end if;
  delete from public.couchcoop_friends where a = me and b = them and state = 'blocked';
  update public.couchcoop_friends set state = 'friends', at = now() where a = them and b = me and state = 'asked';
  if found or exists (select 1 from public.couchcoop_friends where state = 'friends' and ((a = me and b = them) or (a = them and b = me))) then
    delete from public.couchcoop_friends where a = me and b = them and state = 'asked'; return 'friends'; end if;
  if (select count(*) from public.couchcoop_friends where a = me and state = 'asked') >= 50 then raise exception 'Too many unanswered requests. Wait for some answers first.'; end if;
  if (select count(*) from public.couchcoop__friends(me)) >= 300 then raise exception 'Your friends list is full.'; end if;
  insert into public.couchcoop_friends (a, b, state) values (me, them, 'asked') on conflict do nothing;
  return 'asked';
end $$;
create or replace function public.couchcoop_friend_answer(p_name text, p_yes boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.couchcoop__me(); them uuid := public.couchcoop__find(p_name);
begin
  if p_yes then update public.couchcoop_friends set state = 'friends', at = now() where a = them and b = me and state = 'asked';
  else delete from public.couchcoop_friends where a = them and b = me and state = 'asked'; end if;
end $$;
-- Ends a friendship, or takes back a request.
create or replace function public.couchcoop_friend_remove(p_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.couchcoop__me(); them uuid := public.couchcoop__find(p_name);
begin
  delete from public.couchcoop_friends where (a = me and b = them and state in ('asked', 'friends')) or (a = them and b = me and state = 'friends');
end $$;
create or replace function public.couchcoop_block(p_name text, p_blocked boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.couchcoop__me(); them uuid := public.couchcoop__find(p_name);
begin
  if them is null or them = me then raise exception 'No player has that name.'; end if;
  if not p_blocked then delete from public.couchcoop_friends where a = me and b = them and state = 'blocked'; return; end if;
  delete from public.couchcoop_friends where a = them and b = me and state in ('asked', 'friends');
  insert into public.couchcoop_friends (a, b, state) values (me, them, 'blocked') on conflict (a, b) do update set state = 'blocked', at = now();
end $$;
-- What the player is doing: 'lobby' (a public game friends can join), 'invite' (friends were invited), 'playing', or null to stop.
create or replace function public.couchcoop_set_presence(p_game text, p_code text, p_state text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.couchcoop__me();
begin
  if p_state is null then delete from public.couchcoop_presence where user_id = me; return; end if;
  if not (select visible from public.couchcoop_profiles where user_id = me) then return; end if;
  insert into public.couchcoop_presence (user_id, game, code, state) values (me, p_game, coalesce(p_code, ''), p_state)
  on conflict (user_id) do update set game = excluded.game, code = excluded.code, state = excluded.state, at = now();
exception when check_violation or foreign_key_violation then raise exception 'Not a valid game.';
end $$;

-- ------------------------------------------------------------------------------------------------ leaderboards
-- Saves a score if it beats the player's best. Returns their best, or null if they have not picked a name.
create or replace function public.couchcoop_submit_score(p_game text, p_board text, p_score integer) returns integer
language plpgsql security definer set search_path = '' as $$
declare best integer; top integer;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if not exists (select 1 from public.couchcoop_profiles where user_id = auth.uid()) then return null; end if;
  select max_score into top from public.couchcoop_boards where game = p_game and board = p_board;
  if top is null or p_score is null or p_score < 1 or p_score > top then raise exception 'Not a valid score.'; end if;
  insert into public.couchcoop_scores as s (game, board, user_id, score) values (p_game, p_board, auth.uid(), p_score)
  on conflict (game, board, user_id) do update set score = excluded.score, at = now() where excluded.score > s.score;
  select score into best from public.couchcoop_scores where game = p_game and board = p_board and user_id = auth.uid();
  return best;
end $$;
-- The boards of one game (or of every game), each with its best players and the caller's own place. Names and scores only.
drop function if exists public.couchcoop_leaderboards();
create or replace function public.couchcoop_leaderboards(p_game text default null, p_friends boolean default false, p_top integer default 10) returns json
language sql stable security definer set search_path = '' as $$
  with who as (select auth.uid() as id union select public.couchcoop__friends(auth.uid())),
  ranked as (
    select s.game, s.board, s.user_id, s.score, p.name, rank() over (partition by s.game, s.board order by s.score desc) as place, row_number() over (partition by s.game, s.board order by s.score desc, s.at) as n
    from public.couchcoop_scores s join public.couchcoop_profiles p using (user_id)
    where (p_game is null or s.game = p_game) and (not p_friends or s.user_id in (select id from who)))
  select coalesce(json_agg(json_build_object('game', b.game, 'board', b.board, 'title', b.title, 'unit', b.unit,
    'top', (select coalesce(json_agg(json_build_object('place', r.place, 'name', r.name, 'score', r.score, 'me', r.user_id is not distinct from auth.uid()) order by r.n), '[]') from ranked r where r.game = b.game and r.board = b.board and r.n <= least(greatest(p_top, 1), 100)),
    'me', (select json_build_object('place', r.place, 'score', r.score) from ranked r where r.game = b.game and r.board = b.board and r.user_id = auth.uid())
  ) order by b.game, b.sort), '[]') from public.couchcoop_boards b where p_game is null or b.game = p_game;
$$;

-- ------------------------------------------------------------------------------------------------ who may call what
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig, p.proname as name from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'couchcoop\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if f.name not like 'couchcoop\_\_%' then execute format('grant execute on function %s to authenticated', f.sig); end if;
    if f.name in ('couchcoop_count_play', 'couchcoop_leaderboards') then execute format('grant execute on function %s to anon', f.sig); end if;
  end loop;
end $$;

commit;

-- ------------------------------------------------------------------------------------------------ games and boards (from games.json)
begin;
insert into public.couchcoop_games (id) values
  ('snowball'),
  ('meowy'),
  ('survivor')
on conflict do nothing;
insert into public.couchcoop_boards (game, board, title, unit, max_score, sort) values
  ('snowball', 'battle-3', '3 minute battle', 'points', 1500, 1),
  ('snowball', 'battle-5', '5 minute battle', 'points', 2500, 2),
  ('snowball', 'battle-8', '8 minute battle', 'points', 4000, 3),
  ('snowball', 'wins', 'Battles won', 'wins', 100000, 4),
  ('snowball', 'flags', 'Flags captured', 'flags', 100000, 5),
  ('snowball', 'hill', 'Longest hold of the hill', 'points', 5000, 6),
  ('meowy', 'stars', 'Total stars', 'stars', 120, 1),
  ('survivor', 'floor', 'Deepest floor', 'floors', 500, 1),
  ('survivor', 'kills', 'Most monsters in one run', 'monsters', 200000, 2)
on conflict (game, board) do update set title = excluded.title, unit = excluded.unit, max_score = excluded.max_score, sort = excluded.sort;
commit;
