import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createProgress, newList, record, hintFor } from '../goals.js';
import { TREASURES } from '../treasures.js';

function dice(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
const coin = { kind: 'coin', count: 1 }, chest = { kind: 'chest', count: 1 };
const pots = (count) => ({ kind: 'lobsters', count });

test('the first list is easy, later ones ask for more and a treasure', () => {
  assert.deepEqual(createProgress(dice(1)).list, { coins: [0, 5], lobsters: [0, 1], treasure: [0, 0] });
  const coins = new Set(), lobsters = new Set();
  for (let i = 1; i < 300; i++) {
    const list = newList(i, dice(i * 7919));
    coins.add(list.coins[1]); lobsters.add(list.lobsters[1]);
    assert.deepEqual(list.treasure, [0, 1]);
  }
  assert.deepEqual([...coins].sort((a, b) => a - b), [8, 9, 10, 11, 12]);
  assert.deepEqual([...lobsters].sort(), [2, 3]);
});
test('finishing the last thing finishes the list once and starts a new one', () => {
  const progress = createProgress(dice(2)), random = dice(3);
  assert.equal(record(progress, pots(3), random).finished, false);
  assert.deepEqual(progress.list.lobsters, [1, 1], 'never more than it asked for');
  for (let i = 0; i < 4; i++) assert.equal(record(progress, coin, random).finished, false);
  assert.equal(record(progress, coin, random).finished, true);
  assert.equal(progress.lists, 1);
  assert.equal(progress.list.coins[0], 0);
  assert.equal(record(progress, coin, random).finished, false);
  assert.deepEqual([progress.coins, progress.lobsters], [6, 3], 'extras still count in the totals');
});
test('each chest holds a treasure not found yet, then coins', () => {
  assert.equal(TREASURES.length, 12);
  const progress = createProgress(dice(4)), random = dice(5), got = [];
  for (let i = 0; i < 12; i++) got.push(record(progress, chest, random).treasure.id);
  assert.equal(new Set(got).size, 12);
  assert.deepEqual([...progress.treasures].sort(), TREASURES.map((t) => t.id).sort());
  const before = progress.coins, last = record(progress, chest, random);
  assert.equal(last.treasure, null);
  assert.equal(last.bonus, 10);
  assert.equal(progress.coins, before + 10);
});
test('each hint goes away once the player has done it', () => {
  const progress = createProgress(dice(6));
  assert.match(hintFor(progress, false), /Touch the water/);
  assert.match(hintFor(progress, true), /coins/);
  progress.coins = 1;
  assert.match(hintFor(progress, true), /buoy/);
  progress.lobsters = 1;
  assert.equal(hintFor(progress, true), null);
  progress.lists = 1; progress.list = newList(1, dice(1));
  assert.match(hintFor(progress, true), /chest/);
  progress.treasures = ['pearl'];
  assert.equal(hintFor(progress, true), null);
});
test('every treasure has a name and a picture', () => {
  for (const { id, name, found, picture } of TREASURES) assert.ok(id && name && found && picture.includes('<'), id);
});
