// ===== How the boat moves (no drawing here, just numbers) =====
import { BAND } from './water-band.js';

// ----- Numbers to play with -----
const TOP_SPEED = 8;        // units a second
const RESPONSE = 1.6;       // how quickly it speeds up and slows down; bigger is snappier
const EASE_DISTANCE = 6;    // it starts slowing this far from the edge of its water
const TURN_RATE = 2.5;      // how quickly the bow swings around
const SETTLE_SPEED = 1;     // slower than this, it turns to face the lighthouse

export function createBoat() {
  const angle = 0.2, radius = 45;
  // aroundSpeed: going around the point (right is plus). inSpeed: coming closer in (closer is plus).
  // heading: which way the bow points. Facing the tower is always "angle plus half a turn".
  return { angle, radius, aroundSpeed: 0, inSpeed: 0, heading: angle + Math.PI };
}

export const boatSpeed = (boat) => Math.hypot(boat.aroundSpeed, boat.inSpeed);

// Move a speed toward what the player asks for, but never faster than the room ahead allows
function nextSpeed(speed, wanted, roomPlus, roomMinus, dt) {
  const eased = speed + (wanted - speed) * (1 - Math.exp(-RESPONSE * dt));
  const limit = (room) => TOP_SPEED * Math.min(1, Math.max(0, room) / EASE_DISTANCE);
  return Math.max(-limit(roomMinus), Math.min(limit(roomPlus), eased));
}

export function stepBoat(boat, { x, y }, dt) {
  const push = TOP_SPEED / Math.max(1, Math.hypot(x, y));   // so diagonals are not faster
  boat.aroundSpeed = nextSpeed(boat.aroundSpeed, x * push,
    (BAND.maxAngle - boat.angle) * boat.radius, (boat.angle - BAND.minAngle) * boat.radius, dt);
  boat.inSpeed = nextSpeed(boat.inSpeed, y * push,
    boat.radius - BAND.minRadius, BAND.maxRadius - boat.radius, dt);

  boat.angle += boat.aroundSpeed / boat.radius * dt;
  boat.radius -= boat.inSpeed * dt;

  let wanted = boat.angle + Math.PI;                        // face the lighthouse
  if (boatSpeed(boat) > SETTLE_SPEED) wanted -= Math.atan2(boat.aroundSpeed, boat.inSpeed);   // face the way we go
  const turn = Math.atan2(Math.sin(wanted - boat.heading), Math.cos(wanted - boat.heading));  // the short way around
  boat.heading += turn * (1 - Math.exp(-TURN_RATE * dt));
}
