// ===== The line, the float, the bending rod and the fish =====
// This file only looks at the fishing rules' numbers and draws them. It never changes them.
import * as THREE from 'three';
import { material, add, cylinder } from './scenery.js';
import { waveHeight } from './waves.js';
import { CAST_DISTANCE, toXZ } from './water-band.js';
import { FISH, FLIGHT, LANDING } from './fishing-rules.js';
import { createFish } from './fish.js';

const PIECES = 14;                 // the line is this many short straight sticks
const TO_THE_SIDE = 4.5;           // the float lands this far to the right, so the angler never hides it
// Fish are drawn much bigger than life, small ones most of all, so you can admire every one
const drawnSize = (cm) => 1 + cm * 0.016;
const UP = new THREE.Vector3(0, 1, 0);

export function createFishingVisuals(scene, boatModel, splashes) {
  // ----- The line -----
  const lineLook = new THREE.MeshBasicMaterial({ color: 0xf3f1e6 });
  const stick = cylinder(0.04, 0.04, 1, 4);
  const line = Array.from({ length: PIECES }, () => {
    const piece = new THREE.Mesh(stick, lineLook);
    scene.add(piece);
    return piece;
  });
  const from = new THREE.Vector3(), to = new THREE.Vector3();
  function drawLine(a, b, sag) {
    const point = (t, out) => { out.lerpVectors(a, b, t).y -= sag * 4 * t * (1 - t); return out; };
    line.forEach((piece, i) => {
      point(i / PIECES, from);
      point((i + 1) / PIECES, to);
      piece.position.lerpVectors(from, to, 0.5);
      piece.scale.y = Math.max(0.001, from.distanceTo(to));
      piece.quaternion.setFromUnitVectors(UP, to.sub(from).normalize());
    });
  }

  // ----- The float: half red, half white -----
  const float = new THREE.Group();
  float.scale.setScalar(1.7);       // big enough to spot from the camera
  scene.add(float);
  const half = (hex, start) => add(new THREE.SphereGeometry(0.28, 10, 4, 0, Math.PI * 2, start, Math.PI / 2),
    material(hex, { emissive: hex, emissiveIntensity: 0.25 }), 0, 0, 0, float);
  half(0xe23b2e, 0);
  half(0xffffff, Math.PI / 2);
  add(cylinder(0.035, 0.035, 0.4, 5), material(0xe23b2e), 0, 0.42, 0, float);

  // ----- One of each fish, hidden until caught -----
  const models = {};
  for (const { kind } of FISH) {
    models[kind] = createFish(kind);
    models[kind].visible = false;
    boatModel.group.add(models[kind]);
  }
  let shown = null;                // the fish on show
  let falling = 0;                 // its speed when it is dropping back into the sea

  const tip = new THREE.Vector3(), end = new THREE.Vector3();
  const spot = new THREE.Vector3();            // where the float landed
  let last = 'idle', bend = 0, nextChurn = 0;

  return {
    update(fishing, boat, night, time, dt) {               // night: 0 by day to 1 at night
      const { phase, fish, timer } = fishing;
      const started = phase !== last;
      last = phase;
      const sea = (p) => waveHeight(p.x, p.z, time);

      // ----- Bend the rod -----
      let wanted = 0.08;
      if (phase === 'bite') wanted = 0.3 + 0.12 * Math.sin(time * 16);
      if (phase === 'landing') wanted = 0.6 + 0.12 * Math.sin(time * 22);
      if (phase === 'caught') wanted = 0.25;
      bend += (wanted - bend) * (1 - Math.exp(-18 * dt));
      boatModel.setRodBend(bend);
      boatModel.rodTip.getWorldPosition(tip);

      // ----- Where is the end of the line, and how loose is it? -----
      let sag = 0;
      float.visible = phase !== 'caught';
      if (phase === 'idle') {
        end.copy(tip).y -= 0.7;                                   // dangling, ready to cast
      } else if (phase === 'flying') {
        if (started) {
          const { x, z } = toXZ({ angle: boat.angle + TO_THE_SIDE / boat.radius, radius: boat.radius - CAST_DISTANCE });
          spot.set(x, 0, z);
        }
        const t = 1 - Math.max(0, timer) / FLIGHT;
        end.lerpVectors(tip, spot, t).y += 3.2 * 4 * t * (1 - t) / 2;     // up and over
        sag = -0.4;
      } else if (phase === 'waiting' || phase === 'bite') {
        end.copy(spot).y = sea(spot) + 0.04;
        sag = 0.5;
        if (started) splashes.splash(end.x, end.y, end.z, phase === 'bite' ? 0.5 : 0.3);
        if (phase === 'bite') {
          end.y -= 0.3 + 0.12 * Math.sin(time * 14);              // ducked under
          sag = 0.15;
          nextChurn -= dt;
          if (nextChurn <= 0) {                                   // keep splashing so you notice
            splashes.splash(end.x, end.y + 0.3, end.z, 0.4);
            nextChurn = 0.35;
          }
        }
      } else if (phase === 'landing') {
        // The fish comes from the landing spot to the boat, splashing from side to side
        const along = 1 - Math.max(0, timer) / LANDING;
        end.lerpVectors(spot, boatModel.group.position, along * 0.8);
        const dart = 0.6 * Math.sin(time * 7);
        end.x += dart * Math.cos(boat.angle);
        end.z -= dart * Math.sin(boat.angle);
        end.y = sea(end) - 0.1;
        nextChurn -= dt;
        if (nextChurn <= 0) {
          splashes.splash(end.x, end.y + 0.1, end.z, 0.6);
          nextChurn = 0.2;
        }
      }
      float.position.copy(end);

      // ----- Show off the catch, then drop it back in -----
      if (phase === 'caught') {
        if (started) {
          if (shown) shown.visible = false;
          shown = models[fish.kind];
          const size = drawnSize(fish.cm);
          shown.scale.setScalar(size);
          shown.position.set(-1.7, 1.1 + size * 0.8, 0.6);
          shown.visible = true;
          falling = 0;
          splashes.splash(end.x, sea(end), end.z, 0.9);
        }
        shown.traverse(({ material: paint }) => {                       // a little light of its own after dark
          if (paint) paint.emissive.set(0x8fa6b8).multiplyScalar(night * 0.45);
        });
        shown.rotation.y = Math.PI / 2 + 0.9 * Math.sin(time * 0.9);     // swaying, mostly side on
        shown.getWorldPosition(end);
      } else if (shown?.visible) {
        falling += 9 * dt;
        shown.position.y -= falling * dt;
        if (shown.position.y < 0) {
          const { x, z } = shown.getWorldPosition(from);
          splashes.splash(x, waveHeight(x, z, time), z, 0.4 + shown.scale.x * 0.25);
          shown.visible = false;
        }
      }
      drawLine(tip, end, sag);
    }
  };
}
