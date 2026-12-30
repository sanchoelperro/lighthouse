// ===== Steering by touch: from a finger on the glass to a boat on the water =====
import { BAND, TOWER } from './water-band.js';
import { FOV } from './camera-rules.js';

// ----- Numbers to play with -----
const TAP_SECONDS = 0.35;                     // shorter than this is a tap, longer is a hold
const FARTHEST_TURN = 60 * Math.PI / 180;     // one touch never asks to go farther around than this
const STRAIGHT_AHEAD = 15;                    // touches this near the lighthouse, left or right, also bring you closer
const ON_LAND = 25;                           // this near the lighthouse, a touch is surely on land
const SLOW_DOWN = 12;                         // start slowing this far from the goal
const CLOSE_ENOUGH = 0.7;                     // this near counts as there

const clamp = (n, least, most) => Math.max(least, Math.min(most, n));

// Which spot on the sea is under the finger? Imagine a straight line from the camera,
// through the glass where the finger is, and on until it meets the water.
//   across, up: where the finger is, from -1 to 1.   shape: the picture's width divided by its height.
export function touchToPlace(across, up, pose, shape) {
  const [px, py, pz] = pose.position;
  let [fx, fy, fz] = pose.target.map((v, i) => v - pose.position[i]);       // the way the camera looks
  const length = Math.hypot(fx, fy, fz);
  fx /= length; fy /= length; fz /= length;
  const flat = Math.hypot(fx, fz);
  const rx = -fz / flat, rz = fx / flat;                                    // the camera's right-hand side
  const ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy;                // and its "up"
  const open = Math.tan(FOV * Math.PI / 360);
  const a = across * open * shape, b = up * open;
  const dx = fx + rx * a + ux * b, dy = fy + uy * b, dz = fz + rz * a + uz * b;   // the line through the glass

  // A finger in the sky never meets the water, so treat it as very far away
  const far = 2000;
  const reach = dy < 0 ? Math.min(far, -py / dy) : far;
  const x = px + dx * reach - TOWER.x, z = pz + dz * reach - TOWER.z;
  const toTower = (TOWER.x - px) * fx / flat + (TOWER.z - pz) * fz / flat;
  const ahead = (dx * fx + dz * fz) / flat;
  return {
    angle: Math.atan2(x, z),
    radius: Math.hypot(x, z),
    beyond: ahead * reach > toTower,                        // on the lighthouse, behind it, or in the sky
    sideways: (dx * rx + dz * rz) / ahead * toTower         // how far left (-) or right (+) of the lighthouse
  };
}

// Turn that spot into somewhere the boat can really go
export function goalFor(place, boat) {
  const limit = (angle, radius) => ({
    angle: clamp(angle, BAND.minAngle, BAND.maxAngle), radius: clamp(radius, BAND.minRadius, BAND.maxRadius)
  });
  // How surely is the finger on the water? 0 on land, on the lighthouse or in the sky, 1 on open water.
  const onWater = place.beyond ? 0 : clamp((place.radius - ON_LAND) / (BAND.minRadius - ON_LAND), 0, 1);

  // Off the water, take it as "that way": a touch further to the side asks to go further around
  let thatWay = null;
  if (onWater < 1) {
    const aside = clamp(place.sideways / 40, -1, 1);
    const closer = 1 - Math.min(1, Math.abs(place.sideways) / STRAIGHT_AHEAD);
    thatWay = { turn: aside * FARTHEST_TURN, radius: boat.radius + (BAND.minRadius - boat.radius) * closer };
    if (onWater === 0) return limit(boat.angle + thatWay.turn, thatWay.radius);
  }
  // The short way around is always the side of the screen that was touched.
  // If land is in the way, the edge of the band stops the boat there.
  const short = Math.atan2(Math.sin(place.angle - boat.angle), Math.cos(place.angle - boat.angle));
  const turn = clamp(short, -FARTHEST_TURN, FARTHEST_TURN);
  if (!thatWay) return limit(boat.angle + turn, place.radius);
  // Along the shore, blend from one to the other, so a slightly different touch never means a very different trip
  const mix = (a, b) => a + (b - a) * onWater;
  return limit(boat.angle + mix(thatWay.turn, turn), mix(thatWay.radius, clamp(place.radius, BAND.minRadius, BAND.maxRadius)));
}

export function createHelm() {
  return { goal: null, seconds: 0, touching: false, number: undefined, justTouched: false };
}

// Each frame: look at the finger and the keys, and say which way to push the boat
export function stepHelm(helm, { touch, keys }, boat, pose, shape, dt) {
  helm.justTouched = touch.down && (!helm.touching || touch.number !== helm.number);
  helm.number = touch.number;
  if (helm.justTouched) helm.seconds = 0;
  if (touch.down) {
    helm.seconds += dt;
    // Work out the goal when the finger lands, then keep updating it during a hold
    if (helm.justTouched || helm.seconds > TAP_SECONDS) {
      helm.goal = goalFor(touchToPlace(touch.across, touch.up, pose, shape), boat);
    }
  } else if (helm.touching && helm.seconds > TAP_SECONDS) {
    helm.goal = null;                         // let go after a hold: drift to a stop
  }
  helm.touching = touch.down;

  if (keys.x || keys.y) {                     // the keyboard always wins
    helm.goal = null;
    return { ...keys };
  }
  if (!helm.goal) return { x: 0, y: 0 };

  const x = (helm.goal.angle - boat.angle) * boat.radius, y = boat.radius - helm.goal.radius;
  const distance = Math.hypot(x, y);
  if (distance < CLOSE_ENOUGH) {
    if (!touch.down) helm.goal = null;
    return { x: 0, y: 0 };
  }
  const push = Math.min(1, distance / SLOW_DOWN) / distance;
  return { x: x * push, y: y * push };
}
