// ===== The sea: a flat sheet of points that we push up and down =====
import * as THREE from 'three';
import { material, add } from './scenery.js';
import { waveAlongX, waveAlongZ } from './waves.js';

const SIZE = 900;

function flatSheet(pieces) {
  const shape = new THREE.PlaneGeometry(SIZE, SIZE, pieces, pieces);
  shape.rotateX(-Math.PI / 2);             // lay the flat sheet down
  return shape;
}

export function createSea(scene) {
  let pieces = 220;                        // squares along each side
  const seaMaterial = material(0x27436b, { roughness: 0.35, metalness: 0.3 });
  const sea = add(flatSheet(pieces), seaMaterial, 0, 0, 0, scene);
  sea.castShadow = false;

  return {
    material: seaMaterial,
    // Fewer, bigger squares are quicker to draw
    setDetail(wanted) {
      if (wanted === pieces) return;
      pieces = wanted;
      sea.geometry.dispose();              // hand the old sheet's memory back
      sea.geometry = flatSheet(pieces);
    },
    // The points sit in neat rows and columns, and every point in a column shares its x.
    // So work out each column and each row once, then just add the two for every point.
    update(time) {
      const water = sea.geometry.attributes.position;
      const points = water.array;          // x, y, z, x, y, z, ...
      const side = pieces + 1;
      const columns = [];
      for (let column = 0; column < side; column++) columns.push(waveAlongX(points[column * 3], time));
      let i = 1;                           // the first point's y
      for (let row = 0; row < side; row++) {
        const rowHeight = waveAlongZ(points[row * side * 3 + 2], time);
        for (let column = 0; column < side; column++, i += 3) points[i] = columns[column] + rowHeight;
      }
      water.needsUpdate = true;            // tell the graphics card the sheet changed
    }
  };
}
