// ===== The fish: three bodies made by the same recipe with different paint =====
import * as THREE from 'three';

const AROUND = 24, ALONG = 20;     // how many flat patches make up a body

// Each paint gets a patch and says what color it is.
//   back: 1 along the top of the fish, 0 halfway down the side, -1 under the belly
//   ring: how far along the fish, counted in patches from the nose
const KINDS = {
  mackerel: {
    depth: 0.085, width: 0.065,
    paint: (back, ring) => (back > 0.2 ? (ring % 3 === 0 ? 0x12303c : 0x2f8f9a) : back > -0.5 ? 0xc9d9de : 0xf3f6f4),
    fins: 0x2b5f6b
  },
  pollock: {
    depth: 0.125, width: 0.08,
    paint: (back) => (back > 0.2 ? 0x5d6b35 : back > 0 ? 0xe9e6c4 : back > -0.5 ? 0x94a075 : 0xe8e8da),
    fins: 0x4c572c
  },
  bass: {
    depth: 0.15, width: 0.095,
    paint: (back, ring, row) => (back > 0.85 ? 0x44545c : back > -0.45 ? (row % 2 ? 0x2c3338 : 0xd3dade) : 0xf6f6f2),
    fins: 0x66757c
  }
};

// The fish is 1 unit long and hangs from its mouth: nose at the top, tail at the bottom.
export function createFish(kind) {
  const { depth, width, paint, fins } = KINDS[kind];
  const fatness = (t) => 0.14 + 0.86 * Math.sin(Math.PI * Math.min(1, t) ** 0.7) ** 0.8;   // thin nose, full middle, thin tail
  const at = (ring, row) => {
    const t = ring / ALONG, turn = row / AROUND * Math.PI * 2;
    return [width * fatness(t) * Math.cos(turn), -0.84 * t, depth * fatness(t) * Math.sin(turn)];
  };
  const points = [], colors = [];
  const patch = (corners, hex) => {
    const { r, g, b } = new THREE.Color(hex);
    for (const corner of corners) { points.push(...corner); colors.push(r, g, b); }
  };
  for (let ring = 0; ring < ALONG; ring++) {
    for (let row = 0; row < AROUND; row++) {
      const a = at(ring, row), b = at(ring, row + 1), c = at(ring + 1, row), d = at(ring + 1, row + 1);
      const middle = (row + 0.5) / AROUND * Math.PI * 2;
      const fromBack = Math.round(Math.abs(Math.atan2(Math.cos(middle), Math.sin(middle))) / (Math.PI * 2) * AROUND - 0.5);
      patch([a, b, c, c, b, d], paint(Math.sin(middle), ring, fromBack));
    }
  }
  patch([[0, -0.8, 0], [0, -1, depth * 1.15], [0, -0.9, 0]], fins);              // tail, in two halves
  patch([[0, -0.8, 0], [0, -0.9, 0], [0, -1, -depth * 1.15]], fins);
  patch([[0, -0.3, depth * 0.9], [0, -0.42, depth * 1.7], [0, -0.55, depth * 0.8]], fins);    // back fins
  patch([[0, -0.58, depth * 0.7], [0, -0.64, depth * 1.2], [0, -0.72, depth * 0.45]], fins);
  patch([[0, -0.55, -depth * 0.8], [0, -0.64, -depth * 1.3], [0, -0.7, -depth * 0.5]], fins); // belly fin

  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  shape.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  shape.computeVertexNormals();
  const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, flatShading: true, side: THREE.DoubleSide });
  const fish = new THREE.Group();
  fish.add(new THREE.Mesh(shape, skin));
  for (const side of [-1, 1]) {                                                   // eyes
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 5), new THREE.MeshStandardMaterial({ color: 0x111111 }));
    eye.position.set(side * width * 0.62, -0.075, depth * 0.2);
    fish.add(eye);
  }
  return fish;
}
