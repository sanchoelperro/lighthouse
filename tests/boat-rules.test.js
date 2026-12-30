import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBoat, stepBoat, boatSpeed } from '../boat-rules.js';
import { BAND, TOWER, toXZ } from '../water-band.js';

const still = { x: 0, y: 0 };
const dt = 1 / 60;
function sail(boat, steer, seconds, each = () => {}) {
  for (let t = 0; t < seconds; t += dt) { stepBoat(boat, steer, dt); each(boat); }
  return boat;
}

test('right increases the angle and left decreases it', () => {
  assert.ok(sail(createBoat(), { x: 1, y: 0 }, 2).angle > createBoat().angle);
  assert.ok(sail(createBoat(), { x: -1, y: 0 }, 2).angle < createBoat().angle);
});
test('up moves closer in, down moves farther out', () => {
  const middle = () => Object.assign(createBoat(), { radius: 55 });
  assert.ok(sail(middle(), { x: 0, y: 1 }, 1).radius < 55);
  assert.ok(sail(middle(), { x: 0, y: -1 }, 1).radius > 55);
});
test('speed builds to 8 units a second and no higher', () => {
  let fastest = 0;
  const watch = (b) => { fastest = Math.max(fastest, boatSpeed(b)); };
  const boat = sail(createBoat(), { x: 1, y: 0 }, 5, watch);
  assert.ok(boatSpeed(boat) >= 7.5);
  sail(Object.assign(createBoat(), { radius: 65 }), { x: 1, y: 1 }, 5, watch);   // diagonal is no faster
  assert.ok(fastest <= 8 + 1e-9);
});
test('letting go slows it to under 0.2 within 3 seconds', () => {
  const boat = sail(createBoat(), { x: 1, y: 0 }, 5);
  assert.ok(boatSpeed(sail(boat, still, 3)) < 0.2);
});
test('holding any direction for 120 seconds never leaves the band', () => {
  for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) {
    sail(createBoat(), { x, y }, 120, (b) => {
      assert.ok(b.angle >= BAND.minAngle && b.angle <= BAND.maxAngle, `angle ${b.angle}`);
      assert.ok(b.radius >= BAND.minRadius && b.radius <= BAND.maxRadius, `radius ${b.radius}`);
    });
  }
});
test('it eases into a limit', () => {
  const boat = sail(createBoat(), { x: 0, y: -1 }, 0.5);
  boat.radius = 55; boat.inSpeed = -8;
  let last = Infinity;
  sail(boat, { x: 0, y: -1 }, 20, (b) => {
    if (b.radius < BAND.maxRadius - 6) return;
    assert.ok(boatSpeed(b) <= last + 1e-9);
    last = boatSpeed(b);
  });
  assert.ok(BAND.maxRadius - boat.radius < 0.5, 'it does get there');
  assert.ok(last < 1);
});
test('once stopped, the bow turns to face the tower within 3 seconds', () => {
  const boat = sail(createBoat(), { x: 1, y: 0 }, 5);
  while (boatSpeed(boat) >= 0.2) stepBoat(boat, still, dt);
  sail(boat, still, 3);
  const { x, z } = toXZ(boat);
  const want = Math.atan2(TOWER.x - x, TOWER.z - z);
  const off = Math.atan2(Math.sin(boat.heading - want), Math.cos(boat.heading - want));
  assert.ok(Math.abs(off) < 5 * Math.PI / 180, `off by ${off}`);
});
