import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, save, catchUp } from '../save.js';
import { createProgress, record } from '../goals.js';

const half = () => 0.5;
function box(text) {
  const kept = new Map(text === undefined ? [] : [['lighthouse', text]]);
  return { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), kept };
}
const fresh = createProgress(half);

test('what was saved comes back', () => {
  const storage = box(), progress = createProgress(half);
  for (let i = 0; i < 7; i++) record(progress, { kind: 'coin', count: 1 }, half);
  record(progress, { kind: 'lobsters', count: 2 }, half);
  record(progress, { kind: 'chest', count: 1 }, half);
  assert.equal(save(() => storage, progress), true);
  assert.deepEqual(load(() => storage, half), progress);
});
test('nothing saved yet starts fresh', () => assert.deepEqual(load(() => box(), half), fresh));
test('storage that is missing or refuses never throws', () => {
  const refuse = () => { throw new Error('blocked'); };
  for (const get of [refuse, () => null, () => undefined, () => ({ getItem: refuse, setItem: refuse })]) {
    assert.deepEqual(load(get, half), fresh);
    assert.equal(save(get, fresh), false);
  }
});
test('nonsense starts fresh', () => {
  for (const text of ['', '{', 'null', '7', '"hi"', '[]', '{"coins":"many","list":7,"treasures":{}}']) {
    assert.deepEqual(load(() => box(text), half), fresh, text);
  }
});
test('a partly damaged save keeps the parts that make sense', () => {
  const text = JSON.stringify({
    coins: 40, lobsters: -3, fish: 1.5, lists: 4, treasures: ['pearl', 'pearl', 'banana', 9, 'compass'],
    list: { coins: [99, 5], lobsters: null, treasure: [0, 1] }
  });
  const got = load(() => box(text), half);
  assert.deepEqual(got.treasures, ['pearl', 'compass']);
  assert.deepEqual([got.coins, got.lobsters, got.fish, got.lists], [40, 0, 0, 4]);
  assert.equal(got.list.coins[0], 0);
  assert.ok(got.list.coins[1] >= 8 && got.list.lobsters[1] >= 2);
});
test('a saved list with nothing left to do is replaced, so the player can never be stuck', () => {
  const text = JSON.stringify({ lists: 2, list: { coins: [9, 9], lobsters: [2, 2], treasure: [1, 1] } });
  assert.equal(load(() => box(text), half).list.coins[0], 0);
});
test('an older open tab cannot erase what was found in a newer one', () => {
  const storage = box(), get = () => storage;
  const old = createProgress(half);
  const newer = structuredClone(old);
  Object.assign(newer, { coins: 50, lobsters: 9, fish: 3, lists: 4, treasures: ['pearl', 'map'], list: { coins: [3, 9], lobsters: [0, 2], treasure: [0, 1] } });
  save(get, newer);
  Object.assign(old, { fish: 5, treasures: ['cup'] });
  catchUp(get, old, half);
  assert.deepEqual([...old.treasures].sort(), ['cup', 'map', 'pearl']);
  assert.deepEqual([old.coins, old.lobsters, old.fish, old.lists], [50, 9, 5, 4]);
  assert.deepEqual(old.list, newer.list);
});
test('catching up never undoes progress when saving has stopped working', () => {
  const storage = box(), get = () => storage, progress = createProgress(half);
  save(get, progress);
  record(progress, { kind: 'coin', count: 1 }, half);
  const before = structuredClone(progress);
  catchUp(get, progress, half);
  assert.deepEqual(progress, before);
  for (const blocked of [() => null, () => box(), () => box('{broken')]) {
    catchUp(blocked, progress, half);
    assert.deepEqual(progress, before);
  }
});
