// ===== Coins and bottles to collect, and lobster traps to steer around (no drawing here) =====
import { BAND, toXZ } from './water-band.js';

// ----- Numbers to play with -----
const TRAILS = 3, COINS = 5;          // how many trails, and coins in each
const COIN_GAP = 4.5;                 // from one coin to the next
const COIN_REACH = 4;                 // sail this near to collect
const COINS_BACK = 6;                 // seconds until a new trail appears
export const TRAPS = 7;               // more don't fit with this much room between them
const TRAP_REACH = 4.5;               // this near is a bump
const SAFE_SECONDS = 5;               // after a bump, nothing can be bumped for this long
const TRAP_STAYS = 75, TRAP_UNSEEN = 60;      // a trap moves after this many seconds, once the boat is this far off

const BOTTLE_REACH = 5;
export const BOTTLE_SECONDS = 1;      // how long it takes to hop into the boat
const BOTTLE_AROUND = 75 * Math.PI / 180;     // a new bottle is at least this far around the point

// Fair play: how much room to leave when something new appears
const COIN_FROM_BOAT = 15, TRAP_FROM_BOAT = 20;
const COIN_FROM_TRAP = 9, TRAP_APART = 25, TRAIL_APART = 9;
const BOTTLE_FROM_TRAP = 12, BOTTLE_FROM_COIN = 9;
const TRAP_FROM_END = 25;             // the boat turns back near the ends, so no traps there
const EDGE = 6 * Math.PI / 180;       // coins stay this far from the two ends of the water

const between = (low, high, random) => low + (high - low) * random();
function distance(a, b) {
  const p = toXZ(a), q = toXZ(b);
  return Math.hypot(p.x - q.x, p.z - q.z);
}
const clear = (place, others, room) => others.every((other) => distance(place, other) >= room);

// Keep rolling the dice until a place is fair. If none is found, give back null and try again next frame.
function roll(make, isFair) {
  for (let tries = 0; tries < 200; tries++) {
    const made = make();
    if (made && isFair(made)) return made;
  }
  return null;
}

export const coinsLeft = (finds) => finds.trails.flatMap((trail) => trail.coins).filter((coin) => coin.taken === null);

const bottleOf = (finds) => (finds.bottle ? [finds.bottle] : []);

// Five coins in a gentle curve, leading around the point.
// taken is null until the boat picks it up, then counts the seconds since.
function trail(start, radius, way, bend) {
  const coins = [];
  for (let i = 0; i < COINS; i++) {
    const angle = start + way * i * COIN_GAP / radius;
    if (angle < BAND.minAngle + EDGE || angle > BAND.maxAngle - EDGE) return null;
    coins.push({ angle, radius: radius + 3 * Math.sin(i * 0.8 + bend), taken: null });
  }
  return coins;
}
const newTrail = (finds, boat, random) => roll(
  () => trail(between(BAND.minAngle + EDGE, BAND.maxAngle - EDGE, random), between(47, 63, random), random() < 0.5 ? -1 : 1, random() * 6),
  (coins) => coins.every((coin) => clear(coin, [boat], COIN_FROM_BOAT)
    && clear(coin, finds.traps, COIN_FROM_TRAP) && clear(coin, coinsLeft(finds), TRAIL_APART)
    && clear(coin, bottleOf(finds), BOTTLE_FROM_COIN)));

// A trap is never so near an edge that the boat can't pass on the other side
const newTrap = (finds, boat, random) => roll(
  () => {
    const radius = between(44, 66, random), edge = TRAP_FROM_END / radius;
    return { angle: between(BAND.minAngle + edge, BAND.maxAngle - edge, random), radius, age: 0 };
  },
  (trap) => clear(trap, [boat], TRAP_FROM_BOAT) && clear(trap, coinsLeft(finds), COIN_FROM_TRAP) && clear(trap, finds.traps, TRAP_APART)
    && clear(trap, bottleOf(finds), BOTTLE_FROM_TRAP));

const newBottle = (finds, boat, random) => roll(
  () => ({ angle: between(BAND.minAngle + EDGE, BAND.maxAngle - EDGE, random), radius: between(44, 66, random), taken: null }),
  (bottle) => Math.abs(bottle.angle - boat.angle) >= BOTTLE_AROUND
    && clear(bottle, coinsLeft(finds), BOTTLE_FROM_COIN) && clear(bottle, finds.traps, BOTTLE_FROM_TRAP));

export function createFinds(boat, random) {
  const finds = { trails: [], traps: [], bottle: null, safeFor: 0 };
  // The very first trail starts right ahead of the boat, so there is something to sail to at once
  const first = trail(boat.angle + 7.5 / boat.radius, Math.max(44, Math.min(63, boat.radius + 1)), 1, 0);
  if (first) finds.trails.push({ coins: first });
  addMissing(finds, boat, random);
  return finds;
}
function addMissing(finds, boat, random) {
  while (finds.trails.length < TRAILS) {
    const coins = newTrail(finds, boat, random);
    if (!coins) break;
    finds.trails.push({ coins });
  }
  while (finds.traps.length < TRAPS) {
    const trap = newTrap(finds, boat, random);
    if (!trap) break;
    finds.traps.push(trap);
  }
}

// Each frame: collect what the boat is near, notice a bump, and bring back what was used up.
// resting: nobody has touched the screen for a while, and then a trap never costs anything.
// wantsBottle: is it time for the next bottle?
export function stepFinds(finds, boat, { resting = false, wantsBottle = false }, dt, random) {
  const found = [];

  for (const one of finds.trails) {
    for (const coin of one.coins) {
      if (coin.taken !== null) coin.taken += dt;
      else if (distance(coin, boat) < COIN_REACH) {
        coin.taken = 0;
        found.push({ kind: 'coin' });
      }
    }
    if (one.coins.every((coin) => coin.taken > COINS_BACK)) one.coins = newTrail(finds, boat, random) ?? one.coins;
  }

  finds.safeFor = Math.max(0, finds.safeFor - dt);
  finds.traps.forEach((trap, i) => {
    trap.age += dt;
    const away = distance(trap, boat);
    if (away < TRAP_REACH && !finds.safeFor && !resting) {
      finds.safeFor = SAFE_SECONDS;
      found.push({ kind: 'bump', trap });
    }
    if (trap.age > TRAP_STAYS && away > TRAP_UNSEEN) finds.traps[i] = newTrap(finds, boat, random) ?? trap;
  });
  addMissing(finds, boat, random);

  const { bottle } = finds;
  if (!bottle) finds.bottle = wantsBottle ? newBottle(finds, boat, random) : null;
  else if (bottle.taken !== null) {
    bottle.taken += dt;
    if (bottle.taken > BOTTLE_SECONDS) finds.bottle = null;
  } else if (distance(bottle, boat) < BOTTLE_REACH) {
    bottle.taken = 0;
    found.push({ kind: 'bottle' });
  }
  return found;
}

// Which way to sail to get there. Always around the water, never across the land.
// x 1 is right, y 1 is closer in.
export function wayTo(boat, place) {
  const x = (place.angle - boat.angle) * boat.radius, y = boat.radius - place.radius;
  const distance = Math.hypot(x, y);
  return { x: x / (distance || 1), y: y / (distance || 1), distance };
}
