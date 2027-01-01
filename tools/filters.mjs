// The filters on the front page, from three fields that every game in games.json has:
//   kind     ["Co-op"], ["Versus"] or both
//   session  [shortest, longest] minutes that one game (a level, a battle, a run) takes
//   best     [fewest, most] players it is best with. `players` is how many it allows
/** a game belongs to every length that some of its games have */
export const LENGTHS = [['Under 5 min', (a) => a < 5], ['5 to 15 min', (a, b) => a < 15 && (b > 5 || a === 5)], ['Over 15 min', (a, b) => b > 15 || a === 15]];
export const COUNTS = [['Just me', 1, 1], ['2', 2, 2], ['3 or 4', 3, 4], ['5 to 8', 5, 8]];
export const KINDS = ['Co-op', 'Versus'];
export const lengthsOf = (g) => LENGTHS.filter(([, fits]) => fits(...g.session)).map(([name]) => name);
export const countsOf = (g) => COUNTS.filter(([, lo, hi]) => g.best[0] <= hi && g.best[1] >= lo).map(([name]) => name);
/** what is wrong with a game's three fields, or '' */
export function checkFilters(g) {
  const range = (r) => Array.isArray(r) && r.length === 2 && r.every((n) => Number.isFinite(n) && n > 0) && r[0] <= r[1];
  if (!Array.isArray(g.kind) || !g.kind.length || g.kind.some((k) => !KINDS.includes(k))) return 'kind must be ["Co-op"], ["Versus"] or both';
  if (!range(g.session)) return 'session must be the shortest and longest game in minutes, as [3, 8]';
  if (!range(g.best) || g.best[0] < g.players[0] || g.best[1] > g.players[1]) return 'best must be the number of players it is best with, as [2, 4], within players';
  return '';
}
/** other words people type for the same thing */
export const wordsOf = (g) => [...g.kind, ...(g.kind.includes('Co-op') ? ['coop cooperative together'] : []), ...(g.kind.includes('Versus') ? ['vs pvp competitive against'] : []), ...lengthsOf(g).map((t) => t + 'utes'), ...countsOf(g).map((t) => (/\d/.test(t) ? t + ' players' : t)), ...(g.modes.includes('Single player') ? ['solo alone'] : [])];
