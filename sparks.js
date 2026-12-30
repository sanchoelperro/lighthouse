// ===== Sparkles and fireworks =====
// One cloud of dots, made once and used again and again. A burst just wakes up some sleeping dots.
import * as THREE from 'three';

const DOTS = 700;
const COLORS = [0xffd24a, 0xff5a5f, 0x5fd0ff, 0xb98cff, 0x7be07b, 0xff9ad5].map((hex) => new THREE.Color(hex));
const GOLD = COLORS[0];

export function createSparks(scene) {
  const places = new Float32Array(DOTS * 3), colors = new Float32Array(DOTS * 3);
  const sizes = new Float32Array(DOTS), fades = new Float32Array(DOTS);
  const dots = Array.from({ length: DOTS }, () => ({ age: 0, life: 0, speed: new THREE.Vector3(), fall: 0 }));
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.BufferAttribute(places, 3));
  shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  shape.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
  shape.setAttribute('fade', new THREE.BufferAttribute(fades, 1));

  // Another tiny graphics-card program: a round, soft-edged dot that shrinks with distance
  const look = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { pixels: { value: 1 } },
    vertexShader: `
      attribute vec3 color; attribute float size; attribute float fade;
      uniform float pixels; varying vec3 tint; varying float see;
      void main() {
        tint = color; see = fade;
        vec4 place = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * place;
        gl_PointSize = size * pixels / -place.z;
      }`,
    fragmentShader: `
      varying vec3 tint; varying float see;
      void main() {
        float edge = length(gl_PointCoord - 0.5) * 2.0;
        if (edge > 1.0 || see <= 0.0) discard;
        gl_FragColor = vec4(mix(vec3(1.0), tint, smoothstep(0.0, 0.45, edge)), see * (1.0 - edge * edge));
        #include <colorspace_fragment>
      }`
  });
  const cloud = new THREE.Points(shape, look);
  cloud.frustumCulled = false;                 // the dots move, so three.js can't guess where they are
  cloud.renderOrder = 5;
  scene.add(cloud);
  let next = 0;

  function burst(place, { count, spread, life, size, color, fall }) {
    for (let i = 0; i < count; i++) {
      const n = next++ % DOTS, dot = dots[n];
      places.set([place.x, place.y, place.z], n * 3);
      colors.set([color.r, color.g, color.b], n * 3);
      sizes[n] = size * (0.7 + Math.random() * 0.6);
      dot.age = 0;
      dot.life = life * (0.7 + Math.random() * 0.5);
      dot.fall = fall;
      dot.speed.randomDirection().multiplyScalar(spread * (0.75 + Math.random() * 0.35));
    }
  }

  // The show: a firework about twice a second, for as long as it is asked to run
  let showLeft = 0, nextRocket = 0;
  const spot = new THREE.Vector3(), ray = new THREE.Vector3();

  return {
    sparkle(x, y, z, count = 14) {             // a little puff of gold
      burst({ x, y, z }, { count, spread: 3.2, life: 0.8, size: 0.55, color: GOLD, fall: 3 });
    },
    startShow(seconds) { showLeft = seconds; nextRocket = 0; },
    update(dt, camera, tower, screenHeight) {
      look.uniforms.pixels.value = screenHeight / (2 * Math.tan(camera.fov * Math.PI / 360));
      if (showLeft > 0) {
        showLeft -= dt;
        nextRocket -= dt;
        if (nextRocket <= 0 && showLeft > 0) {
          nextRocket = 0.35 + Math.random() * 0.3;
          // Choose a spot on the screen, beside or above the lighthouse, then go out as far as the tower.
          // Working from the screen means a firework can never open outside the picture.
          const side = Math.random() < 0.5 ? -1 : 1;
          spot.set(side * (0.18 + Math.random() * 0.5), 0.44 + Math.random() * 0.12, 0.5).unproject(camera);
          ray.copy(spot).sub(camera.position).normalize();
          const far = Math.hypot(camera.position.x - tower.x, camera.position.z - tower.z);
          spot.copy(camera.position).addScaledVector(ray, far / Math.hypot(ray.x, ray.z));
          const color = COLORS[Math.floor(Math.random() * COLORS.length)];
          burst(spot, { count: 110, spread: far * 0.17, life: 1.9, size: far * 0.022, color, fall: far * 0.02 });
        }
      }
      for (let n = 0; n < DOTS; n++) {
        const dot = dots[n];
        if (dot.age >= dot.life) { fades[n] = 0; continue; }
        dot.age += dt;
        dot.speed.multiplyScalar(Math.exp(-1.6 * dt));      // the air slows it down
        dot.speed.y -= dot.fall * dt;
        places[n * 3] += dot.speed.x * dt;
        places[n * 3 + 1] += dot.speed.y * dt;
        places[n * 3 + 2] += dot.speed.z * dt;
        fades[n] = Math.max(0, 1 - (dot.age / dot.life) ** 2);
      }
      for (const name of ['position', 'color', 'size', 'fade']) shape.attributes[name].needsUpdate = true;
    }
  };
}
