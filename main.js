// ===== Start here: this file puts everything together and runs the loop =====
import * as THREE from 'three';
import { createScenery } from './scenery.js';
import { createSea } from './sea.js';
import { createSky } from './sky.js';
import { createInput } from './input.js';
import { createHud } from './hud.js';
import { createHelm, stepHelm } from './steer-rules.js';
import { createBoat, stepBoat, boatSpeed } from './boat-rules.js';
import { createBoatModel } from './boat.js';
import { createSplashes } from './splashes.js';
import { FOV, cameraPose, followAngle } from './camera-rules.js';
import { waveHeight } from './waves.js';
import { TOWER, toXZ } from './water-band.js';
import { createFinds, stepFinds, wantedPlaces, wayTo } from './finds.js';
import { createFindsVisuals } from './finds-visuals.js';
import { createSparks } from './sparks.js';
import { record, countFish, hintFor } from './goals.js';
import { createFishing, stepFishing, buttonWords } from './fishing-rules.js';
import { createFishingVisuals } from './fishing-visuals.js';
import { formatWeight, formatLength } from './units.js';
import { load, save, catchUp } from './save.js';
import { whatToDo } from './recovery.js';
import { LEVELS, createQuality, stepQuality } from './quality.js';

// ----- The three essentials: scene, camera, renderer -----
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 2000);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

// Fill the screen, and do it again whenever the iPad is turned or Safari's bars come and go
function fitScreen() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}
fitScreen();
addEventListener('resize', fitScreen);
new ResizeObserver(fitScreen).observe(document.body);

// ----- The world -----
const scenery = createScenery(scene);
const sea = createSea(scene);
const sky = createSky(scene, {
  seaMaterial: sea.material,
  windowMaterial: scenery.windowMaterial,
  lampLight: scenery.lampLight
});
const splashes = createSplashes(scene);

// ----- The player -----
const input = createInput();
const hud = createHud();
const helm = createHelm();                    // where the last touch asked us to go
const boat = createBoat();                    // where the boat is and how fast it goes
const boatModel = createBoatModel(scene);     // what it looks like
let cameraAngle = boat.angle;
let secondsSailed = 0;                        // the hint goes away once you have the idea
let nextMarker = 0;

// ----- Things to find, and what has been found so far -----
const SHOW_SECONDS = 8;                       // how long the fireworks last
const getStorage = () => localStorage;        // the browser's little notebook, see save.js
const progress = load(getStorage, Math.random);
navigator.storage?.persist?.().catch(() => {});   // ask the browser not to tidy our notes away
const finds = createFinds(boat, Math.random);
const findsVisuals = createFindsVisuals(scene);
const sparks = createSparks(scene);
hud.showList(progress.list);
hud.whenShelfOpens(() => hud.showShelf(progress));

function celebrate(found) {
  const { x, z } = toXZ(boat);
  catchUp(getStorage, progress, Math.random);
  const { treasure, bonus, finished } = record(progress, found, Math.random);
  save(getStorage, progress);                 // straight away, so nothing is ever lost
  if (found.kind === 'coin') sparks.sparkle(x, 2.5, z);
  if (found.kind === 'lobsters') {
    const place = toXZ(finds.buoys.find((buoy) => buoy.raised === 0));       // the trap that just came up
    splashes.splash(place.x, 0.3, place.z, 1.2);
    hud.showMessage(found.count === 1 ? 'You caught a lobster!' : `You caught ${found.count} lobsters!`);
  }
  if (found.kind === 'chest') {
    const place = toXZ(finds.chest);
    sparks.sparkle(place.x, 3, place.z, 60);
    if (treasure) hud.showMessage(`You found ${treasure.found}!`, treasure.picture, 7);
    else hud.showMessage(`You found ${bonus} gold coins!`, '', 7);
  }
  if (finished) {
    sparks.startShow(SHOW_SECONDS);
    hud.cheer(SHOW_SECONDS);
  }
  hud.showList(progress.list);
}

