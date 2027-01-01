import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NAME, load, save, catchUp } from '../save.js';
import { createProgress, collect, bump, openBottle, placePiece, waitingPieces, startAgain } from '../goals.js';

function box(text, name = NAME) {
  const kept = new Map(text === undefined ? [] : [[name, text]]);
  return { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), kept };
}
const played = (coins, bumps = 0) => {
  const progress = createProgress();
  for (let i = 0; i < coins; i++) collect(progress);
  for (let i = 0; i < bumps; i++) bump(progress);
  return progress;
};

test('what was saved comes back', () => {
  for (const progress of [played(7), played(40, 2), played(300, 1)]) {
    const storage = box();
    assert.equal(save(() => storage, progress), true);
    assert.deepEqual(load(() => storage), progress);
  }
});
test('the old game is neither read nor changed', () => {
  const old = '{"coins":50,"lists":4,"treasures":["pearl"]}', storage = box(old, 'lighthouse');
  assert.deepEqual(load(() => storage), createProgress());
  save(() => storage, played(3));
  assert.equal(storage.kept.get('lighthouse'), old);
});
test('storage that is missing or refuses never throws', () => {
  const refuse = () => { throw new Error('blocked'); };
  for (const get of [refuse, () => null, () => undefined, () => ({ getItem: refuse, setItem: refuse })]) {
    assert.deepEqual(load(get), createProgress());
    assert.equal(save(get, createProgress()), false);
  }
});
test('nonsense starts fresh', () => {
  for (const text of ['', '{', 'null', '7', '"hi"', '[]', '{"coins":"many","collected":-4,"bumps":1.5}']) {
    assert.deepEqual(load(() => box(text)), createProgress(), text);
  }
});
test('a partly damaged save keeps the parts that make sense', () => {
  const got = (saved) => load(() => box(JSON.stringify(saved)));
  assert.deepEqual(got({ coins: 40, collected: null, bumps: 2 }), { ...createProgress(), coins: 40, collected: 40, bumps: 2 });
  assert.equal(got({ coins: 9999, collected: 9999 }).coins, 300);
  assert.equal(got({ coins: 300, collected: 300 }).coinsDone, true, 'the goal can never be stuck');
  assert.equal(got({ coins: 5, collected: 400, coinsDone: true }).coins, 300);
});
test('an older open tab cannot erase what a newer one saved', () => {
  const storage = box(), old = played(5), newer = played(60, 2);
  save(() => storage, newer);
  catchUp(() => storage, old);
  assert.deepEqual(old, newer);
});
test('catching up never undoes a bump, or progress when saving has stopped working', () => {
  const storage = box(), progress = played(20);
  save(() => storage, progress);
  bump(progress);
  collect(progress);
  const before = structuredClone(progress);
  for (const get of [() => storage, () => null, () => box(), () => box('{broken')]) {
    catchUp(get, progress);
    assert.deepEqual(progress, before);
  }
  const bumped = played(20), same = box();
  save(() => same, bumped);
  bump(bumped);
  catchUp(() => same, bumped);
  assert.equal(bumped.coins, 17);
});
const withBottles = (coins, bottles, place) => {
  const progress = played(coins);
  for (let i = 0; i < bottles; i++) openBottle(progress);
  for (const n of place) placePiece(progress, waitingPieces({ ...progress, placed: [] })[n]);
  return progress;
};
test('bottles and placed pieces come back', () => {
  const storage = box(), progress = withBottles(90, 4, [2, 0]);
  save(() => storage, progress);
  assert.deepEqual(load(() => storage), progress);
});
test('two tabs never lose a piece: what each one found and placed is put together', () => {
  const storage = box(), one = withBottles(90, 4, [0, 1]), two = withBottles(60, 3, [2]);
  save(() => storage, one);
  catchUp(() => storage, two);
  assert.equal(two.bottles, 4);
  assert.deepEqual([...two.placed].sort(), [...withBottles(90, 4, [0, 1, 2]).placed].sort());
  assert.equal(two.coins, 90);
});
test('an old tab cannot bring back a puzzle that was started again', () => {
  const storage = box(), old = withBottles(300, 12, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]), fresh = structuredClone(old);
  startAgain(fresh);
  save(() => storage, fresh);
  catchUp(() => storage, old);
  assert.deepEqual(old, fresh);
  save(() => storage, withBottles(300, 12, [0]));
  catchUp(() => storage, fresh);
  assert.equal(fresh.round, 1);
  assert.equal(fresh.coins, 0);
});
test('damaged puzzle notes keep what makes sense, and a save from before the puzzle still works', () => {
  const got = (saved) => load(() => box(JSON.stringify(saved)));
  const pieces = waitingPieces(withBottles(0, 3, []));
  assert.deepEqual(got({ bottles: 2, placed: [pieces[2], pieces[2], 99, 'x', null] }).placed, [pieces[2]]);
  assert.equal(got({ bottles: 2, placed: [pieces[2]] }).bottles, 3, 'a placed piece was surely found');
  assert.equal(got({ bottles: 50 }).bottles, 12);
  assert.deepEqual(got({ bottles: -1, placed: 'hello', round: 'two', celebrated: 7 }), createProgress());
  assert.deepEqual(got({ coins: 90, collected: 120, bumps: 3 }), { ...createProgress(), coins: 90, collected: 120, bumps: 3 });
});
