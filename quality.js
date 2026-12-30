// ===== Keeping it smooth: draw a little less if the iPad is struggling =====

// ----- Numbers to play with -----
// Each level is a bit easier to draw than the one before.
//   sharpness: dots drawn per dot of page (more is crisper)   seaDetail: squares along each side of the sea
export const LEVELS = [
  { sharpness: 2, shadows: true, seaDetail: 220 },
  { sharpness: 1.5, shadows: true, seaDetail: 220 },
  { sharpness: 1, shadows: true, seaDetail: 220 },
  { sharpness: 1, shadows: false, seaDetail: 110 }
];
// Low Power Mode holds an iPad at 30 frames a second. That is not a slow iPad, so stay below it.
const TOO_SLOW = 28;          // frames a second
const SLOW_SECONDS = 3;       // this many slow seconds in a row before we do something
const SETTLE = 3;             // the first seconds after loading are always bumpy, so skip them
const PAUSE = 0.25;           // a longer gap means the iPad was locked or in another app

export function createQuality() {
  return { level: 0, framesPerSecond: null, settling: SETTLE, seconds: 0, frames: 0, slowSeconds: 0, paused: false };
}

// Call once a frame with the real time since the last one. Says true when the level just changed.
export function stepQuality(quality, seconds) {
  // One long gap is a pause. Two in a row means it really is that slow.
  const long = seconds > PAUSE, ignore = long && !quality.paused;
  quality.paused = long;
  if (ignore) return false;

  if (quality.settling > 0) { quality.settling -= seconds; return false; }

  // Count frames for about a second, then see how many there were
  quality.seconds += seconds;
  quality.frames++;
  if (quality.seconds < 1) return false;
  quality.framesPerSecond = quality.frames / quality.seconds;
  quality.seconds = quality.frames = 0;

  quality.slowSeconds = quality.framesPerSecond < TOO_SLOW ? quality.slowSeconds + 1 : 0;
  if (quality.slowSeconds < SLOW_SECONDS || quality.level === LEVELS.length - 1) return false;
  quality.level++;            // only ever down, so the picture does not flicker between two levels
  quality.slowSeconds = 0;
  return true;
}