// ----- Fishing, for whenever the player feels like it -----
const fishing = createFishing();
const fishingVisuals = createFishingVisuals(scene, boatModel, splashes);
let card = '';                                // the words about the fish on show

function fish(dt) {
  const pressed = hud.fishPressed();
  if (pressed && fishing.phase === 'idle') helm.goal = null;       // stop here and cast
  const keys = input.keys();
  const steering = Boolean(helm.goal || input.touch.down || keys.x || keys.y);
  for (const event of stepFishing(fishing, { pressed, steering, touched: helm.justTouched }, dt, Math.random)) {
    if (event === 'caught') {
      const { name, kg, cm } = fishing.fish;
      catchUp(getStorage, progress, Math.random);
      countFish(progress);
      save(getStorage, progress);
      card = `${name}!\n${formatWeight(kg)}, ${formatLength(cm)}`;
      hud.showMessage(card, '', Infinity);
      hud.showList(progress.list);
    }
    if (event === 'released') hud.hideMessage(card);
  }
  const { phase } = fishing;
  hud.showFishButton(buttonWords(phase), phase === 'bite', ['flying', 'waiting', 'landing'].includes(phase));
}
const fishingHint = () => ({ flying: 'Wait for a bite…', waiting: 'Wait for a bite…', bite: 'You have a bite!', landing: 'Here it comes!' })[fishing.phase];

// Can the player see it? It must be inside the picture and not far away behind the land.
const looking = new THREE.Vector3();
function inView(place) {
  if (wayTo(boat, place).distance > 45) return false;
  const { x, z } = toXZ(place);
  looking.set(x, 1, z).project(camera);
  return Math.abs(looking.x) < 0.95 && Math.abs(looking.y) < 0.95;
}
// The golden arrow: the way to the nearest thing on the list, unless one is already in view
function arrowWay() {
  const places = wantedPlaces(finds, progress.list);
  if (!places.length || places.some(inView)) return null;
  return places.map((place) => wayTo(boat, place)).sort((a, b) => a.distance - b.distance)[0];
}

// ----- The day -----
let daySeconds = 0;                           // starts at sunrise
// Add ?fast to the address and a whole day passes in 90 seconds. Handy for looking at the light.
const address = new URLSearchParams(location.search);
const daySpeed = address.has('fast') ? 10 : 1;

// ----- Keeping it smooth -----
const quality = createQuality();
const showSpeed = address.has('speed');       // add ?speed to see how fast it is drawing
function applyQuality() {
  const { sharpness, shadows, seaDetail } = LEVELS[quality.level];
  renderer.setPixelRatio(Math.min(devicePixelRatio, sharpness));
  sea.setDetail(seaDetail);
  if (renderer.shadowMap.enabled !== shadows) {
    renderer.shadowMap.enabled = shadows;
    scene.traverse((thing) => { if (thing.material) thing.material.needsUpdate = true; });
  }
}
applyQuality();

// Get the graphics card ready for everything now, even hidden things such as the splashes.
// Otherwise the game would freeze for a moment the first time each one appears.
renderer.compile(scene, camera);

// ----- The loop: runs about 60 times a second -----
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let previous = null;                          // when the last frame was, or null after a pause
let time = 0;                                 // drives the waves and the beam
// While the iPad is locked or in another app, everything waits, then carries on where it was
document.addEventListener('visibilitychange', () => {
  previous = null;
  catchUp(getStorage, progress, Math.random);     // another tab may have found something
  hud.showList(progress.list);
});

// If the iPad takes the picture away, wait for it, then open the page afresh once. See recovery.js.
let lostFor = null;                           // seconds without a picture, or null when all is well
renderer.domElement.addEventListener('webglcontextlost', () => { lostFor = 0; });
renderer.domElement.addEventListener('webglcontextrestored', () => { lostFor = previous = null; });
setInterval(() => {
  if (lostFor === null || document.hidden) return;
  lostFor += 0.5;
  let sinceReload = 0;                        // if we can't keep a note, never risk reloading over and over
  try { sinceReload = (Date.now() - Number(sessionStorage.getItem('reloaded') ?? 0)) / 1000; } catch { /* no notes */ }
  const next = whatToDo({ lostFor, sinceReload });
  if (next === 'wait') return;
  if (next === 'explain') return window.cannotStart('Please close the game completely and open it again. Your treasures are safe.');
  lostFor = null;
  sessionStorage.setItem('reloaded', Date.now());
  location.reload();
}, 500);

