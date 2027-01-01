import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, createQuality, stepQuality } from '../quality.js';

// Run at a steady speed for a while. Gives back the moments (in seconds) when the level changed.
function run(quality, framesPerSecond, seconds) {
  const changes = [];
  for (let i = 1; i <= seconds * framesPerSecond; i++) {
    if (stepQuality(quality, 1 / framesPerSecond)) changes.push(i / framesPerSecond);
  }
  return changes;
}
const settled = () => { const q = createQuality(); run(q, 60, 5); return q; };

test('60 and 30 frames a second change nothing', () => {      // 30 is Low Power Mode
  for (const speed of [60, 30]) {
    const quality = createQuality();
    assert.deepEqual(run(quality, speed, 60), []);
    assert.equal(quality.level, 0);
    assert.ok(Math.abs(quality.framesPerSecond - speed) < 1);
  }
});
test('under 28 for 3 seconds in a row drops one level', () => {
  const quality = settled();
  assert.deepEqual(run(quality, 20, 2), []);
  const [when] = run(quality, 20, 2.5);
  assert.ok(when > 0.5 && when < 2.5);
  assert.equal(quality.level, 1);
});
test('a slow second or two among fast ones does not count', () => {
  const quality = settled();
  for (let i = 0; i < 5; i++) { run(quality, 20, 2); run(quality, 60, 3); }
  assert.equal(quality.level, 0);
});
test('it waits 3 more seconds before dropping again, and stops at the last level', () => {
  const quality = settled();
  const changes = run(quality, 20, 60);
  assert.equal(changes.length, LEVELS.length - 1);
  assert.ok(changes[1] - changes[0] >= 2.9);
  assert.equal(quality.level, LEVELS.length - 1);
});
test('the first 3 seconds after loading do not count', () => {
  const quality = createQuality();
  run(quality, 15, 3);
  run(quality, 60, 10);
  assert.equal(quality.level, 0);
  assert.ok(run(createQuality(), 15, 20)[0] > 5.5);
});
test('a pause of over a quarter of a second is ignored', () => {
  const quality = settled();
  for (let i = 0; i < 20; i++) { stepQuality(quality, 30); run(quality, 60, 1); }
  assert.equal(quality.level, 0);
});
test('a picture that only ever crawls still counts as slow', () => {
  const quality = createQuality();
  run(quality, 2, 40);
  assert.ok(quality.level > 0);
});
test('it never goes back up', () => {
  const quality = settled();
  run(quality, 20, 5);
  const level = quality.level;
  assert.ok(level > 0);
  assert.deepEqual(run(quality, 60, 60), []);
  assert.equal(quality.level, level);
});
