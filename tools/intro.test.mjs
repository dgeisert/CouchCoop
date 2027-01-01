import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, access } from 'node:fs/promises';

const root = new URL('../', import.meta.url), games = JSON.parse(await readFile(new URL('games.json', root), 'utf8'));
test('no game has its own copy of the intro', async () => {
  await access(new URL('public/intro/jamference.mp4', root));
  for (const g of games) {
    const all = await readdir(new URL(g.source + '/', root), { recursive: true });
    assert.deepEqual(all.filter((f) => /intro.*\.(mp4|webm|mov)$/i.test(f)), [], g.title);
  }
});
