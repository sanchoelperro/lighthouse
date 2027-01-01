import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFinds, stepFinds, coinsLeft, wayTo } from '../finds.js';
import { createBoat, stepBoat } from '../boat-rules.js';
import { createHelm, stepHelm } from '../steer-rules.js';
import { BAND, LAND, toXZ } from '../water-band.js';

const degree = Math.PI / 180, dt = 1 / 30;
function dice(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
const apart = (a, b) => { const p = toXZ(a), q = toXZ(b); return Math.hypot(p.x - q.x, p.z - q.z); };
const boatAt = (angle, radius) => Object.assign(createBoat(), { angle: angle * degree, radius });
const coinsOf = (finds) => finds.trails.flatMap((t) => t.coins);
const run = (finds, boat, seconds, random, resting = false, wantsBottle = false) => {
  const found = [];
  for (let t = 0; t < seconds; t += dt) found.push(...stepFinds(finds, boat, { resting, wantsBottle }, dt, random));
  return found;
};
const beside = (boat, thing, away) => Object.assign(boat, { angle: thing.angle, radius: thing.radius + (thing.radius > 55 ? -away : away) });

test('it starts with three trails of five coins and seven traps, the first coins close by', () => {
  const boat = createBoat(), finds = createFinds(boat, dice(3));
  assert.deepEqual(finds.trails.map((t) => t.coins.length), [5, 5, 5]);
  assert.equal(finds.traps.length, 7);
  const nearest = Math.min(...coinsOf(finds).map((c) => apart(c, boat)));
  assert.ok(nearest > 4 && nearest < 11);
});
test('wherever things appear, they are fair: clear of the boat, the coins, the ends and each other', () => {
  for (let seed = 1; seed <= 150; seed++) {
    const random = dice(seed * 977), boat = boatAt(-60 + random() * 275, 40 + random() * 30), finds = createFinds(boat, random);
    const known = new Set();
    for (let round = 0; round < 6; round++) {
      for (const coin of coinsOf(finds)) {
        assert.ok(coin.radius >= BAND.minRadius && coin.radius <= BAND.maxRadius - 2);
        const { x, z } = toXZ(coin);
        for (const land of LAND) assert.ok(Math.hypot(x - land.x, z - land.z) > land.radius + 1.5, 'on land');
        if (round && !known.has(coin)) assert.ok(apart(coin, boat) >= 15);
        known.add(coin);
      }
      for (const trap of finds.traps) {
        if (!known.has(trap)) assert.ok(apart(trap, boat) >= 20, `trap ${apart(trap, boat)} from the boat`);
        known.add(trap);
        for (const coin of coinsOf(finds)) if (coin.taken === null) assert.ok(apart(trap, coin) >= 9, `trap ${apart(trap, coin)} from a coin`);
        for (const other of finds.traps) if (other !== trap) assert.ok(apart(trap, other) >= 25);
        assert.ok(trap.radius >= 44 && trap.radius <= 66, 'room to pass');
        assert.ok(Math.min(trap.angle - BAND.minAngle, BAND.maxAngle - trap.angle) * trap.radius >= 24.9, 'room to turn at the ends');
      }
      for (const coin of coinsOf(finds)) coin.taken ??= 0;
      for (const trap of finds.traps) trap.age = 1000;
      Object.assign(boat, { angle: (-60 + random() * 275) * degree, radius: 40 + random() * 30 });
      run(finds, boat, 12, random, true);
    }
  }
});
test('coins are collected one by one within 4 units', () => {
  const boat = createBoat(), random = dice(5), finds = createFinds(boat, random), [coin, ...rest] = finds.trails[1].coins;
  rest.forEach((c) => { c.taken = 0; });
  beside(boat, coin, 4.3);
  assert.deepEqual(stepFinds(finds, boat, {}, dt, random), []);
  beside(boat, coin, 3.8);
  assert.deepEqual(stepFinds(finds, boat, {}, dt, random), [{ kind: 'coin' }]);
  assert.deepEqual(stepFinds(finds, boat, {}, dt, random), [], 'only once');
});
test('touching a trap is one bump, then 5 safe seconds', () => {
  const boat = createBoat(), random = dice(9), finds = createFinds(boat, random), [trap] = finds.traps;
  beside(boat, trap, 4.7);
  assert.deepEqual(run(finds, boat, 1, random), []);
  beside(boat, trap, 4.3);
  assert.deepEqual(run(finds, boat, 4.9, random), [{ kind: 'bump', trap }]);
  assert.equal(run(finds, boat, 0.3, random).length, 1, 'and only then again');
});
test('a resting boat is never bumped', () => {
  const boat = createBoat(), random = dice(9), finds = createFinds(boat, random);
  beside(boat, finds.traps[0], 1);
  assert.deepEqual(run(finds, boat, 10, random, true), []);
});
test('a trap moves somewhere new only when it is old and the boat is far away', () => {
  const random = dice(12), boat = createBoat(), finds = createFinds(boat, random), [trap] = finds.traps;
  beside(boat, trap, 20);
  run(finds, boat, 90, random, true);
  assert.equal(finds.traps[0], trap);
  boat.angle += (trap.angle > 1.3 ? -1 : 1) * 1.6;
  run(finds, boat, 1, random, true);
  assert.notEqual(finds.traps[0], trap);
  assert.equal(finds.traps.length, 7);
});
test('collected coins come back after a short while', () => {
  const random = dice(8), boat = boatAt(80, 69), finds = createFinds(boat, random), trail = finds.trails[0], old = trail.coins;
  old.forEach((coin) => { coin.taken = 0; });
  run(finds, boat, 3, random, true);
  assert.equal(trail.coins, old);
  run(finds, boat, 8, random, true);
  assert.notEqual(trail.coins, old);
  assert.equal(coinsLeft(finds).length, 15);
});
test('the way to something follows the water, never across the land', () => {
  const boat = boatAt(-50, 50), way = wayTo(boat, { angle: 200 * degree, radius: 50 });
  assert.ok(way.x > 0.99 && way.distance > 200);
  assert.ok(wayTo(boat, { angle: -50 * degree, radius: 42 }).y > 0.99, 'closer in is plus');
});
test('a bottle floats only when wanted, well around the point, clear of coins and traps', () => {
  for (let seed = 1; seed < 120; seed++) {
    const random = dice(seed * 53), boat = boatAt(-60 + random() * 275, 55), finds = createFinds(boat, random);
    run(finds, boat, 1, random, true);
    assert.equal(finds.bottle, null);
    run(finds, boat, 1, random, true, true);
    const { bottle } = finds;
    assert.ok(Math.abs(bottle.angle - boat.angle) >= 75 * degree);
    assert.ok(bottle.radius >= 44 && bottle.radius <= 66);
    for (const coin of coinsLeft(finds)) assert.ok(apart(bottle, coin) >= 9);
    for (const trap of finds.traps) assert.ok(apart(bottle, trap) >= 12);
    for (const trap of finds.traps) trap.age = 1000;
    run(finds, boat, 1, random, true, true);
    for (const trap of finds.traps) assert.ok(apart(bottle, trap) >= 12, 'new traps keep clear of it too');
    beside(boat, bottle, 4.7);
    assert.equal(run(finds, boat, 0.5, random, true).filter((f) => f.kind === 'bottle').length, 1);
    run(finds, boat, 3, random, true);
    assert.equal(finds.bottle, null);
  }
});
test('every coin can be reached by heading straight for it, even near the two ends', () => {
  const noKeys = { x: 0, y: 0 }, quiet = { down: false, across: 0, up: 0, number: 0 };
  const pose = { position: [0, 13, 0], target: [1, 0, 0] };
  let nearEnds = 0;
  for (let seed = 1; seed < 1500; seed++) {
    const random = dice(seed * 71), finds = createFinds(createBoat(), random);
    for (const coin of coinsLeft(finds)) {
      const side = coin.angle > 1.35 ? 1 : -1, end = side > 0 ? BAND.maxAngle - coin.angle : coin.angle - BAND.minAngle;
      if (end * coin.radius > 9) continue;
      nearEnds++;
      const boat = Object.assign(boatAt(0, 55), { angle: coin.angle - side * 30 / coin.radius, course: side * Math.PI / 2, speed: 5 });
      const helm = createHelm(boat);
      Object.assign(helm, { goal: { ...coin }, lane: coin.radius, idle: 0 });
      let nearest = Infinity;
      for (let t = 0; t < 9; t += dt) {
        stepBoat(boat, stepHelm(helm, { touch: quiet, keys: noKeys }, boat, pose, 1, [], dt), dt);
        nearest = Math.min(nearest, apart(coin, boat));
      }
      assert.ok(nearest < 4, `passed ${nearest} away, ${end / degree} degrees from the end at ${coin.radius}`);
    }
  }
  assert.ok(nearEnds > 20, `only ${nearEnds} looked at`);
});
