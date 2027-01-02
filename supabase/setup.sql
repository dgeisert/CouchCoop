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
-- one row per game, day and kind: no visitor is ever recorded. open, join: someone stayed 20 seconds. room: a room was opened.
-- seat: a player joined it. round: a round was finished. move: the group went on to another game
create table if not exists public.couchcoop_plays (
  game  text not null references public.couchcoop_games (id),
  day   date not null default (now() at time zone 'utc')::date,
  kind  text not null,
  count bigint not null default 0,
  primary key (game, day, kind)
);
do $$ begin
  alter table public.couchcoop_plays drop constraint if exists couchcoop_plays_kind_check;
  alter table public.couchcoop_plays add constraint couchcoop_plays_kind_check check (kind in ('open', 'join', 'room', 'seat', 'round', 'move'));
end $$;
-- What went wrong on people's screens, counted for each day: the text of the error and the line of code, nothing about the visitor.
create table if not exists public.couchcoop_errors (
  day   date not null default (now() at time zone 'utc')::date,
  game  text not null references public.couchcoop_games (id),
  what  text not null check (length(what) between 1 and 300),
  count integer not null default 1,
  primary key (day, game, what)
);
-- Statistics, only from people who said yes (public/stats.js). Totals for each day, one fact at a time: there is no visitor number, no
-- address and no time of day for a person, so two facts can never be joined into one visitor. game is '' for the site itself. Kept 25 months.
create table if not exists public.couchcoop_stats (
  day    date not null default (now() at time zone 'utc')::date,
  game   text not null default '',
  metric text not null,
  key    text not null check (length(key) between 1 and 80),
  n      bigint not null default 0,
  primary key (day, game, metric, key)
);
-- The fingerprint (SHA-256) of the key that opens the dashboards on David's own computer. The key itself is never stored here.
create table if not exists public.couchcoop_stats_key (hash text primary key check (hash ~ '^[0-9a-f]{64}$'));
-- Bug reports that players send from a pause screen or a game's page. Nothing says who sent one. Kept for 180 days.
-- Read them in the Table Editor, newest first, and tick `done` when one is dealt with.
create table if not exists public.couchcoop_reports (
  id      bigint generated always as identity primary key,
  at      timestamptz not null default now(),
  done    boolean not null default false,
  game    text not null references public.couchcoop_games (id),
  page    text not null check (page in ('main', 'phone', 'site')),
  kind    text not null check (kind in ('stuck', 'controls', 'connection', 'looks', 'sound', 'other')),
  what    text not null check (length(what) <= 1000),
  details text not null check (length(details) <= 2000)   -- the moment in the game, the browser, the screen, the site's version, errors
);
create index if not exists couchcoop_reports_at on public.couchcoop_reports (at);
-- A player. Made when they pick a name and confirm they are 13 or older. Deleting it deletes everything of theirs below.
create table if not exists public.couchcoop_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name    text not null check (name ~ '^[A-Za-z0-9][A-Za-z0-9 _.-]{0,18}[A-Za-z0-9]$'),
  created_at timestamptz not null default now()
);
alter table public.couchcoop_profiles add column if not exists agreed_at timestamptz;          -- 13 or older, and the Terms
alter table public.couchcoop_profiles add column if not exists visible boolean not null default true; -- friends see when they play
alter table public.couchcoop_profiles add column if not exists asks boolean not null default false;   -- other players may send friend requests
-- The score check: a random number for each player. A score must come with that number times the score; a wrong one marks the player
-- as a cheater, who is only on the cheaters' leaderboards and sees no others.
alter table public.couchcoop_profiles add column if not exists factor double precision not null default (1000 + random() * 9000);
alter table public.couchcoop_profiles add column if not exists cheater boolean not null default false;
alter table public.couchcoop_profiles add column if not exists scores_from timestamptz not null default now();   -- for the limit on how often scores may come
alter table public.couchcoop_profiles add column if not exists scores_n integer not null default 0;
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
-- The names a player has sent requests to, as they typed them, whether or not such a player exists: so the page never tells which names do.
create table if not exists public.couchcoop_asks (
  user_id uuid not null references public.couchcoop_profiles (user_id) on delete cascade,
  name text not null check (length(name) between 1 and 20),
  at timestamptz not null default now()
);
create unique index if not exists couchcoop_asks_one on public.couchcoop_asks (user_id, lower(name));
insert into public.couchcoop_asks (user_id, name, at) select f.a, p.name, f.at from public.couchcoop_friends f join public.couchcoop_profiles p on p.user_id = f.b where f.state = 'asked' on conflict do nothing;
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
alter table public.couchcoop_boards add column if not exists weekly boolean not null default true;   -- false for totals that only grow
create table if not exists public.couchcoop_scores (  -- each player's best on each board
  game text not null,
  board text not null,
  user_id uuid not null references public.couchcoop_profiles (user_id) on delete cascade,
  score integer not null,
  at timestamptz not null default now(),
  primary key (game, board, user_id),
  foreign key (game, board) references public.couchcoop_boards (game, board)
);
alter table public.couchcoop_scores add column if not exists cheat boolean not null default false;   -- the player's mark, here so that the index has it
drop index if exists public.couchcoop_scores_top;
create index if not exists couchcoop_scores_rank on public.couchcoop_scores (game, board, cheat, score desc, at);
create table if not exists public.couchcoop_weeks (  -- each player's best of each week (from Monday, UTC). Kept for eight weeks
  game text not null,
  board text not null,
  week date not null,
  user_id uuid not null references public.couchcoop_profiles (user_id) on delete cascade,
  score integer not null,
  cheat boolean not null default false,
  at timestamptz not null default now(),
  primary key (game, board, week, user_id),
  foreign key (game, board) references public.couchcoop_boards (game, board)
);
create index if not exists couchcoop_weeks_rank on public.couchcoop_weeks (game, board, week, cheat, score desc, at);

