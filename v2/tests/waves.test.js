import { test } from 'node:test';
import assert from 'node:assert/strict';
import { waveHeight, waveAlongX, waveAlongZ } from '../waves.js';

test('waves match the original formula', () => {
  assert.equal(waveHeight(0, 0, 0), 0.25);
  assert.ok(Math.abs(waveHeight(10, 20, 3)
    - (Math.sin(5.5) * 0.3 + Math.cos(10.5) * 0.25)) < 1e-9);
});
test('waveHeight is the sum of its two halves', () => {
  for (const [x, z, time] of [[0, 0, 0], [12, -30, 4.5], [-200, 77, 100]]) {
    assert.equal(waveHeight(x, z, time), waveAlongX(x, time) + waveAlongZ(z, time));
  }
});
