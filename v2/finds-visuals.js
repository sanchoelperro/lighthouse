// ===== What the coins, lobster traps, bottles and golden arrow look like =====
// finds.js decides what is where. This file only draws it, so it never changes anything there.
import * as THREE from 'three';
import { material, add, box, cylinder } from './scenery.js';
import { waveHeight } from './waves.js';
import { toXZ } from './water-band.js';
import { TRAPS, BOTTLE_SECONDS } from './finds.js';

const HOP = 0.55;              // seconds a coin takes to jump into the boat
const SPILL = 1.1;             // seconds a lost coin takes to fall into the sea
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
  function coinModel() {
    const whole = group(), disk = group(whole);
    add(coinShape, gold, 0, 0, 0, disk);
    add(rimShape, goldEdge, 0, 0, 0, disk);
    add(starShape, goldEdge, 0, 0, 0, disk);
    glow(whole, 0xffb52e, 5, 0);
    return { whole, disk, shown: 0, coin: null };
  }
  const coins = Array.from({ length: 15 }, coinModel);
  // Three more that jump out of the boat after a bump
  const lost = Array.from({ length: 3 }, () => ({ ...coinModel(), age: SPILL, from: new THREE.Vector3(), way: 0 }));
  for (const { whole } of lost) whole.visible = false;

  // ----- Lobster traps: a wooden crate floating beside its striped buoy -----
  const hoopShape = new THREE.TorusGeometry(0.88, 0.07, 5, 12, Math.PI).rotateY(Math.PI / 2);
  const traps = Array.from({ length: TRAPS }, () => {
    const whole = group(), float = group(whole), crate = group(whole);
    float.position.x = -1.5;
    add(cylinder(0.75, 0.55, 0.7, 12), white, 0, 0.1, 0, float);
    add(cylinder(0.8, 0.75, 0.6, 12), red, 0, 0.75, 0, float);
    add(cylinder(0.7, 0.8, 0.6, 12), yellow, 0, 1.35, 0, float);
    add(cylinder(0.3, 0.7, 0.45, 12), red, 0, 1.87, 0, float);
    add(cylinder(0.09, 0.09, 1.3, 6), darkWood, 0, 2.7, 0, float);
    add(box(0.9, 0.55, 0.06), red, 0.45, 3.05, 0, float);
    glow(float, 0xff7a4a, 8, 1.2);
    // The old Maine kind: a flat floor, three hoops, and slats bent over them with gaps between
    crate.position.x = 1.4;
    crate.scale.setScalar(1.2);
    add(box(2.7, 0.12, 1.9), darkWood, 0, 0, 0, crate);
    for (const x of [-1.25, 0, 1.25]) add(hoopShape, darkWood, x, 0.05, 0, crate).scale.y = 1.35;
    for (let n = 0; n <= 6; n++) {
      const turn = n * Math.PI / 6;
      add(box(2.7, 0.07, 0.24), wood, 0, 0.1 + Math.sin(turn) * 1.22, Math.cos(turn) * 0.92, crate).rotation.x = Math.PI / 2 - turn;
    }
    for (const x of [-1.27, 1.27]) {                                  // netting across the two ends
      for (const z of [-0.45, 0, 0.45]) add(box(0.04, 1.05, 0.05), rope, x, 0.55, z, crate);
      for (const y of [0.4, 0.8]) add(box(0.04, 0.05, 1.5), rope, x, y, 0, crate);
    }
    add(cylinder(0.05, 0.05, 1.3, 5), rope, -1.5, 0.75, 0, crate).rotation.z = 1.1;
    return { whole, float, crate, shown: 0, trap: null };
  });

  // ----- A message in a bottle, lying on the water with its neck up -----
  const bottle = group(), tilted = group(bottle);
  tilted.rotation.z = -0.9;
  const glass = material(0x8fe0c8, { roughness: 0.1, transparent: true, opacity: 0.55, emissive: 0x3fae92 });
  const paper = material(0xfff2cf, { emissive: 0xffe2a0 });
  const inside = add(cylinder(0.3, 0.3, 1.5, 10), paper, 0, 0.1, 0, tilted);
  add(cylinder(0.33, 0.33, 0.16, 10), red, 0, 0.1, 0, tilted);          // the ribbon around the paper
  add(new THREE.LatheGeometry([[0, -1.1], [0.62, -1.1], [0.7, -0.95], [0.7, 0.7], [0.55, 1.05], [0.27, 1.35], [0.25, 1.95], [0.32, 2.0]].map(([x, y]) => new THREE.Vector2(x, y)), 16), glass, 0, 0, 0, tilted);
  add(cylinder(0.25, 0.2, 0.45, 8), wood, 0, 2.05, 0, tilted);
  inside.renderOrder = -1;
  glow(bottle, 0xbfffe8, 9, 0.8);
  let bottleShown = 0;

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
  for (const thing of [...coins.map((c) => c.whole), ...lost.map((c) => c.whole), ...traps.map((t) => t.whole), bottle, arrow]) {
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
    // After a bump: throw this many coins out of the boat
    spill(count, boatPlace) {
      lost.slice(0, count).forEach((one, i) => {
        one.age = 0;
        one.from.copy(boatPlace);
        one.way = Math.random() * 0.6 + i * 2.1;
      });
    },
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

      finds.traps.forEach((trap, i) => {
        const see = traps[i];
        if (see.trap !== trap) { see.trap = trap; see.shown = 0; }
        see.shown = grow(see.shown, dt);
        const { x, z } = bobAside(trap, boatPlace, 5);
        see.whole.position.set(x, waveHeight(x, z, time), z);
        see.whole.rotation.y = trap.angle + 0.5;                      // the crate's long side faces the boat
        see.whole.scale.setScalar(Math.max(0.001, smooth(see.shown)));
        see.float.position.y = -0.2;
        see.float.rotation.set(Math.sin(time * 1.1 + i) * 0.1, 0, Math.cos(time * 0.9 + i) * 0.1);
        see.crate.position.y = -0.1;
        see.crate.rotation.set(Math.sin(time * 0.9 + i) * 0.07, 0, Math.cos(time * 1.2 + i) * 0.06);
      });

      bottle.visible = Boolean(finds.bottle);
      if (!finds.bottle) bottleShown = 0;
      else {
        bottleShown = grow(bottleShown, dt);
        const { x, z } = toXZ(finds.bottle), { taken } = finds.bottle;
        glass.emissiveIntensity = 0.15 + night * 0.5;
        paper.emissiveIntensity = 0.1 + night * 0.5;
        bottle.position.set(x, waveHeight(x, z, time) + 0.55 + 0.2 * Math.sin(time * 1.7), z);
        bottle.rotation.set(Math.sin(time * 1.3) * 0.12, finds.bottle.angle + Math.sin(time * 0.5) * 0.4, 0);
        let size = 1.35 * smooth(bottleShown);
        if (taken !== null) {                                         // hop into the boat
          const along = Math.min(1, taken / BOTTLE_SECONDS);
          bottle.position.lerp(boatPlace, smooth(along));
          bottle.position.y += Math.sin(along * Math.PI) * 5 + along * 1.5;
          bottle.rotation.y += along * 6;
          size *= 1 - along * 0.55;
        }
        bottle.scale.setScalar(Math.max(0.001, size));
      }

      for (const one of lost) {
        one.age = Math.min(SPILL, one.age + dt);
        one.whole.visible = one.age < SPILL;
        if (!one.whole.visible) continue;
        const along = one.age / SPILL;
        one.whole.position.set(one.from.x + Math.sin(one.way) * along * 7, one.from.y + 1 + 16 * along * (1 - along) - 2.5 * along, one.from.z + Math.cos(one.way) * along * 7);
        one.disk.rotation.y += dt * 11;
        one.whole.scale.setScalar(0.75);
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
