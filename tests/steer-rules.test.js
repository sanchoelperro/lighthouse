import { test } from 'node:test';
import assert from 'node:assert/strict';
import { touchToPlace, goalFor, createHelm, stepHelm } from '../steer-rules.js';
import { FOV, cameraPose, followAngle } from '../camera-rules.js';
import { createBoat, stepBoat, boatSpeed } from '../boat-rules.js';
import { BAND, toXZ } from '../water-band.js';

const degree = Math.PI / 180, dt = 1 / 60;
const shapes = [768 / 954, 1024 / 698];
const noKeys = { x: 0, y: 0 };
const boatAt = (degrees, radius) => Object.assign(createBoat(), { angle: degrees * degree, radius });

// The opposite of touchToPlace: where on screen is this spot on the water?
function touchOn({ angle, radius }, pose, shape) {
  const minus = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((n, v, i) => n + v * b[i], 0);
  const unit = (a) => a.map((v) => v / Math.hypot(...a));
  const forward = unit(minus(pose.target, pose.position));
  const right = unit([-forward[2], 0, forward[0]]);
  const up = [-right[2] * forward[1], right[2] * forward[0] - right[0] * forward[2], right[0] * forward[1]];
  const { x, z } = toXZ({ angle, radius });
  const to = minus([x, 0, z], pose.position);
  const scale = Math.tan(FOV * Math.PI / 360) * dot(to, forward);
  return { across: dot(to, right) / (scale * shape), up: dot(to, up) / scale };
}

// Sail for a while. touch(t) says what the finger is doing at time t: null, or { across, up }
function sail(boat, helm, shape, seconds, touch, each = () => {}) {
  let camera = boat.angle;
  for (let t = 0; t < seconds; t += dt) {
    const finger = touch(t);
    const pose = cameraPose({ angle: camera, radius: boat.radius });
    stepBoat(boat, stepHelm(helm, { touch: { down: Boolean(finger), ...finger }, keys: noKeys }, boat, pose, shape, dt), dt);
    camera = followAngle(camera, boat.angle, dt);
    each(t);
  }
}

