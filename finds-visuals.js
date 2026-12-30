// ===== What the coins, buoys, traps, lobsters, chest and golden arrow look like =====
// finds.js decides what is where. This file only draws it, so it never changes anything there.
import * as THREE from 'three';
import { material, add, box, cylinder } from './scenery.js';
import { waveHeight } from './waves.js';
import { toXZ } from './water-band.js';
import { TRAP_SECONDS, CHEST_SECONDS } from './finds.js';

const HOP = 0.55;              // seconds a coin takes to jump into the boat
const ARROW_AWAY = 6.5;        // how far from the boat the arrow floats
const smooth = (n) => { const t = Math.max(0, Math.min(1, n)); return t * t * (3 - 2 * t); };

// A soft round glow, painted once on a little canvas
function glowPicture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const brush = canvas.getContext('2d');
  const fade = brush.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, 'rgba(255,255,255,1)');
  fade.addColorStop(0.35, 'rgba(255,255,255,.35)');
  fade.addColorStop(1, 'rgba(255,255,255,0)');
  brush.fillStyle = fade;
  brush.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

export function createFindsVisuals(scene) {
  const gold = material(0xffc83a, { roughness: 0.35, metalness: 0.25, emissive: 0xd98a00 });
  const goldEdge = material(0xe09a1c, { roughness: 0.4, metalness: 0.25, emissive: 0xb06a00 });
  const red = material(0xe23b2e, { emissive: 0xe23b2e });
  const white = material(0xfffaf0, { emissive: 0xfffaf0 });
  const yellow = material(0xffd23a, { emissive: 0xffb000 });
  const wood = material(0x9a6638, { emissive: 0x9a6638 });
  const darkWood = material(0x6f4526, { emissive: 0x6f4526 });
  const lobsterRed = material(0xd8321f, { emissive: 0x8a1408, emissiveIntensity: 0.4 });
  const rope = material(0xd9c79a);
  const picture = glowPicture();
  const allGlows = [];
  function glow(parent, color, size, y) {
    const look = new THREE.SpriteMaterial({ map: picture, color, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
    const sprite = new THREE.Sprite(look);
    sprite.scale.setScalar(size);
    sprite.position.y = y;
    parent.add(sprite);
    allGlows.push(look);
    return look;
  }
  function group(parent = scene) { const g = new THREE.Group(); parent.add(g); return g; }

  // ----- Coins: a gold disk with a raised star, standing up and spinning -----
  const coinShape = cylinder(1.05, 1.05, 0.2, 20).rotateX(Math.PI / 2);
  const rimShape = new THREE.TorusGeometry(1.0, 0.13, 6, 22);
  const starShape = cylinder(0.5, 0.5, 0.3, 5).rotateX(Math.PI / 2);
  const coins = Array.from({ length: 15 }, () => {
    const whole = group(), disk = group(whole);
    add(coinShape, gold, 0, 0, 0, disk);
    add(rimShape, goldEdge, 0, 0, 0, disk);
    add(starShape, goldEdge, 0, 0, 0, disk);
    glow(whole, 0xffb52e, 5, 0);
    return { whole, disk, shown: 0, coin: null };
  });

  // ----- Buoys, each with a trap waiting under the water -----
  function lobster(parent, x, z, turn) {
    const one = group(parent);
    one.position.set(x, 0, z);
    one.rotation.y = turn;
    const ball = new THREE.IcosahedronGeometry(1, 1);
    const part = (sx, sy, sz, px, py, pz) => { add(ball, lobsterRed, px, py, pz, one).scale.set(sx, sy, sz); };
    part(0.26, 0.2, 0.5, 0, 0.2, 0);                                  // body
    part(0.2, 0.15, 0.3, 0, 0.18, -0.55);                             // tail
    part(0.32, 0.06, 0.18, 0, 0.16, -0.9);                            // tail fan
    for (const side of [-1, 1]) {
      part(0.09, 0.09, 0.32, side * 0.32, 0.22, 0.5);                 // arms
      part(0.2, 0.12, 0.34, side * 0.46, 0.26, 0.95);                 // claws
    }
    return one;
  }
  const buoys = Array.from({ length: 3 }, () => {
    const whole = group(), float = group(whole), trap = group(whole);
    add(cylinder(0.75, 0.55, 0.7, 12), white, 0, 0.1, 0, float);
    add(cylinder(0.8, 0.75, 0.6, 12), red, 0, 0.75, 0, float);
    add(cylinder(0.7, 0.8, 0.6, 12), yellow, 0, 1.35, 0, float);
    add(cylinder(0.3, 0.7, 0.45, 12), red, 0, 1.87, 0, float);
    add(cylinder(0.09, 0.09, 1.3, 6), darkWood, 0, 2.7, 0, float);
    add(box(0.9, 0.55, 0.06), red, 0.45, 3.05, 0, float);
    glow(float, 0xff7a4a, 7, 1.2);
    // The trap: a wooden crate made of slats
    trap.position.set(2.4, 0, 0);
    for (const y of [0, 1.1]) for (let i = -2; i <= 2; i++) if (y === 0 || i % 2) add(box(2.6, 0.1, 0.22), wood, 0, y, i * 0.36, trap);
    for (const x of [-1.2, 0, 1.2]) for (const z of [-0.8, 0.8]) add(box(0.14, 1.2, 0.14), darkWood, x, 0.55, z, trap);
    for (const z of [-0.85, 0.85]) for (const y of [0.4, 0.75]) add(box(2.6, 0.1, 0.06), wood, 0, y, z, trap);
    add(cylinder(0.05, 0.05, 1.6, 5), rope, -1.6, 0.9, 0, trap).rotation.z = 0.8;
    const lobsters = [lobster(trap, 0, 0, 0.3), lobster(trap, -0.8, 0.1, -0.5), lobster(trap, 0.85, -0.1, 0.9)];
    for (const one of lobsters) { one.position.y = 1.15; one.scale.setScalar(1.15); }
    return { whole, float, trap, lobsters, shown: 0, buoy: null };
  });

  // ----- The treasure chest, on a little raft -----
  const chest = group();
  const inside = group(chest);
  for (let i = -2; i <= 2; i++) add(box(4.6, 0.3, 0.75), darkWood, 0, 0, i * 0.8, chest);
  add(box(3, 1.3, 2), wood, 0, 0.8, 0, chest);
  const lid = group(chest);
  lid.position.set(0, 1.45, -1);                                       // the hinge is along the back
  add(cylinder(1, 1, 3, 12).rotateZ(Math.PI / 2).scale(1, 0.75, 1), wood, 0, 0, 1, lid);
  for (const x of [-1.1, 1.1]) {
    add(box(0.28, 1.36, 2.1), gold, x, 0.8, 0, chest);
    add(cylinder(1.06, 1.06, 0.28, 12).rotateZ(Math.PI / 2).scale(1, 0.75, 1), gold, x, 0, 1, lid);
  }
  add(box(0.6, 0.7, 0.2), gold, 0, 1.35, 1.08, chest);
  add(box(2.6, 0.1, 1.6), gold, 0, 1.46, 0, inside);
  glow(chest, 0xffb52e, 10, 1.4);
  const shine = glow(inside, 0xffe08a, 9, 2.6);
  allGlows.pop();                                                      // this one lights up when opened, not at night
  let chestShown = 0;

  // ----- The golden arrow, pointing the way -----
  const outline = new THREE.Shape();
  [[0, 1.9], [1.3, 0.2], [0.5, 0.2], [0.5, -1.4], [-0.5, -1.4], [-0.5, 0.2], [-1.3, 0.2]]
    .forEach(([x, y], i) => (i ? outline.lineTo(x, y) : outline.moveTo(x, y)));
  const arrowShape = new THREE.ExtrudeGeometry(outline, { depth: 0.3, bevelEnabled: false });
  arrowShape.rotateX(Math.PI / 2);                                     // lay it down, pointing along +z
  const arrowGold = material(0xffc83a, { roughness: 0.4, emissive: 0xffa200, emissiveIntensity: 0.55, transparent: true, fog: false });
  const arrow = add(arrowShape, arrowGold, 0, 0, 0, scene);
  let arrowShown = 0;

  // None of these need shadows, which keeps the iPad's work down
  for (const thing of [...coins.map((c) => c.whole), ...buoys.map((b) => b.whole), chest, arrow]) {
    thing.traverse((part) => { part.castShadow = part.receiveShadow = false; });
  }

  // Floating things bob aside when the boat comes close, so it never sits on top of them
  const nudged = { x: 0, z: 0 };
  function bobAside(place, boatPlace, room) {
    const { x, z } = toXZ(place);
    let dx = x - boatPlace.x, dz = z - boatPlace.z;
    const away = Math.hypot(dx, dz);
    if (away < 0.01) { dx = -Math.sin(place.angle); dz = -Math.cos(place.angle); }     // toward the lighthouse
    const push = Math.max(0, room - away) / (away < 0.01 ? 1 : away);
    nudged.x = x + dx * push;
    nudged.z = z + dz * push;
    return nudged;
  }

  // Grow into view when new
  const grow = (shown, dt) => Math.min(1, shown + dt / 0.6);

  return {
    // boatPlace: where the boat is drawn. way: from wayTo in finds.js, or null for no arrow.
    // night: 0 by day to 1 at night.
    update(finds, boat, boatPlace, way, night, time, dt) {
      for (const paint of [gold, goldEdge]) paint.emissiveIntensity = 0.3 + night * 0.7;
      for (const paint of [red, white, yellow]) paint.emissiveIntensity = 0.12 + night * 0.4;
      for (const paint of [wood, darkWood]) paint.emissiveIntensity = 0.05 + night * 0.35;
      for (const look of allGlows) look.opacity = night * 0.5;

      finds.trails.flatMap((trail) => trail.coins).forEach((coin, i) => {
        const see = coins[i];
        if (see.coin !== coin) { see.coin = coin; see.shown = 0; }
        see.shown = grow(see.shown, dt);
        see.whole.visible = coin.taken === null || coin.taken < HOP;
        if (!see.whole.visible) return;
        const { x, z } = toXZ(coin);
        see.whole.position.set(x, waveHeight(x, z, time) + 1.75 + 0.15 * Math.sin(time * 2 + i), z);
        see.disk.rotation.y = time * 1.6 + i * 0.5;
        let size = smooth(see.shown);
        if (coin.taken !== null) {                                    // hop into the boat
          const along = coin.taken / HOP;
          see.whole.position.lerp(boatPlace, along);
          see.whole.position.y += Math.sin(along * Math.PI) * 4 + along;
          see.disk.rotation.y += along * 9;
          size = 1 - along * 0.6;
        }
        see.whole.scale.setScalar(Math.max(0.001, size));
      });

      finds.buoys.forEach((buoy, i) => {
        const see = buoys[i];
        if (see.buoy !== buoy) { see.buoy = buoy; see.shown = 0; }
        see.shown = grow(see.shown, dt);
        const { x, z } = bobAside(buoy, boatPlace, 5), t = buoy.raised;
        const leaving = t === null ? 0 : smooth(t - TRAP_SECONDS);    // sinks out of sight at the end
        see.whole.visible = leaving < 1;
        if (!see.whole.visible) return;
        see.whole.position.set(x, waveHeight(x, z, time), z);
        // The trap comes up on the side away from the boat
        if (t === null) see.whole.rotation.y = Math.atan2(-(z - boatPlace.z), x - boatPlace.x);
        see.whole.scale.setScalar(Math.max(0.001, smooth(see.shown)));
        see.float.position.y = -0.2 - leaving * 5;
        see.float.rotation.set(Math.sin(time * 1.1 + i) * 0.1, 0, Math.cos(time * 0.9 + i) * 0.1);
        const up = t === null ? 0 : smooth(t / 1.2) * (1 - smooth((t - TRAP_SECONDS + 1.2) / 1.2));
        see.trap.visible = up > 0;
        see.trap.position.y = -3.2 + up * 4;
        see.lobsters.forEach((one, n) => {
          one.visible = n < buoy.lobsters;
          one.rotation.z = Math.sin(time * 7 + n * 2) * 0.09;         // a little wriggle
        });
      });

      chest.visible = Boolean(finds.chest);
      if (!finds.chest) chestShown = 0;
      else {
        chestShown = grow(chestShown, dt);
        const { x, z } = bobAside(finds.chest, boatPlace, 6), t = finds.chest.opened ?? 0;
        const open = smooth(t / 0.9), leaving = smooth(t - CHEST_SECONDS + 1);
        chest.position.set(x, waveHeight(x, z, time) + 0.1 - leaving * 5, z);
        chest.rotation.set(Math.sin(time) * 0.04, finds.chest.angle, Math.cos(time * 0.8) * 0.05);
        chest.scale.setScalar(Math.max(0.001, 1.2 * smooth(chestShown)));
        lid.rotation.x = -1.9 * open;
        inside.visible = open > 0;
        shine.opacity = open * 0.9;
      }

      arrowShown = Math.max(0, Math.min(1, arrowShown + (way ? dt : -dt) / 0.5));
      arrow.visible = arrowShown > 0;
      if (way) {
        // "Around" and "closer in" turned into directions on the water
        const sin = Math.sin(boat.angle), cos = Math.cos(boat.angle);
        const dx = way.x * cos - way.y * sin, dz = -way.x * sin - way.y * cos;
        const away = ARROW_AWAY + 0.4 * Math.sin(time * 3);
        const x = boatPlace.x + dx * away, z = boatPlace.z + dz * away;
        arrow.position.set(x, 1.5, z);
        arrow.rotation.y = Math.atan2(dx, dz);
      }
      arrowGold.opacity = arrowShown;
    }
  };
}
