import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { findRooms } from '../public/join/find.js';
const games = JSON.parse(await readFile(new URL('../games.json', import.meta.url), 'utf8'));
test('a couch room opens the controller, an online room opens the game', () => {
  const rooms = [{ room: 'sb-abcd', where: 'Couch' }, { room: 'mc-wxyz', where: 'Online' }, { room: 'cc-qqqq', where: 'Lobby' }];
  assert.equal(findRooms('abcd', rooms, games)[0].url, '/play/snowball/controller.html?room=ABCD');
  assert.equal(findRooms(' WXYZ ', rooms, games)[0].url, '/play/meowy/index.html?join=WXYZ');
  assert.equal(findRooms('qqqq', rooms, games)[0].url, '/play/survivor/controller.html?room=QQQQ');
});
test('unknown, short and shared codes', () => {
  assert.deepEqual(findRooms('zzzz', [], games), []); assert.deepEqual(findRooms('ab', [{ room: 'sb-ab' }], games), []);
  assert.equal(findRooms('abcd', [{ room: 'sb-abcd' }, { room: 'cc-abcd' }, { room: 'tw-abcd' }], games).length, 2);
});
