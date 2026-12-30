import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFinds, stepFinds, wantedPlaces, wayTo } from '../finds.js';
import { createBoat, stepBoat } from '../boat-rules.js';
import { BAND, LAND, toXZ } from '../water-band.js';

const degree = Math.PI / 180, dt = 1 / 30;
function dice(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
const apart = (a, b) => { const p = toXZ(a), q = toXZ(b); return Math.hypot(p.x - q.x, p.z - q.z); };
const boatAt = (angle, radius) => Object.assign(createBoat(), { angle: angle * degree, radius });
const everything = (finds) => [...finds.trails.flatMap((t) => t.coins), ...finds.buoys, ...(finds.chest ? [finds.chest] : [])];
const run = (finds, boat, seconds, random, treasure = false) => {
  const found = [];
  for (let t = 0; t < seconds; t += dt) found.push(...stepFinds(finds, boat, treasure, dt, random));
  return found;
};

test('it starts with three trails of five coins and three buoys, the first coins close by', () => {
  const boat = createBoat(), finds = createFinds(boat, dice(3));
  assert.deepEqual(finds.trails.map((t) => t.coins.length), [5, 5, 5]);
  assert.equal(finds.buoys.length, 3);
  assert.equal(finds.chest, null);
  const nearest = Math.min(...finds.trails.flatMap((t) => t.coins).map((c) => apart(c, boat)));
  assert.ok(nearest > 4 && nearest < 11);
});
test('everything is always in reachable water, and new things never land on the boat', () => {
  for (let seed = 1; seed <= 150; seed++) {
    const random = dice(seed * 977), boat = boatAt(-60 + random() * 275, 40 + random() * 30);
    const finds = createFinds(boat, random);
    const known = new Set();
    for (let round = 0; round < 6; round++) {
      for (const thing of everything(finds)) {
        assert.ok(thing.angle > BAND.minAngle + 2 * degree && thing.angle < BAND.maxAngle - 2 * degree);
        assert.ok(thing.radius >= BAND.minRadius && thing.radius <= BAND.maxRadius - 2);
        const { x, z } = toXZ(thing);
        for (const land of LAND) assert.ok(Math.hypot(x - land.x, z - land.z) > land.radius + 1.5, 'on land');
        if (round > 0 && !known.has(thing)) assert.ok(apart(thing, boat) >= 15, `only ${apart(thing, boat)} away`);
        known.add(thing);
      }
      // use everything up, move the boat somewhere else, and let new things appear
      for (const trail of finds.trails) for (const coin of trail.coins) coin.taken ??= 0;
      for (const buoy of finds.buoys) buoy.raised ??= 0;
      if (finds.chest) finds.chest.opened ??= 0;
      Object.assign(boat, { angle: (-60 + random() * 275) * degree, radius: 40 + random() * 30 });
      // step only until each thing is replaced, with the boat out of reach of collecting
      run(finds, boat, 20, random, true);
    }
  }
});
test('coins are collected one by one within 4 units', () => {
  const boat = createBoat(), random = dice(5), finds = createFinds(boat, random);
  const coin = finds.trails[1].coins[0];
  const beside = (away) => Object.assign(boat, { angle: coin.angle, radius: coin.radius + away });
  finds.trails[1].coins.slice(1).forEach((c) => { c.taken = 0; });
  beside(4.3);
  assert.equal(stepFinds(finds, boat, false, dt, random).filter((f) => f.kind === 'coin').length, 0);
  beside(3.8);
  assert.deepEqual(stepFinds(finds, boat, false, dt, random).filter((f) => f.kind === 'coin'), [{ kind: 'coin', count: 1 }]);
  assert.equal(stepFinds(finds, boat, false, dt, random).filter((f) => f.kind === 'coin').length, 0, 'only once');
});
test('a trap within 7 units gives 1 to 3 lobsters, once', () => {
  const seen = new Set();
  for (let seed = 1; seed < 40; seed++) {
    const random = dice(seed * 31), boat = createBoat(), finds = createFinds(boat, random), buoy = finds.buoys[0];
    Object.assign(boat, { angle: buoy.angle, radius: buoy.radius + 6.5 });
    const found = run(finds, boat, 3, random).filter((f) => f.kind === 'lobsters');
    assert.equal(found.length, 1);
    assert.equal(found[0].count, buoy.lobsters);
    seen.add(found[0].count);
  }
  assert.deepEqual([...seen].sort(), [1, 2, 3]);
});
test('a chest is there only when wanted, well around the point, and opens within 5 units', () => {
  for (let seed = 1; seed < 100; seed++) {
    const random = dice(seed * 53), boat = boatAt(-60 + random() * 275, 55), finds = createFinds(boat, random);
    run(finds, boat, 1, random, false);
    assert.equal(finds.chest, null);
    run(finds, boat, 1, random, true);
    assert.ok(Math.abs(finds.chest.angle - boat.angle) > 80 * degree);
    Object.assign(boat, { angle: finds.chest.angle, radius: finds.chest.radius - 4.5 });
    assert.equal(run(finds, boat, 1, random, true).filter((f) => f.kind === 'chest').length, 1);
  }
});
test('collected things come back after a short while', () => {
  const random = dice(8), boat = boatAt(80, 69), finds = createFinds(boat, random);
  const trail = finds.trails[0], old = trail.coins;
  old.forEach((coin) => { coin.taken = 0; });
  run(finds, boat, 3, random);
  assert.equal(trail.coins, old);
  run(finds, boat, 8, random);
  assert.notEqual(trail.coins, old);
  assert.ok(trail.coins.every((coin) => coin.taken === null));
});
test('the way to something follows the water, never across the land', () => {
  const boat = boatAt(-50, 50);
  const way = wayTo(boat, { angle: 200 * degree, radius: 50 });
  assert.ok(way.x > 0.99, 'the long way, to the right');
  assert.ok(way.distance > 200);
  assert.ok(wayTo(boat, { angle: -50 * degree, radius: 42 }).y > 0.99, 'closer in is plus');
});
test('only things still on the list are wanted', () => {
  const boat = createBoat(), random = dice(4), finds = createFinds(boat, random);
  assert.equal(wantedPlaces(finds, { coins: [5, 5], lobsters: [0, 1], treasure: [0, 0] }).length, 3);
  assert.equal(wantedPlaces(finds, { coins: [4, 5], lobsters: [1, 1], treasure: [0, 0] }).length, 15);
  finds.trails[0].coins[0].taken = 0;
  assert.equal(wantedPlaces(finds, { coins: [4, 5], lobsters: [1, 1], treasure: [0, 0] }).length, 14);
});
test('following the way to the nearest wanted thing always finishes what is asked', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const random = dice(seed * 101), boat = boatAt(-60 + random() * 275, 55), finds = createFinds(boat, random);
    const list = { coins: [0, 12], lobsters: [0, 3], treasure: [0, 1] };
    const name = { coin: 'coins', lobsters: 'lobsters', chest: 'treasure' };
    let t = 0;
    for (; t < 400 && Object.values(list).some(([have, need]) => have < need); t += dt) {
      const ways = wantedPlaces(finds, list).map((p) => wayTo(boat, p)).sort((a, b) => a.distance - b.distance);
      stepBoat(boat, ways[0] ?? { x: 0, y: 0 }, dt);
      for (const f of stepFinds(finds, boat, list.treasure[0] < 1, dt, random)) list[name[f.kind]][0] += f.count;
    }
    assert.ok(t < 400, `seed ${seed} never finished: ${JSON.stringify(list)}`);
  }
});
