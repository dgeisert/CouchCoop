// Writes supabase/setup.sql: platform.sql, then the games and leaderboards listed in games.json. Run the result in the
// Supabase SQL Editor after adding a game or a board; running it again is harmless.
import { readFile, writeFile } from 'node:fs/promises';
const root = new URL('../', import.meta.url), q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const games = JSON.parse(await readFile(new URL('games.json', root), 'utf8'));
const boards = games.flatMap((g) => (g.boards || []).map((b, i) => `  (${[q(g.id), q(b.id), q(b.title), q(b.unit), Math.floor(b.max), i + 1, b.weekly !== false].join(', ')})`));
const hash = (await readFile(new URL('supabase/stats-key.sha256', root), 'utf8').catch(() => '')).trim();   // from tools/stats-key.mjs
if (hash && !/^[0-9a-f]{64}$/.test(hash)) throw new Error('supabase/stats-key.sha256 is not a fingerprint. Make it again with npm run stats:key');
const list = `
-- ------------------------------------------------------------------------------------------------ games and boards (from games.json)
begin;
insert into public.couchcoop_games (id) values
${[...games.map((g) => g.id), 'platform'].map((id) => `  (${q(id)})`).join(',\n')}   -- platform: hats, the same in every game
on conflict do nothing;
${boards.length ? `insert into public.couchcoop_boards (game, board, title, unit, max_score, sort, weekly) values
${boards.join(',\n')}
on conflict (game, board) do update set title = excluded.title, unit = excluded.unit, max_score = excluded.max_score, sort = excluded.sort, weekly = excluded.weekly;
` : ''}-- who may open the dashboards: the fingerprint of the key on David's computer (npm run stats:key)
delete from public.couchcoop_stats_key;
${hash ? `insert into public.couchcoop_stats_key (hash) values (${q(hash)});\n` : ''}commit;
`;
await writeFile(new URL('supabase/setup.sql', root), '-- MADE BY `npm run sql`. Edit platform.sql or games.json instead.\n' + await readFile(new URL('supabase/platform.sql', root), 'utf8') + list);
await writeFile(new URL('dashboards/games.js', root), `// MADE BY \`npm run sql\` from games.json: the games' names, for the dashboards.\nwindow.GAMES = ${JSON.stringify(Object.fromEntries(games.map((g) => [g.id, g.title])), null, 2)};\n`);
console.log(`Wrote supabase/setup.sql: ${games.length} games, ${boards.length} leaderboards.`);
