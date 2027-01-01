// ===== How the boat moves (no drawing here, just numbers) =====
// The boat never stops. Each frame it is told which way to go, and it turns toward that bit by bit.
import { BAND } from './water-band.js';

// ----- Numbers to play with -----
export const SPEED = 5;     // units a second
const GATHER = 1;           // how quickly it gets up to speed at the very start
const TURN_RATE = 1.1;      // the fastest it turns, in radians a second; smaller makes wider turns
const TURN_EASE = 2.5;      // how gently it straightens out at the end of a turn

const MIDDLE = (BAND.minRadius + BAND.maxRadius) / 2;
const clamp = (n, least, most) => Math.max(least, Math.min(most, n));
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));      // the same direction, from -180 to 180 degrees

// course: which way it sails, seen from above with the lighthouse straight ahead.
//   0 is toward the lighthouse, 90 degrees is to the right, -90 to the left, 180 is away.
// turning: 1 or -1 while it is turning right back, otherwise 0.
// heading: the same thing as a direction in the world, for drawing the boat.
export function createBoat() {
  const angle = 0.2, course = Math.PI / 2;
  return { angle, radius: 45, speed: 0, course, turning: 0, heading: angle + Math.PI - course };
}

export function stepBoat(boat, wanted, dt) {
  boat.speed += (SPEED - boat.speed) * (1 - Math.exp(-GATHER * dt));

  let turn = wrap(wanted - boat.course);
  // Turning right back: go around on the side with more water, not simply the shortest way
  if (Math.abs(turn) > Math.PI / 2 && Math.sin(boat.course) * Math.sin(wanted) < 0) {
    const inward = boat.radius > MIDDLE;
    boat.turning ||= Math.sin(boat.course) > 0 === inward ? -1 : 1;        // choose once, then stick to it
    if (Math.sign(turn) !== boat.turning) turn += boat.turning * 2 * Math.PI;
  } else boat.turning = 0;
  boat.course = wrap(boat.course + clamp(turn * TURN_EASE, -TURN_RATE, TURN_RATE) * dt);

  // The two limits are a safety net. steer-rules.js turns the boat long before it gets there.
  boat.angle = clamp(boat.angle + Math.sin(boat.course) * boat.speed / boat.radius * dt, BAND.minAngle, BAND.maxAngle);
  boat.radius = clamp(boat.radius - Math.cos(boat.course) * boat.speed * dt, BAND.minRadius, BAND.maxRadius);
  boat.heading = boat.angle + Math.PI - boat.course;
}
