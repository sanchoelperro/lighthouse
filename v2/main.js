// ===== Start here: this file puts everything together and runs the loop =====
import * as THREE from 'three';
import { createScenery } from './scenery.js';
import { createSea } from './sea.js';
import { createSky } from './sky.js';
import { createInput } from './input.js';
import { createHud } from './hud.js';
import { createHelm, stepHelm, nudge } from './steer-rules.js';
import { createBoat, stepBoat } from './boat-rules.js';
import { createBoatModel } from './boat.js';
import { createSplashes } from './splashes.js';
import { FOV, cameraPose, followAngle } from './camera-rules.js';
import { waveHeight } from './waves.js';
import { toXZ } from './water-band.js';
import { createFinds, stepFinds, coinsLeft, wayTo } from './finds.js';
import { createFindsVisuals } from './finds-visuals.js';
import { createSparks } from './sparks.js';
import { createDolphins } from './dolphins.js';
import { createPuzzleView } from './puzzle-view.js';
import { LIGHTHOUSE } from './portland-head.js';
import {
  collect, bump, bumpWords, hintFor, bottlesDue, openBottle, placePiece, isFinished, startAgain
} from './goals.js';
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
const boat = createBoat();                    // where the boat is and which way it is sailing
const helm = createHelm(boat);                // where the last touch asked it to go
const boatModel = createBoatModel(scene);     // what it looks like
let cameraAngle = boat.angle;
let steered = false;                          // the first hint goes away once you have the idea
let trapHintLeft = 10;                        // seconds left to show the hint about traps
let nextMarker = 0, nextWake = 0;

// ----- Things to find, and what has been found so far -----
const CHEER_SECONDS = 8;                      // how long "Well done!" stays
const MESSAGE_SECONDS = 8;                    // how long the words from a bottle stay
const SHOW_SECONDS = 12;                      // how long the dolphins' big show lasts
const getStorage = () => localStorage;        // the browser's little notebook, see save.js
const progress = load(getStorage);
navigator.storage?.persist?.().catch(() => {});   // ask the browser not to tidy our notes away
const finds = createFinds(boat, Math.random);
const findsVisuals = createFindsVisuals(scene);
const sparks = createSparks(scene);
const dolphins = createDolphins(scene, splashes);
hud.showGoals(progress);

function pickUpCoin() {
  const { x, z } = toXZ(boat);
  catchUp(getStorage, progress);
  const finished = collect(progress);
  save(getStorage, progress);                 // straight away, so nothing is ever lost
  sparks.sparkle(x, 2.5, z, finished ? 80 : 14);
  if (finished) {
    hud.cheer(CHEER_SECONDS);
    if (isFinished(progress)) startFinale();
    else hud.showMessage('You collected all the coins!', CHEER_SECONDS, true);
  }
  hud.showGoals(progress);
}

function pickUpBottle() {
  const { x, z } = toXZ(finds.bottle);
  catchUp(getStorage, progress);
  const opened = openBottle(progress);
  save(getStorage, progress);
  if (!opened) return;                        // another tab had already found them all
  sparks.sparkle(x, 2, z, 40);
  dolphins.jump(2, boat);
  hud.showMessage(opened.message, MESSAGE_SECONDS, true);
  hud.showGoals(progress);
}

// ----- The puzzle -----
const puzzle = createPuzzleView({
  onPlace(piece) {
    catchUp(getStorage, progress);
    const last = placePiece(progress, piece);
    save(getStorage, progress);
    hud.showGoals(progress);
    return last;
  },
  onClose(justDone) {
    finds.safeFor = Math.max(finds.safeFor, 3);          // a moment to look around before a trap can count
    if (!justDone) return;
    hud.cheer(CHEER_SECONDS);
    if (isFinished(progress)) return startFinale();
    dolphins.startShow(SHOW_SECONDS);
    hud.showMessage('The puzzle is finished! Look, dolphins!', CHEER_SECONDS, true);
  },
  onStartAgain() {
    catchUp(getStorage, progress);
    startAgain(progress);
    save(getStorage, progress);
    finds.bottle = null;
    hud.showGoals(progress);
    hud.showMessage('A new puzzle begins!', 5, true);
  }
});
hud.whenPuzzleOpens(openPuzzle);
function openPuzzle() {
  finaleLeft = null;                          // whatever happens next, it opens by itself only once
  catchUp(getStorage, progress);
  hud.showGoals(progress);
  puzzle.open(progress);
  if (!isFinished(progress)) return;
  progress.celebrated = true;                 // the finished picture is on show, so the finish is complete
  save(getStorage, progress);
}

// ----- Both goals done: the dolphins' big show, and then the whole picture -----
let finaleLeft = null;                        // seconds until the picture opens by itself
function startFinale() {
  finaleLeft = SHOW_SECONDS + 1;
  dolphins.startShow(SHOW_SECONDS);
  hud.showMessage(`You finished ${LIGHTHOUSE.name}!`, SHOW_SECONDS, true);
}
if (isFinished(progress) && !progress.celebrated) startFinale();     // the game was closed in the middle of it

function bumpInto(trap) {
  const { x, z } = toXZ(trap);
  catchUp(getStorage, progress);
  const lost = bump(progress);
  save(getStorage, progress);
  nudge(helm, boat, trap);                    // slide past it, never stop
  boatModel.rock(time);
  splashes.splash(x, 0.3, z, 1);
  findsVisuals.spill(lost, boatModel.group.position);
  hud.showMessage(bumpWords(lost));
  hud.showGoals(progress);
}

