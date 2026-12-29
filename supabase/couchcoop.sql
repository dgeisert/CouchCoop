-- Couch Coop play counts. Paste into the Supabase SQL Editor and run once; running it again is harmless.
-- It only creates things named couchcoop_*, and changes nothing that is already in the project.
begin;

create table if not exists public.couchcoop_games (
  id text primary key
);
-- One row per game, day and kind, so the table stays small however often the public function is called.
create table if not exists public.couchcoop_plays (
  game  text not null references public.couchcoop_games (id),
  day   date not null default (now() at time zone 'utc')::date,
  kind  text not null check (kind in ('open', 'join')),
  count bigint not null default 0,
  primary key (game, day, kind)
);

-- Nobody reaches the tables through the public API: no policies and no grants. The dashboard still shows them.
alter table public.couchcoop_games enable row level security;
alter table public.couchcoop_plays enable row level security;
revoke all on public.couchcoop_games, public.couchcoop_plays from anon, authenticated;

-- The one thing the site may do: add 1 to a known game's count.
create or replace function public.couchcoop_count_play(p_game text, p_kind text) returns void
language sql security definer set search_path = '' as $$
  insert into public.couchcoop_plays as t (game, kind, count)
  select g.id, p_kind, 1 from public.couchcoop_games g where g.id = p_game and p_kind in ('open', 'join')
  on conflict (game, day, kind) do update set count = t.count + 1;
$$;
revoke all on function public.couchcoop_count_play(text, text) from public;
grant execute on function public.couchcoop_count_play(text, text) to anon, authenticated;

-- Add a line here for each new game in games.json.
insert into public.couchcoop_games (id) values
  ('snowball'), ('meowy'), ('survivor')
on conflict do nothing;

commit;
