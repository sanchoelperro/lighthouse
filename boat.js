// ===== What the boat looks like =====
import * as THREE from 'three';
import { material, add, box, cylinder } from './scenery.js';
import { waveHeight } from './waves.js';
import { toXZ } from './water-band.js';

const SIZE = 1.8;       // the shapes below are drawn for a boat 4 units long, then everything grows by this much

// The hull is a skin stretched over ribs. Each rib is one slice of the boat, from back to front:
// [how far along, half its width, height of its top edge, height of its bottom]
const RIBS = [
  [-2.0, 0.60, 0.50, -0.10], [-1.0, 0.82, 0.46, -0.22], [0.0, 0.88, 0.48, -0.24],
  [1.0, 0.70, 0.58, -0.20], [1.7, 0.36, 0.72, -0.02], [2.1, 0.03, 0.84, 0.30]
];
function hullShape() {
  const across = ([z, w, top, low]) =>        // five points, from the left edge down and up to the right edge
    [[-w, top, z], [-w * 0.62, low + 0.08, z], [0, low, z], [w * 0.62, low + 0.08, z], [w, top, z]];
  const triangles = [];
  for (let r = 0; r < RIBS.length - 1; r++) {
    const a = across(RIBS[r]), b = across(RIBS[r + 1]);
    for (let i = 0; i < 4; i++) triangles.push(a[i], b[i], a[i + 1], a[i + 1], b[i], b[i + 1]);
  }
  const back = across(RIBS[0]);               // close off the flat back
  for (let i = 1; i < 4; i++) triangles.push(back[0], back[i], back[i + 1]);
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(triangles.flat(), 3));
  shape.computeVertexNormals();
  return shape;
}

export function createBoatModel(scene) {
  const group = new THREE.Group();            // everything below is placed inside the boat; +z is the bow
  group.rotation.order = 'YXZ';               // turn first, then tilt
  group.scale.setScalar(SIZE);
  scene.add(group);

  const paint = material(0x2c6e78, { side: THREE.DoubleSide });
  const wood = material(0xa9764a);
  const coat = material(0xe9b52e);
  const skin = material(0xe0a884);
  const dark = material(0x33303a);

  add(hullShape(), paint, 0, 0, 0, group);
  add(box(1.05, 0.06, 2.9), wood, 0, 0.1, -0.35, group);                      // floor
  for (const z of [-1.5, -0.1, 1.05]) add(box(z > 1 ? 1.15 : 1.5, 0.07, 0.36), wood, 0, 0.36, z, group);   // seats
  for (const side of [-1, 1]) {                                               // rails along the top edge
    for (let r = 0; r < RIBS.length - 1; r++) {
      const [z1, w1, t1] = RIBS[r], [z2, w2, t2] = RIBS[r + 1];
      const a = new THREE.Vector3(side * w1, t1, z1), b = new THREE.Vector3(side * w2, t2, z2);
      const rail = add(box(0.09, 0.08, a.distanceTo(b) + 0.05), wood, 0, 0, 0, group);
      rail.position.copy(a).lerp(b, 0.5);
      rail.rotation.order = 'YXZ';
      rail.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
      rail.rotation.x = -Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z));
    }
  }

  // The angler, in a yellow raincoat, sitting on the middle seat
  add(cylinder(0.2, 0.32, 0.72, 8), coat, 0, 0.74, -0.1, group);
  add(new THREE.SphereGeometry(0.17, 8, 6), skin, 0, 1.24, -0.08, group);
  add(cylinder(0.3, 0.34, 0.05, 10), coat, 0, 1.33, -0.1, group);             // hat brim
  add(cylinder(0.13, 0.19, 0.17, 8), coat, 0, 1.43, -0.1, group);             // hat
  for (const side of [-1, 1]) {
    add(box(0.13, 0.13, 0.55), coat, side * 0.2, 0.86, 0.2, group).rotation.y = -side * 0.3;    // arms
    add(box(0.17, 0.17, 0.6), dark, side * 0.16, 0.48, 0.25, group);                            // legs
  }

  // A lantern on a short post at the stern, lit when the lighthouse is
  add(cylinder(0.025, 0.025, 0.7, 5), dark, 0.45, 0.8, -1.85, group);
  const lanternGlass = material(0xffd27a, { emissive: 0xffb13b, emissiveIntensity: 0 });
  add(cylinder(0.08, 0.08, 0.16, 6), lanternGlass, 0.45, 1.2, -1.85, group);
  add(new THREE.ConeGeometry(0.12, 0.09, 6), dark, 0.45, 1.32, -1.85, group);
  const lanternLight = new THREE.PointLight(0xffc27a, 0, 30);
  lanternLight.position.set(0.3, 1.9, -1.2);
  group.add(lanternLight);

  // The rod is a chain of short pieces, each one fixed to the end of the one before.
  // Tipping every piece a little makes the whole rod curve.
  const rod = new THREE.Group();
  rod.position.set(0, 0.84, 0.42);
  rod.rotation.order = 'YXZ';
  rod.rotation.set(0.75, -0.65, 0);           // leaning forward, and out to the side so you can see the float
  group.add(rod);
  const pieces = [];
  let end = rod;
  for (let i = 0; i < 6; i++) {
    const piece = new THREE.Group();
    if (i > 0) piece.position.y = 0.45;
    end.add(piece);
    add(cylinder(0.026 - i * 0.003, 0.03 - i * 0.003, 0.45, 5), i ? wood : dark, 0, 0.225, 0, piece);
    pieces.push(piece);
    end = piece;
  }
  const rodTip = new THREE.Object3D();
  rodTip.position.y = 0.45;
  end.add(rodTip);

  return {
    group,
    rodTip,
    setRodBend(amount) {                      // 0 is straight, 1 is bent hard
      pieces.forEach((piece, i) => { piece.rotation.x = amount * 0.1 * i; });
    },
    setLantern(strength) {                    // 0 is off, 1 is as bright as at night
      lanternGlass.emissiveIntensity = strength * 1.8;
      lanternLight.intensity = strength * 9;
    },
    update(boat, time) {
      const { x, z } = toXZ(boat);
      const sin = Math.sin(boat.heading), cos = Math.cos(boat.heading);
      // Ask how high the sea is at the bow, the stern and both sides, and lie across those four points
      const long = 2 * SIZE, wide = 0.9 * SIZE;
      const bow = waveHeight(x + long * sin, z + long * cos, time), stern = waveHeight(x - long * sin, z - long * cos, time);
      const left = waveHeight(x + wide * cos, z - wide * sin, time), right = waveHeight(x - wide * cos, z + wide * sin, time);
      group.position.set(x, (bow + stern + left + right) / 4 + 0.05, z);
      group.rotation.set(-Math.atan2(bow - stern, 2 * long), boat.heading, Math.atan2(left - right, 2 * wide));
    }
  };
}