// Can the player see it? It must be inside the picture and not far away behind the land.
const looking = new THREE.Vector3();
function inView(place) {
  if (wayTo(boat, place).distance > 45) return false;
  const { x, z } = toXZ(place);
  looking.set(x, 1, z).project(camera);
  return Math.abs(looking.x) < 0.95 && Math.abs(looking.y) < 0.95;
}
// The golden arrow: the way to the bottle if there is one, or else the nearest coin. Hidden when it is in view.
function arrowWay() {
  const places = finds.bottle?.taken === null ? [finds.bottle] : progress.coinsDone ? [] : coinsLeft(finds);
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
  catchUp(getStorage, progress);                  // another tab may have got further
  hud.showGoals(progress);
  puzzle.refresh();
});

// Opening the page afresh puts most troubles right, and everything is already saved. But never
// do it over and over: if it was done a moment ago, explain instead. See recovery.js.
function startAfresh(lostFor) {
  let sinceReload = 0;                        // if we can't keep a note, never risk reloading again and again
  try { sinceReload = (Date.now() - Number(sessionStorage.getItem('reloaded') ?? 0)) / 1000; } catch { /* no notes */ }
  const next = whatToDo({ lostFor, sinceReload });
  if (next === 'wait') return false;
  if (next === 'explain') window.cannotStart('Please close the game completely and open it again. Your coins are safe.');
  else {
    sessionStorage.setItem('reloaded', Date.now());
    location.reload();
  }
  return true;
}

// If the iPad takes the picture away, wait for it to come back, then start afresh
let lostFor = null;                           // seconds without a picture, or null when all is well
renderer.domElement.addEventListener('webglcontextlost', () => { lostFor = 0; });
renderer.domElement.addEventListener('webglcontextrestored', () => { lostFor = previous = null; });
const watch = setInterval(() => {
  if (lostFor === null || document.hidden) return;
  lostFor += 0.5;
  if (startAfresh(lostFor)) clearInterval(watch);
}, 500);

// One bad frame is no reason to stop. Many in a row mean something is really wrong.
let badFrames = 0;
renderer.setAnimationLoop((milliseconds) => {
  try {
    drawFrame(milliseconds);
    badFrames = 0;
  } catch (problem) {
    if (badFrames++ === 0) console.error(problem);
    if (badFrames < 30) return;
    renderer.setAnimationLoop(null);
    startAfresh(Infinity);
  }
});

function drawFrame(milliseconds) {
  const seconds = milliseconds / 1000;
  const passed = previous === null ? 0 : seconds - previous;
  previous = seconds;
  if (document.hidden || lostFor !== null) return;
  if (puzzle.isOpen) {                        // the sea waits behind the puzzle, and need not be drawn
    previous = null;
    return;
  }
  const dt = Math.min(passed, 0.1);           // the time since the last frame, never a big jump
  if (!calm) time += dt;                          // waves and beam hold still if you prefer less motion

  if (stepQuality(quality, passed)) applyQuality();
  if (showSpeed && quality.framesPerSecond) {
    hud.showSpeed(`${Math.round(quality.framesPerSecond)} frames a second, level ${quality.level}, ${innerWidth} x ${innerHeight}`);
  }

  // 1. Work out what happens
  const course = stepHelm(helm, { touch: input.touch, keys: input.keys() }, boat,
    cameraPose({ angle: cameraAngle, radius: boat.radius }), camera.aspect, finds.traps, dt);
  if (!helm.resting) steered = true;
  // It turns back at both ends by itself. Say why, if the player was steering that way.
  if (helm.turnedBack && !helm.resting) hud.showMessage('Shallow water ahead. Turning around!');
  stepBoat(boat, course, dt);
  daySeconds += dt * daySpeed;

  const wantsBottle = progress.bottles < bottlesDue(progress.collected);
  for (const { kind, trap } of stepFinds(finds, boat, { resting: helm.resting, wantsBottle }, dt, Math.random)) {
    if (kind === 'coin') pickUpCoin();
    else if (kind === 'bottle') pickUpBottle();
    else bumpInto(trap);
  }
  const trapNear = trapHintLeft > 0 && finds.traps.some((trap) => inView(trap));
  const hint = hintFor(progress, { steered, trapNear, bottleAfloat: Boolean(finds.bottle) });
  if (trapNear && steered && progress.collected) trapHintLeft -= dt;
  hud.showHint(hint);
  hud.update(dt);
  if (finaleLeft !== null && (finaleLeft -= dt) <= 0) openPuzzle();

  // 2. Show that the touch worked: a ring where the boat is heading
  nextMarker -= dt;
  if (helm.justTouched || (input.touch.down && helm.spot && nextMarker <= 0)) {
    const { x, z } = toXZ(helm.spot);
    splashes.marker(x, waveHeight(x, z, time), z);
    nextMarker = 0.6;
  }

  // A soft wake behind the motor
  nextWake -= dt;
  if (nextWake <= 0) {
    const { x, z } = toXZ(boat), back = 4.2;
    const wx = x - Math.sin(boat.heading) * back, wz = z - Math.cos(boat.heading) * back;
    splashes.ripple(wx, waveHeight(wx, wz, time), wz, 1.5, 0.3);
    nextWake = 0.3;
  }

  // 3. Move the things you see to match
  sky.setTime(daySeconds);
  sea.update(time);
  boatModel.update(boat, time, dt);
  boatModel.setLantern(sky.now.lamp / 70);         // brightest at night, off at noon
  dolphins.update(dt, boat, time);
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

  sparks.update(dt, camera, innerHeight * renderer.getPixelRatio());

  renderer.render(scene, camera);
  hud.ready();
}

// Type "game" in the browser's console to peek at the numbers while you play
window.game = {
  boat, helm, quality, applyQuality, finds, progress, dolphins, puzzle,
  get daySeconds() { return daySeconds; },
  set daySeconds(seconds) { daySeconds = seconds; }
};
