// ===== The sky, the stars, the lights, and the four times of day =====
import * as THREE from 'three';
import { random } from './scenery.js';
import { lookAt, bodiesAt } from './day.js';

const color = (hex) => new THREE.Color(hex);
const at = (x, y, z) => new THREE.Vector3(x, y, z);

// Each preset is one "theme". Change these values to restyle a time of day.
const presets = {
  sunrise: {
    horizon: color(0xffc08a), middle: color(0xf2a6b0), top: color(0x5f86c4), glow: color(0xffb060), disk: color(0xfff0c0),
    sunPosition: at(40, 18, -25), sunColor: color(0xffc98a), sunPower: 2.2,
    skyColor: color(0xc3d4ff), groundColor: color(0x5a4438), skyPower: 1.4, fillColor: color(0xffe0d0), fillPower: 1.2,
    haze: color(0xe3a9ad), sea: color(0x35618a), windowColor: color(0xffd27a), windowGlow: 0.6, lamp: 15, beam: 0.35, stars: 0
  },
  noon: {
    horizon: color(0xcfeaff), middle: color(0x8fcbff), top: color(0x2f78d8), glow: color(0x777766), disk: color(0xffffee),
    sunPosition: at(-15, 50, 20), sunColor: color(0xfff6e5), sunPower: 2.8,
    skyColor: color(0xd6ecff), groundColor: color(0x6b5a48), skyPower: 1.6, fillColor: color(0xffffff), fillPower: 0.6,
    haze: color(0xbfdcf2), sea: color(0x1d6fa5), windowColor: color(0x34465c), windowGlow: 0, lamp: 0, beam: 0, stars: 0
  },
  sunset: {
    horizon: color(0xff8c47), middle: color(0xd95773), top: color(0x2b2457), glow: color(0xff9940), disk: color(0xffeba6),
    sunPosition: at(-45, 22, -20), sunColor: color(0xff9a52), sunPower: 2.6,
    skyColor: color(0xa9a0ff), groundColor: color(0x4a3328), skyPower: 1.3, fillColor: color(0xffd0bc), fillPower: 1.4,
    haze: color(0xc9667a), sea: color(0x27436b), windowColor: color(0xffd27a), windowGlow: 1.4, lamp: 40, beam: 1, stars: 0
  },
  night: {
    horizon: color(0x1d2b55), middle: color(0x121a3d), top: color(0x050819), glow: color(0x33477a), disk: color(0xe8eeff),
    sunPosition: at(-30, 35, -25), sunColor: color(0x8fa8ff), sunPower: 1.1,
    skyColor: color(0x4a5a99), groundColor: color(0x15121c), skyPower: 1.0, fillColor: color(0x6a7ac0), fillPower: 0.7,
    haze: color(0x1a2449), sea: color(0x0e1c38), windowColor: color(0xffd27a), windowGlow: 1.8, lamp: 70, beam: 1.2, stars: 1
  }
};

