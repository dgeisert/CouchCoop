import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { checkFilters, countsOf, lengthsOf, wordsOf } from './filters.mjs';
const games = JSON.parse(await readFile(new URL('../games.json', import.meta.url), 'utf8'));
const g = (o) => ({ players: [1, 8], modes: ['Couch'], kind: ['Co-op'], session: [3, 8], best: [2, 4], ...o });
test('every game has the three fields, and they agree with the rest', () => {
  for (const x of games) {
    assert.equal(checkFilters(x), '', x.title);
    const said = /^(\d+) to (\d+) minutes/.exec(x.minutes); if (said) assert.deepEqual(x.session, [+said[1], +said[2]], x.title + ': session and minutes');
    for (const k of ['Co-op', 'Versus']) if (x.tags.includes(k)) assert.ok(x.kind.includes(k), `${x.title}: tag ${k}`);
  }
});
test('a game is in every length and player count that it reaches', () => {
  assert.deepEqual(lengthsOf(g({ session: [2, 5] })), ['Under 5 min']); assert.deepEqual(lengthsOf(g({ session: [5, 10] })), ['5 to 15 min']);
  assert.deepEqual(lengthsOf(g({ session: [3, 40] })), ['Under 5 min', '5 to 15 min', 'Over 15 min']); assert.deepEqual(lengthsOf(g({ session: [5, 5] })), ['5 to 15 min']); assert.deepEqual(lengthsOf(g({ session: [15, 15] })), ['Over 15 min']);
  assert.deepEqual(countsOf(g({ best: [1, 1] })), ['Just me']); assert.deepEqual(countsOf(g({ best: [2, 4] })), ['2', '3 or 4']); assert.deepEqual(countsOf(g({ best: [4, 8] })), ['3 or 4', '5 to 8']);
});
test('wrong or missing fields are found, and the search knows other words', () => {
  for (const bad of [{ kind: [] }, { kind: ['Coop'] }, { session: undefined }, { session: [8, 3] }, { best: [2, 9] }, { best: [3] }]) assert.notEqual(checkFilters(g(bad)), '');
  assert.match(wordsOf(g({ kind: ['Versus'] })).join(' '), /pvp/); assert.doesNotMatch(wordsOf(g({})).join(' '), /pvp/);
});
