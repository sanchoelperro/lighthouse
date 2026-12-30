// ===== Things to find: coins, lobster buoys and treasure chests (no drawing here) =====
import { BAND, toXZ } from './water-band.js';

// ----- Numbers to play with -----
const TRAILS = 3, COINS = 5;          // how many trails, and coins in each
const COIN_GAP = 4.5;                 // from one coin to the next
const BUOYS = 3;
const COIN_REACH = 4, TRAP_REACH = 7, CHEST_REACH = 5;     // sail this near to collect
const AWAY_FROM_BOAT = 15;            // new things never appear closer than this
const APART = 9;                      // and they keep this far from one another
const COINS_BACK = 6, BUOY_BACK = 8;  // seconds until new ones appear
export const TRAP_SECONDS = 6;        // how long a trap stays up
export const CHEST_SECONDS = 6;       // how long an opened chest stays
const EDGE = 6 * Math.PI / 180;       // stay this far from the two ends of the water
const CHEST_AROUND = 85 * Math.PI / 180;      // a chest is at least this far around the point

const between = (low, high, random) => low + (high - low) * random();
function distance(a, b) {
  const p = toXZ(a), q = toXZ(b);
  return Math.hypot(p.x - q.x, p.z - q.z);
}
const someAngle = (random) => between(BAND.minAngle + EDGE, BAND.maxAngle - EDGE, random);

const placesOf = (finds) => [
  ...finds.trails.flatMap((trail) => trail.coins), ...finds.buoys, ...(finds.chest ? [finds.chest] : [])
];

// Keep rolling the dice until every place is clear of the boat and of everything else.
// If the water is ever too crowded, take the best try, as long as it is clear of the boat.
function placeClear(make, boat, others) {
  let best = null, bestRoom = -Infinity;
  for (let tries = 0; tries < 200; tries++) {
    const places = make();
    if (!places || places.some((place) => distance(place, boat) < AWAY_FROM_BOAT)) continue;
    const room = Math.min(...places.flatMap((place) => others.map((other) => distance(place, other))), Infinity);
    if (room >= APART) return places;
    if (room > bestRoom) { best = places; bestRoom = room; }
  }
  return best;                        // null only if nowhere was clear: we simply try again next frame
}

// Five coins in a gentle curve, leading around the point
function trail(start, radius, way, bend) {
  const coins = [];
  for (let i = 0; i < COINS; i++) {
    const angle = start + way * i * COIN_GAP / radius;
    if (angle < BAND.minAngle + EDGE / 2 || angle > BAND.maxAngle - EDGE / 2) return null;
    coins.push({ angle, radius: radius + 3 * Math.sin(i * 0.8 + bend), taken: null });
  }
  return coins;
}
const newTrail = (boat, others, random) => placeClear(() =>
  trail(someAngle(random), between(47, 63, random), random() < 0.5 ? -1 : 1, random() * 6), boat, others);

// Lobsters live by the shore, so their buoys sit along the inner edge of the water
function newBuoy(boat, others, random) {
  const places = placeClear(() => [{ angle: someAngle(random), radius: between(41, 43.5, random) }], boat, others);
  return places && { ...places[0], lobsters: 1 + Math.floor(random() * 3), raised: null };
}
function newChest(boat, others, random) {
  const places = placeClear(() => {
    const angle = someAngle(random);
    return Math.abs(angle - boat.angle) < CHEST_AROUND ? null : [{ angle, radius: between(46, 64, random) }];
  }, boat, others);
  return places && { ...places[0], opened: null };
}

// taken, raised and opened are null until it happens, then count the seconds since
export function createFinds(boat, random) {
  const finds = { trails: [], buoys: [], chest: null };
  // The very first trail starts right beside the boat, so there is something to sail to at once
  finds.trails.push({ coins: trail(boat.angle + 7.5 / boat.radius, Math.max(44, Math.min(63, boat.radius + 1)), 1, 0) ?? newTrail(boat, [], random) });
  while (finds.trails.length < TRAILS) finds.trails.push({ coins: newTrail(boat, placesOf(finds), random) });
  while (finds.buoys.length < BUOYS) finds.buoys.push(newBuoy(boat, placesOf(finds), random));
  return finds;
}

// Each frame: collect what the boat is near, and bring back what was used up.
// Gives back a list of what was just found.
export function stepFinds(finds, boat, wantsTreasure, dt, random) {
  const found = [];

  for (const one of finds.trails) {
    for (const coin of one.coins) {
      if (coin.taken !== null) coin.taken += dt;
      else if (distance(coin, boat) < COIN_REACH) {
        coin.taken = 0;
        found.push({ kind: 'coin', count: 1 });
      }
    }
    if (one.coins.every((coin) => coin.taken !== null && coin.taken > COINS_BACK)) {
      const others = placesOf(finds).filter((place) => !one.coins.includes(place));
      one.coins = newTrail(boat, others, random) ?? one.coins;
    }
  }

  finds.buoys.forEach((buoy, i) => {
    if (buoy.raised !== null) buoy.raised += dt;
    else if (distance(buoy, boat) < TRAP_REACH) {
      buoy.raised = 0;
      found.push({ kind: 'lobsters', count: buoy.lobsters });
    }
    if (buoy.raised > TRAP_SECONDS + BUOY_BACK) {
      finds.buoys[i] = newBuoy(boat, placesOf(finds).filter((place) => place !== buoy), random) ?? buoy;
    }
  });

  if (finds.chest && finds.chest.opened !== null) {
    finds.chest.opened += dt;
    if (finds.chest.opened > CHEST_SECONDS) finds.chest = null;
  } else if (finds.chest && distance(finds.chest, boat) < CHEST_REACH) {
    finds.chest.opened = 0;
    found.push({ kind: 'chest', count: 1 });
  }
  if (!finds.chest && wantsTreasure) finds.chest = newChest(boat, placesOf(finds), random);

  return found;
}

const unfinished = ([have, need]) => have < need;
export function wantedPlaces(finds, list) {
  return [
    ...(unfinished(list.coins) ? finds.trails.flatMap((one) => one.coins).filter((coin) => coin.taken === null) : []),
    ...(unfinished(list.lobsters) ? finds.buoys.filter((buoy) => buoy.raised === null) : []),
    ...(unfinished(list.treasure) && finds.chest?.opened === null ? [finds.chest] : [])
  ];
}

// Which way to sail to get there. Always around the water, never across the land.
// x 1 is right, y 1 is closer in, the same as steering.
export function wayTo(boat, place) {
  const x = (place.angle - boat.angle) * boat.radius, y = boat.radius - place.radius;
  const distance = Math.hypot(x, y);
  return { x: x / (distance || 1), y: y / (distance || 1), distance };
}
