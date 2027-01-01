// ===== Steering: from a finger on the glass to a boat on the water =====
// The boat always sails. It remembers two things: which way around it is going, and how far
// from the lighthouse to stay (its lane). A touch changes both, and then it just carries on.
import { BAND, TOWER } from './water-band.js';
import { FOV } from './camera-rules.js';

// ----- Numbers to play with -----
const TAP_SECONDS = 0.35;                     // shorter than this is a tap, longer is a hold
const FARTHEST_TURN = 60 * Math.PI / 180;     // one touch never asks to go farther around than this
const STRAIGHT_AHEAD = 15;                    // touches this near the lighthouse, left or right, also bring you closer
const ON_LAND = 25;                           // this near the lighthouse, a touch is surely on land
const SAME_WAY = 4;                           // a touch this near above or below the boat doesn't turn it back
const LANES = { nearest: 42, farthest: 68 };  // the lanes it may keep, a little inside the water
const STEEPEST = 70 * Math.PI / 180;          // how sharply it changes lanes; 90 would be straight in or out
const LANE_EASE = 8;                          // it starts straightening out this far from its lane
const TURN_BACK = 10;                         // it turns back this far before the water ends
const REST_SECONDS = 8;                       // untouched for this long, it steers around traps by itself
const LOOK_AHEAD = 26;                        // how far ahead it looks for traps
const TRAP_ROOM = 10;                         // how far from a trap it then stays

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

// way: 1 is around to the right, -1 to the left. goal: the spot it is bending its path toward, if any.
export function createHelm(boat) {
  return {
    way: Math.sin(boat.course) < 0 ? -1 : 1, lane: clamp(boat.radius, LANES.nearest, LANES.farthest), goal: null,
    spot: null,                               // where the last touch landed on the water, for the ring
    idle: Infinity, resting: true,            // seconds since the last touch or key
    refused: 0,                               // the end of the water we just turned back from, if still pushed that way
    seconds: 0, touching: false, number: undefined, justTouched: false, turnedBack: false
  };
}

// Go this way around, unless that is the end we just turned back from
function ask(helm, way) {
  if (helm.refused && way === helm.refused) return false;
  helm.refused = 0;
  helm.way = way;
  return true;
}

// While resting: if a trap is in the way, use a lane that goes past it on the nearer side
function laneAround(helm, boat, traps) {
  const ahead = (trap) => (trap.angle - boat.angle) * boat.radius * helm.way;
  // In the way: anything near the water between where the boat is and the lane it wants
  const low = Math.min(helm.lane, boat.radius) - TRAP_ROOM, high = Math.max(helm.lane, boat.radius) + TRAP_ROOM;
  const [trap] = traps.filter((one) => ahead(one) > -TRAP_ROOM && ahead(one) < LOOK_AHEAD && one.radius > low && one.radius < high)
    .sort((a, b) => ahead(a) - ahead(b));
  if (!trap) return helm.lane;
  const sides = [trap.radius - TRAP_ROOM, trap.radius + TRAP_ROOM].filter((lane) => lane >= LANES.nearest - 1 && lane <= LANES.farthest + 1);
  return sides.sort((a, b) => Math.abs(a - boat.radius) - Math.abs(b - boat.radius))[0] ?? helm.lane;
}

// Each frame: look at the finger and the keys, and say which course to steer. See boat-rules.js for courses.
export function stepHelm(helm, { touch, keys }, boat, pose, shape, traps, dt) {
  helm.justTouched = touch.down && (!helm.touching || touch.number !== helm.number);
  helm.number = touch.number;
  helm.touching = touch.down;
  helm.turnedBack = false;
  if (helm.justTouched) helm.seconds = 0;
  if (helm.justTouched || (!touch.down && !keys.x)) helm.refused = 0;

  helm.idle = touch.down || keys.x || keys.y ? 0 : helm.idle + dt;
  helm.resting = helm.idle >= REST_SECONDS;
  if (helm.resting) helm.goal = null;

  if (keys.x || keys.y) {                     // the keyboard always wins
    helm.goal = null;
    if (keys.x) ask(helm, keys.x);
    if (keys.y) helm.lane = clamp(boat.radius - keys.y * LANE_EASE, LANES.nearest, LANES.farthest);
  } else if (touch.down) {
    helm.seconds += dt;
    // Take the direction when the finger lands, then keep updating it during a hold
    if (helm.justTouched || helm.seconds > TAP_SECONDS) {
      const spot = helm.spot = goalFor(touchToPlace(touch.across, touch.up, pose, shape), boat);
      const aside = (spot.angle - boat.angle) * boat.radius;
      if (ask(helm, Math.abs(aside) < SAME_WAY ? helm.way : Math.sign(aside))) {
        helm.goal = spot;
        helm.lane = clamp(spot.radius, LANES.nearest, LANES.farthest);
      }
    }
  }

  // Near the end of the water, turn back
  const room = (helm.way > 0 ? BAND.maxAngle - boat.angle : boat.angle - BAND.minAngle) * boat.radius;
  if (room < TURN_BACK) {
    helm.refused = helm.way;
    helm.way = -helm.way;
    helm.goal = null;
    helm.turnedBack = true;
  }

  // Bend the path so it goes through the goal. Once past it, keep to the lane.
  let closer = null;                          // how steeply to head in (plus) or out (minus)
  if (helm.goal) {
    const ahead = (helm.goal.angle - boat.angle) * boat.radius * helm.way;
    if (ahead > 2) closer = Math.atan2(boat.radius - helm.goal.radius, ahead);
    else helm.goal = null;
  }
  if (closer === null) {
    const lane = helm.resting ? laneAround(helm, boat, traps) : helm.lane;
    closer = (boat.radius - lane) / LANE_EASE * STEEPEST;
  }
  return helm.way * (Math.PI / 2 - clamp(closer, -STEEPEST, STEEPEST));
}

// After a bump: forget where we were going and slide past the trap, on the side we are already on
// if there is water there
export function nudge(helm, boat, trap) {
  const side = boat.radius >= trap.radius ? 1 : -1;
  const fits = (lane) => lane >= LANES.nearest && lane <= LANES.farthest;
  const near = trap.radius + side * TRAP_ROOM, other = trap.radius - side * TRAP_ROOM;
  helm.goal = null;
  helm.lane = fits(near) ? near : other;
}
