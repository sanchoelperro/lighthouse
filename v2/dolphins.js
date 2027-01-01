// ===== Dolphins, jumping between the boat and the lighthouse =====
import * as THREE from 'three';
import { material, add } from './scenery.js';
import { BAND, toXZ } from './water-band.js';
import { waveHeight } from './waves.js';

// ----- Numbers to play with -----
const JUMP_SECONDS = 1.7, JUMP_LONG = 12, JUMP_HIGH = 5.5;
const NEAREST = 31.5;                 // the open water closest to the lighthouse
const WAVE_SECONDS = 2.4;             // in the big show, they all jump this often
const SIZE = 1.75;
const AHEAD = 10;                     // how far ahead of the boat, which keeps sailing while they jump

// A body is a smooth outline spun around, like clay on a wheel
function dolphinModel(scene) {
  const whole = new THREE.Group();
  whole.rotation.order = 'YXZ';       // turn first, then tip the nose up or down. +z is the nose.
  whole.scale.setScalar(SIZE);
  const gray = material(0x6f8aa3, { roughness: 0.35, emissive: 0x2c3c50, emissiveIntensity: 0.5 });
  const pale = material(0xdfe8ee, { roughness: 0.4, emissive: 0x55626e, emissiveIntensity: 0.4 });
  const dark = material(0x1d2430);
  const spin = (points) => new THREE.LatheGeometry(points.map(([r, along]) => new THREE.Vector2(r, along)), 12).rotateX(Math.PI / 2);
  add(spin([[0, -2], [0.12, -1.9], [0.3, -1.2], [0.5, -0.3], [0.56, 0.4], [0.5, 1], [0.36, 1.45], [0.16, 1.62], [0.12, 2], [0, 2.08]]), gray, 0, 0, 0, whole);
  add(spin([[0, -1.5], [0.25, -1], [0.46, -0.2], [0.5, 0.4], [0.42, 1], [0.28, 1.4], [0.1, 1.9], [0, 1.95]]), pale, 0, -0.1, 0.02, whole);
  const fin = (points) => {
    const outline = new THREE.Shape();
    points.forEach(([x, y], i) => (i ? outline.lineTo(x, y) : outline.moveTo(x, y)));
    return new THREE.ExtrudeGeometry(outline, { depth: 0.08, bevelEnabled: false }).translate(0, 0, -0.04);
  };
  add(fin([[-0.45, 0], [0.35, 0], [-0.3, 0.62]]), gray, 0, 0.45, -0.1, whole).rotation.y = -Math.PI / 2;       // on its back
  for (const side of [-1, 1]) {
    const flipper = add(fin([[-0.3, 0], [0.2, 0], [-0.35, 0.8]]), gray, side * 0.4, -0.2, 0.7, whole);
    flipper.rotation.set(0, -Math.PI / 2, -side * 2.1, 'ZYX');
    const fluke = add(fin([[-0.1, 0], [0.35, 0], [-0.35, 0.85]]), gray, 0, 0, -1.85, whole);
    fluke.rotation.set(0, -Math.PI / 2, -side * Math.PI / 2, 'ZYX');
    add(new THREE.SphereGeometry(0.055, 6, 5), dark, side * 0.36, 0.08, 1.35, whole);
  }
  whole.traverse((part) => { part.castShadow = part.receiveShadow = false; });
  whole.visible = false;
  scene.add(whole);
  return whole;
}

export function createDolphins(scene, splashes) {
  const all = Array.from({ length: 5 }, () => ({ model: dolphinModel(scene), age: null, wait: 0, x: 0, z: 0, way: 0, wet: true }));
  let showLeft = 0, nextWave = 0;

  // A little ahead of the boat and nearer the lighthouse, where the player is already looking
  function jump(count, boat) {
    const going = Math.sin(boat.course) < 0 ? -1 : 1;
    const farthest = Math.max(NEAREST, boat.radius - 9), edge = 14 / NEAREST;
    const resting = all.filter((one) => one.age === null).slice(0, count);
    resting.forEach((one, i) => {
      const radius = Math.max(NEAREST, farthest - (i % 3) * 3.5);
      const along = going * (AHEAD + (i - (count - 1) / 2) * 5) / radius;
      const angle = Math.max(BAND.minAngle + edge, Math.min(BAND.maxAngle - edge, boat.angle + along));
      const { x, z } = toXZ({ angle, radius });
      Object.assign(one, { age: 0, wait: i * 0.16, x, z, way: angle + going * Math.PI / 2, wet: true });
    });
  }

  return {
    jump,
    startShow(seconds) { showLeft = seconds; nextWave = 0; },
    update(dt, boat, time) {
      if (showLeft > 0) {
        showLeft -= dt;
        nextWave -= dt;
        if (nextWave <= 0) { jump(all.length, boat); nextWave = WAVE_SECONDS; }
      }
      for (const one of all) {
        if (one.age === null || dt === 0) continue;
        if (one.wait > 0) { one.wait -= dt; continue; }
        one.age += dt;
        const u = one.age / JUMP_SECONDS;                    // 0 when it sets off, 1 when it is back in the water
        one.model.visible = u < 1;
        if (u >= 1) { one.age = null; continue; }
        const along = (u - 0.5) * JUMP_LONG, y = -2 + 4 * JUMP_HIGH * u * (1 - u);
        const x = one.x + Math.sin(one.way) * along, z = one.z + Math.cos(one.way) * along;
        one.model.position.set(x, y, z);
        one.model.rotation.set(-Math.atan2(4 * JUMP_HIGH * (1 - 2 * u), JUMP_LONG), one.way, 0);
        const wet = y < 0;
        if (wet !== one.wet) splashes.splash(x, waveHeight(x, z, time), z, 0.9);        // leaving the water, and coming back
        one.wet = wet;
      }
    }
  };
}
