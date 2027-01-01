import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBoat, stepBoat, SPEED } from '../boat-rules.js';

const dt = 1 / 60, right = Math.PI / 2, left = -Math.PI / 2;
const boatAt = (radius, course) => Object.assign(createBoat(), { angle: 1.3, radius, course, speed: SPEED });
function sail(boat, course, seconds, each = () => {}) {
  for (let t = 0; t < seconds; t += dt) { stepBoat(boat, course, dt); each(boat); }
  return boat;
}

test('right increases the angle and left decreases it', () => {
  assert.ok(sail(boatAt(55, right), right, 2).angle > 1.3);
  assert.ok(sail(boatAt(55, left), left, 2).angle < 1.3);
});
test('a course toward the lighthouse comes closer, away goes farther out', () => {
  assert.ok(sail(boatAt(55, 0), 0, 1).radius < 55);
  assert.ok(sail(boatAt(55, Math.PI), Math.PI, 1).radius > 55);
});
test('it sets off gently, reaches 5 units a second and never slows down again', () => {
  const boat = createBoat();
  assert.ok(boat.speed < 1);
  sail(boat, right, 4);
  assert.ok(boat.speed > 4.8);
  sail(boat, left, 10, (b) => assert.ok(b.speed > 4.8 && b.speed <= 5));
});
test('the bow points the way it is going', () => {
  const boat = boatAt(55, right), before = { ...boat };
  stepBoat(boat, right, dt);
  const place = ({ angle, radius }) => [radius * Math.sin(angle), radius * Math.cos(angle)];
  const [x1, z1] = place(before), [x2, z2] = place(boat);
  const off = Math.atan2(x2 - x1, z2 - z1) - boat.heading;
  assert.ok(Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < 0.02);
});
test('turning back takes a few calm seconds and uses the side with more room', () => {
  for (const [radius, side] of [[43, 1], [67, -1]]) {
    const boat = boatAt(radius, right);
    let t = 0, most = 0;
    for (; Math.abs(boat.course - left) > 0.1 && Math.abs(boat.course - left - 2 * Math.PI) > 0.1; t += dt) {
      assert.ok(t < 10, 'it never finished turning');
      stepBoat(boat, left, dt);
      most = Math.max(most, (radius - boat.radius) * side);
    }
    assert.ok(t > 1.5 && t < 6, `took ${t}`);
    assert.ok(most < 0.5, `swung ${most} the wrong way`);
  }
});
