// ===== The headland, the lighthouse, the keeper's house and the trees =====
import * as THREE from 'three';
import { LAND, SHORE_X } from './water-band.js';

// ----- Helpers, so we don't repeat ourselves (other files borrow these too) -----
export const material = (color, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true, ...extra });

// Make a mesh (shape + material), place it, and add it to its parent
export function add(geometry, mat, x, y, z, parent) {
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const cylinder = (top, bottom, h, sides = 24) => new THREE.CylinderGeometry(top, bottom, h, sides);

// A "random" number that is the same every time the page loads
let seed = 7;
export const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

export function createScenery(scene) {
  const white = material(0xf4eee4);
  const red = material(0xb03a2e);
  const black = material(0x25222a, { roughness: 0.5 });
  const rock = material(0x6e5a55);
  const darkRock = material(0x54454a);
  const grass = material(0x5f7a3a);
  const glow = material(0xffd27a, { emissive: 0xffb13b, emissiveIntensity: 1.4 });

  // Most things below sit straight on the scene, so this saves saying so each time
  const place = (geometry, mat, x, y, z) => add(geometry, mat, x, y, z, scene);

  // ===== The rocky headland =====
  const cliffShape = new THREE.CylinderGeometry(13, 17, 7, 18, 3);
  const points = cliffShape.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i), y = points.getY(i), z = points.getZ(i);
    // push each corner in or out to look craggy
    const bump = 1 + 0.14 * Math.sin(x * 1.7 + y * 2.3) * Math.cos(z * 1.3 - y);
    points.setXYZ(i, x * bump, y, z * bump);
  }
  cliffShape.computeVertexNormals();
  place(cliffShape, rock, 0, 0.5, 0);
  place(cylinder(12.2, 13, 0.6, 18), grass, 0, 4.15, 0);

  // The strip of land that joins the headland to the shore (the first circle is the headland itself)
  for (const { x, z, radius } of LAND.slice(1)) {
    place(cylinder(radius * 0.75, radius, 6.6, 11), rock, x, 0.3, z);
    place(cylinder(radius * 0.7, radius * 0.75, 0.6, 11), grass, x, 3.8, z);
  }

  // The mainland: a row of big rounded blocks along the shore, running off into the haze
  // both ways, with one long field behind them so you never see the sea on the far side
  for (let i = -11; i <= 11; i++) {
    const radius = 30 + 6 * Math.sin(i * 2.4);
    const x = SHORE_X - radius - 4 - 4 * Math.sin(i * 1.7);
    const sink = Math.max(0, Math.abs(i) - 6);   // the far ends dip under the sea, so there is no sudden edge
    place(cylinder(radius * 0.88, radius, 6.6, 9), rock, x, 0.2 - sink, i * 40);
    place(cylinder(radius * 0.84, radius * 0.88, 0.6, 9), grass, x, 3.75 - sink, i * 40);
  }
  place(box(330, 7, 520), grass, SHORE_X - 195, 0.4, 0);

  for (let i = 0; i < 90; i++) {
    const angle = random() * Math.PI * 2;
    const radius = 14 + random() * 6;
    const stone = place(new THREE.DodecahedronGeometry(0.6 + random() * 1.8), i % 2 ? rock : darkRock,
      Math.cos(angle) * radius, -0.6 + random() * 1.4, Math.sin(angle) * radius);
    stone.rotation.set(random() * 3, random() * 3, random() * 3);
  }

  // ===== The lighthouse tower =====
  const ground = 4.45;
  const tower = new THREE.Group();          // a Group moves many parts together
  tower.position.set(5, ground, 1);
  scene.add(tower);

  add(cylinder(2.5, 2.7, 0.8), rock, 0, 0.4, 0, tower);          // stone base
  add(cylinder(1.45, 2.3, 12), white, 0, 6.6, 0, tower);         // tapered white tower
  add(cylinder(2.1, 1.8, 0.4), black, 0, 12.8, 0, tower);        // walkway

  for (let i = 0; i < 16; i++) {                                 // railing posts
    const a = (i / 16) * Math.PI * 2;
    add(box(0.08, 0.8, 0.08), black, Math.cos(a) * 1.95, 13.4, Math.sin(a) * 1.95, tower);
  }
  add(new THREE.TorusGeometry(1.95, 0.06, 6, 32), black, 0, 13.8, 0, tower).rotation.x = Math.PI / 2;

  add(cylinder(1.05, 1.05, 1.6, 12), glow, 0, 13.8, 0, tower);   // lantern glass
  for (let i = 0; i < 8; i++) {                                  // window frames
    const a = (i / 8) * Math.PI * 2;
    add(box(0.1, 1.6, 0.1), black, Math.cos(a) * 1.08, 13.8, Math.sin(a) * 1.08, tower);
  }
  add(new THREE.ConeGeometry(1.45, 1.2, 16), black, 0, 15.2, 0, tower);
  add(new THREE.SphereGeometry(0.22), black, 0, 15.95, 0, tower);

  for (const side of [0, 1, 2, 3]) {                             // tower windows, on all four sides
    const a = side * Math.PI / 2;
    for (const y of [4, 8]) {
      const out = 2.3 - y * 0.071;                               // the tower gets narrower higher up
      add(box(0.45, 0.8, 0.2), black, Math.sin(a) * out, y, Math.cos(a) * out, tower).rotation.y = a;
    }
  }

  const lampLight = new THREE.PointLight(0xffc766, 40, 25);
  lampLight.position.set(0, 13.8, 0);
  tower.add(lampLight);

  // The sweeping beam: two see-through cones
  const beam = new THREE.Group();
  beam.position.set(0, 13.8, 0);
  tower.add(beam);
  const beamShape = new THREE.ConeGeometry(2.4, 28, 24, 1, true);
  beamShape.translate(0, -14, 0);       // put the pointed tip at the lamp
  beamShape.rotateZ(Math.PI / 2);       // lay it on its side
  // Fade each cone from bright at the lamp to invisible at the far end
  const beamPoints = beamShape.attributes.position;
  const fade = [];
  for (let i = 0; i < beamPoints.count; i++) {
    const strength = 1 - Math.min(beamPoints.getX(i) / 28, 1);
    fade.push(strength, strength, strength);
  }
  beamShape.setAttribute('color', new THREE.Float32BufferAttribute(fade, 3));
  const beamMaterial = new THREE.MeshBasicMaterial({
    color: 0xffe2a0, transparent: true, opacity: 0.3, vertexColors: true, fog: false, depthWrite: false,
    side: THREE.DoubleSide, blending: THREE.AdditiveBlending
  });
  for (const turn of [0, Math.PI]) {
    const cone = new THREE.Mesh(beamShape, beamMaterial);
    cone.rotation.y = turn;
    beam.add(cone);
  }

  // ===== The keeper's house with its red roof =====
  function house(width, height, depth, roofHeight, x, z) {
    place(box(width, height, depth), white, x, ground + height / 2, z);
    // the roof is a triangle stretched along the length of the house
    const triangle = new THREE.Shape();
    triangle.moveTo(-depth / 2 - 0.4, 0);
    triangle.lineTo(depth / 2 + 0.4, 0);
    triangle.lineTo(0, roofHeight);
    const roof = new THREE.ExtrudeGeometry(triangle, { depth: width + 0.6, bevelEnabled: false });
    roof.translate(0, 0, -(width + 0.6) / 2);
    roof.rotateY(Math.PI / 2);
    place(roof, red, x, ground + height, z);
  }
  house(7, 3.8, 4.6, 2.4, -4.5, 0);        // main house
  house(4.6, 2.2, 2.2, 1.1, 1.2, 0.6);     // passage joining house and tower

  for (const x of [-6.6, -2.6]) place(box(0.7, 2, 0.7), red, x, ground + 6, 0);   // chimneys
  for (const x of [-7, -5.3, -3.6, -1.9]) {                                     // lit windows
    place(box(0.7, 0.9, 0.1), glow, x, ground + 2.9, 2.33);
  }
  for (const x of [-7, -3.6, -1.9]) place(box(0.7, 0.9, 0.1), glow, x, ground + 1.1, 2.33);
  place(box(0.8, 1.6, 0.1), red, -5.3, ground + 0.8, 2.33);                       // door
  place(box(7.2, 0.2, 1.4), red, -4.5, ground + 1.95, 2.95);                      // porch roof
  for (const x of [-7.9, -6.1, -4.4, -2.7, -1.1]) {
    place(box(0.14, 1.9, 0.14), white, x, ground + 0.95, 3.5);                    // porch posts
  }

  // Windows on the sides you only see from the water
  for (const x of [-7, -5.3, -3.6, -1.9]) {                                     // back of the house
    for (const y of [1.1, 2.9]) place(box(0.7, 0.9, 0.1), glow, x, ground + y, -2.33);
  }
  for (const z of [-1.1, 1.1]) {                                                // west end
    for (const y of [1.1, 2.9]) place(box(0.1, 0.9, 0.7), glow, -8.03, ground + y, z);
  }
  for (const x of [-0.1, 1.5]) place(box(0.7, 0.8, 0.1), glow, x, ground + 1.1, -0.53);   // back of the passage

  // ===== Pine trees =====
  const trunk = material(0x5a3b28);
  const pine = material(0x2f4a32);
  function tree(x, y, z, size) {
    place(cylinder(0.2 * size, 0.3 * size, size, 7), trunk, x, y + size / 2, z);
    for (let level = 0; level < 3; level++) {
      place(new THREE.ConeGeometry((1.5 - level * 0.35) * size, 1.8 * size, 8), pine,
        x, y + (1.6 + level * 0.9) * size, z);
    }
  }
  for (const [x, z, size] of [[-10, -2, 1.2], [-8.5, -6, 1.5], [-4, -8, 1], [-11, 3, 0.8], [2, -9, 0.9]]) {
    tree(x, ground, z, size);
  }
  for (const [x, z, size] of [[-33, -12, 1.6], [-38, -9, 1.2], [-52, -18, 1.9], [-55, -10, 1.4], [-70, -22, 2]]) {
    tree(x, 4.1, z, size);                        // on the strip of land
  }
  for (let i = -20; i <= 20; i++) {               // along the mainland
    tree(SHORE_X - 32 - 14 * Math.sin(i * 2.1), 4, i * 11 + 4 * Math.sin(i * 5.3), 2 + Math.sin(i * 3.7));
  }

  return {
    windowMaterial: glow,
    lampLight,
    // cameraAngle: which side of the tower we are looking from (0 is the front)
    updateBeam(time, cameraAngle, strength) {
      beam.rotation.y = time * 0.6 + 0.5;
      // dim the beam when it points at or away from you, so it doesn't look like a bubble
      const angle = beam.rotation.y - cameraAngle;
      beamMaterial.opacity = (0.32 * Math.pow(Math.abs(Math.cos(angle)), 1.5) + 0.02) * strength;
    }
  };
}
