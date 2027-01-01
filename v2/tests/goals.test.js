import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  COIN_GOAL, createProgress, collect, bump, bumpWords, hintFor,
  bottlesDue, openBottle, waitingPieces, placePiece, puzzleDone, isFinished, startAgain
} from '../goals.js';
import { LIGHTHOUSE } from '../portland-head.js';

const withCoins = (n) => { const p = createProgress(); for (let i = 0; i < n; i++) collect(p); return p; };

test('the goal is 300 coins, and reaching it is announced once', () => {
  assert.equal(COIN_GOAL, 300);
  const progress = withCoins(299);
  assert.equal(progress.coinsDone, false);
  assert.equal(collect(progress), true);
  assert.equal(progress.coinsDone, true);
  assert.equal(collect(progress), false);
  assert.equal(progress.coins, 300, 'it never shows more than the goal');
});
test('a bump costs 3 coins, and never goes below zero', () => {
  for (const [have, lost] of [[10, 3], [3, 3], [2, 2], [0, 0]]) {
    const progress = withCoins(have);
    assert.equal(bump(progress), lost);
    assert.equal(progress.coins, have - lost);
    assert.equal(progress.collected, have, 'what was picked up still counts');
  }
});
test('once the coins are done, a bump costs nothing', () => {
  const progress = withCoins(300);
  assert.equal(bump(progress), 0);
  assert.equal(progress.coins, 300);
  assert.equal(progress.coinsDone, true);
});
test('the words after a bump are friendly and true', () => {
  assert.equal(bumpWords(3), 'Bump! 3 coins for repairs.');
  assert.equal(bumpWords(1), 'Bump! 1 coin for repairs.');
  assert.equal(bumpWords(0), 'Bump! No harm done.');
});
test('hints come one at a time and go away', () => {
  const progress = createProgress();
  assert.equal(hintFor(progress, { steered: false, trapNear: false }), 'Touch the water to steer');
  assert.equal(hintFor(progress, { steered: true, trapNear: false }), 'Sail to the gold coins');
  collect(progress);
  assert.equal(hintFor(progress, { steered: true, trapNear: true }), 'Steer around the lobster traps');
  assert.equal(hintFor(progress, { steered: true, trapNear: false }), null);
  bump(progress);
  assert.equal(hintFor(progress, { steered: true, trapNear: true }), null, 'a bump explains itself');
  assert.equal(hintFor(progress, { steered: true, trapNear: false, bottleAfloat: true }), 'A bottle! Follow the golden arrow');
  openBottle(progress);
  assert.equal(hintFor(progress, { steered: true, trapNear: false }), 'Press Puzzle to place your piece');
  placePiece(progress, waitingPieces(progress)[0]);
  assert.equal(hintFor(progress, { steered: true, trapNear: false, bottleAfloat: true }), null);
});
test('the first bottle comes after 10 coins, then one for every 25, twelve in all', () => {
  assert.deepEqual([0, 9, 10, 34, 35, 60, 284, 285, 5000].map(bottlesDue), [0, 0, 1, 1, 2, 3, 11, 12, 12]);
  assert.ok(COIN_GOAL >= 285, 'all twelve are there before the coins are done');
});
test('each bottle brings a different message and a different piece', () => {
  const progress = createProgress(), got = Array.from({ length: 12 }, () => openBottle(progress));
  assert.equal(new Set(got.map((g) => g.message)).size, 12);
  assert.deepEqual(got.map((g) => g.piece).sort((a, b) => a - b), [...Array(12).keys()]);
  assert.equal(openBottle(progress), null, 'and never a thirteenth');
  assert.equal(progress.bottles, 12);
});
test('a piece waits until it is placed, and is never lost or placed twice', () => {
  const progress = createProgress(), first = openBottle(progress).piece, second = openBottle(progress).piece;
  assert.deepEqual(waitingPieces(progress), [first, second]);
  assert.equal(placePiece(progress, second), false);
  assert.equal(placePiece(progress, second), false);
  assert.deepEqual([waitingPieces(progress), progress.placed], [[first], [second]]);
  const notFound = [...Array(12).keys()].find((n) => n !== first && n !== second);
  placePiece(progress, notFound);
  assert.deepEqual(progress.placed, [second], 'a piece from an unopened bottle cannot be placed');
});
test('the last piece is announced, and the lighthouse is finished when the coins are done too', () => {
  const progress = withCoins(50);
  for (let i = 0; i < 12; i++) openBottle(progress);
  const order = waitingPieces(progress);
  assert.deepEqual(order.map((piece) => placePiece(progress, piece)), [...Array(11).fill(false), true]);
  assert.equal(puzzleDone(progress), true);
  assert.equal(isFinished(progress), false);
  while (!collect(progress));
  assert.equal(isFinished(progress), true);
});
test('starting again is a fresh count that remembers how many were finished', () => {
  const progress = withCoins(300);
  while (openBottle(progress));
  waitingPieces(progress).forEach((piece) => placePiece(progress, piece));
  progress.celebrated = true;
  startAgain(progress);
  assert.deepEqual(progress, { ...createProgress(), round: 1 });
});
test('every message is short enough to read while sailing', () => {
  for (const words of LIGHTHOUSE.messages) assert.ok(words.length > 20 && words.length <= 110, `${words.length}: ${words}`);
});
