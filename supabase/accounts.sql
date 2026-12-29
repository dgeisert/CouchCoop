-- Couch Coop names and leaderboards. Paste into the Supabase SQL Editor and run, after couchcoop.sql. Safe to run again.
-- Accounts are the project's own (auth.users), so they are the same as Jamference's. This only creates things named
-- couchcoop_*, and changes nothing that is already in the project.
begin;

-- The public name a player picks for the leaderboards. Nothing else about them is ever shown.
create table if not exists public.couchcoop_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name    text not null check (name ~ '^[A-Za-z0-9][A-Za-z0-9 _.-]{0,18}[A-Za-z0-9]$'),
  created_at timestamptz not null default now()
);
create unique index if not exists couchcoop_profiles_name on public.couchcoop_profiles (lower(name));

create table if not exists public.couchcoop_boards (
  game text not null references public.couchcoop_games (id),
  board text not null,
  title text not null,
  unit text not null,
  max_score integer not null check (max_score > 0),   -- anything above this is refused
  sort integer not null default 0,
  primary key (game, board)
);

-- Each player's best on each board.
create table if not exists public.couchcoop_scores (
  game text not null,
  board text not null,
  user_id uuid not null references public.couchcoop_profiles (user_id) on delete cascade,
  score integer not null,
  at timestamptz not null default now(),
  primary key (game, board, user_id),
  foreign key (game, board) references public.couchcoop_boards (game, board)
);
create index if not exists couchcoop_scores_top on public.couchcoop_scores (game, board, score desc, at);

-- No direct access to the tables: everything goes through the functions below.
alter table public.couchcoop_profiles enable row level security;
alter table public.couchcoop_boards enable row level security;
alter table public.couchcoop_scores enable row level security;
revoke all on public.couchcoop_profiles, public.couchcoop_boards, public.couchcoop_scores from anon, authenticated;

create or replace function public.couchcoop_my_name() returns text
language sql stable security definer set search_path = '' as $$
  select name from public.couchcoop_profiles where user_id = auth.uid();
$$;

create or replace function public.couchcoop_set_name(p_name text) returns text
language plpgsql security definer set search_path = '' as $$
declare n text := trim(regexp_replace(p_name, '\s+', ' ', 'g'));
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  insert into public.couchcoop_profiles as p (user_id, name) values (auth.uid(), n)
  on conflict (user_id) do update set name = excluded.name;
  return n;
exception
  when unique_violation then raise exception 'That name is taken.';
  when check_violation or not_null_violation then raise exception 'Use 2 to 20 letters, numbers, spaces, dots, dashes or underscores.';
end $$;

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

-- Every board with its top 10. Names and scores only.
create or replace function public.couchcoop_leaderboards() returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(json_build_object('game', b.game, 'board', b.board, 'title', b.title, 'unit', b.unit, 'top',
    (select coalesce(json_agg(json_build_object('name', t.name, 'score', t.score)), '[]'::json) from (
      select p.name, s.score from public.couchcoop_scores s join public.couchcoop_profiles p using (user_id)
      where s.game = b.game and s.board = b.board order by s.score desc, s.at limit 10) t)
  ) order by b.game, b.sort), '[]'::json) from public.couchcoop_boards b;
$$;

-- Removes the player's name and scores. Their account stays, because Jamference uses it too.
create or replace function public.couchcoop_leave() returns void
language sql security definer set search_path = '' as $$
  delete from public.couchcoop_profiles where user_id = auth.uid();
$$;

revoke all on function public.couchcoop_my_name(), public.couchcoop_set_name(text), public.couchcoop_submit_score(text, text, integer),
  public.couchcoop_leaderboards(), public.couchcoop_leave() from public, anon, authenticated;
grant execute on function public.couchcoop_my_name(), public.couchcoop_set_name(text), public.couchcoop_submit_score(text, text, integer), public.couchcoop_leave() to authenticated;
grant execute on function public.couchcoop_leaderboards() to anon, authenticated;

insert into public.couchcoop_boards (game, board, title, unit, max_score, sort) values
  ('snowball', 'battle-3', '3 minute battle', 'points', 1500, 1),
  ('snowball', 'battle-5', '5 minute battle', 'points', 2500, 2),
  ('snowball', 'battle-8', '8 minute battle', 'points', 4000, 3),
  ('meowy', 'stars', 'Total stars', 'stars', 120, 1)
on conflict (game, board) do update set title = excluded.title, unit = excluded.unit, max_score = excluded.max_score, sort = excluded.sort;

commit;
