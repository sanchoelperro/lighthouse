// ===== Where the land is, and where the boat may go =====
// Places on the water are written as { angle, radius } around the tower, like a clock hand:
// angle says which side you are on (0 is the front, bigger is further to the right),
// radius says how far out you are.
const degrees = (n) => n * Math.PI / 180;    // three.js and Math use radians, people like degrees

export const TOWER = { x: 5, z: 1 };

// The band of water the boat stays in. The gap in the circle is where the land joins the shore.
export const BAND = {
  minAngle: degrees(-60),
  maxAngle: degrees(215),
  minRadius: 40,      // near enough to see the house clearly
  maxRadius: 70       // far enough to see the whole headland
};

export const CAST_DISTANCE = 9;     // how far ahead of the boat the float lands
export const CAMERA_BEHIND = 26;    // how far behind the boat the camera sits

// The land, as simple circles. The first is the headland with all its loose rocks,
// the rest are the strip that joins it to the shore.
export const LAND = [
  { x: 0, z: 0, radius: 22.5 },
  { x: -17, z: -4, radius: 12 },
  { x: -30, z: -8, radius: 15 },
  { x: -47, z: -13, radius: 19.2 },
  { x: -68, z: -18, radius: 22 }
];
export const SHORE_X = -90;         // the mainland stays to the west of this line

export function toXZ({ angle, radius }) {
  return { x: TOWER.x + radius * Math.sin(angle), z: TOWER.z + radius * Math.cos(angle) };
}