do $$ declare t text; begin
  foreach t in array array['games', 'plays', 'profiles', 'saves', 'friends', 'presence', 'boards', 'scores', 'weeks', 'asks', 'errors', 'reports', 'stats', 'stats_key'] loop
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
-- Both sides' notes of having asked the other: gone once they are friends.
create or replace function public.couchcoop__unask(p_a uuid, p_b uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.couchcoop_asks x using public.couchcoop_profiles p where lower(x.name) = lower(p.name) and ((x.user_id = p_a and p.user_id = p_b) or (x.user_id = p_b and p.user_id = p_a));
$$;
create or replace function public.couchcoop__friends(p_me uuid) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select case when a = p_me then b else a end from public.couchcoop_friends where state = 'friends' and p_me in (a, b);
$$;

-- ------------------------------------------------------------------------------------------------ play counts
create or replace function public.couchcoop_count_play(p_game text, p_kind text) returns void
language sql security definer set search_path = '' as $$
  insert into public.couchcoop_plays as t (game, kind, count)
  select g.id, p_kind, 1 from public.couchcoop_games g where g.id = p_game and g.id <> 'platform' and p_kind in ('open', 'join', 'room', 'seat', 'round', 'move')
  on conflict (game, day, kind) do update set count = t.count + 1;
$$;

create or replace function public.couchcoop_report_error(p_game text, p_what text) returns void
language plpgsql security definer set search_path = '' as $$
declare today date := (now() at time zone 'utc')::date; w text := left(regexp_replace(coalesce(p_what, ''), '\s+', ' ', 'g'), 300);
begin
  if w = '' or not exists (select 1 from public.couchcoop_games where id = p_game) then return; end if;
  update public.couchcoop_errors set count = count + 1 where day = today and game = p_game and what = w;
  if found then return; end if;
  if (select count(*) from public.couchcoop_errors where day = today) >= 300 then return; end if;   -- enough to look at for one day
  delete from public.couchcoop_errors where day < today - 90;
  insert into public.couchcoop_errors (game, what) values (p_game, w) on conflict (day, game, what) do update set count = public.couchcoop_errors.count + 1;
end $$;

-- ------------------------------------------------------------------------------------------------ statistics
-- p_items: [[game, metric, key, n], ...] from one page. Anything not on the list below is ignored. `most` is how many different keys a
-- game may have in a day; later ones are added up as 'other', so nobody can fill the table.
create or replace function public.couchcoop_count_stats(p_items jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare today date := (now() at time zone 'utc')::date; i record; k text; land text;
begin
  if jsonb_typeof(p_items) is distinct from 'array' or length(p_items::text) > 12000 then return; end if;
  land := upper(coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'cf-ipcountry', ''));   -- the country Supabase's network says; the address is not kept
  if land !~ '^[A-Z]{2}$' or land = 'XX' then land := 'unknown'; end if;
  for i in
    with known (metric, most, top) as (values
      ('visit', 2, 1), ('people', 3, 1), ('back', 8, 1), ('cohort', 60, 1), ('when', 168, 1), ('hour', 24, 1), ('entry', 100, 1), ('view', 100, 20), ('flow', 600, 20),
      ('deep', 8, 1), ('source', 200, 1), ('campaign', 100, 1), ('device', 8, 1), ('os', 12, 1), ('browser', 12, 1), ('screen', 8, 1), ('lang', 60, 1),
      ('pagestay', 400, 1), ('scroll', 400, 1), ('click', 80, 20), ('search', 4, 20), ('filter', 60, 20), ('sort', 6, 20), ('join', 4, 20), ('load', 20, 1), ('lcp', 8, 1),
      ('start', 12, 1), ('moved', 60, 1), ('mode', 6, 5), ('secs', 6, 3600), ('stay', 12, 1), ('rounds', 12, 1), ('group', 16, 1), ('input', 6, 1), ('fps', 40, 1),
      ('next', 6, 5), ('phone', 12, 1), ('phonestay', 12, 1), ('trouble', 6, 5)),
    sent as (
      select e ->> 0 as game, e ->> 1 as metric, e ->> 2 as key, e ->> 3 as n from jsonb_array_elements(p_items) with ordinality x (e, at) where at <= 100 and jsonb_typeof(e) = 'array'),
    good as (
      select s.game, s.metric, s.key, k.most, least(s.n::integer, k.top) as n from sent s join known k on k.metric = s.metric
      where s.n ~ '^[1-9][0-9]{0,4}$' and s.key ~ '^[A-Za-z0-9:/>+._ -]{1,80}$' and (s.game = '' or exists (select 1 from public.couchcoop_games g where g.id = s.game and g.id <> 'platform'))
      union all
      select '', 'country', land, 300, 1 from sent where metric = 'visit' and game = '')
    select game, metric, key, max(most) as most, sum(n) as n from good group by 1, 2, 3 order by 1, 2, 3      -- always in this order, so two pages at once cannot block each other
  loop
    update public.couchcoop_stats t set n = t.n + i.n where t.day = today and t.game = i.game and t.metric = i.metric and t.key = i.key;
    if found then continue; end if;
    k := case when (select count(*) from public.couchcoop_stats t where t.day = today and t.game = i.game and t.metric = i.metric) >= i.most then 'other' else i.key end;
    insert into public.couchcoop_stats as t (game, metric, key, n) values (i.game, i.metric, k, i.n) on conflict (day, game, metric, key) do update set n = t.n + excluded.n;
  end loop;
  if random() < 0.01 then delete from public.couchcoop_stats where day < today - 760; end if;
end $$;

-- Everything the dashboards show (website/dashboards/), for the days p_from to p_to. Totals only: no names, emails, saves or friends of anyone.
-- Opens only with the key whose fingerprint is in couchcoop_stats_key.
create or replace function public.couchcoop_read_stats(p_key text, p_from date, p_to date) returns json
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.couchcoop_stats_key where hash = encode(sha256(convert_to(coalesce(p_key, ''), 'UTF8')), 'hex')) then raise exception 'Wrong key.'; end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 800 then raise exception 'Not a valid range.'; end if;
  return json_build_object(
    'now', now(),
    'since', (select min(day) from public.couchcoop_stats),
    -- day by day: [day, game, metric, key, n]
    'daily', (select coalesce(json_agg(json_build_array(day, game, metric, key, n)), '[]') from public.couchcoop_stats
      where day between p_from and p_to and metric in ('visit', 'people', 'secs', 'start', 'phone', 'hour')),
    'views', (select coalesce(json_agg(json_build_array(day, n)), '[]') from (select day, sum(n) as n from public.couchcoop_stats where day between p_from and p_to and metric = 'view' group by 1) x),
    -- the whole range: [game, metric, key, n]
    'totals', (select coalesce(json_agg(json_build_array(game, metric, key, n)), '[]') from (select game, metric, key, sum(n) as n from public.couchcoop_stats
      where day between p_from and p_to and metric not in ('cohort', 'people', 'hour') group by 1, 2, 3) x),
    -- who came back, whole history of the last half year: [week of the first visit + weeks later, n]
    'cohorts', (select coalesce(json_agg(json_build_array(key, n)), '[]') from (select key, sum(n) as n from public.couchcoop_stats where metric = 'cohort' and day > p_to - 190 and day <= p_to group by 1) x),
    'plays', (select coalesce(json_agg(json_build_array(day, game, kind, count)), '[]') from public.couchcoop_plays where day between p_from and p_to),
    'errors', (select coalesce(json_agg(json_build_array(day, game, what, count) order by day desc, count desc), '[]') from (select * from public.couchcoop_errors where day between p_from and p_to order by count desc limit 1000) x),
    'reports', (select coalesce(json_agg(json_build_object('at', at, 'done', done, 'game', game, 'page', page, 'kind', kind, 'what', what, 'details', details) order by at desc), '[]')
      from (select * from public.couchcoop_reports where (at at time zone 'utc')::date between p_from and p_to order by at desc limit 500) x),
    'players', json_build_object(
      'total', (select count(*) from public.couchcoop_profiles),
      'new', (select coalesce(json_agg(json_build_array(day, n)), '[]') from (select (created_at at time zone 'utc')::date as day, count(*) as n from public.couchcoop_profiles where (created_at at time zone 'utc')::date between p_from and p_to group by 1) x),
      'active7', (select count(distinct user_id) from public.couchcoop_saves where at > now() - interval '7 days'),
      'active30', (select count(distinct user_id) from public.couchcoop_saves where at > now() - interval '30 days'),
      'now', (select count(*) from public.couchcoop_presence where at > now() - interval '90 seconds'),
      'visible', (select count(*) from public.couchcoop_profiles where visible), 'asks', (select count(*) from public.couchcoop_profiles where asks),
      'cheaters', (select count(*) from public.couchcoop_profiles where cheater),
      'friendships', (select count(*) from public.couchcoop_friends where state = 'friends'), 'waiting', (select count(*) from public.couchcoop_friends where state = 'asked'), 'blocks', (select count(*) from public.couchcoop_friends where state = 'blocked'),
      'games', (select coalesce(json_agg(json_build_array(game, n)), '[]') from (select game, count(distinct user_id) as n from public.couchcoop_saves where game <> 'platform' group by 1) x),
      'variety', (select coalesce(json_agg(json_build_array(g, n)), '[]') from (select g, count(*) as n from (select count(distinct game) as g from public.couchcoop_saves where game <> 'platform' group by user_id) y group by 1) x)),
    'boards', (select coalesce(json_agg(json_build_object('game', b.game, 'board', b.board, 'title', b.title, 'unit', b.unit, 'max', b.max_score, 'players', s.n, 'best', s.best, 'middle', s.middle, 'week', w.n) order by b.game, b.sort), '[]')
      from public.couchcoop_boards b
      left join lateral (select count(*) as n, max(score) as best, percentile_cont(0.5) within group (order by score) as middle from public.couchcoop_scores where game = b.game and board = b.board and not cheat) s on true
      left join lateral (select count(*) as n from public.couchcoop_weeks where game = b.game and board = b.board and not cheat and week = date_trunc('week', now() at time zone 'utc')::date) w on true));