renderer.setAnimationLoop((milliseconds) => {
  const seconds = milliseconds / 1000;
  const passed = previous === null ? 0 : seconds - previous;
  previous = seconds;
  if (document.hidden || lostFor !== null) return;
  // dt is the time since the last frame, never a big jump. Everything waits while the shelf is open.
  const dt = hud.shelfIsOpen ? 0 : Math.min(passed, 0.1);
  if (!calm) time += dt;                          // waves and beam hold still if you prefer less motion

  if (stepQuality(quality, passed)) applyQuality();
  if (showSpeed && quality.framesPerSecond) {
    hud.showSpeed(`${Math.round(quality.framesPerSecond)} frames a second, level ${quality.level}, ${innerWidth} x ${innerHeight}`);
  }

  // 1. Work out what happens
  let steer = stepHelm(helm, { touch: input.touch, keys: input.keys() }, boat,
    cameraPose({ angle: cameraAngle, radius: boat.radius }), camera.aspect, dt);
  fish(dt);
  if (fishing.phase === 'flying') {               // casting: stop quickly, so the float lands ahead of the bow
    steer = { x: 0, y: 0 };
    boat.aroundSpeed *= Math.exp(-4 * dt);
    boat.inSpeed *= Math.exp(-4 * dt);
  }
  stepBoat(boat, steer, dt);
  daySeconds += dt * daySpeed;

  if (boatSpeed(boat) > 2) secondsSailed += dt;

  for (const found of stepFinds(finds, boat, progress.list.treasure[0] < progress.list.treasure[1], dt, Math.random)) {
    celebrate(found);
  }
  hud.showHint(fishingHint() ?? hintFor(progress, secondsSailed > 3));
  hud.update(dt);

  // 2. Show that the touch worked: a ring where the boat is heading
  nextMarker -= dt;
  if (helm.goal && (helm.justTouched || (input.touch.down && nextMarker <= 0))) {
    const { x, z } = toXZ(helm.goal);
    splashes.marker(x, waveHeight(x, z, time), z);
    nextMarker = 0.6;
  }

  // 3. Move the things you see to match
  sky.setTime(daySeconds);
  sea.update(time);
  boatModel.update(boat, time);
  boatModel.setLantern(sky.now.lamp / 70);         // brightest at night, off at noon
  fishingVisuals.update(fishing, boat, Math.min(1, sky.now.lamp / 70), time, dt);
  splashes.update(dt);
  findsVisuals.update(finds, boat, boatModel.group.position, arrowWay(), Math.min(1, sky.now.lamp / 70), time, dt);

  // 4. Point the camera, and keep a soft light on the side we are looking at
  cameraAngle = followAngle(cameraAngle, boat.angle, dt);
  const pose = cameraPose({ angle: cameraAngle, radius: boat.radius });
  camera.position.set(...pose.position);
  camera.lookAt(...pose.target);
  const lamp = toXZ({ angle: cameraAngle + 0.3, radius: 40 });
  sky.fillLight.position.set(lamp.x, 15, lamp.z);
  scenery.updateBeam(time, cameraAngle, sky.now.beam);

  sparks.update(dt, camera, TOWER, innerHeight * renderer.getPixelRatio());

  renderer.render(scene, camera);
  hud.ready();
});

// Type "game" in the browser's console to peek at the numbers while you play
window.game = {
  boat, helm, quality, applyQuality, finds, progress, celebrate, fishing,
  get daySeconds() { return daySeconds; },
  set daySeconds(seconds) { daySeconds = seconds; }
};
