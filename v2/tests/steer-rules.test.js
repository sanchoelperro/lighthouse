import { test } from 'node:test';
import assert from 'node:assert/strict';
import { touchToPlace, goalFor, createHelm, stepHelm, nudge } from '../steer-rules.js';
import { FOV, cameraPose, followAngle } from '../camera-rules.js';
import { createBoat, stepBoat, SPEED } from '../boat-rules.js';
import { createFinds } from '../finds.js';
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
function sail(boat, helm, shape, seconds, touch, { each = () => {}, keys = () => noKeys, traps = [] } = {}) {
  let camera = boat.angle;
  for (let t = 0; t < seconds; t += dt) {
    const finger = touch(t), pose = cameraPose({ angle: camera, radius: boat.radius });
    stepBoat(boat, stepHelm(helm, { touch: { down: Boolean(finger), number: 1, ...finger }, keys: keys(t) }, boat, pose, shape, traps, dt), dt);
    camera = followAngle(camera, boat.angle, dt);
    each(t, camera);
  }
}
const nobody = () => null;
const way = (boat) => Math.sign(Math.sin(boat.course));
const sailing = (degrees, radius, going = 1) => Object.assign(boatAt(degrees, radius), { course: going * Math.PI / 2, speed: SPEED });
const inBand = (b) => b.angle > BAND.minAngle && b.angle < BAND.maxAngle && b.radius >= BAND.minRadius && b.radius <= BAND.maxRadius;
function dice(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }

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
test('below the boat sails farther out, toward the lighthouse sails closer in', () => {
  for (const shape of shapes) {
    const boat = boatAt(75, 55), pose = cameraPose(boat);
    assert.ok(goalFor(touchToPlace(0, -0.95, pose, shape), boat).radius > 60);
    assert.ok(goalFor(touchToPlace(0, 0.3, pose, shape), boat).radius < 50);
  }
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
test('with nobody touching, it sails from end to end and back, over and over', () => {
  for (const radius of [43, 55, 67]) {
    const boat = sailing(80, radius), helm = createHelm(boat);
    let turns = 0, last = way(boat), least = Infinity, most = -Infinity;
    sail(boat, helm, shapes[0], 240, nobody, { each: () => {
      assert.ok(inBand(boat), `${boat.angle / degree} ${boat.radius}`);
      if (helm.turnedBack) turns++;
      least = Math.min(least, boat.angle); most = Math.max(most, boat.angle);
      last = way(boat);
    } });
    assert.ok(turns >= 3 && turns < 10, `${turns} turns`);
    assert.ok(least < -40 * degree && most > 195 * degree, 'it uses the whole water');
  }
});
test('a tap turns it to the side that was touched, and it carries on that way', () => {
  for (const shape of shapes) for (const going of [-1, 1]) for (const side of [-1, 1]) for (const up of [-0.5, 0, 0.4, 0.8]) {
    const boat = sailing(80, 55, going), helm = createHelm(boat);
    sail(boat, helm, shape, 6, (t) => (t < 0.1 ? { across: side * 0.6, up } : null));
    assert.equal(way(boat), side);
    const then = boat.angle;
    sail(boat, helm, shape, 5, nobody);
    assert.ok((boat.angle - then) * side > 0.2, 'still going');
  }
});
test('it sails through the spot that was tapped, then keeps that distance from the lighthouse', () => {
  for (const shape of shapes) for (const [side, radius] of [[18, 50], [-18, 60], [15, 45], [-16, 52], [22, 66]]) {
    const boat = sailing(80, 55), helm = createHelm(boat), spot = { angle: (80 + side) * degree, radius };
    const finger = touchOn(spot, cameraPose(boat), shape);
    if (Math.abs(finger.across) > 1 || Math.abs(finger.up) > 1) continue;
    let nearest = Infinity;
    const b = toXZ(spot);
    sail(boat, helm, shape, 11, (t) => (t < 0.1 ? finger : null), { each: () => {
      const a = toXZ(boat);
      nearest = Math.min(nearest, Math.hypot(a.x - b.x, a.z - b.z));
    } });
    assert.ok(nearest < 3, `missed by ${nearest}`);
    assert.ok(Math.abs(boat.radius - radius) < 1.5, `at ${boat.radius}, not ${radius}`);
  }
});
test('a tap just above or below the boat changes its distance but not its way', () => {
  for (const going of [-1, 1]) for (const [up, closer] of [[0.35, true], [-0.95, false]]) {
    const boat = sailing(80, 55, going), helm = createHelm(boat);
    sail(boat, helm, shapes[0], 8, (t) => (t < 0.1 ? { across: 0, up } : null), { each: () => assert.equal(way(boat), going) });
    assert.ok(closer ? boat.radius < 47 : boat.radius > 60, `radius ${boat.radius}`);
  }
});
test('holding a finger still never makes it dither', () => {
  for (const shape of shapes) for (let across = -0.9; across <= 0.9; across += 0.15) for (const up of [-0.9, -0.6, -0.1, 0.5]) for (const going of [-1, 1]) {
    const boat = sailing(60, 55, going), helm = createHelm(boat);
    let changes = 0, last = helm.way;
    sail(boat, helm, shape, 12, () => ({ across, up }), { each: () => { if (helm.way !== last) changes++; last = helm.way; } });
    assert.ok(changes <= 1, `${changes} changes at ${across}, ${up}`);
  }
});
test('a finger or key held against the end of the water gets one calm turn back', () => {
  for (const [start, side] of [[195, 1], [-40, -1]]) for (const how of ['finger', 'key']) {
    const boat = sailing(start, 55, side), helm = createHelm(boat);
    let changes = 0, last = helm.way;
    sail(boat, helm, shapes[0], 20, () => (how === 'finger' ? { across: side * 0.8, up: 0 } : null), {
      keys: () => (how === 'key' ? { x: side, y: 0 } : noKeys),
      each: () => { assert.ok(inBand(boat)); if (helm.way !== last) changes++; last = helm.way; }
    });
    assert.equal(changes, 1, how);
    assert.equal(way(boat), -side);
    sail(boat, helm, shapes[0], 1, nobody);                       // let go, then ask again
    sail(boat, helm, shapes[0], 5, () => ({ across: side * 0.8, up: 0 }));
    assert.equal(way(boat), side);
  }
});
test('ten minutes of wild touching never stops it or takes it off the water', () => {
  const random = dice(77), boat = sailing(10, 50), helm = createHelm(boat);
  let finger = null, next = 0;
  sail(boat, helm, shapes[1], 600, (t) => {
    if (t > next) { next = t + random() * 3; finger = random() < 0.4 ? null : { across: random() * 2 - 1, up: random() * 2 - 1, number: t }; }
    return finger;
  }, { each: () => { assert.ok(inBand(boat)); assert.ok(boat.speed > 4.8); } });
});
test('the keyboard steers the same way', () => {
  const boat = sailing(80, 55), helm = createHelm(boat), press = (x, y) => ({ keys: () => ({ x, y }) });
  sail(boat, helm, 1, 4, nobody, press(-1, 0));
  assert.equal(way(boat), -1);
  sail(boat, helm, 1, 4, nobody, press(0, 1));
  assert.ok(boat.radius < 50 && way(boat) === -1);
  sail(boat, helm, 1, 4, nobody, press(1, -1));
  assert.ok(way(boat) === 1);
});
test('a touch is announced once, and a second finger taking over is a new touch', () => {
  const boat = sailing(0, 50), helm = createHelm(boat), pose = cameraPose(boat);
  const step = (down, number) => { stepHelm(helm, { touch: { down, across: 0.2, up: 0, number }, keys: noKeys }, boat, pose, 1, [], dt); return helm.justTouched; };
  assert.deepEqual([step(true, 1), step(true, 1), step(true, 2), step(false, 2), step(true, 3)], [true, false, true, false, true]);
});
test('after 8 untouched seconds it is resting, and any touch or key wakes it', () => {
  const boat = sailing(20, 50), helm = createHelm(boat);
  assert.equal(helm.resting, true, 'before the first touch too');
  sail(boat, helm, 1, 0.1, () => ({ across: 0.5, up: 0 }));
  assert.equal(helm.resting, false);
  sail(boat, helm, 1, 7.8, nobody);
  assert.equal(helm.resting, false);
  sail(boat, helm, 1, 0.5, nobody);
  assert.equal(helm.resting, true);
  sail(boat, helm, 1, 0.1, nobody, { keys: () => ({ x: 1, y: 0 }) });
  assert.equal(helm.resting, false);
});
test('a resting boat sails around every trap by itself', () => {
  const apart = (a, b) => { const p = toXZ(a), q = toXZ(b); return Math.hypot(p.x - q.x, p.z - q.z); };
  for (let seed = 1; seed <= 60; seed++) {
    const random = dice(seed * 401), boat = sailing(80, 42 + random() * 26), helm = createHelm(boat);
    const { traps } = createFinds(boat, random);                  // placed just as in the real game
    sail(boat, helm, 1, 130, nobody, { traps, each: () => {
      for (const trap of traps) assert.ok(apart(trap, boat) > 4.5, `seed ${seed}: ${apart(trap, boat)}`);
    } });
  }
});
test('a bump nudges the boat to the side of the trap it is already on, without stopping it', () => {
  for (const [radius, trapAt, outward] of [[55, 53, true], [55, 57, false], [43, 44.5, true], [67, 66, false]]) {
    const boat = sailing(80, radius), helm = createHelm(boat), trap = { angle: boat.angle + 3 / radius, radius: trapAt };
    helm.goal = { ...trap };
    nudge(helm, boat, trap);
    assert.equal(helm.goal, null);
    sail(boat, helm, 1, 4, nobody);
    assert.ok(Math.abs(boat.radius - trapAt) > 6 && boat.radius > trapAt === outward, `${radius} ${trapAt}: ${boat.radius}`);
    assert.equal(way(boat), 1);
  }
});
