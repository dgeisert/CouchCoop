// Writes supabase/setup.sql: platform.sql, then the games and leaderboards listed in games.json. Run the result in the
// Supabase SQL Editor after adding a game or a board; running it again is harmless.
import { readFile, writeFile } from 'node:fs/promises';
const root = new URL('../', import.meta.url), q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const games = JSON.parse(await readFile(new URL('games.json', root), 'utf8'));
const boards = games.flatMap((g) => (g.boards || []).map((b, i) => `  (${[q(g.id), q(b.id), q(b.title), q(b.unit), Math.floor(b.max), i + 1, b.weekly !== false].join(', ')})`));
const list = `
-- ------------------------------------------------------------------------------------------------ games and boards (from games.json)
begin;
insert into public.couchcoop_games (id) values
${[...games.map((g) => g.id), 'platform'].map((id) => `  (${q(id)})`).join(',\n')}   -- platform: hats, the same in every game
on conflict do nothing;
${boards.length ? `insert into public.couchcoop_boards (game, board, title, unit, max_score, sort, weekly) values
${boards.join(',\n')}
on conflict (game, board) do update set title = excluded.title, unit = excluded.unit, max_score = excluded.max_score, sort = excluded.sort, weekly = excluded.weekly;
` : ''}commit;
`;
await writeFile(new URL('supabase/setup.sql', root), '-- MADE BY `npm run sql`. Edit platform.sql or games.json instead.\n' + await readFile(new URL('supabase/platform.sql', root), 'utf8') + list);
console.log(`Wrote supabase/setup.sql: ${games.length} games, ${boards.length} leaderboards.`);