end $$;

-- A player's bug report. Email addresses and long numbers are taken out, in case someone types theirs.
create or replace function public.couchcoop_send_report(p_game text, p_page text, p_kind text, p_text text, p_details text) returns void
language plpgsql security definer set search_path = '' as $$
declare w text := left(trim(coalesce(p_text, '')), 1000);
begin
  w := regexp_replace(regexp_replace(w, '[^[:space:]@]+@[^[:space:]@]+', '…', 'g'), '[+]?[0-9][0-9 ().-]{6,}[0-9]', '…', 'g');
  delete from public.couchcoop_reports where at < now() - interval '180 days';
  if (select count(*) from public.couchcoop_reports where at > now() - interval '1 day') >= 300 then raise exception 'We have a lot of reports today. Please try again tomorrow.'; end if;
  insert into public.couchcoop_reports (game, page, kind, what, details) values (p_game, p_page, p_kind, w, left(coalesce(p_details, ''), 2000));
exception when check_violation or foreign_key_violation or not_null_violation then raise exception 'That report cannot be sent.';
end $$;

-- ------------------------------------------------------------------------------------------------ the player
drop function if exists public.couchcoop_set_name(text);
drop function if exists public.couchcoop_my_name();
create or replace function public.couchcoop_me() returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('name', name, 'visible', visible, 'asks', asks) from public.couchcoop_profiles where user_id = auth.uid();
$$;
create or replace function public.couchcoop_set_name(p_name text, p_agreed boolean default false) returns text
language plpgsql security definer set search_path = '' as $$
declare n text := trim(regexp_replace(p_name, '\s+', ' ', 'g')); plain text;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  plain := translate(regexp_replace(lower(n), '[ _.-]', '', 'g'), '013457', 'oieast');
  plain := regexp_replace(plain, '(scunthorpe|therapist|swank|snigger|niggl|kikelomo|retardant)', '-', 'g');   -- harmless words with a bad one inside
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
create or replace function public.couchcoop_set_asks(p_asks boolean) returns void
language sql security definer set search_path = '' as $$
  update public.couchcoop_profiles set asks = coalesce(p_asks, false) where user_id = public.couchcoop__me();