test('touching a spot on the water finds that spot', () => {
  for (const shape of shapes) for (const at of [-50, 11, 90, 170, 205]) {
    const pose = cameraPose({ angle: at * degree, radius: 50 });
    for (const [side, radius] of [[-10, 45], [8, 60], [0, 41], [5, 52]]) {
      const spot = { angle: (at + side) * degree, radius };
      const { across, up } = touchOn(spot, pose, shape);
      const found = touchToPlace(across, up, pose, shape);
      const a = toXZ(spot), b = toXZ(found);
      assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 0.1);
      assert.equal(found.beyond, false);
    }
  }
});
test('right of the boat sails right, left sails left', () => {
  for (const shape of shapes) for (let at = -50; at <= 205; at += 10) for (const side of [-1, 1]) {
    const boat = boatAt(at, 50), pose = cameraPose(boat);
    for (const up of [-0.9, -0.4, 0, 0.3, 0.6, 0.95]) {
      const goal = goalFor(touchToPlace(side * 0.6, up, pose, shape), boat);
      assert.ok(Math.sign(goal.angle - boat.angle) === side, `at ${at}, side ${side}, up ${up}`);
    }
  }
});
test('at the end of the water it stops instead of turning back', () => {
  for (const [start, side] of [[210, 1], [-55, -1]]) {
    const boat = boatAt(start, 50);
    let last = boat.angle;
    sail(boat, createHelm(), shapes[0], 20, () => ({ across: side * 0.9, up: 0 }), () => {
      assert.ok((boat.angle - last) * side >= -1e-6);
      last = boat.angle;
    });
    const end = side > 0 ? BAND.maxAngle : BAND.minAngle;
    assert.ok(Math.abs(boat.angle - end) * boat.radius < 2);
  }
});
test('every touch gives a goal inside the band', () => {
  for (const shape of shapes) for (const at of [-60, 0, 100, 215]) for (const radius of [40, 70]) {
    const boat = boatAt(at, radius), pose = cameraPose(boat);
    for (let i = 0; i <= 20; i++) for (let j = 0; j <= 20; j++) {
      const goal = goalFor(touchToPlace(i / 10 - 1, j / 10 - 1, pose, shape), boat);
      assert.ok(goal.angle >= BAND.minAngle && goal.angle <= BAND.maxAngle, `angle ${goal.angle}`);
      assert.ok(goal.radius >= BAND.minRadius && goal.radius <= BAND.maxRadius, `radius ${goal.radius}`);
    }
  }
});
test('the sky and the far side ask for no more than 60 degrees, at the same radius', () => {
  for (const shape of shapes) for (const up of [0.62, 0.8, 1]) {
    const boat = boatAt(80, 55), pose = cameraPose(boat);
    const place = touchToPlace(0.5, up, pose, shape);
    assert.equal(place.beyond, true, `up ${up}`);
    const goal = goalFor(place, boat);
    assert.equal(goal.radius, 55);
    assert.ok(Math.abs(goal.angle - boat.angle) <= 60 * degree + 1e-9);
  }
});
test('touching the lighthouse itself brings the boat closer', () => {
  for (const shape of shapes) for (const radius of [45, 70]) for (const up of [0.25, 0.4, 0.55]) {
    const boat = boatAt(75, radius), goal = goalFor(touchToPlace(0, up, cameraPose(boat), shape), boat);
    assert.ok(goal.radius < 41 && Math.abs(goal.angle - boat.angle) < 0.01, `up ${up}`);
  }
});
test('a tap sails there and stops', () => {
  for (const shape of shapes) for (const [side, radius] of [[12, 50], [-12, 60], [0, 41], [0, 57], [5, 45]]) {
    const boat = boatAt(80, 50), helm = createHelm();
    const spot = { angle: (80 + side) * degree, radius };
    const finger = touchOn(spot, cameraPose(boat), shape);
    let arrived = Infinity, past = 0;
    sail(boat, helm, shape, 14, (t) => (t < 0.1 ? finger : null), (t) => {
      if (!helm.goal) arrived = Math.min(arrived, t);
      past = Math.max(past, Math.sign(side) * (boat.angle - spot.angle) * boat.radius);
    });
    const a = toXZ(boat), b = toXZ(spot);
    assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 1.2, `missed by ${Math.hypot(a.x - b.x, a.z - b.z)}`);
    assert.ok(arrived < 12 && past < 0.7 && boatSpeed(boat) < 0.2);
  }
});
test('a hold keeps going, and letting go stops within 3 s', () => {
  const boat = boatAt(0, 50), helm = createHelm();
  sail(boat, helm, shapes[1], 8, () => ({ across: 0.7, up: -0.2 }));
  assert.ok(boat.angle > 40 * degree && boatSpeed(boat) > 6);
  sail(boat, helm, shapes[1], 3, () => null);
  assert.equal(helm.goal, null);
  assert.ok(boatSpeed(boat) < 0.2);
});
test('holding still on one side never flips direction', () => {
  for (const shape of shapes) for (const side of [-1, 1]) for (const up of [-0.6, -0.1, 0.5, 0.9]) {
    const boat = boatAt(75, 50);
    let last = boat.angle;
    sail(boat, createHelm(), shape, 20, () => ({ across: side * 0.5, up }), () => {
      assert.ok((boat.angle - last) * side >= -1e-6);
      last = boat.angle;
    });
  }
});
test('below the boat sails farther out, toward the lighthouse sails closer in', () => {
  for (const shape of shapes) {
    const boat = boatAt(75, 55), pose = cameraPose(boat);
    assert.ok(goalFor(touchToPlace(0, -0.95, pose, shape), boat).radius > 60);
    assert.ok(goalFor(touchToPlace(0, 0.3, pose, shape), boat).radius < 50);
  }
});
test('a touch is announced once, for the ripple', () => {
  const boat = boatAt(0, 50), helm = createHelm(), pose = cameraPose(boat);
  const step = (down) => { stepHelm(helm, { touch: { down, across: 0.2, up: 0 }, keys: noKeys }, boat, pose, 1, dt); return helm.justTouched; };
  assert.deepEqual([step(true), step(true), step(false), step(true)], [true, false, false, true]);
});
test('keys win over a touch and drop the goal', () => {
  const boat = boatAt(0, 50), helm = createHelm(), pose = cameraPose(boat);
  const touch = { down: true, across: 0.8, up: 0 };
  stepHelm(helm, { touch, keys: noKeys }, boat, pose, 1, dt);
  assert.ok(helm.goal);
  assert.deepEqual(stepHelm(helm, { touch, keys: { x: -1, y: 0 } }, boat, pose, 1, dt), { x: -1, y: 0 });
  assert.equal(helm.goal, null);
});
test('touches on the cliff beside the lighthouse never send the boat far around', () => {
  for (const shape of shapes) for (const radius of [40, 55, 70]) {
    const boat = boatAt(80, radius), pose = cameraPose(boat);
    let last = null;
    for (let up = -0.2; up < 0.9; up += 0.005) {
      const goal = goalFor(touchToPlace(0.06, up, pose, shape), boat), turn = (goal.angle - boat.angle) / degree;
      assert.ok(turn > 0 && turn < 25, `turn ${turn} at ${up}`);
      if (last !== null) assert.ok(Math.abs(turn - last) < 6, `jumps from ${last} to ${turn} at ${up}`);
      last = turn;
    }
  }
});
test('a tap still sails there when it takes over from a resting thumb', () => {
  const boat = boatAt(80, 50), helm = createHelm(), pose = cameraPose(boat);
  const step = (touch) => stepHelm(helm, { touch, keys: noKeys }, boat, pose, 1, dt);
  for (let i = 0; i < 60; i++) step({ down: true, across: -0.9, up: 0, number: 1 });
  step({ down: true, across: 0.6, up: -0.2, number: 2 });
  assert.equal(helm.justTouched, true);
  assert.ok(helm.goal.angle > boat.angle);
  step({ down: false, across: 0.6, up: -0.2, number: 2 });
  assert.ok(helm.goal, 'it was a tap, so keep sailing there');
});
