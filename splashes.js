// ===== Splashes and ripples =====
// We make a fixed handful of drops and rings once, then reuse them over and over.
// Making new shapes in the middle of a game would make it stutter.
import * as THREE from 'three';
import { material, add } from './scenery.js';

const GRAVITY = 9;

export function createSplashes(scene) {
  const foam = material(0xf4fbff, { emissive: 0x8fa9bd, emissiveIntensity: 0.35 });
  const dropShape = new THREE.IcosahedronGeometry(0.12, 0);
  const drops = Array.from({ length: 70 }, () => {
    const mesh = add(dropShape, foam, 0, 0, 0, scene);
    mesh.visible = false;
    return { mesh, speed: new THREE.Vector3(), floor: 0 };
  });
  const ringShape = new THREE.RingGeometry(0.88, 1, 28);
  ringShape.rotateX(-Math.PI / 2);
  const rings = Array.from({ length: 12 }, () => {
    const look = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false });
    const mesh = new THREE.Mesh(ringShape, look);
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, age: 0, size: 1, strength: 0.5 };
  });
  let nextDrop = 0, nextRing = 0;

  function ripple(x, y, z, size, strength = 0.5) {     // strength: how bright it starts
    const ring = rings[nextRing++ % rings.length];
    ring.mesh.position.set(x, y + 0.08, z);
    ring.mesh.visible = true;
    ring.age = 0;
    ring.size = size;
    ring.strength = strength;
  }
  return {
    ripple,
    marker(x, y, z) {                          // "I saw your touch": two bright rings, one inside the other
      ripple(x, y, z, 3.4, 0.95);
      ripple(x, y, z, 1.9, 0.95);
    },
    splash(x, y, z, size) {                    // size 1 is a good big splash
      ripple(x, y, z, 1.6 * size);
      for (let i = 0; i < 4 + 14 * size; i++) {
        const drop = drops[nextDrop++ % drops.length];
        const way = Math.random() * Math.PI * 2, push = (0.4 + Math.random()) * size;
        drop.mesh.position.set(x, y, z);
        drop.mesh.scale.setScalar(0.5 + size * (0.4 + Math.random() * 0.5));
        drop.mesh.visible = true;
        drop.speed.set(Math.cos(way) * push, 1.2 + (1 + Math.random() * 2) * size, Math.sin(way) * push);
        drop.floor = y - 0.1;
      }
    },
    update(dt) {
      for (const { mesh, speed, floor } of drops) {
        if (!mesh.visible) continue;
        speed.y -= GRAVITY * dt;
        mesh.position.addScaledVector(speed, dt);
        if (mesh.position.y < floor) mesh.visible = false;
      }
      for (const ring of rings) {
        if (!ring.mesh.visible) continue;
        ring.age += dt;
        ring.mesh.scale.setScalar(0.15 + ring.size * ring.age);
        ring.mesh.material.opacity = ring.strength * (1 - ring.age / 1.2);
        if (ring.age > 1.2) ring.mesh.visible = false;
      }
    }
  };
}