$$;
-- Everything Couch Coop holds about the player, for the download on the account page.
create or replace function public.couchcoop_export() returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'profile', (select json_build_object('name', name, 'created_at', created_at, 'agreed_at', agreed_at, 'friends_see_when_i_play', visible, 'others_may_send_requests', asks, 'score_check_number', factor, 'marked_as_cheater', cheater) from public.couchcoop_profiles where user_id = auth.uid()),
    'saves', (select coalesce(json_agg(json_build_object('game', game, 'slot', slot, 'data', data, 'saved_at', at)), '[]') from public.couchcoop_saves where user_id = auth.uid()),
    'scores', (select coalesce(json_agg(json_build_object('game', game, 'board', board, 'score', score, 'at', at)), '[]') from public.couchcoop_scores where user_id = auth.uid()),
    'weekly_scores', (select coalesce(json_agg(json_build_object('game', game, 'board', board, 'week', week, 'score', score, 'at', at)), '[]') from public.couchcoop_weeks where user_id = auth.uid()),
    'requests_sent', (select coalesce(json_agg(json_build_object('name', name, 'at', at)), '[]') from public.couchcoop_asks where user_id = auth.uid()),
    'friends', (select coalesce(json_agg(json_build_object('name', p.name, 'state', case when f.state = 'asked' and f.b = auth.uid() then 'asked you' else f.state end, 'since', f.at)), '[]')
      from public.couchcoop_friends f join public.couchcoop_profiles p on p.user_id = case when f.a = auth.uid() then f.b else f.a end
      where (f.a = auth.uid() and f.state <> 'asked') or (f.b = auth.uid() and f.state = 'friends') or (f.b = auth.uid() and f.state = 'asked' and (select asks from public.couchcoop_profiles where user_id = auth.uid()))),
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
    'asked_me', (select coalesce(json_agg(p.name order by f.at), '[]') from public.couchcoop_friends f join public.couchcoop_profiles p on p.user_id = f.a where f.b = me and f.state = 'asked' and (select asks from public.couchcoop_profiles where user_id = me)
      and not exists (select 1 from public.couchcoop_friends x where x.a = me and x.b = f.a and x.state = 'blocked')),
    'asked', (select coalesce(json_agg(name order by at), '[]') from public.couchcoop_asks where user_id = me),
    'blocked', (select coalesce(json_agg(p.name order by f.at), '[]') from public.couchcoop_friends f join public.couchcoop_profiles p on p.user_id = f.b where f.a = me and f.state = 'blocked'));