// The sky also tints a few things made elsewhere: the sea, the windows and the lamp.
export function createSky(scene, { seaMaterial, windowMaterial, lampLight }) {
  // A shader is a tiny program on the graphics card. This one colors a giant sphere.
  // "uniforms" are the inputs we can change while it runs.
  const skyInputs = {
    sunDir: { value: new THREE.Vector3(0, 1, 0) },
    moonDir: { value: new THREE.Vector3(0, -1, 0) },
    horizon: { value: new THREE.Color() },
    middle: { value: new THREE.Color() },
    top: { value: new THREE.Color() },
    glow: { value: new THREE.Color() },
    sunColor: { value: new THREE.Color() },
    moonColor: { value: presets.night.disk }
  };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(900, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: skyInputs,
      vertexShader: `
        varying vec3 dir;
        void main() {
          dir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 sunDir, moonDir, horizon, middle, top, glow, sunColor, moonColor;
        varying vec3 dir;
        void main() {
          float h = max(dir.y, 0.0);
          vec3 color = mix(horizon, middle, smoothstep(0.0, 0.12, h));
          color = mix(color, top, smoothstep(0.1, 0.5, h));
          // The sun, then the moon: a soft glow that sinks away with it, and a round disk
          vec3 look = normalize(dir), sun = normalize(sunDir), moon = normalize(moonDir);
          float nearSun = max(dot(look, sun), 0.0), nearMoon = max(dot(look, moon), 0.0);
          color += glow * 0.35 * (pow(nearSun, 40.0) * smoothstep(-0.1, 0.03, sun.y)
                                + pow(nearMoon, 40.0) * smoothstep(-0.1, 0.03, moon.y));
          color = mix(color, sunColor, smoothstep(0.9990, 0.9994, nearSun));
          color = mix(color, moonColor, smoothstep(0.9990, 0.9994, nearMoon));
          gl_FragColor = vec4(color, 1.0);
          #include <colorspace_fragment>
        }`
    })
  );
  scene.add(sky);
  scene.fog = new THREE.Fog(0xffffff, 110, 420);

  // ----- Lights (their colors and strength come from the presets above) -----
  const skyLight = new THREE.HemisphereLight();        // soft light from the sky
  const sunLight = new THREE.DirectionalLight();       // sunlight or moonlight
  const fillLight = new THREE.DirectionalLight();      // lifts the front side
  scene.add(skyLight, sunLight, fillLight);

  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  Object.assign(sunLight.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, far: 140 });
  sunLight.shadow.bias = -0.002;
  fillLight.position.set(20, 15, 35);

  // Stars: 900 dots scattered across the upper sky, visible only at night
  const starSpots = [];
  for (let i = 0; i < 900; i++) {
    const spot = new THREE.Vector3(random() * 2 - 1, random() * 0.9 + 0.03, random() * 2 - 1)
      .normalize().multiplyScalar(800);
    starSpots.push(spot.x, spot.y, spot.z);
  }
  const starShape = new THREE.BufferGeometry();
  starShape.setAttribute('position', new THREE.Float32BufferAttribute(starSpots, 3));
  const starMaterial = new THREE.PointsMaterial({
    color: 0xffffff, size: 2, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false
  });
  scene.add(new THREE.Points(starShape, starMaterial));

  // "now" is what you see: a mix of the part of the day we are in and the one coming next
  const now = {};
  for (const [name, value] of Object.entries(presets.sunrise)) {
    now[name] = typeof value === 'number' ? value : value.clone();
  }
  function mix({ from, to, blend }) {
    const a = presets[from], b = presets[to];
    for (const name of Object.keys(now)) {
      if (typeof now[name] === 'number') now[name] = a[name] + (b[name] - a[name]) * blend;
      else now[name].copy(a[name]).lerp(b[name], blend);     // lerp = move part of the way toward the other
    }
    // The sun never takes on the moon's color: around the night it keeps the color it had
    if (to === 'night') now.disk.copy(a.disk);
    if (from === 'night') now.disk.copy(b.disk);
  }

  // Copy the current values onto the objects in the scene
  function applyLook() {
    for (const name of ['horizon', 'middle', 'top', 'glow']) skyInputs[name].value.copy(now[name]);
    skyInputs.sunColor.value.copy(now.disk);
    sunLight.position.copy(now.sunPosition);
    sunLight.color.copy(now.sunColor);
    sunLight.intensity = now.sunPower;
    skyLight.color.copy(now.skyColor);
    skyLight.groundColor.copy(now.groundColor);
    skyLight.intensity = now.skyPower;
    fillLight.color.copy(now.fillColor);
    fillLight.intensity = now.fillPower;
    scene.fog.color.copy(now.haze);
    seaMaterial.color.copy(now.sea);
    windowMaterial.color.copy(now.windowColor);
    windowMaterial.emissiveIntensity = now.windowGlow;
    lampLight.intensity = now.lamp;
    starMaterial.opacity = now.stars;
  }

  return {
    now,
    fillLight,
    setTime(seconds) {                     // seconds into the day, from day.js
      mix(lookAt(seconds));
      const { sun, moon } = bodiesAt(seconds);
      skyInputs.sunDir.value.set(...sun);
      skyInputs.moonDir.value.set(...moon);
      applyLook();
    }
  };
}
