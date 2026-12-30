import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BAND, LAND, SHORE_X, CAST_DISTANCE, CAMERA_BEHIND, toXZ } from '../water-band.js';

const degree = Math.PI / 180;

// Visit the whole band of water in small steps, looking at a point some way in or out from the boat
function* spots(offset) {
  for (let angle = BAND.minAngle; angle <= BAND.maxAngle + 1e-9; angle += degree) {
    for (let radius = BAND.minRadius; radius <= BAND.maxRadius; radius++) {
      yield toXZ({ angle, radius: radius + offset });
    }
  }
}
const gapToLand = ({ x, z }) => Math.min(...LAND.map((l) => Math.hypot(x - l.x, z - l.z) - l.radius));
const smallestGap = (offset) => Math.min(...[...spots(offset)].map(gapToLand));

test('the band goes most of the way around', () => {
  assert.ok(Math.abs(BAND.minAngle - -60 * degree) < 1e-9);
  assert.ok(Math.abs(BAND.maxAngle - 215 * degree) < 1e-9);
});
test('boat keeps at least 8 units from land everywhere in the band', () => {
  assert.ok(smallestGap(0) >= 8);
});
test('the float always lands in open water', () => {
  assert.ok(smallestGap(-CAST_DISTANCE) >= 3);
});
test('the camera is never over land', () => {
  assert.ok(smallestGap(CAMERA_BEHIND) >= 8);
  assert.ok(Math.min(...[...spots(CAMERA_BEHIND)].map((p) => p.x)) > SHORE_X + 10);
});
test('toXZ puts angle 0 in front', () => {
  assert.deepEqual(toXZ({ angle: 0, radius: 40 }), { x: 5, z: 41 });
});