end $$;
-- Returns 'friends' if they had already asked you, else 'asked'. The answer is the same for a player who takes no requests, one who
-- blocked you, and a name nobody has.
create or replace function public.couchcoop_friend_ask(p_name text) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.couchcoop__me(); them uuid := public.couchcoop__find(p_name); typed text := left(trim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')), 20);
begin
  if typed = '' then raise exception 'Enter a player name.'; end if;
  if them = me then raise exception 'That is you.'; end if;
  if them is not null then
    delete from public.couchcoop_friends where a = me and b = them and state = 'blocked';
    update public.couchcoop_friends set state = 'friends', at = now() where a = them and b = me and state = 'asked';
    if found or exists (select 1 from public.couchcoop_friends where state = 'friends' and ((a = me and b = them) or (a = them and b = me))) then
      delete from public.couchcoop_friends where a = me and b = them and state = 'asked';
      perform public.couchcoop__unask(me, them); return 'friends'; end if;
  end if;
  if (select count(*) from public.couchcoop_asks where user_id = me) >= 50 then raise exception 'Too many unanswered requests. Take some back first.'; end if;
  if (select count(*) from public.couchcoop__friends(me)) >= 300 then raise exception 'Your friends list is full.'; end if;
  insert into public.couchcoop_asks (user_id, name) values (me, typed) on conflict do nothing;
  if them is not null then insert into public.couchcoop_friends (a, b, state) values (me, them, 'asked') on conflict do nothing; end if;
  return 'asked';
end $$;
create or replace function public.couchcoop_friend_answer(p_name text, p_yes boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.couchcoop__me(); them uuid := public.couchcoop__find(p_name);
begin
  if p_yes then update public.couchcoop_friends set state = 'friends', at = now() where a = them and b = me and state = 'asked'; perform public.couchcoop__unask(me, them);
  else delete from public.couchcoop_friends where a = them and b = me and state = 'asked'; end if;
end $$;
-- Ends a friendship, or takes back a request.
create or replace function public.couchcoop_friend_remove(p_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.couchcoop__me(); them uuid := public.couchcoop__find(p_name);
begin
  delete from public.couchcoop_asks where user_id = me and lower(name) = lower(trim(regexp_replace(p_name, '\s+', ' ', 'g')));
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
drop function if exists public.couchcoop_submit_score(text, text, integer);
-- The player's own check number. Pages ask for it right before they send a score, and never keep it.
create or replace function public.couchcoop_score_number() returns double precision
language sql stable security definer set search_path = '' as $$
  select factor from public.couchcoop_profiles where user_id = auth.uid();
$$;
-- Saves a score if it beats the player's best, and their best of this week. p_check must be the player's number times the score; a
-- wrong one marks the player as a cheater, for good. Returns their best, or null if they have not picked a name.
create or replace function public.couchcoop_submit_score(p_game text, p_board text, p_score integer, p_check double precision default null) returns integer
language plpgsql security definer set search_path = '' as $$
declare best integer; b record; me record; monday date := date_trunc('week', now() at time zone 'utc')::date;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  select * into me from public.couchcoop_profiles where user_id = auth.uid() for update;
  if not found then return null; end if;
  if p_check is null then raise exception 'Load the page again to save scores.'; end if;   -- a page from before the check: not a cheater
  select * into b from public.couchcoop_boards where game = p_game and board = p_board;
  if b is null or p_score is null or p_score < 1 or p_score > b.max_score then raise exception 'Not a valid score.'; end if;
  if me.scores_from < now() - interval '10 minutes' then me.scores_from := now(); me.scores_n := 0; end if;
  if me.scores_n >= 60 then raise exception 'Too many scores at once. Try again in a few minutes.'; end if;
  if not (abs(p_check - me.factor * p_score) <= 0.000001 * me.factor * p_score) and not me.cheater then      -- (floats: a small difference is fine)
    me.cheater := true;
    update public.couchcoop_scores set cheat = true where user_id = me.user_id;
    update public.couchcoop_weeks set cheat = true where user_id = me.user_id;
  end if;
  update public.couchcoop_profiles set scores_from = me.scores_from, scores_n = me.scores_n + 1, cheater = me.cheater where user_id = me.user_id;
  insert into public.couchcoop_scores as s (game, board, user_id, score, cheat) values (p_game, p_board, me.user_id, p_score, me.cheater)
  on conflict (game, board, user_id) do update set score = excluded.score, at = now() where excluded.score > s.score;
  if b.weekly then
    insert into public.couchcoop_weeks as w (game, board, week, user_id, score, cheat) values (p_game, p_board, monday, me.user_id, p_score, me.cheater)
    on conflict (game, board, week, user_id) do update set score = excluded.score, at = now() where excluded.score > w.score;
    delete from public.couchcoop_weeks where user_id = me.user_id and week < monday - 56;
  end if;
  select score into best from public.couchcoop_scores where game = p_game and board = p_board and user_id = me.user_id;
  return best;
end $$;
-- The boards of one game (or of every game), each with its best players and the caller's own place. Names and scores only.
-- p_week: this week's. A cheater gets the cheaters' lists; everyone else never sees them.
drop function if exists public.couchcoop_leaderboards();
drop function if exists public.couchcoop_leaderboards(text, boolean, integer);
create or replace function public.couchcoop_leaderboards(p_game text default null, p_friends boolean default false, p_top integer default 10, p_week boolean default false) returns json
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid(); bad boolean := coalesce((select cheater from public.couchcoop_profiles where user_id = auth.uid()), false);
  monday date := date_trunc('week', now() at time zone 'utc')::date; n integer := least(greatest(coalesce(p_top, 10), 1), 100); b record; t json; mine json; r json[] := '{}'; who uuid[];
begin
  if p_friends then who := array(select me union select public.couchcoop__friends(me)); end if;
  for b in select * from public.couchcoop_boards where (p_game is null or game = p_game) order by game, sort loop
    t := null; mine := null;
    if p_week and b.weekly then
      select json_agg(json_build_object('place', x.place, 'name', p.name, 'score', x.score, 'me', x.user_id is not distinct from me) order by x.score desc, x.at) into t from
        (select y.*, rank() over (order by y.score desc) as place from (select user_id, score, at from public.couchcoop_weeks where game = b.game and board = b.board and week = monday and cheat = bad and (who is null or user_id = any (who)) order by score desc, at limit n) y) x join public.couchcoop_profiles p using (user_id);
      select json_build_object('score', m.score, 'place', 1 + (select count(*) from public.couchcoop_weeks o where o.game = b.game and o.board = b.board and o.week = monday and o.cheat = bad and o.score > m.score and (who is null or o.user_id = any (who)))) into mine
        from public.couchcoop_weeks m where m.game = b.game and m.board = b.board and m.week = monday and m.user_id = me;
    elsif not p_week then
      select json_agg(json_build_object('place', x.place, 'name', p.name, 'score', x.score, 'me', x.user_id is not distinct from me) order by x.score desc, x.at) into t from
        (select y.*, rank() over (order by y.score desc) as place from (select user_id, score, at from public.couchcoop_scores where game = b.game and board = b.board and cheat = bad and (who is null or user_id = any (who)) order by score desc, at limit n) y) x join public.couchcoop_profiles p using (user_id);
      select json_build_object('score', m.score, 'place', 1 + (select count(*) from public.couchcoop_scores o where o.game = b.game and o.board = b.board and o.cheat = bad and o.score > m.score and (who is null or o.user_id = any (who)))) into mine
        from public.couchcoop_scores m where m.game = b.game and m.board = b.board and m.user_id = me;
    end if;
    r := r || json_build_object('game', b.game, 'board', b.board, 'title', b.title, 'unit', b.unit, 'weekly', b.weekly, 'cheaters', bad, 'top', coalesce(t, '[]'), 'me', mine);
  end loop;
  return array_to_json(r);
end $$;

-- ------------------------------------------------------------------------------------------------ who may call what
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig, p.proname as name from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'couchcoop\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if f.name not like 'couchcoop\_\_%' then execute format('grant execute on function %s to authenticated', f.sig); end if;
    if f.name in ('couchcoop_count_play', 'couchcoop_report_error', 'couchcoop_send_report', 'couchcoop_leaderboards', 'couchcoop_count_stats', 'couchcoop_read_stats') then execute format('grant execute on function %s to anon', f.sig); end if;
  end loop;
end $$;

commit;

-- ------------------------------------------------------------------------------------------------ games and boards (from games.json)
begin;
insert into public.couchcoop_games (id) values
  ('snowball'),
  ('meowy'),
  ('survivor'),
  ('dumplings'),
  ('brass'),
  ('acorn-rangers'),
  ('not-raccoons'),
  ('rusty-zephyr'),
  ('snailkeep'),
  ('trundle'),
  ('castle-clobber'),
  ('wave-wars'),
  ('saddlewing'),
  ('captcha'),
  ('little-big-hunt'),
  ('grumblewick'),
  ('queens-favour'),
  ('hurry-scurry'),
  ('bonk-brigade'),
  ('brinebound'),
  ('wildwake'),
  ('platform')   -- platform: hats, the same in every game
on conflict do nothing;
insert into public.couchcoop_boards (game, board, title, unit, max_score, sort, weekly) values
  ('snowball', 'battle-3', '3 minute battle', 'points', 1500, 1, true),
  ('snowball', 'battle-5', '5 minute battle', 'points', 2500, 2, true),
  ('snowball', 'battle-8', '8 minute battle', 'points', 4000, 3, true),
  ('snowball', 'wins', 'Battles won', 'wins', 100000, 4, false),
  ('snowball', 'flags', 'Flags captured', 'flags', 100000, 5, false),
  ('snowball', 'hill', 'Longest hold of the hill', 'points', 5000, 6, true),
  ('meowy', 'stars', 'Total stars', 'stars', 120, 1, false),
  ('meowy', 'endless', 'Longest endless dinner', 'dishes', 2000, 2, true),
  ('survivor', 'floor', 'Deepest floor', 'floors', 500, 1, true),
  ('survivor', 'kills', 'Most monsters in one run', 'monsters', 200000, 2, true),
  ('dumplings', 'stars', 'Total stars', 'stars', 54, 1, false),
  ('dumplings', 'climb', 'Highest endless climb', 'metres', 5000, 2, true),
  ('brass', 'best', 'Best voyage', 'points', 2500, 1, true),
  ('brass', 'legs', 'Most waters crossed', 'waters', 100000, 2, false),
  ('acorn-rangers', 'sprouts', 'Hidden sprouts', 'sprouts', 72, 1, false),
  ('acorn-rangers', 'levels', 'Levels finished', 'levels', 24, 2, false),
  ('not-raccoons', 'paws', 'Total paws', 'paws', 60, 1, false),
  ('rusty-zephyr', 'voyage', 'Best voyage', 'points', 9999, 1, true),
  ('rusty-zephyr', 'stars', 'Total stars', 'stars', 36, 2, false),
  ('rusty-zephyr', 'rings', 'Endless flight', 'rings', 2000, 3, true),
  ('snailkeep', 'stars', 'Total stars', 'stars', 18, 1, false),
  ('snailkeep', 'wave', 'Highest endless wave', 'waves', 99, 2, true),
  ('trundle', 'worth', 'Richest caravan', 'gold', 10000000, 1, false),
  ('trundle', 'trips', 'Most roads travelled', 'roads', 100000, 2, false),
  ('castle-clobber', 'fierce', 'Fierce computers beaten', 'wins', 100000, 1, false),
  ('wave-wars', 'best', 'Longest endless game', 'waves', 200, 1, true),
  ('wave-wars', 'hard', 'Games won on Hard (10 waves or more)', 'wins', 100000, 2, false),
  ('saddlewing', 'stars', 'Total stars', 'stars', 30, 1, false),
  ('saddlewing', 'score', 'Best flight', 'points', 100000, 2, true),
  ('saddlewing', 'far', 'Longest endless flight', 'metres', 200000, 3, true),
  ('captcha', 'wins', 'Games won', 'wins', 100000, 1, false),
  ('captcha', 'roles', 'Different roles played', 'roles', 32, 2, false),
  ('little-big-hunt', 'stars', 'Total stars', 'stars', 36, 1, false),
  ('little-big-hunt', 'score', 'Best hunt', 'points', 20000, 2, true),
  ('grumblewick', 'nights', 'Longest endless game', 'nights', 200, 1, true),
  ('grumblewick', 'hunts', 'Mini-bosses beaten', 'mini-bosses', 12, 2, false),
  ('queens-favour', 'best', 'Most favours in one reign', 'favours', 30, 1, true),
  ('hurry-scurry', 'best', 'Longest endless run', 'jobs', 500, 1, true),
  ('hurry-scurry', 'album', 'Jobs in the album', 'jobs', 105, 2, false),
  ('bonk-brigade', 'stars', 'Total stars', 'stars', 24, 1, false),
  ('bonk-brigade', 'score', 'Best stage', 'points', 200000, 2, true),
  ('bonk-brigade', 'far', 'Most waves in Endless Bonk', 'waves', 500, 3, true),
  ('brinebound', 'worth', 'Richest ship', 'gold', 10000000, 1, false),
  ('brinebound', 'lights', 'Most Lights lit', 'Lights', 7, 2, false),
  ('wildwake', 'suns', 'Suns won', 'suns', 21, 1, false),
  ('wildwake', 'animals', 'Fullest forest', 'animals', 600, 2, true)
on conflict (game, board) do update set title = excluded.title, unit = excluded.unit, max_score = excluded.max_score, sort = excluded.sort, weekly = excluded.weekly;
-- who may open the dashboards: the fingerprint of the key on David's computer (npm run stats:key)
delete from public.couchcoop_stats_key;
insert into public.couchcoop_stats_key (hash) values ('414477436fc6cd4e9271e10656fa72ace2a0312925093415b62cad875ac3066e');
commit;
