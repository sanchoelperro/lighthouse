// ===== Where the camera sits, so the lighthouse is always in the picture =====
import { TOWER, CAMERA_BEHIND, toXZ } from './water-band.js';

// ----- Numbers to play with -----
export const FOV = 60;        // how wide the camera sees, in degrees from top to bottom
const HEIGHT = 13;            // how high above the water it sits
const FOLLOW_RATE = 3;        // how quickly it swings around after the boat
const TOWER_TIP = 20.7;       // the very top of the lighthouse
const WATER_BEHIND = 8;       // how much water to show behind the boat, so there is room to touch it

// Behind the boat, looking over it at the tower. We tilt the camera halfway between
// "up at the tip of the tower" and "down at the water behind the boat", so both always fit.
export function cameraPose({ angle, radius }) {
  const away = radius + CAMERA_BEHIND;
  const { x, z } = toXZ({ angle, radius: away });
  const up = Math.atan((TOWER_TIP - HEIGHT) / away);
  const down = Math.atan(HEIGHT / (CAMERA_BEHIND - WATER_BEHIND));
  const tilt = (up - down) / 2;
  return { position: [x, HEIGHT, z], target: [TOWER.x, HEIGHT + Math.tan(tilt) * away, TOWER.z] };
}

// Close part of the gap each frame: fast when far behind, gentle when nearly there
export function followAngle(cameraAngle, boatAngle, dt) {
  return cameraAngle + (boatAngle - cameraAngle) * (1 - Math.exp(-FOLLOW_RATE * dt));
}
