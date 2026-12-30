// ===== The day: what time it is, and where the sun and moon are =====

// ----- Numbers to play with (all in seconds) -----
export const DAY = 900;             // a whole day: 15 minutes
export const FADE = 60;             // how long one part takes to melt into the next
const PARTS = ['sunrise', 'noon', 'sunset', 'night'];
export const PART = DAY / PARTS.length;

// Where the sun and moon are, as stops along the way: [seconds into the day, left-right, height].
// They glide in a straight line from one stop to the next. Height 0 is the edge of the sea,
// so the sun is well out of sight before the moon comes up, and the other way around.
const SUN = [
  [0, -0.16, 0.06], [165, -0.20, 0.10], [305, -0.30, 0.22], [390, -0.36, 0.20], [530, -0.48, 0.10],
  [615, -0.54, 0.04], [642, -0.56, -0.10], [873, -0.10, -0.10], [900, -0.16, 0.06]
];
const MOON = [
  [0, -0.30, -0.10], [648, -0.60, -0.10], [675, -0.57, 0.12], [760, -0.46, 0.20],
  [840, -0.36, 0.12], [867, -0.30, -0.10], [900, -0.30, -0.10]
];

const timeOfDay = (seconds) => ((seconds % DAY) + DAY) % DAY;      // the day goes around and around

// Which two parts are we between, and how far along? blend 0 is all "from", 1 is all "to"
export function lookAt(seconds) {
  const time = timeOfDay(seconds);
  const part = Math.floor(time / PART);
  const along = Math.max(0, (time % PART - (PART - FADE)) / FADE);
  return {
    from: PARTS[part],
    to: PARTS[(part + 1) % PARTS.length],
    blend: along * along * (3 - 2 * along)                          // starts and ends gently
  };
}

function follow(stops, time) {
  const next = stops.findIndex((stop) => stop[0] > time);
  const [t1, x1, y1] = stops[next - 1], [t2, x2, y2] = stops[next];
  const along = (time - t1) / (t2 - t1);
  return [x1 + (x2 - x1) * along, y1 + (y2 - y1) * along, -1];
}
export function bodiesAt(seconds) {
  const time = timeOfDay(seconds);
  return { sun: follow(SUN, time), moon: follow(MOON, time) };
}
